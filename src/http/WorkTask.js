import http from '../lib/http'
export default {
  getTaskPage(page, size, name="") {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/work/tasks?page=${page}&size=${size}&name=${name}`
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
}
