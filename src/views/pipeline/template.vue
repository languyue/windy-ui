<template>
  <div class="content">
    <el-tabs v-model="activeTab" @tab-click="onTabChange">
      <!-- 开发阶段：服务自助关联，可关联多条，可删除 -->
      <el-tab-pane name="dev">
        <span slot="label">
          <i class="el-icon-edit-outline"></i> 开发流水线模版
        </span>
        <el-alert
          class="tab-tip"
          type="info"
          :closable="false"
          show-icon
          title="开发流水线由服务在工作台「开发环境」中主动关联模版创建（可关联多个，可删除），也可点击下方「关联到服务」为指定服务创建；创建后可继续编排节点"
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
          <el-table-column prop="copyCount" label="关联次数" width="90">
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
              <el-button type="text" size="mini" @click="openLink(scope.row)"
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

      <!-- 预发 / 生产：模版由平台统一维护，每个服务每个阶段从对应阶段模版初始化唯一一条流水线 -->
      <el-tab-pane name="system">
        <span slot="label">
          <i class="el-icon-s-promotion"></i> 预发 / 生产流水线模版
        </span>

        <el-alert
          class="tab-tip"
          type="warning"
          :closable="false"
          show-icon
          title="预发 / 生产阶段每个服务有且仅有一条专属流水线：服务从对应阶段模版初始化，初始化后流水线不可删除，可自由增删改查节点与参数（模版仅作为初始化来源，后续修改模版不影响已初始化流水线）"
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
          <el-table-column prop="copyCount" label="初始化次数" width="100">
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
              <el-button type="text" size="mini" @click="openLink(scope.row)"
                >初始化到服务</el-button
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

      <!-- PR发布：模版独立维护，每个服务从 PR 发布模版初始化唯一一条 PR 流水线 -->
      <el-tab-pane name="pr">
        <span slot="label">
          <i class="el-icon-s-promotion"></i> PR发布流水线模版
        </span>

        <el-alert
          class="tab-tip"
          type="success"
          :closable="false"
          show-icon
          title="PR发布阶段每个服务有且仅有一条 PR 流水线：服务从 PR 发布模版初始化，流水线必须同时包含「PR审核」与「合并PR」节点；PR审核状态与 Git 平台 CR 状态同步，合并PR在 CR 通过后自动执行"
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
            @click="startCreatePr"
            >新建PR发布模版</el-button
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
          <el-table-column prop="copyCount" label="初始化次数" width="100">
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
              <el-button type="text" size="mini" @click="openLink(scope.row)"
                >初始化到服务</el-button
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

    <!-- 基于模版为服务创建流水线：dev 可关联多条；staging / prod 每服务每阶段仅能初始化一次 -->
    <template-picker
      :visible.sync="linkVisible"
      :services="services"
      :preset-template="linkTemplate"
      :stage="linkStage"
      :title="linkTitle"
      @created="onLinked"
    />
  </div>
</template>
<script>
import templateApi from '../../http/PipelineTemplate'
import serviceApi from '../../http/Service'
import TemplateEditor from './comp/template-editor.vue'
import TemplatePicker from './comp/template-picker.vue'
import { stageLabel } from '../../lib/pipeline-schema'

// 预发 / 生产阶段的展示样式与筛选选项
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
  components: { TemplateEditor, TemplatePicker },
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
      systemStageFilter: '',
      // 模版关联 / 初始化到服务（dev 可关联多条；staging / prod 每服务每阶段一条）
      linkVisible: false,
      linkTemplate: null,
      linkStage: 'dev',
      services: [],
    }
  },
  computed: {
    serviceId() {
      return this.$store.state.serviceId || ''
    },
    systemStages() {
      return SYSTEM_STAGES
    },
    linkTitle() {
      if (this.linkStage == 'dev') {
        return '关联开发流水线模版到服务'
      }
      return `初始化${stageLabel(this.linkStage)}流水线到服务`
    },
  },
  watch: {
    activeTab() {
      this.currentPage = 1
      this.query.name = ''
      this.systemStageFilter = ''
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
        case 'pr':
          return 'success'
        case 'staging':
          return 'warning'
        case 'prod':
          return 'danger'
      }
      return 'info'
    },
    stageStyle(stage) {
      if (stage == 'pr') {
        return {
          '--stage-color': 'var(--wd-purple)',
          '--stage-soft': 'var(--wd-purple-soft)',
        }
      }
      let item = SYSTEM_STAGES.find((e) => e.stage == stage) || {}
      return {
        '--stage-color': item.color || 'var(--wd-info)',
        '--stage-soft': item.soft || 'var(--wd-info-soft)',
      }
    },
    // 开发页签拉 dev，PR 发布页签拉 pr，预发 / 生产页签拉 staging+prod
    listStages() {
      if (this.activeTab == 'dev') {
        return 'dev'
      }
      if (this.activeTab == 'pr') {
        return 'pr'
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
      this.editorDefaultStage =
        this.systemStageFilter == 'prod' ? 'prod' : 'staging'
      this.editorVisible = true
    },
    startCreatePr() {
      this.currentTemplateId = ''
      this.editorDefaultStage = 'pr'
      this.editorVisible = true
    },
    startEdit(row) {
      this.currentTemplateId = row.templateId
      this.editorDefaultStage = row.stage || 'dev'
      this.editorVisible = true
    },
    onTemplateSaved() {
      this.getTemplates()
    },
    removeTemplate(row) {
      this.$confirm(
        `确认删除模版【${row.templateName}】? 已初始化 / 已关联的流水线不受影响。`,
        '提示',
        { type: 'warning' }
      ).then(() => {
        templateApi.deleteTemplate(row.templateId).then(() => {
          this.$notify.success('删除成功')
          this.onTemplateSaved()
        })
      })
    },
    // 基于模版为服务创建流水线：dev 关联开发流水线；staging / prod 初始化唯一一条阶段流水线
    openLink(row) {
      this.linkTemplate = row
      this.linkStage =
        row.stage && row.stage != 'common' ? row.stage : 'dev'
      this.linkVisible = true
    },
    onLinked() {
      this.getTemplates()
    },
  },
  created() {
    this.getTemplates()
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
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.spacer {
  flex: 1;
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
</style>
