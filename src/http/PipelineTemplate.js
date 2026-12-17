import http from '../lib/http'

// 模版管理接口，契约见 docs/pipeline-template-contract.md §5.1 / §5.2
export default {
  getTemplatePage(page, size, name, stage) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/templates?page=${page}&size=${size}`
      if (name) {
        url += `&name=${encodeURIComponent(name)}`
      }
      if (stage) {
        // stage 支持逗号分隔多值，如 staging,prod
        url += `&stage=${encodeURIComponent(stage)}`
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
  getTemplate(templateId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/template/${templateId}`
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
  createTemplate(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/template`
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
  updateTemplate(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/template`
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
  deleteTemplate(templateId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/template/${templateId}`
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
  // 服务自助拉取成自己的开发流水线（仅 dev 模版可用），返回 { pipelineId }
  copyTemplate(templateId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/template/${templateId}/copy`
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
  // 系统管理员应用模版：serviceId 为空生成/替换全公司共用流水线，非空为该应用生成专用流水线（只保留最新一条）；返回 { pipelineId, resetAffected }
  applyTemplate(templateId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/template/${templateId}/apply`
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
  // 当前全公司共用的系统流水线（预发 / 生产各一条，未配置时 pipelineId 为空）
  getSystemPipelines() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/system/pipelines`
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
  // 应用专用流水线列表（仅预发 / 生产，serviceId 可选过滤）
  getServicePipelines(stage, serviceId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/system/service-pipelines?stage=${encodeURIComponent(stage || '')}`
      if (serviceId) {
        url += `&serviceId=${encodeURIComponent(serviceId)}`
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
  // 移除某应用某阶段的专用流水线，恢复跟随全公司共用流水线
  removeServicePipeline(serviceId, stage) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/system/service-pipeline/${encodeURIComponent(serviceId)}/${encodeURIComponent(stage)}`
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
