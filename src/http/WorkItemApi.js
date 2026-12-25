/*
 * 工作项（需求 / 缺陷统一视图）接口层。
 * 契约见 docs/workitem-backend-contract.md，字段名与 WorkItemDto 一一对应。
 * 后端尚未实现前，页面通过 src/lib/work-item-source.js 走本地 mock，不会调用到这里。
 */
import http from '../lib/http'

function qs(params = {}) {
  const parts = []
  Object.keys(params).forEach((key) => {
    const value = params[key]
    if (value === undefined || value === null || value === '') return
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
  })
  return parts.length ? `?${parts.join('&')}` : ''
}

export default {
  // GET /v1/devops/work-items —— 分页作用在根节点上，子节点随根节点返回
  queryWorkItems(params) {
    return http.get(`/v1/devops/work-items${qs(params)}`).then((res) => res.data)
  },
  // GET /v1/devops/work-items/counts —— 待办 / 已办 / 已创建 / 全部 四个角标
  queryCounts(params) {
    return http.get(`/v1/devops/work-items/counts${qs(params)}`).then((res) => res.data)
  },
  // GET /v1/devops/work-items/group-counts —— 分组标题上的计数，避免前端只统计当前页
  queryGroupCounts(params) {
    return http.get(`/v1/devops/work-items/group-counts${qs(params)}`).then((res) => res.data)
  },
  // 状态字典复用现有接口：需求 /demand/statuses，缺陷 /bug/statuses
  queryStatusOptions(type) {
    const url = type === 'bug' ? '/v1/devops/bug/statuses' : '/v1/devops/demand/statuses'
    return http.get(url).then((res) =>
      (res.data || []).map((item) => ({
        value: item.value,
        name: item.statusName,
        color: item.statusColor,
        sort: item.sort,
      }))
    )
  },
  // PUT /v1/devops/work-items/batch/status
  batchUpdateStatus(payload) {
    return http.put('/v1/devops/work-items/batch/status', payload).then((res) => res.data)
  },
  // POST /v1/devops/work-items/batch/delete
  batchDelete(payload) {
    return http.post('/v1/devops/work-items/batch/delete', payload).then((res) => res.data)
  },
}
