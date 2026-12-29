<template>
  <section class="data-card" :class="{ 'is-flush': flush }">
    <header v-if="title || $slots.header || $slots.actions" class="data-card__head">
      <div class="data-card__title-wrap">
        <slot name="header">
          <span class="data-card__title">{{ title }}</span>
          <span v-if="subtitle" class="data-card__subtitle">{{ subtitle }}</span>
        </slot>
      </div>
      <div v-if="$slots.actions" class="data-card__actions">
        <slot name="actions"></slot>
      </div>
    </header>
    <div class="data-card__body"><slot></slot></div>
  </section>
</template>

<script>
export default {
  name: 'DataCard',
  props: {
    title: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    // flush: 内容贴边（表格类），body 不加内边距
    flush: { type: Boolean, default: false },
  },
}
</script>

<style lang="less" scoped>
.data-card {
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  box-shadow: var(--wd-shadow);
  overflow: hidden;
}

.data-card__head {
  height: 52px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--wd-border);
}

.data-card__title-wrap {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  min-width: 0;
}

.data-card__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.data-card__subtitle {
  font-size: 12px;
  color: var(--wd-text-3);
}

.data-card__actions {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}

.data-card__body {
  padding: 20px;
}

.is-flush .data-card__body {
  padding: 0;
}

/* 卡片底色是 --wd-surface，内部表格的固定列必须同色，
   否则操作列会露出一块 --wd-bg 底色，与同行普通单元格对不上 */
.data-card ::v-deep .el-table__fixed-body-wrapper .el-table__body td.el-table__cell,
.data-card ::v-deep .el-table__fixed-right .el-table__fixed-body-wrapper .el-table__body td.el-table__cell {
  background-color: var(--wd-surface);
}
</style>
