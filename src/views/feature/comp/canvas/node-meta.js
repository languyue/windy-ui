// 执行点类型元信息：图标、名称与配色类名。
// executeType 取值来自后端模板 templateType：
// 1 业务模版、2 循环、3 条件、6 脚本、7 异步，4/5 为其他模版类型。
export function getNodeMeta(executeType) {
  const type = Number(executeType)
  if (type === 2) {
    return { label: '循环', icon: 'el-icon-refresh', cls: 'is-purple' }
  }
  if (type === 3) {
    return { label: '条件', icon: 'el-icon-s-operation', cls: 'is-warning' }
  }
  if (type === 6) {
    return { label: '脚本', icon: 'el-icon-tickets', cls: 'is-cyan' }
  }
  if (type === 7) {
    return { label: '异步', icon: 'el-icon-time', cls: 'is-info' }
  }
  if (type === 4 || type === 5) {
    return { label: '模版', icon: 'el-icon-s-grid', cls: 'is-brand' }
  }
  return { label: '业务模版', icon: 'el-icon-s-grid', cls: 'is-brand' }
}

export function isTemplatePoint(executeType) {
  const type = Number(executeType)
  return type === 1 || type === 4 || type === 5
}
