<template>
  <div class="sso-callback">
    <el-result
      v-if="!loading"
      icon="warning"
      title="SSO 登录失败"
      :sub-title="errorMessage"
    >
      <template slot="extra">
        <el-button type="primary" size="mini" @click="backToLogin"
          >返回登录</el-button
        >
      </template>
    </el-result>
    <div v-else class="loading-text">正在登录，请稍候...</div>
  </div>
</template>
<script>
import cookies from 'js-cookie'
import ssoApi from '../http/Sso'
import resourceApi from '../http/Resource'
export default {
  data() {
    return {
      loading: true,
      errorMessage: '登录凭证已失效，请重新发起 SSO 登录',
    }
  },
  methods: {
    backToLogin() {
      this.$router.replace('/login')
    },
    exchange() {
      const code = this.$route.query.code
      if (!code) {
        this.loading = false
        return
      }
      ssoApi
        .exchange(code)
        .then((res) => {
          const result = res.data || {}
          if (!result.token) {
            this.loading = false
            return
          }
          cookies.set('token', result.token, { path: '/', expires: 1 / 24 })
          this.$store.commit('UPDATE_SERVICE_ID', '')
          if (result.passwordResetRequired) {
            this.$router.replace('/password-reset')
            return
          }
          this.redirectPage()
        })
        .catch(() => {
          this.loading = false
        })
    },
    redirectPage() {
      // 菜单权限放在 Vuex 中，登录后重新拉取，失败也不阻断进入首页
      resourceApi
        .getUserMenuList()
        .then((res) => {
          const array = (res.data || []).map((element) => element.content)
          this.$store.commit('UPDATE_RBAC_LIST', array)
        })
        .catch(() => {})
        .then(() => {
          this.$router.replace('/')
        })
    },
  },
  created() {
    this.exchange()
  },
}
</script>
<style lang="less" scoped>
.sso-callback {
  width: 100%;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f5f7fa;
}
.loading-text {
  color: #909399;
  font-size: 14px;
}
</style>
