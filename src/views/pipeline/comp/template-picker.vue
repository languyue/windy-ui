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
      title="选择一条开发流水线模版，基于模版创建新的开发流水线"
      description="关联后会基于所选模版为服务复制创建一条新的开发流水线并设为当前使用；已关联的流水线及执行历史会保留。"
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
        <el-tag v-if="isLinked(presetTemplate)" size="mini" type="success"
          >已关联</el-tag
        >
      </div>
      <div class="preset-card__meta">
        阶段数：{{ presetTemplate.stageCount || 0 }} · 说明：{{
          presetTemplate.description || '-'
        }}
      </div>
      <div v-if="isLinked(presetTemplate)" class="preset-card__warn">
        当前服务已关联该模版，不能重复关联，请切换其他服务
      </div>
    </div>

    <!-- 选择模版：已关联过的模版不可再选 -->
    <template v-else>
      <div class="picker-sub">
        <span class="picker-sub__title">选择模版</span>
        <span class="picker-sub__hint">已关联过的模版不可重复选择</span>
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
          <span class="muted">暂无适用于开发阶段的流水线模版</span>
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
              >已关联</el-tag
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
      将基于模版「{{ pickedTemplate.templateName }}」为服务「{{
        targetServiceText
      }}」创建一条新的开发流水线，并设为当前使用
    </div>

    <span slot="footer">
      <el-button size="mini" @click="close">取 消</el-button>
      <el-button
        type="primary"
        size="mini"
        :loading="creating"
        :disabled="!canSubmit"
        @click="submitPick"
        >基于模版创建流水线</el-button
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
      // 当前目标服务已关联的开发模版ID（已关联的模版不可重复选择）
      linkedTemplateIds: [],
      pickedTemplate: null,
      pickedTemplateId: '',
      creating: false,
      form: {
        serviceId: '',
      },
    }
  },
  computed: {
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
    // 开发阶段只能关联 dev 模版
    filteredTemplates() {
      return this.templates.filter((e) => !e.stage || e.stage == 'dev')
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
        .getTemplatePage(1, 100, this.query, 'dev')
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
    // 已基于某模版创建过开发流水线的模版不可再选
    loadLinkedTemplates() {
      let serviceId = this.form.serviceId
      if (!serviceId) {
        this.linkedTemplateIds = []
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
          this.linkedTemplateIds = list
            .filter(
              (e) =>
                (!e.stage || e.stage == 'dev') &&
                e.scope != 'system' &&
                e.templateId
            )
            .map((e) => e.templateId)
        })
        .catch(() => {
          this.linkedTemplateIds = []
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
        this.$message.warning('该模版已关联当前服务的开发流水线，不可重复选择')
        return
      }
      this.pickedTemplate = row
      this.pickedTemplateId = row.templateId
    },
    // 关联：基于模版新建一条开发流水线并设为当前使用（名称由后端按模版自动生成）
    submitPick() {
      if (!this.canSubmit) {
        return
      }
      this.creating = true
      templateApi
        .copyTemplate(this.pickedTemplate.templateId, {
          serviceId: this.form.serviceId,
          stage: 'dev',
        })
        .then((res) => {
          this.$notify.success('已基于模版创建开发流水线并设为当前使用')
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
