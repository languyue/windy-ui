# 流水线模版与三阶段发布 改造需求说明

> 提出方：`windy-ui` 前端
> 关联文档：`docs/pipeline-param-model-contract.md`（参数/断言模型）
>
> 本文按后端评估口径组织：先给数据模型，再给接口（明确标注「新增」还是「在现有接口上扩展」），最后给迁移与工作量评估点。所有接口前缀沿用现有 `/v1/devops`，路径命名沿用现有 `pipeline` 域风格。
>
> **当前定稿模型**：流水线全部归属服务（`pipeline.service_id` 必填）。开发阶段可关联多条开发流水线并自由增删；预发 / 生产阶段**每个服务每个阶段唯一一条**，由服务从对应的平台阶段模版初始化，**流水线只能修改不能删除**，流水线内节点可增删改查。平台模版仅作为初始化来源（快照语义），不做基线锁定，不要求已初始化流水线与模版保持一致。服务级参数直接保存在自有流水线的节点 `bindings` 中，不再有服务阶段绑定表与 `nodeParams` 覆盖层。**本轮不考虑存量兼容**。

---

## 一、背景与目标

现有流水线是「按服务手工搭建」：新建流水线时加载一份全局默认配置（`GET /pipeline/system/config/pipe`），服务负责人在这份配置上增删节点。带来的问题：

1. 每个服务都要从零调整编排，标准流程（构建 → 部署 → 回归）无法沉淀
2. 发布过程实际上分**开发、预发、生产**三个阶段，每个阶段的流程不同（生产有审批卡点），但现有模型里没有「阶段」概念，三条流水线只能靠名字区分
3. 执行历史只有一条「按流水线」的查询，页面上无法以「服务 + 阶段」的视角看发布进展
4. 预发 / 生产存在应用维度定制参数（如测试任务 `taskId`、环境 `envId`），共享一条流水线时无处存放且互不隔离

本次改造目标：

1. 引入**流水线模版**，模版是一次完整编排，是平台统一流程的沉淀
2. **开发阶段**流水线由服务自主管理：可关联多个开发流水线模版，关联即从模版复制创建一条属于服务自己的流水线（也可手工创建、删除）
3. **预发 / 生产阶段**：每个服务每个阶段**唯一一条**专属流水线；服务首次从对应的平台阶段模版初始化（`copy`），初始化后**不可删除流水线**，但**可增删改查节点**（含节点参数绑定）；平台模版只作为初始化来源，后续修改不影响已初始化流水线
4. 服务维度参数（`taskId` / `envId` 等）直接保存在自己流水线的节点 `bindings` 中，不同服务互不影响
5. 提供执行历史列表与阶段明细，支撑「按服务看三次发布进展」

---

## 二、改造范围

| 改造项 | 类型 | 数量 |
| --- | --- | --- |
| 模版表与模版 CRUD | 新增 | 1 张表 + 5 个接口 |
| 模版复制到服务（`dev` / `staging` / `prod` 三阶段通用） | 新增 | 1 个接口 |
| 流水线删除约束（仅 `dev` 允许删除，`staging` / `prod` 不可删除） | **改造现有接口** | 1 个（`DELETE /pipeline/{serviceId}/{pipelineId}`） |
| 流水线更新（三阶段均可修改节点，不校验必填参数） | **扩展现有接口** | 1 个（`PUT /pipeline/{serviceId}/{pipelineId}`） |
| 节点参数绑定（`pipeline_stage_node.bindings`） | **扩列** | 1 列（详见参数模型文档） |
| 执行历史列表（按服务 + 阶段） | **新增** | 1 个（`GET /pipeline/histories?serviceId&stage`），跨该服务该阶段下全部流水线 |
| 执行历史列表（按流水线） | **扩展现有接口** | 1 个（`GET /pipeline/{pipelineId}/histories`） |
| 历史阶段明细 | **扩展现有接口** | 1 个（`GET /pipeline/histories/{historyId}/status`） |
| 按分支运行 + 运行前必填参数校验 | **扩展现有接口** | 1 个（`POST /pipeline/{pipelineId}`） |
| 字段补充 | 扩列 | `pipeline`（+`template_id` / `template_name` / `stage`）、`pipeline_history`（+`service_id` / `stage` / `commit_*` / `current_stage_id`） |
| 下线旧能力 | 移除 | `pipeline_service_binding` 表及绑定接口、`apply` 接口、全局共用 / 应用专用流水线接口 |
| 变更创建 / 删除 | 扩展返回值 | 2 个接口，不改请求体 |

---

## 三、业务流程与数据关系

### 3.1 对象关系

```
pipeline_template（模版，适用阶段 dev / staging / prod）
        │  模版内部 stage.pipelineId / node.pipelineId 一律指向模版自身 templateId
        │
        ├─ ① 服务复制（dev 模版）──▶ pipeline(service_id, stage=dev)   服务私有，可多条，可删除，可自由编排
        │
        ├─ ② 服务初始化（staging 模版）──▶ pipeline(service_id, stage=staging)  每服务唯一 1 条，不可删除，节点可增删改查
        │
        └─ ③ 服务初始化（prod 模版）──▶ pipeline(service_id, stage=prod)        每服务唯一 1 条，不可删除，节点可增删改查

pipeline(service_id, stage)
        │  节点参数直接存 pipeline_stage_node.bindings（inputs / assertions）
        ▼
pipeline_history（一次执行，记录 pipeline_id / stage / service_id / branch / commit_*）
        │ 明细
        ▼
node 执行状态（现有 node_status 表，按 nodeId 关联）
```

不再存在全局共享流水线（`scope=system`）、应用专用流水线、`pipeline_service_binding` 绑定表与 `nodeParams` 覆盖层。

### 3.2 阶段取值与职责划分

`stage` 枚举固定为 `dev` / `staging` / `prod`（开发 / 预发 / 生产）。模版适用阶段同样只有这三个；历史 `common` 归一为 `dev`。

| 阶段 | 流水线归属 | 条数 | 创建方式 | 删除流水线 | 编排与节点参数 |
| --- | --- | --- | --- | --- | --- |
| `dev` | 服务私有（`service_id` 必填、`stage=dev`） | 每服务可保留多条 | 从 `dev` 模版 `copy`，或手工新建 | 允许 | 服务自主增删改查 |
| `staging` | 服务私有（`service_id` 必填、`stage=staging`） | **每服务唯一 1 条** | 首次从 `staging` 模版 `copy` 初始化 | **禁止**（`STAGE_PIPELINE_UNDELETABLE`） | 可修改：节点增删改查 + 参数绑定 |
| `prod` | 服务私有（`service_id` 必填、`stage=prod`） | **每服务唯一 1 条** | 首次从 `prod` 模版 `copy` 初始化 | **禁止**（`STAGE_PIPELINE_UNDELETABLE`） | 可修改：节点增删改查 + 参数绑定 |

约束：

1. **模版独立**：模版内 stage / node 的 `pipelineId` 指向模版自身 `templateId`；模版保存时复用已有 `stageId`，复制时深拷贝并重新生成全部 `stageId` / `nodeId`，不回写模版
2. **dev 可多条**：一个服务可多次关联不同 `dev` 模版（每次 `copy` 新建一条流水线）；**同一服务同一 `dev` 模版只能关联一次**（重复返回 `TEMPLATE_ALREADY_LINKED`）；不设默认（当前使用）流水线，运行时在弹窗中选择；开发流水线可手工新建 / 删除，删除时级联删除其阶段 / 节点 / 历史
3. **staging / prod 每服务每阶段唯一**：首次从对应阶段模版 `copy` 成功创建；若该服务在该阶段已存在流水线（无论来源），再次调用 `copy` 返回 `STAGE_PIPELINE_EXISTS`；一条流水线只能从 `stage` 与目标阶段一致的模版初始化（否则 `TEMPLATE_STAGE_MISMATCH`）
4. **预发 / 生产流水线只能修改不能删除**：`DELETE /pipeline/{serviceId}/{pipelineId}` 仅允许 `stage=dev`（或 `stage` 为空的手工流水线）；`staging` / `prod` 返回 `STAGE_PIPELINE_UNDELETABLE`，服务端不提供任何删除 / 重置入口；`PUT` 更新三阶段均允许，节点可增删改查
5. **平台模版仅作为初始化来源（快照语义）**：修改模版不影响已初始化 / 已复制的流水线；不引入基线锁定，不区分 platform / custom 节点，服务可把已初始化流水线的节点删改任意调整（包括全部删掉后按需重建）
6. **节点参数直接存节点 bindings**：节点参数与断言值存放在 `pipeline_stage_node.bindings{inputs, assertions}`，作为该服务该流水线自己的配置；不存在跨服务共享流水线，也不再有 `pipeline_service_binding.node_params` 服务级覆盖层
7. **保存与运行分离校验**：编排保存（`PUT`）允许必填参数缺失（仅前端提示确认），运行前由前端预检并引导在运行弹窗内就地补齐参数并保存回节点 `bindings`；服务端运行接口兜底校验，缺失返回 `PIPELINE.PARAM.REQUIRED_MISSING` 并定位到节点与参数
8. **运行归属**：流水线归属服务以 `pipeline.service_id` 为准；执行历史写入 `history.service_id = pipeline.service_id`、`history.stage = pipeline.stage`

### 3.3 关于「按服务 + 阶段查历史」的设计决策

**新增 `GET /v1/devops/pipeline/histories?serviceId=&stage=&page=&size=&branch=&status=`**，按服务 + 阶段跨流水线分页查询历史：

1. 开发阶段一个服务下可有多条开发流水线；工作台「执行历史」需要展示该服务该阶段下**全部流水线**的执行记录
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
  `copy_count`       INT          NOT NULL DEFAULT 0 COMMENT '被复制/初始化次数',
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
- 不做版本号：模版修改不影响已初始化 / 已复制的流水线（快照语义）

### 4.2 下线 `pipeline_service_binding`

不再新增 / 不再使用 `pipeline_service_binding` 表：

- 服务级节点参数直接保存在各自流水线的 `pipeline_stage_node.bindings`
- 服务各阶段的生效流水线通过 `GET /pipeline/{serviceId}/list` 按 `stage` 直接获取，不再需要「阶段绑定」概念
- 对应接口 `GET /pipeline/{serviceId}/bindings`、`PUT /pipeline/{serviceId}/binding` 一并下线

### 4.3 既有表扩列

```sql
-- 流水线：记录来源模版与所属阶段（service_id 必填，归属服务）
ALTER TABLE `pipeline`
  ADD COLUMN `template_id`   VARCHAR(64)  DEFAULT NULL COMMENT '来源模版ID，手工创建为空',
  ADD COLUMN `template_name` VARCHAR(128) DEFAULT NULL COMMENT '模版名称快照，模版删除后仍可展示',
  ADD COLUMN `stage`         VARCHAR(16)  DEFAULT NULL COMMENT '所属阶段：dev/staging/prod；手工流水线可为空（视为 dev）';
```

**不新增唯一索引**：`dev` 阶段同一服务允许多条流水线；`staging` / `prod` 的「每服务每阶段唯一」由应用层在事务内校验（`SELECT ... WHERE service_id=? AND stage=?` 存在则返回 `STAGE_PIPELINE_EXISTS`）。索引数量保持不变。

```sql
-- 执行历史：记录执行服务与工作台列表核心字段
ALTER TABLE `pipeline_history`
  ADD COLUMN `service_id`       VARCHAR(64)  DEFAULT NULL COMMENT '执行归属服务（取 pipeline.service_id）',
  ADD COLUMN `stage`            VARCHAR(16)  DEFAULT NULL COMMENT '适用阶段快照 dev/staging/prod，手工流水线为空',
  ADD COLUMN `commit_id`        VARCHAR(64)  DEFAULT NULL COMMENT '提交ID（40位）',
  ADD COLUMN `commit_user`      VARCHAR(128) DEFAULT NULL COMMENT '提交人',
  ADD COLUMN `commit_message`   VARCHAR(512) DEFAULT NULL COMMENT '提交说明',
  ADD COLUMN `current_stage_id` VARCHAR(64)  DEFAULT NULL COMMENT '当前/最后执行的阶段ID',
  ADD KEY `idx_history_pipeline_time` (`pipeline_id`, `create_time`);
```

说明：

- `service_id` 在调度写历史时落库：取 `pipeline.service_id`；`resume` 优先沿用历史 `service_id`，为空回退 `pipeline.service_id`
- `stage` 在创建历史时从流水线记录拷贝快照：调度写历史取 `pipeline.stage`（空视为 `dev`），`console` 经 `PipelineHistoryCommand` 建历史时同样以流水线当前配置为准（调用方传入只做兜底）
- `current_stage_id` 落库后，列表页无需 N+1 查询即可展示「执行阶段」；阶段名称与「第几/共几阶段」通过 join `pipeline_stage` 与计数子查询得到
- 若现有表已有 `trigger_type` / `trigger_user` / `start_time` / `end_time`，直接复用，不重复加列
- `commit_*` 三列在运行时取一次分支最新提交写入，重跑不覆盖历史

### 4.4 节点参数绑定列

`pipeline_stage_node.bindings` 的 DDL 与结构见 `docs/pipeline-param-model-contract.md` §四：

```sql
ALTER TABLE `pipeline_stage_node`
  ADD COLUMN `bindings` LONGTEXT DEFAULT NULL COMMENT '绑定值 JSON：{inputs:{}, assertions:{}}';
```

- 节点 `bindings` 只存用户显式设置过的参数 / 断言值；`stage` 节点实例上即可承载应用维度参数（如 `taskId` / `envId`）
- 服务端保存流水线时只写 `bindings`（`configDetail` 仅保留 `actionId` 等兼容字段）；运行按参数模型文档 §5.5 合并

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
- `stage` 支持逗号分隔多值（如 `dev` / `staging,prod`），后端按 `IN` 查询；模版管理页用「开发流水线模版」与「预发 / 生产流水线模版」两个页签分别请求
- 模版 `stage` 只允许 `dev` / `staging` / `prod`；历史 `common` 读取与保存时归一为 `dev`
- 更新时按前端回传的 `stageId` 复用，缺失则新建，`stage_list` 中不存在的阶段删除；后端同时校正 `stage.pipelineId` / `node.pipelineId = templateId`、`node.stageId` 指向所属阶段
- `stageId` 生命周期约定：模版保存**复用**，仅在复制（`copy`）时重新生成

### 5.2 模版落地到流水线（`copy` 统一入口）

模版本身不直接对外提供服务，需要实例化成 `pipeline`。`dev` / `staging` / `prod` 三个阶段共用同一个 `copy` 接口与同一套深拷贝规则，差异只在校验与产物约束：

| 路径 | 接口 | 使用人 | 目标阶段 | 产物 |
| --- | --- | --- | --- | --- |
| 开发流水线 | `POST /pipeline/template/{id}/copy` | 服务 owner（工作台「发布配置」/ 开发阶段空态，或模版管理页「关联到服务」） | `dev` | 新建 `pipeline(service_id, stage=dev)`，可多条，可删除；同一服务同一模版不可重复关联 |
| 预发流水线初始化 | `POST /pipeline/template/{id}/copy` | 服务 owner（工作台「预发环境」/「发布配置」，或模版管理页「关联到服务」） | `staging` | 新建 `pipeline(service_id, stage=staging)`；每服务每阶段仅能成功初始化一次，后续不可删除 |
| 生产流水线初始化 | `POST /pipeline/template/{id}/copy` | 服务 owner（工作台「生产环境」/「发布配置」，或模版管理页「关联到服务」） | `prod` | 新建 `pipeline(service_id, stage=prod)`；每服务每阶段仅能成功初始化一次，后续不可删除 |

#### 5.2.1 复制 / 初始化

`POST /v1/devops/pipeline/template/{templateId}/copy`

```json
{ "serviceId": "S-1", "stage": "staging", "pipelineName": "订单服务-预发流水线" }
```

`pipelineName` 可选：`dev` 不传时默认 `模版名-dev`；`staging` / `prod` 不传时默认 `<服务名>-预发流水线` / `<服务名>-生产线流水线`（前端关联弹窗不要求自定义名称）。

后端实现步骤：

1. 校验：模版存在；服务存在；`stage` 必须为 `dev` / `staging` / `prod`；模版 `stage` 必须等于目标阶段（否则 `TEMPLATE_STAGE_MISMATCH`）
2. 分阶段唯一性校验：
   - `stage=dev`：该服务已基于此模版创建过开发流水线时返回 `TEMPLATE_ALREADY_LINKED`（同一模版不可重复关联，但可关联其他模版）
   - `stage=staging` / `prod`：该服务在该阶段已存在任意一条流水线时返回 `STAGE_PIPELINE_EXISTS`（每服务每阶段唯一，不允许重复初始化 / 覆盖）
3. 深拷贝模版 `stage_list`，重新生成 `stageId` / `nodeId`，保留 `configId`，清空跨服务资源参数：删除节点 `bindings.inputs` 中的 `taskId` / `envId`（如存在），`configDetail.paramList` 中对应值同步置空
4. 新建 `pipeline`（`pipelineId` 新生成，不覆盖、不复用旧流水线）：`service_id=serviceId`、`pipeline_name`（按默认规则或入参）、`pipeline_type=STAGE(4)`、`execute_type=1`、`stage=目标阶段`、`template_id`、`template_name`
5. `pipeline_template.copy_count + 1`

返回：`{ "pipelineId": "P-10086" }`

#### 5.2.2 流水线更新与删除约束

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/v1/devops/pipeline/{serviceId}/list` | 服务全部流水线（含 `stage` 字段），前端按 `stage` 过滤；不再有 `scope` 字段 |
| GET | `/v1/devops/pipeline/detail/{pipelineId}` | 流水线详情（含 `stageList`，节点带 `bindings`） |
| PUT | `/v1/devops/pipeline/{serviceId}/{pipelineId}` | 更新流水线：**三阶段均允许**；节点可增删改查；不改 `service_id` / `stage` |
| DELETE | `/v1/devops/pipeline/{serviceId}/{pipelineId}` | **仅 `dev` 允许删除**；`staging` / `prod` 返回 `STAGE_PIPELINE_UNDELETABLE` |

约束：

1. 更新 / 删除校验流水线归属：`pipeline.service_id` 与路径 `serviceId` 不一致返回 `PIPELINE_NOT_BELONG_SERVICE`
2. `PUT` 请求体可修改 `pipelineName`、`pipelineType`、`executeType`、`stageList`（节点名称、`configDetail`、`bindings` 等）；`stage` / `service_id` 不可改
3. `PUT` **不校验必填参数是否齐全**：允许编排保存时必填参数为空，由运行前校验拦截（见 §5.4）
4. `DELETE` 仅 `stage=dev`（或 `stage` 为空的手工开发流水线）允许，级联删除阶段 / 节点 / 执行历史；`staging` / `prod` 一律拒绝
5. 不存在任何「重置 / 删除预发或生产流水线」的接口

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

返回结构 `PageSize{total, data}`，`data[]` 字段与 §5.3.2 一致（含 `pipelineId` / `pipelineName` / `stage` / `serviceId` / `currentStageName` / `stageDone` / `stageTotal` 等）。

#### 5.3.2 `GET /v1/devops/pipeline/{pipelineId}/histories`（扩展现有接口）

现有接口无分页参数、无调用方，本次扩展：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `page` / `size` | int | **新增**，默认 1 / 10 |
| `serviceId` | string | **新增**，可选；传入时需与流水线归属一致 |
| `branch` | string | **新增**，分支模糊匹配 |
| `status` | int | **新增**，1成功/2失败/3超时/4运行中 |

返回结构由数组改为 `PageSize{total, data}`，`data[]` 在原字段基础上**新增**：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `serviceId` | string | **新增**，执行归属服务（`pipeline_history.service_id`） |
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

现有 `POST /v1/devops/pipeline/{pipelineId}` 无请求体，分支由 `git_bind.is_choose` 决定。本次**允许可选请求体**，不传时行为不变：

```json
{
  "serviceId": "S-1",
  "branch": "develop_20261203_a1b2c3",
  "paramList": { "tagName": "v1.2.0", "version": "1.2.0" },
  "artifactId": "A-1"
}
```

- `serviceId`：可选；流水线归属以 `pipeline.service_id` 为准，若传入且与流水线归属不一致返回 `PIPELINE_NOT_BELONG_SERVICE`；同时用于写入 `history.service_id`（为空时取 `pipeline.service_id`）
- `branch`：传时写入 `history.branch`，并取该分支最新提交写入 `commit_id / commit_user / commit_message`；**不修改** `git_bind.is_choose`；取提交失败只告警不阻塞运行
- `artifactId`：`staging` / `prod` 发布需要传（沿用现有制品发布逻辑）；`dev` 可忽略
- **运行前参数校验（服务端兜底）**：启动前按 `Action 默认值 → 节点 bindings → 运行级 paramList` 合并得到最终值，对所有 `required=true` 的入参 / 断言校验非空（`undefined / null / ''` 视为缺失）；存在缺失时不创建历史、不执行流水线，直接返回 `PIPELINE.PARAM.REQUIRED_MISSING`，`data.errors[]` 定位到具体节点与参数：

```json
{
  "code": "PIPELINE.PARAM.REQUIRED_MISSING",
  "message": "存在未配置的必填参数",
  "data": {
    "errors": [
      { "stageId": "ST-2", "nodeId": "EN-11", "nodeName": "用例回归", "scope": "inputs", "key": "taskId", "label": "选择任务", "message": "节点【用例回归】缺少必填参数【选择任务】" }
    ]
  }
}
```

- 防重入：最新历史按 `pipelineId` 查询，最新历史 `RUNNING` 返回 `PIPELINE_IS_RUNNING`
- 返回 `historyId` 语义不变
- 保存编排时不校验必填参数；运行前校验由前端预检 + 运行弹窗就地补齐保存回节点 `bindings`，后端上述校验作为最终兜底

### 5.5 下线接口与错误码

本次直接下线以下接口（不考虑存量兼容）：

| 方法与路径 | 原用途 |
| --- | --- |
| `POST /pipeline/template/{id}/apply` | 管理员应用模版到全局共用 / 应用专用预发生产流水线 |
| `GET /pipeline/system/pipelines` | 查询全公司共用系统流水线 |
| `GET /pipeline/system/service-pipelines?stage&serviceId` | 查询应用专用流水线 |
| `DELETE /pipeline/system/service-pipeline/{serviceId}/{stage}` | 移除应用专用流水线 |
| `GET /pipeline/{serviceId}/bindings` | 查询服务阶段绑定与 `nodeParams` |
| `PUT /pipeline/{serviceId}/binding` | 保存服务阶段绑定与 `nodeParams` |

同步下线错误码：`SYSTEM_PIPELINE_LOCKED`、`SERVICE_DEDICATED_PIPELINE_EXIST`、`SYSTEM_PIPELINE_NOT_CONFIGURED`、`COPY_STAGE_INVALID`、`APPLY_STAGE_INVALID`、`PIPELINE_SERVICE_REQUIRED`。

新增 / 保留错误码：

| code | 场景 |
| --- | --- |
| `TEMPLATE_STAGE_MISMATCH` | `copy` 的目标阶段与模版适用阶段不一致 |
| `TEMPLATE_ALREADY_LINKED` | `dev` 阶段同一服务重复关联同一模版 |
| `STAGE_PIPELINE_EXISTS` | `staging` / `prod` 服务已有该阶段流水线，不可重复初始化 |
| `STAGE_PIPELINE_UNDELETABLE` | 尝试删除 `staging` / `prod` 流水线 |
| `PIPELINE_NOT_BELONG_SERVICE` | 流水线不属于路径 / 请求中的服务 |
| `PIPELINE.PARAM.REQUIRED_MISSING` | 运行前必填参数缺失（带 `data.errors[]`） |
| `PIPELINE_IS_RUNNING` | 最新历史仍在运行中 |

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

`copy`（`dev` / `staging` / `prod` 三阶段统一入口）使用同一套深拷贝规则。

模版保存与实例化时的引用处理：

| 字段 | 模版保存 | 复制生成流水线 |
| --- | --- | --- |
| `stage.pipelineId` / `node.pipelineId` | 统一指向模版自身 `templateId` | 重建为流水线 `pipelineId` |
| `stage.stageId` | 已有值复用，缺失生成 | 全新生成 |
| `node.nodeId` / `node.stageId` | 已有 `nodeId` 复用，`stageId` 指向所属 stage | 全新生成 |
| `stageName` / `type` / `configId` | 原样保留 | 原样保留 |
| `node.bindings`（inputs / assertions） | 原样保留 | 原样复制，删除 `inputs.taskId` / `inputs.envId` |
| `configDetail.actionId` / `compareInfo` | 原样保留 | 原样保留（兼容旧字段，`taskId` / `envId` 置空） |
| `configDetail.paramList.taskId`（TEST） | 保留 | 置空 |
| `configDetail.paramList.envId`（DEPLOY） | 保留 | 置空 |
| `configDetail.paramList.pomPath`（BUILD） | 保留 | 保留 |
| `configDetail.paramList.waitTime`（WAIT） | 保留 | 保留 |
| `configDetail.paramList.maxWait`（APPROVAL） | 保留 | 保留 |
| `configDetail.paramList.deleteBranch`（MERGE） | 保留 | 保留 |
| HTTP 动态参数 | 保留 | 保留 |

置空的键为「服务相关资源」，跨服务复制后必然失效；其余为流程参数，可直接复用。初始化后服务可在工作台编排器中继续增删改查节点、补齐应用维度参数（如 `taskId` / `envId`）。

---

## 七、参数 / 断言模型

现有 Action 与 stage 实例的参数结构存在 5 个已确认缺陷（零值无法回显、HTTP 轮询条件未持久化、`paramList` 同名两套结构、参数必须同时填名称与描述、断言期望值不能为 0），完整方案见 `docs/pipeline-param-model-contract.md`。

与本改造的关系：

- 节点参数 / 断言值统一用 `pipeline_stage_node.bindings{inputs, assertions}` 承载，三阶段一致，不再有服务级 `nodeParams` 覆盖层
- 运行合并顺序：`Action 默认值 → 节点 bindings → 运行级参数`
- 编排保存允许必填缺失；运行前前后端双重校验，缺失返回 `PIPELINE.PARAM.REQUIRED_MISSING`，前端在运行弹窗内用节点参数面板就地补齐并保存回 `bindings` 后再运行

---

## 八、兼容与迁移（本轮不考虑存量兼容）

本轮直接切换新模型，不做存量兼容；部署时执行一次性数据迁移即可：

| 项 | 处理 |
| --- | --- |
| 旧绑定表 | 下线 `pipeline_service_binding` 及其接口；存量 `node_params` 不迁移（应用维度参数改由服务在自有流水线节点 `bindings` 中配置） |
| 旧全局系统流水线 | `pipeline.scope=system` 数据直接清理（级联阶段 / 节点 / 历史），不再提供全局共享模式 |
| 现有全局默认配置 | 迁移为 `built_in=1` 的模版，`stage='dev'`；旧接口 `GET /pipeline/system/config/pipe` **保留不删**（供旧页面使用） |
| 历史 `common` 模版 | 读取 / 保存归一为 `dev`；迁移脚本执行 `UPDATE pipeline_template SET stage='dev' WHERE stage='common'` |
| 现有手工流水线 | `template_id` 为空、`stage` 为空的手工流水线归入 `dev`，可在运行弹窗中选择，不强制来自模版；`dev` 下可正常删除 |
| 预发 / 生产初始化状态 | 迁移后各服务在 `staging` / `prod` 初始均无流水线，需服务负责人在工作台 / 发布配置中从平台阶段模版初始化；不自动创建 |
| 现有历史 | `service_id` 按所属流水线 `pipeline.service_id` 回填；`stage` 按所属流水线 `pipeline.stage` 回填（空视为 `dev`）；`commit_*` 为空展示 `-`；`current_stage_id` 为空回退展示 `-` |
| 字段清理 | `pipeline.scope`、`pipeline_history.scope` 不再读写，可随迁移清理 |
| 旧接口 | `POST /pipeline/{pipelineId}` 不传 body 时行为兼容；`GET /pipeline/histories/{historyId}/status` 保留 `nodeStatusList`；`GET /pipeline/{pipelineId}/histories` 返回结构变为分页对象 |

迁移脚本要求：

1. 幂等，可重复执行
2. 默认配置 → 内置模版、`stage='common'` → `'dev'`、扩列与字段回填均可重复执行
3. 执行后校验：`SELECT COUNT(*) FROM pipeline_template WHERE built_in=1` 应为 1，且 `stage_list` 可被现有 `stageList` 结构解析；`pipeline.scope='system'` 记录数为 0

---

## 九、工作量评估点

| 项 | 内容 | 依赖 |
| --- | --- | --- |
| DDL | 1 张新表（模版）+ 扩列（`pipeline` 3 列、`pipeline_stage_node.bindings`、`pipeline_history` 6 列），下线 `pipeline_service_binding`，**无索引变更** | 无 |
| 模版 CRUD | 5 个接口 + `stage_list` 解析与引用归一复用流水线现有逻辑 | DDL |
| 模版实例化 | 1 个接口 `copy`：三阶段统一深拷贝 + id 重生成 + `taskId` / `envId` 清空 + 分阶段唯一性校验 | 模版 CRUD |
| 流水线更新 / 删除约束 | `PUT` 三阶段放开、`DELETE` 仅 `dev` 允许（`staging` / `prod` 返回 `STAGE_PIPELINE_UNDELETABLE`） | 无 |
| 下线旧能力 | 删除 `apply`、系统 / 专用流水线查询与移除、服务阶段绑定接口与错误码；清理 `scope` 读写 | 无 |
| 历史列表 | 现有接口加分页、`serviceId` 筛选与 4~6 个字段，需 join stage 统计 | DDL |
| 历史明细 | 现有接口追加 `stageList`，按 `stageId` 分组现有 node 状态 | 历史列表 |
| 运行 | 现有接口支持可选 body；三阶段统一取 `pipeline.service_id`；运行前必填参数合并校验与 `PIPELINE.PARAM.REQUIRED_MISSING`；取分支最新提交 | 参数模型 |
| 变更 | 2 个接口补返回值，涉及 git 分支创建/删除 | 无 |
| 迁移脚本 | 1 个 | DDL |

**可分期建议**：

- P1（必须先做）：DDL + 模版 CRUD + `copy`（三阶段）+ 流水线更新 / 删除约束 + 下线旧接口 —— 前端模版管理、发布配置、工作台依赖
- P2：历史列表扩展 + 运行 body 与必填参数校验 —— 前端工作台依赖
- P3：变更返回值 + 参数模型（独立文档）

---

## 十、验收要点

### 模版

- [ ] 新建模版后 `stageCount` 正确，详情 `stageList` 与保存内容一致；模版内 `stage.pipelineId` / `node.pipelineId` 等于 `templateId`
- [ ] 模版 `stage` 只接受 `dev` / `staging` / `prod`；历史 `common` 归一为 `dev`
- [ ] 内置模版不可删除；可编辑但 `templateName` 不可改
- [ ] 修改模版后，已复制 / 已初始化的流水线内容不变

### 流水线初始化与约束

- [ ] `dev`：同一服务关联同一模版两次，第二次返回 `TEMPLATE_ALREADY_LINKED`；关联不同模版可生成多条；可手工新建 / 删除开发流水线
- [ ] `staging` / `prod`：同一服务同一阶段首次 `copy` 成功，生成一条 `stage=目标阶段` 的流水线；再次 `copy`（无论是否同一模版）返回 `STAGE_PIPELINE_EXISTS`
- [ ] 用非 `staging` 模版初始化预发、用非 `prod` 模版初始化生产返回 `TEMPLATE_STAGE_MISMATCH`
- [ ] `staging` / `prod` 流水线 `PUT` 更新成功（节点增删改查、参数绑定生效）；`DELETE` 返回 `STAGE_PIPELINE_UNDELETABLE`，流水线仍存在
- [ ] `dev` 流水线 `DELETE` 成功并级联删除阶段 / 节点 / 历史
- [ ] `PUT` / `DELETE` 传入非归属服务返回 `PIPELINE_NOT_BELONG_SERVICE`
- [ ] `staging` / `prod` 流水线更新后 `service_id` / `stage` 不发生变化

### 复制规则

- [ ] `stageId` / `nodeId` 全新，`configId` 保留
- [ ] 节点 `bindings.inputs.taskId` / `bindings.inputs.envId` 被删除；`pomPath`、`waitTime`、`maxWait`、`deleteBranch`、HTTP 参数保留

### 参数校验与运行

- [ ] 编排保存时必填参数为空允许保存（`PUT` 不返回参数错误）
- [ ] 运行缺少必填参数（`inputs.taskId` 等）返回 `PIPELINE.PARAM.REQUIRED_MISSING`，`data.errors[]` 含 `nodeId / nodeName / scope / key / label / message`，且不产生历史记录
- [ ] 补齐参数保存回节点 `bindings` 后再次运行成功，运行取值与该绑定值一致
- [ ] 节点 `bindings` 显式设为 `null` 时按缺失处理（必填）或按 `null` 生效（非必填）
- [ ] 运行流水线时 `history.service_id = pipeline.service_id`、`history.stage = pipeline.stage`
- [ ] 存在运行中历史时再次运行返回 `PIPELINE_IS_RUNNING`

### 历史

- [ ] `GET /pipeline/histories?serviceId=&stage=` 分页正确，只返回该服务该阶段（`stage=dev` 含 `stage IS NULL`）全部流水线的记录，`branch`/`status` 筛选生效
- [ ] 历史列表返回 `pipelineName`（新执行写入），`currentStageName` / `stageDone` / `stageTotal` 按每条历史自身 `pipelineId` 的阶段拓扑计算
- [ ] `GET /pipeline/{pipelineId}/histories` 分页正确，`branch`/`status` 筛选生效
- [ ] `commitId`、`commitUser`、`currentStageName`、`stageDone/stageTotal` 正确，返回项带 `serviceId` / `stage`
- [ ] `status` 接口返回 `stageList` 且 `nodeStatusList` 仍在，旧页面轮询不受影响

### 变更

- [ ] `default` 分支创建变更后分支存在，`branchCreated=true`
- [ ] 删除变更时分支被流水线绑定，`branchDeleted=false` 且记录已删

---

## 附录：接口清单速查

| 类型 | 方法与路径 |
| --- | --- |
| 新增 | `GET /pipeline/templates`、`GET /pipeline/template/{id}`、`POST /pipeline/template`、`PUT /pipeline/template`、`DELETE /pipeline/template/{id}` |
| 新增 | `POST /pipeline/template/{id}/copy`（三阶段统一入口：`dev` 可多条；`staging` / `prod` 每服务每阶段仅一次） |
| 改造 | `PUT /pipeline/{serviceId}/{pipelineId}`（三阶段均可更新节点与参数；不校验必填参数） |
| 改造 | `DELETE /pipeline/{serviceId}/{pipelineId}`（仅 `dev` 允许；`staging` / `prod` 返回 `STAGE_PIPELINE_UNDELETABLE`） |
| 下线 | `POST /pipeline/template/{id}/apply`、`GET /pipeline/system/pipelines`、`GET /pipeline/system/service-pipelines`、`DELETE /pipeline/system/service-pipeline/{serviceId}/{stage}`、`GET /pipeline/{serviceId}/bindings`、`PUT /pipeline/{serviceId}/binding` |
| 新增 | `GET /pipeline/histories?serviceId&stage&page&size&branch&status`（按服务 + 阶段跨流水线查询历史） |
| 扩展 | `GET /pipeline/{pipelineId}/histories`（+分页、+`serviceId` 筛选、+字段） |
| 扩展 | `GET /pipeline/histories/{historyId}/status`（+`stageList`） |
| 扩展 | `POST /pipeline/{pipelineId}`（+可选 body，+运行前必填参数校验 `PIPELINE.PARAM.REQUIRED_MISSING`） |
| 扩展 | `POST /pipeline/change`、`DELETE /pipeline/{serviceId}/change/{changeId}`（+返回值） |
| 不变 | `GET /pipeline/{serviceId}/list`、`GET /pipeline/detail/{pipelineId}`、`GET /pipeline/{serviceId}/{pipelineId}/latest/history`、`GET /pipeline/{pipelineId}/git/binds`、`GET /pipeline/nodes`、`GET /pipeline/actions`、`GET /pipeline/system/config/pipe` |
