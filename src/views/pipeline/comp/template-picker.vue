<template>
  <el-dialog
    :title="title"
    :visible="visible"
    width="680px"
    append-to-body
    :close-on-click-modal="false"
    @close="close"
  >
    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="picker-tip"
      :title="alertTitle"
      :description="alertDesc"
    ></el-alert>

    <!-- 目标服务 -->
    <div class="target-row">
      <span class="target-row__label">目标服务</span>
      <el-select
        v-if="showServiceSelect"
        v-model="form.serviceId"
        size="mini"
        filterable
        placeholder="请选择服务"
        style="width: 260px"
        @change="onTargetServiceChange"
      >
        <el-option
          v-for="item in services"
          :key="item.serviceId"
          :label="item.serviceName"
          :value="item.serviceId"
        ></el-option>
      </el-select>
      <span v-else class="target-row__value">{{ readonlyServiceText }}</span>
    </div>

    <!-- 已指定模版：直接展示模版摘要并关联 -->
    <div v-if="presetTemplate" class="preset-card">
      <div class="preset-card__title">
        <span>{{ presetTemplate.templateName }}</span>
        <el-tag
          v-if="presetTemplate.builtIn == 1"
          size="mini"
          type="warning"
          >内置</el-tag
        >
        <el-tag size="mini" type="primary">{{
          stageLabel(presetTemplate.stage)
        }}</el-tag>
        <el-tag v-if="isLinked(presetTemplate)" size="mini" type="success">{{
          linkedTagText
        }}</el-tag>
      </div>
      <div class="preset-card__meta">
        阶段数：{{ presetTemplate.stageCount || 0 }} · 说明：{{
          presetTemplate.description || '-'
        }}
      </div>
      <div v-if="isLinked(presetTemplate)" class="preset-card__warn">
        {{ presetWarnText }}
      </div>
    </div>

    <!-- 选择模版：已关联过的模版不可再选 -->
    <template v-else>
      <div class="picker-sub">
        <span class="picker-sub__title">选择模版</span>
        <span class="picker-sub__hint">{{ subHint }}</span>
      </div>
      <el-form
        :inline="true"
        size="mini"
        class="picker-query"
        @submit.native.prevent
      >
        <el-form-item>
          <el-input
            v-model="query"
            clearable
            placeholder="输入模版名称搜索"
            style="width: 200px"
            @keyup.enter.native="loadTemplates"
          ></el-input>
        </el-form-item>
        <el-form-item>
          <el-button icon="el-icon-search" @click="loadTemplates"
            >查询</el-button
          >
        </el-form-item>
      </el-form>
      <el-table
        v-loading="loading || linkedLoading"
        :data="filteredTemplates"
        size="mini"
        max-height="300"
        :row-class-name="rowClassName"
        @row-click="selectTemplate"
      >
        <template slot="empty">
          <span class="muted">{{ emptyText }}</span>
        </template>
        <el-table-column width="46" align="center">
          <template slot-scope="scope">
            <el-radio
              v-model="pickedTemplateId"
              :label="scope.row.templateId"
              :disabled="isLinked(scope.row)"
              @change="selectTemplate(scope.row)"
            ></el-radio>
          </template>
        </el-table-column>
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
            <el-tag
              v-if="isLinked(scope.row)"
              size="mini"
              type="success"
              style="margin-left: 6px"
              >{{ linkedTagText }}</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="适用阶段" width="90">
          <template slot-scope="scope">
            <el-tag size="mini" type="primary">{{
              stageLabel(scope.row.stage)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="stageCount" label="阶段数" width="80">
        </el-table-column>
        <el-table-column prop="description" label="说明" min-width="160">
          <template slot-scope="scope">
            <span class="muted">{{ scope.row.description || '-' }}</span>
          </template>
        </el-table-column>
      </el-table>
    </template>

    <!-- 选中后的创建摘要 -->
    <div v-if="pickedTemplate && !isLinked(pickedTemplate)" class="pick-summary">
      {{ pickSummaryText }}
    </div>

    <span slot="footer">
      <el-button size="mini" @click="close">取 消</el-button>
      <el-button
        type="primary"
        size="mini"
        :loading="creating"
        :disabled="!canSubmit"
        @click="submitPick"
        >{{ submitText }}</el-button
      >
    </span>
  </el-dialog>
</template>
<script>
import templateApi from '../../../http/PipelineTemplate'
import pipelineApi from '../../../http/Pipeline'
import { stageLabel } from '../../../lib/pipeline-schema'

export default {
  name: 'TemplatePicker',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      default: '关联流水线模版',
    },
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
      type: String,
      default: '',
    },
    // 目标阶段：dev 可关联多条；staging / prod 每服务每阶段仅能初始化一次
    stage: {
      type: String,
      default: 'dev',
    },
    // 传入服务列表时可选择目标服务（模版管理页使用）；不传则固定关联到 serviceId
    services: {
      type: Array,
      default: null,
    },
    // 已指定模版时跳过模版选择，直接关联该模版（模版管理页行操作使用）
    presetTemplate: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      loading: false,
      linkedLoading: false,
      query: '',
      templates: [],
      // 当前目标服务已关联的阶段模版ID（dev：已关联的模版不可重复选择）
      linkedTemplateIds: [],
      // 预发 / 生产：当前目标服务该阶段是否已有流水线（有则不可重复初始化）
      stagePipelineExists: false,
      pickedTemplate: null,
      pickedTemplateId: '',
      creating: false,
      form: {
        serviceId: '',
      },
    }
  },
  computed: {
    isDevStage() {
      return !this.stage || this.stage == 'dev'
    },
    stageText() {
      return stageLabel(this.stage || 'dev')
    },
    showServiceSelect() {
      return Array.isArray(this.services) && this.services.length > 0
    },
    readonlyServiceText() {
      return this.serviceName || this.serviceId || '请先选择服务'
    },
    targetServiceText() {
      if (this.showServiceSelect) {
        let matched = this.services.find(
          (e) => e.serviceId == this.form.serviceId
        )
        return (matched && matched.serviceName) || this.form.serviceId || ''
      }
      return this.readonlyServiceText
    },
    alertTitle() {
      if (this.isDevStage) {
        return '选择一条开发流水线模版，基于模版创建新的开发流水线'
      }
      return `选择一条${this.stageText}流水线模版，为本服务初始化${this.stageText}流水线`
    },
    alertDesc() {
      if (this.isDevStage) {
        return '关联后会基于所选模版为服务复制创建一条新的开发流水线；已关联的流水线及执行历史会保留。'
      }
      return `每个服务在${this.stageText}阶段只能有一条流水线，初始化后可在工作台继续编排节点，但流水线不可删除；平台模版仅作为初始化来源，后续修改模版不影响已初始化流水线。`
    },
    subHint() {
      if (this.isDevStage) {
        return '已关联过的模版不可重复选择'
      }
      if (this.stagePipelineExists) {
        return `当前服务已有${this.stageText}流水线，不可重复初始化`
      }
      return '请选择一条模版进行初始化'
    },
    emptyText() {
      return `暂无适用于${this.isDevStage ? '开发' : this.stageText}阶段的流水线模版`
    },
    linkedTagText() {
      return this.isDevStage ? '已关联' : '已初始化'
    },
    presetWarnText() {
      if (this.isDevStage) {
        return '当前服务已关联该模版，不能重复关联，请切换其他服务'
      }
      return `当前服务已存在${this.stageText}流水线，不能重复初始化，请切换其他服务`
    },
    pickSummaryText() {
      if (this.isDevStage) {
        return `将基于模版「${this.pickedTemplate.templateName}」为服务「${this.targetServiceText}」创建一条新的开发流水线`
      }
      return `将基于模版「${this.pickedTemplate.templateName}」为服务「${this.targetServiceText}」初始化${this.stageText}流水线`
    },
    submitText() {
      if (this.isDevStage) {
        return '基于模版创建流水线'
      }
      return `初始化${this.stageText}流水线`
    },
    // 只允许选择目标阶段的模版
    filteredTemplates() {
      if (this.isDevStage) {
        return this.templates.filter((e) => !e.stage || e.stage == 'dev')
      }
      return this.templates.filter((e) => e.stage == this.stage)
    },
    canSubmit() {
      return (
        !!this.pickedTemplate &&
        !!this.form.serviceId &&
        !this.linkedLoading &&
        !this.isLinked(this.pickedTemplate)
      )
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.init()
      }
    },
  },
  methods: {
    stageLabel(stage) {
      return stageLabel(stage)
    },
    init() {
      let storeServiceId = this.$store.state.serviceId || ''
      let matched = this.showServiceSelect
        ? this.services.find((e) => e.serviceId == storeServiceId)
        : null
      this.query = ''
      this.templates = []
      this.linkedTemplateIds = []
      this.stagePipelineExists = false
      this.creating = false
      this.pickedTemplate = this.presetTemplate || null
      this.pickedTemplateId = this.presetTemplate
        ? this.presetTemplate.templateId
        : ''
      this.form = {
        serviceId:
          this.serviceId ||
          (this.showServiceSelect
            ? (matched && matched.serviceId) || this.services[0].serviceId
            : ''),
      }
      this.loadLinkedTemplates()
      if (!this.pickedTemplate) {
        this.loadTemplates()
      }
    },
    loadTemplates() {
      this.loading = true
      templateApi
        .getTemplatePage(1, 100, this.query, this.isDevStage ? 'dev' : this.stage)
        .then((res) => {
          let page = res.data || {}
          this.templates = page.data || []
        })
        .catch(() => {
          this.templates = []
        })
        .finally(() => {
          this.loading = false
        })
    },
    // dev：已基于某模版创建过开发流水线的模版不可再选；staging / prod：该阶段已有流水线则不可再初始化
    loadLinkedTemplates() {
      let serviceId = this.form.serviceId
      if (!serviceId) {
        this.linkedTemplateIds = []
        this.stagePipelineExists = false
        return
      }
      this.linkedLoading = true
      pipelineApi
        .pipelineList(serviceId)
        .then((res) => {
          if (serviceId != this.form.serviceId) {
            return
          }
          let list = res.data || []
          if (this.isDevStage) {
            this.linkedTemplateIds = list
              .filter((e) => (!e.stage || e.stage == 'dev') && e.templateId)
              .map((e) => e.templateId)
            this.stagePipelineExists = false
          } else {
            this.linkedTemplateIds = []
            this.stagePipelineExists = list.some(
              (e) => e && e.stage == this.stage
            )
          }
        })
        .catch(() => {
          this.linkedTemplateIds = []
          this.stagePipelineExists = false
        })
        .finally(() => {
          if (serviceId == this.form.serviceId) {
            this.linkedLoading = false
          }
        })
    },
    onTargetServiceChange() {
      // 切换服务后，之前选中的模版可能已关联到新服务，清空选择重新选择
      if (!this.presetTemplate) {
        this.pickedTemplate = null
        this.pickedTemplateId = ''
      }
      this.loadLinkedTemplates()
    },
    isLinked(template) {
      if (!template || !template.templateId) {
        return false
      }
      if (!this.isDevStage) {
        return this.stagePipelineExists
      }
      return this.linkedTemplateIds.indexOf(template.templateId) >= 0
    },
    rowClassName({ row }) {
      if (this.isLinked(row)) {
        return 'is-linked'
      }
      if (this.pickedTemplateId == row.templateId) {
        return 'is-picked'
      }
      return ''
    },
    selectTemplate(row) {
      if (!row) {
        return
      }
      if (this.isLinked(row)) {
        this.$message.warning(
          this.isDevStage
            ? '该模版已关联当前服务的开发流水线，不可重复选择'
            : `当前服务已有${this.stageText}流水线，不可重复初始化`
        )
        return
      }
      this.pickedTemplate = row
      this.pickedTemplateId = row.templateId
    },
    // 关联 / 初始化：基于模版创建服务流水线（名称由后端按规则自动生成）
    submitPick() {
      if (!this.canSubmit) {
        return
      }
      this.creating = true
      templateApi
        .copyTemplate(this.pickedTemplate.templateId, {
          serviceId: this.form.serviceId,
          stage: this.isDevStage ? 'dev' : this.stage,
        })
        .then((res) => {
          this.$notify.success(
            this.isDevStage
              ? '已基于模版创建开发流水线'
              : `已初始化${this.stageText}流水线`
          )
          this.$emit('created', res.data || '', this.form.serviceId)
          this.close()
        })
        .catch(() => {})
        .finally(() => {
          this.creating = false
        })
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.picker-tip {
  margin-bottom: 12px;
}
.target-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.target-row__label {
  font-size: 12px;
  color: var(--wd-text-3);
}
.target-row__value {
  font-size: 13px;
  color: var(--wd-text-1);
}
.picker-sub {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}
.picker-sub__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.picker-sub__hint {
  font-size: 11px;
  color: var(--wd-text-3);
}
.picker-query ::v-deep .el-form-item {
  margin-bottom: 10px;
}
::v-deep .el-radio__label {
  display: none;
}
::v-deep .el-table__body .el-table__row {
  cursor: pointer;
}
::v-deep .el-table__body .el-table__row.is-linked {
  cursor: not-allowed;
}
::v-deep .el-table__body .el-table__row.is-linked td {
  color: var(--wd-text-3);
}
::v-deep .el-table__body .el-table__row.is-picked td {
  background: var(--wd-surface-2);
}
.muted {
  color: var(--wd-text-3);
}
.preset-card {
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface-2);
}
.preset-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.preset-card__meta {
  margin-top: 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.preset-card__warn {
  margin-top: 6px;
  font-size: 12px;
  color: var(--wd-danger);
}
.pick-summary {
  margin-top: 12px;
  padding: 8px 12px;
  border-radius: var(--wd-radius);
  background: var(--wd-surface-2);
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
}
</style>
