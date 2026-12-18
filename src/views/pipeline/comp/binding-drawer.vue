<template>
  <el-drawer
    :visible="visible"
    title="服务发布配置"
    size="760px"
    :wrapper-closable="false"
    @close="close"
  >
    <div class="drawer-body">
      <el-tabs v-model="activeStage">
        <el-tab-pane
          v-for="item in stages"
          :key="item.value"
          :label="item.label"
          :name="item.value"
        >
          <div class="stage-line">
            <span class="line-label">使用流水线</span>
            <span
              v-if="bindingForm[item.value].pipelineId"
              class="pipeline-readonly"
            >
              {{
                bindingForm[item.value].pipelineName ||
                bindingForm[item.value].pipelineId
              }}
            </span>
            <span v-else class="pipeline-readonly is-empty">平台还未配置</span>
            <template v-if="bindingForm[item.value].pipelineId">
              <el-tag
                v-if="isDedicated(item.value)"
                size="mini"
                :type="item.value == 'prod' ? 'danger' : 'warning'"
                style="margin-left: 8px"
                >应用专用</el-tag
              >
              <el-tag
                v-else
                size="mini"
                :type="item.value == 'prod' ? 'danger' : 'warning'"
                style="margin-left: 8px"
                >全公司共用</el-tag
              >
            </template>
          </div>
          <div class="stage-tip">
            预发 / 生产流水线及节点参数由系统管理员通过模版应用统一维护（默认全公司共用一条，可按应用指定专用流水线），此处仅可查看，不能改编排与参数
          </div>

          <div v-if="!bindingForm[item.value].pipelineId" class="empty-tip">
            平台还没有配置该阶段的系统流水线，请联系管理员
          </div>
          <div v-else-if="loadingStage == item.value" class="empty-tip">
            加载节点参数...
          </div>
          <div v-else-if="!stageNodes[item.value].length" class="empty-tip">
            该流水线还没有可配置的节点
          </div>
          <node-param-panel
            v-else
            :nodes="stageNodes[item.value]"
            :service-id="serviceId"
            editable-at="readonly"
          />
        </el-tab-pane>
      </el-tabs>
    </div>
  </el-drawer>
</template>
<script>
import bindingApi from '../../../http/PipelineBinding'
import NodeParamPanel from './node-param-panel.vue'
import { STAGE_OPTIONS } from '../../../lib/pipeline-schema'
import { loadPipelineNodes, applyNodeParams } from '../../../lib/pipeline-nodes'

// 开发阶段的流水线由开发环境「发布配置」维护，此处只读处理预发 / 生产
const PUBLISH_STAGES = STAGE_OPTIONS.filter((e) => e.value != 'dev')

export default {
  name: 'BindingDrawer',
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
    stage: {
      type: String,
      default: 'staging',
    },
  },
  data() {
    return {
      stages: PUBLISH_STAGES,
      activeStage: 'staging',
      bindingForm: {
        staging: {
          pipelineId: '',
          pipelineName: '',
          mode: 'system',
          nodeParams: [],
        },
        prod: {
          pipelineId: '',
          pipelineName: '',
          mode: 'system',
          nodeParams: [],
        },
      },
      stageNodes: {
        staging: [],
        prod: [],
      },
      loadingStage: '',
    }
  },
  watch: {
    visible(value) {
      if (value) {
        this.activeStage = this.resolveStage(this.stage)
        this.init()
      }
    },
  },
  methods: {
    resolveStage(stage) {
      return PUBLISH_STAGES.some((e) => e.value == stage)
        ? stage
        : PUBLISH_STAGES[0].value
    },
    init() {
      this.bindingForm = {
        staging: {
          pipelineId: '',
          pipelineName: '',
          mode: 'system',
          nodeParams: [],
        },
        prod: {
          pipelineId: '',
          pipelineName: '',
          mode: 'system',
          nodeParams: [],
        },
      }
      this.stageNodes = { staging: [], prod: [] }
      this.loadBindings()
    },
    isDedicated(stage) {
      return (
        !!this.bindingForm[stage] && this.bindingForm[stage].mode === 'dedicated'
      )
    },
    loadBindings() {
      if (!this.serviceId) {
        return
      }
      bindingApi
        .getBindings(this.serviceId)
        .then((res) => {
          let list = res.data || []
          list.forEach((item) => {
            if (this.bindingForm[item.stage]) {
              this.bindingForm[item.stage] = {
                pipelineId: item.pipelineId,
                pipelineName: item.pipelineName || '',
                mode: item.mode || 'system',
                nodeParams: item.nodeParams || [],
              }
            }
          })
          this.stages.forEach((item) => {
            if (this.bindingForm[item.value].pipelineId) {
              this.loadStageNodes(item.value)
            }
          })
        })
        .catch(() => {})
    },
    loadStageNodes(stage) {
      let pipelineId = this.bindingForm[stage].pipelineId
      if (!pipelineId) {
        return
      }
      this.loadingStage = stage
      loadPipelineNodes(pipelineId)
        .then((nodes) => {
          // 流水线被切换后丢弃过期响应
          if (this.bindingForm[stage].pipelineId != pipelineId) {
            return
          }
          let nodeParams = this.bindingForm[stage].nodeParams || []
          applyNodeParams(nodes, nodeParams)
          this.stageNodes[stage] = nodes
        })
        .catch(() => {
          if (this.bindingForm[stage].pipelineId == pipelineId) {
            this.stageNodes[stage] = []
          }
        })
        .finally(() => {
          if (this.loadingStage == stage) {
            this.loadingStage = ''
          }
        })
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.drawer-body {
  padding: 0 20px 20px 20px;
}
.stage-line {
  display: flex;
  align-items: center;
}
.line-label {
  font-size: 13px;
  color: var(--wd-text-2);
  margin-right: 10px;
}
.pipeline-readonly {
  font-size: 13px;
  color: var(--wd-text-1);
}
.pipeline-readonly.is-empty {
  color: var(--wd-text-3);
}
.stage-tip {
  font-size: 12px;
  color: var(--wd-text-3);
  margin: 8px 0 12px 0;
}
.empty-tip {
  padding: 12px 0;
  color: var(--wd-text-3);
  font-size: 12px;
}
</style>
