/*
 * 工作项数据源的本地实现（原型期使用）。
 * 语义严格对齐 docs/workitem-backend-contract.md：
 *   - 分页只作用在「根节点」上，子节点随根节点一起返回；
 *   - 排序、状态计数、分组计数都在"服务端"完成，前端不做二次排序；
 *   - 状态字典（含颜色）由后端下发，前端不写死颜色。
 * 后端接口就绪后，只需把 src/lib/work-item-source.js 的 USE_MOCK 改为 false，页面代码无需改动。
 */
const DAY = 24 * 60 * 60 * 1000

const STATUS = {
  created: { value: 1, name: '新', color: '#34d399' },
  planning: { value: 2, name: '规划中', color: '#22d3ee' },
  working: { value: 3, name: '实现中', color: '#60a5fa' },
  testing: { value: 4, name: '测试中', color: '#a78bfa' },
  published: { value: 5, name: '已发布', color: '#94a3b8' },
  refused: { value: 6, name: '已拒绝', color: '#f87171' },
}

// 截图中「已办」= 已进入终态；todo = 未进入终态
const DONE_STATUS = [5, 6]

// [id, type, 标题, 状态, 优先级, 迭代, 预计结束(相对今天的天数, 0=未设置), 处理人, 我负责, 我创建, 父级]
const SEED = [
  ['D-1001', 'story', '欢迎使用 Windy，敏捷协作创造新的可能', 'planning', 1, '当前迭代', 6, '古月澜', true, true, ''],
  ['D-1002', 'story', '父需求：解决研发痛点，打造最懂项目管理的平台', 'planning', 1, '', 0, '古月澜', true, true, ''],
  ['D-1003', 'story', '子需求：能力全面，沉淀行业与业务全类场景', 'working', 2, '当前迭代', -2, '林知夏', true, false, 'D-1002'],
  ['D-1004', 'story', '子需求：智能助手与自动化工作流', 'working', 3, '当前迭代', -1, '林知夏', false, false, 'D-1002'],
  ['D-1005', 'story', '父需求：协作联通能力强化 + DevOps 全流程支撑', 'planning', 1, '', 0, '古月澜', false, true, ''],
  ['D-1006', 'story', '子需求：服务集成开放平台', 'working', 2, '当前迭代', -3, '周予安', true, false, 'D-1005'],
  ['D-1007', 'story', '父需求：强大的 AI 能力基座', 'planning', 2, '下个迭代', 20, '林知夏', false, false, ''],
  ['D-1008', 'story', '子需求：智能助理与自动化工作流二期', 'created', 3, '下个迭代', 22, '林知夏', false, false, 'D-1007'],
  ['D-1009', 'story', '需求：超 200+ 应用接入，打造应用开放生态', 'published', 2, '上个迭代', -12, '古月澜', true, false, ''],
  ['D-1010', 'story', '需求：空间成员批量导入与权限模板', 'created', 3, '下个迭代', 15, '周予安', true, true, ''],
  ['D-1011', 'story', '需求：需求详情页支持自定义字段', 'planning', 2, '', 0, '林知夏', true, false, ''],
  ['D-1012', 'story', '需求：迭代燃尽图与速率统计', 'testing', 2, '当前迭代', 3, '周予安', true, false, ''],
  ['D-1013', 'story', '需求：流水线模板市场', 'refused', 3, '上个迭代', -20, '古月澜', true, false, ''],
  ['B-2001', 'bug', '【示例】缺陷：流水线并发执行时日志串流', 'created', 1, '当前迭代', 2, '古月澜', true, false, ''],
  ['B-2002', 'bug', '缺陷：服务详情页成员列表分页失效', 'testing', 2, '当前迭代', 1, '周予安', true, true, ''],
  ['B-2003', 'bug', '缺陷：环境管理页面删除后列表未刷新', 'published', 3, '上个迭代', -10, '周予安', true, false, ''],
  ['B-2004', 'bug', '缺陷：概览页图表在窄屏下溢出', 'refused', 3, '上个迭代', 0, '林知夏', false, false, ''],
  ['B-2005', 'bug', '缺陷：登录页 SSO 回调偶发 401', 'working', 1, '', 0, '林知夏', true, false, ''],
  ['B-2006', 'bug', '缺陷：需求列表按处理人筛选后总数不对', 'created', 2, '当前迭代', 4, '古月澜', false, true, ''],
]

function seedRows() {
  const now = Date.now()
  return SEED.map(
    ([id, type, title, statusKey, level, iteration, expectOffset, acceptorName, mine, createdByMe, parentId], index) => {
      const status = STATUS[statusKey]
      return {
        id,
        type,
        title,
        status: status.value,
        statusName: status.name,
        statusColor: status.color,
        level,
        iterationId: iteration ? `IT-${iteration}` : '',
        iterationName: iteration,
        expectTime: expectOffset ? now + expectOffset * DAY : 0,
        createTime: now - index * 7 * 60 * 60 * 1000,
        updateTime: now - index * 3 * 60 * 60 * 1000,
        // 「更多」下拉用到的三个维度：关注、最近访问、草稿
        starred: index % 4 === 0,
        lastVisitTime: index % 3 === 0 ? now - index * 45 * 60 * 1000 : 0,
        isDraft: index === 9,
        proposer: 'u-1',
        proposerName: '古月澜',
        acceptor: `u-${acceptorName}`,
        acceptorName,
        spaceId: 'SP-1',
        spaceName: '默认空间',
        tags: '',
        parentId,
        mine,
        createdByMe,
      }
    }
  )
}

let store = seedRows()

const wait = (payload) =>
  new Promise((resolve) => {
    setTimeout(() => resolve(payload), 160)
  })

function inScope(item, scope) {
  if (scope === 'created') return item.createdByMe
  if (scope === 'todo') return item.mine && !DONE_STATUS.includes(item.status)
  if (scope === 'done') return item.mine && DONE_STATUS.includes(item.status)
  if (scope === 'starred') return item.starred
  if (scope === 'recent') return item.lastVisitTime > 0
  if (scope === 'draft') return item.isDraft
  return true
}

function match(item, params) {
  if (params.type && item.type !== params.type) return false
  if (params.spaceId && item.spaceId !== params.spaceId) return false
  if (params.acceptor && item.acceptorName !== params.acceptor) return false
  if (params.status && item.status !== Number(params.status)) return false
  if (params.level && item.level !== Number(params.level)) return false
  if (params.name && item.title.indexOf(params.name) === -1) return false
  if (params.createTimeStart && item.createTime < Number(params.createTimeStart)) return false
  if (params.createTimeEnd && item.createTime > Number(params.createTimeEnd)) return false
  // 筛选了预计结束区间时，未设置预计结束的工作项不参与
  if (params.expectTimeStart && (!item.expectTime || item.expectTime < Number(params.expectTimeStart))) {
    return false
  }
  if (params.expectTimeEnd && (!item.expectTime || item.expectTime > Number(params.expectTimeEnd))) {
    return false
  }
  return inScope(item, params.scope || 'all')
}

function compare(sortBy, sortOrder) {
  const dir = sortOrder === 'desc' ? -1 : 1
  return (a, b) => {
    const av = a[sortBy] || 0
    const bv = b[sortBy] || 0
    // 未设置的值（0）永远排在最后，无论升序降序
    if (!av && !bv) return 0
    if (!av) return 1
    if (!bv) return -1
    if (av === bv) return 0
    return av > bv ? dir : -dir
  }
}

function groupOf(item, groupBy) {
  if (groupBy === 'level') {
    return {
      key: String(item.level || 0),
      label: item.level ? `${['高', '中', '低'][item.level - 1]}优先级` : '未设置优先级',
    }
  }
  return { key: item.spaceId || '', label: item.spaceName || '默认空间' }
}

function buildTree(flat, sortBy, sortOrder) {
  const sorter = compare(sortBy, sortOrder)
  const map = {}
  flat.forEach((item) => {
    map[item.id] = { ...item, children: [], childCount: 0 }
  })
  const roots = []
  flat.forEach((item) => {
    const node = map[item.id]
    // 父节点被当前筛选条件排除时，子节点上浮成根节点，并将 parentId 置空
    if (item.parentId && map[item.parentId]) map[item.parentId].children.push(node)
    else roots.push(node.parentId ? { ...node, parentId: '' } : node)
  })
  const now = Date.now()
  Object.keys(map).forEach((id) => {
    const node = map[id]
    node.children.sort(sorter)
    node.childCount = node.children.length
    node.overdue = !!node.expectTime && node.expectTime < now && !DONE_STATUS.includes(node.status)
  })
  roots.sort(sorter)
  return roots
}

export default {
  /* GET /v1/devops/work-items */
  queryWorkItems(params = {}) {
    const flat = store.filter((item) => match(item, params))
    const roots = buildTree(flat, params.sortBy || 'expectTime', params.sortOrder || 'asc')
    const page = Number(params.page) || 1
    const size = Number(params.size) || 10
    const start = (page - 1) * size
    return wait({ total: roots.length, data: roots.slice(start, start + size) })
  },

  /* GET /v1/devops/work-items/counts */
  queryCounts(params = {}) {
    const rows = store.filter(
      (item) => (!params.type || item.type === params.type) && (!params.spaceId || item.spaceId === params.spaceId)
    )
    return wait({
      todo: rows.filter((item) => inScope(item, 'todo')).length,
      done: rows.filter((item) => inScope(item, 'done')).length,
      created: rows.filter((item) => inScope(item, 'created')).length,
      all: rows.length,
    })
  },

  /* GET /v1/devops/work-items/group-counts */
  queryGroupCounts(params = {}) {
    const flat = store.filter((item) => match(item, params))
    const map = new Map()
    flat.forEach((item) => {
      const { key, label } = groupOf(item, params.groupBy)
      if (!map.has(key)) map.set(key, { key, label, count: 0 })
      map.get(key).count += 1
    })
    return wait(Array.from(map.values()))
  },

  /* GET /v1/devops/demand/statuses | /v1/devops/bug/statuses */
  queryStatusOptions() {
    return wait(
      Object.keys(STATUS).map((key, index) => ({
        value: STATUS[key].value,
        name: STATUS[key].name,
        color: STATUS[key].color,
        sort: index,
      }))
    )
  },

  /* PUT /v1/devops/work-items/batch/status */
  batchUpdateStatus({ ids = [], status }) {
    const target = STATUS[Object.keys(STATUS).find((key) => STATUS[key].value === Number(status))]
    store = store.map((item) =>
      ids.includes(item.id) && target
        ? { ...item, status: target.value, statusName: target.name, statusColor: target.color }
        : item
    )
    return wait(true)
  },

  /* POST /v1/devops/work-items/batch/delete */
  batchDelete({ ids = [] }) {
    const removed = new Set(ids)
    store = store.filter((item) => !removed.has(item.id) && !removed.has(item.parentId))
    return wait(true)
  },
}
