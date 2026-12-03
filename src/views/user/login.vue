<template>
  <div class="login-page">
    <!-- 左栏：品牌区 -->
    <div class="login-brand">
      <div class="login-brand__logo"></div>
      <h1 class="login-brand__title">Windy</h1>
      <p class="login-brand__subtitle">一站式 DevOps 平台</p>
      <ul class="login-brand__points">
        <li>需求 · 流水线 · 用例 一体化</li>
        <li>多环境部署与监控</li>
        <li>效能度量</li>
      </ul>
    </div>

    <!-- 右栏：玻璃拟态卡片 -->
    <div class="login-card">
      <div class="login-card__logo"></div>
      <h2 class="login-card__title">登录 Windy</h2>
      <p class="login-card__subtitle">使用你的账号继续</p>

      <el-form
        size="large"
        class="login-form"
        :model="loginForm"
        @submit.native.prevent
      >
        <el-form-item prop="userName">
          <el-input
            v-model="loginForm.userName"
            placeholder="请输入用户名"
            prefix-icon="el-icon-user"
          ></el-input>
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            v-model="loginForm.password"
            show-password
            @keyup.enter.native="login" 
            placeholder="请输入密码"
            prefix-icon="el-icon-lock"
          ></el-input>
        </el-form-item>
      </el-form>

      <el-button
        class="login-btn"
        @click="login"
        :loading="isLoading"
        type="primary"
        >登录</el-button
      >

      <div class="sso-div" v-if="ssoProviders.length > 0">
        <el-divider>其他登录方式</el-divider>
        <div class="sso-div__list">
          <el-button
            v-for="provider in ssoProviders"
            :key="provider.providerId"
            class="sso-btn"
            plain
            @click="ssoLogin(provider)"
            >{{ provider.providerName || provider.providerId }}</el-button
          >
        </div>
      </div>

      <div class="login-card__version">
        版本:{{ consoleVersion }} · 便捷一站式 Devops 平台
      </div>
    </div>
  </div>
</template>
<script>
import userApi from '../../http/User'
import systemApi from '../../http/System'
import resourceApi from '../../http/Resource'
import ssoApi from '../../http/Sso'
import { resetAuthRedirect, apiBase } from '../../lib/http'
import imageLogo from '../../assets/windy.png'
import cookies from 'js-cookie'
export default {
  data() {
    return {
      loginForm: {},
      windyImage: imageLogo,
      consoleVersion: '',
      isLoading: false,
      ssoProviders: []
    }
  },
  methods: {
    getSystemVersion() {
      systemApi.getSystemVersion().then((res) => {
        this.consoleVersion = res.data.consoleVersion
      })
    },
    getSsoProviders() {
      ssoApi
        .getProviders()
        .then((res) => {
          this.ssoProviders = res.data || []
        })
        .catch(() => {
          this.ssoProviders = []
        })
    },
    ssoLogin(provider) {
      // 直接跳后端授权接口，由后端生成 state 并 302 到认证中心
      window.location.href =
        apiBase() + '/v1/devops/sso/' + provider.providerId + '/authorize'
    },
    getUserMenus(callback) {
      resourceApi.getUserMenuList().then((res) => {
        let array = []
        res.data.forEach((element) => {
          array.push(element.content)
        })

        this.$store.commit('UPDATE_RBAC_LIST', array)
        callback()
      })
    },
    login() {
      this.isLoading = true
      userApi.login(this.loginForm).then((res) => {
        if (res.data.token) {
          cookies.set('token', res.data.token, {
            path: '/',
            expires: 1 / 24,
          })
          if (res.data.passwordResetRequired) {
            // 密码由管理员重置或从明文升级，必须先改密
            this.isLoading = false
            this.$router.replace('/password-reset')
            return
          }
          this.redirectPage()
        }
        this.isLoading = false
      }).catch(()=>{
        this.isLoading = false
      })
    },
    redirectPage() {
      let redirect = this.$route.query.redirect
      let path = '/'
      if (
        typeof redirect == 'string' &&
        redirect.startsWith('/') &&
        !redirect.startsWith('//')
      ) {
        path = redirect
      }
      this.$store.commit('UPDATE_SERVICE_ID', '')
      this.getUserMenus(() => {
        this.$router.replace(path)
      })
    },
  },
  created() {
    resetAuthRedirect()
    let cookie = cookies.get('token')
    if (cookie) {
      this.redirectPage()
    }
    this.getSystemVersion()
    this.getSsoProviders()
  },
}
</script>
<style lang="less" scoped>
.login-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  gap: 64px;
  padding: 48px 64px;
  overflow: hidden;
  background-color: var(--wd-bg);
  /* 极光渐变与 body 一致，再叠一层 44px 细网格；网格线与光晕颜色随主题切换 */
  background-image: linear-gradient(var(--wd-grid-line) 1px, transparent 1px),
    linear-gradient(90deg, var(--wd-grid-line) 1px, transparent 1px),
    radial-gradient(1100px 520px at 12% -8%, var(--wd-glow-1), transparent 62%),
    radial-gradient(900px 480px at 88% -6%, var(--wd-glow-2), transparent 58%),
    radial-gradient(700px 420px at 50% 110%, var(--wd-glow-3), transparent 60%);
  background-size: 44px 44px, 44px 44px, auto, auto, auto;
  background-repeat: repeat, repeat, no-repeat, no-repeat, no-repeat;
}

/* ------------------------------------------------------------ 左栏品牌区 */
.login-brand {
  flex: 1;
  min-width: 0;
  padding-left: var(--wd-s5);
}

.login-brand__logo {
  width: 120px;
  height: 120px;
  background: url('../../assets/windy-white.png') no-repeat center center / contain;
}

.login-brand__title {
  margin: var(--wd-s5) 0 0;
  font-size: 32px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--wd-text-1);
}

.login-brand__subtitle {
  margin: var(--wd-s2) 0 0;
  font-size: 15px;
  color: var(--wd-text-2);
}

.login-brand__points {
  margin: var(--wd-s6) 0 0;
  padding: 0;
  list-style: none;

  li {
    position: relative;
    padding-left: 18px;
    margin-bottom: var(--wd-s3);
    font-size: 14px;
    color: var(--wd-text-2);

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 9px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--wd-brand-cyan);
      box-shadow: 0 0 10px var(--wd-brand-glow);
    }
  }
}

/* ---------------------------------------------------------- 右栏玻璃卡片 */
.login-card {
  position: relative;
  flex-shrink: 0;
  width: 420px;
  margin: auto;
  padding: 40px 36px 56px;
  border-radius: 20px;
  background: var(--wd-glass);
  backdrop-filter: blur(20px);
  border: 1px solid var(--wd-glass-border);
  box-shadow: var(--wd-shadow-pop);
}

.login-card__logo {
  width: 72px;
  height: 72px;
  margin: 0 auto var(--wd-s4);
  background: url('../../assets/windy-white.png') no-repeat center center / contain;
}

.login-card__title {
  margin: 0;
  text-align: center;
  font-size: 18px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.login-card__subtitle {
  margin: 6px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--wd-text-3);
}

.login-form {
  margin-top: var(--wd-s5);

  ::v-deep .el-form-item {
    margin-bottom: 18px;
  }
}

.login-btn {
  width: 100%;
  height: 42px;
  letter-spacing: 0.05em;
  font-size: 14px;
}

.sso-div {
  margin-top: var(--wd-s1);
  text-align: center;

  ::v-deep .el-divider--horizontal {
    margin: var(--wd-s5) 0 var(--wd-s4);
  }
}

.sso-div__list {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--wd-s2);
}

.sso-btn {
  margin: 0;
}

.login-card__version {
  position: absolute;
  left: 0;
  right: 0;
  bottom: var(--wd-s4);
  text-align: center;
  font-size: 11px;
  color: var(--wd-text-3);
}

@media (max-width: 1100px) {
  .login-page {
    padding: 32px 0;
  }

  .login-brand {
    display: none;
  }

  .login-card {
    width: 100%;
    max-width: 420px;
    margin: auto var(--wd-s5);
  }
}
</style>

<style lang="less">
/*
 * 亮色主题下换成深色 logo，避免白鲸鱼融进白底。
 * 必须写在非 scoped 块里：scoped 块里的
 * `:global(html[data-theme$='-light']) .login-brand__logo` 会被 vue-loader
 * 编译成只剩 `html[data-theme$='-light']`（后代选择器被吞掉），
 * 结果整张 logo 会以原始尺寸平铺到 <html> 上，刷新首屏闪一下大图。
 */
html[data-theme$='-light'] .login-brand__logo,
html[data-theme$='-light'] .login-card__logo {
  background-image: url('../../assets/windy.png');
}
</style>
