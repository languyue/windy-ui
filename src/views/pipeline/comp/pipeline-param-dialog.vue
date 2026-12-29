<template>
  <el-dialog
    :title="dialogTitle"
    :visible="visible"
    width="880px"
    append-to-body
    :close-on-click-modal="false"
    @close="close"
  >
    <div class="param-tip">
      节点参数保存在当前流水线的节点 bindings 中，未覆盖的沿用 Action
      默认值；保存后立即生效。
    </div>
    <div v-if="loading" v-loading="true" class="param-placeholder"></div>
    <div v-else-if="!nodes.length" class="param-placeholder is-empty">
      该流水线还没有可配置的节点
    </div>
    <node-param-panel
      v-else
      :nodes="nodes"
      :service-id="serviceId"
      :stage="stage"
      editable-at="all"
      @inputs-change="onInputsChange"
      @assertions-change="onAssertionsChange"
    />
    <div v-if="!loading && missingCount" class="param-warning">
      <i class="el-icon-warning-outline"></i>
      有 {{ missingCount }} 处必填参数未配置，仍可保存，运行前会提醒补齐
    </div>
    <span slot="footer">
      <el-button size="mini" @click="close">取 消</el-button>
      <el-button
        type="primary"
        size="mini"
        :loading="saving"
        :disabled="loading || !nodes.length"
        @click="save"
        >保 存</el-button
      >
    </span>
  </el-dialog>
</template>
<script>
import NodeParamPanel from './node-param-panel.vue'
import { missingFields } from '../../../lib/pipeline-schema'
import {
  loadPipelineDetailNodes,
  savePipelineNodeBindings,
} from '../../../lib/pipeline-nodes'

export default {
  name: 'PipelineParamDialog',
  components: { NodeParamPanel },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    pipelineId: {
      type: String,
      default: '',
    },
    pipelineName: {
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
      loading: false,
      saving: false,
      loadSeq: 0,
      detail: null,
      nodes: [],
    }
  },
  computed: {
    dialogTitle() {
      return this.pipelineName ? `参数配置 · ${this.pipelineName}` : '参数配置'
    },
    missingCount() {
      let count = 0
      ;(this.nodes || []).forEach((node) => {
        if (node && node.definition) {
          count += missingFields(node).length
        }
      })
      return count
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.load()
      }
    },
  },
  methods: {
    load() {
      this.detail = null
      this.nodes = []
      this.loadSeq++
      let seq = this.loadSeq
      if (!this.pipelineId) {
        return
      }
      this.loading = true
      loadPipelineDetailNodes(this.pipelineId)
        .then((res) => {
          if (seq != this.loadSeq) {
            return
          }
          this.detail = res.detail
          this.nodes = res.nodes
        })
        .catch(() => {
          if (seq != this.loadSeq) {
            return
          }
          this.detail = null
          this.nodes = []
        })
        .finally(() => {
          if (seq == this.loadSeq) {
            this.loading = false
          }
        })
    },
    onInputsChange(node, value) {
      if (!node) {
        return
      }
      let bindings = node.bindings || {}
      this.$set(node, 'bindings', {
        inputs: Object.assign({}, value),
        assertions: Object.assign({}, bindings.assertions || {}),
      })
    },
    onAssertionsChange(node, value) {
      if (!node) {
        return
      }
      let bindings = node.bindings || {}
      this.$set(node, 'bindings', {
        inputs: Object.assign({}, bindings.inputs || {}),
        assertions: Object.assign({}, value),
      })
    },
    save() {
      if (!this.pipelineId || !this.detail) {
        return
      }
      this.saving = true
      savePipelineNodeBindings(this.serviceId, this.detail, this.nodes)
        .then(() => {
          this.$notify.success('参数保存成功')
          this.$emit('saved')
          this.close()
        })
        .catch(() => {})
        .finally(() => {
          this.saving = false
        })
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.param-tip {
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.param-warning {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--wd-warning);
}
.param-placeholder {
  min-height: 280px;
}
.param-placeholder.is-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--wd-text-3);
}
</style>
