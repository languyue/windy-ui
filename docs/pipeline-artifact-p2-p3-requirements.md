# 不可变制品 P2 / P3 改造需求（实施就绪版）

> 维护方：`windy-ui`
> 关联文档：`docs/pipeline-template-contract.md`（三阶段流水线 / 模版 / 绑定契约）、`docs/pipeline-param-model-contract.md`、`docs/workitem-backend-contract.md`
> 状态：**待确认**（确认后按本文直接实施，无需重新调研）
> 最后更新：2026-12-17

---

## 一、背景与上下文

### 1.1 为什么做不可变制品

现有发布方式是「按分支 / 手填版本直接发预发、生产」：

- 同一分支再次推送后，预发 / 生产跑到的代码与上次不一致，无法复现、无法回退；
- 预发验证过的内容与生产上线的内容无法保证是同一份产物；
- 没有制品实体，历史只能看流水线执行记录，无法回答「某环境当前跑的是哪份包」。

目标：引入**不可变制品**（一次构建产出一份、内容由摘要唯一标识、构建后不再修改）：

- 开发阶段（`dev`）仍是「分支 + 即时构建」，构建成功后归档为制品（P2 先支持 JAR，表字段预留 IMAGE / DIST）；
- 预发 / 生产阶段（`staging` / `prod`，默认全公司共用系统流水线，可按应用指定专用流水线）只能**选制品部署**，不允许再跑构建节点，也不允许按分支 / tag 直发；
- 生产部署可按历史制品**重新部署 / 回滚**（P3）。

### 1.2 分期定义

| 阶段 | 内容 | 状态 |
| --- | --- | --- |
| P1 | 制品数据模型与只读能力：`pipeline_artifact`、`pipeline_deployment` 两张表；`pipeline_history` 增 `artifact_id/artifact_version/artifact_type/artifact_digest` 四列；制品查询 REST 3 个接口；前端「制品库」页面 + 发布管理横幅「当前制品」+ 历史列制品展示；SQL / SQLite 脚本同步 | **已完成并验证（16 个测试通过）** |
| **P2** | 系统流水线基础设施补齐 + 预发/生产按 `artifactId` 运行并禁止 BUILD + 构建归档制品 + 无 BUILD 的部署消费制品 + 部署记录落库 + 前端运行弹窗按阶段切换（dev 选分支 / staging、prod 选制品）+ 模版编辑器限制 BUILD | 本文第四章 |
| **P3** | 回滚 / 重新部署 + 部署历史查询 + 变更与制品关联 + 关闭预发/生产分支直发兼容 | 本文第五章 |

### 1.3 P1 已落地事实（实施时直接复用，不要重做）

**后端（`Windy/`，分支 `1.1.3-alpha`）**

- 表：`pipeline_artifact`、`pipeline_deployment` 已建全字段；`pipeline_history` 已加 `artifact_id/artifact_version/artifact_type/artifact_digest`（`windy.sql` 为唯一源，SQLite 由脚本生成）。
- 枚举：`ArtifactType`(JAR/IMAGE/DIST)、`ArtifactStatus`(1 可用 / 2 构建中 / 3 构建失败 / 4 已废弃)、`DeployStatus`(1 已部署 / 2 部署中 / 3 部署失败 / 4 已回滚)。
- 领域与仓储（**均已实现但无任何调用方**）：
  - `PipelineArtifactBO`、`PipelineDeploymentBO`（`deployments` 为详情返回字段）；`PipelineHistoryBO` 已有 artifact 四字段。
  - `IPipelineArtifactCommandRepository`（`saveArtifact`、`updateArtifactStatus`，extends `RuntimeCommandRepository`，**仅 master 可注入**）；`IPipelineArtifactQueryRepository`（`listArtifacts(serviceId, version, type, status, page, size)`、`getArtifact(artifactId)`，无 marker，**master 也可注入**）。
  - `IPipelineDeploymentCommandRepository`（`saveDeployment`、`updateDeploymentStatus`，extends `RuntimeCommandRepository`，**仅 master 可注入**）；`IPipelineDeploymentQueryRepository`（`listDeployments(serviceId, stage, status)`、`getDeploymentsByArtifactId(artifactId)`，无 marker，master 也可注入）。
  - `IPipelineHistoryCommandRepository.updateArtifact(historyId, artifactId, artifactVersion, artifactType, artifactDigest)`。
- REST（console `PipelineArtifactRest` + `PipelineArtifactService`）：
  - `GET /v1/devops/pipeline/{serviceId}/artifacts?page&size&version&type&status`
  - `GET /v1/devops/pipeline/artifact/{artifactId}`（制品字段 + `deployments[]` 部署记录）
  - `GET /v1/devops/pipeline/{serviceId}/deployments?stage=`（每阶段仅返回 `status=DEPLOYED` 的最新一条）
- 错误码：`ErrorCode` 当前最大流水线错误码为 `APPLY_STAGE_INVALID`（`Pipeline.000032`，模板契约模型新增 000026~000032），制品 P2 新增错误码从 `Pipeline.000033` 顺延。
- SQLite：`SqliteDataSourceFactory.SCHEMA_VERSION = 12`（模板契约模型已加 `pipeline.scope/stage`、`pipeline_history.service_id` 迁移）；`fromVersion < N` 增量迁移模式（`addColumnIfMissing`）；`SqliteSchemaScriptTest` 固定 `EXPECTED_TABLES=58`、`EXPECTED_INDEXES=110`；`shell/tools/gen_sqlite_schema.py` 有同名常量与校验。

**前端（`windy-ui/`，本仓库）**

- `src/http/PipelineArtifact.js`（3 个接口封装 + 字段注释）、`src/lib/artifact.js`（类型 / 状态常量与 `shortDigest`、`formatArtifactSize` 等格式化）。
- `src/views/pipeline/artifact.vue`：制品库列表 + 详情抽屉（含部署记录表）。操作列 width=80 只有「详情」。
- `src/views/pipeline/workbench.vue`：阶段横幅展示当前制品（`currentDeployment` 来自 `/{serviceId}/deployments`）、历史列展示 `artifactVersion` / `artifactDigest`。

### 1.4 仓库、架构与协作约束（重要，避免返工）

- 前端仓库：`/Users/guyuelan/IdeaProjects/windy-ui`（本仓库）。后端仓库：`/Users/guyuelan/IdeaProjects/Windy`（分支 `1.1.3-alpha`，**已有大量未提交修改，不得回滚 / 清理不属于本次的改动**）。
- 工具限制：文件写入工具只能写当前工作区（`windy-ui`）；改后端文件需在前端仓库写临时 node 脚本执行（脚本用完删除），或通过可写后端的通道。
- 后端模块：`windy-contract`（跨进程模型 / 接口 / 枚举）、`windy-common`（含 `WindyConstants`）、`windy-domain`（BO `com.zj.domain.entity.bo.*`、仓储接口 `com.zj.domain.repository.*`、PO / Mapper / 仓储实现 `com.zj.infrastructure.*`、SQLite 初始化）、`windy-master`（调度、节点拦截器、节点通知处理、client 调用）、`windy-client`（构建 / 部署执行器，运行在 client 节点，**不得依赖 `com.zj.domain..` / master / console service**）、`windy-remote`、`windy-console`（`windy-pipeline` 等 REST 与管理服务）、`windy-arch-test`。
- `ArchitectureGuardTest` 硬约束：
  - `RuntimeCommandRepository` 只能由 master 注入（console 禁止）；`ConfigCommandRepository` 只能由 console 注入（master 禁止）——写制品 / 部署记录 / 回写历史制品字段必须在 **master** 完成，console 只读；
  - `windy-contract` 自包含，跨进程接口签名只用 contract 类型；持久化细节只能在 `windy.infrastructure`；master REST 只暴露 contract 视图；跨域白名单 pipeline 仅允许依赖 service。
- 调度链路（务必按此顺序落钩子）：
  `console PipelineService.execute(pipelineId, PipelineExecuteDto)` → `IMasterApi.startPipelineTask(DispatchTaskModel)` → master `PipelineDispatch.dispatch`（`resolveRunBranch` → `saveHistory` → `buildTaskNode` → `PipelineExecuteProxy.runTask`）→ 逐节点 `interceptBefore`（**异常被 try/catch 吞掉，业务校验必须放 console execute 前置**）→ `clientInvoker.runPipelineTask` → client 执行 → 通知 `TaskResultNotifyRest` → `ClientNotifyService` → `UpdateNodeRecordEvent`（`updateNodeRecord` → `pipelineExecuteProxy.statusChange` 推进下一节点）→ `PipelineEndProcessor`（全节点终态后置 SUCCESS/FAIL）→ `IPipelineEndListener`（`PublishEndListener` 仅 PUBLISH 成功时回 console `/finished`）。
- `DeployNodeInterceptor` 用 `taskNode.getServiceId()` 查服务配置、`BuildCodeInterceptor` 用 `pipeline.getServiceId()` 查服务配置；系统流水线共享时，调度必须把**执行服务**写入 `TaskNode.serviceId`。
- 验证命令：
  - 后端编译：`mvn -q -DskipTests package`
  - 后端守卫：`mvn -pl windy-arch-test -am test -Dtest=SqliteSchemaScriptTest,ArchitectureGuardTest -Dsurefire.failIfNoSpecifiedTests=false`
  - 前端：`npm run build`（必要时 `npm run lint`；`package.json` 无 test 脚本）

---

## 二、现状缺口盘点（已核实，实施前不必重查）

### 2.1 数据库与初始化脚本

| 缺口 | 现状与位置 |
| --- | --- |
| `pipeline.scope` / `stage` | **模板契约模型已补齐**（`windy.sql`、PO/BO/仓储均已有）；不新增 `uk_pipeline_system_stage`（全局系统流水线 `service_id=''`，同阶段仅一条由 `apply` 删除旧实例保证）；`service_id` 为 `NOT NULL` |
| `pipeline_history.service_id` | **模板契约模型已补齐**（表、PO/BO、历史 REST 查询筛选、调度写入均已支持）；`branch` 为 `NOT NULL` |
| `pipeline_history.executor` 列存在但未映射 | 表中已有 `executor varchar(50)`，但 PO/BO/仓储未映射；`DispatchTaskModel.user` 已有字段但 `PipelineService.execute` 未赋值、`PipelineDispatch.saveHistory` 未写 |
| `pipeline` 种子数据 | **已同步**：种子 INSERT 已补 `scope='service'`、`stage=NULL`，SQLite 脚本已重新生成 |
| SQLite | `SCHEMA_VERSION=12`；`SqliteSchemaScriptTest` 固定 58 / 110（无索引变更）；`gen_sqlite_schema.py` 同名常量 |

### 2.2 console（`windy-console/windy-pipeline`）

| 缺口 | 现状与位置 |
| --- | --- |
| `copy` 阶段限制 | **已实现**：仅允许 `dev`，模版 `stage` 必须 `dev`，每次复制新建流水线（`scope=service, stage=dev`），旧开发流水线保留 |
| `apply` / `system/pipelines` | **已实现**：`apply`（`serviceId` 空=全局共用、非空=应用专用，均只保留最新一条）、`system/pipelines`、`system/service-pipelines`、`system/service-pipeline/{serviceId}/{stage}`；剩余缺口是制品相关（`artifactId` 运行等） |
| 绑定接口 | **已实现**：`getServiceBindings` 固定返回 dev/staging/prod 三条并带 `mode`（`service/system/dedicated`）；`saveBinding` staging/prod 忽略提交 `pipelineId`（有有效专用沿用，否则保存空串跟随全局默认；无全局且无专用返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`）；`nodeParams` 按生效流水线过滤 |
| 运行接口无制品 | **`serviceId` 已实现**：`PipelineExecuteDto` 已有 `serviceId`，`PipelineService.execute` 对全局系统流水线必传并校验专用冲突（`PIPELINE_SERVICE_REQUIRED` / `SERVICE_DEDICATED_PIPELINE_EXIST`），`getLatestPipelineHistory` 按 `(pipelineId, serviceId)` 防重入；**仍无 `artifactId` 与制品校验**；`PipelineTriggerType` 仅 MANUAL(1)/CODE_PUSH(2)/SCHEDULE(3)/RERUN(4) |
| 阶段流水线锁定 | **已实现**：`PipelineService.updatePipeline` / `deletePipeline` 对 `scope=system` 或 `stage ∈ {staging, prod}` 返回 `SYSTEM_PIPELINE_LOCKED` |
| 历史查询无制品筛选 | **`serviceId` 已补齐**：`PipelineHistoryRest.listPipelineHistories` 支持 `serviceId`，仓储 `listPipelineHistories` 与 `getLatestPipelineHistory(pipelineId, serviceId)` 已支持；**仍无 `artifactVersion` 筛选** |
| 部署记录无分页查询 | 只有 P1 的 `/{serviceId}/deployments`（当前生效，每阶段只返回最新 DEPLOYED 一条） |
| 系统配置 | `ISystemConfigQueryRepository.getMavenConfig()` 返回 `GenerateMavenConfigDto{mavenUrl, userName, password, checkConfig()}`（目前仅 ApiService / GenerateDispatcher 使用）；`getImageRepository()` 返回 `ImageRepositoryVo` |

### 2.3 master（`windy-master`）

| 缺口 | 现状与位置 |
| --- | --- |
| `DispatchTaskModel` 无 artifactId | **`serviceId` 已补齐**（`windy-contract/.../dispatch/DispatchTaskModel.java`）；**仍无 `artifactId`** |
| `saveHistory` 不写 executor / artifact | **`service_id` 已写入**（`PipelineHistoryCommand.serviceId`）；**仍不写 `executor` / artifact 四字段** |
| `buildTaskNode` / `resume` 服务解析 | **已实现**：`dispatch` 使用 `task.serviceId`（为空回退 `pipeline.serviceId`）；`resume` 取 `resumeHistory.serviceId` 回退 `pipeline.serviceId`（无 `__SYSTEM__` 占位） |
| `resume` 行为 | 复用原 historyId（artifact 字段自然保留，branch 取 `resumeHistory.branch`；`sourceRecordId` 为空时新建历史） |
| 无制品归档落库 | `IPipelineArtifactCommandRepository`、`updateArtifact` 无调用方 |
| 无部署记录落库 | `IPipelineDeploymentCommandRepository` 无调用方 |
| 构建拦截器不传 maven 配置 | `BuildCodeInterceptor.rebuildRequestContext` 只注入镜像仓库（`repository/user/password`）；且查服务用 `pipeline.getServiceId()`（只影响 BUILD，系统流水线将被禁止 BUILD，无碍） |
| 部署节点只支持构建产物 | `DeployNodeInterceptor.beforeExecute`：只有存在 BUILD 子日志时 `wrapBuildContext` 取 `imageName/buildFilePath`，并 `setSingleClientIp(buildSubLog.clientIp)` + `setRequestSingle(true)` 固定回构建 client；**无 BUILD 时没有任何制品注入路径** |
| 已核实落库挂点 | `UpdateNodeRecordEvent.handle`：先校验记录存在 → 已完成状态直接返回 → `NotifyPayloadMapper.toNodeRecordBO` → `nodeRecord.setPipelineContext(context)` → `nodeRecordRepository.updateNodeRecord` → `subTaskLogRepository.updateLogStatus` → `pipelineExecuteProxy.statusChange(nodeRecord)`。`NodeRecordBO` 含 `historyId`，`resultEvent.getContext()` 是 `Map<String,Object>`，`resultEvent.getStatus()` 是 `ProcessStatus` |

### 2.4 client（`windy-client`）

| 缺口 | 现状与位置 |
| --- | --- |
| 构建只打包不上传 | `JavaMavenBuilder`：`mvn package`（动态版本传 `-Drevision=<version>`）→ `copyJar2DeployDir` 把 jar 拷到 `<pomDir>/deploy`（生成 `start.sh`：`nohup java -jar %s > app.log 2>&1 &`）和 `<pomDir>/docker`；无 SHA-256 / 上传 / 制品元数据 |
| 构建结果字段少 | `CodeBuildService.handleBuildResult` 仅产 `context = {imageName: remoteImage, buildFilePath: deployDirPath}`（`WindyConstants.IMAGE_NAME / BUILD_FILE_PATH`，另有 `DEPLOY="deploy"`、`DOCKER="docker"`）；`BuildCodeContext` 有 pomPath/isPublish/branches/repository/user/password/version/serviceName/deployType/code/buildVersion/mainBranch |
| 无制品下载与校验 | `DeployTrigger.buildSSHContext` 把 `context.getBuildFilePath()` 直接作为 `JarDeployContext.localPath`；`DeployContext` 字段仅 envId/params/deployType/serverPort/imageName/buildFilePath |

### 2.5 前端（`windy-ui`）

| 缺口 | 现状与位置 |
| --- | --- |
| 运行弹窗只有分支 | `src/views/pipeline/workbench.vue`：`openRun` 初始化 `runForm={branch, paramList:{tagName,version}}`；`submitRun` 发 `{serviceId, branch}`（`isPublishPipeline` 时附 `paramList`）；按钮 `:disabled="!runForm.branch || (activeStage=='prod' && !runConfirmChecked)"` |
| `isSystemStage` / `isDedicatedStage` / `isPublishPipeline` | `isSystemStage = mode === 'system'`、`isDedicatedStage = mode === 'dedicated'`；`isPublishPipeline` 已包含两者（阶段流水线均按发布流水线处理）；仍缺按阶段切换为「选制品」的运行弹窗 |
| 历史筛选缺制品版本 | `loadHistories` 调整 `serviceId/branch/status`；`src/http/PipelineExecution.js` 的 `getHistories` 无 `artifactVersion` 参数 |
| `triggerText` 缺 4/5 | `workbench.vue` 的 `triggerText` 只有 1/2/3 |
| 模版编辑器未禁 BUILD | `src/views/pipeline/comp/template-editor.vue` 的 `availableExecutors` 仅按 used/keyword 过滤；`src/lib/pipeline-schema.js` 的 `STAGE_OPTIONS` 已收敛为 dev/staging/prod（无 common） |
| 制品库无「用于发布」 | `artifact.vue` 操作列 width=80 只有详情（可选项，见待确认） |
| 绑定抽屉 | `src/views/pipeline/comp/binding-drawer.vue`：已展示 `system` / `dedicated` 标签并对齐新绑定语义（`loadBindings` 中仍保留 `item.mode` 本地兜底，可后续清理） |
| 运行接口注释过时 | `PipelineExecution.js`：`runPipeline` 注释仍写 `{ serviceId, branch, paramList }` |

---

## 三、总体目标流程（P2 完成后的目标态）

```
dev 阶段（scope=service、stage=dev，服务私有流水线，可保留多条）：
  工作台选分支 + 参数 → POST /pipeline/{pipelineId} { serviceId, branch, paramList }
      └─ 流水线可含 BUILD 节点（JavaMavenBuilder）→ 打包
            └─ 归档：计算 SHA-256 / size → 上传 maven 仓库 → context 回传制品元数据
                  └─ master 在 BUILD 节点成功通知时落库：
                        pipeline_artifact(status=1 可用)
                        pipeline_history 回写 artifact_id/version/type/digest（+ commit/branch）

staging / prod 阶段（默认全公司共用一条 scope=system 流水线；可按应用专用 scope=service；阶段流水线禁止 BUILD）：
  工作台按 binding 解析生效流水线（专用优先，否则全局共用）→ 工作台「选择制品」
      → POST /pipeline/{binding.pipelineId} { serviceId, artifactId }
      ├─ console 前置校验：系统流水线无 BUILD 节点；制品归属该服务且 status=1；无 RUNNING 历史
      ├─ master 调度：历史写 service_id + artifact 快照（branch 取 artifact.branch 兜底空串）
      ├─ DeployNodeInterceptor：无 BUILD 子任务 → 按 history.artifactId 载入制品 → 注入 DeployContext
      ├─ client DeployTrigger：下载 jar → 校验 SHA-256 → 准备 start.sh → JarDeploy（不固定 build client）
      └─ master 在 DEPLOY 节点完成通知时落库 pipeline_deployment：
            成功 → status=1 DEPLOYED；失败 → status=3 DEPLOY_FAIL
            → 前端横幅「当前制品」与制品详情「部署记录」即可展示

P3：
  · 按部署历史重新部署 / 回滚到历史制品（独立 rollback 接口 + 部署历史分页查询）
  · 制品归档时快照关联变更（code_change）
  · staging / prod 严格禁止 branch / tagName / version 直发，清理前端对应输入
```

---

## 四、P2 需求详细

### 4.1 数据模型与迁移

#### 4.1.1 DDL（`windy.sql` 唯一源）— **模板契约模型已落地**

```sql
-- 流水线：记录归属与阶段（已落地，见 docs/pipeline-template-contract.md §4.3）
ALTER TABLE `pipeline`
  ADD COLUMN `scope` VARCHAR(16) NOT NULL DEFAULT 'service' COMMENT 'service=服务私有（含应用专用） system=全公司共用',
  ADD COLUMN `stage` VARCHAR(16) DEFAULT NULL COMMENT '阶段：scope=system 时为 staging/prod；应用专用流水线为 staging/prod；dev 流水线为 NULL';

-- 执行历史：记录执行服务（已落地）
ALTER TABLE `pipeline_history`
  ADD COLUMN `service_id` VARCHAR(64) DEFAULT NULL COMMENT '执行服务ID（全局共用系统流水线必填）';
```

说明：

- **不新增任何索引**：全局共用系统流水线（`scope=system`）的 `service_id` 固定写空串 `''`，同阶段仅一条由 `apply` 应用模版时级联删除旧实例保证，不依赖唯一索引；SQLite/MySQL 索引数不变（`EXPECTED_INDEXES=110`）。
- **不再使用 `__SYSTEM__` 占位**：全局系统流水线 `scope='system' AND service_id=''`；应用专用流水线 `scope='service' AND service_id='应用ID' AND stage ∈ {staging, prod}`；按服务查询入口加 `scope='service'` 或不含空串的条件隔离。
- `pipeline_history.executor` 已存在（未映射），本次在 PO / BO / 仓储补映射；`DispatchTaskModel.user` 由 console 写入执行人。
- `windy.sql` 中 `pipeline` 的种子 `INSERT` 已补 `scope='service'`、`stage=NULL`，SQLite 脚本已重新生成。

#### 4.1.2 BO / PO / 仓储改动

| 文件 | 改动 |
| --- | --- |
| `windy-domain/.../infrastructure/entity/po/pipeline/Pipeline.java` | **已实现**：`scope`、`stage` |
| `windy-domain/.../domain/entity/bo/pipeline/PipelineBO.java` | **已实现**：`scope`、`stage`（`PipelineRepository` 的 insert/update 列已同步，新增 `getSystemPipeline` / `getServiceStagePipelines` / `listDedicatedPipelines` / `getServicePipelines`） |
| `windy-domain/.../infrastructure/entity/po/pipeline/PipelineHistory.java` | `serviceId` **已实现**；`executor` 待加 |
| `windy-domain/.../domain/entity/bo/pipeline/PipelineHistoryBO.java` | `serviceId` **已实现**（artifact 四字段 P1 已有）；`executor` 待加 |
| `windy-domain/.../domain/repository/pipeline/IPipelineHistoryQueryRepository.java` | `listPipelineHistories(pipelineId, serviceId, branch, pipelineStatus, page, size)` 与 `getLatestPipelineHistory(pipelineId, serviceId)` **已实现**；**待加 `artifactVersion` 过滤**；`IPipelineHistoryCommandRepository.createPipelineHistory` 写 `service_id` **已实现**，`executor` 待加 |
| `windy-domain/.../domain/entity/bo/pipeline/PipelineServiceBindingBO.java` | **已实现**非持久化字段 `mode`（`service` / `system` / `dedicated`），不落表 |
| `windy-domain/.../repository/pipeline/PipelineHistoryRepository.java` | **已实现** `service_id` 过滤与写入；待补 `executor` 与 `artifactVersion` |

#### 4.1.3 SQLite 与校验 — **已完成**

1. `windy-domain/src/main/resources/db/sqlite/windy-sqlite-{schema,data}.sql` 已由 `shell/tools/gen_sqlite_schema.py` 从 `windy.sql` 重新生成。
2. `SqliteDataSourceFactory`：`SCHEMA_VERSION` 已由 `11` 升至 `12`，`fromVersion < 12` 迁移已加入 `pipeline.scope` / `pipeline.stage` / `pipeline_history.service_id`（`addColumnIfMissing`），无新增索引。
3. `SqliteSchemaScriptTest` 与 `gen_sqlite_schema.py`：`EXPECTED_TABLES=58`、`EXPECTED_INDEXES=110`（未新增表/索引），守卫测试已通过。

### 4.2 系统流水线与服务绑定（console）

#### 4.2.1 `copy` 限 dev — **已实现**

- `POST /v1/devops/pipeline/template/{templateId}/copy`：
  - `copyDto.stage` 仅允许 `dev`（其它返回 `COPY_STAGE_INVALID`）；
  - 模版 `stage` 必须为 `dev`（`staging` / `prod` 模版不能复制，返回 `TEMPLATE_STAGE_MISMATCH`；历史 `common` 已归一为 `dev`）；
  - 产物：`scope='service'`、`stage='dev'`、`pipelineType` 保留 `STAGE(4)`（与前端工作台 `pipelineType` 判断兼容，不改约定）、`executeType=1`、`serviceId=服务ID`、`template_id/template_name`；深拷贝重新生成全部 `stageId` / `nodeId`（`normalizeStages` 重写 `pipelineId` / `stageId`）；绑定表 upsert 同服务 `dev` 并清空 `node_params`；**旧开发流水线保留**（服务可关联多个开发流水线模版）。

#### 4.2.2 `apply` 应用模版（新增，已实现）

`POST /v1/devops/pipeline/template/{templateId}/apply`（权限 `PIPELINE_WRITE`）

```json
// 请求：serviceId 为空串/不传 = 全公司共用；非空 = 为指定应用生成专用流水线
{ "stage": "staging", "serviceId": "", "pipelineName": "预发环境统一流水线" }
{ "stage": "staging", "serviceId": "S-001", "pipelineName": "订单服务-预发流水线" }
// 响应
{ "pipelineId": "P-...", "resetAffected": 12 }
```

后端实现（新模型）：

1. 校验 `stage ∈ {staging, prod}`（否则 `APPLY_STAGE_INVALID`）；模版 `stage` 必须与 `stage` 一致（否则 `TEMPLATE_STAGE_MISMATCH`）。
2. 深拷贝 `stageList` 并重写 `stage.pipelineId` / `node.pipelineId` / `node.stageId` 为新值，清空 `taskId` / `envId` 等运行态字段，保留 `configId`；后续按 §4.8.3 校验不允许 BUILD 节点。
3. **`serviceId` 为空（全局共用）**：删除旧全局系统流水线（`getSystemPipeline(stage)` → `deletePipelineCascade`），新建 `scope='system'`、`service_id=''`、`stage=目标阶段` 流水线（新 `pipelineId`，**不沿用旧 ID**）；`resetAffected` 统计该阶段绑定中未指向有效专用流水线且 `node_params` 非空的服务数，重置其 `pipeline_id=''` 并清空 `node_params`（拥有有效专用流水线的服务跳过）。
4. **`serviceId` 非空（应用专用）**：校验服务存在；`deletePipelineCascade` 逐个删除该应用该阶段旧专用流水线（**同一应用同阶段只保留最新一条**）；新建 `scope='service'`、`service_id=服务ID`、`stage=目标阶段` 流水线（新 `pipelineId`）；`saveBinding(serviceId, stage, pipelineId)`；`resetAffected = 存在绑定且 node_params 非空 ? 1 : 0`，并清空 `node_params`；不影响全局默认及其他应用。
5. `pipeline_template.copy_count + 1`（与 copy 一致）。
6. 返回 `{ "pipelineId": "...", "resetAffected": N }`（全局应用为受影响服务数，专用应用为 0 或 1）。

> 旧全局 / 旧专用实例被删除时，其阶段、节点、绑定与执行历史随 `deletePipelineCascade` 一并清理；新实例全部使用新 ID，不覆盖复用。

#### 4.2.3 查询系统流水线与专用流水线（新增，已实现）

`GET /v1/devops/pipeline/system/pipelines`（`PIPELINE_READ`）：固定返回 `staging`、`prod` 两条全局共用流水线（未配置时 `pipelineId=null`，不报 404）：

```json
{
  "data": [
    { "stage": "staging", "pipelineId": "P-...", "pipelineName": "预发环境统一流水线", "serviceId": "",
      "templateId": "T-1", "templateName": "预发标准发布", "stageCount": 3, "updateTime": 1796285000000, "scope": "system" },
    { "stage": "prod", "pipelineId": null, "pipelineName": null, "serviceId": "",
      "templateId": null, "templateName": null, "stageCount": 0, "updateTime": null, "scope": "system" }
  ]
}
```

- 只查 `scope='system'` 的当前记录（`getSystemPipeline(stage)`）；`stageCount` 解析 `stage_list` 得出；不返回 `stageList`。
- 前端 `template.vue` 已按此结构调用 `getSystemPipelines()` / `applyTemplate()`，并新增以下两个接口支撑「按应用专用」区块：
  - `GET /v1/devops/pipeline/system/service-pipelines?stage=staging|prod&serviceId=可选`：列出应用专用流水线（`scope='service' AND stage ∈ {staging, prod} AND service_id != ''`），返回 `stage/pipelineId/pipelineName/serviceId/serviceName/templateId/templateName/stageCount/updateTime/scope`；`stage` 必传且仅 staging/prod，前端分别请求 staging 与 prod 后合并展示。
  - `DELETE /v1/devops/pipeline/system/service-pipeline/{serviceId}/{stage}`：移除该应用该阶段专用流水线（级联删除旧专用实例），并 `saveBinding(serviceId, stage, "")` 使该应用恢复跟随全局默认。

#### 4.2.4 阶段流水线锁定与列表隔离（已实现）

- `PipelineService.updatePipeline` / `deletePipeline`（以及 console 其它编排写入口）：若 `scope=system` **或 `stage ∈ {staging, prod}`**（含应用专用流水线）均拒绝，返回 `SYSTEM_PIPELINE_LOCKED`；手工删除走 `deletePipelineCascade`，模板应用 / 移除专用时也复用该级联删除。
- `PipelineService.listPipelines(serviceId)` / `getServicePipelines(serviceId)` / `getServicePipelineStatus(serviceId)`：仓储查询加 `scope='service'`，不返回全局系统流水线（`service_id=''`）给服务私有列表；应用专用流水线归属该服务，随服务列表展示但不可通过流水线 CRUD 修改 / 删除。
- `getLatestPipelineHistory(serviceId, pipelineId)`（`PipelineHistoryService`）：系统流水线不校验 `pipeline.serviceId`，`serviceId` 用于按 `pipeline_id + service_id` 查最新历史；`scope=service` 校验流水线归属并同样按 `(pipeline_id, service_id)` 查询。

#### 4.2.5 服务阶段绑定（已实现）

- `GET /v1/devops/pipeline/{serviceId}/bindings`：**固定返回 dev / staging / prod 三条**；每条带非持久化字段 `mode`：
  - `dev`：`mode='service'`，`pipelineId` / `pipelineName` 取 `pipeline_service_binding`（未选择为 `null`），`nodeParams` 取绑定记录；
  - `staging` / `prod`：绑定 `pipeline_id` 指向有效专用流水线时 `mode='dedicated'` 且取专用流水线；否则 `mode='system'`，`pipelineId` / `pipelineName` 取当前 `scope='system' AND stage=该阶段` 的全局流水线（未应用为 `null`）；`nodeParams` 取该服务绑定记录（无记录空数组）。
- `PUT /v1/devops/pipeline/{serviceId}/binding`：
  - `stage=dev`：可改 `pipelineId`，校验流水线归属该服务且阶段匹配（否则 `BINDING_PIPELINE_INVALID`）；
  - `stage=staging|prod`：**忽略提交的 `pipelineId`**；若该服务在该阶段已有有效专用流水线则继续保存专用 ID，否则必须存在全局系统流水线（否则返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`）并保存空串 `""` 表示跟随全局默认；`nodeParams` 按生效流水线过滤（`stageId` 不属于生效流水线的条目忽略并 warn）；
  - 校验 `serviceId` 存在、`stage ∈ {dev, staging, prod}`。
- 仓储已提供 `getSystemPipeline(stage)`、`getServiceStagePipelines(serviceId, stage)`、`listDedicatedPipelines(stage, serviceId)`。

### 4.3 运行接口与历史查询（console）

#### 4.3.1 运行接口 `POST /v1/devops/pipeline/{pipelineId}`（`serviceId` 已实现，制品相关待 P2）

`PipelineExecuteDto` 扩展为：

```java
private String serviceId;   // 全局系统流水线必传；服务/专用流水线可不传（取 pipeline.serviceId）
private String artifactId;  // 待 P2：阶段流水线必传；dev 流水线忽略/不传
private String branch;      // dev 阶段使用
private Map<String, Object> paramList; // dev 阶段使用；系统阶段禁止 tagName/version
```

`PipelineService.execute(pipelineId, executeDto)` 前置校验（**不能依赖拦截器**）：

1. 流水线存在（`NOT_FIND_PIPELINE`）。**已实现**。
2. 解析执行服务 `resolvedServiceId`（**已实现**）：
   - `scope=system`（全局共用流水线）：`executeDto.serviceId` 必须非空（缺失返回 `PIPELINE_SERVICE_REQUIRED`），校验服务存在（`NOT_FOUND_SERVICE`）；若该服务在该阶段已有专用流水线则拒绝（`SERVICE_DEDICATED_PIPELINE_EXIST`，应改用专用流水线运行）；
   - `scope=service`：`resolvedServiceId = pipeline.serviceId`（`executeDto.serviceId` 非空且不等于流水线归属服务时拒绝 `PIPELINE_NOT_BELONG_SERVICE`）。
3. 阶段流水线（`scope=system` 或 `stage ∈ {staging, prod}`，即全局共用与应用专用）：
   - **待 P2**：`artifactId` 必须非空，否则返回 `ARTIFACT_REQUIRED`；
   - 制品存在（否则 `NOT_FOUND_ARTIFACT`）、`artifact.serviceId == resolvedServiceId`（否则 `ARTIFACT_NOT_BELONG_SERVICE`）、`artifact.status == 1 AVAILABLE`（否则 `ARTIFACT_NOT_AVAILABLE`）；制品 `type` 本期建议仅 `JAR`，其它类型是否拒绝见待确认；
   - 若请求同时带 `branch` 或 `paramList` 中的 `tagName`/`version`：直接返回 `SYSTEM_PIPELINE_BRANCH_NOT_ALLOWED`（P3 关闭分支直发的后端落地即在此，建议 P2 一次做严，避免前端误发）；
   - 防御性校验：该流水线节点中不能存在 `executeType=BUILD`（通过 `pipelineNodeRepository.getPipelineNodes(pipelineId)` + `IPipelineActionQueryRepository.getAction(configDetail.actionId)` 判断），存在返回 `BUILD_NODE_NOT_ALLOWED_IN_STAGE`。
4. 防重入（**已实现**）：最新历史查询按 `(serviceId, pipelineId)` 查询；若最新历史 `RUNNING` 返回 `PIPELINE_IS_RUNNING`。
5. 构造 `DispatchTaskModel`：
   - `setServiceId(resolvedServiceId)` **已实现**；系统流水线 `setArtifactId(artifactId)` **待 P2**；`setBranch(executeDto.branch)`；`setParamList(executeDto.paramList)`；
   - `setUser(currentUser)` **待 P2**：从 console 当前登录用户上下文取（实施时查 pipeline 模块取当前用户的方式；若拿不到，退而取 `executeDto` 扩展字段或请求头传递，保证部署记录 operator 可落库）；
   - `fillCommitInfo`（**已实现**）：任意 `serviceId` 且分支非空时取该服务绑定分支的最新 commit，失败仅 warn；制品运行的 commit 信息由 master 从制品快照回填，console 不需要再查 git。

#### 4.3.2 执行历史查询 `GET /v1/devops/pipeline/{pipelineId}/histories`（`serviceId` 已实现，制品筛选待 P2）

- 查询参数：`serviceId`（可选，全局系统流水线必传 / 前端总带，**已实现**）、`artifactVersion`（可选，版本模糊匹配，**待 P2**）。
- 仓储 `listPipelineHistories(pipelineId, serviceId, branch, pipelineStatus, page, size)` **已实现**（动态拼接 `service_id`、`branch LIKE`、`pipeline_status=`）；**待 P2 扩展 `artifactVersion` 过滤**。
- 返回项 `PipelineHistoryBO` 已有 `serviceId`（`executor` 待补）与 artifact 四字段（P1 已有）。
- 关联修复：`PipelineHistoryRest.listPipelineHistories` 已带 `serviceId`，补 `executor` 与制品筛选时一并在返回映射中带出。

#### 4.3.3 contract 模型扩展

`DispatchTaskModel`（`windy-contract`）：

```java
/** 本次执行归属服务（全局系统流水线必传，服务/专用流水线默认取 pipeline.serviceId）——已实现 */
private String serviceId;
/** 本次执行使用的不可变制品ID（阶段流水线必传）——待 P2 */
private String artifactId;
```

- 同步检查 `PipelineDispatchResult` 等无影响；新增字段需可被 `ContractJsonCompatibilityTest` / `WireJsonCompatibilityTest` 风格覆盖（旧报文无该字段反序列化为 null，兼容）。

### 4.4 调度与历史落库（master；`serviceId` 已实现，制品相关待 P2）

`PipelineDispatch`：

1. `dispatch`：
   - 解析 `serviceId = task.getServiceId() != null ? task.getServiceId() : pipeline.getServiceId()`（**已实现**；全局系统流水线 `pipeline.serviceId` 为空串，调度始终以 `task.serviceId` 为准）；
   - **待 P2**：有 `artifactId` 时用 `IPipelineArtifactQueryRepository` 载入制品快照（artifactId / version / type / digest / branch / commitId / commitUser / commitMessage）；制品不存在时直接 `PipelineDispatchResult.rejected("制品不存在")`；
   - `runBranch`：制品运行取 `artifact.branch`（为空时 `''`，避免 `branch` NOT NULL 失败）；dev 仍走 `resolveRunBranch`；
   - `saveHistory(pipelineId, historyId, task, runBranch, serviceId)`：
     - 写 `service_id`（**已实现**）、`executor`（**待 P2**，`task.user` 为空写 null）、`branch`；
     - **待 P2**：有制品时写 artifact 四列 + `commit_id/commit_user/commit_message`（来自制品，可为空）；
   - `buildTaskNode` 的 `serviceId` 参数使用解析后的 `serviceId`（`task.serviceId` 优先，**已实现**，`resume` 同逻辑）。
2. `resume`（重跑/恢复，**服务解析已实现**）：
   - `pipelineTask` 与 `buildTaskNode` 的 `serviceId` 取 `resumeHistory.serviceId`（为空时回退 `pipeline.getServiceId()`）；
   - `resume` 复用原 historyId，artifact 四列自然保留；`branch` 取 `resumeHistory.branch`（可能为空串，正常）；
   - 若 `sourceRecordId` 为空新建历史（旧逻辑保持不变，无制品）。
3. `PipelineService.execute` 与 `PipelineDispatch` 对 `scope=system` 流水线不得把 `pipeline.getServiceId()`（空串）当业务服务，必须使用请求 / 历史中的 `serviceId`。

### 4.5 构建归档：dev 构建成功后产制品（master + client）

#### 4.5.1 上下文与常量

- `windy-common/.../WindyConstants.java` 新增（键名均为字符串常量，client 侧通过 `context.put` 回传）：
  ```java
  public static final String ARTIFACT_VERSION = "artifactVersion";
  public static final String ARTIFACT_TYPE = "artifactType";       // 固定 "JAR"
  public static final String ARTIFACT_DIGEST = "artifactDigest";   // "sha256:<hex>"
  public static final String ARTIFACT_SIZE = "artifactSize";       // 字节数，String 或 Long
  public static final String ARTIFACT_REPO_URL = "artifactRepoUrl"; // 仓库内完整远程地址
  public static final String ARTIFACT_FILE_PATH = "artifactFilePath"; // 仓库内相对路径 group/artifact/version/file
  public static final String ARTIFACT_FILE_NAME = "artifactFileName"; // 文件名（含 .jar）
  public static final String ARTIFACT_GROUP_ID = "artifactGroupId"; // 可选：便于排障
  public static final String ARTIFACT_ARTIFACT_ID = "artifactArtifactId";
  ```
- `windy-contract/.../node/BuildCodeContext.java` 新增 maven 归档配置字段：`mavenUrl`、`mavenUser`、`mavenPassword`（与镜像仓库字段 `repository/user/password` 区分）。
- `BuildCodeInterceptor.rebuildRequestContext` 中注入：`ISystemConfigQueryRepository.getMavenConfig()` → 若非空（`checkConfig()` 通过）把 `mavenUrl/mavenUser/mavenPassword` 写入 `BuildCodeContext`；为 null 时保持空（见 §4.5.3 降级）。

#### 4.5.2 client 归档步骤（`JavaMavenBuilder` / `CodeBuildService`）

在 `JavaMavenBuilder` 打包并 `copyJar2DeployDir` 之后（jar 已定位到 `<pomDir>/deploy/<jarName>`）：

1. **计算摘要与大小**：对 jar 文件计算 SHA-256（`MessageDigest`），格式 `sha256:<64位小写hex>`；`size = file.length()`。
2. **解析 Maven 坐标**：解析 `<pomDir>/pom.xml`：
   - `groupId`：pom 自身 `<groupId>`，缺省取 `<parent><groupId>`；
   - `artifactId`：pom `<artifactId>`；
   - `version`：优先 `BuildCodeContext.version`（动态 `-Drevision` 时已由 `CodeBuildParamDto.version` 传入，需确认 `BuildCodeContext.version` 在 dev 场景有值），否则 pom `<version>`（缺省取 `<parent><version>`）；若 pom 使用 `${revision}` 属性且未被覆盖，取 `<properties><revision>`。
3. **上传 maven 仓库**（`maven_repository` 配置存在时）：
   - 推荐用 `maven-invoker` 执行 `deploy:deploy-file`（复用已有 maven 环境）：
     ```
     mvn -B org.apache.maven.plugins:maven-deploy-plugin:3.1.1:deploy-file
       -Dfile=<deployDir>/<jarName>
       -DgroupId=<g> -DartifactId=<a> -Dversion=<v> -Dpackaging=jar
       -DrepositoryId=windy -Durl=<mavenUrl> -DgeneratePom=false
       -s <临时 settings.xml，servers 中配置 windy 的 username/password>
     ```
     （临时文件写在本次构建工作目录、用完删除；`repositoryId` 可配置常量，需与 settings.xml 的 `<server><id>` 一致。）
   - 若上传目标仓库是 Nexus 且允许 HTTP PUT（非必须），可另行实现；本期以 deploy-file 为准。
   - 仓库内相对路径：`<groupId 点换 />/<artifactId>/<version>/<artifactId>-<version>.jar`；`repoUrl = <去掉末尾 /> 的 mavenUrl + "/" + 相对路径`（如 mavenUrl 已带仓库路径则直接拼）。
4. **写入构建结果 context**：`CodeBuildService.handleBuildResult` 在成功（exitCode=0 且有 jar 且上传成功）时把上面字段全部放入 `context` 一并 `saveStatus(recordId, SUCCESS, ..., context)`。
5. **失败策略**：
   - 打包失败：与现有一致（BUILD 失败，不产制品）。
   - 归档失败（上传失败/摘要计算失败/坐标解析失败）：
     - 默认建议（待确认）：**构建失败**（返回 FAIL，context 带 `error` 提示），因为「构建成功 = 已产可复用制品」是后续预发/生产的前提；若希望降级，则仅打 warn、不写制品键，dev 仍可运行但不可被预发/生产选中。
6. **非 JAR / 非 maven 构建**：其它 `codeBuilder` 不产制品键，master 侧按无制品键跳过归档。

#### 4.5.3 master 归档落库（`UpdateNodeRecordEvent` 挂点）

在 `UpdateNodeRecordEvent.handle` 中，`nodeRecordRepository.updateNodeRecord(nodeRecord)` 与 `subTaskLogRepository.updateLogStatus(...)` 之后、`pipelineExecuteProxy.statusChange(nodeRecord)` **之前**，调用新的 `PipelineArtifactRecorder`（master 新组件，或直接注入到事件处理器）：

- 判断是否 BUILD 节点成功：`nodeRecord.getNodeId()` → `pipelineNodeRepository.getPipelineNode(nodeId)` → `configDetail.actionId` → `pipelineActionRepository.getAction(actionId).getExecuteType()`；`Objects.equals(executeType, ExecuteType.BUILD.name())` 且 `nodeRecord.getStatus() == SUCCESS`；`resultEvent.getContext()` 中 `ARTIFACT_VERSION`、`ARTIFACT_DIGEST`、`ARTIFACT_REPO_URL` 等存在。
- 幂等：查 `pipelineHistoryRepository.getPipelineHistory(nodeRecord.getHistoryId())`，若 `history.artifactId` 已非空则跳过（一次历史一份制品，保证不可变；dev 重跑若重新执行 BUILD 见 §4.4 resume 约束：已归档历史的重跑不会重新归档）。
- 新建 `PipelineArtifactBO` 并 `IPipelineArtifactCommandRepository.saveArtifact(...)`：
  - `artifactId`：新生成（沿用 `uniqueIdService` 风格，或 UUID 去横线，保持与现有 ID 风格一致）；
  - `serviceId`：`history.serviceId`（调度已写入；为空时回退 `pipeline.getServiceId()`；仍为空串则跳过归档，全局系统流水线不应走到构建归档）；`pipelineId`、`pipelineName`、`historyId` 来自 history/pipeline；
  - `version`、`type="JAR"`、`digest`、`size`、`repoUrl`、`filePath`（相对路径）、`commitId/commitUser/commitMessage`、`branch`（history.branch）；
  - `status = 1 (AVAILABLE)`；`createTime/updateTime = now`。
- 回写历史：`IPipelineHistoryCommandRepository.updateArtifact(historyId, artifactId, version, type, digest)`；以及 job 需要把 `commit/branch` 也保留（dev 情况 console 已经通过 `fillCommitInfo` 写入 history，无需再写；制品运行的历史在 `saveHistory` 已写入 commit/branch）。
- 事务/顺序：落库在 `statusChange` 之前完成，保证下一个节点或收尾逻辑能读到制品。

### 4.6 部署消费：无 BUILD 节点按制品部署（master + client）

#### 4.6.1 `DeployContext` 扩展（`windy-contract`）

```java
private String artifactId;
private String artifactVersion;
private String artifactType;
private String artifactDigest;
private String artifactRepoUrl;
private String artifactFilePath;
private String artifactFileName;
private String mavenUrl;       // 下载凭据（可选：仓库允许匿名下载时可为空）
private String mavenUser;
private String mavenPassword;
```

同时 `DeployNodeInterceptor` 需注入 `IPipelineHistoryQueryRepository`、`IPipelineArtifactQueryRepository`、`ISystemConfigQueryRepository`（master 可注入 Query 接口，无 marker 限制）。

#### 4.6.2 `DeployNodeInterceptor.beforeExecute` 改造

保持现有判定结构（仅处理 `executeType=DEPLOY`）：

1. 查找该 `logId` 下的 BUILD 子任务日志（现有逻辑）：
   - **存在**：走现有 `wrapBuildContext` + `setSingleClientIp` + `setRequestSingle(true)`（dev 构建产物路径，行为不变）；
   - **不存在**：走制品路径：
     - `historyId` 获取：`DispatchLogBO`（通过 `taskNode.getLogId()` 查 `dispatchLogRepository`）→ `sourceRecordId`，或 `taskNode.getHistoryId()`（`TaskNode` 已有 historyId 字段，优先用它）；
     - 查 `PipelineHistoryBO history` → `history.artifactId` 非空则 `artifactRepository.getArtifact(artifactId)`；
     - 仍为空（如 dev 流水线无 BUILD 但 DEPLOY 依赖构建产物）：保持原有行为（依赖 buildFilePath 为空由 client 报错），或在拦截器 log warn；因 console 前置已保证系统流水线必须带制品，dev 无 BUILD 属于已有边界，不改变现有语义；
     - `DeployContext` 填制品字段 + maven 配置（`systemConfigQueryRepository.getMavenConfig()`，为空时仅填 URL 字段为空，下载会报明确错误）；
     - **不设置** `singleClientIp` / `requestSingle`（部署可调度到任意 client；jar 由 client 自己下载到本地工作目录）。
2. 继续现有环境 / 服务配置组装（`taskNode.getServiceId()` 此时是解析后的执行服务 ID）：`DeployParams`、`deployType`、`serverPort`（`getDeployParams` 中若 `serviceId` 为空，记录明确错误，防御性抛出）。

#### 4.6.3 client `DeployTrigger` 改造

- `buildSSHContext(DeployContext context)`：
  - 若 `context.getBuildFilePath()` 非空（老路径）：保持现状；
  - 若 `context.getArtifactId()` 非空（制品路径）：
    1. 准备本地目录（建议：`<client 工作根目录>/windy-deploy/<historyId>/<artifactId>/`，需与现有 client 工作目录规则一致；实现时参考 `JavaMavenBuilder`/`CodeBuildService` 取 `pipelineWorkspace` 的方式），下载 `artifactRepoUrl` 到该目录（HTTP GET，按需 Basic Auth：`mavenUser/mavenPassword`；下载过程写节点日志）；
    2. 计算下载文件 SHA-256，与 `artifactDigest`（剥离 `sha256:` 前缀后比较，忽略大小写）不一致 → 直接让节点失败（抛异常/返回失败状态，错误信息明确「制品校验失败」）；
    3. 在目录内生成 `start.sh`（复用 `JavaMavenBuilder` 的模板 `nohup java -jar %s > app.log 2>&1 &`，`chmod +x`）；
    4. `JarDeployContext.localPath` 指向该目录（与现有 JarDeploy 契约一致：目录内 jar + start.sh）；其余 ssh 参数保持。
- `buildK8SContext`：本期沿用旧逻辑（`imageName`）；若遇到制品路径且 `artifactType=JAR`，应返回明确错误「K8S 部署暂不支持 JAR 制品」（K8S/IMAGE 制品留待后续，见待确认）。
- 部署节点的 `RefreshContext` / `DeployFactory` 不需要改动（localPath 语义不变）。

#### 4.6.4 部署失败与异常

- 下载失败 / 校验失败 / 启动失败 → client 上报节点 FAIL → master 写 `pipeline_deployment.status=3 (DEPLOY_FAIL)`（见 4.7）；不修改历史 artifact 字段。
- `PipelineEndProcessor` 的失败即终态逻辑保持不变。

### 4.7 部署记录落库（master）

同样在 `UpdateNodeRecordEvent.handle` 中、`statusChange` **之前**（建议与 `PipelineArtifactRecorder` 同组件或独立 `PipelineDeploymentRecorder`）：

- 判断 DEPLOY 节点终态：通过节点 action 的 `executeType=DEPLOY`，且 `status` 为 `SUCCESS` / `FAIL` / `TIMEOUT` / `STOP`（`ProcessStatus.isCompleteStatus` 且非 RUNNING）。
- 读取 history（`nodeRecord.getHistoryId()`）与 pipeline（`history.pipelineId`）：
  - 仅当阶段流水线（`pipeline.scope=system` 或 `pipeline.stage ∈ {staging, prod}`，含全局共用与应用专用）或 `pipeline.pipelineType=STAGE(4)` 时写部署记录；**PUBLISH 主流水线保持原行为不写**（避免污染三阶段部署记录）；
  - `stage`：`pipeline.stage` 非空 → 该值（`staging` / `prod`，全局共用与应用专用均有值）；否则 → `dev`；
  - `serviceId`：`history.serviceId`，为空则取 `pipeline.serviceId`（全局系统流水线该值为空串，阶段流水线执行时 history 应已有值）；
  - 若 `history.artifactId` 为空（旧 dev 流水线还没制品归档）：可跳过写入（`pipeline_deployment.artifact_id` 无值），记录 debug 日志。
- 成功（`SUCCESS`）：
  - 写 `PipelineDeploymentBO`：`deploymentId` 新生成、`serviceId`、`stage`、`artifactId`、`artifactVersion`、`artifactType`、`artifactDigest`（优先用 history 的四列，缺失时按 artifactId 从制品表补）、`status=1 (DEPLOYED)`、`deployTime=now`、`operator=history.executor`（为空白兜底 `"system"`）、`historyId`、时间戳；
  - 若该服务该阶段此前存在 `DEPLOYED` 的最新记录：保留旧记录（它曾是有效部署历史），**`/deployments` 接口按 deploy_time 倒序取最新一条**即可自然展示当前制品；是否把旧 DEPLOYED 改状态由 P3 回滚逻辑处理（见 §5.1）。
  - `saveDeployment(...)`。
- 失败（`FAIL/TIMEOUT/STOP`）：
  - 写一条 `status=3 (DEPLOY_FAIL)` 记录（同样带制品快照与 historyId），便于制品详情看到失败尝试；
  - 不改变该阶段此前 DEPLOYED 记录，`/deployments` 仍展示上一次成功制品（确保当前生效语义不被失败部署破坏）。
- 幂等：同一 `historyId + nodeId` 可能重复通知（`UpdateNodeRecordEvent` 已有完成状态保护），且写前可按 `historyId` 查是否已有部署记录（`IPipelineDeploymentQueryRepository` 可加 `getDeploymentsByHistoryId` 或过滤返回列表中判断），避免重复写。
- `PipelineArtifactBO.deployments` 详情由现有 `getDeploymentsByArtifactId` 提供，落库后自动生效。

### 4.8 前端改造（windy-ui）

#### 4.8.1 `workbench.vue` 运行弹窗按阶段切换

- 运行弹窗内容按 `activeStage`（或 `currentBinding.mode`）分支：
  - **dev（mode=service）**：保持现有「分支下拉 + 发布流水线参数（tagName/version）」；`submitRun` 发 `{ serviceId, branch, (paramList) }`（paramList 仅 `isPublishPipeline` 且非阶段流水线时带）；
  - **staging / prod（mode=system 或 dedicated，阶段流水线）**：改为「选择制品」：
    - 打开弹窗时调用 `artifactApi.getArtifacts(serviceId, { status: 1, page, size, version })` 拉取可用制品（支持版本关键字过滤 / 加载更多或分页）；列表展示 `version`、`digest`（`shortDigest`）、`branch`、`commitId`（截 8 位）、`createTime`，可选中一行作为 `runForm.artifactId`；
    - `submitRun` 发 `{ serviceId, artifactId }`（不带 branch / paramList）；阶段流水线不再显示 tagName/version 输入（当前 `isPublishPipeline = isSystemStage || isDedicatedStage || pipelineType==1`，P2 改造时改为阶段流水线统一按选制品控制）；
    - 按钮 `:disabled`：dev 需 `runForm.branch`；系统阶段需 `runForm.artifactId`；prod 仍保留 `runConfirmChecked`；
    - 若该阶段当前已部署制品（`currentDeployment`），弹窗可默认选中或置顶当前制品并可切换其它可用制品；
    - 空态：服务暂无可用制品时提示「请先在开发阶段构建产出制品」。
- 历史筛选增加 `artifactVersion` 输入（调用 `executionApi.getHistories` 时新增参数）；`triggerText` 补 4/5（4 重跑、5 回滚，P2 先补 4，5 在 P3 用）。
- `openRun` 重置逻辑拆分为 dev / system 两套；`resetRun` 同步。
- 系统阶段运行按钮在 `!hasPipeline`（未配置系统流水线）时仍保持禁用与「待平台配置」提示。

#### 4.8.2 `src/http/PipelineExecution.js`

- `runPipeline` 注释更新为分阶段契约：`{ serviceId, artifactId }` 或 `{ serviceId, branch, paramList }`；
- `getHistories` 增加 `artifactVersion` 查询参数（有值才拼）；
- `triggerText` 对应更新位于 `workbench.vue`。

#### 4.8.3 模版编辑器限制 BUILD（`template-editor.vue` + 后端校验）

- `src/lib/pipeline-schema.js`：`STAGE_OPTIONS` **已收敛为 dev / staging / prod**（历史 `common` 已移除并归一为 `dev`）。
- `template-editor.vue`：
  - `availableExecutors` 计算属性：当 `form.stage` 为 `staging` / `prod` 时，过滤掉 `executeType === 'BUILD'` 的执行器；
  - 保存前校验：`form.stage` 为 `staging` / `prod` 时，若 `form.stageList` 中存在 `executeType === 'BUILD'` 节点，`$message.error` 阻止保存；
  - 编辑既有含 BUILD 节点的预发/生产模版时，保存被上述校验拦截并给出提示。
- 后端 `PipelineTemplateService.createTemplate` / `updateTemplate` / `applyTemplate` 同样校验：`stage ∈ {staging, prod}` 的模版 / 应用产物不允许含 BUILD 节点（返回 `BUILD_NODE_NOT_ALLOWED_IN_STAGE`），防止绕过前端。

#### 4.8.4 `artifact.vue`「用于发布」（可选，待确认）

- 若确认做：操作列宽度 80 → 140，增加「用于发布」按钮：跳转工作台对应阶段（如 `staging` / `prod`）并预选该 `artifactId`（可通过路由 query 传 `artifactId` / `stage`），工作台 `openRun` 读取 query 默认选中；仅在 `status=1` 且用户有流水线执行权限时展示。

#### 4.8.5 绑定抽屉

- `binding-drawer.vue`：后端返回 `mode` 后，去掉本地 `item.mode || (...)` 兜底（或保留兜底兼容旧后端）。

### 4.9 新增错误码（`ErrorCode.java`）

模板契约模型已占用 000026~000032：`TEMPLATE_STAGE_MISMATCH`、`SYSTEM_PIPELINE_NOT_CONFIGURED`、`PIPELINE_SERVICE_REQUIRED`、`SERVICE_DEDICATED_PIPELINE_EXIST`、`SYSTEM_PIPELINE_LOCKED`、`COPY_STAGE_INVALID`、`APPLY_STAGE_INVALID`。制品 P2 新增错误码从 `Pipeline.000033` 顺延：

| 枚举名（建议） | code | 说明 |
| --- | --- | --- |
| `ARTIFACT_REQUIRED` | 400 | 阶段流水线运行必须选择制品 |
| `ARTIFACT_NOT_BELONG_SERVICE` | 400 | 制品不属于当前服务 |
| `ARTIFACT_NOT_AVAILABLE` | 400 | 制品状态不可用（非可用 / 已废弃） |
| `BUILD_NODE_NOT_ALLOWED_IN_STAGE` | 400 | 预发 / 生产阶段不允许包含构建节点 |
| `SYSTEM_PIPELINE_BRANCH_NOT_ALLOWED` | 400 | 阶段流水线不允许按分支 / tag 直发，请选择制品 |
| （P3）`DEPLOYMENT_NOT_FOUND` / `DEPLOY_STAGE_INVALID` / `ROLLBACK_ARTIFACT_NOT_DEPLOYED` | 400/404 | 见 §5.1 |

> 编号以实施时 `ErrorCode.java` 实际最大值为准（当前到 `Pipeline.000032`）。

### 4.10 P2 验收清单

- [x] `pipeline` 表 `scope/stage` 与 `pipeline_history.service_id` 已落地（无新增索引）；SQLite 版本 12 迁移通过；`SqliteSchemaScriptTest`、`ArchitectureGuardTest` 通过。
- [x] `copy` 仅允许 `dev`，`staging/prod` 返回业务错误；`copy` 产物 `scope=service, stage=dev`，旧开发流水线保留。
- [ ] `apply`（全局共用）：对同一阶段执行两次时删除旧全局实例并新建一条 `scope=system, service_id=''` 记录（新 `pipelineId`、`stageId/nodeId` 全新）、`resetAffected` 等于受影响服务数（跳过有有效专用流水线的服务）、目标阶段跟随默认的 `node_params` 清空。
- [ ] `apply`（指定应用专用）：同一应用同阶段重复指定时删除旧专用实例，只保留最新一条 `scope=service` 记录；`resetAffected` 为 0/1；移除专用后该应用恢复跟随全局默认。
- [ ] `GET /pipeline/system/pipelines` 固定返回 `staging` / `prod` 两条全局流水线（未配置时 `pipelineId=null`）；`GET /pipeline/system/service-pipelines` 与 `DELETE /pipeline/system/service-pipeline/{serviceId}/{stage}` 正常。
- [ ] `GET /pipeline/{serviceId}/bindings` 固定 3 条且带 `mode`（`service` / `system` / `dedicated`）；`PUT` 对 `staging/prod` 忽略提交 `pipelineId`（有专用沿用专用，否则需全局流水线存在，未配置时返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`）。
- [ ] 阶段流水线（`scope=system` 或 `stage ∈ {staging, prod}`）`update/delete` 被拒绝；`GET /pipeline/{serviceId}/list` 等不返回全局系统流水线。
- [ ] dev 运行：BUILD 成功且 maven 配置存在时生成 `pipeline_artifact(status=1)`（含 digest/size/repoUrl），历史回写 artifact 四字段；构建失败不产生可用制品。
- [ ] staging/prod 运行传 `artifactId`：历史写入 `service_id`、artifact 快照（branch 来自制品）；不传 `artifactId` / 制品不属于该服务 / 制品不可用 / 携带 `branch/tagName` 均被明确拒绝；系统流水线（含 BUILD 节点时）被拒绝。
- [ ] staging/prod 部署节点无 BUILD 子任务时能下载制品、校验 SHA-256 通过并部署到 SSH 目标；校验失败或下载失败时节点失败。
- [ ] 部署成功后 `pipeline_deployment` 出现 `DEPLOYED(1)` 记录；部署失败写 `DEPLOY_FAIL(3)`，且 `/pipeline/{serviceId}/deployments` 仍展示上一次成功制品；工作台横幅展示当前制品。
- [ ] 前端工作台：dev 运行弹窗分支+参数正常；staging/prod 运行弹窗选择制品并提交 `{serviceId, artifactId}`，prod 仍二次确认；历史筛选 `artifactVersion` 生效。
- [ ] 前端模版编辑器：`staging/prod` 不可选 BUILD、保存前校验拦截；后端同样拦截。
- [ ] `npm run build` 通过；后端 `mvn -q -DskipTests package` 与守卫测试通过。

---

## 五、P3 需求详细

### 5.1 回滚 / 重新部署

#### 5.1.1 语义与边界

- 「重新部署」= 用历史上（或当前）某个可用制品重新执行预发/生产系统流水线（等价于 P2 的选制品运行，可复用 `POST /pipeline/{pipelineId}` 传 `artifactId`）。
- 「回滚」= 把目标阶段切回某个**曾部署到该阶段**的历史制品，本质上也是用该 `artifactId` 执行系统流水线；需要：
  1. 校验该制品确实曾部署到该阶段；
  2. 执行成功后把该阶段此前最新的 `DEPLOYED` 记录标为 `ROLLED_BACK(4)`，新记录写 `DEPLOYED(1)`；
  3. 使用独立触发类型 `ROLLBACK(5)` 便于历史区分。
- 仅 `staging` / `prod` 支持回滚；`dev` 不支持。

#### 5.1.2 接口设计

**新增回滚接口**：`POST /v1/devops/pipeline/{serviceId}/rollback`（权限 `PIPELINE_EXECUTE`）

```json
// 请求（二选一，artifactId 或 deploymentId）
{ "stage": "prod", "artifactId": "A-1001" }
// 或 { "stage": "prod", "deploymentId": "D-2001" }
// 响应
{ "historyId": "H-3001" }
```

实现步骤：

1. 校验 `stage ∈ {staging, prod}`（否则 `DEPLOY_STAGE_INVALID`）；`serviceId` 存在。
2. 按绑定解析该应用该阶段生效流水线：有有效专用则用专用，否则取当前全局系统流水线 `getSystemPipeline(stage)`，均未配置返回 `SYSTEM_PIPELINE_NOT_CONFIGURED`。
3. 解析目标制品：
   - 传 `deploymentId`：查部署记录（需存在且属于该 `serviceId + stage`），取 `artifact_id`；
   - 传 `artifactId`：校验制品存在（`NOT_FOUND_ARTIFACT`）、归属该服务（`ARTIFACT_NOT_BELONG_SERVICE`）、`status=AVAILABLE`（`ARTIFACT_NOT_AVAILABLE`）、且该服务该阶段存在该制品的历史部署记录（否则 `ROLLBACK_ARTIFACT_NOT_DEPLOYED`）。
4. 防重入：按 `(生效 pipelineId, serviceId)` 查最新历史非 RUNNING（`PIPELINE_IS_RUNNING`）。
5. 构造 `DispatchTaskModel`：`serviceId`、`artifactId`、`triggerType=ROLLBACK(5)`、`user=当前用户`，走 `masterInvoker.startPipelineTask`；返回 `historyId`。
6. 枚举：`PipelineTriggerType` 新增 `ROLLBACK(5, "回滚")`（`windy-contract/.../enums/PipelineTriggerType.java`）；`PipelineHistory.triggerType` 注释同步（1 手动 2 代码提交 3 定时 4 重跑 5 回滚）。前端 `triggerText` 补 `5 → 回滚`。

**新增部署历史分页查询**：`GET /v1/devops/pipeline/{serviceId}/deployment/histories?stage=&page=&size=`（权限 `PIPELINE_READ`）

- 返回 `PageSize<PipelineDeploymentBO>`，按 `deploy_time` 倒序；支持 `stage`（可选，不传则全部阶段）过滤；
- 保留 P1 的 `GET /{serviceId}/deployments`（每阶段当前生效制品）语义不变；
- 仓储：`IPipelineDeploymentQueryRepository` 新增分页方法（或由 `PipelineDeploymentRepository` 实现），console 直接读（Query 无 marker 限制）。

#### 5.1.3 master 部署落库的回滚态处理

在 §4.7 的 `PipelineDeploymentRecorder` 中，`DEPLOY` 节点成功时：

- 若 `history.triggerType == ROLLBACK(5)`：
  - 将同一 `serviceId + stage` 下当前 `status=DEPLOYED(1)` 的部署记录（`listDeployments(serviceId, stage, 1)`）先 `updateDeploymentStatus(id, 4 ROLLED_BACK)`；
  - 再写入本次 `DEPLOYED(1)` 记录（新 deploymentId、historyId、时间）；
  - 若节点失败：只写本次 `DEPLOY_FAIL(3)`，**不改**此前 DEPLOYED 记录（目标阶段仍指向旧制品，与用户预期一致：回滚失败等于未回滚）。
- 非回滚（重新部署 / 正常部署）：直接写新的 `DEPLOYED(1)` 记录，旧记录保持 `DEPLOYED`（作为历史；`/deployments` 只取最新一条）。是否把旧记录也标 `ROLLED_BACK`：**不标**，`ROLLED_BACK` 仅用于回滚场景（若需区分「被替换」与「回滚」可后续扩展状态，列入待确认）。

#### 5.1.4 前端（`workbench.vue` / 新抽屉组件）

- 工作台阶段页新增「部署记录」入口（按钮 / 抽屉，`staging` / `prod` 可用）：
  - 调 `GET /pipeline/{serviceId}/deployment/histories?stage={activeStage}&page=&size=` 分页展示：制品版本、digest、状态（复用 `deployStatusMeta`）、部署时间、操作人、关联历史（可点开详情）；
  - 操作列：「重新部署」（任意历史记录，确认后调回滚接口或直接 `runPipeline` 传 `artifactId`，建议统一调回滚接口用于「回滚」、调 runPipeline 用于「重新部署」，两者前端体验一致；prod 阶段需二次确认输入/勾选）；
  - 「回滚到此版本」：仅当该记录 `artifactId` 可用且不是当前生效版本时可点；调用 `POST /{serviceId}/rollback`（传 `deploymentId` 或 `artifactId`），成功后刷新当前部署横幅与历史列表；
  - 当前生效版本标记（与 `/deployments` 对齐）。
- 历史表 `triggerText` 补 `4 → 重跑`、`5 → 回滚`；回滚历史行可显示触发类型标签。
- 工作台阶段横幅可补充「回滚 / 重新部署」快捷按钮（可选）。

### 5.2 变更与制品关联

#### 5.2.1 数据模型

`pipeline_artifact` 新增快照列（`windy.sql` + PO + BO + SQLite 迁移 `SCHEMA_VERSION` 递增 + 生成脚本 + 测试常量）：

```sql
ALTER TABLE `pipeline_artifact`
  ADD COLUMN `change_id` VARCHAR(64) DEFAULT NULL COMMENT '来源变更ID（code_change.change_id）',
  ADD COLUMN `change_name` VARCHAR(256) DEFAULT NULL COMMENT '变更名称快照',
  ADD COLUMN `relation_type` VARCHAR(32) DEFAULT NULL COMMENT '关联需求类型（code_change.relation_type）',
  ADD COLUMN `relation_id` VARCHAR(64) DEFAULT NULL COMMENT '关联需求/缺陷ID',
  ADD COLUMN `relation_name` VARCHAR(256) DEFAULT NULL COMMENT '关联需求/缺陷名称快照',
  ADD KEY `idx_artifact_change` (`change_id`);
```

- `PipelineArtifactBO` 增加同名字段；`PipelineArtifactRest` 的列表 / 详情 / 部署记录结构自动带出（前端 `artifact.vue` 展示）。
- `code_change` 现状：`change_id / change_name / change_desc / change_branch / relation_id / service_id / relation_type / relation_name`，唯一键 `(service_id, change_branch)`；`ICodeChangeQueryRepository` 无 marker，master 可注入。

#### 5.2.2 归档时关联

- 在 §4.5.3 的 `PipelineArtifactRecorder` 归档时：
  - 依据 `(serviceId, branch)` 调 `ICodeChangeQueryRepository` 查 `code_change`（按唯一键 `service_id + change_branch`，即 `branch` 即变更分支；需确认仓储现有查询方法名，没有则补一个 `getByServiceAndBranch(serviceId, branch)`）；
  - 命中则把 `change_id/change_name/relation_type/relation_id/relation_name` 快照写入 `pipeline_artifact`；未命中则全为 null（支持非变更分支构建）；
  - 快照写入后不再随 `code_change` 变化（`handlePublishFinished` 删除 code_change 后历史制品仍可展示）。
- 现有 `PipelineFinishService.handlePublishFinished`（PUBLISH 成功推进需求/缺陷并删除 code_change）逻辑**不动**；制品归档/部署成功**不自动推进**需求/缺陷状态（作为待确认扩展）。

#### 5.2.3 前端展示

- `artifact.vue` 列表可增加「关联需求/变更」列或 tooltip；详情抽屉展示：变更名称、关联需求/缺陷名称（`relation_name`，无则「-」）；
- 工作台历史详情可选展示关联变更（非必须）；
- `PipelineArtifact.js` 字段注释补充 `changeId/changeName/relationType/relationId/relationName`。

### 5.3 关闭预发 / 生产分支直发兼容

- 后端（P2 已在前置校验实现）：阶段流水线（`scope=system` 或应用专用 `scope=service`、`stage ∈ {staging, prod}`）运行只接受 `artifactId`：
  - 传 `branch` 或 `paramList.tagName` / `paramList.version` 而没有 `artifactId` → 返回 `ARTIFACT_REQUIRED` / `SYSTEM_PIPELINE_BRANCH_NOT_ALLOWED`；
  - 带 `artifactId` 又带 branch/tagName/version → 同样拒绝（`SYSTEM_PIPELINE_BRANCH_NOT_ALLOWED`）；
- 前端清理（P2/P3 同步做）：
  - `workbench.vue` 阶段流水线不再渲染分支下拉 / tagName / version 输入（见 §4.8.1）；`isPublishPipeline` 仅对阶段流水线（`isSystemStage || isDedicatedStage`）或 `dev` 发布流水线（`pipelineType==1`）生效；
  - `openRun` / `submitRun` / `resetRun` 不再对阶段流水线拼 `paramList`；
  - `PipelineExecution.js` 注释与调用契约按阶段区分。
- 边界说明：
  - `PUBLISH(1)` 主流水线（待发布队列 / 合并主干）与 `PublishService`、`PublishEndListener` 保留不动，**不参与**不可变制品三阶段流程；预发/生产阶段使用 `scope=system`（全局共用）或 `scope=service`（应用专用）的 `STAGE(4)` 阶段流水线，不是 `PUBLISH` 流水线；
  - 现有旧数据：已存在的 staging/prod 个人流水线（`scope=service`）不强制迁移，可在工作台 dev 阶段继续使用；未 apply 全局流水线且无专用流水线时，阶段绑定展示「待平台配置」。

### 5.4 P3 验收清单

- [ ] `POST /pipeline/{serviceId}/rollback` 传入 `stage + artifactId` 或 `stage + deploymentId`：合法制品返回 `historyId` 并触发系统流水线执行，历史 `triggerType=5`；非法阶段 / 未配置系统流水线 / 制品不属于服务 / 制品未部署过该阶段 / 流水线 RUNNING 均有明确业务错误。
- [ ] 回滚部署成功：此前该阶段 `DEPLOYED` 记录变为 `ROLLED_BACK(4)`，新记录为 `DEPLOYED(1)`，`/deployments` 返回新制品；回滚部署失败：仅新增 `DEPLOY_FAIL(3)`，当前生效仍为旧制品。
- [ ] `GET /pipeline/{serviceId}/deployment/histories` 分页与 `stage` 过滤正确；P1 `/deployments` 语义不变。
- [ ] 工作台部署记录抽屉展示、重新部署 / 回滚按钮（prod 二次确认）、`triggerText` 4/5 正常。
- [ ] 制品表新列落库与 SQLite 迁移通过；归档时命中 `code_change` 则快照落库，未命中为 null；删除 code_change 后制品详情仍显示变更快照。
- [ ] 系统流水线传 branch/tagName/version 被拒绝；前端系统阶段无分支 / tag 输入；dev 与 PUBLISH 流程不受影响。
- [ ] 后端编译 / 守卫测试、前端 `npm run build` 通过。

---

## 六、实施顺序建议与风险

### 6.1 建议顺序（按依赖）

1. **DDL + 模型（DB → PO/BO/仓储 → contract）**：`pipeline.scope/stage`、`pipeline_history.service_id/executor`、`DispatchTaskModel.serviceId/artifactId`、`BuildCodeContext/DeployContext` 新字段、`PipelineTriggerType.ROLLBACK`、`ErrorCode` 新码；同步 `windy.sql`、SQLite 迁移与 `SqliteSchemaScriptTest`。
2. **console 系统流水线能力**（模板契约模型已实现）：`copy` 限 dev、`apply`（全局共用 / 应用专用，只保留最新一条）、`system/pipelines`、`system/service-pipelines`、`DELETE system/service-pipeline/{serviceId}/{stage}`、阶段流水线锁定、绑定固定 3 条 + `mode`、`getServicePipelines` 隔离。
3. **console 运行 / 历史**：`PipelineExecuteDto`、`PipelineService.execute` 前置校验、历史过滤、当前用户写入 `DispatchTaskModel.user`。
4. **master 调度**：`PipelineDispatch` serviceId / artifact / branch / executor 落库、`buildTaskNode`/`resume` 服务解析。
5. **构建归档（master + client）**：`BuildCodeInterceptor` maven 配置、`JavaMavenBuilder` 摘要/上传、`CodeBuildService` context、`UpdateNodeRecordEvent` 归档落库。
6. **部署消费（master + client）**：`DeployNodeInterceptor` 制品路径、`DeployTrigger` 下载/校验/start.sh、部署记录落库。
7. **前端 P2**：工作台运行弹窗分阶段、历史 artifactVersion 筛选、`triggerText`、模版编辑器禁 BUILD、`PipelineExecution.js`、绑定抽屉清理、`artifact.vue` 可选入口。
8. **P3**：`rollback` 接口 + 部署历史分页 + 回滚态落库 + 前端部署记录抽屉；制品变更关联（DDL + 归档快照 + 前端展示）；清理与验收。

### 6.2 风险与注意点

- **`PipelineExecuteProxy.interceptBefore` 吞异常**：所有校验（制品、BUILD 禁止、防重入）必须在 console `execute` 完成；master 侧只做兜底日志 / rejected。
- **全局系统流水线 `service_id` 为空串**：所有按服务查询的仓储/SQL 都要加 `scope='service'`，否则全局系统流水线会泄漏到服务流水线列表；应用专用流水线随服务列表展示但受阶段锁定保护；`BuildCodeInterceptor` / `DeployNodeInterceptor` 查服务必须使用解析后的执行服务 ID（`TaskNode.serviceId`），不能再用 `pipeline.getServiceId()`。
- **`pipeline_history.branch NOT NULL`**：制品运行或归档补空时写 `''`，不要写 null。
- **master 落库时机**：必须在 `UpdateNodeRecordEvent` 的 `statusChange` 之前完成，且要幂等（按 historyId / 节点状态保护），避免重复通知重复写制品 / 部署记录。
- **`pipeline.artifact` 不可变**：同一历史只归档一次（history.artifactId 非空即跳过）；制品上传 maven 坐标重复时报错需明确（待确认）。
- **`getLatestPipelineHistory` 兼容**：已按 `(pipeline_id, service_id)` 查询（调度 `saveHistory` 已写入 `service_id`）；若存在 `service_id` 为空的旧历史，实施制品校验时沿用现有兼容逻辑即可。
- **权限 / 操作人**：确认 console 获取当前登录用户的方式并填充 `DispatchTaskModel.user`，否则部署记录 `operator` 只能兜底 `system`。
- **maven 上传依赖**：client 节点需有 maven + deploy 插件可用（复用现有 maven-invoker 能力）；settings.xml 临时文件含账号密码，使用后必须删除；日志中不能输出密码。

---

## 七、待确认项（含默认建议）

| # | 问题 | 默认建议（未确认前按此实施） |
| --- | --- | --- |
| 1 | 历史 `common` 模版如何处理？ | 已归一为 `dev`（`STAGE_OPTIONS` 仅 dev/staging/prod），不再有 common 分支；staging/prod 模版禁止 BUILD |
| 2 | maven 仓库未配置（`getMavenConfig()` 为空或校验失败）时，dev 构建归档如何处理？ | 兜底：上传到 master 内置制品库（`~/.windy/artifacts`），由 `LocalArtifactRest` 落盘并返回下载 URL；上传失败则 BUILD 失败 |
| 3 | 归档上传失败时 BUILD 节点失败还是降级？ | 失败（BUILD=FAIL，提示归档失败原因），保证「成功构建必有可用制品」 |
| 4 | 制品 digest 格式 | 统一 `sha256:<64位hex>`（前端已兼容去前缀展示） |
| 5 | 制品版本号来源 | 优先 `BuildCodeContext.version`（动态 revision），否则 pom `<version>`；maven 上传坐标 version 同此值；重复上传导致仓库拒绝时按失败处理 |
| 6 | `artifact.vue` 是否加「用于发布」入口 | 可选做（操作列 80→140，跳工作台并预选制品）；不影响主流程 |
| 7 | 制品是否提供「废弃」接口（status=4） | 本期不做，P1 已预留状态；需要时再加 `PUT /pipeline/artifact/{id}/status` |
| 8 | 生产部署成功是否推进关联需求 / 缺陷状态？ | 本期不做，沿用 PUBLISH 流程的 `handlePublishFinished`；P3 快照仅展示 |
| 9 | 本期是否覆盖 K8S / IMAGE / DIST 制品？ | 只做 JAR + SSH（JarDeploy）链路；IMAGE / DIST 字段已预留，K8S 遇到 JAR 制品返回明确错误 |
| 10 | 系统流水线部署环境（deploy 节点）如何确定？ | 继续由 deploy 节点参数 `envId` 指定环境（现有机制）；本期不改 |
| 11 | 回滚是否允许跨阶段（staging 制品回滚到 prod）？ | 不允许：回滚制品必须曾部署到同一 `stage` |
| 12 | 重新部署是否记录独立 triggerType？ | 复用普通运行（MANUAL）或新增 RE_RUN；默认 `MANUAL`（前端「重新部署」即调 run 接口），「回滚」用 `ROLLBACK(5)` |
| 13 | 非回滚的新部署是否把旧 `DEPLOYED` 记录改状态？ | 不改，保留历史；`/deployments` 按时间取最新；仅回滚场景写 `ROLLED_BACK(4)` |
| 14 | `operator` 兜底 | 取 `history.executor`，空则 `"system"` |

---

## 八、附录：关键文件与接口速查

### 8.1 后端关键文件（`Windy/` 相对路径）

| 模块 | 文件 / 说明 |
| --- | --- |
| SQL / 种子 | `windy-console/windy-starter/src/main/resources/sql/windy.sql`；`windy-domain/src/main/resources/db/sqlite/windy-sqlite-{schema,data}.sql`（`shell/tools/gen_sqlite_schema.py`） |
| SQLite 初始化 | `windy-domain/src/main/java/com/zj/infrastructure/config/SqliteDataSourceFactory.java`（`SCHEMA_VERSION`、`migrateSchema`、`addColumnIfMissing`） |
| 架构 / SQLite 测试 | `windy-arch-test/src/test/java/com/zj/arch/ArchitectureGuardTest.java`、`SqliteSchemaScriptTest.java`、`ContractJsonCompatibilityTest.java`、`WireJsonCompatibilityTest.java` |
| contract | `windy-contract/.../model/dispatch/DispatchTaskModel.java`、`model/pipeline/node/{BuildCodeContext,DeployContext,RequestContext,TaskNode}.java`、`support/enums/PipelineTriggerType.java`、`support/exception/ErrorCode.java` |
| common | `windy-common/.../entity/WindyConstants.java`（+ `com.zj.common.enums.ExecuteType`） |
| domain BO/PO/仓储 | `domain/entity/bo/pipeline/{PipelineBO,PipelineHistoryBO,PipelineServiceBindingBO,PipelineArtifactBO,PipelineDeploymentBO,NodeRecordBO}.java`、`infrastructure/entity/po/pipeline/{Pipeline,PipelineHistory}.java`、`domain/repository/pipeline/IPipeline*`、`infrastructure/repository/pipeline/{PipelineRepository,PipelineHistoryRepository,PipelineArtifactRepository,PipelineDeploymentRepository,PipelineServiceBindingRepository,CodeChangeRepository,SystemConfigRepository}.java`、`domain/repository/pipeline/ICodeChangeQueryRepository.java`、`ISystemConfigQueryRepository.java` |
| console REST / Service | `windy-console/windy-pipeline/.../rest/{PipelineRest,PipelineTemplateRest,PipelineBindingRest,PipelineHistoryRest,PipelineArtifactRest,PipelineFinishedRest}.java`、`service/{PipelineService,PipelineTemplateService,PipelineBindingService,PipelineHistoryService,PipelineArtifactService}.java`、`entity/dto/PipelineExecuteDto.java` |
| master 调度 | `windy-master/.../dispatch/pipeline/PipelineDispatch.java`、`PipelineExecuteProxy.java`、`PipelineEndProcessor.java`、`intercept/{BuildCodeInterceptor,DeployNodeInterceptor}.java`、`listener/{IPipelineEndListener,PublishEndListener}.java` |
| master 通知 | `windy-master/.../notify/event/UpdateNodeRecordEvent.java`、`NotifyPayloadMapper.java`、`service/ClientNotifyService.java`、`rest/TaskResultNotifyRest.java` |
| client 构建 / 部署 | `windy-client/.../service/CodeBuildService.java`、`handler/pipeline/build/maven/JavaMavenBuilder.java`、`handler/pipeline/executer/trigger/strategy/{BuildCodeTrigger,DeployTrigger}.java`、`handler/pipeline/deploy/jar/JarDeployContext.java`、`handler/pipeline/deploy/DeployFactory.java` |

### 8.2 前端关键文件（`windy-ui/`）

| 文件 | 说明 |
| --- | --- |
| `src/views/pipeline/workbench.vue` | 三阶段工作台：绑定、运行弹窗、历史、部署横幅 |
| `src/views/pipeline/template.vue` | 模版管理 + 系统流水线区（已调用 `applyTemplate` / `getSystemPipelines`） |
| `src/views/pipeline/comp/template-editor.vue` | 模版编排编辑（禁 BUILD 改造点） |
| `src/views/pipeline/comp/binding-drawer.vue` | 阶段绑定与节点参数抽屉 |
| `src/views/pipeline/artifact.vue` | 制品库（列表 + 详情 + 部署记录） |
| `src/lib/pipeline-schema.js` | `STAGE_OPTIONS`、`stageLabel` 等 |
| `src/lib/artifact.js` | 制品类型 / 状态常量与格式化 |
| `src/http/{PipelineExecution,PipelineTemplate,PipelineBinding,PipelineHistory,PipelineArtifact}.js` | 流水线 / 模版 / 绑定 / 历史 / 制品接口封装 |

### 8.3 接口清单速查（P2 + P3）

| 类型 | 方法与路径 | 说明 |
| --- | --- | --- |
| 新增 | `POST /v1/devops/pipeline/template/{templateId}/apply` | 应用模版：`serviceId` 空=全局共用（删旧建新）、非空=应用专用（删旧建新，只保留最新一条），返回 `{pipelineId, resetAffected}` |
| 新增 | `GET /v1/devops/pipeline/system/pipelines` | 固定返回 staging / prod 两条全局共用流水线 |
| 新增 | `GET /v1/devops/pipeline/system/service-pipelines?stage=&serviceId=` | 列出应用专用流水线（stage 仅 staging/prod） |
| 新增 | `DELETE /v1/devops/pipeline/system/service-pipeline/{serviceId}/{stage}` | 移除应用专用流水线，恢复跟随全局默认 |
| 扩展 | `POST /v1/devops/pipeline/template/{templateId}/copy` | 仅允许 `dev`，每次新建流水线，旧开发流水线保留 |
| 扩展 | `GET /v1/devops/pipeline/{serviceId}/bindings` | 固定 3 条，带 `mode`（service / system / dedicated） |
| 扩展 | `PUT /v1/devops/pipeline/{serviceId}/binding` | staging/prod 忽略提交 pipelineId（专用沿用，否则跟随全局默认） |
| 扩展 | `POST /v1/devops/pipeline/{pipelineId}` | body 扩展 `serviceId` / `artifactId`；全局系统流水线必传 serviceId，阶段流水线必传 artifactId、禁 branch/tag |
| 扩展 | `GET /v1/devops/pipeline/{pipelineId}/histories` | 增 `serviceId`（已实现）、`artifactVersion`（待 P2）过滤；返回加 `serviceId`、`executor` |
| 新增（P3） | `POST /v1/devops/pipeline/{serviceId}/rollback` | `{stage, artifactId|deploymentId}` → `{historyId}` |
| 新增（P3） | `GET /v1/devops/pipeline/{serviceId}/deployment/histories?stage=&page=&size=` | 部署历史分页 |
| 不变 | `GET /v1/devops/pipeline/{serviceId}/artifacts`、`GET /pipeline/artifact/{artifactId}`、`GET /pipeline/{serviceId}/deployments`、`GET /pipeline/{serviceId}/list`、`GET /pipeline/detail/{pipelineId}`、`GET /pipeline/histories/{historyId}/status` | P1 / 既有语义保持 |

### 8.4 验证命令速查

```bash
# 后端编译（在 Windy 仓库根目录；工作区有既有未提交改动，不要 git clean/checkout）
mvn -q -DskipTests package

# 架构守卫 + SQLite 脚本校验（单模块需 -am，否则 ${revision} 解析失败）
mvn -pl windy-arch-test -am test \
  -Dtest=SqliteSchemaScriptTest,ArchitectureGuardTest \
  -Dsurefire.failIfNoSpecifiedTests=false

# 前端（在 windy-ui 仓库根目录）
npm run build
npm run lint
```
