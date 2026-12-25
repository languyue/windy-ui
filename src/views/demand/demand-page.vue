<template>
  <div class="demand-page">
    <header class="demand-page__bar">
      <div class="demand-page__brand">
        <span class="demand-page__dot" />
        <span class="demand-page__name">Windy</span>
        <span class="demand-page__crumb">需求详情</span>
      </div>
      <el-button size="mini" icon="el-icon-back" @click="back"
        >返回工作台</el-button
      >
    </header>
    <main class="demand-page__body">
      <detail :demand="$route.params.id" standalone @close="back" />
    </main>
  </div>
</template>
<script>
import detail from './detail.vue'
export default {
  name: 'DemandPage',
  components: { detail },
  methods: {
    back() {
      // 新窗口从外部打开时没有站内历史，直接回工作台
      if (window.history.length > 1) {
        this.$router.back()
        return
      }
      this.$router.push('/workbench')
    },
  },
}
</script>
<style lang="less" scoped>
.demand-page {
  min-height: 100vh;
  background: var(--wd-bg);
  color: var(--wd-text-1);
}

.demand-page__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 var(--wd-s5);
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}

.demand-page__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--wd-s2);
}

.demand-page__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
}

.demand-page__name {
  font-size: 13px;
  font-weight: 600;
}

.demand-page__crumb {
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.demand-page__body {
  max-width: 1280px;
  margin: 0 auto;
  padding: var(--wd-s5);
}
</style>
