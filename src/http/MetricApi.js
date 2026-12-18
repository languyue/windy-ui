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
  getDemandStatistics() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/metric/demand/statistics`;
      http
        .get(url)
        .then((res) => {
          resolve(res);
        })
        .catch((e) => {
          reject(e);
        });
    });
  },
  getDemandStatusStatistics() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/metric/demand/status/statistics`;
      http
        .get(url)
        .then((res) => {
          resolve(res);
        })
        .catch((e) => {
          reject(e);
        });
    });
  },
  getSystemHealthy() {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/metric/system/healthy`;
      http
        .get(url)
        .then((res) => {
          resolve(res);
        })
        .catch((e) => {
          reject(e);
        });
    });
  },
  getDemandDelayWorkload(startTime) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/metric/demand/workload?startTime=${startTime}`;
      http
        .get(url)
        .then((res) => {
          resolve(res);
        })
        .catch((e) => {
          reject(e);
        });
    });
  },
  getBugStatusStatistics(startTime) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/metric/bug/statistics?startTime=${startTime}`;
      http
        .get(url)
        .then((res) => {
          resolve(res);
        })
        .catch((e) => {
          reject(e);
        });
    });
  },
  getHealthyStatistics(startTime) {
    return new Promise((resolve, reject) => {
      let url = `/v1/devops/metric/healthy/statistics?startTime=${startTime}`;
      http
        .get(url)
        .then((res) => {
          resolve(res);
        })
        .catch((e) => {
          reject(e);
        });
    });
  },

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
