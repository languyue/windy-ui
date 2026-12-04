# 流水线模版与三阶段发布 改造需求说明

> 提出方：`windy-ui` 前端
> 关联文档：`docs/pipeline-param-model-contract.md`（参数/断言模型，可单独排期）
>
> 本文按后端评估口径组织：先给数据模型，再给接口（明确标注「新增」还是「在现有接口上扩展」），最后给迁移与工作量评估点。所有接口前缀沿用现有 `/v1/devops`，路径命名沿用现有 `pipeline` 域风格。

---

## 一、背景与目标

现有流水线是「按服务手工搭建」：新建流水线时加载一份全局默认配置（`GET /pipeline/system/config/pipe`），服务负责人在这份配置上增删节点。带来的问题：

1. 每个服务都要从零调整编排，标准流程（构建 → 部署 → 回归）无法沉淀
2. 发布过程实际上分**开发、预发、生产**三个阶段，每个阶段的流程不同（生产有审批卡点），但现有模型里没有「阶段」概念，三条流水线只能靠名字区分
3. 执行历史只有一条「按流水线」的查询，页面上无法以「服务 + 阶段」的视角看发布进展

本次改造目标：

1. 引入**流水线模版**，模版是一次完整编排，是平台统一流程的沉淀
2. **开发阶段**流水线由服务自主管理：服务从模版拉取（复制）出自己的一条流水线，也可继续手工维护
3. **预发 / 生产阶段**流水线由平台统一维护，**每个阶段只有一条**，所有服务共用；服务侧只能覆盖节点参数（如用例成功率阈值），不能改编排
4. 提供执行历史列表与阶段明细，支撑「按服务看三次发布进展」

---

## 二、改造范围

| 改造项 | 类型 | 数量 |
| --- | --- | --- |
| 模版表与模版 CRUD | 新增 | 1 张表 + 4 个接口 |
| 模版复制到服务（仅开发阶段） | 新增 | 1 个接口 |
| 模版应用为系统流水线（预发 / 生产） | 新增 | 1 个接口 |
| 系统流水线展示（模版管理页单独成区） | 新增 | 1 个接口 |
| 服务阶段绑定（含节点参数） | 新增 | 1 张表 + 2 个接口 |
| 执行历史列表 | **扩展现有接口** | 1 个（`GET /pipeline/{pipelineId}/histories`） |
| 历史阶段明细 | **扩展现有接口** | 1 个（`GET /pipeline/histories/{historyId}/status`） |
| 按分支运行 | **扩展现有接口** | 1 个（`POST /pipeline/{pipelineId}`） |
| 字段补充 | 扩列 | `pipeline`、`pipeline_history` 各 2~3 列 |
| 变更创建 / 删除 | 扩展返回值 | 2 个接口，不改请求体 |

**明确不新增的接口**：`GET /pipeline/{serviceId}/histories`。原因见 §三.3。

---

## 三、业务流程与数据关系

### 3.1 对象关系

```
pipeline_template（模版，带适用阶段）
        │
        ├─ ① 服务自助拉取（仅 dev）──▶ pipeline(scope=service)  服务私有，owner 可增删改
        │
        └─ ② 平台应用（仅 staging/prod）─▶ pipeline(scope=system) 平台统一，每阶段仅一条

pipeline(scope=service/system)
        │ 被服务按阶段引用
        ▼
pipeline_service_binding（service_id + stage → pipeline_id + node_params）
        │  dev          ：pipeline_id 由服务选择
        │  staging/prod ：pipeline_id 由平台给定，本表只承载 node_params
        ▼
pipeline_history（一次执行，含 branch/commit_id/commit_user）
        │ 明细
        ▼
node 执行状态（现有 node_status 表，按 nodeId 关联）
```

### 3.2 阶段取值与职责划分

`stage` 枚举固定为 `dev` / `staging` / `prod`（开发 / 预发 / 生产）。模版侧额外允许 `common`（通用，不限阶段）。

| 阶段 | 流水线归属 | 条数 | 谁可以改编排 | 服务可改什么 |
| --- | --- | --- | --- | --- |
| `dev` | 服务私有（`scope=service`） | 每服务 1 条 | 服务 owner | 编排 + 节点参数 |
| `staging` | 平台统一（`scope=system`） | 全局 1 条 | 平台管理员（改模版后重新应用） | 仅节点参数 |
| `prod` | 平台统一（`scope=system`） | 全局 1 条 | 平台管理员（改模版后重新应用） | 仅节点参数 |

约束：

1. `dev`：一个服务只引用一条流水线，重复拉取/选择会覆盖引用关系（旧流水线保留，不删除，避免历史丢失）
2. `staging` / `prod`：全局各一条系统流水线；服务提交的 `pipelineId` 与系统当前值不一致时**直接忽略**（不报错），避免服务侧配置漂移
3. 系统流水线重新应用（模版改动后）会重新生成 `stageId`，**所有服务该阶段的 `node_params` 随之失效**，接口返回受影响服务数供平台确认
4. 平台统一流水线的编排修改入口只有「模版 → 应用为系统流水线」，不允许服务侧通过任何接口修改

### 3.3 关于「按服务查历史」的设计决策

**不新增 `GET /pipeline/{serviceId}/histories`**，直接复用现有 `GET /pipeline/{pipelineId}/histories`（仅增加 `serviceId` 筛选参数），理由：

1. `dev` 流水线归属单服务，一条历史必然归属唯一 `pipelineId`；`staging` / `prod` 是平台统一流水线，**必须在原接口上加 `serviceId` 筛选**才能只看本服务执行
2. 跨流水线分页在 SQL 层需要 union + 二次排序，成本高且语义模糊（不同阶段的记录混在一页里没有意义）
3. 前端按「开发 / 预发 / 生产」三个 tab 展示，每个 tab 独立分页，查询路径即 `binding.stage → binding.pipelineId → histories[?serviceId]`
4. 现有该接口无调用方（前端 `getPipelienHistories` 只有定义、无调用），改造无兼容包袱

**代价**：工作台进入时需先查一次 `GET /pipeline/{serviceId}/bindings` 拿到三个阶段实际生效的 `pipelineId`，然后按 tab 懒加载历史。属于前端职责，不增加后端接口。

---

## 四、数据模型

### 4.1 新增表 `pipeline_template`

```sql
CREATE TABLE `pipeline_template` (
  `template_id`      VARCHAR(64)  NOT NULL COMMENT '模版ID',
  `template_name`    VARCHAR(128) NOT NULL COMMENT '模版名称',
  `stage`            VARCHAR(16)  NOT NULL DEFAULT 'common' COMMENT '适用阶段：dev/staging/prod/common',
  `description`      VARCHAR(512) DEFAULT NULL COMMENT '模版说明',
  `stage_list`       LONGTEXT     NOT NULL COMMENT '编排JSON，与 pipeline.stage_list 结构一致',
  `built_in`         TINYINT      NOT NULL DEFAULT 0 COMMENT '1=内置模版，不可删除',
  `copy_count`       INT          NOT NULL DEFAULT 0 COMMENT '被复制次数',
  `create_user`      VARCHAR(64)  DEFAULT NULL,
  `create_user_name` VARCHAR(128) DEFAULT NULL,
  `create_time`      BIGINT       DEFAULT NULL,
  `update_time`      BIGINT       DEFAULT NULL,
  PRIMARY KEY (`template_id`),
  KEY `idx_template_stage` (`stage`),
  KEY `idx_template_name` (`template_name`)
) COMMENT='流水线模版';
```

设计要点：

- `stage_list` 与 `pipeline.stage_list` **同构**，复制即深拷贝，后端不需要两套序列化逻辑
- 内置模版（`built_in=1`）由现有 `system/config/pipe` 那份全局配置迁移而来，保证改造后仍有开箱即用的模版
- 不做版本号：模版修改不影响已复制的流水线（快照语义）

### 4.2 新增表 `pipeline_service_binding`

```sql
CREATE TABLE `pipeline_service_binding` (
  `id`          BIGINT      NOT NULL AUTO_INCREMENT,
  `service_id`  VARCHAR(64) NOT NULL COMMENT '服务ID',
  `stage`       VARCHAR(16) NOT NULL COMMENT 'dev/staging/prod',
  `pipeline_id` VARCHAR(64) NOT NULL COMMENT '该阶段使用的流水线',
  `node_params` LONGTEXT    DEFAULT NULL COMMENT '节点参数覆盖 JSON，结构见 §5.5',
  `create_time` BIGINT      DEFAULT NULL,
  `update_time` BIGINT      DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_service_stage` (`service_id`, `stage`)
) COMMENT='服务阶段流水线绑定';
```

`uk_service_stage` 保证「一个服务一个阶段一条记录」，同时避免并发写入产生两条。

同一张表两种语义：

- `dev`：`pipeline_id` 是服务自己选择的流水线，服务可改
- `staging` / `prod`：`pipeline_id` 是平台统一流水线（同阶段所有服务相同），仅用于 `node_params` 定位与历史回查；服务提交时忽略

### 4.3 既有表扩列

```sql
-- 流水线：记录来源模版与归属
ALTER TABLE `pipeline`
  ADD COLUMN `template_id`   VARCHAR(64)  DEFAULT NULL COMMENT '来源模版ID，手工创建为空',
  ADD COLUMN `template_name` VARCHAR(128) DEFAULT NULL COMMENT '模版名称快照，模版删除后仍可展示',
  ADD COLUMN `scope`         VARCHAR(16)  NOT NULL DEFAULT 'service' COMMENT 'service=服务私有 system=平台统一',
  ADD COLUMN `stage`         VARCHAR(16)  DEFAULT NULL COMMENT 'scope=system 时表示所属阶段：staging/prod',
  ADD UNIQUE KEY `uk_pipeline_system_stage` (`scope`, `stage`);
```

`uk_pipeline_system_stage` 保证 `staging` / `prod` 各只有一条系统流水线（MySQL 唯一索引允许多个 NULL，`scope=service` 不受影响）。

```sql
-- 执行历史：工作台列表核心字段
ALTER TABLE `pipeline_history`
  ADD COLUMN `commit_id`        VARCHAR(64)  DEFAULT NULL COMMENT '提交ID（40位）',
  ADD COLUMN `commit_user`      VARCHAR(128) DEFAULT NULL COMMENT '提交人',
  ADD COLUMN `commit_message`   VARCHAR(512) DEFAULT NULL COMMENT '提交说明',
  ADD COLUMN `current_stage_id` VARCHAR(64)  DEFAULT NULL COMMENT '当前/最后执行的阶段ID',
  ADD KEY `idx_history_pipeline_time` (`pipeline_id`, `create_time`);
```

说明：

- `current_stage_id` 落库后，列表页无需 N+1 查询即可展示「执行阶段」；阶段名称与「第几/共几阶段」通过 join `pipeline_stage` 与计数子查询得到
- 若现有表已有 `trigger_type` / `trigger_user` / `start_time` / `end_time`，直接复用，不重复加列
- `commit_*` 三列在运行时取一次分支最新提交写入，重跑不覆盖历史

---

## 五、接口改造

### 5.1 模版管理（新增）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/devops/pipeline/templates?page&size&name&stage` | 分页列表，`stage` 支持逗号分隔多值 |
| GET | `/v1/devops/pipeline/template/{templateId}` | 详情（含 `stageList`） |
| POST | `/v1/devops/pipeline/template` | 新建 |
| PUT | `/v1/devops/pipeline/template` | 更新（整体覆盖 `stage_list`） |
| DELETE | `/v1/devops/pipeline/template/{templateId}` | 删除（`builtIn=1` 返回业务错误） |

列表返回字段：`templateId / templateName / stage / description / builtIn / copyCount / stageCount / createUserName / createTime / updateTime`。

- 列表**不返回** `stageList`，`stageCount` 由后端解析后返回
- `stage` 支持逗号分隔多值（如 `dev,common` / `staging,prod`），后端按 `IN` 查询；模版管理页用「开发流水线模版」与「预发 / 生产流水线」两个页签分别请求
- 更新时按前端回传的 `stageId` 复用，缺失则新建，`stage_list` 中不存在的阶段删除
- `stageId` 生命周期约定：由后端生成后，在模版 / 流水线的每次保存中**必须复用**（前端原样回传），仅在复制（`copy`）/ 应用（`apply`）时重新生成。服务级节点参数依赖该约定定位阶段

### 5.2 模版落地到流水线（两条路径）

模版本身不直接对外提供服务，需要实例化成 `pipeline`，两条路径职责不同：

| 路径 | 接口 | 使用人 | 目标阶段 | 产物 scope |
| --- | --- | --- | --- | --- |
| 服务自助拉取 | `POST /pipeline/template/{id}/copy` | 服务 owner（工作台「发布配置」内触发） | 仅 `dev` | `service` |
| 平台统一应用 | `POST /pipeline/template/{id}/apply` | 平台管理员（模版管理页触发） | `staging` / `prod` | `system` |

#### 5.2.1 服务自助拉取（仅开发阶段）

`POST /v1/devops/pipeline/template/{templateId}/copy`

```json
{ "serviceId": "S-1", "stage": "dev", "pipelineName": "订单服务-开发" }
```

后端实现步骤：

1. 校验：目标阶段只能是 `dev`（`staging` / `prod` 调此接口返回业务错误）
2. 深拷贝 `stage_list`，重新生成 `stageId` / `nodeId`，保留 `configId`
3. 创建 `pipeline` 记录：`service_id`、`pipeline_name`、`pipeline_type=1`、`execute_type=1`、`scope=service`、`template_id`、`template_name`
4. 按 §六 白名单处理 `configDetail.paramList`
5. `INSERT ... ON DUPLICATE KEY UPDATE pipeline_id` 写入 `pipeline_service_binding`（同服务 `dev` 覆盖）
6. `pipeline_template.copy_count + 1`

返回：`{ "pipelineId": "P-10086" }`

#### 5.2.2 平台统一应用（预发 / 生产）

`POST /v1/devops/pipeline/template/{templateId}/apply`

```json
{ "stage": "staging", "pipelineName": "预发环境统一流水线" }
```

后端实现步骤：

1. 校验：目标阶段只能是 `staging` / `prod`；操作人需具备平台管理员权限
2. 深拷贝 `stage_list`，重新生成 `stageId` / `nodeId`，保留 `configId`
3. 按 `(scope=system, stage)` upsert `pipeline` 记录（同一阶段永远只有一条），旧记录保留但不再被引用
4. 按 §六 白名单处理 `configDetail.paramList`
5. 统计受影响的服务数（该阶段已有 `node_params` 的服务），**旧参数因 `stageId` 变化而失效**，返回给前端做二次确认/提示
6. `pipeline_template.copy_count + 1`

返回：

```json
{ "pipelineId": "P-SYS-STAGING", "resetAffected": 12 }
```

> 系统流水线不对服务提供「改为另一条」的能力，服务提交的 `pipelineId` 在 `staging` / `prod` 阶段一律忽略。

#### 5.2.3 查询当前系统流水线（模版管理页展示）

`GET /v1/devops/pipeline/system/pipelines`

模版管理页把预发 / 生产单独成区展示，不跟开发模版混排，需要能直接看到当前生效的系统流水线。固定返回两条（`staging` / `prod`），未配置时 `pipelineId` 为空：

```json
{
  "data": [
    { "stage": "staging", "pipelineId": "P-SYS-STAGING", "pipelineName": "预发环境统一流水线",
      "templateId": "T-1", "templateName": "预发标准发布", "stageCount": 3, "updateTime": 1796285000000 },
    { "stage": "prod", "pipelineId": null, "pipelineName": null,
      "templateId": null, "templateName": null, "stageCount": 0, "updateTime": null }
  ]
}
```

- 只返回 `scope=system` 且为当前生效的那一条（`apply` 覆盖后的新记录）
- 不返回 `stageList`；管理员点「查看当前编排」时前端再调 `GET /pipeline/detail/{pipelineId}`
- `stageCount` 由后端解析 `stage_list` 后返回

### 5.3 执行历史（扩展现有接口，不新增）

#### 5.3.1 `GET /v1/devops/pipeline/{pipelineId}/histories`

现有接口无分页参数、无调用方，本次扩展：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `page` / `size` | int | **新增**，默认 1 / 10 |
| `serviceId` | string | **新增**，可选；传入时只返回该服务的历史（系统流水线必须传） |
| `branch` | string | **新增**，分支模糊匹配 |
| `status` | int | **新增**，1成功/2失败/3超时/4运行中 |

返回结构由数组改为 `PageSize{total, data}`，`data[]` 在原字段基础上**新增**：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `serviceId` | string | **新增**，所属服务（系统流水线共享时用于区分） |
| `commitId` | string | 40 位，前端截 8 位 |
| `commitUser` | string | |
| `commitMessage` | string | |
| `currentStageId` | string | |
| `currentStageName` | string | 列表「执行阶段」列 |
| `stageTotal` / `stageDone` | int | 共几个阶段 / 已完成几个 |
| `startTime` / `endTime` / `duration` | long | 「执行时间」列与耗时 |
| `triggerType` / `triggerUser` | int / string | 1手动 / 2代码提交 / 3定时 |

> 若后端已有等价字段，直接映射即可，不强制新命名。

#### 5.3.2 `GET /v1/devops/pipeline/histories/{historyId}/status`

现有返回 `{ pipelineStatus, nodeStatusList[{nodeId,status,message,recordId}] }`，前端用它轮询节点状态。本次**追加** `stageList`，保留 `nodeStatusList` 不动：

```json
{
  "pipelineStatus": 1,
  "stageList": [
    {
      "stageId": "ST-1", "stageName": "部署预发",
      "status": 1, "startTime": 1796285000000, "endTime": 1796285100000,
      "nodes": [
        { "nodeId": "EN-31", "nodeName": "部署", "actionId": "ACT-3", "executeType": "DEPLOY",
          "status": 1, "message": ["部署成功"], "recordId": null,
          "startTime": 1796285000000, "endTime": 1796285100000 }
      ]
    }
  ],
  "nodeStatusList": [ ... ]
}
```

用途：工作台点历史行 → 直接渲染阶段拓扑，不需要再调 `GET /pipeline/detail/{pipelineId}` 拼装。`executeType` 一并返回，可省掉一次 `getAction`。

### 5.4 按分支运行（扩展现有接口）

现有 `POST /v1/devops/pipeline/{pipelineId}` 无请求体，分支由 `git_bind.is_choose` 决定。本次**允许可选请求体**，不传时行为完全不变：

```json
{
  "serviceId": "S-1",
  "branch": "develop_20261203_a1b2c3",
  "paramList": { "tagName": "v1.2.0", "version": "1.2.0" }
}
```

- `serviceId`：**系统流水线必传**。`scope=system` 的流水线被多个服务共用，后端需用它定位该服务的 `node_params`、并写入 `history.service_id`；`scope=service` 时可不传（取流水线自身的 `service_id`）
- 传 `branch` 时：写入 `history.branch`，并取该分支最新提交写入 `commit_id / commit_user / commit_message`；**不修改** `git_bind.is_choose`
- 不传时：沿用现有逻辑，旧页面不受影响
- 返回 `historyId` 语义不变
- 系统流水线不提供编排修改接口，运行是服务侧唯一能触发它的动作

### 5.5 服务阶段绑定（新增）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/devops/pipeline/{serviceId}/bindings` | 查服务三个阶段绑定 |
| PUT | `/v1/devops/pipeline/{serviceId}/binding` | 保存某阶段节点参数（dev 额外可改 `pipelineId`） |

GET 返回（后端把 `scope=system` 的当前流水线一并带出，前端无需再查）：

```json
{
  "data": [
    { "stage": "dev", "mode": "service", "pipelineId": "P-1", "pipelineName": "订单服务-开发", "nodeParams": [] },
    { "stage": "staging", "mode": "system", "pipelineId": "P-SYS-STAGING", "pipelineName": "预发环境统一流水线", "nodeParams": [] },
    { "stage": "prod", "mode": "system", "pipelineId": "P-SYS-PROD", "pipelineName": "生产环境统一流水线", "nodeParams": [ ... ] }
  ]
}
```

- `pipelineId` 为空 + `mode=system`：表示平台尚未应用系统流水线，服务侧展示「待平台配置」，不可编辑
- `mode` 决定前端交互：`service` 可改 `pipelineId`，`system` 只展示不可改；写权限（服务 owner / 平台管理员）由后端在 PUT 时裁决

PUT 请求体：

```json
{
  "stage": "prod",
  "pipelineId": "P-SYS-PROD",
  "nodeParams": [
    { "pipelineId": "P-SYS-PROD", "stageId": "ST-3", "nodeId": "EN-31",
      "scope": "assertions", "key": "percent", "value": 95 }
  ]
}
```

约束：

1. `nodeParams` 整存整取，前端每次提交完整数组
2. `stage` 为 `staging` / `prod` 时，`pipelineId` **以后端当前系统流水线为准**，与提交值不一致时静默忽略
3. `stageId` 必须属于实际生效的 `pipelineId`，否则忽略该条并记录 warn
4. `nodeId` 为空表示「该阶段所有同 `key` 的节点」，非空表示精确到节点
5. `scope` 取 `inputs` / `assertions`
6. 运行时合并顺序：Action 默认值 → stage 实例值 → `nodeParams` → 运行参数（详见参数模型文档）

### 5.6 变更接口（扩展现有返回值）

`POST /v1/devops/pipeline/change` 请求体不变，返回补充：

```json
{ "changeId": "C-1", "branch": "develop_20261203_a1b2c3", "branchCreated": true }
```

| 场景 | 期望 |
| --- | --- |
| `branchType=default` 且分支不存在 | 后端建分支，`branchCreated=true` |
| `branchType=default` 且分支已存在 | 复用，`branchCreated=false` |
| `branchType=custom` 且分支不存在 | 返回业务错误 |

`DELETE /v1/devops/pipeline/{serviceId}/change/{changeId}` 返回补 `branchDeleted`：分支被 `git_bind` 绑定或在待发布队列时不删分支，仅删记录。

---

## 六、模版实例化规则（服务端实现）

`copy`（服务开发阶段）与 `apply`（平台系统流水线）**共用同一套深拷贝规则**，差异只在产物 `scope` 与目标阶段校验。

| 字段 | 处理 |
| --- | --- |
| `stageName` / `type` / `configId` | 原样保留 |
| `stageId` / `nodeId` | 重新生成 |
| `configDetail.actionId` / `compareInfo` | 原样保留 |
| `configDetail.paramList.taskId`（TEST） | 置空 |
| `configDetail.paramList.envId`（DEPLOY） | 置空 |
| `configDetail.paramList.pomPath`（BUILD） | 保留 |
| `configDetail.paramList.waitTime`（WAIT） | 保留 |
| `configDetail.paramList.maxWait`（APPROVAL） | 保留 |
| `configDetail.paramList.deleteBranch`（MERGE） | 保留 |
| HTTP 动态参数 | 保留 |

置空的键为「服务相关资源」，跨服务复制后必然失效；其余为流程参数，可直接复用。前端在配置页对空值必填项做前置校验。

---

## 七、参数 / 断言模型（可单独排期）

现有 Action 与 stage 实例的参数结构存在 5 个已确认缺陷（零值无法回显、HTTP 轮询条件未持久化、`paramList` 同名两套结构、参数必须同时填名称与描述、断言期望值不能为 0），完整方案见 `docs/pipeline-param-model-contract.md`。

与本改造的关系：

- 若同期实施：`stage_list` 中节点用 `bindings{inputs, assertions}` 承载值，§5.5 的 `nodeParams` 按该结构定位
- 若不同期：本改造仍可独立上线，复制白名单作用于 `configDetail.paramList`，服务级参数只覆盖 `compareInfo` 中 `showCompare=true` 的项

---

## 八、兼容与迁移

| 项 | 处理 |
| --- | --- |
| 现有全局默认配置 | 迁移为 `built_in=1` 的模版，`stage='common'`；旧接口 `GET /pipeline/system/config/pipe` **保留不删**，旧页面继续使用 |
| 系统流水线初始状态 | `staging` / `prod` 初始不存在，需平台管理员从模版「应用」一次；在此之前服务侧工作台对应 tab 展示「待平台配置」 |
| 现有流水线 | `template_id` 为空、`scope='service'`，列表展示「手工创建」；`dev` 阶段可直接被服务选中，不强制来自模版 |
| 现有历史 | `commit_*` 为空，列表展示 `-`；`current_stage_id` 为空时回退为「取 node 状态中最后一个非成功节点所属阶段」或直接展示 `-` |
| 流水线重建 | 重新从模版复制/应用会生成新的 `stageId`，原有 `nodeParams` 自动失效；服务侧覆盖前提示「阶段参数将重置」，平台侧应用后返回 `resetAffected` 服务数 |
| 旧接口 | `POST /pipeline/{pipelineId}` 不传 body 时行为不变；`GET /pipeline/histories/{historyId}/status` 保留 `nodeStatusList`；`GET /pipeline/{pipelineId}/histories` 返回结构变为分页对象，**改造前旧页面无调用方**（仅新工作台使用），风险为零 |

迁移脚本要求：

1. 幂等，可重复执行
2. 只做「默认配置 → 内置模版」一件事，其余扩列均为 nullable，不需要数据回填
3. 执行后校验：`SELECT COUNT(*) FROM pipeline_template WHERE built_in=1` 应为 1，且 `stage_list` 可被现有 `stageList` 结构解析

---

## 九、工作量评估点

| 项 | 内容 | 依赖 |
| --- | --- | --- |
| DDL | 2 张新表 + 2 张表扩列 + 2 个索引 | 无 |
| 模版 CRUD | 5 个接口 + `stage_list` 解析复用流水线现有逻辑 | DDL |
| 模版实例化 | 2 个接口（`copy` / `apply`），共用深拷贝 + id 重生成 + 参数白名单 | 模版 CRUD |
| 系统流水线展示 | 1 个查询接口，按 `scope=system` + `stage` 取当前生效记录 | `apply` |
| 服务绑定 | 2 个接口，唯一键 upsert | DDL |
| 历史列表 | 现有接口加分页与 4~6 个字段，需 join stage 统计 | DDL |
| 历史明细 | 现有接口追加 `stageList`，按 `stageId` 分组现有 node 状态 | 历史列表 |
| 运行 | 现有接口支持可选 body（含 `serviceId`），取分支最新提交 | 历史字段 |
| 变更 | 2 个接口补返回值，涉及 git 分支创建/删除 | 无 |
| 迁移脚本 | 1 个 | DDL |

**可分期建议**：

- P1（必须先做）：DDL + 模版 CRUD + `copy` + `apply` + 服务绑定 —— 前端模版管理与发布配置依赖
- P2：历史列表扩展 + 运行 body —— 前端工作台依赖
- P3：变更返回值 + 参数模型（独立文档）

---

## 十、验收要点

### 模版

- [ ] 新建模版后 `stageCount` 正确，详情 `stageList` 与保存内容一致
- [ ] 内置模版不可删除；可编辑但 `templateName` 不可改
- [ ] 修改模版后，已复制的流水线内容不变
- [ ] 复制到同一服务的 `dev` 阶段两次，`pipeline_service_binding` 只有一条记录且指向新流水线
- [ ] 对 `staging` / `prod` 调 `copy` 接口返回业务错误

### 系统流水线

- [ ] 对同一阶段 `apply` 两次，`pipeline` 表中 `scope=system` 且同阶段的记录只有一条
- [ ] `apply` 后 `stageId` 全新，返回 `resetAffected` 等于该阶段已有参数配置的服务数
- [ ] 服务提交 `staging` / `prod` 的 `pipelineId` 与系统值不一致时，保存不报错且实际未变
- [ ] 运行系统流水线时传入 `serviceId`，`history.service_id` 与 `node_params` 均按该服务生效
- [ ] `GET /pipeline/system/pipelines` 固定返回 `staging` / `prod` 两条，未配置时 `pipelineId` 为空而不是 404

### 复制规则

- [ ] `stageId` / `nodeId` 全新，`configId` 保留（`copy` 与 `apply` 两条路径均需验证）
- [ ] `envId`、`taskId` 为空；`pomPath`、`waitTime`、`maxWait`、`deleteBranch`、HTTP 参数保留

### 历史

- [ ] `GET /pipeline/{pipelineId}/histories` 分页正确，`branch`/`status` 筛选生效
- [ ] `commitId`、`commitUser`、`currentStageName`、`stageDone/stageTotal` 正确
- [ ] `status` 接口返回 `stageList` 且 `nodeStatusList` 仍在，旧页面轮询不受影响
- [ ] 运行时不传 body，`git_bind.is_choose` 行为与改造前一致

### 服务绑定

- [ ] 三阶段绑定查询固定返回三条（`dev` / `staging` / `prod`），`mode` 正确
- [ ] 平台未应用系统流水线时，`staging` / `prod` 返回 `pipelineId=null` 且不报错
- [ ] `nodeParams` 中 `stageId` 不属于实际生效流水线的条目被忽略，其余正常保存
- [ ] 运行生产阶段时，`percent` 按服务配置覆盖值判定

### 变更

- [ ] `default` 分支创建变更后分支存在，`branchCreated=true`
- [ ] 删除变更时分支被流水线绑定，`branchDeleted=false` 且记录已删

---

## 附录：接口清单速查

| 类型 | 方法与路径 |
| --- | --- |
| 新增 | `GET /pipeline/templates`、`GET /pipeline/template/{id}`、`POST /pipeline/template`、`PUT /pipeline/template`、`DELETE /pipeline/template/{id}` |
| 新增 | `POST /pipeline/template/{id}/copy`（服务，仅 `dev`） |
| 新增 | `POST /pipeline/template/{id}/apply`（平台，仅 `staging` / `prod`） |
| 新增 | `GET /pipeline/system/pipelines`（预发 / 生产各一条的当前系统流水线） |
| 新增 | `GET /pipeline/{serviceId}/bindings`、`PUT /pipeline/{serviceId}/binding` |
| 扩展 | `GET /pipeline/{pipelineId}/histories`（+分页、+筛选、+字段） |
| 扩展 | `GET /pipeline/histories/{historyId}/status`（+`stageList`） |
| 扩展 | `POST /pipeline/{pipelineId}`（+可选 body，系统流水线需 `serviceId`） |
| 扩展 | `POST /pipeline/change`、`DELETE /pipeline/{serviceId}/change/{changeId}`（+返回值） |
| 不变 | `GET /pipeline/{serviceId}/list`、`GET /pipeline/detail/{pipelineId}`、`GET /pipeline/{serviceId}/{pipelineId}/latest/history`、`GET /pipeline/{pipelineId}/git/binds`、`GET /pipeline/nodes`、`GET /pipeline/actions`、`GET /pipeline/system/config/pipe` |
