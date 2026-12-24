import http from '../lib/http'

// PR 发布接口，契约见后端 PipelinePrRest
export default {
  // 创建 PR：幂等复用同仓库同源分支的 OPEN PR，创建后自动触发服务的 PR 发布流水线
  createPr(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/pr`
      http
        .post(url, data || {})
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  getPr(prId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/pr/${prId}`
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
  // 按服务查询 PR 列表，state 可选：OPEN / MERGED / CLOSED
  listPrs(serviceId, state) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/prs/${serviceId}`
      if (state) {
        url += `?state=${encodeURIComponent(state)}`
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
  // 同步状态：主动查询 Git 平台 PR 与 CR 状态，给 webhook 兜底
  syncPr(prId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/pr/${prId}/sync`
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
  // 驳回：等价于关闭 Git 平台 PR，并同步节点与 PR 流水线
  closePr(prId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/pr/${prId}/close`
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
}
