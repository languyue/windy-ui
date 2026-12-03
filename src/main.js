import Vue from 'vue'
import App from './App.vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'
import './styles/index.less' // 必须放在 element css 之后，否则被覆盖
import store from './store/index'
import router from './router/index'
import utils from './lib/utils'
import { TABLE_HEIGHT } from './lib/table'
import VuePipeline from 'vue-pipeline'
import './lib/filter'
import Contextmenu from 'vue-contextmenujs'
import './lib/direction'
import { applyTheme, getTheme } from './lib/theme'

// 首屏应用持久化的界面主题（index.html 已预置，这里兼容 SPA 内重新挂载）
applyTheme(getTheme())

Vue.use(Contextmenu)
Vue.prototype.$utils = utils
// 所有 el-table 统一绑 :height="$tableHeight"，保证能展示 10 行且不超过 10 行不滚动
Vue.prototype.$tableHeight = TABLE_HEIGHT
Vue.use(ElementUI, { size: 'small' }) // 全局默认密度 mini → small
Vue.use(VuePipeline)

Vue.config.productionTip = false

new Vue({
  store,
  router,
  render: (h) => h(App),
}).$mount('#app')
