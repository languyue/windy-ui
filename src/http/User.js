import http from '../lib/http'

const REAUTH_HEADER = 'X-Reauth-Password'

// 敏感操作二次确认：把当前登录密码放入请求头
function reauthConfig(password) {
  return password ? { headers: { [REAUTH_HEADER]: password } } : undefined
}

export default {
  login(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/login`
      http
        .post(url, data)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  loginWithMfa(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/login/mfa`
      http
        .post(url, data)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  refreshToken(refreshToken) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/token/refresh`
      http
        .post(url, { refreshToken: refreshToken })
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  forgotPassword(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/password/forgot`
      http
        .post(url, data)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  logout() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/logout`
      http
        .put(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  getUserDetail() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/detail`
      http
        .get(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  createUser(data, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users`
      http
        .post(url, data, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  queryUserByName(name) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user?name=${name}`
      http
        .get(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  updateUser(data, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${data.userId}`
      http
        .put(url, data, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  updatePassword(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${data.userId}/password`
      http
        .put(url, data)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  resetPassword(data, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${data.userId}/reset`
      http
        .put(url, null, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  unlockUser(userId, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${userId}/unlock`
      http
        .put(url, null, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  getUser(userId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${userId}`
      http
        .get(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  deleteUser(userId, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${userId}`
      http
        .delete(url, null, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  // ---------------- 当前用户的登录会话 ----------------
  listSessions() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/sessions`
      http
        .get(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  revokeSession(sessionId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/sessions/${sessionId}`
      http
        .delete(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  revokeAllSessions() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/sessions`
      http
        .delete(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  // ---------------- 管理员会话管理（强制下线） ----------------
  listUserSessions(userId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${userId}/sessions`
      http
        .get(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  revokeUserSession(userId, sessionId, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${userId}/sessions/${sessionId}`
      http
        .delete(url, null, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  revokeAllUserSessions(userId, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/users/${userId}/sessions`
      http
        .delete(url, null, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  // ---------------- 两步验证（TOTP） ----------------
  getMfaStatus() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/mfa/status`
      http
        .get(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  setupMfa() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/mfa/setup`
      http
        .post(url)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  enableMfa(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/mfa/enable`
      http
        .post(url, data)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  disableMfa(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/mfa/disable`
      http
        .post(url, data)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  // ---------------- 忘记密码找回申请（管理端） ----------------
  listPasswordResetRequests(status) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/password-reset-requests`
      const config =
        status === null || status === undefined || status === ''
          ? undefined
          : { params: { status: status } }
      http
        .get(url, config)
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  completePasswordResetRequest(requestId, data, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/password-reset-requests/${requestId}/complete`
      http
        .post(url, data || {}, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  cancelPasswordResetRequest(requestId, data, reauthPassword) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/password-reset-requests/${requestId}/cancel`
      http
        .post(url, data || {}, reauthConfig(reauthPassword))
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
}
