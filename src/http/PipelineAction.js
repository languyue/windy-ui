import http from '../lib/http'
export default {
  createAction(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/actions`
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
  updateAction(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action`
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
  getAction(actionId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action/${actionId}`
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
  getActionPage(page, size, name) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/actions?page=${page}&size=${size}&name=${name}`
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
  deleteAction(actionId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action/${actionId}`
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
  getActionEnvs() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-envs`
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
  createActionEnv(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-envs`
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
  updateActionEnv(envId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-envs/${envId}`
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
  deleteActionEnv(envId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-envs/${envId}`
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
  createActionEnvVar(envId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-envs/${envId}/variables`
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
  updateActionEnvVar(envId, variableId, data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-envs/${envId}/variables/${variableId}`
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
  deleteActionEnvVar(envId, variableId) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-envs/${envId}/variables/${variableId}`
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
  testAction(data) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/pipeline/action-test`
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
