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
  // 基于模版复制创建服务流水线（dev 可多条；staging / prod 每服务每阶段仅能初始化一次），返回 { pipelineId }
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
}
