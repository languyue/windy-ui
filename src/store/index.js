import Vue from 'vue'
import Vuex from 'vuex'

Vue.use(Vuex)

export default new Vuex.Store({
  state: {
    caseContext: {},
    spaceId: '',
    iterationId: '',
    intervalIds: [],
    serviceId: '',
    rbacList: [],
    // 菜单权限是否已拉取完成：未加载前不渲染菜单、不放行路由
    rbacLoaded: false,
  },
  mutations: {
    UPDATE_CASE_CONTEXT(state, item) {
      if (!state.caseContext || Object.keys(state.caseContext).length === 0) {
        state.caseContext = {}
      }
      state.caseContext[item.key] = item.value
    },
    UPDATE_SPACE(state, item) {
      state.spaceId = item
    },
    UPDATE_ITERATION(state, item) {
      state.iterationId = item
    },
    UPDATE_SERVICE_ID(state, item) {
      state.serviceId = item
    },
    UPDATE_RBAC_LIST(state, item) {
      state.rbacList = item
    },
    UPDATE_RBAC_LOADED(state, loaded) {
      state.rbacLoaded = !!loaded
    },
  },
  actions: {},
  modules: {},
})
