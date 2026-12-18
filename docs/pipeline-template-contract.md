# 流水线模版与三阶段发布 改造需求说明

> 提出方：`windy-ui` 前端
> 关联文档：`docs/pipeline-param-model-contract.md`（参数/断言模型，可单独排期）
>
> 本文按后端评估口径组织：先给数据模型，再给接口（明确标注「新增」还是「在现有接口上扩展」），最后给迁移与工作量评估点。所有接口前缀沿用现有 `/v1/devops`，路径命名沿用现有 `pipeline` 域风格。
>
> **当前定稿模型**：预发 / 生产阶段**默认所有应用共用一条**系统流水线；系统管理员可**按应用指定专用流水线（灰度）**，同一应用同一阶段多次指定时**只保留最新一条**；应用负责人不可配置预发 / 生产流水线。开发阶段**不设默认（当前使用）流水线**：服务可关联多条开发流水线，触发运行时在弹窗中选择要执行的流水线；执行历史按「服务 + 阶段」跨流水线查询。

---

## 一、背景与目标

现有流水线是「按服务手工搭建」：新建流水线时加载一份全局默认配置（`GET /pipeline/system/config/pipe`），服务负责人在这份配置上增删节点。带来的问题：

1. 每个服务都要从零调整编排，标准流程（构建 → 部署 → 回归）无法沉淀
2. 发布过程实际上分**开发、预发、生产**三个阶段，每个阶段的流程不同（生产有审批卡点），但现有模型里没有「阶段」概念，三条流水线只能靠名字区分
3. 执行历史只有一条「按流水线」的查询，页面上无法以「服务 + 阶段」的视角看发布进展

本次改造目标：

1. 引入**流水线模版**，模版是一次完整编排，是平台统一流程的沉淀
2. **开发阶段**流水线由服务自主管理：服务可关联多个开发流水线模版，关联即从模版复制创建一条属于服务自己的流水线（也可继续手工维护）
3. **预发 / 生产阶段**流水线由系统管理员通过模版应用维护：**默认每个阶段全公司共用一条**，也可**为某个应用指定专用流水线**（灰度场景）；同一应用同一阶段重复指定只保留最新一条；预发 / 生产流水线的编排与节点参数均不可编辑，服务侧仅可查看
4. 提供执行历史列表与阶段明细，支撑「按服务看三次发布进展」

---

## 二、改造范围

| 改造项 | 类型 | 数量 |
| --- | --- | --- |
| 模版表与模版 CRUD | 新增 | 1 张表 + 5 个接口 |
| 模版复制到服务（仅开发阶段） | 新增 | 1 个接口 |
| 模版应用（预发 / 生产：全局共用或指定应用专用） | 新增 | 1 个接口 |
| 全公司共用流水线 / 应用专用流水线展示与移除 | 新增 | 3 个接口 |
| 服务阶段绑定（含节点参数） | 新增 | 1 张表 + 2 个接口 |
| 执行历史列表（按服务 + 阶段） | **新增** | 1 个（`GET /pipeline/histories?serviceId&stage`），跨该服务该阶段下全部流水线 |
| 执行历史列表（按流水线） | **扩展现有接口** | 1 个（`GET /pipeline/{pipelineId}/histories`） |
| 历史阶段明细 | **扩展现有接口** | 1 个（`GET /pipeline/histories/{historyId}/status`） |
| 按分支运行 | **扩展现有接口** | 1 个（`POST /pipeline/{pipelineId}`） |
| 字段补充 | 扩列 | `pipeline`（+`scope`/`stage`）、`pipeline_history`（+`service_id`/`scope`/`stage`；历史写入 `pipeline_name`）、`pipeline_service_binding`（`pipeline_id` 默认空串） |
| 变更创建 / 删除 | 扩展返回值 | 2 个接口，不改请求体 |

---

## 三、业务流程与数据关系

### 3.1 对象关系

```
pipeline_template（模版，适用阶段 dev / staging / prod）
        │  模版内部 stage.pipelineId / node.pipelineId 一律指向模版自身 templateId
        │
        ├─ ① 服务自助复制（仅 dev）──▶ pipeline(scope=service, stage=dev)  服务私有，可保留多条，不设默认（当前使用）流水线
        │
        ├─ ② 管理员应用（staging / prod，serviceId 为空）
        │        ──▶ pipeline(scope=system, serviceId="", stage=...)  全公司共用，每阶段仅一条（应用时删除旧实例）
        │
        └─ ③ 管理员指定应用（staging / prod，serviceId 非空）
                 ──▶ pipeline(scope=service, stage=...)  应用专用，同一应用同阶段仅保留最新一条（应用时删除旧专用实例）

pipeline(scope=service/system, stage)
        │ 被服务按阶段引用
        ▼
pipeline_service_binding（service_id + stage 唯一）
        │  dev          ：pipeline_id 恒为空串（不设默认流水线）；node_params 按流水线隔离（条目带 pipelineId）
        │  staging/prod ：pipeline_id = 应用专用流水线 ID；空串表示跟随全局共用流水线（scope=system）
        ▼
pipeline_history（一次执行，记录 pipeline_id / scope / stage / service_id / branch / commit_*）
        │ 明细
        ▼
node 执行状态（现有 node_status 表，按 nodeId 关联）
```

### 3.2 阶段取值与职责划分

`stage` 枚举固定为 `dev` / `staging` / `prod`（开发 / 预发 / 生产）。模版适用阶段同样只有这三个；历史遗留的 `common` 在读取 / 保存时归一为 `dev`，迁移脚本将存量 `common` 更新为 `dev`。

| 阶段 | 流水线归属 | 条数 | 谁可以改编排 | 服务可改什么 |
| --- | --- | --- | --- | --- |
| `dev` | 服务私有（`scope=service`、`stage=dev`） | 每服务可保留多条（每次从模版复制新建一条） | 服务 owner | 编排 + 节点参数 |
| `staging` | 默认全公司共用（`scope=system`、`stage=staging`）；可按应用专用（`scope=service`、`stage=staging`） | 全局 1 条 + 每应用至多 1 条专用 | 系统管理员（通过模版应用） | 仅节点参数 |
| `prod` | 默认全公司共用（`scope=system`、`stage=prod`）；可按应用专用（`scope=service`、`stage=prod`） | 全局 1 条 + 每应用至多 1 条专用 | 系统管理员（通过模版应用） | 仅节点参数 |

约束：

1. **模版独立**：模版内 stage / node 的 `pipelineId` 指向模版自身 `templateId`；模版保存时复用已有 `stageId`，复制 / 应用时深拷贝并重新生成全部 `stageId` / `nodeId`，不回写模版
2. **dev**：一个服务可关联多个开发流水线模版，每次关联（`copy`）都创建一条全新流水线；**不设默认（当前使用）流水线**，触发运行时由用户在弹窗中选择要执行的流水线；旧开发流水线保留，不删除，避免历史丢失；**同一服务同一模版不可重复关联**（已关联的模版在关联弹窗中不可再选，后端返回 `TEMPLATE_ALREADY_LINKED`）
3. **staging / prod 默认共用**：每个阶段只有一条全局系统流水线（`scope=system`、`service_id=''`），所有应用默认使用它；管理员重新应用会删除旧全局实例并生成新实例（**只保留最新一条**），同时重置跟随默认绑定的服务的 `node_params`（拥有有效专用流水线的服务跳过），返回受影响服务数
4. **应用专用（灰度）**：管理员可指定某应用在某阶段使用专用流水线（`scope=service`、`stage=该阶段`）；同一应用同阶段重复指定时会先删除旧专用实例，**只保留最新一条**，并重置该应用的 `node_params`；不影响其他应用及全局默认；移除专用流水线后该应用恢复跟随全局默认
5. **应用负责人不可配置预发 / 生产**：服务提交 `staging` / `prod` 绑定时提交的 `pipelineId` 一律忽略（有有效专用沿用专用，否则保存空串表示跟随全局默认）；未配置全局流水线且无专用时返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`
6. **阶段流水线锁定**：`scope=system` 或 `stage ∈ {staging, prod}` 的流水线不允许通过流水线 CRUD 修改 / 删除（返回 `SYSTEM_PIPELINE_LOCKED`）；编排修改唯一入口是模版复制 / 应用
7. **运行约束**：运行全局系统流水线必须传 `serviceId`；若该服务在该阶段已有专用流水线，则不能走全局系统流水线运行（应使用专用流水线，否则返回 `SERVICE_DEDICATED_PIPELINE_EXIST`）

### 3.3 关于「按服务 + 阶段查历史」的设计决策

**新增 `GET /v1/devops/pipeline/histories?serviceId=&stage=&page=&size=&branch=&status=`**，按服务 + 阶段跨流水线分页查询历史：

1. 开发阶段不设默认流水线，一个服务下可关联多条开发流水线；工作台「执行历史」需要展示该服务该阶段下**全部流水线**的执行记录，仅按 `binding.pipelineId` 查询已不成立
2. `stage=dev` 时同时包含 `stage IS NULL`（手工创建的开发流水线历史）；`staging` / `prod` 按 `stage` 精确匹配；`serviceId` 必传
3. 历史项中的「执行阶段 / 阶段进度」（`currentStageName` / `stageDone` / `stageTotal`）按每条历史自己的 `pipelineId` 计算对应阶段拓扑，并按 `pipelineId` 缓存避免重复查询
4. 原 `GET /pipeline/{pipelineId}/histories`（按单条流水线）**保留不删**，兼容既有调用
5. 历史写入时补充 `pipeline_name` 快照，列表新增「流水线」列可直接展示名称（旧数据为空时回退 `pipelineId`）

---

## 四、数据模型

### 4.1 新增表 `pipeline_template`

```sql
CREATE TABLE `pipeline_template` (
  `template_id`      VARCHAR(64)  NOT NULL COMMENT '模版ID',
  `template_name`    VARCHAR(128) NOT NULL COMMENT '模版名称',
  `stage`            VARCHAR(16)  NOT NULL DEFAULT 'dev' COMMENT '适用阶段：dev/staging/prod',
  `description`      VARCHAR(512) DEFAULT NULL COMMENT '模版说明',
  `stage_list`       LONGTEXT     NOT NULL COMMENT '编排JSON，与 pipeline.stage_list 结构一致',
  `built_in`         TINYINT      NOT NULL DEFAULT 0 COMMENT '1=内置模版，不可删除',
  `copy_count`       INT          NOT NULL DEFAULT 0 COMMENT '被复制/应用次数',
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

- `stage_list` 与 `pipeline.stage_list` **同构**；模版内部 `stage.pipelineId` / `node.pipelineId` 指向模版自身 `templateId`，`node.stageId` 指向所属 stage
- 内置模版（`built_in=1`）由现有 `system/config/pipe` 那份全局配置迁移而来，保证改造后仍有开箱即用的模版
- 不做版本号：模版修改不影响已复制 / 已应用的流水线（快照语义）

### 4.2 新增表 `pipeline_service_binding`

```sql
CREATE TABLE `pipeline_service_binding` (
  `id`          BIGINT      NOT NULL AUTO_INCREMENT,
  `service_id`  VARCHAR(64) NOT NULL COMMENT '服务ID',
  `stage`       VARCHAR(16) NOT NULL COMMENT 'dev/staging/prod',
  `pipeline_id` VARCHAR(64) NOT NULL DEFAULT '' COMMENT 'dev=恒为空串（不设默认流水线）；staging/prod=应用专用流水线ID，空串=跟随全局共用流水线',
  `node_params` LONGTEXT    DEFAULT NULL COMMENT '节点参数覆盖 JSON，结构见 §5.5',
  `create_time` BIGINT      DEFAULT NULL,
  `update_time` BIGINT      DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_service_stage` (`service_id`, `stage`)
) COMMENT='服务阶段流水线绑定';
```

`uk_service_stage` 保证「一个服务一个阶段一条记录」，同时避免并发写入产生两条。

同一张表三种语义：

- `dev`：`pipeline_id` 恒为空串（不设「当前使用」的开发流水线），`node_params` 承载该服务所有开发流水线的节点参数覆盖，每个条目通过 `pipelineId` 区分所属流水线，互不覆盖
- `staging` / `prod` + `pipeline_id` 非空：该应用在该阶段使用专用流水线（由管理员通过模版应用写入）
- `staging` / `prod` + `pipeline_id` 为空串：跟随全局共用系统流水线

查询接口额外返回非持久化字段 `mode`（`service` / `system` / `dedicated`），由服务端解析得出。

### 4.3 既有表扩列

```sql
-- 流水线：记录来源模版、归属与阶段
ALTER TABLE `pipeline`
  ADD COLUMN `template_id`   VARCHAR(64)  DEFAULT NULL COMMENT '来源模版ID，手工创建为空',
  ADD COLUMN `template_name` VARCHAR(128) DEFAULT NULL COMMENT '模版名称快照，模版删除后仍可展示',
  ADD COLUMN `scope`         VARCHAR(16)  NOT NULL DEFAULT 'service' COMMENT 'service=服务私有 system=全局共用',
  ADD COLUMN `stage`         VARCHAR(16)  DEFAULT NULL COMMENT '所属阶段：dev/staging/prod；手工流水线可为空（视为 dev）';
```

**不新增 `uk_pipeline_system_stage` 唯一索引**：全局共用流水线每阶段仅一条由应用层保证——`apply` 时删除旧全局实例再创建新实例（只保留最新一条）；应用专用流水线同一应用同阶段同样先删除旧实例再创建。索引数量保持不变（58 张表 / 110 个索引）。

```sql
-- 执行历史：记录执行服务与工作台列表核心字段
ALTER TABLE `pipeline_history`
  ADD COLUMN `service_id`       VARCHAR(64)  DEFAULT NULL COMMENT '执行归属服务 （全局系统流水线必填）',
  ADD COLUMN `scope`            VARCHAR(16)  DEFAULT NULL COMMENT '流水线归属快照 system=全局默认 service=服务或应用专用',
  ADD COLUMN `stage`            VARCHAR(16)  DEFAULT NULL COMMENT '适用阶段快照 dev/staging/prod，手工流水线为空',
  ADD COLUMN `commit_id`        VARCHAR(64)  DEFAULT NULL COMMENT '提交ID（40位 ）',
  ADD COLUMN `commit_user`      VARCHAR(128) DEFAULT NULL COMMENT '提交人',
  ADD COLUMN `commit_message`   VARCHAR(512) DEFAULT NULL COMMENT '提交说明',
  ADD COLUMN `current_stage_id` VARCHAR(64)  DEFAULT NULL COMMENT '当前/最后执行的阶段ID',
  ADD KEY `idx_history_pipeline_time` (`pipeline_id`, `create_time`);
```

说明：

- `service_id` 在调度写历史时落库：全局共用流水线取本次运行请求的 `serviceId`； 开发 / 专用流水线取 `pipeline.service_id`；`resume` 优先沿用历史 `service_id`， 为空回退 `pipeline.service_id`
- `scope` / `stage` 在创建历史时从流水线记录拷贝快照：调度写历史取 `pipeline.scope` / `pipeline.stage`，console 经 `PipelineHistoryCommand` 建历史时同样以流水线当前配置为准（调用方传入只做兜底），存量 SQLite 历史在 v13 迁移时按所属流水线回填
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
- `stage` 支持逗号分隔多值（如 `dev` / `staging,prod`），后端按 `IN` 查询；模版管理页用「开发流水线模版」与「预发 / 生产流水线」两个页签分别请求
- 模版 `stage` 只允许 `dev` / `staging` / `prod`；历史 `common` 读取与保存时归一为 `dev`（`common` 不再出现在枚举中）
- 更新时按前端回传的 `stageId` 复用，缺失则新建，`stage_list` 中不存在的阶段删除；后端同时校正 `stage.pipelineId` / `node.pipelineId = templateId`、`node.stageId` 指向所属阶段
- `stageId` 生命周期约定：模版保存**复用**，仅在复制（`copy`）/ 应用（`apply`）时重新生成。服务级节点参数依赖该约定定位阶段

### 5.2 模版落地到流水线

模版本身不直接对外提供服务，需要实例化成 `pipeline`，三条业务路径共用同一套深拷贝规则：

| 路径 | 接口 | 使用人 | 目标阶段 | 产物 |
| --- | --- | --- | --- | --- |
| 服务自助复制 | `POST /pipeline/template/{id}/copy` | 服务 owner（工作台开发环境「发布配置 - 关联流水线」，或模版管理页开发模版「关联到服务」） | 仅 `dev` | 新建 `pipeline(scope=service, stage=dev)`（名称默认 `模版名-dev`），旧开发流水线保留；同一服务同一模版不可重复关联 |
| 管理员应用（默认共用） | `POST /pipeline/template/{id}/apply`，`serviceId` 为空 | 系统管理员（模版管理页触发） | `staging` / `prod` | 删除旧全局实例后新建 `pipeline(scope=system, serviceId="", stage=目标阶段)`，只保留最新一条 |
| 管理员指定应用 | `POST /pipeline/template/{id}/apply`，`serviceId` 非空 | 系统管理员（模版管理页「按应用指定专用流水线」） | `staging` / `prod` | 删除该应用该阶段旧专用实例后新建 `pipeline(scope=service, serviceId=应用ID, stage=目标阶段)`，只保留最新一条 |

#### 5.2.1 服务自助复制（仅开发阶段）

`POST /v1/devops/pipeline/template/{templateId}/copy`

```json
{ "serviceId": "S-1", "stage": "dev" }
```

`pipelineName` 可选，不传时默认 `模版名-dev`（前端关联弹窗不再自定义流水线名称）。

后端实现步骤：

1. 校验：目标阶段只能是 `dev`（`staging` / `prod` 返回 `COPY_STAGE_INVALID`）；模版 `stage` 必须为 `dev`（否则 `TEMPLATE_STAGE_MISMATCH`）；服务必须存在；该服务同阶段已基于此模版创建过流水线时返回 `TEMPLATE_ALREADY_LINKED`（不可重复关联）
2. 深拷贝 `stage_list`，重新生成 `stageId` / `nodeId`，保留 `configId`，清空 `envId` / `taskId` 等跨服务资源参数
3. **每次复制都新建一条 `pipeline`**（`pipelineId` 新生成）：`service_id`、`pipeline_name`（默认 `模版名-dev`）、`pipeline_type=STAGE`、`execute_type=1`、`scope=service`、`stage=dev`、`template_id`、`template_name`
4. **不写 `pipeline_service_binding`**（开发阶段不设默认流水线）：不清空、不覆盖已有开发流水线的 `node_params`；旧开发流水线保留，不删除
5. `pipeline_template.copy_count + 1`

返回：`{ "pipelineId": "P-10086" }`

#### 5.2.2 管理员应用（预发 / 生产；全局共用或指定应用专用）

`POST /v1/devops/pipeline/template/{templateId}/apply`（权限沿用 `PIPELINE_WRITE`）

```json
// serviceId 为空：生成 / 替换全公司共用流水线
{ "stage": "staging", "serviceId": "", "pipelineName": "预发环境统一流水线" }
// serviceId 非空：为指定应用生成 / 替换专用流水线
{ "stage": "staging", "serviceId": "S-1", "pipelineName": "订单服务-预发流水线" }
```

后端实现步骤：

1. 校验：目标阶段只能是 `staging` / `prod`（否则 `APPLY_STAGE_INVALID`）；模版 `stage` 必须等于目标阶段（否则 `TEMPLATE_STAGE_MISMATCH`）
2. 深拷贝 `stage_list`，重新生成 `stageId` / `nodeId`，保留 `configId`，按白名单处理 `configDetail.paramList`
3. `serviceId` 为空（全局共用）：
   - 重置跟随默认绑定的服务：遍历该阶段已有绑定，跳过拥有有效专用流水线的服务；对其余绑定重置为 `pipeline_id=''`、`node_params=[]`，统计原本有参数被重置的服务数
   - 删除旧的全局系统流水线（`scope=system AND stage=目标阶段`，级联删除阶段 / 节点 / 绑定 / 执行历史）
   - 新建全局流水线（`service_id=''`、`scope=system`、`stage=目标阶段`、`template_id` / `template_name` 记录来源模版）
4. `serviceId` 非空（应用专用）：
   - 校验服务存在
   - 收集该应用该阶段旧专用流水线（`scope=service AND service_id=应用ID AND stage=目标阶段`，并兼容旧数据中绑定指向的专用实例），逐一级联删除（只保留最新一条）
   - 新建专用流水线（`service_id=应用ID`、`scope=service`、`stage=目标阶段`、`template_id` / `template_name`）
   - 写入该应用该阶段绑定：`pipeline_id=新专用流水线ID`、`node_params=[]`；`resetAffected` 为原绑定存在参数时的 `1`，否则 `0`
5. `pipeline_template.copy_count + 1`

返回：

```json
{ "pipelineId": "P-SYS-STAGING", "resetAffected": 12 }
```

> 说明：**不再复用旧 `pipelineId`**。重新应用时旧全局（或旧专用）实例会被级联删除，新实例生成全新 `pipelineId` / `stageId` / `nodeId`；全局应用只影响跟随默认的服务（返回 `resetAffected` 为被重置参数的服务数），专用应用只影响该应用（`resetAffected` 为 0 或 1）。应用负责人提交的 `staging` / `prod` 绑定 `pipelineId` 一律忽略。

#### 5.2.3 查询全公司共用系统流水线（模版管理页展示）

`GET /v1/devops/pipeline/system/pipelines`

模版管理页把预发 / 生产单独成区展示，不跟开发模版混排，需要能直接看到当前生效的全局共用流水线。固定返回两条（`staging` / `prod`），未配置时 `pipelineId` 为空：

```json
{
  "data": [
    { "stage": "staging", "pipelineId": "P-SYS-STAGING", "pipelineName": "预发环境统一流水线",
      "serviceId": "", "templateId": "T-1", "templateName": "预发标准发布", "stageCount": 3,
      "updateTime": 1796285000000, "scope": "system" },
    { "stage": "prod", "pipelineId": null, "pipelineName": null,
      "serviceId": null, "templateId": null, "templateName": null, "stageCount": 0,
      "updateTime": null, "scope": "system" }
  ]
}
```

- 只返回 `scope=system` 且 `stage=该阶段` 的最新一条（应用层已保证只有一条）
- 不返回 `stageList`；管理员点「查看当前编排」时前端再调 `GET /pipeline/detail/{pipelineId}`
- `stageCount` 由后端按 `pipeline_stage` 统计后返回

#### 5.2.4 应用专用流水线查询与移除

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/devops/pipeline/system/service-pipelines?stage=&serviceId=` | 查询应用专用流水线；`stage` 必传且只能 `staging` / `prod`；`serviceId` 可选（为空返回全部应用） |
| DELETE | `/v1/devops/pipeline/system/service-pipeline/{serviceId}/{stage}` | 移除某应用某阶段的专用流水线，恢复跟随全局共用流水线 |

查询返回项字段：`stage / pipelineId / pipelineName / serviceId / serviceName / templateId / templateName / stageCount / updateTime / scope=service`，按 `updateTime` 倒序。

移除逻辑：校验阶段为 `staging` / `prod`、服务存在；级联删除该应用该阶段的旧专用流水线；将绑定重置为 `pipeline_id=''`、`nodeParams=[]`（跟随全局默认）；返回 `true`。

### 5.3 执行历史

#### 5.3.1 `GET /v1/devops/pipeline/histories`（新增，按服务 + 阶段查询）

工作台历史列表使用，跨该服务该阶段下的全部流水线分页查询：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `serviceId` | string | **必传**，执行归属服务；为空返回 `NOT_FOUND_SERVICE` |
| `stage` | string | 可选，`dev` / `staging` / `prod`；`dev` 同时包含 `stage IS NULL`（手工开发流水线） |
| `page` / `size` | int | 可选，默认 1 / 10 |
| `branch` | string | 可选，分支模糊匹配 |
| `status` | int | 可选，1成功/2失败/3超时/4运行中 |

返回结构 `PageSize{total, data}`，`data[]` 字段与 §5.3.2 一致（含 `pipelineId` / `pipelineName` / `scope` / `stage` / `serviceId` / `currentStageName` / `stageDone` / `stageTotal` 等）。

#### 5.3.2 `GET /v1/devops/pipeline/{pipelineId}/histories`（扩展现有接口）

现有接口无分页参数、无调用方，本次扩展：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `page` / `size` | int | **新增**，默认 1 / 10 |
| `serviceId` | string | **新增**，可选；全局系统流水线作为过滤条件只返回该服务的历史；开发 / 专用流水线忽略该条件（历史天然归属单服务，传入时需与流水线归属一致） |
| `branch` | string | **新增**，分支模糊匹配 |
| `status` | int | **新增**，1成功/2失败/3超时/4运行中 |

返回结构由数组改为 `PageSize{total, data}`，`data[]` 在原字段基础上**新增**：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `serviceId` | string | **新增**，执行归属服务（`pipeline_history.service_id`） |
| `scope` | string | **新增**，流水线归属快照（`system` / `service`） |
| `stage` | string | **新增**，适用阶段快照（`dev` / `staging` / `prod`，手工流水线为空） |
| `commitId` | string | 40 位，前端截 8 位 |
| `commitUser` | string | |
| `commitMessage` | string | |
| `currentStageId` | string | |
| `currentStageName` | string | 列表「执行阶段」列 |
| `stageTotal` / `stageDone` | int | 共几个阶段 / 已完成几个 |
| `startTime` / `endTime` / `duration` | long | 「执行时间」列与耗时 |
| `triggerType` / `triggerUser` | int / string | 1手动 / 2代码提交 / 3定时 |

> 若后端已有等价字段，直接映射即可，不强制新命名。

#### 5.3.3 `GET /v1/devops/pipeline/histories/{historyId}/status`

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

- `serviceId`：
  - 全局系统流水线（`scope=system`）**必传**（否则 `PIPELINE_SERVICE_REQUIRED`），后端校验服务存在，并用于定位该服务的 `node_params`、写入 `history.service_id`；若该服务在同阶段已有专用流水线，则拒绝运行全局流水线并返回 `SERVICE_DEDICATED_PIPELINE_EXIST`（应运行专用流水线）
  - 开发 / 应用专用流水线（`scope=service`）以 `pipeline.service_id` 为准，可不传；若传入且与流水线归属不一致则返回 `PIPELINE_NOT_BELONG_SERVICE`
- 传 `branch` 时：写入 `history.branch`，并取该分支最新提交写入 `commit_id / commit_user / commit_message`；**不修改** `git_bind.is_choose`；取提交失败只告警不阻塞运行
- 不传时：沿用现有逻辑，旧页面不受影响
- 防重入：最新历史按 `(pipelineId, 生效serviceId)` 查询（系统流水线按服务隔离，开发 / 专用流水线仍按流水线）；最新历史 `RUNNING` 返回 `PIPELINE_IS_RUNNING`
- 返回 `historyId` 语义不变
- 阶段流水线不提供编排修改接口，运行是服务侧唯一能触发它的动作

### 5.5 服务阶段绑定（新增）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/devops/pipeline/{serviceId}/bindings` | 查服务三个阶段绑定（固定返回 3 条） |
| PUT | `/v1/devops/pipeline/{serviceId}/binding` | 保存某阶段节点参数（`dev` 通过 `pipelineId` 指定为哪条开发流水线保存，不保存「当前流水线」） |

GET 返回（后端解析出当前生效流水线与模式，前端无需再查）：

```json
{
  "data": [
    { "stage": "dev", "mode": "service", "pipelineId": "", "pipelineName": "", "nodeParams": [ { "pipelineId": "P-1", "stageId": "ST-1", "nodeId": "EN-11", "scope": "inputs", "key": "pomPath", "value": "pom.xml" } ] },
    { "stage": "staging", "mode": "system", "pipelineId": "P-SYS-STAGING", "pipelineName": "预发环境统一流水线", "nodeParams": [] },
    { "stage": "prod", "mode": "dedicated", "pipelineId": "P-PROD-S1", "pipelineName": "订单服务-生产流水线", "nodeParams": [ ... ] }
  ]
}
```

`mode` 取值与含义：

- `service`：`dev` 阶段不设默认流水线，`pipelineId` / `pipelineName` 恒为空串，`nodeParams` 返回该服务全部开发流水线的参数覆盖（按 `pipelineId` 隔离）
- `system`：`staging` / `prod` 阶段，应用无专用流水线，取当前全局共用系统流水线；平台尚未配置时 `pipelineId` 为空，前端展示「待平台配置」，不可编辑
- `dedicated`：`staging` / `prod` 阶段，该应用已配置专用流水线，`pipelineId` / `pipelineName` 为专用流水线

`nodeParams` 返回前会按所属流水线过滤掉无效的 `stageId` / `nodeId` 条目：`dev` 按每条参数的 `pipelineId` 校验其是否属于本服务开发流水线（旧数据缺 `pipelineId` 时按 `stageId` 反查所属流水线并补齐），`staging` / `prod` 按实际生效流水线校验。

PUT 请求体：

```json
{
  "stage": "prod",
  "pipelineId": "P-PROD-S1",
  "nodeParams": [
    { "pipelineId": "P-PROD-S1", "stageId": "ST-3", "nodeId": "EN-31",
      "scope": "assertions", "key": "percent", "value": 95 }
  ]
}
```

约束：

1. `nodeParams` 整存整取，前端每次提交完整数组
2. `stage=dev`：`pipelineId` 指定本次保存的参数覆盖归属哪条开发流水线，必须归属当前服务、非系统流水线且阶段匹配（否则 `BINDING_PIPELINE_INVALID`）；保存时仅替换该流水线的参数条目，**保留**其他开发流水线的已有参数，绑定行 `pipeline_id` 恒保存为空串
3. `stage=staging/prod`：**忽略提交的 `pipelineId`**；已有有效专用流水线则沿用专用（保存 `pipeline_id=专用ID`），否则必须存在全局共用系统流水线（不存在返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`）并保存 `pipeline_id=''` 表示跟随默认
4. `stageId` 必须属于实际生效流水线（`dev` 为参数所属 `pipelineId` 的流水线），`nodeId` 非空时必须属于该阶段，否则忽略该条并记录 warn；保存后的参数条目统一补齐 `pipelineId`
5. `nodeId` 为空表示「该阶段所有同 `key` 的节点」，非空表示精确到节点
6. `scope` 取 `inputs` / `assertions`，缺省为 `inputs`
7. 运行时合并顺序：Action 默认值 → stage 实例值 → `nodeParams` → 运行参数（详见参数模型文档）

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

`copy`（服务开发阶段）与 `apply`（全局共用 / 应用专用）**共用同一套深拷贝规则**，差异只在产物 `scope`、目标阶段与旧实例处理。

模版保存与实例化时的引用处理：

| 字段 | 模版保存 | 复制 / 应用生成流水线 |
| --- | --- | --- |
| `stage.pipelineId` / `node.pipelineId` | 统一指向模版自身 `templateId` | 由 `createNewStage` 重建为流水线 `pipelineId` |
| `stage.stageId` | 已有值复用，缺失生成 | 全新生成 |
| `node.nodeId` / `node.stageId` | 已有 `nodeId` 复用，`stageId` 指向所属 stage | 全新生成 |
| `stageName` / `type` / `configId` | 原样保留 | 原样保留 |
| `configDetail.actionId` / `compareInfo` | 原样保留 | 原样保留 |
| `configDetail.paramList.taskId`（TEST） | 保留 | 置空 |
| `configDetail.paramList.envId`（DEPLOY） | 保留 | 置空 |
| `configDetail.paramList.pomPath`（BUILD） | 保留 | 保留 |
| `configDetail.paramList.waitTime`（WAIT） | 保留 | 保留 |
| `configDetail.paramList.maxWait`（APPROVAL） | 保留 | 保留 |
| `configDetail.paramList.deleteBranch`（MERGE） | 保留 | 保留 |
| HTTP 动态参数 | 保留 | 保留 |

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
| 现有全局默认配置 | 迁移为 `built_in=1` 的模版，`stage='dev'`；旧接口 `GET /pipeline/system/config/pipe` **保留不删**，旧页面继续使用 |
| 历史 `common` 模版 | 读取 / 保存归一为 `dev`；SQLite 迁移脚本执行 `UPDATE pipeline_template SET stage='dev' WHERE stage='common'`，MySQL 脚本同步 |
| 系统流水线初始状态 | `staging` / `prod` 初始不存在全局共用流水线，需系统管理员从模版「应用」一次；在此之前绑定返回 `mode=system` 且 `pipelineId` 为空，服务侧工作台对应页面展示「待平台配置」 |
| 应用专用流水线 | 无初始数据；管理员在模版管理页「按应用指定专用流水线」中应用，同一应用同阶段只保留最新一条；移除后恢复跟随全局默认 |
| 现有流水线 | `template_id` 为空、`scope='service'`；`stage` 为空的手工流水线归入 `dev`，可在运行弹窗中选择，不强制来自模版；旧阶段复制流水线（`stage` 为空但 `template_id` 非空）兼容识别为对应阶段流水线 |
| 现有开发绑定 | 存量 `dev` 绑定行可能仍带 `pipeline_id`：查询时忽略并返回空串，下次保存即清理为空串；存量 `nodeParams` 缺 `pipelineId` 时按 `stageId` 反查所属开发流水线并补齐 |
| 现有历史 | `service_id` 为空，列表展示按流水线维度即可；`commit_*` 为空展示 `-`；`current_stage_id` 为空时回退展示 `-` |
| 流水线重建 | 重新从模版复制（dev）会生成新流水线且旧流水线保留；重新应用（staging / prod）会**级联删除旧全局或旧专用实例**（阶段、节点、绑定、执行历史）并生成全新 `stageId`，原 `nodeParams` 失效并按范围返回 `resetAffected` |
| 旧接口 | `POST /pipeline/{pipelineId}` 不传 body 时行为不变（开发流水线）；`GET /pipeline/histories/{historyId}/status` 保留 `nodeStatusList`；`GET /pipeline/{pipelineId}/histories` 返回结构变为分页对象，**改造前旧页面无调用方**（仅新工作台使用），风险为零 |
| 隔离 | 全局系统流水线 `service_id=''`，不会进入服务私有流水线列表；应用专用流水线归属对应服务，可随服务列表展示，但 `updatePipeline` / `deletePipeline` 对 `scope=system` 或 `stage ∈ {staging, prod}` 一律返回 `SYSTEM_PIPELINE_LOCKED` |

迁移脚本要求：

1. 幂等，可重复执行
2. 默认配置 → 内置模版、`stage='common'` → `'dev'`、扩列（`scope` / `stage` / `service_id`）均可重复执行
3. SQLite：`SqliteDataSourceFactory.SCHEMA_VERSION = 13`，`fromVersion < 12` 时用 `addColumnIfMissing` 补列并更新 `pipeline_template.stage`，`fromVersion < 13` 时补 `pipeline_history` 的 `scope` / `stage` 等列并回填；`windy-sqlite-{schema,data}.sql` 由 `shell/tools/gen_sqlite_schema.py` 生成，表 58 / 索引 110 不变
4. 执行后校验：`SELECT COUNT(*) FROM pipeline_template WHERE built_in=1` 应为 1，且 `stage_list` 可被现有 `stageList` 结构解析

---

## 九、工作量评估点

| 项 | 内容 | 依赖 |
| --- | --- | --- |
| DDL | 2 张新表 + 扩列（`pipeline` 2 列、`pipeline_history` 3 列、`binding.pipeline_id` 默认空串、模版 `stage` 默认 `dev`），**无索引变更** | 无 |
| 模版 CRUD | 5 个接口 + `stage_list` 解析与引用归一复用流水线现有逻辑 | DDL |
| 模版实例化 | 2 个接口（`copy` / `apply`），`apply` 分全局共用 / 应用专用两分支，共用深拷贝 + id 重生成 + 参数白名单 | 模版 CRUD |
| 系统 / 专用流水线展示 | 3 个接口：全局共用查询、应用专用查询、应用专用移除 | `apply` |
| 服务绑定 | 2 个接口，固定返回 3 条 + `mode` 解析（`service` / `system` / `dedicated`）+ 唯一键 upsert | DDL |
| 历史列表 | 现有接口加分页、`serviceId` 筛选与 4~6 个字段，需 join stage 统计 | DDL |
| 历史明细 | 现有接口追加 `stageList`，按 `stageId` 分组现有 node 状态 | 历史列表 |
| 运行 | 现有接口支持可选 body（含 `serviceId`），系统共享流水线校验专用冲突，取分支最新提交 | 历史字段 |
| 变更 | 2 个接口补返回值，涉及 git 分支创建/删除 | 无 |
| 迁移脚本 | 1 个 | DDL |

**可分期建议**：

- P1（必须先做）：DDL + 模版 CRUD + `copy` + `apply`（全局 / 专用）+ 系统 / 专用流水线查询与移除 + 服务绑定 —— 前端模版管理与发布配置依赖
- P2：历史列表扩展 + 运行 body —— 前端工作台依赖
- P3：变更返回值 + 参数模型（独立文档）

---

## 十、验收要点

### 模版

- [ ] 新建模版后 `stageCount` 正确，详情 `stageList` 与保存内容一致；模版内 `stage.pipelineId` / `node.pipelineId` 等于 `templateId`
- [ ] 模版 `stage` 只接受 `dev` / `staging` / `prod`；历史 `common` 归一为 `dev`
- [ ] 内置模版不可删除；可编辑但 `templateName` 不可改
- [ ] 修改模版后，已复制 / 已应用的流水线内容不变
- [ ] 复制到同一服务的 `dev` 阶段两次，生成两条不同流水线，旧流水线保留；不写 dev 绑定的 `pipeline_id`（恒空串），已有开发流水线的 `nodeParams` 不被重置
- [ ] 对 `staging` / `prod` 调 `copy` 接口返回 `COPY_STAGE_INVALID`；用非 dev 模版调 `copy` 返回 `TEMPLATE_STAGE_MISMATCH`

### 全局共用与应用专用流水线

- [ ] 对同一阶段不带 `serviceId` 调 `apply` 两次，`pipeline` 表中 `scope=system` 且同阶段的记录只有一条，旧全局实例被删除
- [ ] 全局 `apply` 返回的 `resetAffected` 等于该阶段跟随默认且原有参数被重置的服务数，拥有有效专用流水线的服务不计入且参数保留
- [ ] 对同一应用同一阶段带 `serviceId` 调 `apply` 两次，该应用该阶段只有一条专用流水线（旧实例被删除），绑定指向最新一条；其他应用与全局默认不受影响
- [ ] 应用专用 `apply` 的 `resetAffected` 为该应用原绑定有参数则 `1`，否则 `0`
- [ ] `GET /pipeline/system/pipelines` 固定返回 `staging` / `prod` 两条，未配置时 `pipelineId` 为空而不是 404
- [ ] `GET /pipeline/system/service-pipelines?stage=staging` 返回应用专用流水线列表，`stage` 非 `staging` / `prod` 返回业务错误
- [ ] `DELETE /pipeline/system/service-pipeline/{serviceId}/{stage}` 删除专用流水线并将绑定重置为跟随全局默认（`pipeline_id=''`、`nodeParams=[]`）
- [ ] 服务提交 `staging` / `prod` 的 `pipelineId` 与当前值不一致时，保存不报错且实际未变；无全局且无专用时返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`
- [ ] 对 `scope=system` 或 `stage ∈ {staging, prod}` 的流水线执行更新 / 删除返回 `SYSTEM_PIPELINE_LOCKED`
- [ ] 运行全局系统流水线时不传 `serviceId` 返回 `PIPELINE_SERVICE_REQUIRED`；传入已有专用流水线的服务返回 `SERVICE_DEDICATED_PIPELINE_EXIST`
- [ ] 运行全局系统流水线时传入 `serviceId`，`history.service_id` 与 `node_params` 均按该服务生效；`resume` 沿用历史 `service_id`
- [ ] 运行应用专用流水线时 `history.service_id` 为该应用，历史列表按该流水线只看到该应用记录

### 复制规则

- [ ] `stageId` / `nodeId` 全新，`configId` 保留（`copy` 与 `apply` 两条路径均需验证）
- [ ] `envId`、`taskId` 为空；`pomPath`、`waitTime`、`maxWait`、`deleteBranch`、HTTP 参数保留

### 历史

- [ ] `GET /pipeline/histories?serviceId=&stage=` 分页正确，只返回该服务该阶段（`stage=dev` 含 `stage IS NULL`）全部流水线的记录，`branch`/`status` 筛选生效
- [ ] 历史列表返回 `pipelineName`（新执行写入），`currentStageName` / `stageDone` / `stageTotal` 按每条历史自身 `pipelineId` 的阶段拓扑计算
- [ ] `GET /pipeline/{pipelineId}/histories` 分页正确，`branch`/`status` 筛选生效，系统流水线 `serviceId` 筛选生效
- [ ] `commitId`、`commitUser`、`currentStageName`、`stageDone/stageTotal` 正确，返回项带 `serviceId`
- [ ] `status` 接口返回 `stageList` 且 `nodeStatusList` 仍在，旧页面轮询不受影响
- [ ] 运行时不传 body（开发流水线），`git_bind.is_choose` 行为与改造前一致

### 服务绑定

- [ ] 三阶段绑定查询固定返回三条（`dev` / `staging` / `prod`），`mode` 为 `service` / `system` / `dedicated`；`dev` 恒返回 `pipelineId=''`、`pipelineName=''`
- [ ] 平台未应用全局系统流水线且应用无专用时，`staging` / `prod` 返回 `mode=system`、`pipelineId` 为空且查询不报错；保存参数返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`
- [ ] `dev` 保存某条开发流水线的节点参数时，仅替换该 `pipelineId` 的条目，其他开发流水线参数保留；不同开发流水线的参数互不覆盖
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
| 新增 | `POST /pipeline/template/{id}/apply`（`staging` / `prod`；`serviceId` 空=全局共用，非空=应用专用，只保留最新一条） |
| 新增 | `GET /pipeline/system/pipelines`（`staging` / `prod` 全公司共用流水线各一条或空） |
| 新增 | `GET /pipeline/system/service-pipelines?stage&serviceId`（应用专用流水线列表） |
| 新增 | `DELETE /pipeline/system/service-pipeline/{serviceId}/{stage}`（移除应用专用流水线，恢复跟随全局默认） |
| 新增 | `GET /pipeline/{serviceId}/bindings`、`PUT /pipeline/{serviceId}/binding` |
| 新增 | `GET /pipeline/histories?serviceId&stage&page&size&branch&status`（按服务 + 阶段跨流水线查询历史） |
| 扩展 | `GET /pipeline/{pipelineId}/histories`（+分页、+`serviceId` 筛选、+字段） |
| 扩展 | `GET /pipeline/histories/{historyId}/status`（+`stageList`） |
| 扩展 | `POST /pipeline/{pipelineId}`（+可选 body，全局系统流水线需 `serviceId`） |
| 扩展 | `POST /pipeline/change`、`DELETE /pipeline/{serviceId}/change/{changeId}`（+返回值） |
| 不变 | `GET /pipeline/{serviceId}/list`、`GET /pipeline/detail/{pipelineId}`、`GET /pipeline/{serviceId}/{pipelineId}/latest/history`、`GET /pipeline/{pipelineId}/git/binds`、`GET /pipeline/nodes`、`GET /pipeline/actions`、`GET /pipeline/system/config/pipe` |
