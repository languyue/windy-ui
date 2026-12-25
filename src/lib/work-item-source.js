/*
 * 工作项数据源门面。
 * 页面只依赖这里暴露的 6 个方法，因此 mock 与真实接口可以随时切换：
 *   后端接口就绪后把 USE_MOCK 改成 false 即可，页面不需要任何改动。
 * 两边的入参与返回结构必须与 docs/workitem-backend-contract.md 保持一致。
 */
import workItemApi from '../http/WorkItemApi'
import mockSource from '../mock/work-item-source'

const USE_MOCK = false

export const usingMock = USE_MOCK

export default USE_MOCK
  ? mockSource
  : {
      queryWorkItems: workItemApi.queryWorkItems,
      queryCounts: workItemApi.queryCounts,
      queryGroupCounts: workItemApi.queryGroupCounts,
      queryStatusOptions: workItemApi.queryStatusOptions,
      batchUpdateStatus: workItemApi.batchUpdateStatus,
      batchDelete: workItemApi.batchDelete,
    }
