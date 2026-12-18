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
      仅覆盖当前流水线所选节点的参数与断言，未覆盖的沿用模版默认值；保存后立即生效。
    </div>
    <div v-if="loading" v-loading="true" class="param-placeholder"></div>
    <div v-else-if="!nodes.length" class="param-placeholder is-empty">
      该流水线还没有可配置的节点
    </div>
    <node-param-panel
      v-else
      :nodes="nodes"
      :service-id="serviceId"
      editable-at="all"
      @inputs-change="onInputsChange"
      @assertions-change="onAssertionsChange"
    />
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
import bindingApi from '../../../http/PipelineBinding'
import NodeParamPanel from './node-param-panel.vue'
import {
  loadPipelineNodes,
  applyNodeParams,
  buildNodeParams,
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
    stage: {
      type: String,
      default: 'dev',
    },
  },
  data() {
    return {
      loading: false,
      saving: false,
      loadSeq: 0,
      nodes: [],
    }
  },
  computed: {
    dialogTitle() {
      return this.pipelineName ? `参数配置 · ${this.pipelineName}` : '参数配置'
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
      if (!this.serviceId || !this.pipelineId) {
        this.nodes = []
        return
      }
      this.loadSeq++
      let seq = this.loadSeq
      this.loading = true
      Promise.all([
        loadPipelineNodes(this.pipelineId),
        bindingApi.getBindings(this.serviceId).catch(() => ({ data: [] })),
      ])
        .then(([nodes, bindingRes]) => {
          if (seq != this.loadSeq) {
            return
          }
          let list = (bindingRes && bindingRes.data) || []
          let binding = list.find((e) => e.stage == this.stage) || null
          // 开发阶段多条流水线各自保存参数覆盖，只取当前流水线的条目
          let nodeParams = ((binding && binding.nodeParams) || []).filter(
            (e) => !e.pipelineId || e.pipelineId == this.pipelineId
          )
          applyNodeParams(nodes, nodeParams)
          this.nodes = nodes
        })
        .catch(() => {
          if (seq == this.loadSeq) {
            this.nodes = []
          }
        })
        .finally(() => {
          if (seq == this.loadSeq) {
            this.loading = false
          }
        })
    },
    onInputsChange(node, value) {
      this.$set(node.bindings, 'inputs', value)
    },
    onAssertionsChange(node, value) {
      this.$set(node.bindings, 'assertions', value)
    },
    save() {
      if (!this.pipelineId) {
        return
      }
      this.saving = true
      bindingApi
        .saveBinding(this.serviceId, {
          stage: this.stage,
          pipelineId: this.pipelineId,
          nodeParams: buildNodeParams(this.pipelineId, this.nodes),
        })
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
