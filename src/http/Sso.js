import http from '../lib/http'
export default {
  getProviders() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/sso/providers`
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
  getLoginOptions() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/sso/login-options`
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
  exchange(code) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/sso/exchange`
      http
        .post(url, { code })
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
}
