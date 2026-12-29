// 节点监控的展示层辅助：状态文案、百分比/耗时/字节解析、GC 汇总、趋势采样。
// 这里只做展示换算，不重新定义 Client 使用率口径（由服务端 ClientUsage 给出）。

export const LEVEL_META = {
  IDLE: { key: 'idle', label: '空闲' },
  NORMAL: { key: 'normal', label: '正常' },
  BUSY: { key: 'busy', label: '繁忙' },
  SATURATED: { key: 'saturated', label: '饱和' },
  REJECTING: { key: 'rejecting', label: '拒绝' },
  UNKNOWN: { key: 'unknown', label: '未知' },
}

export const LEVEL_ORDER = [
  'IDLE',
  'NORMAL',
  'BUSY',
  'SATURATED',
  'REJECTING',
  'UNKNOWN',
]

export function levelMeta(level) {
  return LEVEL_META[level] || LEVEL_META.UNKNOWN
}

export function levelKey(level) {
  return levelMeta(level).key
}

export function levelLabel(level) {
  return levelMeta(level).label
}

export const POOL_STATE_META = {
  IDLE: { key: 'idle', label: '空闲' },
  HEALTHY: { key: 'healthy', label: '健康' },
  BUSY: { key: 'busy', label: '繁忙' },
  SATURATED: { key: 'saturated', label: '饱和' },
  REJECTING: { key: 'rejecting', label: '拒绝' },
}

export function poolStateMeta(state) {
  if (POOL_STATE_META[state]) {
    return POOL_STATE_META[state]
  }
  return { key: 'unknown', label: state || '未知' }
}

// 基础设施池：事件派发、插件刷新、通知落库，不承担业务任务，不参与使用率口径
export const INFRASTRUCTURE_POOL_PREFIXES = [
  'pipeline-event-',
  'plugin-refresh-',
  'notify-persist-',
]

// 轮询查询池：节点状态轮询的常驻任务，只展示不参与业务容量判定
export const QUERY_LOOP_POOL = 'query-loop-thread-'

export function isInfrastructurePool(name) {
  if (!name) {
    return false
  }
  return INFRASTRUCTURE_POOL_PREFIXES.some(
    (prefix) => name.indexOf(prefix) === 0
  )
}

export function isPollingPool(name) {
  return name === QUERY_LOOP_POOL
}

// 前端本地趋势：每次刷新把关键指标压入环形缓冲，只保留最近 N 个采样点
export const MAX_TREND_POINTS = 30

export function pushTrend(history, sample, max) {
  const list = Array.isArray(history) ? history.slice() : []
  list.push(sample)
  const limit = max || MAX_TREND_POINTS
  if (list.length > limit) {
    return list.slice(list.length - limit)
  }
  return list
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const num = Number(value)
  return isNaN(num) ? null : num
}

// 解析 "25.85%" 这样的百分比字符串；无法解析返回 null，界面显示 “—”
export function parsePercent(value) {
  if (typeof value === 'string') {
    return toNumber(value.replace('%', ''))
  }
  return toNumber(value)
}

export function clampPercent(value) {
  const num = toNumber(value)
  if (num === null) {
    return 0
  }
  return Math.max(0, Math.min(100, num))
}

// 线程池压力色调：70% 起繁忙（与服务端 BUSY 线一致），100% 起饱和
export function pressureTone(value) {
  const num = toNumber(value)
  if (num === null) {
    return ''
  }
  if (num >= 100) {
    return 'is-danger'
  }
  if (num >= 70) {
    return 'is-warning'
  }
  return ''
}

// 进程物理资源（CPU / 堆内存）色调：85% 起视为危险
export function resourceTone(value) {
  const num = toNumber(value)
  if (num === null) {
    return ''
  }
  if (num >= 85) {
    return 'is-danger'
  }
  if (num >= 70) {
    return 'is-warning'
  }
  return ''
}

export function parseMillis(value) {
  if (value === null || value === undefined || value === '') {
    return 0
  }
  if (typeof value === 'number') {
    return isNaN(value) ? 0 : value
  }
  const num = parseFloat(String(value))
  return isNaN(num) ? 0 : num
}

export function formatMillis(value) {
  const ms = parseMillis(value)
  if (ms <= 0) {
    return '0 ms'
  }
  if (ms < 1000) {
    return `${Math.round(ms)} ms`
  }
  if (ms < 60000) {
    return `${(ms / 1000).toFixed(2)} s`
  }
  const minutes = Math.floor(ms / 60000)
  const seconds = Math.round((ms % 60000) / 1000)
  return `${minutes} 分 ${seconds} 秒`
}

// 字节数展示：服务端以 long 上报，-1 表示 JVM 未定义上限（如堆 max 未限制）
export function formatBytes(value) {
  const num = toNumber(value)
  if (num === null || num < 0) {
    return '—'
  }
  if (num < 1024) {
    return `${Math.round(num)} B`
  }
  const units = ['KB', 'MB', 'GB', 'TB']
  let size = num / 1024
  let idx = 0
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024
    idx += 1
  }
  const digits = size >= 100 ? 0 : 1
  return `${size.toFixed(digits)} ${units[idx]}`
}

// 运行时长：秒 → 可读文本
export function formatUptime(seconds) {
  const total = toNumber(seconds)
  if (total === null || total < 0) {
    return '—'
  }
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (days > 0) {
    return `${days} 天 ${hours} 小时`
  }
  if (hours > 0) {
    return `${hours} 小时 ${minutes} 分`
  }
  return `${minutes} 分`
}

// 汇总各垃圾收集器的累计次数/耗时与近期每分钟增量
export function gcdSummary(histories) {
  const list = Array.isArray(histories) ? histories : []
  let count = 0
  let totalMillis = 0
  let recentCountPerMin = 0
  let recentTimeMsPerMin = 0
  list.forEach((item) => {
    if (!item) {
      return
    }
    const itemCount = Number(item.collectCount)
    if (!isNaN(itemCount) && itemCount > 0) {
      count += itemCount
    }
    totalMillis += parseMillis(item.collectTime)
    const recentCount = Number(item.recentCountPerMin)
    if (!isNaN(recentCount) && recentCount > 0) {
      recentCountPerMin += recentCount
    }
    const recentTime = Number(item.recentTimeMsPerMin)
    if (!isNaN(recentTime) && recentTime > 0) {
      recentTimeMsPerMin += recentTime
    }
  })
  return {
    count,
    totalMillis,
    totalText: formatMillis(totalMillis),
    recentCountPerMin,
    recentTimeMsPerMin,
  }
}
