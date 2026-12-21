<template>
  <el-drawer
    :visible="visible"
    title="发布配置"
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
        <div class="app-head__sub">{{ headerSub }}</div>
      </div>

      <!-- 流水线：dev 可关联多个；staging / prod 每服务仅一条，初始化后不可删除 -->
      <div class="config-section">
        <div class="config-section__head">
          <span class="config-section__title">{{ sectionTitle }}</span>
          <span class="config-section__count">{{ countText }}</span>
          <div class="spacer"></div>
          <el-button
            size="mini"
            icon="el-icon-refresh"
            :loading="pipelinesLoading"
            :disabled="!serviceId"
            @click="loadAll"
            >刷新</el-button
          >
          <el-button
            v-if="isDevStage"
            type="primary"
            size="mini"
            icon="el-icon-circle-plus-outline"
            :disabled="!serviceId"
            @click="openTemplatePicker"
            >{{ addButtonText }}</el-button
          >
          <el-button
            v-else
            type="primary"
            size="mini"
            icon="el-icon-circle-plus-outline"
            :disabled="!serviceId || stagePipelines.length > 0"
            @click="openTemplatePicker"
            >{{ addButtonText }}</el-button
          >
        </div>
        <div class="config-section__desc">{{ sectionDesc }}</div>
        <el-table
          v-loading="pipelinesLoading"
          :data="stagePipelines"
          size="mini"
          style="width: 100%"
        >
          <template slot="empty">
            <span class="cell-sub">{{ emptyText }}</span>
          </template>
          <el-table-column label="流水线名称" min-width="190">
            <template slot-scope="scope">
              <div class="name-line">
                <span
                  class="name-text"
                  :title="scope.row.pipelineName || scope.row.pipelineId"
                  >{{ scope.row.pipelineName || scope.row.pipelineId }}</span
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
          <el-table-column
            label="操作"
            :width="isDevStage ? 140 : 110"
            fixed="right"
          >
            <template slot-scope="scope">
              <div class="row-actions">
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
                  v-if="isDevStage"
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
        更多发布配置（如发布参数、通知规则等）后续将在此扩展
      </div>
    </div>

    <template-picker
      :visible.sync="templatePickerVisible"
      :service-id="serviceId"
      :service-name="serviceName"
      :stage="stage"
      @created="onTemplateCreated"
    />

    <!-- 流水线编排编辑（节点增删改查与参数绑定） -->
    <pipeline-flow-editor
      :visible.sync="pipelineConfigVisible"
      :service-id="serviceId"
      :pipeline-id="pipelineConfigId"
      @saved="onPipelineConfigComplete"
    />

    <!-- 流水线节点参数配置（直接维护节点 bindings） -->
    <pipeline-param-dialog
      :visible.sync="paramVisible"
      :service-id="serviceId"
      :pipeline-id="paramPipelineId"
      :pipeline-name="paramPipelineName"
      @saved="onParamSaved"
    />
  </el-drawer>
</template>
<script>
import pipelineApi from '../../../http/Pipeline'
import TemplatePicker from './template-picker.vue'
import PipelineFlowEditor from './pipeline-flow-editor.vue'
import PipelineParamDialog from './pipeline-param-dialog.vue'
import { stageLabel } from '../../../lib/pipeline-schema'

export default {
  name: 'PublishConfigDrawer',
  components: { TemplatePicker, PipelineFlowEditor, PipelineParamDialog },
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
      templatePickerVisible: false,
      pipelineConfigVisible: false,
      pipelineConfigId: '',
      paramVisible: false,
      paramPipelineId: '',
      paramPipelineName: '',
    }
  },
  computed: {
    isDevStage() {
      return this.stage == 'dev'
    },
    stageText() {
      return stageLabel(this.stage)
    },
    // 当前阶段的流水线：dev 可多条；staging / prod 每服务唯一一条
    stagePipelines() {
      if (this.isDevStage) {
        return this.pipelines.filter((e) => !e.stage || e.stage == 'dev')
      }
      return this.pipelines.filter((e) => e && e.stage == this.stage)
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
    headerSub() {
      if (this.isDevStage) {
        return '服务级发布配置：管理当前环境的开发流水线，后续将扩展更多发布配置'
      }
      return `服务级发布配置：每个服务在${this.stageText}阶段仅有一条专属流水线，初始化后不可删除，可继续编排节点`
    },
    sectionTitle() {
      return this.isDevStage ? '开发流水线' : `${this.stageText}流水线`
    },
    countText() {
      if (this.isDevStage) {
        return `共 ${this.stagePipelines.length} 条`
      }
      return this.stagePipelines.length ? '已初始化 1 条' : '未初始化'
    },
    addButtonText() {
      return this.isDevStage
        ? '关联流水线模版'
        : `初始化${this.stageText}流水线`
    },
    sectionDesc() {
      if (this.isDevStage) {
        return '每个模版关联后会生成本服务独立的开发流水线，可关联多个；触发运行时选择要执行的流水线，「编排」调整阶段与步骤，「参数配置」维护节点参数'
      }
      return `每个服务在${this.stageText}阶段只能初始化一条流水线；初始化后流水线不可删除，点击「编排」可增删改查节点并配置应用维度的节点参数`
    },
    emptyText() {
      if (this.isDevStage) {
        return '还没有关联开发流水线模版，点击右上角「关联流水线模版」即可创建'
      }
      return `当前服务还没有${this.stageText}流水线，点击右上角「初始化${this.stageText}流水线」从平台模版创建`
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
    stage() {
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
    openTemplatePicker() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.templatePickerVisible = true
    },
    // 基于模版创建 / 初始化成功
    onTemplateCreated() {
      this.loadAll()
      this.$emit('changed')
    },
    openPipelineConfig(row) {
      this.pipelineConfigId = row.pipelineId
      this.pipelineConfigVisible = true
    },
    onPipelineConfigComplete() {
      this.loadAll()
      this.$emit('changed')
    },
    openParams(row) {
      this.paramPipelineId = row.pipelineId ? String(row.pipelineId) : ''
      this.paramPipelineName = row.pipelineName || ''
      this.paramVisible = true
    },
    onParamSaved() {
      this.loadAll()
      this.$emit('changed')
    },
    removeDevPipeline(row) {
      let name = row.pipelineName || row.pipelineId
      this.$confirm(
        `确认删除开发流水线【${name}】？流水线的执行历史会一并删除。`,
        '提示',
        { type: 'warning' }
      ).then(() => {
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
