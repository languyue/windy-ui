<template>
  <div class="canvas-wrap">
    <div v-if="!stages.length" class="canvas-empty">
      <i class="el-icon-connection empty-icon"></i>
      <p class="empty-title">还没有阶段</p>
      <p class="empty-sub">
        阶段按从左到右顺序串行执行，先添加一个阶段再往里面添加步骤
      </p>
      <el-button
        type="primary"
        size="mini"
        icon="el-icon-plus"
        @click="$emit('add-stage', 0)"
        >添加第一个阶段</el-button
      >
    </div>
    <div v-else class="canvas-row">
      <draggable
        :list="stages"
        :animation="180"
        handle=".stage-drag-handle"
        ghost-class="stage-ghost"
        class="stage-track"
      >
        <div
          v-for="(stage, index) in stages"
          :key="stage.stageId"
          class="stage-cell"
        >
          <!-- 阶段间插入按钮：默认显示连接箭头，悬浮切换为 + -->
          <div
            v-if="index > 0"
            class="stage-gap"
            title="在此处插入阶段"
            @click="$emit('add-stage', index)"
          >
            <span class="gap-btn">
              <i class="el-icon-right gap-arrow"></i>
              <i class="el-icon-plus gap-plus"></i>
            </span>
          </div>

          <div class="stage-card">
            <div class="stage-head">
              <span class="stage-drag-handle" title="拖拽调整阶段顺序">
                <i class="el-icon-rank"></i>
              </span>
              <span class="stage-index">{{ index + 1 }}</span>
              <el-input
                v-if="editingStageId == stage.stageId"
                ref="stageNameInput"
                v-model="stageNameDraft"
                size="mini"
                class="stage-name-input"
                placeholder="阶段名称"
                @keyup.enter.native="confirmStageName(stage)"
                @keyup.esc.native="cancelStageName"
                @blur="confirmStageName(stage)"
              ></el-input>
              <span
                v-else
                class="stage-name"
                :title="(stage.stageName || '未命名阶段') + '（双击重命名）'"
                @dblclick="startEditStageName(stage)"
                >{{ stage.stageName || '未命名阶段' }}</span
              >
              <el-dropdown
                trigger="click"
                @command="onStageCommand($event, stage, index)"
              >
                <i class="el-icon-more stage-more" title="阶段操作"></i>
                <el-dropdown-menu slot="dropdown">
                  <el-dropdown-item command="rename">
                    <i class="el-icon-edit"></i> 重命名
                  </el-dropdown-item>
                  <el-dropdown-item command="left" :disabled="index == 0">
                    <i class="el-icon-back"></i> 左移
                  </el-dropdown-item>
                  <el-dropdown-item
                    command="right"
                    :disabled="index == stages.length - 1"
                  >
                    <i class="el-icon-right"></i> 右移
                  </el-dropdown-item>
                  <el-dropdown-item command="delete" divided>
                    <i class="el-icon-delete"></i> 删除阶段
                  </el-dropdown-item>
                </el-dropdown-menu>
              </el-dropdown>
            </div>
            <div class="stage-meta">{{ stage.nodes.length }} 个步骤</div>

            <draggable
              :list="stage.nodes"
              group="pipeline-steps"
              :animation="180"
              handle=".step-drag-handle"
              ghost-class="step-ghost"
              class="step-list"
            >
              <div
                v-for="(node, nodeIndex) in stage.nodes"
                :key="node.nodeId"
                class="step-card"
                :class="{
                  active: activeNodeId == node.nodeId,
                  'is-parallel': !!node.parallel,
                }"
                @click="$emit('edit-step', index, nodeIndex)"
              >
                <div class="step-top">
                  <span class="step-drag-handle" title="拖拽排序，可跨阶段拖动">
                    <i class="el-icon-rank"></i>
                  </span>
                  <span
                    class="step-icon"
                    :class="'tone-' + toneOf(node.executeType)"
                  >
                    <i :class="iconOf(node.executeType)"></i>
                  </span>
                  <div class="step-main">
                    <div class="step-name" :title="node.actionName">
                      {{ node.actionName || '未命名步骤' }}
                    </div>
                    <div class="step-tags">
                      <span v-if="node.executeType" class="step-type">{{
                        node.executeType
                      }}</span>
                      <span
                        v-if="node.parallel"
                        class="step-parallel-tag"
                        title="并行节点：流水线启动时立即下发，不等待前序节点"
                        >并行</span
                      >
                    </div>
                  </div>
                  <i
                    class="el-icon-close step-remove"
                    title="移除步骤"
                    @click.stop="$emit('remove-step', index, nodeIndex)"
                  ></i>
                </div>
                <div class="step-summary" :title="nodeSummary(node)">
                  {{ nodeSummary(node) }}
                </div>
              </div>
            </draggable>

            <div class="add-step" @click="$emit('add-step', index)">
              <i class="el-icon-plus"></i>
              添加步骤
            </div>
          </div>
        </div>
      </draggable>

      <div
        class="stage-add-col"
        title="在末尾添加阶段"
        @click="$emit('add-stage', stages.length)"
      >
        <i class="el-icon-circle-plus-outline"></i>
        <span>添加阶段</span>
      </div>
    </div>
  </div>
</template>
<script>
import draggable from 'vuedraggable'
import envApi from '../../../http/Environment'
import { mergeValues, operatorLabel } from '../../../lib/pipeline-schema'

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
  name: 'PipelineCanvas',
  components: { draggable },
  props: {
    // 编辑器阶段：{ stageId, stageName, configId, nodes: [editorNode] }
    stages: {
      type: Array,
      default: () => [],
    },
    // 当前正在配置的步骤，高亮对应卡片
    activeNodeId: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      editingStageId: '',
      stageNameDraft: '',
      // envId → envName，节点摘要里环境参数展示名称而不是 ID
      envNameMap: {},
      envLoading: false,
    }
  },
  watch: {
    // 打开/切换流水线加载完成后刷新环境名称映射
    stages: {
      immediate: true,
      handler() {
        this.loadEnvOptions()
      },
    },
  },
  methods: {
    loadEnvOptions() {
      if (this.envLoading) {
        return
      }
      this.envLoading = true
      envApi
        .getAllEnvs()
        .then((res) => {
          let map = {}
          ;(res.data || []).forEach((e) => {
            if (e && e.envId) {
              map[String(e.envId)] = e.envName || e.envId
            }
          })
          this.envNameMap = map
        })
        .catch(() => {})
        .finally(() => {
          this.envLoading = false
        })
    },
    isEnvInput(item) {
      return item.valueType == 'env' || item.optionsSource == 'env'
    },
    displayInputValue(item, value) {
      if (this.isEnvInput(item)) {
        return this.envNameMap[String(value)] || value
      }
      return value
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
    nodeSummary(node) {
      let type = String(node.executeType || '').toUpperCase()
      if (type == 'PR_REVIEW') {
        return '与 Git PR 审核状态同步，CR 达标后自动通过'
      }
      if (type == 'PR_MERGE') {
        return 'CR 通过且前序节点完成后自动合并 PR'
      }
      if (!node.definition) {
        return '点击配置步骤参数'
      }
      let values = mergeValues(node.definition, node.bindings)
      let parts = []
      node.definition.inputs.forEach((item) => {
        let value = values.inputs[item.key]
        if (value !== null && value !== undefined && value !== '') {
          parts.push(`${item.label}=${this.displayInputValue(item, value)}`)
        }
      })
      node.definition.assertions.forEach((item) => {
        let value = values.assertions[item.key]
        if (value !== null && value !== undefined && value !== '') {
          parts.push(`${item.label}${operatorLabel(item.operator)}${value}`)
        }
      })
      if (!parts.length) {
        return '未配置参数'
      }
      let text = parts.slice(0, 2).join(' · ')
      if (parts.length > 2) {
        text += ` 等 ${parts.length} 项`
      }
      return text
    },
    onStageCommand(command, stage, index) {
      switch (command) {
        case 'rename':
          this.startEditStageName(stage)
          break
        case 'left':
          this.moveStage(index, -1)
          break
        case 'right':
          this.moveStage(index, 1)
          break
        case 'delete':
          this.$emit('remove-stage', index)
          break
      }
    },
    startEditStageName(stage) {
      this.editingStageId = stage.stageId
      this.stageNameDraft = stage.stageName || ''
      this.$nextTick(() => {
        let input = this.$refs.stageNameInput
        if (Array.isArray(input)) {
          input = input[0]
        }
        if (input && input.focus) {
          input.focus()
        }
      })
    },
    confirmStageName(stage) {
      if (this.editingStageId != stage.stageId) {
        return
      }
      let name = (this.stageNameDraft || '').trim()
      if (name) {
        stage.stageName = name
      }
      this.editingStageId = ''
    },
    cancelStageName() {
      this.editingStageId = ''
    },
    moveStage(index, delta) {
      let target = index + delta
      if (target < 0 || target >= this.stages.length) {
        return
      }
      let list = this.stages.splice(index, 1)
      this.stages.splice(target, 0, list[0])
    },
  },
}
</script>
<style scoped>
.canvas-wrap {
  height: 100%;
  overflow: auto;
  box-sizing: border-box;
  padding: 24px 24px 24px 44px;
}
.canvas-row {
  display: flex;
  align-items: flex-start;
  min-height: 100%;
}
.stage-track {
  display: flex;
  align-items: flex-start;
}
.stage-cell {
  position: relative;
  flex: 0 0 268px;
  width: 268px;
}
.stage-cell + .stage-cell {
  margin-left: 56px;
}
.stage-gap {
  position: absolute;
  left: -56px;
  top: 0;
  bottom: 0;
  width: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 1;
}
.gap-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--wd-border-strong);
  background: var(--wd-surface);
  color: var(--wd-text-3);
  font-size: 12px;
  transition: border-color 0.15s ease, color 0.15s ease,
    background 0.15s ease;
}
.gap-plus {
  display: none;
}
.stage-gap:hover .gap-btn {
  border-color: var(--wd-brand-ring);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}
.stage-gap:hover .gap-arrow {
  display: none;
}
.stage-gap:hover .gap-plus {
  display: inline-block;
}
.stage-card {
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  box-shadow: var(--wd-shadow);
}
.stage-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 10px 6px 12px;
}
.stage-drag-handle {
  cursor: grab;
  color: var(--wd-text-3);
  font-size: 13px;
  line-height: 1;
}
.stage-drag-handle:hover {
  color: var(--wd-text-1);
}
.stage-drag-handle:active {
  cursor: grabbing;
}
.stage-index {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--wd-brand-soft);
  border: 1px solid var(--wd-brand-ring);
  color: var(--wd-brand-hover);
  font-family: var(--wd-font-mono);
  font-size: 11px;
}
.stage-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: text;
}
.stage-name-input {
  flex: 1;
  min-width: 0;
}
.stage-more {
  flex-shrink: 0;
  padding: 3px;
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.15s ease, background 0.15s ease;
}
.stage-more:hover {
  color: var(--wd-text-1);
  background: var(--wd-overlay-hover);
}
.stage-meta {
  padding: 0 12px 8px 42px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.step-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 10px;
  min-height: 12px;
  border-radius: var(--wd-radius-xs);
}
/* 空阶段给出明确的虚线拖放区，方便从其他阶段拖入步骤 */
.step-list:empty {
  margin: 0 10px;
  padding: 0;
  min-height: 44px;
  border: 1px dashed var(--wd-border-strong);
  background: var(--wd-overlay);
}
.step-card {
  padding: 10px 10px 9px;
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease,
    box-shadow 0.15s ease;
}
.step-card:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-3);
  box-shadow: var(--wd-shadow);
}
.step-card.active {
  border-color: var(--wd-brand-ring);
  box-shadow: 0 0 0 2px var(--wd-brand-soft);
}
.step-card.is-parallel {
  border-left: 3px solid var(--wd-purple-border);
}
.step-top {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.step-drag-handle {
  margin-top: 4px;
  cursor: grab;
  color: var(--wd-text-3);
  font-size: 12px;
  line-height: 1;
  opacity: 0.35;
  transition: opacity 0.15s ease, color 0.15s ease;
}
.step-card:hover .step-drag-handle {
  opacity: 1;
  color: var(--wd-text-2);
}
.step-drag-handle:active {
  cursor: grabbing;
}
.step-icon {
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
.step-main {
  flex: 1;
  min-width: 0;
}
.step-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.step-tags {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
}
.step-type {
  font-family: var(--wd-font-mono);
  font-size: 10px;
  letter-spacing: 0.04em;
  color: var(--wd-text-3);
}
.step-parallel-tag {
  flex-shrink: 0;
  padding: 0 4px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-purple-soft);
  color: var(--wd-purple);
  font-size: 9px;
  line-height: 14px;
}
.step-remove {
  flex-shrink: 0;
  padding: 3px;
  font-size: 12px;
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  opacity: 0;
  transition: opacity 0.15s ease, color 0.15s ease, background 0.15s ease;
}
.step-card:hover .step-remove {
  opacity: 1;
}
.step-remove:hover {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}
.step-summary {
  margin-top: 8px;
  padding: 4px 7px;
  background: var(--wd-surface);
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-xs);
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.add-step {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 10px;
  padding: 7px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  font-size: 12px;
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease,
    background 0.15s ease;
}
.add-step:hover {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand-ring);
  background: var(--wd-brand-soft);
}
.stage-add-col {
  flex: 0 0 200px;
  width: 200px;
  margin-left: 24px;
  min-height: 200px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius);
  background: var(--wd-overlay);
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease,
    background 0.15s ease;
}
.stage-add-col i {
  font-size: 20px;
}
.stage-add-col:hover {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand-ring);
  background: var(--wd-brand-soft);
}
.stage-ghost {
  opacity: 0.4;
}
.step-ghost {
  opacity: 0.35;
  border-style: dashed;
}
.canvas-empty {
  height: 100%;
  min-height: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.empty-icon {
  font-size: 40px;
  color: var(--wd-text-3);
  opacity: 0.7;
  margin-bottom: 12px;
}
.empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.empty-sub {
  margin: 6px 0 16px;
  font-size: 12px;
  color: var(--wd-text-3);
}
</style>
