import Vue from 'vue'
import cookies from 'js-cookie'
import store from '../store/index'
import VueRouter from 'vue-router'
import resourceApi from '../http/Resource'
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
import IdeaPlugin from '../views/plugin/idea-plugin.vue'
import RecordDetail from '../views/feature/record-detail.vue'
import Service from '../views/service/service.vue'
import ServiceApi from '../views/service/api.vue'
import Environment from '../views/service/environment.vue'
import System from '../views/service/system.vue'
import Monitor from '../views/service/monitor.vue'
import Pipeline from '../views/pipeline/pipeline.vue'
import PipeAction from '../views/pipeline/action.vue'
import CodeChange from '../views/pipeline/codechange.vue'
import PipelineWorkbench from '../views/pipeline/workbench.vue'
import PipelineTemplate from '../views/pipeline/template.vue'
import DemandMetrics from '../views/metrics/demand-metrics.vue'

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
    path: 'code/change',
    name: 'CodeChange',
    auth: 'm10004',
    component: CodeChange,
  },
  {
    path: 'pipeline',
    name: 'Pipeline',
    auth: 'm10005',
    component: Pipeline,
  },
  {
    // 发布工作台：按服务 + 开发/预发/生产三个阶段的视角看执行历史
    path: 'pipeline/workbench',
    name: 'PipelineWorkbench',
    auth: 'm10005',
    component: PipelineWorkbench,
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
]

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login,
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
// 并发导航共用同一个请求；拉取失败按空列表处理，权限的最终裁决仍在后端。
let rbacLoading = null

function ensureRbacList() {
  const cached = store.state.rbacList
  if (cached && cached.length > 0) {
    return Promise.resolve(cached)
  }
  if (!cookies.get('token')) {
    return Promise.resolve([])
  }
  if (!rbacLoading) {
    rbacLoading = resourceApi
      .getUserMenuList()
      .then((res) => {
        const array = (res.data || []).map((element) => element.content)
        store.commit('UPDATE_RBAC_LIST', array)
        return array
      })
      .catch(() => [])
      .then((result) => {
        rbacLoading = null
        return result
      })
  }
  return rbacLoading
}

// 全局导航守卫
router.beforeEach((to, from, next) => {
  const matched = subRoutes.find((e) => '/' + e.path == to.path)
  if (!matched || !matched.auth) {
    next()
    return
  }
  ensureRbacList().then((rbacList) => {
    if (rbacList.length > 0 && !rbacList.includes(matched.auth)) {
      // 没有该路由权限时跳到提示页，避免用户对着空白菜单猜
      next('/permission')
      return
    }
    next()
  })
})

export default router
