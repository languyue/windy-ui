import http from '../lib/http'

/**
 * 环境管理接口契约（全新两类别模型，前后端同步改造，无存量兼容）
 *
 * 环境 VO（EnvVO）：
 *   envId / envName / envCode / envCategory(1统一 2项目) / envLevel(1开发 2测试 3预发 4生产 9自定义)
 *   envType(1 SSH 2 K8S) / envStatus(1创建中 2可用 3停用 4创建失败 5已归档)
 *   healthStatus(0未检测 1正常 2检测失败) / lastCheckAt / lastCheckMsg
 *   envParams（统一环境返回全量；项目环境返回解析后的生效值，敏感字段脱敏为 ******）
 *   registryList（统一环境全量；项目环境返回继承后的列表）
 *   baselineEnvId / baselineEnvName（项目环境：关联统一环境）
 *   fallbackMode(0无 1 K8S_SERVICE 2 REGISTRY_NAMESPACE) / expireAt / entryUrl / remark
 *   ownerId / ownerName / creatorId / creatorName / memberCount / members([{userId, userName, nickName, role}])
 *   canManage / canRenew（仅负责人） / createTime / updateTime
 *
 * 敏感字段约定：统一环境编辑时密码/Token 留空表示不修改；接口始终脱敏返回。
 */
function get(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url)
      .then((res) => resolve(res))
      .catch((e) => reject(e))
  })
}

function post(url, data) {
  return new Promise((resolve, reject) => {
    http
      .post(url, data)
      .then((res) => resolve(res))
      .catch((e) => reject(e))
  })
}

function put(url, data) {
  return new Promise((resolve, reject) => {
    http
      .put(url, data)
      .then((res) => resolve(res))
      .catch((e) => reject(e))
  })
}

function remove(url) {
  return new Promise((resolve, reject) => {
    http
      .delete(url)
      .then((res) => resolve(res))
      .catch((e) => reject(e))
  })
}

export default {
  /**
   * 环境列表：category 1=统一环境 2=项目环境
   * 返回 { data: [EnvVO], total }
   */
  getEnvs(category, page, size, name, includeArchived) {
    let query = [
      'category=' + category,
      'page=' + page,
      'size=' + size,
      'name=' + encodeURIComponent(name || ''),
    ]
    if (includeArchived) {
      query.push('includeArchived=true')
    }
    return get('/v1/devops/environments?' + query.join('&'))
  },
  /** 流水线选择环境用：仅返回可选环境（可用状态的统一环境 + 项目环境） */
  getAllEnvs() {
    return get('/v1/devops/environments/selectable')
  },
  /** 项目环境选择关联统一环境：返回开发级别的可用统一环境 */
  getUnifiedAll() {
    return get('/v1/devops/environments/unified/all')
  },
  getEnvDetail(envId) {
    return get('/v1/devops/environments/' + envId)
  },
  createEnv(data) {
    return post('/v1/devops/environments', data)
  },
  updateEnv(envId, data) {
    return put('/v1/devops/environments/' + envId, data)
  },
  deleteEnv(envId) {
    return remove('/v1/devops/environments/' + envId)
  },
  /** 统一环境保存前的连接检测：{ envId?, envType, envParams, registryList } */
  checkEnv(data) {
    return post('/v1/devops/environments/check', data)
  },
  /** 启停：envStatus 2=可用 3=停用 */
  updateEnvStatus(envId, envStatus) {
    return put('/v1/devops/environments/' + envId + '/status', {
      envStatus: envStatus,
    })
  },
  /** 项目环境续期（仅负责人）：{ expireAt, reason } */
  renewEnv(envId, data) {
    return post('/v1/devops/environments/' + envId + '/renew', data)
  },
  archiveEnv(envId) {
    return post('/v1/devops/environments/' + envId + '/archive')
  },
  /** 创建失败后重试资源准备 */
  retryProvision(envId) {
    return post('/v1/devops/environments/' + envId + '/retry')
  },
  /** 触发环境健康检测 */
  checkHealth(envId) {
    return post('/v1/devops/environments/' + envId + '/check')
  },
  /** 手动刷新路由视图同步（K8s Service 映射 / 注册视图镜像） */
  refreshFallback(envId) {
    return post('/v1/devops/environments/' + envId + '/fallback/refresh')
  },
  /**
   * 项目环境已部署应用与路由视图状态：
   * [{ serviceId, serviceName, version, deployTime, deployStatus, localInstanceCount, fallbackInstanceCount, message }]
   */
  getEnvApps(envId) {
    return get('/v1/devops/environments/' + envId + '/apps')
  },
  /** 环境变量：source 1自有 2继承 3覆盖，editable 表示当前环境可编辑 */
  getVariables(envId) {
    return get('/v1/devops/environments/' + envId + '/variables')
  },
  createVariable(envId, data) {
    return post('/v1/devops/environments/' + envId + '/variables', data)
  },
  updateVariable(envId, variableId, data) {
    return put(
      '/v1/devops/environments/' + envId + '/variables/' + variableId,
      data
    )
  },
  deleteVariable(envId, variableId) {
    return remove('/v1/devops/environments/' + envId + '/variables/' + variableId)
  },
}
