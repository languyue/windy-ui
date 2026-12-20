/*
 * 环境管理常量与展示映射。
 * 枚举值与 http/Environment.js 顶部契约保持一致。
 */

export const SECRET_MASK = '******'

export const ENV_CATEGORY = {
  UNIFIED: 1,
  PROJECT: 2,
}

export const ENV_LEVELS = [
  { value: 1, label: '开发' },
  { value: 2, label: '测试' },
  { value: 3, label: '预发' },
  { value: 4, label: '生产' },
  { value: 9, label: '自定义' },
]

export const ENV_TYPES = {
  SSH: 1,
  K8S: 2,
}

export const ENV_TYPE_META = {
  1: { label: 'SSH 部署', icon: 'el-icon-cpu' },
  2: { label: 'K8S 部署', icon: 'el-icon-cloudy' },
}

export const ENV_STATUS = {
  CREATING: 1,
  ACTIVE: 2,
  DISABLED: 3,
  CREATE_FAILED: 4,
  ARCHIVED: 5,
}

export const ENV_STATUS_META = {
  1: { label: '创建中', tagType: 'warning', icon: 'el-icon-loading' },
  2: { label: '可用', tagType: 'success', icon: 'el-icon-circle-check' },
  3: { label: '停用', tagType: 'info', icon: 'el-icon-remove-outline' },
  4: { label: '创建失败', tagType: 'danger', icon: 'el-icon-warning-outline' },
  5: { label: '已归档', tagType: 'info', icon: 'el-icon-box' },
}

export const HEALTH_STATUS = {
  UNKNOWN: 0,
  HEALTHY: 1,
  UNHEALTHY: 2,
}

export const HEALTH_META = {
  0: { label: '未检测', tagType: 'info' },
  1: { label: '检测正常', tagType: 'success' },
  2: { label: '检测失败', tagType: 'danger' },
}

export const FALLBACK_MODE = {
  NONE: 0,
  K8S_SERVICE: 1,
  REGISTRY_NAMESPACE: 2,
}

export const FALLBACK_META = {
  0: {
    label: '直连统一环境',
    desc: '项目环境调用全部直接走统一环境实例，不做实例回退',
  },
  1: {
    label: 'K8s 服务名路由',
    desc: '未部署的应用通过同名 ExternalName Service 指向统一环境',
  },
  2: {
    label: '注册中心命名空间路由',
    desc: '项目环境使用独立注册视图，未部署的应用自动回退统一环境实例',
  },
};

export const REGISTRY_TYPES = [
  { value: 'NACOS', label: 'Nacos' },
  { value: 'ZOOKEEPER', label: 'Zookeeper' },
]

export const REGISTRY_TYPE_META = {
  NACOS: { label: 'Nacos' },
  ZOOKEEPER: { label: 'Zookeeper' },
}

/** K8S 连接参数（统一环境复用旧 envParams 字段名） */
export const K8S_FIELDS = [
  {
    key: 'apiService',
    label: 'Api 服务',
    placeholder: '请输入 K8s API Server 地址，如 https://10.0.0.1:6443',
    required: true,
  },
  {
    key: 'token',
    label: '访问 Token',
    placeholder: '请输入访问 K8s 的 Token',
    secret: true,
    required: true,
  },
  {
    key: 'repository',
    label: '镜像仓库',
    placeholder: '可选，填写后覆盖默认镜像仓库地址',
    required: false,
  },
  {
    key: 'secretName',
    label: 'Secret 名称',
    placeholder: '可选，拉取镜像使用的 Secret 名称',
    required: false,
  },
]

/** SSH 连接参数，portRange 为项目环境自动分配端口用的端口段 */
export const SSH_FIELDS = [
  {
    key: 'sshIp',
    label: '访问 IP',
    placeholder: '请输入 SSH 主机的 IP 或域名',
    required: true,
  },
  {
    key: 'sshPort',
    label: '访问端口',
    placeholder: 'SSH 端口，默认 22',
    required: true,
  },
  {
    key: 'user',
    label: 'SSH 用户',
    placeholder: '请输入登录 SSH 的用户',
    required: true,
  },
  {
    key: 'password',
    label: 'SSH 密码',
    placeholder: '请输入 SSH 登录密码',
    secret: true,
    required: true,
  },
  {
    key: 'portRange',
    label: '端口段',
    placeholder: '可选，项目环境应用端口分配范围，如 20000-30000',
    required: false,
  },
]

export function paramFieldsOf(envType) {
  return envType == ENV_TYPES.K8S ? K8S_FIELDS : SSH_FIELDS
}

export function defaultParamsOf(envType) {
  if (envType == ENV_TYPES.K8S) {
    return { apiService: '', token: '', repository: '', secretName: '' }
  }
  return { sshIp: '', sshPort: '22', user: '', password: '', portRange: '' }
}

export function defaultRegistry() {
  return {
    type: 'NACOS',
    name: '',
    serverAddr: '',
    namespace: '',
    group: '',
    username: '',
    password: '',
  }
}

export function envStatusLabel(status) {
  return (ENV_STATUS_META[status] || {}).label || '未知'
}

export function envStatusTagType(status) {
  return (ENV_STATUS_META[status] || {}).tagType || 'info'
}

export function envStatusIcon(status) {
  return (ENV_STATUS_META[status] || {}).icon || ''
}

export function healthLabel(status) {
  return (HEALTH_META[status] || {}).label || '未检测'
}

export function healthTagType(status) {
  return (HEALTH_META[status] || {}).tagType || 'info'
}

export function envLevelLabel(level) {
  const found = ENV_LEVELS.find((e) => e.value == level)
  return found ? found.label : '—'
}

export function envTypeLabel(type) {
  return (ENV_TYPE_META[type] || {}).label || '—'
}

export function fallbackModeLabel(mode) {
  return (FALLBACK_META[mode] || {}).label || '直连统一环境'
}

export function registryTypeLabel(type) {
  return (REGISTRY_TYPE_META[type] || {}).label || type || '—'
}

function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

export function formatDateTime(date) {
  if (!date) {
    return ''
  }
  const d = date instanceof Date ? date : new Date(date)
  if (isNaN(d.getTime())) {
    return ''
  }
  return (
    d.getFullYear() +
    '-' +
    pad(d.getMonth() + 1) +
    '-' +
    pad(d.getDate()) +
    ' ' +
    pad(d.getHours()) +
    ':' +
    pad(d.getMinutes()) +
    ':' +
    pad(d.getSeconds())
  )
}

/** 在基准时间上加天数，基准非法时取当前时间 */
export function plusDays(base, days) {
  const d = base ? new Date(base) : new Date()
  const start = isNaN(d.getTime()) ? new Date() : d
  const result = new Date(start.getTime())
  result.setDate(result.getDate() + days)
  return formatDateTime(result)
}

/** 解析后端时间字符串为毫秒时间戳 */
export function toTime(value) {
  if (!value) {
    return 0
  }
  if (typeof value === 'number') {
    return value
  }
  const t = new Date(String(value).replace(/-/g, '/')).getTime()
  return isNaN(t) ? new Date(value).getTime() || 0 : t
}

/** 剩余天数（向上取整，已过期返回负数） */
export function daysLeft(expireAt) {
  const time = toTime(expireAt)
  if (!time) {
    return null
  }
  return Math.ceil((time - Date.now()) / 86400000)
}

export function nameOfUser(user) {
  if (!user) {
    return '-'
  }
  return (
    user.nickName || user.userName || user.name || user.userId || '-'
  )
}

export function initialOfUser(user) {
  const name = nameOfUser(user)
  return name ? name.charAt(0).toUpperCase() : '?'
}
