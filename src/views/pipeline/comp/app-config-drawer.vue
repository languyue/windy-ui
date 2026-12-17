<template>
  <el-drawer
    :visible="visible"
    title="应用配置"
    size="820px"
    :wrapper-closable="false"
    @close="close"
  >
    <div class="config-body">
      <!-- 应用信息 -->
      <div class="app-head">
        <div class="app-head__main">
          <span class="app-head__name">{{
            serviceName || serviceId || '未选择服务'
          }}</span>
          <el-tag size="mini" :type="stageTagType"
            >{{ stageLabel(stage) }}环境</el-tag
          >
        </div>
        <div class="app-head__sub">
          服务级发布配置：管理当前环境关联的流水线，后续将扩展更多应用发布配置
        </div>
      </div>

      <!-- 关联流水线：开发阶段可关联多个模版，每次关联新建一条流水线 -->
      <div class="config-section">
        <div class="config-section__head">
          <span class="config-section__title">关联流水线</span>
          <span class="config-section__count">共 {{ devPipelines.length }} 条</span>
          <div class="spacer"></div>
          <el-button
            type="primary"
            size="mini"
            icon="el-icon-circle-plus-outline"
            :disabled="!serviceId"
            @click="openTemplatePicker"
            >关联流水线模版</el-button
          >
        </div>
        <div class="config-section__desc">
          每个模版关联后会生成本服务独立的开发流水线，可关联多个并切换当前使用；「编排」可调整流水线节点，「参数配置」可覆盖当前流水线的节点参数
        </div>
        <el-table
          v-loading="pipelinesLoading"
          :data="devPipelines"
          size="mini"
          style="width: 100%"
        >
          <template slot="empty">
            <span class="cell-sub">
              还没有关联开发流水线模版，点击右上角「关联流水线模版」即可创建
            </span>
          </template>
          <el-table-column label="流水线名称" min-width="190">
            <template slot-scope="scope">
              <div class="name-line">
                <span
                  class="name-text"
                  :title="scope.row.pipelineName || scope.row.pipelineId"
                  >{{ scope.row.pipelineName || scope.row.pipelineId }}</span
                >
                <el-tag
                  v-if="scope.row.pipelineId == currentPipelineId"
                  size="mini"
                  type="success"
                  class="current-tag"
                  >当前使用</el-tag
                >
              </div>
              <div class="cell-sub mono id-text" :title="scope.row.pipelineId">
                {{ shortId(scope.row.pipelineId) }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="来源模版" min-width="120">
            <template slot-scope="scope">
              <span
                class="cell-sub template-name"
                :title="scope.row.templateName || ''"
                >{{ scope.row.templateName || '手工创建' }}</span
              >
            </template>
          </el-table-column>
          <el-table-column label="更新时间" width="150">
            <template slot-scope="scope">
              <span class="cell-sub nowrap">{{
                scope.row.updateTime | dateFormat
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="216" fixed="right">
            <template slot-scope="scope">
              <div class="row-actions">
                <el-button
                  v-if="scope.row.pipelineId != currentPipelineId"
                  type="text"
                  size="mini"
                  @click="useDevPipeline(scope.row)"
                  >设为当前</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  @click="openPipelineConfig(scope.row)"
                  >编排</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  @click="openParams(scope.row)"
                  >参数配置</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  class="danger-text"
                  @click="removeDevPipeline(scope.row)"
                  >删除</el-button
                >
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 后续配置项预留入口 -->
      <div class="config-placeholder">
        <i class="el-icon-more-outline"></i>
        更多应用发布配置（如发布参数、通知规则、权限等）后续将在此扩展
      </div>
    </div>

    <template-picker
      :visible.sync="templatePickerVisible"
      :service-id="serviceId"
      :service-name="serviceName"
      @created="onTemplateCreated"
    />

    <!-- 开发流水线编排编辑 -->
    <el-dialog
      title="编排开发流水线"
      :visible.sync="pipelineConfigVisible"
      width="80%"
      append-to-body
      :destroy-on-close="true"
    >
      <pipeline-config
        v-if="pipelineConfigVisible"
        :operate="1"
        :pipeline="pipelineConfigId"
        :service="serviceId"
        @complete="onPipelineConfigComplete"
      />
    </el-dialog>

    <!-- 开发流水线节点参数配置（在当前应用配置内完成，不再跳转服务发布配置） -->
    <pipeline-param-dialog
      :visible.sync="paramVisible"
      :service-id="serviceId"
      :pipeline-id="paramPipelineId"
      :pipeline-name="paramPipelineName"
      stage="dev"
      @saved="onParamSaved"
    />
  </el-drawer>
</template>
<script>
import bindingApi from '../../../http/PipelineBinding'
import pipelineApi from '../../../http/Pipeline'
import TemplatePicker from './template-picker.vue'
import PipelineConfig from './pipeline-config.vue'
import PipelineParamDialog from './pipeline-param-dialog.vue'
import { stageLabel } from '../../../lib/pipeline-schema'

export default {
  name: 'AppConfigDrawer',
  components: { TemplatePicker, PipelineConfig, PipelineParamDialog },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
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
      pipelines: [],
      pipelinesLoading: false,
      currentPipelineId: '',
      templatePickerVisible: false,
      pipelineConfigVisible: false,
      pipelineConfigId: '',
      paramVisible: false,
      paramPipelineId: '',
      paramPipelineName: '',
      switching: false,
    }
  },
  computed: {
    // 开发阶段可关联多个开发流水线；预发/生产不走应用配置
    devPipelines() {
      return this.pipelines.filter(
        (e) => (!e.stage || e.stage == 'dev') && e.scope != 'system'
      )
    },
    stageTagType() {
      switch (this.stage) {
        case 'staging':
          return 'warning'
        case 'prod':
          return 'danger'
      }
      return 'primary'
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.loadAll()
      }
    },
    serviceId() {
      if (this.visible) {
        this.loadAll()
      }
    },
  },
  methods: {
    stageLabel(stage) {
      return stageLabel(stage)
    },
    shortId(id) {
      let text = id || ''
      if (text.length <= 14) {
        return text
      }
      return `${text.slice(0, 8)}…${text.slice(-4)}`
    },
    loadAll() {
      this.loadPipelines()
      this.loadBindings()
    },
    loadPipelines() {
      if (!this.serviceId) {
        this.pipelines = []
        return
      }
      this.pipelinesLoading = true
      pipelineApi
        .pipelineList(this.serviceId)
        .then((res) => {
          this.pipelines = res.data || []
        })
        .catch(() => {
          this.pipelines = []
        })
        .finally(() => {
          this.pipelinesLoading = false
        })
    },
    // 当前生效流水线以阶段绑定为准（dev 绑定指向当前使用的开发流水线）
    loadBindings() {
      if (!this.serviceId) {
        this.currentPipelineId = ''
        return
      }
      let stage = this.stage
      bindingApi
        .getBindings(this.serviceId)
        .then((res) => {
          let list = res.data || []
          let binding = list.find((e) => e.stage == stage) || null
          this.currentPipelineId = (binding && binding.pipelineId) || ''
        })
        .catch(() => {
          this.currentPipelineId = ''
        })
    },
    openTemplatePicker() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.templatePickerVisible = true
    },
    // 关联模版成功：后端已新建开发流水线并设为当前使用
    onTemplateCreated() {
      this.loadAll()
      this.$emit('changed')
    },
    useDevPipeline(row) {
      if (row.pipelineId == this.currentPipelineId) {
        return
      }
      this.$confirm(
        `确认将【${row.pipelineName || row.pipelineId}】设为当前使用的开发流水线？原当前流水线的节点参数覆盖将不再生效（流水线编排与历史记录保留）。`,
        '提示',
        { type: 'confirm' }
      ).then(() => {
        this.switchPipeline(row.pipelineId)
      })
    },
    switchPipeline(pipelineId, thenOpenParams) {
      if (this.switching) {
        return
      }
      this.switching = true
      bindingApi
        .saveBinding(this.serviceId, {
          stage: this.stage,
          pipelineId: pipelineId,
          nodeParams: [],
        })
        .then(() => {
          this.currentPipelineId = pipelineId
          this.$notify.success('已切换为当前使用的开发流水线')
          this.$emit('changed')
          if (thenOpenParams) {
            let row = this.devPipelines.find(
              (e) => e.pipelineId == pipelineId
            )
            this.openParamDialog(pipelineId, row && row.pipelineName)
          }
        })
        .catch(() => {})
        .finally(() => {
          this.switching = false
        })
    },
    openParamDialog(pipelineId, pipelineName) {
      this.paramPipelineId = pipelineId
      this.paramPipelineName = pipelineName || ''
      this.paramVisible = true
    },
    // 参数配置：当前使用行直接打开参数配置弹窗，否则先切换为当前使用
    openParams(row) {
      if (row.pipelineId == this.currentPipelineId) {
        this.openParamDialog(row.pipelineId, row.pipelineName)
        return
      }
      this.switchPipeline(row.pipelineId, true)
    },
    onParamSaved() {
      this.loadAll()
      this.$emit('changed')
    },
    openPipelineConfig(row) {
      this.pipelineConfigId = row.pipelineId
      this.pipelineConfigVisible = true
    },
    onPipelineConfigComplete() {
      this.pipelineConfigVisible = false
      this.loadAll()
      this.$emit('changed')
    },
    removeDevPipeline(row) {
      let name = row.pipelineName || row.pipelineId
      let isCurrent = row.pipelineId == this.currentPipelineId
      let message = isCurrent
        ? `确认删除当前使用的开发流水线【${name}】？删除后需要重新关联模版，流水线的执行历史会一并删除。`
        : `确认删除开发流水线【${name}】？流水线的执行历史会一并删除。`
      this.$confirm(message, '提示', { type: 'warning' }).then(() => {
        pipelineApi
          .deletePipeline(this.serviceId, row.pipelineId)
          .then(() => {
            this.$notify.success('删除成功')
            this.loadAll()
            this.$emit('changed')
          })
      })
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.config-body {
  padding: 0 20px 24px;
}
.app-head {
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.app-head__main {
  display: flex;
  align-items: center;
  gap: 8px;
}
.app-head__name {
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.app-head__sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.config-section {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.config-section__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
}
.config-section__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.config-section__count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.config-section__desc {
  padding: 10px 16px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.config-section ::v-deep .el-table th.el-table__cell {
  background: var(--wd-surface-2);
}
.config-section ::v-deep .el-table__empty-block {
  min-height: 96px;
}
.config-placeholder {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius);
  font-size: 12px;
  color: var(--wd-text-3);
}
.spacer {
  flex: 1;
}
.cell-main {
  font-size: 12px;
  color: var(--wd-text-1);
}
.name-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.name-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-1);
}
.current-tag {
  flex: none;
}
.id-text {
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.template-name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nowrap {
  white-space: nowrap;
}
.row-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.row-actions ::v-deep .el-button {
  margin-left: 0;
}
.cell-sub {
  font-size: 11px;
  color: var(--wd-text-3);
}
.mono {
  font-family: var(--wd-font-mono);
}
.danger-text {
  color: var(--wd-danger);
}
</style>
