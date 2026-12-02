# 需求 / 缺陷 / 空间 / 个人工作台 后端改造契约

> 前端对接方：`windy-ui`
> 交付范围是三块可独立排期的后端改造 + 一块无需后端配合的纯样式改动（附录 C）：
>
> | 模块 | 现状 | 后端工作量 |
> | --- | --- | --- |
> | 个人工作台统一列表 | 前端 mock（`src/lib/work-item-source.js`，`USE_MOCK = true`） | 新增聚合接口 + 3 个字段 |
> | 空间成员 | 前端 mock（`src/lib/space-member-source.js`，`USE_MOCK = true`） | 新增 3 个接口 + 1 个枚举值 |
> | 需求 / 缺陷标签 | 接口已具备 | 仅需扩列 + 补 `BUG_TAG` 字典种子 |
>
> 字段名、参数名、返回结构都已与前端代码对齐，无需再协商命名。

---

## 一、现状与缺口

需求（`demand`）与缺陷（`bug`）是两张独立表、两套接口，前端「我的工作」需要在一个页面里按 `需求 / 缺陷` 分段展示，并支持父子层级、排序、分组计数。

| 截图能力 | 现状 | 结论 |
| --- | --- | --- |
| 状态胶囊 + 颜色 | `demand.status` / `bug.status` + `business_status.status_color`，已有 `/demand/statuses`、`/bug/statuses` | 复用 |
| 优先级 | 两表 `level`（1/2/3） | 复用 |
| 处理人 / 创建时间 | `acceptor(_name)`、`create_time` | 复用 |
| 迭代 | 只有 `iteration_id`，无名称 | 列表需 join 返回 `iterationName` |
| 分页总数 | `PageSize{total, data}` | 复用 |
| **父子层级** | `demand`、`bug` 均无 `parent_id` | **加字段** |
| **缺陷预计结束** | `bug` 无 `expect_time` | **加字段** |
| **跨表统一列表** | 两张表两个接口，无聚合 | **新增聚合接口** |
| **后端排序 / 分组计数** | 无 | **新增接口能力** |

---

## 二、DDL 变更

### 2.1 MySQL

```sql
ALTER TABLE `demand`
  ADD COLUMN `parent_id` VARCHAR(64) DEFAULT NULL COMMENT '父需求 demand_id，NULL/空表示顶层' AFTER `demand_id`,
  ADD KEY `idx_demand_parent_id` (`parent_id`);

ALTER TABLE `bug`
  ADD COLUMN `parent_id` VARCHAR(64) DEFAULT NULL COMMENT '父缺陷 bug_id，NULL/空表示顶层',
  ADD COLUMN `expect_time` BIGINT DEFAULT NULL COMMENT '预计结束时间（毫秒时间戳），NULL 表示未设置',
  ADD KEY `idx_bug_parent_id` (`parent_id`);

-- 列表默认按「预计结束 / 创建时间 / 优先级」排序，补两个排序索引
ALTER TABLE `demand` ADD KEY `idx_demand_space_expect` (`space_id`, `expect_time`);
ALTER TABLE `bug`    ADD KEY `idx_bug_space_expect`    (`space_id`, `expect_time`);
```

### 2.2 SQLite（`windy-domain/src/main/resources/db/sqlite/windy-sqlite-schema.sql`）

```sql
ALTER TABLE `demand` ADD COLUMN `parent_id` TEXT DEFAULT NULL;
ALTER TABLE `bug`    ADD COLUMN `parent_id` TEXT DEFAULT NULL;
ALTER TABLE `bug`    ADD COLUMN `expect_time` INTEGER DEFAULT NULL;

CREATE INDEX IF NOT EXISTS `idx_demand_parent_id` ON `demand` (`parent_id`);
CREATE INDEX IF NOT EXISTS `idx_bug_parent_id`    ON `bug` (`parent_id`);
```

### 2.3 兼容性

- 三个字段全部可空，加字段不影响既有 `INSERT`（`demand.expect_time` 现存为 `NOT NULL`，未设置时存 `0`，bug 侧建议 `NULL`，两者在契约里统一归一化为 `0`）。
- 老数据 `parent_id` 为 NULL → 全部视为顶层，前端平铺展示，无兼容问题。
- 回滚：三个字段不参与既有接口读写，删除索引与字段即可回滚，无需数据迁移。

---

## 三、接口契约

统一前缀 `/v1/devops`，鉴权沿用现有 Token 机制；`scope` 相关的用户维度**必须由后端按当前登录用户过滤，不接受前端传 userId**。

### 3.1 `GET /v1/devops/work-items`

需求 / 缺陷统一列表。**分页作用在根节点上，子节点随根节点一起返回并由后端排好序**，避免前端跨页拼树。

请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `type` | string | 是 | `story` / `bug` |
| `scope` | string | 否 | `todo`（默认）/ `done` / `created` / `all` / `starred` / `recent` / `draft` |
| `name` | string | 否 | 标题模糊匹配（搜索框，快捷键 `⌘/Ctrl + K`） |
| `status` | int | 否 | 精确匹配 |
| `level` | int | 否 | 优先级 1/2/3 |
| `createTimeStart` / `createTimeEnd` | long | 否 | 创建时间区间（毫秒时间戳，含端点） |
| `expectTimeStart` / `expectTimeEnd` | long | 否 | 预计结束区间（毫秒时间戳）；传了区间时 `expectTime=0` 的条目不参与 |
| `acceptor` | string | 否 | 处理人 userId |
| `spaceId` | string | 否 | 空间筛选 |
| `iterationId` | string | 否 | 保留参数；工作台当前不暴露迭代维度，可不实现 |
| `page` | int | 否 | 默认 1 |
| `size` | int | 否 | 默认 10 |
| `sortBy` | string | 否 | `expectTime`（默认）/ `createTime` / `updateTime` / `level` |
| `sortOrder` | string | 否 | `asc`（默认）/ `desc` |

`WorkItemDto`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | `demand_id` 或 `bug_id` |
| `type` | string | `story` / `bug` |
| `title` | string | `demand_name` / `bug_name` |
| `status` | int | 状态值 |
| `statusName` | string | 取自 `business_status.status_name` |
| `statusColor` | string | 取自 `business_status.status_color`，`#rrggbb` |
| `level` | int | 1/2/3，null 表示未设置 |
| `iterationId` | string | |
| `iterationName` | string | **后端 join 返回**，为空则前端显示 `-` |
| `expectTime` | long | 毫秒时间戳，`0` 表示未设置 |
| `startTime` | long | 可为空 |
| `createTime` | long | |
| `updateTime` | long | 表格「处理时间」列；为空时前端回退展示 `createTime` |
| `proposer` / `proposerName` | string | |
| `acceptor` / `acceptorName` | string | |
| `spaceId` / `spaceName` | string | |
| `tags` | string | `demand.tag` / `bug.tags` 原样返回即可；工作台当前不展示标签，可先返回空串 |
| `parentId` | string | 空字符串表示顶层 |
| `childCount` | int | 子节点数量 |
| `overdue` | bool | `expectTime > 0 && expectTime < now && status 未进入终态` |
| `children` | WorkItemDto[] | 仅根节点携带，已按同一 `sortBy/sortOrder` 排序 |

响应：

```json
{
  "code": "Common.000000",
  "message": "请求成功",
  "data": {
    "total": 13,
    "data": [
      {
        "id": "D-1002",
        "type": "story",
        "title": "父需求：解决研发痛点，打造最懂项目管理的平台",
        "status": 2,
        "statusName": "规划中",
        "statusColor": "#22d3ee",
        "level": 1,
        "iterationId": "",
        "iterationName": "",
        "expectTime": 0,
        "startTime": null,
        "createTime": 1733022000000,
        "proposer": "u-1001",
        "proposerName": "古月澜",
        "acceptor": "u-1001",
        "acceptorName": "古月澜",
        "spaceId": "SP-1",
        "spaceName": "默认空间",
        "tags": "",
        "parentId": "",
        "childCount": 2,
        "overdue": false,
        "children": [
          {
            "id": "D-1003",
            "type": "story",
            "title": "子需求：能力全面，沉淀行业与业务全类场景",
            "parentId": "D-1002",
            "childCount": 0,
            "children": []
          }
        ]
      }
    ]
  }
}
```

### 3.2 `GET /v1/devops/work-items/counts`

`待办 / 已办 / 已创建 / 全部` 四个角标。**不受分页、排序、名称/状态筛选影响**，只受 `type` 与 `spaceId` 影响。

> 口径：角标按**工作项条数（含子节点）**统计，会大于列表 `total`（根节点数）。例如父需求 1 + 子需求 2 时，角标计 3、列表 `total` 计 1。前端不会把两者相减或校验相等。

参数：`type`、`spaceId`（可选）。

```json
{ "data": { "todo": 9, "done": 4, "created": 6, "all": 13 } }
```

### 3.3 `GET /v1/devops/work-items/group-counts`

分组标题上的计数，避免前端只统计当前页。受全部筛选条件影响，**不受分页影响**。

参数：同 3.1 的筛选条件 + `groupBy=space|level`。

> 工作台只按「空间 / 优先级」两个维度铺开，**不引入迭代维度**（迭代仍作为工作项的属性列展示）。

```json
{ "data": [{ "key": "SP-1", "label": "默认空间", "count": 13 }] }
```

`groupBy` 取值规则（`key` 用于匹配，`label` 直接展示）：

| groupBy | key | label |
| --- | --- | --- |
| `space` | `spaceId` | `spaceName`，默认 `"默认空间"` |
| `level` | `"1"` / `"2"` / `"3"` / `"0"` | `"高优先级"` / `"中优先级"` / `"低优先级"` / `"未设置优先级"` |

### 3.4 `PUT /v1/devops/work-items/batch/status`

```json
{ "type": "story", "ids": ["D-1003", "D-1004"], "status": 3 }
```

返回 `data: true`。需校验：状态值存在于 `business_status` 且 `type` 匹配；操作者具备该空间写权限；命中的条数回填 `data` 更佳（前端只提示条数，可先返回 `true`）。

### 3.5 `POST /v1/devops/work-items/batch/delete`

```json
{ "type": "bug", "ids": ["B-2002"] }
```

返回 `data: true`。删除父节点时需一并删除子节点（或拒绝并提示，二选一，需与前端约定文案）。

### 3.6 复用的既有接口

- `GET /v1/devops/demand/statuses`、`GET /v1/devops/bug/statuses` → 状态字典 `{ statusName, value, sort, statusColor }`，前端直接用于下拉与胶囊颜色。

---

## 四、语义约定（前后端必须一致）

1. **scope**
   - `todo`：我负责（`acceptor = 当前用户`）且状态未进入终态；
   - `done`：我负责且状态已进入终态（当前终态为 `已发布` / `已拒绝`，见待确认项）；
   - `created`：我创建（`proposer = 当前用户`）；
   - `all`：空间内全部；
   - `starred`：我关注的工作项（需新增关注关系，见待确认项）；
   - `recent`：我最近访问过的工作项，按访问时间倒序（需新增访问记录）；
   - `draft`：我未提交的草稿（需新增草稿态或草稿表）。
   - 前四个由现有字段即可支持；后三个需要新表/新字段，前端已把入口放在「更多」下拉里，后端未就绪时返回空列表即可。
2. **排序**：`expectTime`/`createTime`/`updateTime`/`level` 为 `0` 或 `NULL` 时**无论升降序都排在最后**（前端 mock 已按此实现，保证切换顺序时空值不闪烁）。
3. **分页**：只切根节点；`total` 是根节点总数；子节点不参与分页。角标（`counts`）口径不同，按工作项条数（含子）统计。
4. **父节点被筛掉**：若父节点不满足筛选条件但子节点满足，则子节点上浮为顶层返回（`parentId` 置空）。
5. **分组**：后端只返回计数，分组标题由前端按当前页根节点的 `groupBy` 值聚合，顺序与 `group-counts` 的 `count` 无关。

---

## 五、前端适配层位置

| 层 | 文件 | 说明 |
| --- | --- | --- |
| 工作台页面 | `src/views/demand/work-items.vue` | 只依赖 `work-item-source` 的 6 个方法 |
| 工作台门面 | `src/lib/work-item-source.js` | `USE_MOCK = true` 切本地 mock，改 `false` 即切真实接口 |
| 工作台接口 | `src/http/WorkItemApi.js` | 已按本文档写好 URL 与参数 |
| 工作台 mock | `src/mock/work-item-source.js` | 按同一契约实现筛选/排序/分页/计数，可作后端自测的对照实现 |
| 空间成员门面 | `src/lib/space-member-source.js` | 同上，`USE_MOCK` 一行切换 |
| 空间成员接口 | `src/http/Space.js` | `getMembers` / `addMember` / `deleteMember` |
| 空间成员 mock | `src/mock/space-member-source.js` | localStorage 持久化，语义与接口一致 |
| 标签工具 | `src/lib/tag.js` | 解析/拼接/字典映射；写接口直接复用 `DemandApi` / `BugApi`，无独立封装 |

两个门面的 `USE_MOCK` 改为 `false` 并各回归一遍即可上线，页面无需改动。

---

## 六、待确认项

1. **终态定义**：`已发布` / `已拒绝` 是否等价于「已办」？是否需要单独的「已完成」状态值？
2. **优先级文案**：`level=1/2/3` 的展示文案（高/中/低 vs P0/P1/P2 vs High/Middle）。
3. **父子层级维护**：创建/编辑接口是否需要接收 `parentId`（前端本期未做入口，建议后端先支持字段透传）。
4. **行级权限**：批量改状态 / 删除目前只有菜单级 `v-auth`，是否需要按空间角色收紧？
5. **详情页去向**：点行跳现有 `detail.vue` / `bug-detail.vue`，还是新建统一工作项详情页。
6. **缺陷「预计结束」**：确认接受新增 `bug.expect_time`；若不接受，缺陷该列需恒显示 `-`（前端已兼容 `0` 值）。
7. **关注 / 最近访问 / 草稿**：是否需要？如需要，关注关系建议新建 `work_item_star(user_id, item_type, item_id)`，最近访问建议新建 `work_item_visit(user_id, item_type, item_id, visit_time)`，草稿可复用 `status=0` 或单独草稿表。

---

## 七、验收清单

- [ ] 三个字段 DDL 上线，老数据 `parent_id` 为空时列表平铺正常
- [ ] `GET /work-items` 支持 `type/scope/name/status/level/createTimeStart/createTimeEnd/expectTimeStart/expectTimeEnd/acceptor/spaceId/page/size/sortBy/sortOrder`
- [ ] 分页只切根节点，`total` 与「共 N 个」一致，翻页不出现重复/丢失父子
- [ ] 空值排序恒末尾，升降序切换稳定
- [ ] `counts` 四个角标按工作项条数（含子）统计，与列表 `total`（根节点数）口径不同但都自洽
- [ ] `group-counts` 与分组标题展示的计数一致（跨页计数准确）
- [ ] 状态颜色来自 `status_color`，前端未写死任何颜色
- [ ] 批量改状态 / 删除后列表、角标、分组计数同时刷新
- [ ] `USE_MOCK=false` 后页面无 mock 残留，接口 401/403 有统一提示

---

## 附录：空间成员接口（随本页一起提给后端）

### A.1 现状

成员关系已经有通用表 `resource_member(resource_id, relation_id, member_type)`，`MemberRepositoryImpl` 已实现增删查；
但 `com.zj.domain.entity.enums.MemberType` 只有 `SERVICE_MEMBER("service")`、`ITERATION_MEMBER("iteration")`、`FEATURE_MEMBER("feature")`，**没有空间维度**。

### A.2 需要后端补的东西

1. `MemberType` 增加枚举值：

   ```java
   SPACE_MEMBER("space"),
   ```

2. `SpaceRest` 增加三个接口（与迭代成员一一对应，`IterationRest` 第 66–80 行为参考实现）：

   | 方法 | 路径 | 入参 | 返回 |
   | --- | --- | --- | --- |
   | `GET` | `/v1/devops/spaces/{spaceId}/members` | — | `List<UserBO>`（`userId` / `userName` / `nickName`） |
   | `POST` | `/v1/devops/spaces/{spaceId}/members` | `SpaceMemberDto{spaceId,userId}` | `Boolean` |
   | `DELETE` | `/v1/devops/spaces/{spaceId}/members/{userId}` | — | `Boolean` |

3. `SpaceService` 对应三个方法，内部走 `memberRepository.addResourceMember / deleteResourceMember / getResourceUserMembers`，
   `memberType` 统一用 `MemberType.SPACE_MEMBER.getType()`。

4. 建议（非阻塞）：`SpaceService.createSpace` 把创建人写成空间成员的第一条记录，否则新建空间成员列表为空，
   后续「按空间成员过滤工作项」会查不到数据。

5. 建议（非阻塞）：`SpaceService.deleteSpace` 里补 `memberRepository.deleteResourceMemberByType(spaceId, MemberType.SPACE_MEMBER)`，
   避免删除空间后残留成员关系（参考 `IterationService.deleteIteration`）。

### A.3 前端适配层

| 文件 | 作用 |
| --- | --- |
| `src/http/Space.js` | `getMembers` / `addMember` / `deleteMember`，已按上表写好 |
| `src/lib/space-member-source.js` | 门面，`USE_MOCK` 一行切换 |
| `src/mock/space-member-source.js` | 原型期数据源，localStorage 持久化，语义与接口一致 |

接口就绪后把 `src/lib/space-member-source.js` 的 `USE_MOCK` 改为 `false` 即可，`space.vue` 无需改动。

### A.4 验收清单

- [ ] 同一用户重复添加到同一空间不产生重复记录（幂等）
- [ ] 移除不存在的成员返回 `true`，不抛异常
- [ ] `GET` 返回的 `userId` 能直接对上 `/v1/devops/user?name=` 的 `userId`
- [ ] 非空间成员访问空间下的需求/缺陷是否受限，按第六章第 4 条的行级权限结论统一处理

---

## 附录 B：需求 / 缺陷标签

### B.1 现状

| 表 | 字段 | MySQL 类型 | SQLite 类型 | 说明 |
| --- | --- | --- | --- | --- |
| `demand` | `tag` | `varchar(40)` | `TEXT` | 需求标签，英文逗号拼接 |
| `bug` | `tags` | `varchar(100)` | `TEXT` | 缺陷标签，英文逗号拼接 |

- `GET /v1/devops/demand/tags`、`GET /v1/devops/bug/tags` **已实现**，分别返回 `business_status` 中 `DEMAND_TAG` / `BUG_TAG` 的字典项（`value` / `statusName` / `statusColor`）。
- `DEMAND_TAG` 已有 3 条种子（个人定制 / 业务需求 / 延期需求），`BUG_TAG` **没有任何种子数据**。
- 自定义标签由前端 `el-select` 的 `allow-create` 产生，和默认标签一样按名称存进上面的字段，不写字典。
- 历史数据里 `demand.tag` 可能存的是字典 `value`（如 `1`），前端展示时按字典映射回名称，不需要后端订正数据。
- 存储格式约定：英文逗号拼接、去空、去重、单标签最长 12 字符、不含逗号；空字符串表示无标签。后端原样读写即可，不需要解析成数组。

### B.2 需要后端补的两件事

**① 扩列（必须）**

前端单标签最长 12 字符、标签数量不设上限。现有 `demand.tag varchar(40)` 存 4 个标签就会超长（4×12+3=51），MySQL 严格模式会直接报 `Data too long`，导致编辑需求 / 看板加标签失败：

```sql
ALTER TABLE `demand` MODIFY COLUMN `tag`  VARCHAR(255) DEFAULT NULL COMMENT '需求标签，英文逗号拼接';
ALTER TABLE `bug`    MODIFY COLUMN `tags` VARCHAR(255) DEFAULT NULL COMMENT '缺陷标签，英文逗号拼接';
```

SQLite 侧两列本来就是 `TEXT`，无需变更。若后端要限制单条工作项的标签数量（例如最多 10 个），请在保存时返回明确错误码，前端再补拦截。

**② 补 `BUG_TAG` 字典种子（建议）**

前端在字典为空时用内置的 4 个标签兜底（线上问题 / 性能问题 / 兼容性 / 安全），但兜底项没有颜色，也不随字典统一维护。建议在 `windy.sql` / `windy-sqlite-data.sql` 的 `business_status` 追加（现有数据到 id=19，色值可自行调整）：

```sql
INSERT INTO `business_status` (`id`, `status_name`, `type`, `status_value`, `sort`, `status_color`, `operate_type`) VALUES
(20, '线上问题', 'BUG_TAG', 1, 1, '#F56C6C', 1),
(21, '性能问题', 'BUG_TAG', 2, 2, '#E6A23C', 1),
(22, '兼容性',  'BUG_TAG', 3, 3, '#409EFF', 1),
(23, '安全',     'BUG_TAG', 4, 4, '#67C23A', 1);
```

补完后前端自动切到字典，无需改代码。

### B.3 前端已用的写接口（需保持「部分更新」语义）

| 场景 | 接口 | 请求体 |
| --- | --- | --- |
| 创建需求 | `POST /v1/devops/demands` | 完整表单 + `tag` |
| 需求详情编辑 | `PUT /v1/devops/demand` | 完整表单 + `tag` |
| 看板给需求加标签 | `PUT /v1/devops/demand` | `{ demandId, tag }` |
| 修改需求状态 | `PUT /v1/devops/demand` | `{ demandId, status }` |
| 创建 / 编辑缺陷 | `POST /v1/devops/bugs`、`PUT /v1/devops/bug` | 完整表单 + `tags` |
| 看板给缺陷加标签 | `PUT /v1/devops/bug` | `{ bugId, tags }` |

约束（后端改动前请确认，破坏任意一条前端功能会直接失效）：

1. **部分更新**：`BugRepositoryImpl.updateBug` / `DemandRepositoryImpl.updateDemand` 用 `update(entity, wrapper)`，MyBatis-Plus 只更新非空字段，因此「主键 + 标签」的请求不会清空其他列。不要改成整对象覆盖，也不要调整 DTO 校验分组导致该调用被误伤。
2. **返回值**：两个 `PUT` 必须返回 `data: true`，前端用 `res.data` 判断成功并弹提示；返回 `false` 前端会提示失败。
3. **`BugRest.updateBug` 的校验组**：目前是 `@Validated`（默认组），`bugId` 上的 `@NotBlank(groups = Update.class)` 不会被触发，`bugId` 为空时会走到 `getBug(null)`。建议改成 `@Validated({Default.class, Update.class})` 或给 `bugId` 补默认组校验，属于健壮性修正，不影响前端。
4. **长度**：`DemandDto.tag` / `BugDto.tags` 目前没有长度校验，依赖数据库列宽；扩列后建议加 `@Length(max = 255)`，超长时返回业务错误而不是 500。

### B.4 可选增强（本期不做）

- 若需要「按标签筛选 / 标签统计」，建议单独建 `demand_tag` / `bug_tag` 关系表（对标 `feature_tag`），当前逗号串只适合展示。
- 若希望自定义标签也能进字典，可增加 `POST /v1/devops/demand/tags` 写入 `business_status`；前端目前是直接存业务字段，不依赖该接口。

### B.5 验收清单

- [ ] `demand.tag` / `bug.tags` 扩到 255 后，连续加 10 个 12 字标签不报错，刷新后完整回显
- [ ] 看板加标签不会改动状态、处理人、预计结束等其他字段
- [ ] `PUT /demand`、`PUT /bug` 成功时 `data` 为 `true`
- [ ] `BUG_TAG` 字典补齐后，`GET /bug/tags` 返回 4 条，前端下拉与彩色标签一致
- [ ] 历史数字字典值（如 `demand.tag='1'`）仍能按字典映射展示为名称

---

## 附录 C：本轮前端改动中无需后端配合的部分

以下改动全部是样式 / 布局 / 交互，接口零变更，列出来是为了避免误排期：

| 改动 | 实现位置 | 后端影响 |
| --- | --- | --- |
| 迭代详情顶部留白收紧 | `iteration.vue` 局部样式 | 无 |
| 迭代标题行展示「开发周期」 | 复用 `iteration.startTime` / `endTime`，前端 `dayFormat` 格式化 | 无（前提：迭代列表 / 详情接口保持返回这两个字段） |
| 全站表格统一高度（固定 10 行） | `src/lib/table.js` + `Vue.prototype.$tableHeight` | 无 |
| 表格分隔线由白色改为暗色令牌 | `src/styles/element.less` | 无 |
| 迭代信息左侧色块去除 | `element.less` 描述列表 label 条件铺底 | 无 |
