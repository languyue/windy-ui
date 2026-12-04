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
          title="开发流水线由服务在工作台「发布配置」中从模版拉取，创建后可继续增删节点"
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
          <el-table-column label="操作" width="140" fixed="right">
            <template slot-scope="scope">
              <el-button type="text" size="mini" @click="startEdit(scope.row)"
                >编排</el-button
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
          title="预发 / 生产流水线全公司各一条，所有服务共用；服务只能覆盖节点参数，不能改编排"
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
                >应用为系统流水线</el-button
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

    <!-- 应用到预发 / 生产流水线 -->
    <el-dialog
      title="应用到预发 / 生产流水线"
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
        <el-form-item label="流水线名称" required>
          <el-input
            v-model="applyForm.pipelineName"
            placeholder="应用后生成的系统流水线名称"
          ></el-input>
        </el-form-item>
      </el-form>
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="应用会覆盖该阶段当前系统流水线"
        description="阶段 ID 会重新生成，各服务在该阶段已配置的节点参数将失效，需要服务 owner 重新确认。"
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
import TemplateEditor from './comp/template-editor.vue'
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
    color: '#f5b544',
    soft: 'rgba(245, 181, 68, 0.14)',
  },
  {
    stage: 'prod',
    value: 'prod',
    label: '生产',
    icon: 'el-icon-warning-outline',
    color: '#ff6b6b',
    soft: 'rgba(255, 107, 107, 0.15)',
  },
]

export default {
  name: 'PipelineTemplateManage',
  components: { TemplateEditor, StageFlow },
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
        pipelineName: '',
      },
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
    // 只允许用目标阶段或通用模版应用
    applyTemplateOptions() {
      return this.applyTemplates.filter(
        (item) =>
          !item.stage ||
          item.stage == this.applyForm.stage ||
          item.stage == 'common'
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
        '--stage-color': item.color || '#9aa4b2',
        '--stage-soft': item.soft || 'rgba(154, 164, 178, 0.14)',
      }
    },
    // 开发页签拉 dev+common，系统页签拉 staging+prod
    listStages() {
      if (this.activeTab == 'dev') {
        return 'dev,common'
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
      this.editorDefaultStage = row.stage || 'common'
      this.editorVisible = true
    },
    onTemplateSaved() {
      this.getTemplates()
      this.getSystemPipelines()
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
    openApply(templateId, stage) {
      this.applyForm = {
        templateId: templateId || '',
        stage: stage == 'prod' ? 'prod' : 'staging',
        pipelineName: '',
      }
      this.fillPipelineName()
      this.applyVisible = true
      this.loadApplyTemplates()
    },
    startApply(row) {
      this.openApply(row.templateId, row.stage)
    },
    startApplyFromCard(stage) {
      this.openApply('', stage)
    },
    loadApplyTemplates() {
      templateApi
        .getTemplatePage(1, 100, '', 'staging,prod,common')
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
    // 默认名：预发 / 生产环境统一流水线，避免手输
    fillPipelineName() {
      let stage = this.applyForm.stage
      this.applyForm.pipelineName = stage
        ? `${stageLabel(stage)}环境统一流水线`
        : ''
    },
    submitApply() {
      this.applying = true
      templateApi
        .applyTemplate(this.applyForm.templateId, {
          stage: this.applyForm.stage,
          pipelineName: this.applyForm.pipelineName,
        })
        .then((res) => {
          let data = res.data || {}
          let tip = data.pipelineId
            ? `已应用，系统流水线 ${data.pipelineId}`
            : '应用成功'
          if (data.resetAffected) {
            tip += `；${data.resetAffected} 个服务的节点参数已失效`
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
        pipelineName: '',
      }
      this.applyTemplates = []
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
