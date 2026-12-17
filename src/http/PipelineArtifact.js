import http from '../lib/http'

/*
 * 制品接口（P1：先按 JAR 制品设计，类型字段预留 IMAGE / DIST）。
 *
 * artifact:
 *   { artifactId, serviceId, version, type, digest, size, repoUrl, filePath,
 *     imageName, commitId, commitUser, commitMessage, branch,
 *     pipelineId, pipelineName, historyId, status, createTime }
 * deployment:
 *   { stage, artifactId, artifactVersion, artifactType, artifactDigest,
 *     status, deployTime, operator, historyId }
 */
export default {
  // 服务制品列表：GET /v1/devops/pipeline/{serviceId}/artifacts?page&size&version&type&status
  getArtifacts(serviceId, params) {
    return new Promise((resolve, reject) => {
      let query = []
      let data = params || {}
      query.push(`page=${data.page || 1}`)
      query.push(`size=${data.size || 10}`)
      if (data.version) {
        query.push(`version=${encodeURIComponent(data.version)}`)
      }
      if (data.type) {
        query.push(`type=${encodeURIComponent(data.type)}`)
      }
      if (data.status) {
        query.push(`status=${data.status}`)
      }
      let url = `/v1/devops/pipeline/${serviceId}/artifacts?${query.join('&')}`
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
  // 制品详情：返回制品字段 + deployments[] 部署记录
  getArtifactDetail(artifactId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/artifact/${artifactId}`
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
  // 服务各阶段当前部署的制品：GET /v1/devops/pipeline/{serviceId}/deployments?stage=
  getDeployments(serviceId, stage) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/${serviceId}/deployments`
      if (stage) {
        url += `?stage=${encodeURIComponent(stage)}`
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
}
