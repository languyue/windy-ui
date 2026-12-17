<template>
  <div class="assertion-table">
    <el-table :data="assertions" size="mini" style="width: 100%">
      <el-table-column label="断言" min-width="140">
        <template slot-scope="scope">
          <div class="assertion-name">{{ scope.row.label }}</div>
          <div class="assertion-key">{{ scope.row.key }}</div>
        </template>
      </el-table-column>
      <el-table-column label="判定" width="100">
        <template slot-scope="scope">
          <span class="operator-text">{{
            operatorLabel(scope.row.operator)
          }}</span>
        </template>
      </el-table-column>
      <el-table-column label="期望值" min-width="160">
        <template slot-scope="scope">
          <el-switch
            v-if="scope.row.valueType == 'boolean'"
            :value="displayValue(scope.row)"
            :disabled="!editable(scope.row)"
            @change="onChange(scope.row, $event)"
          >
          </el-switch>
          <el-input-number
            v-else-if="scope.row.valueType == 'integer'"
            :value="displayValue(scope.row)"
            :disabled="!editable(scope.row)"
            :controls="false"
            :min="rangeOf(scope.row).min"
            :max="rangeOf(scope.row).max"
            size="mini"
            style="width: 100%"
            @change="onChange(scope.row, $event)"
          >
          </el-input-number>
          <el-input
            v-else
            :value="displayValue(scope.row)"
            :disabled="!editable(scope.row)"
            size="mini"
            @change="onChange(scope.row, $event)"
          >
          </el-input>
        </template>
      </el-table-column>
      <el-table-column label="来源" width="90">
        <template slot-scope="scope">
          <el-tag v-if="hasOverride(scope.row)" size="mini" type="warning"
            >已覆盖</el-tag
          >
          <span v-else class="inherit-text">默认值</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90">
        <template slot-scope="scope">
          <el-button
            v-if="editable(scope.row) && hasOverride(scope.row)"
            type="text"
            size="mini"
            @click="resetToDefault(scope.row)"
            >恢复默认</el-button
          >
          <span v-else-if="!scope.row.showCompare" class="lock-text">
            <i class="el-icon-lock"></i> 固定校验
          </span>
        </template>
      </el-table-column>
    </el-table>
    <div v-if="!assertions.length" class="empty-tip">该执行器没有断言</div>
  </div>
</template>
<script>
import {
  hasOwn,
  operatorLabel,
  clearBinding,
  setBinding,
} from '../../../lib/pipeline-schema'

export default {
  name: 'AssertionTable',
  props: {
    // definition.assertions[]
    assertions: {
      type: Array,
      default: () => [],
    },
    // bindings.assertions，只放显式覆盖的键
    value: {
      type: Object,
      default: () => ({}),
    },
    editableAt: {
      type: String,
      default: 'stage',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  methods: {
    operatorLabel(operator) {
      return operatorLabel(operator)
    },
    hasOverride(item) {
      return hasOwn(this.value, item.key)
    },
    displayValue(item) {
      if (this.hasOverride(item)) {
        return this.value[item.key]
      }
      return item.defaultValue
    },
    rangeOf(item) {
      let validation = item.validation || {}
      return {
        min: validation.min === undefined ? -Infinity : validation.min,
        max: validation.max === undefined ? Infinity : validation.max,
      }
    },
    // showCompare=false 表示固定校验，任何层都不允许改期望值
    editable(item) {
      if (this.disabled || !item.showCompare) {
        return false
      }
      // all：不限 editableAt 声明，全部可编辑（开发环境参数配置）
      if (this.editableAt == 'all') {
        return true
      }
      return (item.editableAt || []).includes(this.editableAt)
    },
    onChange(item, value) {
      let bindings = { assertions: Object.assign({}, this.value) }
      setBinding(bindings, 'assertions', item.key, value)
      this.$emit('input', bindings.assertions)
    },
    resetToDefault(item) {
      let bindings = { assertions: Object.assign({}, this.value) }
      clearBinding(bindings, 'assertions', item.key)
      this.$emit('input', bindings.assertions)
    },
  },
}
</script>
<style scoped>
.assertion-table {
  padding-top: var(--wd-s2);
}
.assertion-name {
  font-size: 13px;
  color: var(--wd-text-1);
}
.assertion-key {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}
.operator-text {
  font-size: 12px;
  color: var(--wd-text-2);
}
.inherit-text {
  font-size: 11px;
  color: var(--wd-text-3);
}
.lock-text {
  font-size: 12px;
  color: var(--wd-text-3);
}
.empty-tip {
  padding: 12px 0;
  color: var(--wd-text-3);
  font-size: 12px;
}
</style>
