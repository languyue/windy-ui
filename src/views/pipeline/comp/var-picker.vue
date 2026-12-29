<template>
  <el-dropdown trigger="click" class="var-picker" @command="onPick">
    <span class="vp-trigger" title="插入环境变量引用">
      <span class="vp-glyph">${}</span>
    </span>
    <el-dropdown-menu slot="dropdown">
      <el-dropdown-item v-if="!vars.length" disabled>
        当前环境暂无变量
      </el-dropdown-item>
      <el-dropdown-item v-for="item in vars" :key="item.key" :command="item.key">
        <span class="vp-item">
          <code>{{ item.key }}</code>
          <i v-if="item.secret" class="el-icon-lock"></i>
        </span>
      </el-dropdown-item>
    </el-dropdown-menu>
  </el-dropdown>
</template>

<script>
export default {
  name: 'VarPicker',
  props: {
    // 当前环境变量列表 [{ key, secret, ... }]
    vars: {
      type: Array,
      default: () => [],
    },
  },
  methods: {
    onPick(key) {
      this.$emit('pick', key)
    },
  },
}
</script>

<style scoped>
.var-picker {
  flex: none;
}
.vp-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  cursor: pointer;
  transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}
.vp-trigger:hover {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
}
.vp-glyph {
  line-height: 1;
}
.vp-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.vp-item code {
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
}
.vp-item i {
  font-size: 10px;
  color: var(--wd-warning);
}
</style>
