import Vue from 'vue'
import cookies from 'js-cookie'
import store from '../store/index'
import VueRouter from 'vue-router'
import resourceApi from '../http/Resource'
import {
  shouldPreserveCurrentPage,
  promptLoginInNewTab,
} from '../lib/http'
import Layout from '../views/layout.vue'
import TestCase from '../views/feature/test-case.vue'
import TestE2E from '../views/feature/test-e2e.vue'
import Feature from '../views/feature/feature.vue'
import Template from '../views/feature/template.vue'
import Login from '../views/user/login.vue'
import PasswordReset from '../views/user/password-reset.vue'
import SsoCallback from '../views/sso-callback.vue'
import User from '../views/user/user.vue'
import NoPermission from '../views/user/permission.vue'
import RBAC from '../views/user/rbac.vue'
import Task from '../views/feature/task-manage.vue'
import Space from '../views/demand/space.vue'
import WorkItems from '../views/demand/work-items.vue'
import DemandPage from '../views/demand/demand-page.vue'
import BoardPage from '../views/demand/board-page.vue'
import IdeaPlugin from '../views/plugin/idea-plugin.vue'
import RecordDetail from '../views/feature/record-detail.vue'
import Service from '../views/service/service.vue'
import ServiceApi from '../views/service/api.vue'
import Environment from '../views/service/environment.vue'
import System from '../views/service/system.vue'
import Monitor from '../views/service/monitor.vue'
import PipeAction from '../views/pipeline/action.vue'
import ActionStudio from '../views/pipeline/action-studio.vue'
import PipelineWorkbench from '../views/pipeline/workbench.vue'
import PipelineArtifact from '../views/pipeline/artifact.vue'
import PipelineTemplate from '../views/pipeline/template.vue'
import DemandMetrics from '../views/metrics/demand-metrics.vue'
import Audit from '../views/user/audit.vue'

Vue.use(VueRouter)
const subRoutes = [
  {
    // 我的工作：需求 / 缺陷统一列表，数据源见 src/lib/work-item-source.js
    path: 'workbench',
    name: 'Workbench',
    auth: 'm10000',
    component: WorkItems,
  },
  {
    path: 'space',
    name: 'Space',
    auth: 'm10001',
    component: Space,
  },
  {
    // 插件介绍页：先介绍能力与安装方式，再从页面跳转 JetBrains 市场
    path: 'plugin',
    name: 'IdeaPlugin',
    component: IdeaPlugin,
  },
  {
    path: '',
    name: 'Service',
    auth: 'm10002',
    component: Service,
  },
  {
    path: 'service/resource',
    name: 'ServiceApi',
    auth: 'm10003',
    component: ServiceApi,
  },
  {
    // 变更列表已合并进发布工作台（开发环境）的「变更记录」抽屉，旧地址统一回到工作台
    path: 'code/change',
    redirect: '/pipeline/workbench/dev',
  },
  {
    // 发布工作台：阶段按环境隔离成独立页面，默认进入开发阶段
    path: 'pipeline/workbench',
    redirect: '/pipeline/workbench/dev',
  },
  {
    // 发布工作台 - 开发环境：服务自主维护
    path: 'pipeline/workbench/dev',
    name: 'PipelineWorkbenchDev',
    auth: 'm10005',
    component: PipelineWorkbench,
    meta: { stage: 'dev' },
  },
  {
    // 发布工作台 - 预发环境：上线前验证，平台统一维护
    path: 'pipeline/workbench/staging',
    name: 'PipelineWorkbenchStaging',
    auth: 'm10005',
    component: PipelineWorkbench,
    meta: { stage: 'staging' },
  },
  {
    // 发布工作台 - 生产环境：线上发布，平台统一维护
    path: 'pipeline/workbench/prod',
    name: 'PipelineWorkbenchProd',
    auth: 'm10005',
    component: PipelineWorkbench,
    meta: { stage: 'prod' },
  },
  {
    // 制品库：按服务查看不可变制品与部署记录，归属发布管理模块
    path: 'pipeline/artifact',
    name: 'PipelineArtifact',
    auth: 'm10005',
    component: PipelineArtifact,
  },
  {
    // 流水线模版：模版编排与复制到服务，暂复用 m10006 避免后端未授权码时被拦截
    path: 'pipeline/template',
    name: 'PipelineTemplate',
    auth: 'm10006',
    component: PipelineTemplate,
  },
  {
    path: 'pipe/action',
    name: 'PipeAction',
    auth: 'm10006',
    component: PipeAction,
  },
  {
    path: 'feature',
    name: 'Feature',
    auth: 'm10007',
    component: Feature,
  },
  {
    path: 'case',
    name: 'TestCase',
    auth: 'm10007',
    component: TestCase,
  },
  {
    path: 'e2e',
    name: 'TestE2E',
    auth: 'm10008',
    component: TestE2E,
  },
  {
    path: 'template',
    name: 'Template',
    auth: 'm10009',
    component: Template,
  },
  {
    path: 'task',
    name: 'Task',
    auth: 'm10010',
    component: Task,
  },
  {
    path: 'record/detail',
    name: 'RecordDetail',
    auth: 'm10010',
    component: RecordDetail,
  },
  {
    path: 'system',
    name: 'System',
    auth: 'm10011',
    component: System,
  },
  {
    path: 'rbac',
    name: 'RBAC',
    auth: 'm10012',
    component: RBAC,
  },
  {
    path: 'env',
    name: 'Environment',
    auth: 'm10013',
    component: Environment,
  },

  {
    path: 'monitor',
    name: 'Monitor',
    auth: 'm10014',
    component: Monitor,
  },
  {
    path: 'metrics/demand',
    name: 'DemandMetrics',
    auth: 'm10015',
    component: DemandMetrics,
  },
  {
    path: 'audit',
    name: 'Audit',
    auth: 'm10021',
    component: Audit,
  },
]

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login,
  },
  {
    // 旧炫酷版预览地址重定向到正式登录页
    path: '/login-cool',
    redirect: '/login',
  },
  {
    path: '/permission',
    name: 'NoPermission',
    component: NoPermission,
  },
  {
    path: '/password-reset',
    name: 'PasswordReset',
    component: PasswordReset,
  },
  {
    path: '/sso-callback',
    name: 'SsoCallback',
    component: SsoCallback,
  },
  {
    // 需求详情独立页：工作台「新窗口打开」直达，不套侧边栏
    path: '/demand/:id',
    name: 'DemandPage',
    component: DemandPage,
  },
  {
    // 看板独立页：新标签页打开，只展示看板，不套侧边栏 / 顶栏
    path: '/board/:spaceId/:iterationId',
    name: 'BoardPage',
    component: BoardPage,
  },
  {
    // 节点监控独立全屏页：新标签页打开，不套侧边栏 / 顶栏
    path: '/monitor-screen',
    name: 'MonitorScreen',
    component: Monitor,
    props: { standalone: true },
  },
  {
    // Action Studio：HTTP Action 的创建与编辑（调用环境 / 连接测试 / 保存）
    path: '/pipeline/action-studio',
    name: 'ActionStudio',
    component: ActionStudio,
  },
  {
    path: '/user',
    name: 'User',
    component: User,
  },
  {
    path: '',
    component: Layout,
    children: subRoutes,
  },
]

const router = new VueRouter({
  mode: 'hash',
  base: process.env.BASE_URL,
  routes,
})

// 菜单权限只存在 Vuex 内存里，刷新后为空。此前守卫在列表为空时直接放行，
// 意味着刷新后手输 URL 就能绕过前端权限，所以判定前补拉一次。
// 并发导航共用同一个请求；只有接口成功返回且明确无权限才去 /permission，
// token 过期/无效/请求异常等登录态失效一律去登录页。
let rbacLoading = null

function ensureRbacList() {
  if (store.state.rbacLoaded) {
    return Promise.resolve({ status: 'ok', list: store.state.rbacList || [] })
  }
  if (!cookies.get('token')) {
    return Promise.resolve({ status: 'unauthorized', list: [] })
  }
  if (!rbacLoading) {
    rbacLoading = resourceApi
      .getUserMenuList()
      .then((res) => {
        const array = (res.data || []).map((element) => element.content)
        store.commit('UPDATE_RBAC_LIST', array)
        store.commit('UPDATE_RBAC_LOADED', true)
        return { status: 'ok', list: array }
      })
      .catch((error) => {
        const resData = error && error.response ? error.response.data : null
        // 已登录但后端明确返回「用户没有权限」
        if (resData && resData.code == 'Auth.000005') {
          return { status: 'forbidden', list: [] }
        }
        // 其余失败都按登录态失效处理，不缓存空权限，也不误判为无权限
        return { status: 'unauthorized', list: [] }
      })
      .then((result) => {
        rbacLoading = null
        return result
      })
  }
  return rbacLoading
}

// 当前所在页面是否属于需保留的编辑页（用例详情 / API 管理 / 流水线编排），
// 与响应拦截器共用同一套判定：命中时不离开当前页，弹窗确认后新标签页登录
function shouldKeepCurrentPage() {
  const path = window.location.hash.replace(/^#/, '') || '/'
  return shouldPreserveCurrentPage(path)
}

// 保留页登录失效时的导航处理：弹窗确认后在新标签页登录，当前页不动。
// 刷新/首次进入时当前页尚未渲染（from 为空），需放行导航；站内跳转则留在原页。
// 401 时响应拦截器可能已弹出确认框，promptLoginInNewTab 内部有并发锁不会重复弹。
function stayOnPreservedPage(from, next) {
  promptLoginInNewTab()
  if (from && from.matched && from.matched.length > 0) {
    next(false)
    return
  }
  next()
}

// 全局导航守卫
router.beforeEach((to, from, next) => {
  const matched = subRoutes.find((e) => '/' + e.path == to.path)
  if (!matched || !matched.auth) {
    next()
    return
  }
  if (!cookies.get('token')) {
    if (shouldKeepCurrentPage()) {
      stayOnPreservedPage(from, next)
      return
    }
    // 未登录时去登录页，不能误判为「没有权限」
    next({ path: '/login', query: { redirect: to.fullPath } })
    return
  }
  ensureRbacList().then((result) => {
    if (result.status === 'unauthorized') {
      // token 过期/异常或权限接口异常：清掉可能残留的 token
      cookies.remove('token')
      if (shouldKeepCurrentPage()) {
        stayOnPreservedPage(from, next)
        return
      }
      next({ path: '/login', query: { redirect: to.fullPath } })
      return
    }
    if (result.status === 'forbidden' || !result.list.includes(matched.auth)) {
      // 已登录且后端明确无权限，或菜单权限列表里没有该路由权限码
      next('/permission')
      return
    }
    next()
  })
})

export default router
