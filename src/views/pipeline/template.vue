<template>
  <div class="content">
    <el-tabs v-model="activeTab" @tab-click="onTabChange">
      <!-- 开发阶段：服务自助拉取，模版与流水线都归服务自己 -->
      <el-tab-pane name="dev">
        <span slot="label">
          <i class="el-icon-edit-outline"></i> 开发流水线模版
        </span>
        <el-alert
          class="tab-tip"
          type="info"
          :closable="false"
          show-icon
          title="开发流水线由服务在工作台「开发环境」中主动关联模版创建（可关联多个），也可点击下方「关联到服务」为指定服务创建；创建后可继续编排节点"
        ></el-alert>
        <div class="toolbar">
          <el-input
            v-model="query.name"
            clearable
            size="mini"
            style="width: 200px"
            placeholder="请输入模版名称"
            @keyup.enter.native="startQuery"
          ></el-input>
          <el-button size="mini" icon="el-icon-search" @click="startQuery"
            >查询</el-button
          >
          <div class="spacer"></div>
          <el-button
            type="primary"
            size="mini"
            icon="el-icon-circle-plus-outline"
            @click="startCreate"
            >新建开发模版</el-button
          >
        </div>
        <el-table
          v-loading="loading"
          :data="templates"
          :height="$tableHeight"
          size="mini"
          style="width: 100%"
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
          <el-table-column label="适用阶段" width="100">
            <template slot-scope="scope">
              <el-tag size="mini" :type="stageTagType(scope.row.stage)">{{
                stageLabel(scope.row.stage)
              }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="说明" min-width="180">
            <template slot-scope="scope">
              <span class="muted">{{ scope.row.description || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="stageCount" label="阶段数" width="80">
          </el-table-column>
          <el-table-column prop="copyCount" label="拉取次数" width="90">
          </el-table-column>
          <el-table-column prop="createUserName" label="创建人" width="110">
            <template slot-scope="scope">
              <span class="muted">{{ scope.row.createUserName || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" width="160">
            <template slot-scope="scope">
              <span class="muted">{{ scope.row.updateTime | dateFormat }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="200" fixed="right">
            <template slot-scope="scope">
              <el-button type="text" size="mini" @click="startEdit(scope.row)"
                >编排</el-button
              >
              <el-button
                type="text"
                size="mini"
                @click="openDevLink(scope.row)"
                >关联到服务</el-button
              >
              <el-button
                type="text"
                size="mini"
                :disabled="scope.row.builtIn == 1"
                @click="removeTemplate(scope.row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 预发 / 生产：全公司各一条系统流水线，单独展示，不与开发模版混在一起 -->
      <el-tab-pane name="system">
        <span slot="label">
          <i class="el-icon-s-promotion"></i> 预发 / 生产流水线
        </span>

        <div v-loading="systemLoading" class="system-cards">
          <div
            v-for="item in systemStageCards"
            :key="item.stage"
            class="system-card"
            :class="['stage-' + item.stage, { 'is-empty': !item.configured }]"
            :style="stageStyle(item.stage)"
          >
            <div class="system-card__band">
              <i :class="item.icon" class="system-card__icon"></i>
              <span class="system-card__env">{{ item.label }}环境</span>
              <span class="system-card__scope">全公司共用</span>
              <span class="system-card__spacer"></span>
              <el-tag v-if="item.configured" size="mini" type="success"
                >已配置</el-tag
              >
              <el-tag v-else size="mini" type="info">未配置</el-tag>
            </div>
            <div class="system-card__body">
              <div
                class="system-card__pipeline"
                :class="{ 'is-empty': !item.configured }"
              >
                {{ item.pipelineName || '尚未应用模版' }}
              </div>
              <div class="system-card__meta">
                来源模版：{{ item.templateName || '-' }}
              </div>
              <div class="system-card__meta">
                阶段数：{{ item.stageCount || 0 }} · 更新：{{
                  item.updateTime | dateFormat
                }}
              </div>
              <div class="system-card__ops">
                <el-button
                  size="mini"
                  plain
                  :disabled="!item.configured"
                  @click="openSystemView(item)"
                  >查看当前编排</el-button
                >
                <el-button
                  size="mini"
                  :type="item.stage == 'prod' ? 'danger' : 'warning'"
                  @click="startApplyFromCard(item.stage)"
                  >从模版应用</el-button
                >
              </div>
            </div>
          </div>
        </div>

        <el-alert
          class="tab-tip"
          type="warning"
          :closable="false"
          show-icon
          title="预发 / 生产流水线默认全公司共用一条，可按应用指定专用流水线（灰度）；同一应用重复指定只保留最新一条，服务只能覆盖节点参数，不能改编排"
        ></el-alert>

        <!-- 应用专用流水线：默认共用上方系统流水线，按应用可指定专用（灰度），只保留最新一条 -->
        <div class="dedicated-card">
          <div class="dedicated-head">
            <div class="dedicated-title">
              <i class="el-icon-s-operation"></i> 按应用指定专用流水线
              <span class="dedicated-count"
                >共 {{ filteredDedicatedPipelines.length }} 条</span
              >
            </div>
            <div class="spacer"></div>
            <el-select
              v-model="dedicatedStageFilter"
              clearable
              size="mini"
              placeholder="全部阶段"
              style="width: 120px"
            >
              <el-option
                v-for="item in systemStages"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              ></el-option>
            </el-select>
            <el-button
              type="primary"
              size="mini"
              plain
              icon="el-icon-circle-plus-outline"
              @click="openDedicatedApply"
              >为应用指定流水线</el-button
            >
          </div>
          <div class="dedicated-sub">
            默认所有应用共用上方系统流水线；可为单个应用指定专用流水线用于灰度等场景，同一应用同一阶段重复指定只保留最新一条，应用负责人不可自行修改。
          </div>
          <el-table
            v-loading="dedicatedLoading"
            :data="filteredDedicatedPipelines"
            size="mini"
            style="width: 100%"
          >
            <template slot="empty">
              <span class="muted">
                暂无应用专用流水线，所有应用均使用全公司共用的默认流水线
              </span>
            </template>
            <el-table-column label="应用" min-width="160">
              <template slot-scope="scope">
                <span>{{ scope.row.serviceName || scope.row.serviceId }}</span>
              </template>
            </el-table-column>
            <el-table-column label="阶段" width="80">
              <template slot-scope="scope">
                <el-tag size="mini" :type="stageTagType(scope.row.stage)">{{
                  stageLabel(scope.row.stage)
                }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column
              prop="pipelineName"
              label="专用流水线"
              min-width="180"
            ></el-table-column>
            <el-table-column label="来源模版" min-width="150">
              <template slot-scope="scope">
                <span class="muted">{{ scope.row.templateName || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="stageCount" label="阶段数" width="80">
            </el-table-column>
            <el-table-column label="更新时间" width="150">
              <template slot-scope="scope">
                <span class="muted">{{
                  scope.row.updateTime | dateFormat
                }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140" fixed="right">
              <template slot-scope="scope">
                <el-button
                  type="text"
                  size="mini"
                  @click="openSystemView(scope.row)"
                  >查看编排</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  @click="removeDedicated(scope.row)"
                  >移除</el-button
                >
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="toolbar">
          <el-input
            v-model="query.name"
            clearable
            size="mini"
            style="width: 200px"
            placeholder="请输入模版名称"
            @keyup.enter.native="startQuery"
          ></el-input>
          <el-select
            v-model="systemStageFilter"
            clearable
            size="mini"
            placeholder="全部阶段"
            style="width: 120px; margin-left: 8px"
            @change="startQuery"
          >
            <el-option
              v-for="item in systemStages"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            ></el-option>
          </el-select>
          <el-button size="mini" icon="el-icon-search" @click="startQuery"
            >查询</el-button
          >
          <div class="spacer"></div>
          <el-button
            type="primary"
            size="mini"
            icon="el-icon-circle-plus-outline"
            @click="startCreateSystem"
            >新建{{ systemStageFilter == 'prod' ? '生产' : '预发' }}模版</el-button
          >
        </div>
        <el-table
          v-loading="loading"
          :data="templates"
          :height="$tableHeight"
          size="mini"
          style="width: 100%"
        >
          <el-table-column label="模版名称" min-width="180">
            <template slot-scope="scope">
              <span
                class="stage-bar"
                :style="stageStyle(scope.row.stage)"
              ></span>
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
          <el-table-column label="适用阶段" width="100">
            <template slot-scope="scope">
              <el-tag size="mini" :type="stageTagType(scope.row.stage)">{{
                stageLabel(scope.row.stage)
              }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="说明" min-width="160">
            <template slot-scope="scope">
              <span class="muted">{{ scope.row.description || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="stageCount" label="阶段数" width="80">
          </el-table-column>
          <el-table-column prop="copyCount" label="应用次数" width="90">
          </el-table-column>
          <el-table-column prop="createUserName" label="创建人" width="110">
            <template slot-scope="scope">
              <span class="muted">{{ scope.row.createUserName || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" width="160">
            <template slot-scope="scope">
              <span class="muted">{{ scope.row.updateTime | dateFormat }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right">
            <template slot-scope="scope">
              <el-button type="text" size="mini" @click="startEdit(scope.row)"
                >编排</el-button
              >
              <el-button type="text" size="mini" @click="startApply(scope.row)"
                >应用模版</el-button
              >
              <el-button
                type="text"
                size="mini"
                :disabled="scope.row.builtIn == 1"
                @click="removeTemplate(scope.row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>

    <div class="pagination">
      <el-pagination
        hide-on-single-page
        :page-size="pageSize"
        :current-page="currentPage"
        :total="total"
        layout="prev, pager, next"
        @current-change="pageChange"
      >
      </el-pagination>
    </div>

    <template-editor
      :visible.sync="editorVisible"
      :template-id="currentTemplateId"
      :service-id="serviceId"
      :default-stage="editorDefaultStage"
      @saved="onTemplateSaved"
    />

    <!-- 开发模版关联到服务：选择服务并新建一条开发流水线 -->
    <template-picker
      :visible.sync="linkVisible"
      :services="services"
      :preset-template="linkTemplate"
      title="关联开发流水线模版到服务"
      @created="onDevLinked"
    />

    <!-- 应用到预发 / 生产流水线（默认全公司共用，也可指定应用专用） -->
    <el-dialog
      :title="applyDialogTitle"
      :visible.sync="applyVisible"
      width="560px"
      @close="resetApply"
    >
      <el-form label-width="110px" size="mini">
        <el-form-item label="来源模版" required>
          <el-select
            v-model="applyForm.templateId"
            filterable
            placeholder="请选择预发 / 生产模版"
            style="width: 100%"
          >
            <el-option
              v-for="item in applyTemplateOptions"
              :key="item.templateId"
              :label="`${item.templateName}（${stageLabel(item.stage)}）`"
              :value="item.templateId"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="目标阶段" required>
          <el-select
            v-model="applyForm.stage"
            style="width: 100%"
            @change="onApplyStageChange"
          >
            <el-option
              v-for="item in systemStages"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="应用范围" required>
          <el-select
            v-model="applyForm.serviceId"
            filterable
            style="width: 100%"
            @change="onApplyServiceChange"
          >
            <el-option label="全部应用共用（默认）" value=""></el-option>
            <el-option
              v-for="item in services"
              :key="item.serviceId"
              :label="item.serviceName"
              :value="item.serviceId"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="流水线名称" required>
          <el-input
            v-model="applyForm.pipelineName"
            placeholder="应用后生成的流水线名称"
          ></el-input>
        </el-form-item>
      </el-form>
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        :title="applyAlertTitle"
        :description="applyAlertDesc"
      ></el-alert>
      <span slot="footer">
        <el-button size="mini" @click="applyVisible = false">取 消</el-button>
        <el-button
          type="primary"
          size="mini"
          :loading="applying"
          :disabled="!applyForm.templateId || !applyForm.pipelineName"
          @click="submitApply"
          >应 用</el-button
        >
      </span>
    </el-dialog>

    <!-- 查看预发 / 生产流水线当前编排（只读） -->
    <el-drawer
      title="当前流水线编排"
      :visible.sync="systemViewVisible"
      size="80%"
    >
      <div v-loading="systemViewLoading" class="system-view-body">
        <div class="system-view-head">
          <span class="system-view-name">{{ systemView.pipelineName }}</span>
          <el-tag
            size="mini"
            :type="systemView.stage == 'prod' ? 'danger' : 'warning'"
            >{{ stageLabel(systemView.stage) }}环境</el-tag
          >
          <span class="muted" style="margin-left: 10px">
            来源模版：{{ systemView.templateName || '-' }}
          </span>
        </div>
        <stage-flow :stages="systemViewStages" hide-status />
        <div v-if="!systemViewStages.length" class="empty-tip">
          暂未获取到阶段信息
        </div>
      </div>
    </el-drawer>
  </div>
</template>
<script>
import templateApi from '../../http/PipelineTemplate'
import pipelineApi from '../../http/Pipeline'
import serviceApi from '../../http/Service'
import TemplateEditor from './comp/template-editor.vue'
import TemplatePicker from './comp/template-picker.vue'
import StageFlow from './comp/stage-flow.vue'
import { stageLabel } from '../../lib/pipeline-schema'

// 预发 / 生产：全公司各一条，单独成区，不与开发模版混排
// color 为强调色，soft 为同色系半透明底，用于色带与选中态
const SYSTEM_STAGES = [
  {
    stage: 'staging',
    value: 'staging',
    label: '预发',
    icon: 'el-icon-s-claim',
    color: 'var(--wd-stage-staging)',
    soft: 'var(--wd-stage-staging-soft)',
  },
  {
    stage: 'prod',
    value: 'prod',
    label: '生产',
    icon: 'el-icon-warning-outline',
    color: 'var(--wd-stage-prod)',
    soft: 'var(--wd-stage-prod-soft)',
  },
]

export default {
  name: 'PipelineTemplateManage',
  components: { TemplateEditor, TemplatePicker, StageFlow },
  data() {
    return {
      activeTab: 'dev',
      loading: false,
      query: {
        name: '',
      },
      templates: [],
      currentPage: 1,
      pageSize: 10,
      total: 0,
      editorVisible: false,
      currentTemplateId: '',
      editorDefaultStage: 'dev',
      // 开发模版关联到服务
      linkVisible: false,
      linkTemplate: null,
      // 系统流水线概览
      systemLoading: false,
      systemPipelines: {},
      systemStageFilter: '',
      // 应用弹框
      applyVisible: false,
      applying: false,
      applyTemplates: [],
      applyForm: {
        templateId: '',
        stage: 'staging',
        serviceId: '',
        pipelineName: '',
      },
      // 应用列表
      services: [],
      // 应用专用流水线（预发 / 生产）
      dedicatedLoading: false,
      dedicatedPipelines: [],
      dedicatedStageFilter: '',
      // 查看系统流水线编排
      systemViewVisible: false,
      systemViewLoading: false,
      systemView: {},
      systemViewStages: [],
    }
  },
  computed: {
    serviceId() {
      return this.$store.state.serviceId || ''
    },
    systemStages() {
      return SYSTEM_STAGES
    },
    systemStageCards() {
      return SYSTEM_STAGES.map((item) => {
        let pipeline = this.systemPipelines[item.stage] || {}
        return Object.assign({}, item, pipeline, {
          configured: !!pipeline.pipelineId,
        })
      })
    },
    // 只允许用目标阶段模版应用
    applyTemplateOptions() {
      return this.applyTemplates.filter(
        (item) => item.stage == this.applyForm.stage
      )
    },
    applyDialogTitle() {
      return this.applyForm.serviceId
        ? '为应用指定专用流水线'
        : '应用到预发 / 生产流水线'
    },
    applyAlertTitle() {
      return this.applyForm.serviceId
        ? '将替换该应用在该阶段的专用流水线'
        : '应用会覆盖该阶段当前的全公司共用流水线'
    },
    applyAlertDesc() {
      if (this.applyForm.serviceId) {
        return '同一应用同一阶段只保留最新一条专用流水线，旧专用流水线会被删除；阶段 ID 会重新生成，该应用已配置的节点参数将失效，需要重新确认；其他应用不受影响。'
      }
      return '原全公司共用流水线会被删除，阶段 ID 会重新生成；跟随默认流水的应用已配置的节点参数将失效，需要服务 owner 重新确认；已配置专用流水线的应用不受影响。'
    },
    filteredDedicatedPipelines() {
      if (!this.dedicatedStageFilter) {
        return this.dedicatedPipelines
      }
      return this.dedicatedPipelines.filter(
        (item) => item.stage == this.dedicatedStageFilter
      )
    },
  },
  watch: {
    activeTab() {
      this.currentPage = 1
      this.query.name = ''
      this.getTemplates()
    },
  },
  methods: {
    stageLabel(stage) {
      return stageLabel(stage)
    },
    stageTagType(stage) {
      switch (stage) {
        case 'dev':
          return 'primary'
        case 'staging':
          return 'warning'
        case 'prod':
          return 'danger'
      }
      return 'info'
    },
    stageStyle(stage) {
      let item = SYSTEM_STAGES.find((e) => e.stage == stage) || {}
      return {
        '--stage-color': item.color || 'var(--wd-info)',
        '--stage-soft': item.soft || 'var(--wd-info-soft)',
      }
    },
    // 开发页签拉 dev，系统页签拉 staging+prod
    listStages() {
      if (this.activeTab == 'dev') {
        return 'dev'
      }
      return this.systemStageFilter || 'staging,prod'
    },
    getTemplates() {
      this.loading = true
      templateApi
        .getTemplatePage(
          this.currentPage,
          this.pageSize,
          this.query.name,
          this.listStages()
        )
        .then((res) => {
          let page = res.data || {}
          this.templates = page.data || []
          this.total = page.total || 0
        })
        .catch(() => {
          this.templates = []
          this.total = 0
        })
        .finally(() => {
          this.loading = false
        })
    },
    getSystemPipelines() {
      this.systemLoading = true
      templateApi
        .getSystemPipelines()
        .then((res) => {
          let map = {}
          let list = res.data || []
          list.forEach((item) => {
            map[item.stage] = item
          })
          this.systemPipelines = map
        })
        .catch(() => {
          this.systemPipelines = {}
        })
        .finally(() => {
          this.systemLoading = false
        })
    },
    loadServices() {
      serviceApi
        .getServices()
        .then((res) => {
          this.services = res.data || []
        })
        .catch(() => {
          this.services = []
        })
    },
    getDedicatedPipelines() {
      this.dedicatedLoading = true
      Promise.all([
        templateApi.getServicePipelines('staging'),
        templateApi.getServicePipelines('prod'),
      ])
        .then((results) => {
          let list = []
          results.forEach((res) => {
            list = list.concat((res && res.data) || [])
          })
          this.dedicatedPipelines = list
        })
        .catch(() => {
          this.dedicatedPipelines = []
        })
        .finally(() => {
          this.dedicatedLoading = false
        })
    },
    startQuery() {
      this.currentPage = 1
      this.getTemplates()
    },
    onTabChange() {
      // 兜底：部分 Element 版本 tab-click 先于 v-model 更新
      this.currentPage = 1
    },
    pageChange(page) {
      this.currentPage = page
      this.getTemplates()
    },
    startCreate() {
      this.currentTemplateId = ''
      this.editorDefaultStage = 'dev'
      this.editorVisible = true
    },
    startCreateSystem() {
      this.currentTemplateId = ''
      this.editorDefaultStage = this.systemStageFilter == 'prod' ? 'prod' : 'staging'
      this.editorVisible = true
    },
    startEdit(row) {
      this.currentTemplateId = row.templateId
      this.editorDefaultStage = row.stage || 'dev'
      this.editorVisible = true
    },
    onTemplateSaved() {
      this.getTemplates()
      this.getSystemPipelines()
      this.getDedicatedPipelines()
    },
    removeTemplate(row) {
      this.$confirm(
        `确认删除模版【${row.templateName}】? 已应用的流水线不受影响。`,
        '提示',
        { type: 'warning' }
      ).then(() => {
        templateApi.deleteTemplate(row.templateId).then(() => {
          this.$notify.success('删除成功')
          this.onTemplateSaved()
        })
      })
    },
    // 开发模版：关联到指定服务（新建一条开发流水线）
    openDevLink(row) {
      this.linkTemplate = row
      this.linkVisible = true
    },
    onDevLinked() {
      this.getTemplates()
    },
    openApply(templateId, stage, serviceId) {
      this.applyForm = {
        templateId: templateId || '',
        stage: stage == 'prod' ? 'prod' : 'staging',
        serviceId: serviceId || '',
        pipelineName: '',
      }
      this.fillPipelineName()
      this.applyVisible = true
      this.loadApplyTemplates()
    },
    startApply(row) {
      this.openApply(row.templateId, row.stage, '')
    },
    startApplyFromCard(stage) {
      this.openApply('', stage, '')
    },
    openDedicatedApply() {
      this.openApply('', this.dedicatedStageFilter || 'staging', '')
    },
    loadApplyTemplates() {
      templateApi
        .getTemplatePage(1, 100, '', 'staging,prod')
        .then((res) => {
          let page = res.data || {}
          this.applyTemplates = page.data || []
        })
        .catch(() => {
          this.applyTemplates = []
        })
    },
    // 切目标阶段后，已选模版若不再适用则清空
    onApplyStageChange() {
      let exists = this.applyTemplateOptions.some(
        (e) => e.templateId == this.applyForm.templateId
      )
      if (!exists) {
        this.applyForm.templateId = ''
      }
      this.fillPipelineName()
    },
    onApplyServiceChange() {
      this.fillPipelineName()
    },
    // 默认名：全部应用共用为阶段统一流水线，指定应用为「应用-阶段流水线」
    fillPipelineName() {
      let stage = this.applyForm.stage
      if (!stage) {
        this.applyForm.pipelineName = ''
        return
      }
      let service = this.services.find(
        (item) => item.serviceId == this.applyForm.serviceId
      )
      if (service) {
        this.applyForm.pipelineName = `${service.serviceName}-${stageLabel(stage)}流水线`
      } else {
        this.applyForm.pipelineName = `${stageLabel(stage)}环境统一流水线`
      }
    },
    submitApply() {
      this.applying = true
      let serviceId = this.applyForm.serviceId || ''
      templateApi
        .applyTemplate(this.applyForm.templateId, {
          stage: this.applyForm.stage,
          serviceId: serviceId,
          pipelineName: this.applyForm.pipelineName,
        })
        .then((res) => {
          let data = res.data || {}
          let prefix = serviceId
            ? '已为该应用生成专用流水线'
            : '已应用，全公司共用流水线'
          let tip = data.pipelineId ? `${prefix} ${data.pipelineId}` : '应用成功'
          if (data.resetAffected) {
            tip += serviceId
              ? '；该应用已配置的节点参数已失效'
              : `；${data.resetAffected} 个跟随默认流水线的服务节点参数已失效`
            this.$notify.warning({
              title: '请通知相关服务重新确认参数',
              message: tip,
              duration: 8000,
            })
          } else {
            this.$notify.success(tip)
          }
          this.applyVisible = false
          this.onTemplateSaved()
        })
        .finally(() => {
          this.applying = false
        })
    },
    resetApply() {
      this.applyForm = {
        templateId: '',
        stage: 'staging',
        serviceId: '',
        pipelineName: '',
      }
      this.applyTemplates = []
    },
    removeDedicated(row) {
      let name = row.serviceName || row.serviceId
      this.$confirm(
        `确认移除应用【${name}】在${stageLabel(
          row.stage
        )}环境的专用流水线？移除后该应用将恢复使用全公司共用的默认流水线，该专用流水线会被删除。`,
        '提示',
        { type: 'warning' }
      ).then(() => {
        templateApi
          .removeServicePipeline(row.serviceId, row.stage)
          .then(() => {
            this.$notify.success('已移除，恢复使用默认流水线')
            this.getDedicatedPipelines()
          })
      })
    },
    openSystemView(item) {
      this.systemView = item
      this.systemViewStages = []
      this.systemViewVisible = true
      if (!item.pipelineId) {
        return
      }
      this.systemViewLoading = true
      pipelineApi
        .queryPipeline(item.pipelineId)
        .then((res) => {
          let data = res.data || {}
          this.systemViewStages = data.stageList || []
        })
        .catch(() => {
          this.systemViewStages = []
        })
        .finally(() => {
          this.systemViewLoading = false
        })
    },
  },
  created() {
    this.getTemplates()
    this.getSystemPipelines()
    this.getDedicatedPipelines()
    this.loadServices()
  },
}
</script>
<style scoped>
.content {
  padding: 12px;
}
.tab-tip {
  margin-bottom: 10px;
}
/* 应用专用流水线区域 */
.dedicated-card {
  margin-bottom: 12px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
/* 卡片底色是 surface，内部表格固定列（操作列）同步用 surface，否则会露出页面底色 */
.dedicated-card ::v-deep .el-table__fixed-body-wrapper .el-table__body td.el-table__cell,
.dedicated-card ::v-deep .el-table__fixed-right .el-table__fixed-body-wrapper .el-table__body td.el-table__cell {
  background-color: var(--wd-surface);
}
.dedicated-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dedicated-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.dedicated-count {
  margin-left: 6px;
  font-size: 11px;
  font-weight: 400;
  color: var(--wd-text-3);
}
.dedicated-sub {
  margin: 6px 0 10px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.spacer {
  flex: 1;
}
/* 预发 / 生产：两张卡片背景统一，靠阶段色带与图标区分 */
.system-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 10px;
}
.system-card {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.system-card__band {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--wd-border);
  background: linear-gradient(90deg, var(--stage-soft), transparent 80%);
}
.system-card__icon {
  font-size: 16px;
  color: var(--stage-color);
}
.system-card__env {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.system-card__scope {
  padding: 0 7px;
  line-height: 18px;
  font-size: 11px;
  color: var(--stage-color);
  background: var(--stage-soft);
  border-radius: 9px;
}
.system-card__spacer {
  flex: 1;
}
.system-card.is-empty .system-card__icon {
  color: var(--wd-text-3);
}
.system-card.is-empty .system-card__scope {
  color: var(--wd-text-3);
  background: var(--wd-overlay-hover);
}
.system-card__body {
  padding: 12px 14px 14px;
}
.system-card__pipeline {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.system-card__pipeline.is-empty {
  font-size: 13px;
  font-weight: 400;
  color: var(--wd-text-3);
}
.system-card__meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.system-card__ops {
  margin-top: 12px;
}
/* 模版列表左侧阶段色块，预发橙 / 生产红一眼可分 */
.stage-bar {
  display: inline-block;
  width: 3px;
  height: 12px;
  margin-right: 8px;
  border-radius: 2px;
  background: var(--stage-color);
  vertical-align: -1px;
}
.muted {
  color: var(--wd-text-3);
}
.pagination {
  margin-top: 8px;
  text-align: right;
}
.system-view-body {
  padding: 0 20px 20px 20px;
}
.system-view-head {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}
.system-view-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
  margin-right: 10px;
}
.empty-tip {
  padding: 12px 0;
  color: var(--wd-text-3);
  font-size: 12px;
}
</style>
