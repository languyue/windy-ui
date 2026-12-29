/*
 * 研发效能看板 mock 数据源（原型期使用）。
 * 语义对应后续 /v1/devops/metric/dashboard/* 聚合接口：
 *   - 所有查询都带时间范围（days）与空间（spaceId），与真实接口入参保持一致；
 *   - 数据由确定性伪随机生成，同一组参数多次请求返回一致结果；
 *   - 后端接口就绪后，把 src/lib/metric-source.js 的 USE_MOCK 改成 false 即可，页面无需改动。
 */
const DAY = 24 * 60 * 60 * 1000

// 空间维度：factor 用于模拟不同空间的数据量级
const SPACES = [
  { spaceId: '', spaceName: '全部空间', factor: 1 },
  { spaceId: 'SP-1', spaceName: '默认空间', factor: 0.56 },
  { spaceId: 'SP-2', spaceName: '平台研发', factor: 0.29 },
  { spaceId: 'SP-3', spaceName: '应用生态', factor: 0.15 },
]

function spaceOf(spaceId) {
  return SPACES.find((item) => item.spaceId === (spaceId || '')) || SPACES[0]
}

function hashSeed(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

// 线性同余伪随机：同一 seed 每次返回相同序列，方便演示与截图对比
function createRandom(seedText) {
  let seed = hashSeed(seedText) || 1
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function round1(value) {
  return Math.round(value * 10) / 10
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function formatDate(timestamp) {
  const date = new Date(timestamp)
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// 时间桶：7 天内逐日，其余按周切分；最早一桶不足一周时保留实际天数
function buildBuckets(days) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const end = today.getTime()
  const step = days <= 7 ? 1 : 7
  const buckets = []
  let cursorEnd = end
  let remaining = days
  while (remaining > 0) {
    const span = Math.min(step, remaining)
    const start = cursorEnd - (span - 1) * DAY
    buckets.unshift({ label: formatDate(start), days: span })
    cursorEnd = start - DAY
    remaining -= span
  }
  return buckets
}

// 生成对比上周期的变化率，bias 表示「正向变化」出现的概率
function deltaOf(rand, goodWhen, bias = 0.78, maxAbs = 0.22) {
  const magnitude = 0.03 + rand() * (maxAbs - 0.03)
  const isGood = rand() < bias
  const up = goodWhen === 'up' ? isGood : !isGood
  return Number(((up ? 1 : -1) * magnitude).toFixed(3))
}

function thresholdText(prefix, limit, unit) {
  return unit === '%' ? `${prefix} ${limit}%` : `${prefix} ${limit} ${unit}`
}

// 结合预警阈值与环比方向标记异常指标，供看板第一排直接展示
function withAbnormal(kpi) {
  const { warn, ...rest } = kpi
  const reasons = []
  if (warn && warn.max !== undefined && kpi.value > warn.max) {
    reasons.push(thresholdText('高于预警值', warn.max, kpi.unit))
  }
  if (warn && warn.min !== undefined && kpi.value < warn.min) {
    reasons.push(thresholdText('低于预警值', warn.min, kpi.unit))
  }
  const delta = kpi.delta || 0
  const pct = Math.abs(Math.round(delta * 100))
  const worse = kpi.goodWhen === 'up' ? delta < 0 : delta > 0
  if (pct && worse) {
    reasons.push(`较上周期${delta > 0 ? '上升' : '下降'} ${pct}%`)
  }
  return {
    ...rest,
    abnormal: reasons.length > 0,
    abnormalText: reasons.join('，'),
  }
}

function wait(payload) {
  return new Promise((resolve) => setTimeout(() => resolve(payload), 160))
}

function querySpaces() {
  return wait(SPACES.map(({ spaceId, spaceName }) => ({ spaceId, spaceName })))
}

/* GET /v1/devops/metric/dashboard/overview */
function queryOverview({ days = 30, spaceId = '' } = {}) {
  const rand = createRandom(`overview|${days}|${spaceId}`)
  const buckets = buildBuckets(days)
  const space = spaceOf(spaceId)

  const weeklyThroughput = 5.2 + rand() * 1.2
  const throughput = Math.max(1, Math.round((weeklyThroughput * (days / 7) * space.factor) + rand() * 1.2))
  const leadTime = round1(7.6 + rand() * 2.6)
  const cycleTime = round1(leadTime * (0.5 + rand() * 0.12))
  const deployFrequency = round1(5.8 + rand() * 2.8 * Math.max(space.factor, 0.45))
  const changeFailureRate = round1(8.2 + rand() * 6.4)
  const mttr = round1(3.4 + rand() * 3.2)

  const countTrend = (base) =>
    buckets.map((bucket) => Math.max(0, Math.round(base * (bucket.days / days) * (0.7 + rand() * 0.6))))
  const floatTrend = (base) => buckets.map(() => round1(base * (0.82 + rand() * 0.36)))

  const kpis = [
    {
      key: 'throughput',
      label: '需求吞吐量',
      value: throughput,
      unit: '个',
      delta: deltaOf(rand, 'up', 0.82),
      goodWhen: 'up',
      hint: '周期内进入「已验收」的需求数',
      trend: countTrend(throughput),
    },
    {
      key: 'leadTime',
      label: '前置时间 Lead Time',
      value: leadTime,
      unit: '天',
      delta: deltaOf(rand, 'down', 0.78),
      goodWhen: 'down',
      hint: '需求从提出到验收通过的平均时长',
      warn: { max: 9 },
      extra: `P85 ${round1(leadTime * (1.5 + rand() * 0.2))} 天`,
      trend: floatTrend(leadTime),
    },
    {
      key: 'cycleTime',
      label: '交付周期 Cycle Time',
      value: cycleTime,
      unit: '天',
      delta: deltaOf(rand, 'down', 0.78),
      goodWhen: 'down',
      hint: '需求从开始研发到验收通过的平均时长',
      warn: { max: 5 },
      extra: `P85 ${round1(cycleTime * (1.45 + rand() * 0.2))} 天`,
      trend: floatTrend(cycleTime),
    },
    {
      key: 'deployFrequency',
      label: '部署频率',
      value: deployFrequency,
      unit: '次/周',
      delta: deltaOf(rand, 'up', 0.8),
      goodWhen: 'up',
      hint: '生产环境成功部署的平均频率',
      warn: { min: 6 },
      extra: '生产环境',
      trend: floatTrend(deployFrequency, 0.3),
    },
    {
      key: 'changeFailureRate',
      label: '变更失败率',
      value: changeFailureRate,
      unit: '%',
      delta: deltaOf(rand, 'down', 0.75),
      goodWhen: 'down',
      hint: '失败或回滚部署占总部署的比例',
      warn: { max: 12 },
      trend: floatTrend(changeFailureRate, 0.28),
    },
    {
      key: 'mttr',
      label: '平均恢复时间 MTTR',
      value: mttr,
      unit: '小时',
      delta: deltaOf(rand, 'down', 0.8),
      goodWhen: 'down',
      hint: '线上缺陷从发现到恢复的平均时长',
      warn: { max: 4 },
      trend: floatTrend(mttr, 0.3),
    },
  ]

  return wait({ days, kpis: kpis.map(withAbnormal) })
}

/* GET /v1/devops/metric/dashboard/delivery */
function queryDelivery({ days = 30, spaceId = '' } = {}) {
  const rand = createRandom(`delivery|${days}|${spaceId}`)
  const buckets = buildBuckets(days)
  const labels = buckets.map((bucket) => bucket.label)
  const space = spaceOf(spaceId)

  const cycleBreakdown = {
    buckets: labels,
    phases: [
      { key: 'wait', name: '提出 → 接受', data: buckets.map(() => round1(1.1 + rand() * 0.8)) },
      { key: 'accept', name: '接受 → 开始研发', data: buckets.map(() => round1(0.8 + rand() * 0.7)) },
      { key: 'dev', name: '开发 → 提测', data: buckets.map(() => round1(2.6 + rand() * 1.2)) },
      { key: 'verify', name: '提测 → 验收', data: buckets.map(() => round1(1.2 + rand() * 0.8)) },
    ],
  }

  const wipRand = createRandom(`wip|${spaceId}`)
  const wipItems = [
    { key: 'notHandle', name: '未处理', base: 21 },
    { key: 'accepted', name: '已接受', base: 8 },
    { key: 'working', name: '处理中', base: 17 },
    { key: 'waitTest', name: '待验收', base: 6 },
    { key: 'acceptFailed', name: '验收未通过', base: 3 },
  ].map((item) => ({
    key: item.key,
    name: item.name,
    value: Math.max(1, Math.round(item.base * (0.82 + wipRand() * 0.36) * space.factor)),
  }))
  const wipStatus = {
    total: wipItems.reduce((sum, item) => sum + item.value, 0),
    items: wipItems,
  }

  const flowTrend = {
    buckets: labels,
    series: [
      {
        key: 'throughput',
        name: '吞吐量',
        unit: '个',
        data: buckets.map((bucket) =>
          Math.max(1, Math.round(4.6 * space.factor * (0.75 + rand() * 0.5) * (bucket.days / 7)))
        ),
      },
      {
        key: 'leadTime',
        name: '前置时间',
        unit: '天',
        data: buckets.map(() => round1(8.2 + rand() * 2.4)),
      },
      {
        key: 'cycleTime',
        name: '交付周期',
        unit: '天',
        data: buckets.map(() => round1(4.2 + rand() * 1.6)),
      },
    ],
  }

  // 需求价值类型分布：按吞吐量拆分，让各类型合计与吞吐量大致对齐
  const total = Math.max(1, Math.round(5.4 * (days / 7) * space.factor))
  const typeDefs = [
    { name: '功能优化', weight: 10 },
    { name: '客户体验', weight: 8.6 },
    { name: '稳定性治理', weight: 6.2 },
    { name: '效能提升', weight: 5.1 },
    { name: '生态集成', weight: 3.4 },
  ]
  const weights = typeDefs.map((item) => item.weight * (0.72 + rand() * 0.56))
  const weightSum = weights.reduce((sum, item) => sum + item, 0)
  let allocated = 0
  const demandTypes = typeDefs
    .map((item, index) => {
      const isLast = index === typeDefs.length - 1
      const count = isLast ? Math.max(0, total - allocated) : Math.round((total * weights[index]) / weightSum)
      allocated += count
      return {
        name: item.name,
        count,
        workload: Math.round(count * (2.4 + rand() * 2.2)),
      }
    })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)

  return wait({ cycleBreakdown, wipStatus, flowTrend, demandTypes })
}

/* GET /v1/devops/metric/dashboard/quality */
function queryQuality({ days = 30, spaceId = '' } = {}) {
  const rand = createRandom(`quality|${days}|${spaceId}`)
  const buckets = buildBuckets(days)
  const space = spaceOf(spaceId)

  const newBugs = buckets.map((bucket) =>
    Math.max(0, Math.round(11 * space.factor * (bucket.days / 7) * (0.7 + rand() * 0.65)))
  )
  const closedBugs = newBugs.map((value) => Math.max(0, Math.round(value * (0.85 + rand() * 0.5))))
  let open = Math.round((22 + rand() * 12) * Math.max(space.factor, 0.25))
  const openBugs = buckets.map((bucket, index) => {
    open = Math.max(2, open + newBugs[index] - closedBugs[index] + Math.round((rand() - 0.5) * 2))
    return open
  })

  const metrics = [
    {
      key: 'escapeRate',
      label: '缺陷逃逸率',
      value: round1(10.4 + rand() * 8.4),
      unit: '%',
      delta: deltaOf(rand, 'down', 0.75),
      goodWhen: 'down',
      hint: '生产环境发现 / 全部缺陷',
    },
    {
      key: 'reopenRate',
      label: '缺陷重开率',
      value: round1(2.4 + rand() * 2.8),
      unit: '%',
      delta: deltaOf(rand, 'down', 0.78),
      goodWhen: 'down',
      hint: '测试驳回 / 已流转缺陷',
    },
    {
      key: 'fixDuration',
      label: '平均修复时长',
      value: round1(1.8 + rand() * 1.6),
      unit: '天',
      delta: deltaOf(rand, 'down', 0.76),
      goodWhen: 'down',
      hint: '创建 → 测试通过',
    },
    {
      key: 'firstPassRate',
      label: '验收一次通过率',
      value: round1(76 + rand() * 16),
      unit: '%',
      delta: deltaOf(rand, 'up', 0.8),
      goodWhen: 'up',
      hint: '未经「验收未通过」直接验收',
    },
  ]

  const envDistribution = [
    { name: '生产', value: Math.max(0, Math.round(8 * space.factor * (0.7 + rand() * 0.7))) },
    { name: '预发', value: Math.max(0, Math.round(13 * space.factor * (0.7 + rand() * 0.7))) },
    { name: '测试', value: Math.max(1, Math.round(26 * space.factor * (0.7 + rand() * 0.7))) },
    { name: '开发', value: Math.max(0, Math.round(15 * space.factor * (0.7 + rand() * 0.7))) },
  ]

  return wait({
    bugTrend: { buckets: buckets.map((bucket) => bucket.label), newBugs, closedBugs, openBugs },
    metrics,
    envDistribution,
  })
}

/* GET /v1/devops/metric/dashboard/stability */
function queryStability({ days = 30, spaceId = '' } = {}) {
  const rand = createRandom(`stability|${days}|${spaceId}`)
  const buckets = buildBuckets(days)
  const space = spaceOf(spaceId)

  const success = buckets.map((bucket) =>
    Math.max(0, Math.round(7.2 * space.factor * (bucket.days / 7) * (0.72 + rand() * 0.56)))
  )
  const failed = buckets.map((bucket, index) =>
    Math.max(0, Math.round(success[index] * (0.06 + rand() * 0.14)))
  )
  const failureRate = buckets.map(() => round1(7.8 + rand() * 7.4))
  const totalDeploy = success.reduce((sum, value) => sum + value, 0)
  const totalFailed = failed.reduce((sum, value) => sum + value, 0)

  const demandComplete = round1(64 + rand() * 16)
  const bugComplete = round1(60 + rand() * 18)
  const overdue = round1(4 + rand() * 8)
  // 与后端 SystemHealthyMetric 保持同一加权口径：0.4×需求完成率 + 0.3×缺陷完成率 + 0.3×(100-逾期率)
  const score = Math.round(0.4 * demandComplete + 0.3 * bugComplete + 0.3 * (100 - overdue))

  const health = {
    score,
    composition: [
      { key: 'demandComplete', name: '需求完成率', value: demandComplete, unit: '%' },
      { key: 'bugComplete', name: '缺陷完成率', value: bugComplete, unit: '%' },
      { key: 'overdue', name: '需求逾期率', value: overdue, unit: '%', reverse: true },
    ],
  }

  return wait({
    deployTrend: {
      buckets: buckets.map((bucket) => bucket.label),
      success,
      failed,
      failureRate,
    },
    summary: {
      total: totalDeploy + totalFailed,
      success: totalDeploy,
      failed: totalFailed,
    },
    health,
  })
}

/* GET /v1/devops/metric/dashboard/efficiency */
function queryEfficiency({ days = 30, spaceId = '' } = {}) {
  const rand = createRandom(`efficiency|${days}|${spaceId}`)
  const buckets = buildBuckets(days)
  const space = spaceOf(spaceId)

  const success = buckets.map((bucket) =>
    Math.max(0, Math.round(18 * space.factor * (bucket.days / 7) * (0.72 + rand() * 0.56)))
  )
  const failed = buckets.map((bucket, index) =>
    Math.max(0, Math.round(success[index] * (0.08 + rand() * 0.15)))
  )
  const avgDuration = buckets.map(() => round1(6.4 + rand() * 3.6))

  const stages = [
    { key: 'dev', name: '开发环境', value: round1(2.4 + rand() * 1.8), unit: '分钟' },
    { key: 'staging', name: '预发环境', value: round1(4.2 + rand() * 2.2), unit: '分钟' },
    { key: 'prod', name: '生产环境', value: round1(6.0 + rand() * 3.0), unit: '分钟' },
  ]

  const failScale = Math.max(space.factor, 0.2)
  const failureNodes = [
    { name: '前端构建', count: 14 },
    { name: '单元测试', count: 9 },
    { name: '镜像构建', count: 6 },
    { name: '部署预发', count: 3 },
  ]
    .map((item) => ({
      name: item.name,
      count: Math.max(1, Math.round(item.count * failScale * (0.75 + rand() * 0.5))),
    }))
    .sort((a, b) => b.count - a.count)

  return wait({
    pipelineTrend: {
      buckets: buckets.map((bucket) => bucket.label),
      success,
      failed,
      avgDuration,
    },
    stages,
    failureNodes,
  })
}

/* GET /v1/devops/metric/dashboard/risks */
const RISK_POOL = [
  { id: 'D-1082', title: '支付回调幂等性整改', type: 'demand', typeName: '需求', status: '待验收', owner: '林知夏', stayDays: 12, overDays: 0, risk: 'aging', spaceId: 'SP-1' },
  { id: 'D-1075', title: '审批流条件分支配置', type: 'demand', typeName: '需求', status: '处理中', owner: '周予安', stayDays: 9, overDays: 3, risk: 'overdue', spaceId: 'SP-1' },
  { id: 'B-2041', title: '流水线并发执行时日志串流', type: 'bug', typeName: '缺陷', status: '处理中', owner: '古月澜', stayDays: 14, overDays: 5, risk: 'overdue', spaceId: 'SP-1' },
  { id: 'D-1096', title: '制品库版本回溯能力', type: 'demand', typeName: '需求', status: '未处理', owner: '陈叙白', stayDays: 8, overDays: 0, risk: 'blocked', spaceId: 'SP-2' },
  { id: 'B-2053', title: '服务详情页成员分页失效', type: 'bug', typeName: '缺陷', status: '测试中', owner: '周予安', stayDays: 6, overDays: 2, risk: 'overdue', spaceId: 'SP-2' },
  { id: 'B-2061', title: '概览页图表窄屏溢出', type: 'bug', typeName: '缺陷', status: '待接受', owner: '古月澜', stayDays: 7, overDays: 0, risk: 'aging', spaceId: 'SP-2' },
  { id: 'D-1104', title: '开放平台应用接入指引', type: 'demand', typeName: '需求', status: '已接受', owner: '林知夏', stayDays: 11, overDays: 0, risk: 'aging', spaceId: 'SP-3' },
  { id: 'D-1110', title: '空间成员批量导入模板', type: 'demand', typeName: '需求', status: '处理中', owner: '陈叙白', stayDays: 15, overDays: 4, risk: 'blocked', spaceId: 'SP-3' },
]

function queryRisks({ spaceId = '' } = {}) {
  const filtered = RISK_POOL.filter((item) => !spaceId || item.spaceId === spaceId)
  const order = { overdue: 0, blocked: 1, aging: 2 }
  const items = filtered
    .slice()
    .sort((a, b) => order[a.risk] - order[b.risk] || b.stayDays - a.stayDays)
    .slice(0, 6)
    .map((item) => {
      let riskName = `滞留 ${item.stayDays} 天`
      if (item.risk === 'overdue') riskName = `逾期 ${item.overDays} 天`
      if (item.risk === 'blocked') riskName = `阻塞 ${item.stayDays} 天`
      return { ...item, riskName }
    })
  const summary = {
    overdue: items.filter((item) => item.risk === 'overdue').length,
    aging: items.filter((item) => item.risk === 'aging').length,
    blocked: items.filter((item) => item.risk === 'blocked').length,
  }
  return wait({ summary, items })
}

export default {
  querySpaces,
  queryOverview,
  queryDelivery,
  queryQuality,
  queryStability,
  queryEfficiency,
  queryRisks,
}
