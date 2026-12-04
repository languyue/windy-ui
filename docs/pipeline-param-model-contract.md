# 流水线参数 / 断言模型重构 需求文档

> 前端对接方：`windy-ui`
> 关联文档：`docs/pipeline-template-contract.md`（模版与三阶段发布）。本文档细化其中 §5.5 的 `nodeParams` 元素结构与运行时合并规则。
>
> 背景：前端要重写流水线编排 UI（不复用现有 `comp/*-action.vue` 七个组件），借这个机会把「参数 / 断言」的模型一次性理顺。本文档描述目标模型，不迁就现有代码实现。
>
> 涉及方：**后端必须改**（存储结构 + 合并逻辑 + 校验），前端随之改（新页面按 schema 驱动渲染）。旧页面按 §八 的兼容策略处理。

---

## 一、为什么要改

现有实现里，「参数」和「断言」被塞在三个不同位置、两种不同结构里：

| 位置 | 字段 | 结构 |
| --- | --- | --- |
| Action 定义（`pipeline_action`） | `paramList` | 数组 `[{name, description, value, type}]` |
| Action 定义（`pipeline_action`） | `compareResults` | 数组 `[{compareKey, description, operator, valueType, value, showCompare}]` |
| Stage 节点实例（`config_detail`） | `paramList` | **对象** `{name: value}` |
| Stage 节点实例（`config_detail`） | `compareInfo` | 数组，同 `compareResults` |

同一个名字 `paramList`，一个是数组一个是对象；同一份语义 `compareResults` / `compareInfo` 两个名字。这直接导致：

- 前端只能为每种 Action 写一个专用组件（现有 7 个 `comp/*-action.vue`），无法用一套 schema 驱动渲染
- 值用 `""` / `0` / `false` 无法与「未设置」区分，出现 §二 的 P1/P5
- 服务级、运行级覆盖没有承载位置，只能靠复制时改值

---

## 二、现存缺陷（建议同期修）

| 编号 | 缺陷 | 代码位置 | 实际后果 | 等级 |
| --- | --- | --- | --- | --- |
| P1 | 回填用 `if (presetValue)` / `if (data)` truthy 判断 | `feature-action.vue:105`、`deploy-action.vue:83`、`build-action.vue:93`、`approval-action.vue:71`、`pipeline-config.vue:470` | `percent=0`、`status=0`、`waitTime=0`、`""`、`false` 被当成「未设置」，回显为空并覆盖成默认值 | 高 |
| P2 | HTTP「循环查询条件」`loopQuery` 无保存链路 | `http-action.vue:246` 定义，`notifyParam()`（L282-287）未 emit；`action.vue:379` 只接收 `paramList/compareList` | 轮询条件配了不生效，后端只查一次状态，长任务全部超时 | 高 |
| P3 | `paramList` 同名两套结构 | Action 定义数组 vs `pipeline-config.vue:513-521` 摊平成对象 | 组件不可复用；新增 Action 类型必须再写一个组件 | 高 |
| P4 | 参数必须同时有 `name` 和 `description` 才保存 | `action.vue:499` `if (e.description && e.name)` | 只填参数名不填描述 → 参数被静默丢弃，且无任何提示 | 中 |
| P5 | 断言必须 `value` 非空才保存 | `action.vue:505` `if (e.value && e.compareKey)` | `status = 0` 这类以 0 为期望值的断言无法配置 | 高 |
| P6 | `operator` 枚举不一致 | `build/deploy/approval` 用 `equal`，`feature` 用 `>=`，`http` 用 `equal`，label 里还有 `equals` | 后端比较器只能穷举字符串，新增 operator 要改后端 | 中 |
| P7 | `actionUrl` / `queryUrl` / `bodyType` 无显式契约 | `http-action.vue:5,14,73` 直接 `v-model` 绑到 prop 引用对象上 | 靠「改引用顺带保存」，换组件或深拷贝即失效 | 中 |
| P8 | 参数值类型不统一 | `waitTime: 10`（number）、`percent: '90'`（string）、`maxWait: 604800`（number） | 后端取值要逐类型 try-catch 转换 | 中 |

---

## 三、目标模型

### 3.1 分层

```
┌ Action 定义（可复用，全局） ──────────────────────┐
│ definition.inputs[]     入参 schema（含默认值）    │
│ definition.assertions[] 断言 schema（含默认值）    │
│ definition.request      HTTP 专属：url/bodyType/轮询│
└──────────────────┬───────────────────────────────┘
                   │ 被编排引用
┌ Stage 节点实例（某条流水线的某个阶段） ───────────┐
│ bindings.inputs      { key: value }  只存覆盖值    │
│ bindings.assertions  { key: value }  只存覆盖值    │
└──────────────────┬───────────────────────────────┘
                   │ 运行时再合并
┌ 服务级覆盖 ──────┴───────────────────────────────┐
│ pipeline_service_binding.node_params[]（按 stageId │
│ + nodeId + scope + key 定位）                      │
└──────────────────┬───────────────────────────────┘
                   │
              运行级参数（发布 tagName/version 等）
```

**合并顺序（低 → 高）**：`Action 默认值 → Stage bindings → 服务级覆盖 → 运行级参数`。

**显式空值规则**：`bindings` 中 **key 不存在 = 未设置，走下层默认值**；`key 存在且值为 `null` = 用户显式清空，最终值为 `null`**，不再回退到默认值。前端用 `null` 而不是 `""` 表达「清空」，从而彻底解决 P1。

### 3.2 `InputDef`（入参定义）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `key` | string | 是 | 唯一键（替代原 `name`），同一 Action 内唯一，建议 `^[a-zA-Z][a-zA-Z0-9_]{0,31}$` |
| `label` | string | 是 | 界面显示名（原 `description`） |
| `valueType` | string | 是 | `string` / `integer` / `boolean` / `enum` / `task` / `env` |
| `required` | bool | 是 | 是否必填。必填且四层都无值时，运行前校验失败并给出明确错误 |
| `defaultValue` | any | 否 | 显式默认值，可为 `0` / `false` / `""` / `null` |
| `editableAt` | string[] | 是 | 允许在哪些层覆盖：`stage` / `service` / `runtime`。空数组表示只读常量 |
| `optionsSource` | string | 否 | `valueType=enum/task/env` 时必填：`task`（服务下用例任务）、`env`（环境列表）、`custom`（用 `options`） |
| `options` | object[] | 否 | `optionsSource=custom` 时的静态选项 `[{label, value}]` |
| `validation` | object | 否 | `{min, max, pattern, maxLength}`，`integer` 时生效 |
| `placeholder` | string | 否 | |
| `description` | string | 否 | 详细说明，鼠标悬停展示 |

### 3.3 `AssertionDef`（断言定义）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `key` | string | 是 | 断言键，如 `percent` / `status` |
| `label` | string | 是 | 显示名，如「执行成功率」 |
| `operator` | string | 是 | **枚举统一**：`eq` / `ne` / `gt` / `gte` / `lt` / `lte`（原 `equal`/`=`/`>=` 全部映射到这套） |
| `valueType` | string | 是 | `integer` / `string` / `boolean` |
| `defaultValue` | any | 是 | 期望值，允许 `0` |
| `required` | bool | 是 | 该断言是否必须校验 |
| `showCompare` | bool | 是 | 是否允许用户修改期望值（原字段语义保留：`false` 表示固定校验，UI 灰显） |
| `editableAt` | string[] | 是 | `stage` / `service` |
| `validation` | object | 否 | 如 `{min: 0, max: 100}` |
| `description` | string | 否 | |

### 3.4 `definition.request`（HTTP 专属）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `method` | string | `GET` / `POST` / `PUT` / `DELETE`，**新增**（现在前端只有 URL 没有 method，靠约定） |
| `url` | string | 原 `actionUrl` |
| `bodyType` | string | `json` / `form-data` / `x-www-form-urlencoded` |
| `queryUrl` | string | 状态查询地址，为空表示不轮询 |
| `poll` | object | **新增，替代丢失的 `loopQuery`**：`{key, valueType, operator, expected, intervalMs, timeoutMs}` |
| `headers` | object[] | 预留：`[{key, value, secret}]`，本期前端不实现，后端保留字段 |

### 3.5 绑定值结构

`pipeline_stage_node.bindings`：

```json
{
  "inputs": { "envId": "E-1", "pomPath": "pom.xml" },
  "assertions": { "percent": 95 }
}
```

- 只放**用户显式设置过**的键，未设置的不出现
- 值类型与 `valueType` 一致（`integer` 就是 number，不再存字符串 `"95"`）
- 显式清空存 `null`

### 3.6 变量上下文

`valueType=string` 的 input 与 url 允许 `${...}` 占位符，**运行开始时一次性替换并写入本次执行快照**（保证可追溯，重跑结果不变）。

| 变量 | 含义 |
| --- | --- |
| `${ctx.serviceId}` / `${ctx.serviceName}` | 当前服务 |
| `${ctx.pipelineName}` | 当前流水线名 |
| `${ctx.branch}` | 本次执行分支 |
| `${ctx.commitId}` / `${ctx.commitIdShort}` | 本次提交 |
| `${ctx.triggerUser}` | 触发人 |
| `${ctx.triggerTime}` | 触发时间（毫秒） |
| `${run.tagName}` / `${run.version}` | 发布参数（仅发布流水线） |

约束：`integer` / `boolean` / `enum` / `task` / `env` 类型**不允许**变量，后端校验时拒绝。变量未替换成功（未知变量）→ 运行前失败，不允许带着 `${...}` 原样执行。

---

## 四、DDL

### 4.1 Action 定义

```sql
-- 方案 A（推荐）：新增 JSON 列，旧列保留只读
ALTER TABLE `pipeline_action`
  ADD COLUMN `definition` LONGTEXT DEFAULT NULL COMMENT '执行定义 JSON：{request, inputs[], assertions[]}',
  ADD COLUMN `definition_version` INT NOT NULL DEFAULT 1 COMMENT '1=旧结构(actionUrl/paramList/compareResults)，2=definition';

-- 方案 B（不推荐）：拆表 pipeline_action_input / pipeline_action_assertion
-- 优点是可查询、可建索引；缺点是本期前端全部是整体读写，拆表只会增加 N+1
```

采用方案 A。旧列 `action_url` / `query_url` / `param_list` / `compare_results` / `body_type` 在迁移期保留，`definition_version=2` 后以 `definition` 为准。

### 4.2 Stage 节点实例

```sql
-- 现承载 config_detail 的表（pipeline_stage_node）
ALTER TABLE `pipeline_stage_node`
  ADD COLUMN `bindings` LONGTEXT DEFAULT NULL COMMENT '绑定值 JSON：{inputs:{}, assertions:{}}';
```

`config_detail` 保留用于回滚与旧接口适配。

### 4.3 服务级覆盖

沿用 `pipeline_service_binding.node_params`（见 `pipeline-template-contract.md` §5.5），**元素结构细化为**：

```json
{
  "pipelineId": "P-1",
  "stageId": "ST-101",
  "nodeId": "EN-31",
  "scope": "assertions",
  "key": "percent",
  "value": 95
}
```

与旧结构的差异：新增 `nodeId`（同一阶段可能有多个 TEST 节点）、`scope`（区分 `inputs` / `assertions`）、去掉冗余的 `actionId/operator/valueType/description`（这些由 `definition` 提供，不在覆盖表里重复存储）。

### 4.4 迁移

| 源 | 目标 |
| --- | --- |
| `pipeline_action.action_url` / `query_url` / `body_type` | `definition.request.url` / `.queryUrl` / `.bodyType` |
| `pipeline_action.param_list`（数组） | `definition.inputs[]`：`name→key`、`description→label`、`value→defaultValue`、`type→valueType`（`select→enum`） |
| `pipeline_action.compare_results` | `definition.assertions[]`：`compareKey→key`、`operator` 映射为 §3.3 枚举、`value→defaultValue` |
| `pipeline_stage_node.config_detail.paramList`（对象） | `bindings.inputs` |
| `pipeline_stage_node.config_detail.compareInfo`（数组） | `bindings.assertions`（取 `{compareKey→key, value}`） |

要求：

1. 迁移脚本**幂等**，可重复执行；按 `definition_version=1` 判定待迁移
2. 迁移前 `definition` 为 null 的记录必须全部转换成功，不能丢数据（尤其 `compareInfo` 中 `value=0` 的条目）
3. 迁移后设置 `definition_version=2`，`config_detail` / 旧列保持原值不动，便于回滚

---

## 五、接口

### 5.1 Action 详情（v2）

`GET /v1/devops/pipeline/action/{actionId}`

```json
{
  "actionId": "ACT-7",
  "actionName": "用例回归",
  "executeType": "TEST",
  "definitionVersion": 2,
  "definition": {
    "request": null,
    "inputs": [
      {
        "key": "taskId",
        "label": "选择任务",
        "valueType": "task",
        "required": true,
        "defaultValue": null,
        "editableAt": ["stage"],
        "optionsSource": "task"
      }
    ],
    "assertions": [
      {
        "key": "percent",
        "label": "执行成功率",
        "operator": "gte",
        "valueType": "integer",
        "defaultValue": 90,
        "required": true,
        "showCompare": true,
        "editableAt": ["stage", "service"],
        "validation": { "min": 0, "max": 100 }
      }
    ]
  }
}
```

### 5.2 Action 新建 / 更新

`POST /v1/devops/pipeline/actions`、`PUT /v1/devops/pipeline/action`

请求体为上述 `actionId/actionName/executeType/definition`。后端校验：

- `inputs[].key` 在同一 Action 内唯一
- `enum/task/env` 必须给 `optionsSource` 或 `options`
- `operator` 必须在枚举内
- `defaultValue` 类型与 `valueType` 匹配（`integer` 不接受字符串 `"90"`，但接受 `90`）

> 列表接口 `GET /pipeline/actions?page&size&name` 不变，**不返回** `definition`（体积考虑），只有详情返回。

### 5.3 Stage 保存（bindings）

流水线/模版保存时，`stageList[].nodes[]` 增加 `bindings` 字段：

```json
{
  "nodeId": "EN-31",
  "nodeName": "用例回归",
  "configDetail": { "actionId": "ACT-7" },
  "bindings": { "inputs": { "taskId": "T-9" }, "assertions": { "percent": 95 } }
}
```

- 旧前端仍传 `configDetail.paramList/compareInfo`，后端在 `definition_version=1` 时按旧逻辑处理
- `definition_version=2` 时，只用 `bindings`，`configDetail` 只取 `actionId`
- 保存时校验：`bindings` 里的 key 必须存在于对应 Action 的 `definition` 中，否则返回业务错误（不静默丢弃，对应 P4）

### 5.4 运行前解析（可选但推荐）

`POST /v1/devops/pipeline/{pipelineId}/resolve`

请求：`{ serviceId, branch, paramList }`
返回：`{ ok: true, stages: [{ stageId, stageName, nodes: [{ nodeId, actionId, executeType, inputs, assertions }] }], errors: [] }`

用途：工作台点「运行」前做一次参数完整性 + 变量替换预览，把「必填缺失 / 变量未定义 / 枚举值失效」提前暴露，而不是等流水线跑到一半失败。

- `errors[]` 元素：`{ nodeId, nodeName, scope, key, code, message }`
- 试运行不产生 `history` 记录

### 5.5 合并逻辑（后端实现要求）

启动流水线时：

1. 读 Action `definition` 取默认值
2. 叠加 `bindings`（key 不存在跳过，值为 `null` 则最终为 `null`）
3. 叠加 `pipeline_service_binding.node_params` 中匹配 `pipelineId + stageId + nodeId + scope + key` 的项
4. 叠加运行级 `paramList`
5. 变量替换
6. 结果快照写入本次执行记录，**不回写** `pipeline_stage_node`

第 3 步的匹配优先级：`nodeId` 精确匹配优先于 `stageId` 级匹配（后者表示「该阶段所有同 key 节点」）。

---

## 六、错误码

| code | 场景 | 前端展示 |
| --- | --- | --- |
| `PIPELINE.PARAM.REQUIRED_MISSING` | 必填参数四层均无值 | 「节点【X】缺少必填参数【Y】」并定位到节点 |
| `PIPELINE.PARAM.TYPE_MISMATCH` | 值与 `valueType` 不匹配 | 「参数【Y】应为整数」 |
| `PIPELINE.PARAM.ENUM_INVALID` | 枚举值不在候选中 | 「参数【Y】的取值已失效，请重新选择」 |
| `PIPELINE.PARAM.VAR_UNRESOLVED` | 变量未定义或替换失败 | 「参数【Y】中的变量 ${Z} 无法解析」 |
| `PIPELINE.ASSERTION.KEY_UNKNOWN` | 保存时 bindings 含未知 key | 「节点【X】的断言【Y】已不存在，请刷新」 |
| `PIPELINE.DEFINITION.INVALID` | Action 定义校验失败 | 直接展示 message |

错误响应沿用现有 `code/message/data` 结构，`data` 可带 `errors[]`。

---

## 七、对前端的影响

| 项 | 现状 | 新页面 |
| --- | --- | --- |
| 参数渲染 | 7 个 `comp/*-action.vue`，每种 Action 一个组件 | **1 个** `ParamSchemaForm.vue`，按 `definition.inputs` 渲染；`valueType` 决定控件 |
| 断言渲染 | 每个组件内各自定义 `compareList` | **1 个** `AssertionTable.vue`，按 `definition.assertions` 渲染 |
| 空值 | `""` / `0` 混淆 | 统一 `null`，schema 字段区分 `required` 与 `defaultValue` |
| HTTP | `http-action.vue` 一个组件里塞了 url/bodyType/queryUrl/轮询/参数/断言 | 拆成 `request`（定义）+ `inputs`（参数）+ `assertions`（断言）三块，轮询进 `definition.request.poll` |
| 状态传递 | `notifyParam` emit 数组、父组件覆盖 | 新页面直接 v-model 到 `definition` / `bindings`，无中间态 |

**新页面不复用任何现有 `comp/*-action.vue`**，旧页面（`pipeline.vue` / `pipeline-config.vue` / `action.vue`）在兼容期内保持原样。

---

## 八、兼容与迁移策略

| 阶段 | 后端 | 前端 |
| --- | --- | --- |
| 阶段 1 | 加列 + 迁移脚本 + 详情接口返回 `definition`（`definitionVersion:2`），**同时**保留旧字段返回 | 旧页面完全不受影响（继续读旧字段）；新页面读 `definition` |
| 阶段 2 | 写接口支持双结构：收到 `definition` 存新列，收到 `paramList/compareResults` 按旧逻辑转换后存新列 | 新页面只写 `definition`；旧页面只写旧结构 |
| 阶段 3 | 旧页面下线后，删除旧列与 `definition_version=1` 分支 | 删除 `comp/*-action.vue` |

要求：**阶段 1 与阶段 2 期间，同一份数据两种读法必须等价**（迁移后的旧接口返回结果与迁移前一致），否则旧页面会静默失效。

---

## 九、验收清单

### 定义侧

- [ ] 新建 TEST Action，`percent` 默认值 `0`，保存后详情返回 `defaultValue: 0`（不是 null）
- [ ] 新建 HTTP Action，配置 method/url/bodyType/轮询（key、operator、期望值、间隔、超时），保存后全部回显
- [ ] Action 定义中 `inputs[].key` 重复时返回业务错误
- [ ] `operator` 传 `equal` 返回业务错误（或自动映射），传 `gte` 正常保存
- [ ] `integer` 类型传字符串 `"95"` 返回 `TYPE_MISMATCH`

### 绑定侧

- [ ] stage 中 `percent` 设为 `0`，保存后回显为 `0`，运行按 `0` 判定（P1 修复）
- [ ] stage 中把 `envId` 显式清空，保存为 `null`，运行前报 `REQUIRED_MISSING`（而非静默用默认值）
- [ ] `bindings` 里出现 definition 中不存在的 key，保存返回 `ASSERTION.KEY_UNKNOWN`
- [ ] 只填参数名不填描述的入参可以正常保存（P4 修复）

### 覆盖与运行

- [ ] Action 默认 90 → 服务级 95 → 运行实际按 95
- [ ] 服务级把 95 删掉，运行回退到 Action 默认 90
- [ ] `bindings.assertions.percent = 0` 时，服务级配置不覆盖，最终为 0
- [ ] `${ctx.branch}` 在 url 中正确替换；未知变量 `${foo}` 运行前失败
- [ ] 运行快照里保存的是替换后的值，改服务配置后重新运行才生效

### 迁移

- [ ] 迁移脚本重复执行两次，数据无变化
- [ ] 迁移后，旧接口返回的 `paramList` / `compareResults` 与迁移前逐字段一致
- [ ] 含 `value=0` 的 `compareInfo` 迁移后仍然是 `0`，未被过滤

---

## 附录：字段映射（v1 → v2）

| v1 | v2 | 备注 |
| --- | --- | --- |
| `paramList[].name` | `inputs[].key` | |
| `paramList[].description` | `inputs[].label` | |
| `paramList[].value` | `inputs[].defaultValue` | |
| `paramList[].type`（`select`） | `inputs[].valueType`（`enum`）+ `optionsSource` | |
| `paramList[].position`（HTTP） | `definition.request` 不变，参数位置**取消**（统一进 body，按 `bodyType` 序列化） | 这是有意的简化：`position` 在旧实现里也只有 UI、后端未使用 |
| `compareResults[].compareKey` | `assertions[].key` | |
| `compareResults[].description` | `assertions[].label` | |
| `compareResults[].operator` | `assertions[].operator`（枚举化） | `equal`→`eq`、`=`→`eq`、`>=`→`gte`、`>`→`gt`、`<=`→`lte`、`<`→`lt` |
| `compareResults[].value` | `assertions[].defaultValue` | |
| `compareResults[].showCompare` | `assertions[].showCompare` | |
| `compareResults[].valueType` | `assertions[].valueType` | |
| `configDetail.paramList`（对象） | `bindings.inputs` | |
| `configDetail.compareInfo` | `bindings.assertions` | |
| `loopQuery` | `definition.request.poll` | 旧数据无此字段，迁移留空 |
| `actionUrl` / `queryUrl` / `bodyType` | `definition.request.url` / `.queryUrl` / `.bodyType` | |
