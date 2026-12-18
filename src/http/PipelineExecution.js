import http from '../lib/http'

// 执行历史 / 运行接口，契约见 docs/pipeline-template-contract.md §5.3 / §5.4
export default {
  // 按服务 + 阶段查询执行历史（跨流水线），工作台历史列表使用
  getServiceHistories(params) {
    return new Promise((resolve, reject) => {
      let data = params || {}
      let query = [
        `serviceId=${encodeURIComponent(data.serviceId || '')}`,
        `page=${data.page || 1}`,
        `size=${data.size || 10}`,
      ]
      if (data.stage) {
        query.push(`stage=${encodeURIComponent(data.stage)}`)
      }
      if (data.branch) {
        query.push(`branch=${encodeURIComponent(data.branch)}`)
      }
      if (data.status) {
        query.push(`status=${data.status}`)
      }
      let url = `/v1/devops/pipeline/histories?${query.join('&')}`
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
  // 现有接口扩展分页与筛选；serviceId 用于系统流水线（预发/生产）按服务隔离历史
  getHistories(pipelineId, params) {
    return new Promise((resolve, reject) => {
      let query = []
      let data = params || {}
      query.push(`page=${data.page || 1}`)
      query.push(`size=${data.size || 10}`)
      if (data.serviceId) {
        query.push(`serviceId=${encodeURIComponent(data.serviceId)}`)
      }
      if (data.branch) {
        query.push(`branch=${encodeURIComponent(data.branch)}`)
      }
      if (data.status) {
        query.push(`status=${data.status}`)
      }
      let url = `/v1/devops/pipeline/${pipelineId}/histories?${query.join('&')}`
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
  // 返回 { pipelineStatus, stageList[], nodeStatusList[] }
  getHistoryStatus(historyId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/histories/${historyId}/status`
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
  // body 可选：{ serviceId, branch, paramList }；不传时后端沿用 git_bind 的默认分支
  // 系统流水线（预发/生产）多个服务共用，必须传 serviceId 以定位该服务的参数覆盖
  runPipeline(pipelineId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/${pipelineId}`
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
  // 运行前解析：参数完整性 + 变量替换预览
  resolveParams(pipelineId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/${pipelineId}/resolve`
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
  pausePipeline(historyId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/${historyId}/pause`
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
}
