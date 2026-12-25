<template>
  <div class="no-permission">
    <i class="el-icon-lock no-permission__icon" />
    <p class="no-permission__title">当前用户没有权限</p>
    <p class="no-permission__desc">
      登录态可能已过期，或当前账号未被授予该菜单权限，请重新登录或联系管理员分配角色。
    </p>
    <div class="no-permission__actions">
      <el-button type="primary" size="small" @click="relogin"
        >重新登录</el-button
      >
      <el-button size="small" @click="goBack">返回上一页</el-button>
    </div>
  </div>
</template>

<script>
export default {
  methods: {
    relogin() {
      this.$router.replace({
        path: '/login',
        query: { redirect: '/workbench' },
      })
    },
    goBack() {
      if (window.history.length > 1) {
        this.$router.back()
      } else {
        this.$router.replace('/login')
      }
    },
  },
}
</script>

<style lang="less" scoped>
.no-permission {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--wd-s2);
  padding: var(--wd-s6) var(--wd-s5);
  background: var(--wd-bg);
}

.no-permission__icon {
  font-size: 32px;
  color: var(--wd-text-3);
}

.no-permission__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.no-permission__desc {
  margin: 0;
  max-width: 420px;
  font-size: 12.5px;
  line-height: 1.7;
  text-align: center;
  color: var(--wd-text-3);
}

.no-permission__actions {
  margin-top: var(--wd-s3);
  display: flex;
  gap: var(--wd-s2);
}
</style>
