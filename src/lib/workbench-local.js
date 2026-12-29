/*
 * 个人工作台的本地数据：已关注 / 最近访问 / 草稿。
 * 后端当前只支持 todo / done / created / all，这三个范围先用 localStorage 兜底，
 * 快照字段与 WorkItemDto 同名，列表可以直接复用同一套渲染。
 */
const WATCH_KEY = 'windy.workbench.watch'
const RECENT_KEY = 'windy.workbench.recent'
const DRAFT_KEY = 'windy.workbench.draft'
const WATCH_LIMIT = 100
const RECENT_LIMIT = 20
const DRAFT_LIMIT = 50

const SNAPSHOT_FIELDS = [
  'id',
  'type',
  'title',
  'status',
  'statusName',
  'statusColor',
  'level',
  'iterationId',
  'iterationName',
  'spaceId',
  'spaceName',
  'expectTime',
  'startTime',
  'createTime',
  'updateTime',
  'acceptor',
  'acceptorName',
  'tags',
  'parentId',
  'overdue',
]

function read(key) {
  try {
    const value = JSON.parse(window.localStorage.getItem(key))
    return Array.isArray(value) ? value : []
  } catch (e) {
    return []
  }
}

function write(key, list) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list))
  } catch (e) {
    // 隐私模式或容量满时静默失败，不影响主流程
  }
}

// 只保留展示需要的字段，避免把整条 DTO（含大段描述）塞进本地存储
export function snapshotOf(item = {}) {
  const snapshot = {}
  SNAPSHOT_FIELDS.forEach((field) => {
    const value = item[field]
    if (value !== undefined && value !== null) {
      snapshot[field] = value
    }
  })
  return snapshot
}

export function getWatched() {
  return read(WATCH_KEY)
}

export function isWatched(id) {
  return read(WATCH_KEY).some((item) => item.id === id)
}

// 返回切换后的关注状态
export function toggleWatch(snapshot) {
  const list = read(WATCH_KEY)
  const index = list.findIndex((item) => item.id === snapshot.id)
  if (index > -1) {
    list.splice(index, 1)
    write(WATCH_KEY, list)
    return false
  }
  list.unshift({ ...snapshot, watchedAt: Date.now() })
  write(WATCH_KEY, list.slice(0, WATCH_LIMIT))
  return true
}

export function getRecent() {
  return read(RECENT_KEY)
}

export function pushRecent(snapshot) {
  if (!snapshot || !snapshot.id) {
    return
  }
  const list = read(RECENT_KEY).filter((item) => item.id !== snapshot.id)
  list.unshift({ ...snapshot, visitedAt: Date.now() })
  write(RECENT_KEY, list.slice(0, RECENT_LIMIT))
}

export function getDrafts() {
  return read(DRAFT_KEY)
}

export function findDraft(id) {
  return read(DRAFT_KEY).find((item) => item.id === id) || null
}

// payload 是编辑中的表单，恢复草稿时直接回填
export function saveDraft(snapshot, payload) {
  const list = read(DRAFT_KEY).filter((item) => item.id !== snapshot.id)
  list.unshift({ ...snapshot, payload, savedAt: Date.now() })
  write(DRAFT_KEY, list.slice(0, DRAFT_LIMIT))
}

export function removeDraft(id) {
  write(
    DRAFT_KEY,
    read(DRAFT_KEY).filter((item) => item.id !== id)
  )
}

// 行内改了状态/优先级后，三个列表里的快照一起跟着更新
export function patchSnapshot(id, patch) {
  const keys = [WATCH_KEY, RECENT_KEY, DRAFT_KEY]
  keys.forEach((key) => {
    const list = read(key)
    let changed = false
    list.forEach((item) => {
      if (item.id === id) {
        Object.assign(item, patch)
        changed = true
      }
    })
    if (changed) {
      write(key, list)
    }
  })
}

export default {
  snapshotOf,
  getWatched,
  isWatched,
  toggleWatch,
  getRecent,
  pushRecent,
  getDrafts,
  findDraft,
  saveDraft,
  removeDraft,
  patchSnapshot,
}
