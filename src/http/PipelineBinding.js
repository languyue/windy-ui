import http from '../lib/http'

// 服务阶段绑定接口，契约见 docs/pipeline-template-contract.md §5.5
export default {
  getBindings(serviceId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/${serviceId}/bindings`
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
  // body: { stage, pipelineId, nodeParams[] }
  saveBinding(serviceId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/${serviceId}/binding`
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
}
