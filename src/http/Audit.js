import axios from 'axios'
import http, { apiBase } from '../lib/http'

function toQueryString(params) {
  const pairs = []
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value === undefined || value === null || value === '') {
      return
    }
    pairs.push(
      `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
    )
  })
  return pairs.join('&')
}

export default {
  queryLogs(params, page, size) {
    return new Promise((resolve, reject) => {
      const query = toQueryString({ ...params, page, size })
      const url = `/v1/devops/audit/logs?${query}`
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
  exportLogs(params) {
    return new Promise((resolve, reject) => {
      const query = toQueryString(params)
      const url = `${apiBase()}/v1/devops/audit/logs/export?${query}`
      axios
        .get(url, { responseType: 'blob' })
        .then((res) => {
          resolve(res)
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
}
