<template>
  <div class="login-page" ref="page">
    <!-- 背景层：极光光球 / 星点 / 透视地网 / 鼠标聚光 -->
    <div class="login-bg" aria-hidden="true">
      <div class="login-bg__grid"></div>
      <div class="login-bg__orb login-bg__orb--1"></div>
      <div class="login-bg__orb login-bg__orb--2"></div>
      <div class="login-bg__orb login-bg__orb--3"></div>
      <div class="login-bg__beam"></div>
      <div class="login-bg__stars"></div>
      <div class="login-bg__floor"></div>
      <div class="login-bg__spot"></div>
    </div>

    <!-- 顶部 HUD -->
    <header class="login-topbar">
      <div class="login-topbar__brand">
        <span class="login-topbar__mark" aria-hidden="true"></span>
        <span class="login-topbar__name">WINDY</span>
        <span class="login-topbar__tag">DEVOPS PLATFORM</span>
      </div>
      <div class="login-topbar__right">
        <span class="login-topbar__edition" v-if="consoleVersion">
          <i></i>v{{ consoleVersion }}
        </span>
      </div>
    </header>

    <main class="login-shell">
      <!-- 左侧 Hero -->
      <section class="login-hero">
        <p class="login-hero__kicker">WINDY · NEXT-GEN DEVOPS</p>
        <h1 class="login-hero__title">
          BUILD FASTER.
          <span class="login-hero__title-grad">SHIP SAFER.</span>
        </h1>
        <p class="login-hero__desc">
          一站式 DevOps 平台，连接需求、代码、流水线、测试与多环境发布，让每一次交付都清晰可见。
        </p>

        <!-- 流水线状态控制台（装饰） -->
        <div class="login-console">
          <div class="login-console__head">
            <span class="login-console__dots"><i></i><i></i><i></i></span>
            <span class="login-console__title"
              >deploy · windy-web → production</span
            >
            <span class="login-console__live"><i></i>RUNNING</span>
          </div>
          <div class="login-console__body">
            <div class="login-step is-done">
              <span class="login-step__dot"><i class="el-icon-check"></i></span>
              <span>需求评审</span>
              <em>passed</em>
            </div>
            <div class="login-step is-done">
              <span class="login-step__dot"><i class="el-icon-check"></i></span>
              <span>构建制品</span>
              <em>#1284 · 1.2s</em>
            </div>
            <div class="login-step is-active">
              <span class="login-step__dot"><i class="el-icon-loading"></i></span>
              <span>单元测试</span>
              <em>running…</em>
            </div>
            <div class="login-step is-pending">
              <span class="login-step__dot"></span>
              <span>生产发布</span>
              <em>queued</em>
            </div>
            <div class="login-console__bar"><i></i></div>
          </div>
        </div>
      </section>

      <!-- 右侧登录卡片 -->
      <section class="login-card">
        <div class="login-card__inner">
          <div class="login-card__logo" aria-hidden="true"></div>
          <p class="login-card__eyebrow">SECURE ACCESS</p>
          <h2 class="login-card__title">欢迎回来</h2>
          <p class="login-card__subtitle">
            登录你的 Windy 账号，继续掌控研发全链路
          </p>

          <el-form
            v-if="!mfaRequired && localLoginEnabled"
            size="large"
            label-position="top"
            class="login-form"
            :model="loginForm"
            @submit.native.prevent
          >
            <el-form-item prop="userName" label="用户名">
              <el-input
                v-model="loginForm.userName"
                placeholder="请输入用户名"
                prefix-icon="el-icon-user"
                autocomplete="username"
              ></el-input>
            </el-form-item>
            <el-form-item prop="password" label="密码">
              <el-input
                v-model="loginForm.password"
                show-password
                placeholder="请输入密码"
                prefix-icon="el-icon-lock"
                autocomplete="current-password"
                @keyup.enter.native="login"
              ></el-input>
            </el-form-item>
            <div class="login-options">
              <el-checkbox v-model="rememberMe"
                >记住我（30 天免登录）</el-checkbox
              >
              <button type="button" class="login-forgot" @click="openForgot">
                忘记密码？
              </button>
            </div>
          </el-form>

          <!-- 两步验证：账号密码校验通过后输入 TOTP 验证码 -->
          <div v-if="mfaRequired" class="login-mfa">
            <el-form
              size="large"
              label-position="top"
              class="login-form"
              @submit.native.prevent
            >
              <el-form-item label="两步验证码">
                <el-input
                  v-model="mfaCode"
                  maxlength="6"
                  placeholder="请输入认证器中的 6 位验证码"
                  prefix-icon="el-icon-mobile-phone"
                  autocomplete="one-time-code"
                  @keyup.enter.native="submitMfa"
                ></el-input>
              </el-form-item>
            </el-form>
            <p class="login-mfa__tip">
              账号密码校验已通过，请打开两步验证认证器输入当前 6 位动态验证码完成登录
            </p>
            <el-button
              class="login-btn"
              @click="submitMfa"
              :loading="isLoading"
              type="primary"
              >验证并登录</el-button
            >
            <div class="login-mfa__back">
              <button type="button" class="login-forgot" @click="cancelMfa">
                返回重新登录
              </button>
            </div>
          </div>

          <el-button
            v-if="!mfaRequired && localLoginEnabled"
            class="login-btn"
            @click="login"
            :loading="isLoading"
            type="primary"
            >登录</el-button
          >

          <div
            v-if="!mfaRequired && !localLoginEnabled && ssoProviders.length === 0"
            class="login-disabled-tip"
          >
            当前已启用仅 SSO 登录，请联系管理员配置单点登录或关闭该开关
          </div>

          <div class="login-sso" v-if="!mfaRequired && ssoProviders.length > 0">
            <div class="login-divider">
              <span>{{ localLoginEnabled ? '其他登录方式' : 'SSO 登录' }}</span>
            </div>
            <div class="login-sso__list">
              <el-button
                v-for="provider in ssoProviders"
                :key="provider.providerId"
                class="login-sso__btn"
                plain
                @click="ssoLogin(provider)"
              >
                <span class="login-sso__label">
                  <i class="el-icon-link"></i>
                  {{ provider.providerName || provider.providerId }}
                </span>
              </el-button>
            </div>
          </div>

          <div class="login-card__footer">
            <span>便捷一站式 DevOps 平台</span>
          </div>
        </div>
      </section>
    </main>

    <!-- 忘记密码：提交自助找回申请，由管理员核实并重置 -->
    <el-dialog
      title="忘记密码"
      width="420px"
      custom-class="forgot-dialog"
      :visible.sync="forgotVisible"
      :close-on-click-modal="false"
      @close="closeForgot"
    >
      <p class="forgot-tip">
        提交后由管理员核实并为你重置密码，管理员将线下告知临时密码；临时密码仅能使用一次，首次登录后需立即修改密码。
      </p>
      <el-form
        :model="forgotForm"
        size="medium"
        label-position="top"
        @submit.native.prevent
      >
        <el-form-item label="用户名">
          <el-input
            v-model="forgotForm.userName"
            placeholder="请输入需要找回密码的用户名"
            prefix-icon="el-icon-user"
            autocomplete="username"
            @keyup.enter.native="submitForgot"
          ></el-input>
        </el-form-item>
      </el-form>
      <div slot="footer" class="forgot-footer">
        <el-button size="small" @click="forgotVisible = false">取消</el-button>
        <el-button
          size="small"
          type="primary"
          :loading="forgotSubmitting"
          @click="submitForgot"
          >提交申请</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>
<script>
import userApi from '../../http/User'
import systemApi from '../../http/System'
import resourceApi from '../../http/Resource'
import ssoApi from '../../http/Sso'
import { resetAuthRedirect, apiBase, saveSession } from '../../lib/http'
import cookies from 'js-cookie'
export default {
  data() {
    return {
      loginForm: {},
      consoleVersion: '',
      isLoading: false,
      ssoProviders: [],
      localLoginEnabled: true,
      rememberMe: false,
      mfaRequired: false,
      mfaToken: '',
      mfaCode: '',
      forgotVisible: false,
      forgotSubmitting: false,
      forgotForm: { userName: '' },
    }
  },
  mounted() {
    window.addEventListener('mousemove', this.handleSpotlight, {
      passive: true,
    })
  },
  beforeDestroy() {
    window.removeEventListener('mousemove', this.handleSpotlight)
    if (this.spotRaf) {
      cancelAnimationFrame(this.spotRaf)
      this.spotRaf = 0
    }
  },
  methods: {
    // 鼠标聚光灯：按帧合并 mousemove，写入 CSS 变量驱动背景光斑
    handleSpotlight(e) {
      if (this.spotRaf) return
      this.spotRaf = requestAnimationFrame(() => {
        this.spotRaf = 0
        const page = this.$refs.page
        if (!page) return
        const rect = page.getBoundingClientRect()
        page.style.setProperty('--mx', e.clientX - rect.left + 'px')
        page.style.setProperty('--my', e.clientY - rect.top + 'px')
      })
    },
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
    getLoginOptions() {
      ssoApi
        .getLoginOptions()
        .then((res) => {
          const data = res.data || {}
          this.localLoginEnabled = data.localLoginEnabled !== false
        })
        .catch(() => {
          this.localLoginEnabled = true
        })
    },
    ssoLogin(provider) {
      // 直接跳后端授权接口，由后端生成 state 并 302 到认证中心
      window.location.href =
        apiBase() + '/v1/devops/sso/' + provider.providerId + '/authorize'
    },
    getUserMenus(callback) {
      resourceApi
        .getUserMenuList()
        .then((res) => {
          const array = (res.data || []).map((element) => element.content)
          this.$store.commit('UPDATE_RBAC_LIST', array)
          this.$store.commit('UPDATE_RBAC_LOADED', true)
          callback()
        })
        .catch(() => {
          // 拉取失败也进入后续页面，由路由守卫重新拉取/裁决
          this.$store.commit('UPDATE_RBAC_LIST', [])
          this.$store.commit('UPDATE_RBAC_LOADED', false)
          callback()
        })
    },
    handleLoginResult(data) {
      if (!data) {
        this.isLoading = false
        return
      }
      if (data.mfaRequired) {
        this.mfaRequired = true
        this.mfaToken = data.mfaToken || ''
        this.mfaCode = ''
        this.isLoading = false
        return
      }
      if (data.token) {
        saveSession(data)
        if (data.passwordResetRequired) {
          // 密码由管理员重置或已过期，必须先改密
          this.isLoading = false
          this.$router.replace('/password-reset')
          return
        }
        this.redirectPage()
      }
      this.isLoading = false
    },
    login() {
      if (!this.localLoginEnabled) {
        return
      }
      this.isLoading = true
      const payload = Object.assign({}, this.loginForm, {
        rememberMe: this.rememberMe,
      })
      userApi
        .login(payload)
        .then((res) => {
          this.handleLoginResult(res.data)
        })
        .catch(() => {
          this.isLoading = false
        })
    },
    submitMfa() {
      const code = (this.mfaCode || '').trim()
      if (!/^\d{6}$/.test(code)) {
        this.$notify.warning('请输入 6 位数字验证码')
        return
      }
      this.isLoading = true
      userApi
        .loginWithMfa({ mfaToken: this.mfaToken, code: code })
        .then((res) => {
          this.handleLoginResult(res.data)
        })
        .catch(() => {
          this.isLoading = false
        })
    },
    cancelMfa() {
      this.mfaRequired = false
      this.mfaToken = ''
      this.mfaCode = ''
      this.isLoading = false
    },
    openForgot() {
      this.forgotForm = { userName: (this.loginForm.userName || '').trim() }
      this.forgotVisible = true
    },
    closeForgot() {
      this.forgotSubmitting = false
      this.forgotForm = { userName: '' }
    },
    submitForgot() {
      const userName = (this.forgotForm.userName || '').trim()
      if (!userName) {
        this.$notify.warning('请输入用户名')
        return
      }
      this.forgotSubmitting = true
      userApi
        .forgotPassword({ userName: userName })
        .then((res) => {
          this.forgotSubmitting = false
          const data = res.data || {}
          this.forgotVisible = false
          this.$notify.success({
            title: '已提交',
            message:
              data.message || '如账号存在，已提交管理员处理，请等待管理员联系或重置密码',
          })
        })
        .catch(() => {
          this.forgotSubmitting = false
        })
    },
    redirectPage() {
      let redirect = this.$route.query.redirect
      let path = '/workbench'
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
    this.getLoginOptions()
    this.getSsoProviders()
  },
}
</script>
<style lang="less" scoped>
.login-page {
  /* 登录页固定深色赛博配色：在根节点重定义令牌，
     即使全局当前是亮色主题，内部 Element 组件也按深色取色 */
  --wd-bg: #040812;
  --wd-surface: #0b1528;
  --wd-surface-2: rgba(11, 23, 44, 0.78);
  --wd-surface-3: #16284a;
  --wd-glass: rgba(10, 20, 40, 0.55);
  --wd-glass-border: rgba(110, 165, 255, 0.16);
  --wd-border: rgba(92, 137, 214, 0.16);
  --wd-border-strong: rgba(104, 156, 240, 0.3);
  --wd-brand: #3b82f6;
  --wd-brand-hover: #60a5fa;
  --wd-brand-deep: #2563eb;
  --wd-brand-cyan: #22d3ee;
  --wd-brand-soft: rgba(59, 130, 246, 0.16);
  --wd-brand-glow: rgba(56, 189, 248, 0.42);
  --wd-brand-ring: rgba(56, 189, 248, 0.5);
  --wd-text-1: #eef4ff;
  --wd-text-2: #a9bad8;
  --wd-text-3: #6d83a8;
  --wd-overlay: rgba(255, 255, 255, 0.03);
  --wd-overlay-hover: rgba(255, 255, 255, 0.06);
  --wd-mask: rgba(4, 8, 18, 0.75);

  position: relative;
  min-height: 100vh;
  overflow: hidden;
  color: var(--wd-text-1);
  background: radial-gradient(1300px 780px at 68% 8%, #10234a 0%, transparent 58%),
    radial-gradient(900px 600px at 8% 92%, #0a1a38 0%, transparent 62%),
    #040812;
}

/* ------------------------------------------------------------ 背景特效层 */
.login-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

/* 顶部大面积细网格，径向渐隐 */
.login-bg__grid {
  position: absolute;
  inset: 0;
  background-image: linear-gradient(rgba(96, 165, 250, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(96, 165, 250, 0.1) 1px, transparent 1px);
  background-size: 48px 48px;
  -webkit-mask-image: radial-gradient(ellipse 72% 62% at 50% 30%, #000 10%, transparent 78%);
  mask-image: radial-gradient(ellipse 72% 62% at 50% 30%, #000 10%, transparent 78%);
  opacity: 0.55;
}

/* 极光光球：三团大范围模糊色块缓慢漂浮 */
.login-bg__orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(96px);
  opacity: 0.5;
  animation: login-float 16s ease-in-out infinite alternate;
}
.login-bg__orb--1 {
  width: 560px;
  height: 560px;
  left: -160px;
  top: -180px;
  background: rgba(37, 99, 235, 0.55);
}
.login-bg__orb--2 {
  width: 480px;
  height: 480px;
  right: -120px;
  top: 4%;
  background: rgba(34, 211, 238, 0.32);
  animation-delay: -5s;
}
.login-bg__orb--3 {
  width: 560px;
  height: 440px;
  left: 36%;
  bottom: -220px;
  background: rgba(124, 58, 237, 0.36);
  animation-delay: -10s;
}

/* 斜向光带 */
.login-bg__beam {
  position: absolute;
  top: -34%;
  left: 58%;
  width: 150px;
  height: 170%;
  background: linear-gradient(
    to bottom,
    transparent,
    rgba(56, 189, 248, 0.14),
    transparent
  );
  transform: rotate(28deg);
  filter: blur(8px);
  animation: login-beam 10s ease-in-out infinite alternate;
}

/* 星点：多层径向小点闪烁 */
.login-bg__stars {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(1.5px 1.5px at 8% 18%, rgba(255, 255, 255, 0.9), transparent 60%),
    radial-gradient(1px 1px at 17% 64%, rgba(125, 211, 252, 0.85), transparent 60%),
    radial-gradient(1.5px 1.5px at 26% 28%, rgba(255, 255, 255, 0.7), transparent 60%),
    radial-gradient(1px 1px at 34% 78%, rgba(167, 139, 250, 0.8), transparent 60%),
    radial-gradient(1.5px 1.5px at 44% 12%, rgba(255, 255, 255, 0.75), transparent 60%),
    radial-gradient(1px 1px at 52% 46%, rgba(125, 211, 252, 0.7), transparent 60%),
    radial-gradient(1.5px 1.5px at 61% 20%, rgba(255, 255, 255, 0.85), transparent 60%),
    radial-gradient(1px 1px at 68% 72%, rgba(255, 255, 255, 0.6), transparent 60%),
    radial-gradient(1.5px 1.5px at 76% 34%, rgba(125, 211, 252, 0.8), transparent 60%),
    radial-gradient(1px 1px at 84% 58%, rgba(255, 255, 255, 0.75), transparent 60%),
    radial-gradient(1.5px 1.5px at 91% 16%, rgba(167, 139, 250, 0.8), transparent 60%),
    radial-gradient(1px 1px at 95% 82%, rgba(255, 255, 255, 0.65), transparent 60%);
  opacity: 0.6;
  animation: login-twinkle 5s ease-in-out infinite alternate;
}

/* 底部透视赛博地网，持续向前滚动 */
.login-bg__floor {
  position: absolute;
  left: -30%;
  right: -30%;
  bottom: -14vh;
  height: 54vh;
  background-image: linear-gradient(rgba(56, 189, 248, 0.3) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.3) 1px, transparent 1px);
  background-size: 64px 64px;
  transform: perspective(520px) rotateX(64deg);
  transform-origin: center top;
  -webkit-mask-image: linear-gradient(to top, transparent, #000 68%);
  mask-image: linear-gradient(to top, transparent, #000 68%);
  opacity: 0.4;
  animation: login-floor 5s linear infinite;
}

/* 鼠标聚光灯，--mx/--my 由 JS 实时写入 */
.login-bg__spot {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    560px circle at var(--mx, 50%) var(--my, 38%),
    rgba(56, 189, 248, 0.1),
    transparent 68%
  );
}

/* ---------------------------------------------------------------- 顶部 HUD */
.login-topbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 40px;
  animation: login-rise 0.5s ease both;
}

.login-topbar__brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.login-topbar__mark {
  width: 38px;
  height: 33px;
  background: url('../../assets/windy-mark-white.png') no-repeat center center /
    contain;
}

.login-topbar__name {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.2em;
  color: #fff;
}

.login-topbar__tag {
  padding-left: 10px;
  border-left: 1px solid rgba(104, 156, 240, 0.3);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: #6d83a8;
}

.login-topbar__right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.login-topbar__edition {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 12px;
  border: 1px solid rgba(34, 211, 238, 0.35);
  border-radius: 999px;
  background: rgba(34, 211, 238, 0.08);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: #67e8f9;

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #22d3ee;
    box-shadow: 0 0 10px #22d3ee;
    animation: login-blink 1.6s ease-in-out infinite;
  }
}

/* ---------------------------------------------------------------- 页面主体 */
.login-shell {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 64px;
  width: 100%;
  max-width: 1180px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 96px 48px 56px;
}

/* ---------------------------------------------------------------- 左侧 Hero */
.login-hero {
  flex: 1;
  min-width: 0;
  max-width: 600px;
}

.login-hero__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  letter-spacing: 0.22em;
  color: #7dd3fc;
  animation: login-rise 0.5s ease 0.05s both;

  &::before {
    content: '';
    width: 28px;
    height: 1px;
    background: linear-gradient(90deg, transparent, #22d3ee);
  }
}

.login-hero__title {
  margin: 20px 0 0;
  font-size: 56px;
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.01em;
  color: #f4f8ff;
  animation: login-rise 0.55s ease 0.12s both;
}

.login-hero__title-grad {
  display: block;
  background: linear-gradient(100deg, #60a5fa 0%, #22d3ee 46%, #a78bfa 92%);
  background-size: 200% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 0 26px rgba(56, 189, 248, 0.35));
  animation: login-gradient-shift 6s ease-in-out infinite alternate;
}

.login-hero__desc {
  max-width: 480px;
  margin: 20px 0 0;
  font-size: 15px;
  line-height: 1.8;
  color: #9fb4d8;
  animation: login-rise 0.55s ease 0.2s both;
}

/* 流水线控制台 */
.login-console {
  max-width: 480px;
  margin-top: 34px;
  overflow: hidden;
  border: 1px solid rgba(96, 165, 250, 0.18);
  border-radius: 16px;
  background: linear-gradient(
    180deg,
    rgba(13, 25, 48, 0.74),
    rgba(7, 14, 28, 0.76)
  );
  backdrop-filter: blur(16px);
  box-shadow: 0 24px 60px -24px rgba(2, 8, 20, 0.9),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  animation: login-rise 0.6s ease 0.28s both;
}

.login-console__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(96, 165, 250, 0.12);
  background: rgba(255, 255, 255, 0.02);
}

.login-console__dots {
  display: inline-flex;
  gap: 6px;

  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  i:nth-child(1) {
    background: #fb7185;
  }
  i:nth-child(2) {
    background: #fbbf24;
  }
  i:nth-child(3) {
    background: #34d399;
  }
}

.login-console__title {
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  color: #8aa2c8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.login-console__live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  flex-shrink: 0;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #67e8f9;

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #22d3ee;
    box-shadow: 0 0 8px #22d3ee;
    animation: login-blink 1.4s ease-in-out infinite;
  }
}

.login-console__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px 16px;
}

.login-step {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  color: #b7c8e4;

  em {
    margin-left: auto;
    font-style: normal;
    font-family: var(--wd-font-mono);
    font-size: 11px;
    color: #6c82a6;
  }
}

.login-step__dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 1px solid rgba(96, 165, 250, 0.3);
  border-radius: 50%;
  background: rgba(59, 130, 246, 0.1);
  font-size: 10px;
  color: #60a5fa;
  flex-shrink: 0;
}

.login-step.is-done .login-step__dot {
  border-color: rgba(52, 211, 153, 0.45);
  background: rgba(52, 211, 153, 0.12);
  color: #34d399;
}

.login-step.is-active {
  color: #e6f6ff;

  em {
    color: #67e8f9;
  }

  .login-step__dot {
    border-color: #22d3ee;
    background: rgba(34, 211, 238, 0.12);
    color: #22d3ee;
    box-shadow: 0 0 12px rgba(34, 211, 238, 0.55);
    animation: login-pulse 1.4s ease-in-out infinite;
  }
}

.login-step.is-pending {
  opacity: 0.5;
}

.login-console__bar {
  height: 3px;
  margin-top: 4px;
  overflow: hidden;
  border-radius: 3px;
  background: rgba(96, 165, 250, 0.12);

  i {
    position: relative;
    display: block;
    width: 72%;
    height: 100%;
    overflow: hidden;
    border-radius: inherit;
    background: linear-gradient(90deg, #2563eb, #22d3ee);
  }

  i::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.75),
      transparent
    );
    transform: translateX(-100%);
    animation: login-shimmer 2.2s ease-in-out infinite;
  }
}

/* ---------------------------------------------------------------- 登录卡片 */
.login-card {
  position: relative;
  flex-shrink: 0;
  width: 420px;
  padding: 1px;
  overflow: hidden;
  border-radius: 22px;
  background: linear-gradient(
    165deg,
    rgba(96, 165, 250, 0.45),
    rgba(34, 211, 238, 0.12) 42%,
    rgba(96, 165, 250, 0.28)
  );
  box-shadow: 0 30px 90px -26px rgba(2, 8, 22, 0.95),
    0 0 90px -28px rgba(56, 189, 248, 0.6);
  animation: login-rise 0.6s ease 0.18s both;

  /* 旋转流光描边：超大 conic 渐变方块绕中心旋转，1px 边框处露出流光 */
  &::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: 900px;
    height: 900px;
    margin: -450px 0 0 -450px;
    background: conic-gradient(
      from 0deg,
      transparent 0deg,
      transparent 42deg,
      rgba(34, 211, 238, 0.95) 92deg,
      rgba(59, 130, 246, 0.9) 130deg,
      transparent 182deg,
      transparent 360deg
    );
    animation: login-spin 6s linear infinite;
    pointer-events: none;
  }
}

.login-card__inner {
  position: relative;
  z-index: 1;
  padding: 36px 34px 28px;
  border-radius: 21px;
  background: linear-gradient(
    180deg,
    rgba(13, 26, 52, 0.9),
    rgba(7, 14, 30, 0.94)
  );
  backdrop-filter: blur(22px);
}

.login-card__logo {
  display: none;
  width: 66px;
  height: 58px;
  margin: 0 auto 14px;
  background: url('../../assets/windy-white.png') no-repeat center center /
    contain;
}

.login-card__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: #67e8f9;

  &::before {
    content: '';
    width: 14px;
    height: 1px;
    background: linear-gradient(90deg, transparent, #22d3ee);
  }
}

.login-card__title {
  margin: 10px 0 0;
  font-size: 25px;
  font-weight: 600;
  line-height: 1.3;
  color: #f4f8ff;
}

.login-card__subtitle {
  margin: 8px 0 0;
  font-size: 13px;
  color: #8aa2c8;
}

.login-form {
  margin-top: 24px;
}

.login-form ::v-deep .el-form-item {
  margin-bottom: 16px;
}

.login-form ::v-deep .el-form-item__label {
  padding: 0 0 6px;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.04em;
  line-height: 1.4;
  color: #93a9cc;
}

.login-form ::v-deep .el-form-item .el-input__inner {
  height: 46px;
  line-height: 46px;
  padding-left: 40px;
  border-radius: 12px;
  border-color: rgba(96, 165, 250, 0.22);
  background: rgba(8, 17, 34, 0.72);
  color: #eef4ff;
  font-size: 14px;
  caret-color: #22d3ee;
  transition: border-color 0.2s ease, box-shadow 0.2s ease,
    background 0.2s ease;
}

.login-form ::v-deep .el-form-item .el-input__inner:hover {
  border-color: rgba(96, 165, 250, 0.42);
}

.login-form ::v-deep .el-form-item .el-input__inner:focus {
  border-color: #22d3ee;
  background: rgba(10, 22, 42, 0.9);
  box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.14),
    0 0 24px -4px rgba(34, 211, 238, 0.35);
}

.login-form ::v-deep .el-form-item .el-input__icon {
  line-height: 46px;
  color: #5f7aa3;
}

.login-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: -4px 0 4px;

  ::v-deep .el-checkbox__label {
    font-size: 12.5px;
    color: #8aa2c8;
  }

  ::v-deep .el-checkbox__inner {
    background: rgba(8, 17, 34, 0.72);
    border-color: rgba(96, 165, 250, 0.3);
  }

  ::v-deep .el-checkbox__input.is-checked .el-checkbox__inner {
    background: #3b82f6;
    border-color: #3b82f6;
  }

  ::v-deep .el-checkbox__input.is-checked + .el-checkbox__label {
    color: #b7c8e4;
  }
}

.login-forgot {
  padding: 0;
  border: 0;
  background: transparent;
  color: #7dd3fc;
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.16s ease;

  &:hover {
    color: #a5f3fc;
  }
}

.login-mfa {
  margin-top: 22px;
}

.login-mfa__tip {
  margin: -4px 0 14px;
  font-size: 12px;
  line-height: 1.7;
  color: #8aa2c8;
}

.login-mfa__back {
  margin-top: 14px;
  text-align: center;
}

.login-disabled-tip {
  margin-top: 22px;
  padding: 12px 14px;
  border: 1px dashed rgba(96, 165, 250, 0.28);
  border-radius: 12px;
  font-size: 12.5px;
  line-height: 1.6;
  color: #8aa2c8;
  text-align: center;
}

::v-deep .forgot-dialog {
  border: 1px solid rgba(110, 165, 255, 0.16);
  border-radius: 14px;
  background: #0b1528;

  .el-dialog__title {
    color: #eef4ff;
  }

  .el-dialog__headerbtn .el-dialog__close {
    color: #8aa2c8;
  }

  .forgot-tip {
    margin: 0 0 14px;
    font-size: 12.5px;
    line-height: 1.7;
    color: #8aa2c8;
  }

  .el-form-item__label {
    padding: 0 0 6px;
    font-size: 12px;
    color: #93a9cc;
  }

  .el-input__inner {
    border-color: rgba(96, 165, 250, 0.22);
    background: rgba(8, 17, 34, 0.72);
    color: #eef4ff;
  }

  .el-input__icon {
    color: #5f7aa3;
  }

  .forgot-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;

    .el-button + .el-button {
      margin-left: 0;
    }
  }
}

.login-card .login-btn {
  position: relative;
  width: 100%;
  height: 46px;
  margin-top: 6px;
  overflow: hidden;
  border: none;
  border-radius: 12px;
  background: linear-gradient(110deg, #2563eb, #3b82f6 40%, #22d3ee 100%);
  background-size: 200% 100%;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.18em;
  box-shadow: 0 10px 30px -10px rgba(56, 189, 248, 0.75),
    inset 0 1px 0 rgba(255, 255, 255, 0.28);
  animation: login-btn-flow 6s ease-in-out infinite alternate;
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  /* 周期性扫光 */
  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: -60%;
    width: 40%;
    height: 100%;
    background: linear-gradient(
      100deg,
      transparent,
      rgba(255, 255, 255, 0.45),
      transparent
    );
    transform: skewX(-18deg);
    animation: login-btn-sweep 3.4s ease-in-out infinite;
    pointer-events: none;
  }

  &:hover,
  &:focus {
    background: linear-gradient(110deg, #3b82f6, #38bdf8 45%, #67e8f9 100%);
    color: #fff;
    transform: translateY(-1px);
    box-shadow: 0 14px 36px -10px rgba(56, 189, 248, 0.9),
      inset 0 1px 0 rgba(255, 255, 255, 0.32);
  }

  &:active {
    transform: translateY(0);
  }
}

.login-sso {
  margin-top: 20px;
}

.login-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: #5f7aa3;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
  }

  &::before {
    background: linear-gradient(90deg, transparent, rgba(96, 165, 250, 0.28));
  }

  &::after {
    background: linear-gradient(90deg, rgba(96, 165, 250, 0.28), transparent);
  }
}

.login-sso__list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
}

.login-card .login-sso__btn {
  flex: 1 1 0;
  min-width: 120px;
  height: 38px;
  margin: 0;
  padding: 0 14px;
  border-color: rgba(96, 165, 250, 0.22);
  border-radius: 10px;
  background: rgba(15, 30, 56, 0.55);
  color: #b7c8e4;
  font-size: 13px;
  transition: border-color 0.18s ease, color 0.18s ease,
    box-shadow 0.18s ease, background 0.18s ease;

  &:hover,
  &:focus {
    border-color: rgba(34, 211, 238, 0.6);
    background: rgba(34, 211, 238, 0.08);
    color: #e6f6ff;
    box-shadow: 0 0 20px -6px rgba(34, 211, 238, 0.4);
  }
}

.login-sso__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  i {
    font-size: 14px;
  }
}

.login-card__footer {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid rgba(96, 165, 250, 0.12);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: #5f7aa3;
}

/* ---------------------------------------------------------------- 动画定义 */
@keyframes login-rise {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes login-float {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  50% {
    transform: translate3d(40px, 30px, 0) scale(1.08);
  }
  100% {
    transform: translate3d(-30px, 60px, 0) scale(0.96);
  }
}

@keyframes login-beam {
  from {
    transform: translateX(-120px) rotate(28deg);
    opacity: 0.5;
  }
  to {
    transform: translateX(140px) rotate(28deg);
    opacity: 1;
  }
}

@keyframes login-twinkle {
  from {
    opacity: 0.35;
  }
  to {
    opacity: 0.8;
  }
}

@keyframes login-floor {
  from {
    background-position: 0 0, 0 0;
  }
  to {
    background-position: 0 64px, 0 0;
  }
}

@keyframes login-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes login-gradient-shift {
  from {
    background-position: 0% 50%;
  }
  to {
    background-position: 100% 50%;
  }
}

@keyframes login-blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.25;
  }
}

@keyframes login-pulse {
  0%,
  100% {
    box-shadow: 0 0 10px rgba(34, 211, 238, 0.45);
  }
  50% {
    box-shadow: 0 0 18px rgba(34, 211, 238, 0.85);
  }
}

@keyframes login-shimmer {
  0% {
    transform: translateX(-100%);
  }
  60%,
  100% {
    transform: translateX(100%);
  }
}

@keyframes login-btn-flow {
  from {
    background-position: 0% 50%;
  }
  to {
    background-position: 100% 50%;
  }
}

@keyframes login-btn-sweep {
  0%,
  55% {
    left: -60%;
  }
  100% {
    left: 130%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-page *,
  .login-page *::before,
  .login-page *::after {
    animation: none !important;
    transition: none !important;
  }
}

/* ---------------------------------------------------------------- 响应式 */
@media (max-width: 1180px) {
  .login-shell {
    gap: 40px;
    padding-left: 36px;
    padding-right: 36px;
  }

  .login-hero__title {
    font-size: 46px;
  }
}

@media (max-width: 1024px) {
  .login-shell {
    justify-content: center;
  }

  .login-hero {
    display: none;
  }

  .login-topbar__tag {
    display: none;
  }

  .login-card {
    width: 100%;
    max-width: 420px;
  }

  .login-card__logo {
    display: block;
  }

  .login-card__eyebrow {
    display: flex;
    justify-content: center;
  }

  .login-card__title,
  .login-card__subtitle {
    text-align: center;
  }
}

@media (max-width: 480px) {
  .login-topbar {
    padding: 16px 16px;
  }

  .login-topbar__name {
    font-size: 13px;
  }

  .login-shell {
    padding: 88px 14px 24px;
  }

  .login-card__inner {
    padding: 28px 22px 22px;
  }
}

@media (max-height: 760px) and (min-width: 1025px) {
  .login-shell {
    padding-top: 84px;
    padding-bottom: 32px;
  }

  .login-hero__title {
    margin-top: 14px;
    font-size: 46px;
  }

  .login-hero__desc {
    margin-top: 14px;
  }

  .login-console {
    margin-top: 24px;
  }
}
</style>
