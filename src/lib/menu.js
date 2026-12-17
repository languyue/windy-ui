/*
 * 侧边栏菜单配置。
 * auth 与 router/index.js 中的 auth 码保持一致；权限的最终裁决仍在后端，
 * 这里只负责渲染，避免 17 个菜单项在模板里重复手写。
 */
export default [
  {
    key: 'workspace',
    title: '工作空间',
    auth: 'm10015',
    items: [
      { key: 'workbench', label: '个人工作台', icon: 'el-icon-s-home', path: '/workbench', auth: 'm10000' },
      { key: 'space', label: '空间', icon: 'el-icon-suitcase', path: '/space', auth: 'm10001' },
      {
        key: 'plugin',
        label: 'IDEA 插件',
        icon: 'el-icon-download',
        path: '/plugin',
      },
    ],
  },
  {
    key: 'service',
    title: '服务管理',
    auth: 'm10016',
    items: [
      { key: 'service-list', label: '服务列表', icon: 'el-icon-s-platform', path: '/', auth: 'm10002' },
      { key: 'service-api', label: 'API 管理', icon: 'el-icon-connection', path: '/service/resource', auth: 'm10003' },
    ],
  },
  {
    key: 'pipeline',
    title: '流水线管理',
    auth: 'm10017',
    items: [
      { key: 'code-change', label: '变更列表', icon: 'el-icon-s-order', path: '/code/change', auth: 'm10004' },
      { key: 'pipeline-template', label: '流水线模版', icon: 'el-icon-copy-document', path: '/pipeline/template', auth: 'm10006' },
      { key: 'pipe-action', label: '流水线节点', icon: 'el-icon-coin', path: '/pipe/action', auth: 'm10006' },
    ],
  },
  {
    // 发布模块独立成组：开发 / 预发 / 生产各自是一个菜单和独立页面
    key: 'release',
    title: '发布管理',
    auth: 'm10005',
    items: [
      { key: 'release-dev', label: '开发环境', icon: 'el-icon-edit-outline', path: '/pipeline/workbench/dev', auth: 'm10005' },
      { key: 'release-staging', label: '预发环境', icon: 'el-icon-s-claim', path: '/pipeline/workbench/staging', auth: 'm10005' },
      { key: 'release-prod', label: '生产环境', icon: 'el-icon-warning-outline', path: '/pipeline/workbench/prod', auth: 'm10005' },
      { key: 'release-artifact', label: '制品库', icon: 'el-icon-box', path: '/pipeline/artifact', auth: 'm10005' },
    ],
  },
  {
    key: 'case',
    title: '用例管理',
    auth: 'm10018',
    items: [
      { key: 'case', label: '功能用例', icon: 'el-icon-document-checked', path: '/case', auth: 'm10007' },
      { key: 'e2e', label: 'E2E 测试', icon: 'el-icon-guide', path: '/e2e', auth: 'm10008' },
      { key: 'template', label: '模版管理', icon: 'el-icon-tickets', path: '/template', auth: 'm10009' },
      { key: 'task', label: '任务管理', icon: 'el-icon-s-order', path: '/task', auth: 'm10010' },
    ],
  },
  {
    key: 'system',
    title: '系统管理',
    auth: 'm10019',
    items: [
      { key: 'system', label: '系统配置', icon: 'el-icon-s-tools', path: '/system', auth: 'm10011' },
      { key: 'rbac', label: '用户角色管理', icon: 'el-icon-user', path: '/rbac', auth: 'm10012' },
      { key: 'env', label: '环境管理', icon: 'el-icon-place', path: '/env', auth: 'm10013' },
      { key: 'monitor', label: '监控', icon: 'el-icon-monitor', path: '/monitor', auth: 'm10014', drawer: 'monitor' },
    ],
  },
  {
    key: 'metrics',
    title: '',
    items: [
      { key: 'metrics-demand', label: '效能', icon: 'el-icon-data-line', path: '/metrics/demand', auth: 'm10011' },
    ],
  },
]
