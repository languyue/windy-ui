/*
 * 不可变制品展示层常量与格式化工具。
 * 字段与状态约定见 http/PipelineArtifact.js：
 *   type: JAR / IMAGE / DIST
 *   artifact.status: 1=可用 2=构建中 3=构建失败 4=已废弃
 *   deployment.status: 1=已部署 2=部署中 3=部署失败 4=已回滚
 */

export const ARTIFACT_TYPE_OPTIONS = [
  { value: 'JAR', label: 'JAR 包' },
  { value: 'IMAGE', label: '容器镜像' },
  { value: 'DIST', label: '静态资源包' },
]

export const ARTIFACT_STATUS_OPTIONS = [
  { value: 1, label: '可用', tagType: 'success' },
  { value: 2, label: '构建中', tagType: 'primary' },
  { value: 3, label: '构建失败', tagType: 'danger' },
  { value: 4, label: '已废弃', tagType: 'info' },
]

export const DEPLOY_STATUS_OPTIONS = [
  { value: 1, label: '已部署', tagType: 'success' },
  { value: 2, label: '部署中', tagType: 'primary' },
  { value: 3, label: '部署失败', tagType: 'danger' },
  { value: 4, label: '已回滚', tagType: 'warning' },
]

export function artifactTypeLabel(type) {
  if (!type) {
    return '-'
  }
  let item = ARTIFACT_TYPE_OPTIONS.find((e) => e.value == type)
  return item ? item.label : type
}

export function artifactStatusMeta(status) {
  let item = ARTIFACT_STATUS_OPTIONS.find((e) => e.value == status)
  return item || { label: '-', tagType: 'info' }
}

// 制品变更快照的关联对象类型：与 code_change.relation_type 一致
export const RELATION_TYPE_OPTIONS = [
  { value: 1, label: '需求' },
  { value: 2, label: '缺陷' },
  { value: 3, label: '工作项' },
]

export function relationTypeLabel(type) {
  if (type === undefined || type === null || type === '') {
    return '关联'
  }
  let item = RELATION_TYPE_OPTIONS.find((e) => e.value == type)
  return item ? item.label : String(type)
}

export function deployStatusMeta(status) {
  if (status === undefined || status === null || status === '') {
    return { label: '-', tagType: 'info' }
  }
  let item = DEPLOY_STATUS_OPTIONS.find((e) => e.value == status)
  return item || { label: String(status), tagType: 'info' }
}

// digest 去掉 sha256: 前缀后截断展示，完整值放 title
export function shortDigest(digest) {
  if (!digest) {
    return '-'
  }
  let value = String(digest).replace(/^sha256:/i, '')
  return value.slice(0, 12)
}

export function formatArtifactSize(size) {
  if (size === null || size === undefined || size === '' || isNaN(size)) {
    return '-'
  }
  let bytes = Number(size)
  if (bytes < 1024) {
    return bytes + ' B'
  }
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1) + ' KB'
  }
  if (bytes < 1024 * 1024 * 1024) {
    return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  }
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}
