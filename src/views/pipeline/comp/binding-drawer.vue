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
            <template v-if="isDev(item.value)">
              <el-select
                v-model="bindingForm[item.value].pipelineId"
                filterable
                clearable
                size="mini"
                placeholder="选择本服务的开发流水线"
                style="width: 300px"
                @change="onPipelineChange(item.value)"
              >
                <el-option
                  v-for="pipeline in pipelines"
                  :key="pipeline.pipelineId"
                  :label="pipeline.pipelineName"
                  :value="pipeline.pipelineId"
                ></el-option>
              </el-select>
              <el-button
                size="mini"
                icon="el-icon-copy-document"
                @click="openTemplatePicker"
                >从模版创建</el-button
              >
            </template>
            <template v-else>
              <span v-if="bindingForm[item.value].pipelineId" class="pipeline-readonly">
                {{ bindingForm[item.value].pipelineName ||
                bindingForm[item.value].pipelineId }}
              </span>
              <span v-else class="pipeline-readonly is-empty">平台还未配置</span>
              <el-tag
                size="mini"
                :type="item.value == 'prod' ? 'danger' : 'warning'"
                style="margin-left: 8px"
                >全公司共用</el-tag
              >
            </template>
            <div class="spacer"></div>
            <el-button
              type="primary"
              size="mini"
              :loading="saving"
              :disabled="!bindingForm[item.value].pipelineId"
              @click="saveStage(item.value)"
              >保存</el-button
            >
          </div>
          <div class="stage-tip">
            <template v-if="isDev(item.value)">
              开发流水线由服务自主维护；创建后可到「流水线」页面继续增删节点
            </template>
            <template v-else>
              预发 / 生产流水线由平台统一维护，服务只能覆盖节点参数，不能改编排
            </template>
          </div>

          <div v-if="!bindingForm[item.value].pipelineId" class="empty-tip">
            {{ isDev(item.value) ? '还没有选择开发流水线' : '平台还没有配置该阶段的系统流水线，请联系管理员' }}
          </div>
          <div
            v-else-if="loadingStage == item.value"
            class="empty-tip"
          >
            加载节点参数...
          </div>
          <div v-else-if="!stageNodes[item.value].length" class="empty-tip">
            该流水线还没有可配置的节点
          </div>
          <el-collapse
            v-else
            v-model="activeNodes[item.value]"
            class="node-collapse"
          >
            <el-collapse-item
              v-for="node in stageNodes[item.value]"
              :key="node.nodeId"
              :name="node.nodeId"
            >
              <template slot="title">
                <span class="node-title">{{ node.nodeName }}</span>
                <el-tag size="mini" type="info" class="node-tag">{{
                  node.stageName
                }}</el-tag>
                <span class="node-sub">{{ node.executeType }}</span>
              </template>
              <div class="node-section-title">参数</div>
              <param-schema-form
                :inputs="node.definition.inputs"
                :value="node.bindings.inputs"
                editable-at="service"
                :service-id="serviceId"
                @input="onNodeInputsChange(item.value, node, $event)"
              />
              <div class="node-section-title">断言</div>
              <assertion-table
                :assertions="node.definition.assertions"
                :value="node.bindings.assertions"
                editable-at="service"
                @input="onNodeAssertionsChange(item.value, node, $event)"
              />
            </el-collapse-item>
          </el-collapse>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog
      title="从模版创建开发流水线"
      :visible.sync="pickerVisible"
      width="660px"
      append-to-body
      :close-on-click-modal="false"
      @close="resetPicker"
    >
      <el-form :inline="true" size="mini" @submit.native.prevent>
        <el-form-item label="模版名称">
          <el-input
            v-model="pickerQuery"
            clearable
            placeholder="请输入模版名称"
            style="width: 200px"
            @keyup.enter.native="loadTemplates"
          ></el-input>
        </el-form-item>
        <el-form-item>
          <el-button icon="el-icon-search" @click="loadTemplates">查询</el-button>
        </el-form-item>
      </el-form>
      <el-table
        v-loading="pickerLoading"
        :data="filteredTemplates"
        size="mini"
        max-height="300"
        highlight-current-row
        @row-click="selectTemplate"
      >
        <el-table-column label="模版名称" min-width="180">
          <template slot-scope="scope">
            <span>{{ scope.row.templateName }}</span>
            <el-tag
              v-if="scope.row.builtIn == 1"
              size="mini"
              type="warning"
              style="margin-left: 6px"
              >内置</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="适用阶段" width="90">
          <template slot-scope="scope">
            <el-tag size="mini" type="info">{{ stageLabel(scope.row.stage) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="stageCount" label="阶段数" width="80"></el-table-column>
        <el-table-column prop="description" label="说明" min-width="160">
          <template slot-scope="scope">
            <span class="muted">{{ scope.row.description || '-' }}</span>
          </template>
        </el-table-column>
      </el-table>
      <el-form label-width="90px" size="mini" style="margin-top: 12px">
        <el-form-item label="流水线名称" required>
          <el-input
            v-model="pickerName"
            placeholder="选择模版后自动填充"
          ></el-input>
        </el-form-item>
      </el-form>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="开发阶段流水线由服务自主维护"
        description="创建后可到「流水线」页面继续增删节点；重复创建会替换本服务开发阶段当前使用的流水线，旧流水线与历史记录保留。"
      ></el-alert>
      <span slot="footer">
        <el-button size="mini" @click="pickerVisible = false">取 消</el-button>
        <el-button
          type="primary"
          size="mini"
          :loading="creating"
          :disabled="!pickedTemplate || !pickerName"
          @click="submitPick"
          >创 建 并 使 用</el-button
        >
      </span>
    </el-dialog>
  </el-drawer>
</template>
<script>
import bindingApi from '../../../http/PipelineBinding'
import pipelineApi from '../../../http/Pipeline'
import actionApi from '../../../http/PipelineAction'
import templateApi from '../../../http/PipelineTemplate'
import ParamSchemaForm from './param-schema-form.vue'
import AssertionTable from './assertion-table.vue'
import {
  STAGE_OPTIONS,
  stageLabel,
  toDefinition,
} from '../../../lib/pipeline-schema'

export default {
  name: 'BindingDrawer',
  components: { ParamSchemaForm, AssertionTable },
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
      default: 'dev',
    },
  },
  data() {
    return {
      stages: STAGE_OPTIONS.filter((e) => e.value != 'common'),
      activeStage: 'dev',
      pipelines: [],
      bindingForm: {
        dev: { pipelineId: '', pipelineName: '', mode: 'service', nodeParams: [] },
        staging: { pipelineId: '', pipelineName: '', mode: 'system', nodeParams: [] },
        prod: { pipelineId: '', pipelineName: '', mode: 'system', nodeParams: [] },
      },
      stageNodes: {
        dev: [],
        staging: [],
        prod: [],
      },
      activeNodes: {
        dev: [],
        staging: [],
        prod: [],
      },
      loadingStage: '',
      saving: false,
      pickerVisible: false,
      pickerLoading: false,
      pickerQuery: '',
      templates: [],
      pickedTemplate: null,
      pickerName: '',
      creating: false,
    }
  },
  computed: {
    // 开发阶段可拉取适用于 dev / common 的模版；预发/生产不走这里
    filteredTemplates() {
      return this.templates.filter(
        (e) => !e.stage || e.stage == 'dev' || e.stage == 'common'
      )
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.activeStage = this.stage || 'dev'
        this.init()
      }
    },
  },
  methods: {
    init() {
      this.bindingForm = {
        dev: { pipelineId: '', pipelineName: '', mode: 'service', nodeParams: [] },
        staging: { pipelineId: '', pipelineName: '', mode: 'system', nodeParams: [] },
        prod: { pipelineId: '', pipelineName: '', mode: 'system', nodeParams: [] },
      }
      this.stageNodes = { dev: [], staging: [], prod: [] }
      this.loadPipelines()
      this.loadBindings()
    },
    stageLabel(stage) {
      return stageLabel(stage)
    },
    isDev(stage) {
      return stage == 'dev'
    },
    loadPipelines() {
      if (!this.serviceId) {
        return
      }
      pipelineApi.pipelineList(this.serviceId).then((res) => {
        this.pipelines = res.data || []
      })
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
                mode: item.mode || (item.stage == 'dev' ? 'service' : 'system'),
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
    onPipelineChange(stage) {
      this.bindingForm[stage].nodeParams = []
      this.stageNodes[stage] = []
      if (!this.bindingForm[stage].pipelineId) {
        return
      }
      this.loadStageNodes(stage)
    },
    loadStageNodes(stage) {
      let pipelineId = this.bindingForm[stage].pipelineId
      if (!pipelineId) {
        return
      }
      this.loadingStage = stage
      pipelineApi
        .queryPipeline(pipelineId)
        .then((res) => {
          let stageList = (res.data && res.data.stageList) || []
          let flat = []
          stageList.forEach((item) => {
            let stageNodes = item.nodes || []
            stageNodes.forEach((node) => {
              flat.push({
                stageId: item.stageId,
                stageName: item.stageName,
                nodeId: node.nodeId,
                nodeName: node.nodeName,
                actionId:
                  (node.configDetail && node.configDetail.actionId) || node.actionId,
                executeType: node.executeType || '',
                bindings: { inputs: {}, assertions: {} },
              })
            })
          })
          let actionIds = []
          flat.forEach((node) => {
            if (node.actionId && !actionIds.includes(node.actionId)) {
              actionIds.push(node.actionId)
            }
          })
          return Promise.all(
            actionIds.map((actionId) => {
              return actionApi
                .getAction(actionId)
                .then((detail) => {
                  return { actionId: actionId, action: detail.data || {} }
                })
                .catch(() => {
                  return { actionId: actionId, action: {} }
                })
            })
          ).then((details) => {
            let definitionMap = {}
            details.forEach((item) => {
              definitionMap[item.actionId] = toDefinition(item.action)
            })
            let nodeParams = this.bindingForm[stage].nodeParams || []
            flat.forEach((node) => {
              node.definition =
                definitionMap[node.actionId] || toDefinition(null)
              if (!node.executeType) {
                let detail = details.find((e) => e.actionId == node.actionId)
                node.executeType =
                  (detail && detail.action && detail.action.executeType) || ''
              }
              nodeParams.forEach((param) => {
                if (
                  param.nodeId &&
                  param.nodeId != node.nodeId
                ) {
                  return
                }
                if (param.nodeId == null && param.stageId != node.stageId) {
                  return
                }
                let scope = param.scope == 'assertions' ? 'assertions' : 'inputs'
                node.bindings[scope][param.key] = param.value
              })
            })
            this.stageNodes[stage] = flat
            this.activeNodes[stage] = flat.slice(0, 1).map((e) => e.nodeId)
          })
        })
        .finally(() => {
          this.loadingStage = ''
        })
    },
    onNodeInputsChange(stage, node, value) {
      this.$set(node.bindings, 'inputs', value)
    },
    onNodeAssertionsChange(stage, node, value) {
      this.$set(node.bindings, 'assertions', value)
    },
    openTemplatePicker() {
      this.pickerVisible = true
      this.loadTemplates()
    },
    loadTemplates() {
      this.pickerLoading = true
      templateApi
        .getTemplatePage(1, 100, this.pickerQuery, '')
        .then((res) => {
          let page = res.data || {}
          this.templates = page.data || []
        })
        .catch(() => {
          this.templates = []
        })
        .finally(() => {
          this.pickerLoading = false
        })
    },
    selectTemplate(row) {
      this.pickedTemplate = row
      this.pickerName = `${row.templateName}-开发`
    },
    // 服务自助拉取：后端会同时写入本服务 dev 阶段的绑定
    submitPick() {
      if (!this.pickedTemplate) {
        return
      }
      this.creating = true
      templateApi
        .copyTemplate(this.pickedTemplate.templateId, {
          serviceId: this.serviceId,
          stage: 'dev',
          pipelineName: this.pickerName,
        })
        .then(() => {
          this.$notify.success('已创建开发流水线并设为当前使用')
          this.pickerVisible = false
          this.loadPipelines()
          this.loadBindings()
          this.$emit('saved')
        })
        .finally(() => {
          this.creating = false
        })
    },
    resetPicker() {
      this.pickerQuery = ''
      this.templates = []
      this.pickedTemplate = null
      this.pickerName = ''
    },
    // 节点覆盖值 → nodeParams 扁平数组（整存整取）
    buildNodeParams(stage) {
      let pipelineId = this.bindingForm[stage].pipelineId
      let params = []
      this.stageNodes[stage].forEach((node) => {
        Object.keys(node.bindings.inputs || {}).forEach((key) => {
          params.push({
            pipelineId: pipelineId,
            stageId: node.stageId,
            nodeId: node.nodeId,
            scope: 'inputs',
            key: key,
            value: node.bindings.inputs[key],
          })
        })
        Object.keys(node.bindings.assertions || {}).forEach((key) => {
          params.push({
            pipelineId: pipelineId,
            stageId: node.stageId,
            nodeId: node.nodeId,
            scope: 'assertions',
            key: key,
            value: node.bindings.assertions[key],
          })
        })
      })
      return params
    },
    saveStage(stage) {
      let pipelineId = this.bindingForm[stage].pipelineId
      if (!pipelineId) {
        this.$message.warning(
          this.isDev(stage) ? '请先选择流水线' : '平台还未配置该阶段的系统流水线'
        )
        return
      }
      this.saving = true
      // dev 阶段后端允许改 pipelineId；staging / prod 后端按系统当前值处理，忽略不一致
      bindingApi
        .saveBinding(this.serviceId, {
          stage: stage,
          pipelineId: pipelineId,
          nodeParams: this.buildNodeParams(stage),
        })
        .then(() => {
          this.$notify.success('保存成功')
          this.$emit('saved')
        })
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
.spacer {
  flex: 1;
}
.pipeline-readonly {
  font-size: 13px;
  color: var(--wd-text-1);
}
.pipeline-readonly.is-empty {
  color: var(--wd-text-3);
}
.muted {
  color: var(--wd-text-3);
}
.stage-line .el-button {
  margin-left: 10px;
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
.node-title {
  font-size: 13px;
  color: var(--wd-text-1);
}
.node-tag {
  margin-left: 8px;
}
.node-sub {
  margin-left: 8px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.node-section-title {
  font-size: 12px;
  color: var(--wd-text-3);
  margin: 10px 0 4px 0;
}
.node-collapse {
  border-top: none;
}
</style>
