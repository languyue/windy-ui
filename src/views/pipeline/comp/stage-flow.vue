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
            :class="statusClass(node.status)"
          >
            <i class="dot"></i>
            <span class="node-name">{{ node.nodeName }}</span>
            <span v-if="node.executeType" class="node-type">{{
              node.executeType
            }}</span>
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
  6: '已暂停',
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
  },
}
</script>
<style scoped>
.stage-flow {
  display: flex;
  align-items: stretch;
  overflow-x: auto;
  padding: 4px 0;
}
.stage-arrow {
  display: flex;
  align-items: center;
  padding: 0 6px;
  color: #c0c4cc;
  font-size: 18px;
}
.stage-card {
  min-width: 180px;
  max-width: 240px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 8px;
  background: #fafafa;
  flex-shrink: 0;
}
.stage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.stage-name {
  font-size: 13px;
  font-weight: 500;
  color: #303133;
}
.node-list {
  display: flex;
  flex-direction: column;
}
.node-chip {
  display: flex;
  align-items: center;
  padding: 4px 6px;
  margin-bottom: 4px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  font-size: 12px;
  color: #606266;
}
.node-chip:last-child {
  margin-bottom: 0;
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c0c4cc;
  margin-right: 6px;
  flex-shrink: 0;
}
.node-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.node-type {
  margin-left: 6px;
  font-size: 11px;
  color: #c0c4cc;
}
.is-success .dot {
  background: #67c23a;
}
.is-failure .dot {
  background: #f56c6c;
}
.is-timeout .dot,
.is-unstable .dot {
  background: #e6a23c;
}
.is-paused .dot {
  background: #909399;
}
.is-running .dot {
  background: #409eff;
  animation: blink 1s infinite;
}
.is-success {
  border-color: #c2e7b0;
}
.is-failure {
  border-color: #fbc4c4;
}
.is-running {
  border-color: #b3d8ff;
}
.empty-node {
  color: #c0c4cc;
  font-size: 12px;
}
.empty-tip {
  color: #909399;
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
