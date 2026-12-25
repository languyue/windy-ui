<template>
  <el-drawer
    :visible="visible"
    :title="title"
    size="560px"
    append-to-body
    :wrapper-closable="false"
    @close="close"
  >
    <div class="library-body">
      <div class="library-head">
        <el-input
          v-model="keyword"
          size="small"
          clearable
          prefix-icon="el-icon-search"
          placeholder="搜索步骤名称 / 执行类型"
        ></el-input>
      </div>
      <div class="library-main">
        <div class="type-nav">
          <div
            class="type-nav-item"
            :class="{ active: activeType === '' }"
            @click="activeType = ''"
          >
            <span class="type-nav-name">全部</span>
            <span class="count">{{ totalCount }}</span>
          </div>
          <div
            v-for="type in visibleNodeTypes"
            :key="type.nodeId"
            class="type-nav-item"
            :class="{ active: activeType == type.nodeId }"
            :title="type.nodeName"
            @click="activeType = type.nodeId"
          >
            <span class="type-nav-name">{{ type.nodeName }}</span>
            <span class="count">{{ typeCount(type.nodeId) }}</span>
          </div>
          <div v-if="!visibleNodeTypes.length" class="type-nav-empty">
            暂无节点类型，请先在「流水线节点」中创建
          </div>
        </div>

        <div class="executor-panel">
          <div class="panel-tip">
            点击「添加」将步骤追加到当前阶段末尾，可连续添加
          </div>
          <div v-loading="loading" class="executor-list">
            <div
              v-for="item in filteredExecutors"
              :key="item.configId + '-' + item.action.actionId"
              class="executor-row"
            >
              <span
                class="row-icon"
                :class="'tone-' + toneOf(item.action.executeType)"
              >
                <i :class="iconOf(item.action.executeType)"></i>
              </span>
              <div class="row-main">
                <div class="row-name" :title="item.action.actionName">
                  {{ item.action.actionName }}
                </div>
                <div class="row-meta">
                  <span class="row-type">{{ item.typeName }}</span>
                  <span
                    v-if="item.action.executeType"
                    class="row-exec"
                    >{{ item.action.executeType }}</span
                  >
                </div>
                <div v-if="item.action.description" class="row-desc">
                  {{ item.action.description }}
                </div>
              </div>
              <el-button
                v-if="isAdded(item.action)"
                size="mini"
                disabled
                class="add-btn"
                >已添加</el-button
              >
              <el-button
                v-else
                type="primary"
                size="mini"
                plain
                icon="el-icon-plus"
                class="add-btn"
                @click="$emit('pick', item.action, item.configId)"
                >添加</el-button
              >
            </div>
            <div
              v-if="!loading && !filteredExecutors.length"
              class="empty-tip"
            >
              {{ keyword ? '没有匹配的步骤' : '暂无可添加的步骤' }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </el-drawer>
</template>
<script>
const STEP_STYLE = {
  BUILD: { icon: 'el-icon-s-operation', tone: 'brand' },
  ARTIFACT: { icon: 'el-icon-upload', tone: 'cyan' },
  DEPLOY: { icon: 'el-icon-upload2', tone: 'success' },
  TEST: { icon: 'el-icon-s-claim', tone: 'cyan' },
  HTTP: { icon: 'el-icon-connection', tone: 'purple' },
  WAIT: { icon: 'el-icon-timer', tone: 'warning' },
  APPROVAL: { icon: 'el-icon-user', tone: 'info' },
  MERGE: { icon: 'el-icon-share', tone: 'brand' },
  PR_REVIEW: { icon: 'el-icon-s-check', tone: 'purple' },
  PR_MERGE: { icon: 'el-icon-finished', tone: 'success' },
}

export default {
  name: 'NodeLibraryDrawer',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    stageName: {
      type: String,
      default: '',
    },
    // 节点类型：[{ nodeId, nodeName, description }]
    nodeTypes: {
      type: Array,
      default: () => [],
    },
    // 节点类型 → 执行器列表
    executorGroups: {
      type: Object,
      default: () => ({}),
    },
    // 当前阶段已添加的执行器 actionId，用于防止重复添加
    addedActionIds: {
      type: Array,
      default: () => [],
    },
    loading: {
      type: Boolean,
      default: false,
    },
    // 是否允许选择制品上传步骤：仅 PR 发布流水线开放
    allowArtifact: {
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
    title() {
      return this.stageName ? `添加步骤 · ${this.stageName}` : '添加步骤'
    },
    visibleNodeTypes() {
      return this.nodeTypes.filter((type) => this.typeCount(type.nodeId) > 0)
    },
    totalCount() {
      return this.visibleNodeTypes.reduce((total, type) => {
        return total + this.typeCount(type.nodeId)
      }, 0)
    },
    filteredExecutors() {
      let keyword = (this.keyword || '').trim().toLowerCase()
      let list = []
      this.visibleNodeTypes.forEach((type) => {
        if (this.activeType && type.nodeId != this.activeType) {
          return
        }
        let actions = this.allowedActions(type.nodeId)
        actions.forEach((action) => {
          if (keyword) {
            let text = [
              action.actionName,
              action.executeType,
              action.description,
              type.nodeName,
            ]
              .join(' ')
              .toLowerCase()
            if (!text.includes(keyword)) {
              return
            }
          }
          list.push({ action: action, configId: type.nodeId, typeName: type.nodeName })
        })
      })
      return list
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.keyword = ''
        this.activeType = ''
      }
    },
  },
  methods: {
    // 制品上传步骤仅在 PR 发布流水线中可选
    allowedActions(configId) {
      let list = this.executorGroups[configId] || []
      if (this.allowArtifact) {
        return list
      }
      return list.filter((action) => {
        return (
          String((action && action.executeType) || '').toUpperCase() != 'ARTIFACT'
        )
      })
    },
    typeCount(configId) {
      return this.allowedActions(configId).length
    },
    isAdded(action) {
      return this.addedActionIds.some((id) => id == action.actionId)
    },
    stepStyle(executeType) {
      return STEP_STYLE[String(executeType || '').toUpperCase()] || null
    },
    iconOf(executeType) {
      let style = this.stepStyle(executeType)
      return style ? style.icon : 'el-icon-s-grid'
    },
    toneOf(executeType) {
      let style = this.stepStyle(executeType)
      return style ? style.tone : 'default'
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.library-body {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 0 16px 16px;
  box-sizing: border-box;
  overflow: hidden;
}
.library-head {
  padding: 4px 0 12px;
}
.library-main {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 12px;
}
.type-nav {
  flex-shrink: 0;
  width: 148px;
  padding: 6px;
  box-sizing: border-box;
  overflow-y: auto;
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}
.type-nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 7px 9px;
  margin-bottom: 2px;
  border-radius: var(--wd-radius-xs);
  font-size: 12px;
  color: var(--wd-text-2);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.type-nav-item:hover {
  background: var(--wd-overlay-hover);
  color: var(--wd-text-1);
}
.type-nav-item.active {
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}
.type-nav-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.count {
  flex-shrink: 0;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  color: var(--wd-text-3);
}
.type-nav-empty {
  padding: 12px 8px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.executor-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.panel-tip {
  padding: 0 2px 10px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.executor-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 2px;
}
.executor-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  transition: border-color 0.15s ease, background 0.15s ease;
}
.executor-row:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-3);
}
.row-icon {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: var(--wd-radius-xs);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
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
.row-main {
  flex: 1;
  min-width: 0;
}
.row-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.row-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 3px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.row-type {
  color: var(--wd-brand-cyan);
}
.row-exec {
  font-family: var(--wd-font-mono);
  letter-spacing: 0.04em;
}
.row-desc {
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.add-btn {
  flex-shrink: 0;
}
.empty-tip {
  padding: 48px 0;
  text-align: center;
  font-size: 12px;
  color: var(--wd-text-3);
}
</style>
