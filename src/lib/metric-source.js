/*
 * 研发效能看板数据源门面。
 * 页面只依赖这里暴露的方法，mock 与真实接口可以随时切换：
 *   后端聚合接口就绪后把 USE_MOCK 改成 false 即可，页面不需要任何改动。
 * 两边的入参与返回结构保持一致（见各 mock 方法上的接口注释）。
 */
import metricApi from '../http/MetricApi'
import mockSource from '../mock/metric-source'

const USE_MOCK = false

export const usingMock = USE_MOCK

export default USE_MOCK
  ? mockSource
  : {
      querySpaces: metricApi.getDashboardSpaces,
      queryOverview: metricApi.getDashboardOverview,
      queryDelivery: metricApi.getDashboardDelivery,
      queryQuality: metricApi.getDashboardQuality,
      queryStability: metricApi.getDashboardStability,
      queryEfficiency: metricApi.getDashboardEfficiency,
      queryRisks: metricApi.getDashboardRisks,
    }
