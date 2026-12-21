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
      if (data.artifactVersion) {
        query.push(`artifactVersion=${encodeURIComponent(data.artifactVersion)}`)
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
  // body 分阶段契约：
  //   dev 阶段：{ serviceId, branch, paramList }
  //     paramList 仅发布流水线需要 tagName/version
  //     制品归档由流水线编排中的制品上传节点（ARTIFACT）完成，运行参数不再指定测试/发布
  //   预发/生产阶段：{ serviceId, artifactId }（禁止 branch / tagName / version 直发）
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
  // 回滚 / 重新部署到指定制品：POST /v1/devops/pipeline/{serviceId}/rollback
  // body: { stage: 'staging' | 'prod', artifactId | deploymentId }
  rollbackPipeline(serviceId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/${serviceId}/rollback`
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
  // 重试失败的流水线记录：从失败节点开始继续执行
  retryPipelineHistory(historyId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/histories/${historyId}/retry`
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
  // 审批节点操作：type 取 ProcessStatus（1 通过 / 2 驳回），message 为审批意见
  approveNode(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/node/approval`
      http
        .put(url, data || {})
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
}
