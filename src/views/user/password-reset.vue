<template>
  <div class="reset-page">
    <div class="reset-card">
      <div class="reset-card__logo"></div>
      <h2 class="reset-card__title">修改登录密码</h2>
      <p class="reset-card__subtitle">
        当前账号密码已被重置，请先修改密码后再继续使用 Windy。
      </p>

      <div v-if="userName" class="reset-user">
        <i class="el-icon-user"></i>
        <span>当前账号</span>
        <span class="reset-user__name">{{ userName }}</span>
      </div>

      <el-form
        :model="resetForm"
        :rules="resetRules"
        ref="resetForm"
        size="large"
        class="reset-form"
        @submit.native.prevent
      >
        <el-form-item prop="oldPassword">
          <el-input
            v-model="resetForm.oldPassword"
            show-password
            autocomplete="off"
            placeholder="请输入当前登录使用的密码"
            prefix-icon="el-icon-lock"
          ></el-input>
        </el-form-item>
        <el-form-item prop="newPassword">
          <el-input
            v-model="resetForm.newPassword"
            show-password
            autocomplete="off"
            placeholder="新密码（8 位以上，含大小写字母、数字、特殊字符中 3 类）"
            prefix-icon="el-icon-key"
          ></el-input>
        </el-form-item>
        <el-form-item prop="confirmPassword">
          <el-input
            v-model="resetForm.confirmPassword"
            show-password
            autocomplete="off"
            placeholder="再次输入新密码"
            prefix-icon="el-icon-key"
            @keyup.enter.native="submit"
          ></el-input>
        </el-form-item>
      </el-form>

      <el-button
        class="reset-btn"
        type="primary"
        :loading="isLoading"
        @click="submit"
        >确认修改</el-button
      >
    </div>
  </div>
</template>
<script>
import userApi from '../../http/User'
import { clearSession } from '../../lib/http'
export default {
  data() {
    const validateStrength = (rule, value, callback) => {
      if (!value) {
        callback(new Error('请输入新密码'))
        return
      }
      if (value.length < 8 || value.length > 64) {
        callback(new Error('密码长度需为 8~64 位'))
        return
      }
      let classes = 0
      if (/[A-Z]/.test(value)) classes++
      if (/[a-z]/.test(value)) classes++
      if (/[0-9]/.test(value)) classes++
      if (/[^A-Za-z0-9]/.test(value)) classes++
      if (classes < 3) {
        callback(
          new Error('密码需包含大写字母、小写字母、数字、特殊字符中的至少 3 类')
        )
        return
      }
      callback()
    }
    const validateConfirm = (rule, value, callback) => {
      if (value !== this.resetForm.newPassword) {
        callback(new Error('两次输入的新密码不一致'))
        return
      }
      callback()
    }
    return {
      userForm: {},
      userName: '',
      isLoading: false,
      resetForm: {},
      resetRules: {
        oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
        newPassword: [
          { required: true, message: '请输入新密码', trigger: 'blur' },
          { validator: validateStrength, trigger: 'blur' },
        ],
        confirmPassword: [
          { required: true, message: '请再次输入新密码', trigger: 'blur' },
          { validator: validateConfirm, trigger: 'blur' },
        ],
      },
    }
  },
  methods: {
    getUserInfo() {
      userApi.getUserDetail().then((res) => {
        this.userForm = res.data || {}
        this.userName = this.userForm.userName
      })
    },
    submit() {
      this.$refs.resetForm.validate((valid) => {
        if (!valid) {
          return false
        }
        this.isLoading = true
        userApi
          .updatePassword({
            userId: this.userForm.userId,
            oldPassword: this.resetForm.oldPassword,
            newPassword: this.resetForm.newPassword,
          })
          .then((res) => {
            this.isLoading = false
            if (!res.data) {
              this.$notify.error('修改密码失败')
              return
            }
            // 后端会吊销当前会话，改完密码必须重新登录
            clearSession()
            this.$notify.success('修改密码成功，请使用新密码重新登录')
            this.$router.replace('/login')
          })
          .catch(() => {
            this.isLoading = false
          })
      })
    },
  },
  created() {
    this.getUserInfo()
  },
}
</script>
<style lang="less" scoped>
.reset-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
  overflow: hidden;
  background-color: var(--wd-bg);
  /* 与登录页一致的极光渐变 + 44px 细网格，颜色随主题切换 */
  background-image: linear-gradient(var(--wd-grid-line) 1px, transparent 1px),
    linear-gradient(90deg, var(--wd-grid-line) 1px, transparent 1px),
    radial-gradient(1100px 520px at 12% -8%, var(--wd-glow-1), transparent 62%),
    radial-gradient(900px 480px at 88% -6%, var(--wd-glow-2), transparent 58%),
    radial-gradient(700px 420px at 50% 110%, var(--wd-glow-3), transparent 60%);
  background-size: 44px 44px, 44px 44px, auto, auto, auto;
  background-repeat: repeat, repeat, no-repeat, no-repeat, no-repeat;
}

.reset-card {
  width: 420px;
  max-width: 100%;
  padding: 40px 36px;
  border-radius: 20px;
  background: var(--wd-glass);
  backdrop-filter: blur(20px);
  border: 1px solid var(--wd-glass-border);
  box-shadow: var(--wd-shadow-pop);
}

.reset-card__logo {
  width: 64px;
  height: 64px;
  margin: 0 auto var(--wd-s4);
  background: url('../../assets/windy-white.png') no-repeat center center / contain;
}

.reset-card__title {
  margin: 0;
  text-align: center;
  font-size: 18px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.reset-card__subtitle {
  margin: 8px 0 0;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.reset-user {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: var(--wd-s4);
  padding: 8px var(--wd-s3);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-overlay);
  font-size: 13px;
  color: var(--wd-text-3);

  i {
    color: var(--wd-text-3);
  }
}

.reset-user__name {
  color: var(--wd-text-1);
  font-weight: 500;
}

.reset-form {
  margin-top: var(--wd-s4);

  ::v-deep .el-form-item {
    margin-bottom: 18px;
  }
}

.reset-btn {
  width: 100%;
  height: 42px;
  margin-top: var(--wd-s2);
  letter-spacing: 0.05em;
  font-size: 14px;
}
</style>

<style lang="less">
/* 亮色主题换成深色 logo，与登录页保持一致；
   必须写在非 scoped 块里，scoped 块里的 :global 后代选择器会被编译丢弃 */
html[data-theme$='-light'] .reset-card__logo {
  background-image: url('../../assets/windy.png');
}
</style>
