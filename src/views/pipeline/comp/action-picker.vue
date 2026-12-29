<template>
  <div class="action-picker">
    <div class="picker-toolbar">
      <el-input
        v-model="keyword"
        size="mini"
        clearable
        prefix-icon="el-icon-search"
        placeholder="搜索 Action 名称 / 类型 / 描述"
        class="picker-search"
      ></el-input>
      <el-select
        v-model="activeType"
        size="mini"
        clearable
        placeholder="全部类型"
        class="picker-type"
      >
        <el-option
          v-for="item in typeOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        ></el-option>
      </el-select>
      <span class="picker-count">已选 {{ selectedIds.length }} 项</span>
    </div>

    <div v-loading="loading" class="picker-body">
      <div class="picker-available">
        <div class="picker-list">
          <div
            v-for="item in filteredActions"
            :key="item.actionId"
            class="action-row"
            :class="{ selected: isSelected(item) }"
            @click="toggle(item)"
          >
            <span class="check-box" :class="{ checked: isSelected(item) }">
              <i class="el-icon-check"></i>
            </span>
            <span
              class="row-icon"
              :class="'tone-' + toneOf(item.executeType)"
            >
              <i :class="iconOf(item.executeType)"></i>
            </span>
            <div class="row-main">
              <div class="row-head">
                <span class="row-name" :title="item.actionName">{{
                  item.actionName || '未命名 Action'
                }}</span>
                <span
                  class="type-tag"
                  :class="'tone-' + toneOf(item.executeType)"
                  >{{ typeLabel(item.executeType) }}</span
                >
              </div>
              <div v-if="isHttp(item)" class="http-line">
                <span class="method-chip">{{ methodOf(item) }}</span>
                <span class="http-url" :title="summaryUrl(item)">{{
                  summaryUrl(item)
                }}</span>
                <span v-if="hasScript(item)" class="js-chip">JS</span>
              </div>
              <div
                class="row-desc"
                :class="{ muted: !item.description }"
                :title="item.description || '暂无描述'"
              >
                {{ item.description || '暂无描述' }}
              </div>
              <div class="row-meta">
                <span>参数 {{ paramCount(item) }}</span>
                <span>断言 {{ assertionCount(item) }}</span>
              </div>
            </div>
          </div>
          <div v-if="!loading && !filteredActions.length" class="empty-tip">
            {{ actions.length ? '没有匹配的 Action' : '暂无可关联的 Action' }}
          </div>
        </div>
      </div>

      <div class="picker-selected">
        <div class="selected-head">
          <span class="selected-title">已关联 Action</span>
          <span class="selected-count">{{ selectedIds.length }}</span>
        </div>
        <div class="selected-list">
          <div
            v-for="item in selectedItems"
            :key="item.actionId"
            class="selected-row"
          >
            <span
              class="row-icon sm"
              :class="'tone-' + toneOf(item.executeType)"
            >
              <i :class="iconOf(item.executeType)"></i>
            </span>
            <div class="selected-main">
              <div class="selected-name" :title="item.actionName">
                {{ item.actionName || '未命名 Action' }}
              </div>
              <div class="selected-sub" :title="selectedSub(item)">
                {{ selectedSub(item) }}
              </div>
            </div>
            <span
              class="remove-btn"
              title="移除"
              @click.stop="remove(item.actionId)"
            >
              <i class="el-icon-close"></i>
            </span>
          </div>
          <div v-if="!selectedItems.length" class="selected-empty">
            <i class="el-icon-plus"></i>
            <span>从左侧勾选要关联的 Action</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
import { isNotBlank, normalizeMethod } from '../../../lib/action-test'

const EXECUTE_TYPE_META = {
  HTTP: { label: 'HTTP 默认', icon: 'el-icon-connection', tone: 'purple' },
  BUILD: { label: '构建', icon: 'el-icon-s-operation', tone: 'brand' },
  ARTIFACT: { label: '制品上传', icon: 'el-icon-upload', tone: 'cyan' },
  WAIT: { label: '等待', icon: 'el-icon-timer', tone: 'warning' },
  DEPLOY: { label: '部署', icon: 'el-icon-upload2', tone: 'success' },
  TEST: { label: '用例测试', icon: 'el-icon-s-claim', tone: 'cyan' },
  APPROVAL: { label: '人工卡点', icon: 'el-icon-user', tone: 'info' },
  MERGE: { label: '合并 master', icon: 'el-icon-share', tone: 'brand' },
  PR_REVIEW: { label: 'PR审核', icon: 'el-icon-s-check', tone: 'purple' },
  PR_MERGE: { label: '合并PR', icon: 'el-icon-finished', tone: 'success' },
}

const FALLBACK_TYPE = {
  label: '未知类型',
  icon: 'el-icon-s-grid',
  tone: 'default',
}

export default {
  name: 'ActionPicker',
  props: {
    // 已关联的 actionId 列表，保持选择顺序
    value: {
      type: Array,
      default: () => [],
    },
    // 可选 Action 列表
    actions: {
      type: Array,
      default: () => [],
    },
    loading: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      keyword: '',
      activeType: '',
    }
  },
  computed: {
    selectedIds() {
      return Array.isArray(this.value) ? this.value : []
    },
    typeOptions() {
      let seen = {}
      let options = []
      ;(this.actions || []).forEach((item) => {
        let value = String(item.executeType || '').toUpperCase()
        if (!value || seen[value]) {
          return
        }
        seen[value] = true
        options.push({ value: value, label: this.typeLabel(value) })
      })
      return options
    },
    filteredActions() {
      let keyword = (this.keyword || '').trim().toLowerCase()
      return (this.actions || []).filter((item) => {
        let type = String(item.executeType || '').toUpperCase()
        if (this.activeType && type !== this.activeType) {
          return false
        }
        if (!keyword) {
          return true
        }
        let text = [
          item.actionName,
          item.executeType,
          this.typeLabel(item.executeType),
          item.description,
          item.actionUrl,
          this.hasScript(item) ? 'JS' : '',
        ]
          .join(' ')
          .toLowerCase()
        return text.includes(keyword)
      })
    },
    selectedItems() {
      return this.selectedIds.map((id) => {
        let found = (this.actions || []).find(
          (item) => String(item.actionId) === String(id)
        )
        if (found) {
          return found
        }
        return {
          actionId: id,
          actionName: '未知 Action',
          executeType: '',
          __missing: true,
        }
      })
    },
  },
  methods: {
    typeMeta(executeType) {
      return (
        EXECUTE_TYPE_META[String(executeType || '').toUpperCase()] ||
        FALLBACK_TYPE
      )
    },
    typeLabel(executeType) {
      return this.typeMeta(executeType).label
    },
    iconOf(executeType) {
      return this.typeMeta(executeType).icon
    },
    toneOf(executeType) {
      return this.typeMeta(executeType).tone
    },
    isHttp(action) {
      return String(action.executeType || '').toUpperCase() === 'HTTP'
    },
    methodOf(action) {
      return normalizeMethod(action && action.method)
    },
    hasScript(action) {
      return isNotBlank(action && action.script)
    },
    summaryUrl(action) {
      if (!action) {
        return ''
      }
      if (isNotBlank(action.actionUrl)) {
        return action.actionUrl
      }
      if (isNotBlank(action.script)) {
        return '由脚本提供请求'
      }
      if (isNotBlank(action.queryUrl)) {
        return action.queryUrl
      }
      return '未配置请求地址'
    },
    paramCount(action) {
      return (action.paramList || []).length
    },
    assertionCount(action) {
      return (action.compareResults || []).length
    },
    isSelected(action) {
      return this.selectedIds.some(
        (id) => String(id) === String(action.actionId)
      )
    },
    selectedSub(action) {
      if (action.__missing) {
        return String(action.actionId || '')
      }
      return this.typeLabel(action.executeType)
    },
    toggle(action) {
      let id = action.actionId
      let ids = this.selectedIds.slice()
      let index = ids.findIndex((item) => String(item) === String(id))
      if (index >= 0) {
        ids.splice(index, 1)
      } else {
        ids.push(id)
      }
      this.emitChange(ids)
    },
    remove(actionId) {
      let ids = this.selectedIds.filter(
        (item) => String(item) !== String(actionId)
      )
      this.emitChange(ids)
    },
    emitChange(ids) {
      this.$emit('input', ids)
      // 找不到 ElFormItem 时由外层表单自行控制校验
      let parent = this.$parent
      while (parent) {
        if (parent.$options && parent.$options.componentName === 'ElFormItem') {
          parent.$emit('el.form.change', ids)
          break
        }
        parent = parent.$parent
      }
    },
    resetFilter() {
      this.keyword = ''
      this.activeType = ''
    },
  },
}
</script>
<style scoped>
.action-picker {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.picker-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--wd-border);
}
.picker-search {
  flex: 1;
  min-width: 0;
}
.picker-type {
  flex: none;
  width: 132px;
}
.picker-count {
  flex: none;
  font-size: 11px;
  color: var(--wd-text-3);
  white-space: nowrap;
}
.picker-body {
  display: flex;
  align-items: stretch;
}
.picker-available {
  flex: 1;
  min-width: 0;
}
.picker-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  height: 296px;
  padding: 8px;
  box-sizing: border-box;
  overflow-y: auto;
}
.action-row {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.action-row:hover {
  border-color: var(--wd-border-strong);
}
.action-row.selected {
  border-color: var(--wd-brand-ring);
  background: var(--wd-brand-soft);
}
.check-box {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  margin-top: 5px;
  border: 1px solid var(--wd-border-strong);
  border-radius: 4px;
  font-size: 11px;
  color: transparent;
  background: var(--wd-surface);
  transition: all 0.15s ease;
  box-sizing: border-box;
}
.check-box.checked {
  border-color: var(--wd-brand);
  color: #fff;
  background: var(--wd-brand);
}
.row-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: var(--wd-radius-xs);
  font-size: 13px;
}
.row-icon.sm {
  width: 22px;
  height: 22px;
  font-size: 12px;
}
.row-main {
  flex: 1;
  min-width: 0;
}
.row-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.row-name {
  min-width: 0;
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.type-tag {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  font-size: 10.5px;
  line-height: 18px;
  white-space: nowrap;
}
.http-line {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  margin-top: 4px;
}
.method-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.3px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.http-url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.js-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.row-desc {
  margin-top: 3px;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-desc.muted {
  color: var(--wd-text-3);
}
.row-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 3px;
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.picker-selected {
  flex: none;
  display: flex;
  flex-direction: column;
  width: 212px;
  border-left: 1px solid var(--wd-border);
}
.selected-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-2);
}
.selected-count {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-brand-hover);
}
.selected-list {
  display: flex;
  flex-direction: column;
  height: 296px;
  padding: 2px 8px 8px;
  box-sizing: border-box;
  overflow-y: auto;
}
.selected-row {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  margin-bottom: 6px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.selected-main {
  flex: 1;
  min-width: 0;
}
.selected-name {
  overflow: hidden;
  font-size: 12px;
  font-weight: 500;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.selected-sub {
  margin-top: 1px;
  overflow: hidden;
  font-size: 10.5px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.remove-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 11px;
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.15s ease, background 0.15s ease;
}
.remove-btn:hover {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}
.selected-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 12px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
  text-align: center;
}
.selected-empty i {
  font-size: 18px;
  opacity: 0.6;
}
.empty-tip {
  padding: 56px 0;
  font-size: 12px;
  color: var(--wd-text-3);
  text-align: center;
}
.tone-brand {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.tone-success {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}
.tone-cyan {
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
}
.tone-purple {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.tone-warning {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}
.tone-info {
  color: var(--wd-info);
  background: var(--wd-info-soft);
}
.tone-default {
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
}
</style>
