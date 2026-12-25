<template>
  <div class="node-panel">
    <!-- 左侧：按阶段分组的节点导航 -->
    <div class="node-nav">
      <div
        v-for="(group, groupIndex) in groups"
        :key="group.stageId || groupIndex"
        class="nav-group"
      >
        <div class="nav-group__title">{{ group.stageName || '未命名阶段' }}</div>
        <div
          v-for="(node, nodeIndex) in group.nodes"
          :key="node.nodeId"
          class="nav-node"
          :class="{ 'is-active': node.nodeId == selectedNodeId }"
          @click="selectedNodeId = node.nodeId"
        >
          <span class="nav-node__idx">{{ nodeIndex + 1 }}</span>
          <span class="nav-node__name" :title="node.nodeName">{{
            node.nodeName
          }}</span>
          <el-tag
            v-if="overrideCount(node)"
            size="mini"
            type="warning"
            class="nav-node__badge"
            >{{ overrideCount(node) }}</el-tag
          >
        </div>
      </div>
    </div>

    <!-- 右侧：选中节点的参数与断言 -->
    <div v-if="selectedNode" class="node-detail">
      <div class="detail-head">
        <div class="detail-head__main">
          <span class="detail-head__name">{{ selectedNode.nodeName }}</span>
          <el-tag size="mini" type="info">{{
            selectedNode.stageName || '未分组'
          }}</el-tag>
          <span v-if="selectedNode.executeType" class="detail-head__type">{{
            selectedNode.executeType
          }}</span>
        </div>
        <el-tag v-if="overrideCount(selectedNode)" size="mini" type="warning"
          >已覆盖 {{ overrideCount(selectedNode) }} 项</el-tag
        >
        <span v-else class="detail-head__default">全部使用默认值</span>
      </div>
      <el-tabs v-model="activeTab" class="detail-tabs">
        <el-tab-pane label="参数" name="inputs">
          <param-schema-form
            :inputs="selectedNode.definition.inputs"
            :value="selectedNode.bindings.inputs"
            :editable-at="editableAt"
            :service-id="serviceId"
            :stage="stage"
            @input="onInputsChange(selectedNode, $event)"
          />
        </el-tab-pane>
        <el-tab-pane label="断言" name="assertions">
          <assertion-table
            :assertions="selectedNode.definition.assertions"
            :value="selectedNode.bindings.assertions"
            :editable-at="editableAt"
            @input="onAssertionsChange(selectedNode, $event)"
          />
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>
<script>
import ParamSchemaForm from './param-schema-form.vue'
import AssertionTable from './assertion-table.vue'

export default {
  name: 'NodeParamPanel',
  components: { ParamSchemaForm, AssertionTable },
  props: {
    // 扁平节点列表：{ stageId, stageName, nodeId, nodeName, executeType, definition, bindings }
    nodes: {
      type: Array,
      default: () => [],
    },
    editableAt: {
      type: String,
      default: 'service',
    },
    serviceId: {
      type: String,
      default: '',
    },
    // 流水线阶段（dev/pr/staging/prod），用于按阶段过滤部署环境
    stage: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      selectedNodeId: '',
      activeTab: 'inputs',
    }
  },
  computed: {
    // 按阶段分组展示，保持流水线原有顺序
    groups() {
      let list = []
      let map = {}
      ;(this.nodes || []).forEach((node) => {
        let key = node.stageId || '__default__'
        if (!map[key]) {
          map[key] = {
            stageId: node.stageId || '',
            stageName: node.stageName || '',
            nodes: [],
          }
          list.push(map[key])
        }
        map[key].nodes.push(node)
      })
      return list
    },
    selectedNode() {
      if (!this.nodes || !this.nodes.length) {
        return null
      }
      return (
        this.nodes.find((e) => e.nodeId == this.selectedNodeId) ||
        this.nodes[0]
      )
    },
  },
  watch: {
    nodes: {
      immediate: true,
      handler(list) {
        let exists = (list || []).some((e) => e.nodeId == this.selectedNodeId)
        if (!exists) {
          this.selectedNodeId = list && list.length ? list[0].nodeId : ''
        }
      },
    },
  },
  methods: {
    // 显式覆盖的参数 + 断言数量
    overrideCount(node) {
      if (!node || !node.bindings) {
        return 0
      }
      let inputs = Object.keys(node.bindings.inputs || {}).length
      let assertions = Object.keys(node.bindings.assertions || {}).length
      return inputs + assertions
    },
    onInputsChange(node, value) {
      this.$emit('inputs-change', node, value)
    },
    onAssertionsChange(node, value) {
      this.$emit('assertions-change', node, value)
    },
  },
}
</script>
<style scoped>
.node-panel {
  display: flex;
  min-height: 260px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.node-nav {
  width: 196px;
  flex: none;
  max-height: 420px;
  padding: 6px 0;
  overflow-y: auto;
  border-right: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
}
.nav-group + .nav-group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px dashed var(--wd-border);
}
.nav-group__title {
  padding: 8px 14px 4px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.nav-node {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 6px;
  padding: 7px 8px;
  border-radius: var(--wd-radius-xs);
  font-size: 12px;
  color: var(--wd-text-2);
  cursor: pointer;
}
.nav-node:hover {
  color: var(--wd-text-1);
  background: var(--wd-overlay-hover);
}
.nav-node.is-active {
  font-weight: 600;
  color: var(--wd-text-1);
  background: var(--wd-brand-soft);
}
.nav-node__idx {
  flex: none;
  width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 500;
  color: var(--wd-text-3);
  background: var(--wd-overlay);
}
.nav-node.is-active .nav-node__idx {
  color: var(--wd-brand);
  background: var(--wd-surface);
}
.nav-node__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nav-node__badge {
  flex: none;
}
.node-detail {
  flex: 1;
  min-width: 0;
  max-height: 420px;
  padding: 0 16px 16px;
  overflow-y: auto;
}
.detail-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid var(--wd-border);
}
.detail-head__main {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}
.detail-head__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.detail-head__type {
  font-size: 11px;
  font-family: var(--wd-font-mono);
  color: var(--wd-text-3);
}
.detail-head__default {
  font-size: 11px;
  color: var(--wd-text-3);
}
.detail-tabs ::v-deep .el-tabs__header {
  margin-bottom: 0;
}
.detail-tabs ::v-deep .el-tabs__content {
  padding-top: 2px;
}
</style>
