<template>
  <div class="page-header">
    <div class="page-header__main">
      <div class="page-header__title-row">
        <h1 class="page-header__title">{{ title }}</h1>
        <slot name="title-extra"></slot>
      </div>
      <p v-if="description" class="page-header__desc">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="page-header__actions">
      <slot name="actions"></slot>
    </div>
  </div>
</template>

<script>
export default {
  name: 'PageHeader',
  props: {
    title: { type: String, required: true },
    description: { type: String, default: '' },
  },
}
</script>

<style lang="less" scoped>
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--wd-s4);
}

.page-header__title-row {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
}

.page-header__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.2px;
  color: var(--wd-text-1);
}

.page-header__desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--wd-text-3);
}

.page-header__actions {
  display: flex;
  gap: var(--wd-s2);
  flex-shrink: 0;
}
</style>
