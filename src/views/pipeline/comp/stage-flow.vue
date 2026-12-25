<template>
  <div class="stage-flow">
    <div v-if="!stages.length" class="empty-tip">暂无阶段</div>
    <template v-for="(stage, index) in stages">
      <div :key="stage.stageId || index" class="stage-card">
        <div class="stage-head">
          <span class="stage-name">{{ stage.stageName }}</span>
          <el-tag v-if="!hideStatus" :type="tagType(stage.status)" size="mini">{{
            statusText(stage.status)
          }}</el-tag>
        </div>
        <div class="node-list">
          <div
            v-for="(node, nodeIndex) in stage.nodes"
            :key="node.nodeId || nodeIndex"
            class="node-chip"
            :class="[
              statusClass(node.status),
              { 'is-selectable': selectable, 'is-selected': isSelected(node) },
            ]"
            @click="handleNodeClick(node, stage)"
          >
            <i class="dot"></i>
            <span class="node-name">{{ node.nodeName }}</span>
            <span
              v-if="node.executeType"
              class="node-type"
              :class="{
                'is-approval': isApproval(node),
                'is-pr': isPrNode(node),
              }"
              >{{ nodeTypeText(node) }}</span
            >
          </div>
          <div v-if="!stage.nodes || !stage.nodes.length" class="empty-node">
            无执行器
          </div>
        </div>
      </div>
      <div
        v-if="index < stages.length - 1"
        :key="'arrow-' + index"
        class="stage-arrow"
      >
        <i class="el-icon-right"></i>
      </div>
    </template>
  </div>
</template>
<script>
const STATUS_TEXT = {
  1: '成功',
  2: '失败',
  3: '超时',
  4: '运行中',
  5: '不稳定',
  6: '已停止',
}

export default {
  name: 'StageFlow',
  props: {
    // [{ stageId, stageName, status, nodes: [{ nodeId, nodeName, executeType, status }] }]
    stages: {
      type: Array,
      default: () => [],
    },
    // 只读查看流水线编排时不展示执行状态
    hideStatus: {
      type: Boolean,
      default: false,
    },
    // 节点是否可点击选中（执行详情中用于切换查看节点日志）
    selectable: {
      type: Boolean,
      default: false,
    },
    // 当前选中的节点 ID，仅 selectable 为 true 时生效
    selectedNodeId: {
      type: String,
      default: '',
    },
  },
  methods: {
    statusText(status) {
      if (status === undefined || status === null) {
        return '未执行'
      }
      return STATUS_TEXT[status] || '未执行'
    },
    tagType(status) {
      switch (status) {
        case 1:
          return 'success'
        case 2:
          return 'danger'
        case 3:
          return 'warning'
        case 4:
          return 'primary'
        case 5:
          return 'warning'
      }
      return 'info'
    },
    statusClass(status) {
      switch (status) {
        case 1:
          return 'is-success'
        case 2:
          return 'is-failure'
        case 3:
          return 'is-timeout'
        case 4:
          return 'is-running'
        case 5:
          return 'is-unstable'
        case 6:
          return 'is-paused'
      }
      return ''
    },
    isApproval(node) {
      return (
        !!node && String(node.executeType || '').toUpperCase() === 'APPROVAL'
      )
    },
    isPrNode(node) {
      let type = String((node && node.executeType) || '').toUpperCase()
      return type === 'PR_REVIEW' || type === 'PR_MERGE'
    },
    nodeTypeText(node) {
      let type = String((node && node.executeType) || '').toUpperCase()
      if (type === 'APPROVAL') {
        return node.status === 4 ? '待审批' : '审批'
      }
      if (type === 'PR_REVIEW') {
        return 'PR审核'
      }
      if (type === 'PR_MERGE') {
        return '合并PR'
      }
      return node.executeType
    },
    isSelected(node) {
      return (
        this.selectable &&
        !!this.selectedNodeId &&
        !!node &&
        node.nodeId === this.selectedNodeId
      )
    },
    handleNodeClick(node, stage) {
      if (!this.selectable) {
        return
      }
      this.$emit('node-click', { node, stage })
    },
  },
}
</script>
<style scoped>
.stage-flow {
  display: flex;
  align-items: stretch;
  overflow-x: auto;
  padding: 2px 0;
}
.stage-arrow {
  display: flex;
  align-items: center;
  padding: 0 8px;
  color: var(--wd-text-2);
  font-size: 16px;
}
.stage-card {
  min-width: 190px;
  max-width: 260px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  padding: 10px;
  background: var(--wd-surface-2);
  flex-shrink: 0;
}
.stage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.stage-name {
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.node-list {
  display: flex;
  flex-direction: column;
}
.node-chip {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  margin-bottom: 6px;
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  font-size: 12px;
  color: var(--wd-text-1);
}
.node-chip:last-child {
  margin-bottom: 0;
}
.node-chip.is-selectable {
  cursor: pointer;
  transition: box-shadow 0.16s ease, border-color 0.16s ease;
}
.node-chip.is-selectable:hover {
  border-color: var(--wd-brand-ring);
  box-shadow: 0 0 0 2px var(--wd-brand-soft);
}
.node-chip.is-selectable.is-selected {
  border-color: var(--wd-brand);
  box-shadow: 0 0 0 2px var(--wd-brand-ring);
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--wd-text-3);
  margin-right: 6px;
  flex-shrink: 0;
}
.node-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.node-type {
  margin-left: 6px;
  font-size: 11px;
  color: var(--wd-text-2);
}
.node-type.is-approval {
  color: var(--wd-warning);
  font-weight: 600;
}
.node-type.is-pr {
  color: var(--wd-purple);
  font-weight: 600;
}
.is-success .dot {
  background: var(--wd-success);
}
.is-failure .dot {
  background: var(--wd-danger);
}
.is-timeout .dot,
.is-unstable .dot {
  background: var(--wd-warning);
}
.is-paused .dot {
  background: var(--wd-info);
}
.is-running .dot {
  background: var(--wd-brand);
  animation: blink 1s infinite;
}
.is-success {
  border-color: var(--wd-success-border);
  background: var(--wd-success-soft);
}
.is-failure {
  border-color: var(--wd-danger-border);
  background: var(--wd-danger-soft);
}
.is-timeout,
.is-unstable {
  border-color: var(--wd-warning-border);
  background: var(--wd-warning-soft);
}
.is-paused {
  border-color: var(--wd-info-border);
  background: var(--wd-info-soft);
}
.is-running {
  border-color: var(--wd-brand-ring);
  background: var(--wd-brand-soft);
}
.empty-node {
  color: var(--wd-text-2);
  font-size: 12px;
}
.empty-tip {
  color: var(--wd-text-2);
  font-size: 12px;
  padding: 12px 0;
}
@keyframes blink {
  0% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
  100% {
    opacity: 1;
  }
}
</style>
