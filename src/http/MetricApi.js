import http from "../lib/http";

function buildQuery(params = {}) {
  const parts = [];
  Object.keys(params).forEach((key) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") return;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  });
  return parts.length ? `?${parts.join("&")}` : "";
}

export default {
  // ---- 研发效能看板聚合接口（后端待实现，当前页面走 src/mock/metric-source.js）----
  // 看板空间筛选项：在现有空间列表基础上补「全部空间」
  getDashboardSpaces() {
    return http.get(`/v1/devops/spaces`).then((res) => {
      const spaces = (res.data || []).map((item) => ({
        spaceId: item.spaceId,
        spaceName: item.spaceName,
      }));
      return [{ spaceId: "", spaceName: "全部空间" }].concat(spaces);
    });
  },
  getDashboardOverview(params) {
    return http
      .get(`/v1/devops/metric/dashboard/overview${buildQuery(params)}`)
      .then((res) => res.data);
  },
  getDashboardDelivery(params) {
    return http
      .get(`/v1/devops/metric/dashboard/delivery${buildQuery(params)}`)
      .then((res) => res.data);
  },
  getDashboardQuality(params) {
    return http
      .get(`/v1/devops/metric/dashboard/quality${buildQuery(params)}`)
      .then((res) => res.data);
  },
  getDashboardStability(params) {
    return http
      .get(`/v1/devops/metric/dashboard/stability${buildQuery(params)}`)
      .then((res) => res.data);
  },
  getDashboardEfficiency(params) {
    return http
      .get(`/v1/devops/metric/dashboard/efficiency${buildQuery(params)}`)
      .then((res) => res.data);
  },
  getDashboardRisks(params) {
    return http
      .get(`/v1/devops/metric/dashboard/risks${buildQuery(params)}`)
      .then((res) => res.data);
  },
};
