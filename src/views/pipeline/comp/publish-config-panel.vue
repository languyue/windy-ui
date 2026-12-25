<template>
  <div class="publish-panel">
    <!-- 只读权限提示：无发布管理权限时仅可查看 -->
    <div v-if="readonly" class="publish-panel__readonly">
      <i class="el-icon-view"></i>
      当前账号没有发布管理权限，流水线配置仅可查看，无法初始化、编排或修改参数
    </div>

    <div class="publish-panel__head">
      <span class="publish-panel__title">{{ sectionTitle }}</span>
      <span class="publish-panel__count">{{ countText }}</span>
      <div class="spacer"></div>
      <el-button
        size="mini"
        icon="el-icon-refresh"
        :loading="loading"
        :disabled="!serviceId"
        @click="$emit('refresh')"
        >刷新</el-button
      >
      <el-button
        v-if="!readonly"
        type="primary"
        size="mini"
        icon="el-icon-circle-plus-outline"
        :disabled="!serviceId || (!isDevStage && stagePipelines.length > 0)"
        @click="openTemplatePicker"
        >{{ addButtonText }}</el-button
      >
    </div>
    <div class="publish-panel__desc">{{ sectionDesc }}</div>

    <el-table
      v-loading="loading"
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
        v-if="!readonly"
        label="操作"
        :width="actionColumnWidth"
        fixed="right"
      >
        <template slot-scope="scope">
          <div class="row-actions">
            <el-button
              v-if="isDevStage || isPrStage"
              type="text"
              size="mini"
              @click="openPipelineConfig(scope.row)"
              >编排</el-button
            >
            <el-button type="text" size="mini" @click="openParams(scope.row)"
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

    <!-- 写操作子弹层：只读权限下不挂载 -->
    <template v-if="!readonly">
      <template-picker
        :visible.sync="templatePickerVisible"
        :service-id="serviceId"
        :service-name="serviceName"
        :stage="stage"
        @created="onPipelineChanged"
      />

      <pipeline-flow-editor
        :visible.sync="pipelineConfigVisible"
        :service-id="serviceId"
        :pipeline-id="pipelineConfigId"
        @saved="onPipelineChanged"
      />

      <pipeline-param-dialog
        :visible.sync="paramVisible"
        :service-id="serviceId"
        :pipeline-id="paramPipelineId"
        :pipeline-name="paramPipelineName"
        :stage="stage"
        @saved="onPipelineChanged"
      />
    </template>
  </div>
</template>
<script>
import pipelineApi from '../../../http/Pipeline'
import TemplatePicker from './template-picker.vue'
import PipelineFlowEditor from './pipeline-flow-editor.vue'
import PipelineParamDialog from './pipeline-param-dialog.vue'
import { stageLabel } from '../../../lib/pipeline-schema'

export default {
  name: 'PublishConfigPanel',
  components: { TemplatePicker, PipelineFlowEditor, PipelineParamDialog },
  props: {
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
      type: String,
      default: '',
    },
    // 环境阶段：dev 可关联多条；staging / prod 每服务仅一条，初始化后不可删除
    stage: {
      type: String,
      default: 'dev',
    },
    // 服务全量流水线列表：由外层拉取一次后传入，面板内按 stage 过滤
    pipelines: {
      type: Array,
      default: () => [],
    },
    loading: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      templatePickerVisible: false,
      pipelineConfigVisible: false,
      pipelineConfigId: '',
      paramVisible: false,
      paramPipelineId: '',
      paramPipelineName: '',
    }
  },
  computed: {
    // 与发布工作台共用 m10005 权限码；没有该权限时只读展示
    canManage() {
      let list =
        (this.$store && this.$store.state && this.$store.state.rbacList) || []
      return list.indexOf('m10005') > -1
    },
    readonly() {
      return !this.canManage
    },
    isDevStage() {
      return this.stage == 'dev'
    },
    isPrStage() {
      return this.stage == 'pr'
    },
    actionColumnWidth() {
      if (this.isDevStage) {
        return 140
      }
      return this.isPrStage ? 110 : 80
    },
    stageText() {
      return stageLabel(this.stage)
    },
    stagePipelines() {
      if (this.isDevStage) {
        return this.pipelines.filter((e) => !e || !e.stage || e.stage == 'dev')
      }
      return this.pipelines.filter((e) => e && e.stage == this.stage)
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
      if (this.stage == 'pr') {
        return '每个服务固定一条 PR 发布流水线：创建 PR 后自动触发，需同时包含「PR审核」与「合并PR」节点；初始化后不可删除，点击「编排」可增删改查节点'
      }
      return `每个服务在${this.stageText}阶段只能初始化一条流水线；初始化后流水线不可删除，节点由平台模版统一维护，点击「参数配置」可维护应用维度的节点参数`
    },
    emptyText() {
      if (this.isDevStage) {
        return this.readonly
          ? '还没有关联开发流水线'
          : '还没有关联开发流水线模版，点击右上角「关联流水线模版」即可创建'
      }
      return this.readonly
        ? `当前服务还没有${this.stageText}流水线`
        : `当前服务还没有${this.stageText}流水线，点击右上角「初始化${this.stageText}流水线」从平台模版创建`
    },
  },
  methods: {
    shortId(id) {
      let text = id || ''
      if (text.length <= 14) {
        return text
      }
      return `${text.slice(0, 8)}…${text.slice(-4)}`
    },
    openTemplatePicker() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      if (!this.isDevStage && this.stagePipelines.length > 0) {
        return
      }
      this.templatePickerVisible = true
    },
    onPipelineChanged() {
      this.$emit('changed')
    },
    openPipelineConfig(row) {
      this.pipelineConfigId = row.pipelineId
      this.pipelineConfigVisible = true
    },
    openParams(row) {
      this.paramPipelineId = row.pipelineId ? String(row.pipelineId) : ''
      this.paramPipelineName = row.pipelineName || ''
      this.paramVisible = true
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
            this.$emit('changed')
          })
      })
    },
  },
}
</script>
<style scoped>
.publish-panel__readonly {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 10px 16px 0;
  padding: 8px 10px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-size: 12px;
  color: var(--wd-text-2);
}
.publish-panel__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px 0;
}
.publish-panel__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.publish-panel__count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.publish-panel__desc {
  padding: 6px 16px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.spacer {
  flex: 1;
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
.publish-panel ::v-deep .el-table th.el-table__cell {
  background: var(--wd-surface-2);
}
.publish-panel ::v-deep .el-table__empty-block {
  min-height: 96px;
}
</style>
