import spaceApi from '../http/Space'
import mockSource from '../mock/space-member-source'

// 后端空间成员接口（GET/POST/DELETE /v1/devops/spaces/{spaceId}/members）就绪后改成 false
const USE_MOCK = false

export const usingMock = USE_MOCK

const apiSource = {
  queryMembers(spaceId) {
    return spaceApi.getMembers(spaceId).then((res) => res.data || [])
  },
  addMember(spaceId, user) {
    return spaceApi
      .addMember(spaceId, user.userId)
      .then(() => apiSource.queryMembers(spaceId))
  },
  checkUnfinished(spaceId, userId) {
    return spaceApi
      .checkMemberUnfinished(spaceId, userId)
      .then(
        (res) =>
          res.data || { userId: userId, demandCount: 0, bugCount: 0 }
      )
  },
  removeMember(spaceId, userId, force) {
    return spaceApi
      .deleteMember(spaceId, userId, force)
      .then(() => apiSource.queryMembers(spaceId))
  },
}

export default USE_MOCK ? mockSource : apiSource
