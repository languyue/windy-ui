/*
 * 空间成员（原型期本地数据源）
 * 语义与 GET/POST/DELETE /v1/devops/spaces/{spaceId}/members 一致，
 * 只是把结果放在 localStorage 里，接口就绪后把
 * src/lib/space-member-source.js 的 USE_MOCK 改成 false 即可。
 */
const STORAGE_KEY = 'windy.space.members'

let cache = null

function ensure() {
  if (cache) return cache
  try {
    cache = JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {}
  } catch (e) {
    cache = {}
  }
  return cache
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache))
  } catch (e) {
    // 隐私模式/配额不足：只保留内存态，不影响页面使用
  }
}

function membersOf(spaceId) {
  const all = ensure()
  if (!all[spaceId]) all[spaceId] = []
  return all[spaceId]
}

function copy(list) {
  return list.map((item) => ({ ...item }))
}

export default {
  queryMembers(spaceId) {
    return Promise.resolve(copy(membersOf(spaceId)))
  },
  addMember(spaceId, user) {
    const list = membersOf(spaceId)
    const exist = list.some((item) => item.userId === user.userId)
    if (!exist) {
      list.push({
        userId: user.userId,
        userName: user.userName || '',
        nickName: user.nickName || '',
      })
      persist()
    }
    return Promise.resolve(copy(list))
  },
  checkUnfinished(spaceId, userId) {
    return Promise.resolve({ userId: userId, demandCount: 0, bugCount: 0 })
  },
  removeMember(spaceId, userId) {
    const all = ensure()
    all[spaceId] = membersOf(spaceId).filter((item) => item.userId !== userId)
    persist()
    return Promise.resolve(copy(all[spaceId]))
  },
}
