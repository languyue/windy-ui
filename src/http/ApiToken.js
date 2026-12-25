import http from '../lib/http'
export default {
  getTokens() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/api-tokens`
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
  createToken(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/api-tokens`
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
  revokeToken(tokenId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/api-tokens/${tokenId}`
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
  deleteToken(tokenId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/user/api-tokens/${tokenId}/record`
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
  getAllTokens(userId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/admin/api-tokens`
      const keyword = (userId || '').trim()
      if (keyword) {
        url += `?userId=${encodeURIComponent(keyword)}`
      }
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
  adminRevokeToken(tokenId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/admin/api-tokens/${tokenId}`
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
  adminDeleteToken(tokenId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/admin/api-tokens/${tokenId}/record`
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
}
