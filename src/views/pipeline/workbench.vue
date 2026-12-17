<template>
  <div class="content">
    <!-- 顶部服务条：服务级操作，与阶段无关 -->
    <div class="wb-bar">
      <span class="wb-bar__label">服务</span>
      <el-select
        v-model="serviceId"
        size="mini"
        filterable
        placeholder="选择服务"
        style="width: 240px"
        @change="onServiceChange"
      >
        <el-option
          v-for="item in services"
          :key="item.serviceId"
          :label="item.serviceName"
          :value="item.serviceId"
        ></el-option>
      </el-select>
      <span class="wb-bar__divider"></span>
      <el-button
        v-if="activeStage == 'dev'"
        type="primary"
        plain
        size="mini"
        icon="el-icon-plus"
        @click="openChange"
        >创建变更</el-button
      >
      <el-button
        v-if="activeStage == 'dev'"
        type="primary"
        plain
        size="mini"
        icon="el-icon-setting"
        @click="openAppConfig"
        >应用配置</el-button
      >
      <el-button plain size="mini" icon="el-icon-refresh" @click="refreshAll"
        >刷新</el-button
      >
      <div class="spacer"></div>
      <span class="wb-bar__stage" :style="panelStyle">
        <i :class="activeMeta.icon"></i>
        {{ activeMeta.env }}
      </span>
    </div>

    <div class="wb-layout">
      <!-- 当前阶段工作区：阶段切换由左侧菜单完成，页面内只处理这一个阶段 -->
      <section class="stage-main" :style="panelStyle">
        <!-- 阶段横幅：环境职责 / 风险级别 / 编排策略 -->
        <div class="stage-hero">
          <div class="stage-hero__top">
            <div class="stage-hero__icon">
              <i :class="activeMeta.icon"></i>
            </div>
            <div class="stage-hero__text">
              <div class="stage-hero__title">
                <span class="stage-hero__name">{{ activeMeta.env }}</span>
                <template v-if="isProdStage">
                  <span class="stage-hero__level">{{ activeMeta.level }}</span>
                  <span class="stage-hero__owner">{{ activeMeta.owner }}</span>
                </template>
              </div>
              <div v-if="isProdStage" class="stage-hero__desc">
                {{ activeMeta.desc }}
              </div>
            </div>
            <span v-if="isProdStage" class="stage-hero__policy">
              <i class="el-icon-lock"></i>
              编排由平台锁定
            </span>
          </div>

          <div v-if="hasPipeline" class="stage-hero__bottom">
            <span class="stage-hero__label">当前流水线</span>
            <span class="stage-hero__pipeline">{{
              currentBinding.pipelineName || currentBinding.pipelineId
            }}</span>
            <el-tag v-if="isSystemStage" size="mini" :type="activeMeta.tagType"
              >全公司共用</el-tag
            >
            <el-tag
              v-else-if="isDedicatedStage"
              size="mini"
              :type="activeMeta.tagType"
              >应用专用</el-tag
            >
            <el-tag v-else-if="currentPipelineType" size="mini" type="info">{{
              currentPipelineType
            }}</el-tag>
            <template v-if="activeStage == 'dev'">
              <span class="stage-hero__hint"
                >已关联 {{ devPipelines.length }} 条</span
              >
              <el-button type="text" size="mini" @click="openAppConfig"
                >管理流水线</el-button
              >
            </template>
            <span class="stage-hero__sep"></span>
            <span class="stage-hero__label">当前制品</span>
            <template v-if="stageArtifactVersion">
              <span class="stage-hero__artifact">{{ stageArtifactVersion }}</span>
              <el-tag
                v-if="currentDeployment.artifactType"
                size="mini"
                type="info"
                >{{ artifactTypeText(currentDeployment.artifactType) }}</el-tag
              >
              <span v-if="deploymentTimeText" class="stage-hero__artifact-time">{{
                deploymentTimeText
              }}</span>
            </template>
            <span v-else class="stage-hero__artifact is-empty">暂无制品</span>
            <div class="spacer"></div>
            <el-button
              v-if="activeStage != 'dev'"
              plain
              size="mini"
              icon="el-icon-s-tools"
              @click="openBinding"
              >发布配置</el-button
            >
            <el-button
              :type="runButtonType"
              size="mini"
              icon="el-icon-video-play"
              @click="openRun"
              >{{ runButtonText }}</el-button
            >
          </div>
        </div>

        <!-- 未配置：只在当前阶段内引导配置，不混入其它阶段内容 -->
        <div v-if="!hasPipeline" class="stage-empty-card">
          <div class="stage-empty">
            <div class="stage-empty__icon">
              <i :class="activeMeta.icon"></i>
            </div>
            <p class="stage-empty__title">
              <template v-if="activeStage == 'dev'">
                开发阶段还没有关联流水线
              </template>
              <template v-else>
                {{ activeMeta.env }}阶段由平台统一配置，当前还未就绪
              </template>
            </p>
            <p class="stage-empty__sub">
              <template v-if="activeStage == 'dev'">
                在「应用配置」中可以关联多个流水线模版，并管理已关联的流水线
              </template>
              <template v-else>
                请联系平台管理员在「流水线模版 - 预发 / 生产流水线」中应用模版
              </template>
            </p>
            <el-button
              :type="activeStage == 'dev' ? 'primary' : activeMeta.tagType"
              size="mini"
              plain
              @click="openEmptyAction"
            >
              {{ activeStage == 'dev' ? '打开应用配置' : '查看说明' }}
            </el-button>
          </div>
        </div>

        <!-- 当前阶段的执行历史 -->
        <div v-else class="history-card">
          <div class="history-card__head">
            <span class="history-card__title">执行历史</span>
            <span class="history-card__count">共 {{ historyTotal }} 条</span>
            <div class="spacer"></div>
            <el-input
              v-model="filter.branch"
              size="mini"
              clearable
              placeholder="分支过滤"
              style="width: 160px"
              @keyup.enter.native="startQuery"
              @clear="startQuery"
            ></el-input>
            <el-select
              v-model="filter.status"
              size="mini"
              clearable
              placeholder="执行状态"
              style="width: 120px"
              @change="startQuery"
            >
              <el-option
                v-for="item in statusOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              ></el-option>
            </el-select>
            <el-button
              type="text"
              icon="el-icon-refresh"
              @click="loadHistories"
              >刷新</el-button
            >
          </div>

          <el-table
            v-loading="historyLoading"
            :data="historyList"
            :height="$tableHeight"
            size="mini"
            style="width: 100%"
            @row-click="showDetail"
          >
            <el-table-column label="分支" min-width="180">
              <template slot-scope="scope">
                <div class="cell-main">{{ scope.row.branch || '-' }}</div>
                <div class="cell-sub">
                  {{ triggerText(scope.row.triggerType) }}
                </div>
              </template>
            </el-table-column>
            <el-table-column label="提交" min-width="170">
              <template slot-scope="scope">
                <div class="cell-main">
                  {{ shortCommit(scope.row.commitId) }}
                </div>
                <div class="cell-sub">
                  {{ scope.row.commitUser || '-' }}
                  <span v-if="scope.row.commitMessage" class="commit-msg">
                    · {{ scope.row.commitMessage }}
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="制品" min-width="140">
              <template slot-scope="scope">
                <template v-if="scope.row.artifactVersion">
                  <div class="cell-main mono">
                    {{ scope.row.artifactVersion }}
                  </div>
                  <div
                    class="cell-sub mono"
                    :title="scope.row.artifactDigest || ''"
                  >
                    {{ digestText(scope.row.artifactDigest) }}
                  </div>
                </template>
                <span v-else class="cell-sub">-</span>
              </template>
            </el-table-column>
            <el-table-column label="执行阶段" width="170">
              <template slot-scope="scope">
                <div class="cell-main">
                  {{ scope.row.currentStageName || '-' }}
                </div>
                <div class="cell-sub">{{ stageProgress(scope.row) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template slot-scope="scope">
                <el-tag
                  :type="statusType(scope.row.pipelineStatus)"
                  size="mini"
                  >{{ statusText(scope.row.pipelineStatus) }}</el-tag
                >
              </template>
            </el-table-column>
            <el-table-column label="耗时" width="90">
              <template slot-scope="scope">
                <span class="cell-sub">{{ durationText(scope.row) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="执行时间" width="160">
              <template slot-scope="scope">
                <span class="cell-sub">
                  {{ scope.row.startTime | dateFormat }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="160">
              <template slot-scope="scope">
                <span class="cell-sub">
                  {{ scope.row.createTime | dateFormat }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="80" fixed="right">
              <template slot-scope="scope">
                <el-button
                  type="text"
                  size="mini"
                  @click.stop="showDetail(scope.row)"
                  >详情</el-button
                >
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination">
            <el-pagination
              hide-on-single-page
              :page-size="pageSize"
              :current-page="currentPage"
              :total="historyTotal"
              layout="prev, pager, next"
              @current-change="pageChange"
            >
            </el-pagination>
          </div>
        </div>
      </section>
    </div>

    <!-- 历史详情 -->
    <el-drawer
      title="执行详情"
      :visible.sync="detailVisible"
      size="80%"
      @close="stopPoll"
    >
      <div v-loading="detailLoading" class="detail-body">
        <div class="detail-head">
          <span class="detail-branch">{{ detailHistory.branch || '-' }}</span>
          <el-tag :type="statusType(detailHistory.pipelineStatus)" size="mini">{{
            statusText(detailHistory.pipelineStatus)
          }}</el-tag>
          <el-tag
            v-if="detailHistory.artifactVersion"
            size="mini"
            type="info"
            class="detail-artifact"
            :title="detailHistory.artifactDigest || ''"
            >制品 {{ detailHistory.artifactVersion }}</el-tag
          >
          <span class="cell-sub" style="margin-left: 10px">
            {{ shortCommit(detailHistory.commitId) }}
            {{ detailHistory.commitUser || '' }}
          </span>
        </div>
        <stage-flow :stages="detailStages" />
        <div class="message-list">
          <div
            v-for="stage in detailStages"
            :key="stage.stageId"
            class="message-group"
          >
            <div class="message-stage">{{ stage.stageName }}</div>
            <div
              v-for="node in stage.nodes"
              :key="node.nodeId"
              class="message-node"
            >
              <span class="message-node-name">{{ node.nodeName }}</span>
              <span class="message-node-status">{{
                nodeStatusText(node.status)
              }}</span>
            </div>
          </div>
        </div>
        <div v-if="!detailStages.length" class="empty-tip">
          暂未获取到阶段明细，后端支持 stageList 后自动展示
        </div>
      </div>
    </el-drawer>

    <!-- 运行 -->
    <el-dialog
      :title="runDialogTitle"
      :visible.sync="runVisible"
      width="560px"
      append-to-body
      @close="resetRun"
    >
      <template slot="title">
        <div class="run-dialog__title">
          <span
            class="run-dialog__dot"
            :style="{ background: activeMeta.color }"
          ></span>
          <span>{{ runDialogTitle }}</span>
        </div>
      </template>

      <div class="run-hero" :style="panelStyle">
        <span class="run-hero__icon"><i :class="activeMeta.icon"></i></span>
        <div class="run-hero__text">
          <div class="run-hero__title">
            <span class="run-hero__env">{{ activeMeta.env }}</span>
            <span class="run-hero__level">{{ activeMeta.level }}</span>
            <span class="run-hero__owner">{{ activeMeta.owner }}</span>
          </div>
          <div class="run-hero__desc">{{ activeMeta.desc }}</div>
        </div>
      </div>

      <el-form label-width="96px" size="mini" class="run-form">
        <el-form-item v-if="activeStage == 'dev'" label="执行流水线" required>
          <el-select
            v-model="runForm.pipelineId"
            filterable
            placeholder="选择要执行的开发流水线"
            style="width: 100%"
          >
            <el-option
              v-for="pipeline in devPipelines"
              :key="pipeline.pipelineId"
              :label="pipeline.pipelineName || pipeline.pipelineId"
              :value="pipeline.pipelineId"
            >
              <span>{{ pipeline.pipelineName || pipeline.pipelineId }}</span>
              <span
                v-if="pipeline.pipelineId == currentBindingPipelineId"
                class="option-current"
                >当前使用</span
              >
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item v-else label="执行流水线">
          <div class="run-pipeline">
            <span class="run-pipeline__name">{{
              currentBinding &&
                (currentBinding.pipelineName || currentBinding.pipelineId)
            }}</span>
            <el-tag
              v-if="isSystemStage"
              size="mini"
              :type="activeMeta.tagType"
              >全公司共用</el-tag
            >
            <el-tag
              v-else-if="isDedicatedStage"
              size="mini"
              :type="activeMeta.tagType"
              >应用专用</el-tag
            >
          </div>
        </el-form-item>
        <div
          v-if="
            activeStage == 'dev' &&
            runForm.pipelineId &&
            currentBindingPipelineId &&
            runForm.pipelineId != currentBindingPipelineId
          "
          class="run-form-hint"
        >
          所选流水线非当前使用，执行记录可在「应用配置」将其设为当前后查看
        </div>
        <el-form-item label="运行分支" required>
          <el-select
            v-model="runForm.branch"
            filterable
            allow-create
            default-first-option
            placeholder="选择或输入分支"
            style="width: 100%"
          >
            <el-option
              v-for="item in branches"
              :key="item"
              :label="item"
              :value="item"
            ></el-option>
          </el-select>
        </el-form-item>
        <template v-if="isPublishPipeline">
          <el-form-item label="发布版本">
            <el-input
              v-model="runForm.paramList.tagName"
              placeholder="如 v1.2.0"
            ></el-input>
          </el-form-item>
          <el-form-item label="内部版本号">
            <el-input
              v-model="runForm.paramList.version"
              placeholder="如 1.2.0"
            ></el-input>
          </el-form-item>
        </template>
      </el-form>
      <el-alert
        v-if="isProdStage"
        :type="runAlertType"
        :closable="false"
        show-icon
        :title="runAlertTitle"
        description="请再次核对运行分支、发布版本与内部版本号，确认无误后再执行"
      ></el-alert>
      <el-checkbox
        v-if="isProdStage"
        v-model="runConfirmChecked"
        class="run-confirm"
        >我已知晓：本次执行在生产环境，会直接影响线上服务</el-checkbox
      >
      <span slot="footer">
        <el-button size="mini" @click="runVisible = false">取 消</el-button>
        <el-button
          :type="runButtonType"
          size="mini"
          :loading="running"
          :disabled="
            !runForm.pipelineId ||
            !runForm.branch ||
            (activeStage == 'prod' && !runConfirmChecked)
          "
          @click="submitRun"
          >{{ activeStage == 'prod' ? '确认执行' : '运 行' }}</el-button
        >
      </span>
    </el-dialog>

    <!-- 创建变更 -->
    <el-dialog
      title="创建变更"
      :visible.sync="changeVisible"
      width="600px"
      @close="resetChange"
    >
      <el-form :model="changeForm" label-width="110px" size="mini">
        <el-form-item label="变更名称" required>
          <el-input
            v-model="changeForm.changeName"
            placeholder="请输入变更说明"
          ></el-input>
        </el-form-item>
        <el-form-item label="详细说明">
          <el-input
            type="textarea"
            v-model="changeForm.changeDesc"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="选填"
          ></el-input>
        </el-form-item>
        <el-form-item label="分支来源">
          <el-radio-group
            v-model="changeForm.branchType"
            @change="onBranchTypeChange"
          >
            <el-radio label="default">自动创建（develop_日期_随机）</el-radio>
            <el-radio label="custom">使用已有分支</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="分支" required>
          <el-select
            v-if="changeForm.branchType == 'custom'"
            v-model="changeForm.changeBranch"
            filterable
            allow-create
            placeholder="选择或输入分支"
            style="width: 100%"
          >
            <el-option
              v-for="item in branches"
              :key="item"
              :label="item"
              :value="item"
            ></el-option>
          </el-select>
          <el-input
            v-else
            v-model="changeForm.changeBranch"
            disabled
            placeholder="保存后由后端创建"
          ></el-input>
        </el-form-item>
        <el-form-item label="关联类型">
          <el-radio-group
            v-model="changeForm.relationType"
            @change="onRelationTypeChange"
          >
            <el-radio :label="1">需求</el-radio>
            <el-radio :label="2">缺陷</el-radio>
            <el-radio :label="3">工作项</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="关联对象">
          <el-autocomplete
            v-model="relationName"
            :fetch-suggestions="queryRelation"
            placeholder="输入名称搜索我的需求 / 缺陷 / 工作项"
            style="width: 100%"
            @select="onRelationSelect"
          ></el-autocomplete>
        </el-form-item>
      </el-form>
      <span slot="footer">
        <el-button size="mini" @click="changeVisible = false">取 消</el-button>
        <el-button
          type="primary"
          size="mini"
          :loading="changeSaving"
          @click="submitChange"
          >创 建</el-button
        >
      </span>
    </el-dialog>

    <binding-drawer
      :visible.sync="bindingVisible"
      :service-id="serviceId"
      :stage="activeStage"
      @saved="loadBindings"
    />

    <!-- 应用配置：管理关联流水线、参数配置，后续扩展更多应用发布配置 -->
    <app-config-drawer
      :visible.sync="appConfigVisible"
      :service-id="serviceId"
      :service-name="currentServiceName"
      stage="dev"
      @changed="refreshAll"
    />
  </div>
</template>
<script>
import serviceApi from '../../http/Service'
import bindingApi from '../../http/PipelineBinding'
import executionApi from '../../http/PipelineExecution'
import pipelineApi from '../../http/Pipeline'
import gitBindApi from '../../http/GitBind'
import changeApi from '../../http/CodeChange'
import DemandApi from '../../http/DemandApi'
import BugApi from '../../http/BugApi'
import WorkTask from '../../http/WorkTask'
import StageFlow from './comp/stage-flow.vue'
import BindingDrawer from './comp/binding-drawer.vue'
import AppConfigDrawer from './comp/app-config-drawer.vue'
import artifactApi from '../../http/PipelineArtifact'
import {
  artifactTypeLabel as getArtifactTypeLabel,
  shortDigest,
} from '../../lib/artifact'

const STATUS_TEXT = {
  1: '成功',
  2: '失败',
  3: '超时',
  4: '运行中',
}

const NODE_STATUS_TEXT = {
  1: '成功',
  2: '失败',
  3: '不稳定',
  4: '运行中',
  5: '不稳定',
  6: '已暂停',
}

// 阶段元信息：颜色 / 职责 / 提示语围绕「开发可改、预发准生产、生产高危」做强区分
// color 用于强调，soft / glow 为同色系半透明底，深浅主题下都能成立
const STAGE_META = {
  dev: {
    env: '开发环境',
    level: '自由调试',
    owner: '服务自主维护',
    desc: '自由调试，流水线编排与参数均由服务自行管理，不影响预发与生产',
    icon: 'el-icon-edit-outline',
    color: 'var(--wd-stage-dev)',
    soft: 'var(--wd-stage-dev-soft)',
    glow: 'var(--wd-stage-dev-glow)',
    tagType: 'primary',
  },
  staging: {
    env: '预发环境',
    level: '准生产',
    owner: '平台统一维护',
    desc: '上线前验证，流水线编排由平台锁定，服务只能覆盖节点参数',
    icon: 'el-icon-s-claim',
    color: 'var(--wd-stage-staging)',
    soft: 'var(--wd-stage-staging-soft)',
    glow: 'var(--wd-stage-staging-glow)',
    tagType: 'warning',
  },
  prod: {
    env: '生产环境',
    level: '高危',
    owner: '平台统一维护',
    desc: '线上发布，执行会直接影响真实用户，请先确认分支与版本',
    icon: 'el-icon-warning-outline',
    color: 'var(--wd-stage-prod)',
    soft: 'var(--wd-stage-prod-soft)',
    glow: 'var(--wd-stage-prod-glow)',
    tagType: 'danger',
  },
}

export default {
  name: 'PipelineWorkbench',
  components: { StageFlow, BindingDrawer, AppConfigDrawer },
  data() {
    return {
      services: [],
      serviceId: '',
      bindings: {},
      pipelines: [],
      filter: { branch: '', status: '' },
      statusOptions: [
        { value: 1, label: '成功' },
        { value: 2, label: '失败' },
        { value: 3, label: '超时' },
        { value: 4, label: '运行中' },
      ],
      historyList: [],
      historyTotal: 0,
      currentPage: 1,
      pageSize: 10,
      historyLoading: false,
      historySeq: 0,
      // 当前阶段已部署的制品（来自部署记录），用于阶段横幅展示
      currentDeployment: null,
      deploymentSeq: 0,
      branches: [],
      runVisible: false,
      running: false,
      runForm: {
        pipelineId: '',
        branch: '',
        paramList: { tagName: '', version: '' },
      },
      runConfirmChecked: false,
      changeVisible: false,
      changeSaving: false,
      changeForm: {},
      relationName: '',
      detailVisible: false,
      detailLoading: false,
      detailHistory: {},
      detailStages: [],
      bindingVisible: false,
      appConfigVisible: false,
      pollTimer: null,
      pollCount: 0,
    }
  },
  computed: {
    // 当前阶段由路由决定：开发 / 预发 / 生产各自是独立页面
    activeStage() {
      return (this.$route.meta && this.$route.meta.stage) || 'dev'
    },
    activeMeta() {
      return STAGE_META[this.activeStage] || STAGE_META.dev
    },
    // 只有生产环境需要保留风险提示与二次确认
    isProdStage() {
      return this.activeStage == 'prod'
    },
    panelStyle() {
      let meta = this.activeMeta
      return {
        '--stage-color': meta.color,
        '--stage-soft': meta.soft,
        '--stage-glow': meta.glow,
      }
    },
    runButtonType() {
      return this.activeMeta.tagType
    },
    runButtonText() {
      switch (this.activeStage) {
        case 'staging':
          return '运行预发发布'
        case 'prod':
          return '运行生产发布'
      }
      return '运行调试'
    },
    runDialogTitle() {
      switch (this.activeStage) {
        case 'staging':
          return '运行预发发布'
        case 'prod':
          return '运行生产发布'
      }
      return '运行开发流水线'
    },
    runAlertType() {
      switch (this.activeStage) {
        case 'staging':
          return 'warning'
        case 'prod':
          return 'error'
      }
      return 'info'
    },
    runAlertTitle() {
      switch (this.activeStage) {
        case 'staging':
          return '预发环境执行，用于上线前验证'
        case 'prod':
          return '生产环境执行，直接影响线上服务'
      }
      return '开发环境执行，仅影响开发流水线'
    },
    currentBinding() {
      return this.bindings[this.activeStage] || null
    },
    currentBindingPipelineId() {
      return (this.currentBinding && this.currentBinding.pipelineId) || ''
    },
    currentService() {
      return (
        this.services.find((e) => e.serviceId == this.serviceId) || null
      )
    },
    currentServiceName() {
      return (
        (this.currentService && this.currentService.serviceName) ||
        this.serviceId
      )
    },
    // 开发阶段：本服务已关联的开发流水线（可来自多个模版）
    devPipelines() {
      return this.pipelines.filter(
        (e) => (!e.stage || e.stage == 'dev') && e.scope != 'system'
      )
    },
    // 绑定存在但 pipelineId 为空：开发阶段未选择，或平台还未应用系统流水线
    hasPipeline() {
      return !!(this.currentBinding && this.currentBinding.pipelineId)
    },
    isSystemStage() {
      return !!this.currentBinding && this.currentBinding.mode === 'system'
    },
    // 预发/生产阶段被系统管理员指定了应用专用流水线
    isDedicatedStage() {
      return !!this.currentBinding && this.currentBinding.mode === 'dedicated'
    },
    currentPipeline() {
      if (!this.currentBinding) {
        return null
      }
      return (
        this.pipelines.find(
          (e) => e.pipelineId == this.currentBinding.pipelineId
        ) || null
      )
    },
    currentPipelineType() {
      if (!this.currentPipeline) {
        return ''
      }
      switch (this.currentPipeline.pipelineType) {
        case 1:
          return '发布流水线'
        case 2:
          return '定时流水线'
      }
      return '自定义流水线'
    },
    isPublishPipeline() {
      // 系统共享 / 应用专用流水线均来自阶段模版，固定按发布流水线处理（需 tagName / version）
      return (
        this.isSystemStage ||
        this.isDedicatedStage ||
        (!!this.currentPipeline && this.currentPipeline.pipelineType == 1)
      )
    },
    // 当前阶段生效的制品版本；为空表示尚未部署过制品
    stageArtifactVersion() {
      if (!this.currentDeployment) {
        return ''
      }
      return this.currentDeployment.artifactVersion || ''
    },
    deploymentTimeText() {
      if (!this.currentDeployment || !this.currentDeployment.deployTime) {
        return ''
      }
      let date = new Date(this.currentDeployment.deployTime)
      let MM = String(date.getMonth() + 1).padStart(2, '0')
      let DD = String(date.getDate()).padStart(2, '0')
      let hh = String(date.getHours()).padStart(2, '0')
      let mm = String(date.getMinutes()).padStart(2, '0')
      return `${MM}-${DD} ${hh}:${mm} 部署`
    },
  },
  watch: {
    // 路由切到另一个阶段页面时，重置筛选与分页并只加载该阶段自己的历史
    activeStage() {
      this.onStageChange()
    },
  },
  methods: {
    getServices() {
      serviceApi.getServices().then((res) => {
        this.services = res.data || []
        if (!this.serviceId && this.services.length) {
          this.serviceId =
            this.$store.state.serviceId || this.services[0].serviceId
        }
        this.refreshAll()
      })
    },
    onServiceChange() {
      this.$store.commit('UPDATE_SERVICE_ID', this.serviceId)
      this.currentDeployment = null
      this.refreshAll()
    },
    refreshAll() {
      this.loadPipelines()
      this.loadBindings()
      this.loadBranches()
      this.loadDeployments()
    },
    loadPipelines() {
      if (!this.serviceId) {
        this.pipelines = []
        return
      }
      pipelineApi
        .pipelineList(this.serviceId)
        .then((res) => {
          this.pipelines = res.data || []
        })
        .catch(() => {
          this.pipelines = []
        })
    },
    loadBindings() {
      if (!this.serviceId) {
        return
      }
      bindingApi
        .getBindings(this.serviceId)
        .then((res) => {
          let map = {}
          let list = res.data || []
          list.forEach((item) => {
            map[item.stage] = item
          })
          this.bindings = map
          this.loadHistories()
        })
        .catch(() => {
          this.bindings = {}
          this.historyList = []
          this.historyTotal = 0
        })
    },
    loadBranches() {
      if (!this.serviceId) {
        return
      }
      gitBindApi
        .getServiceBranch(this.serviceId)
        .then((res) => {
          this.branches = res.data || []
        })
        .catch(() => {
          this.branches = []
        })
    },
    // 当前阶段已部署的制品（部署记录），无记录时返回 null
    loadDeployments() {
      this.deploymentSeq++
      let seq = this.deploymentSeq
      if (!this.serviceId) {
        this.currentDeployment = null
        return
      }
      let serviceId = this.serviceId
      let stage = this.activeStage
      artifactApi
        .getDeployments(serviceId, stage)
        .then((res) => {
          if (
            seq !== this.deploymentSeq ||
            serviceId != this.serviceId ||
            stage != this.activeStage
          ) {
            return
          }
          let data = res.data
          if (data && Array.isArray(data.data)) {
            data = data.data
          }
          let item = null
          if (Array.isArray(data)) {
            item = data.find((e) => e && e.stage == stage) || null
          } else if (data && typeof data === 'object') {
            item = data
          }
          this.currentDeployment = item && item.artifactId ? item : null
        })
        .catch(() => {
          if (seq !== this.deploymentSeq) {
            return
          }
          this.currentDeployment = null
        })
    },
    onStageChange() {
      this.currentPage = 1
      this.filter = { branch: '', status: '' }
      this.currentDeployment = null
      this.loadHistories()
      this.loadDeployments()
    },
    startQuery() {
      this.currentPage = 1
      this.loadHistories()
    },
    pageChange(page) {
      this.currentPage = page
      this.loadHistories()
    },
    loadHistories() {
      // 每次请求自增序号，切阶段 / 切服务时作废尚未返回的旧请求
      this.historySeq++
      let seq = this.historySeq
      if (!this.hasPipeline) {
        this.historyList = []
        this.historyTotal = 0
        this.historyLoading = false
        return
      }
      this.historyLoading = true
      executionApi
        .getHistories(this.currentBinding.pipelineId, {
          page: this.currentPage,
          size: this.pageSize,
          // 系统流水线被多个服务共用，必须带 serviceId 才能只看到本服务的执行
          serviceId: this.serviceId,
          branch: this.filter.branch,
          status: this.filter.status,
        })
        .then((res) => {
          // 筛选、分页快速变化时丢弃过期响应，避免旧数据覆盖当前列表
          if (seq !== this.historySeq) {
            return
          }
          let data = res.data || {}
          // 后端扩展分页前返回的是数组，这里兼容两种结构
          if (Array.isArray(data)) {
            this.historyList = data
            this.historyTotal = data.length
          } else {
            this.historyList = data.data || []
            this.historyTotal = data.total || 0
          }
        })
        .catch(() => {
          if (seq !== this.historySeq) {
            return
          }
          this.historyList = []
          this.historyTotal = 0
        })
        .finally(() => {
          if (seq === this.historySeq) {
            this.historyLoading = false
          }
        })
    },
    shortCommit(commitId) {
      if (!commitId) {
        return '-'
      }
      return commitId.substring(0, 8)
    },
    digestText(digest) {
      return shortDigest(digest)
    },
    artifactTypeText(type) {
      return getArtifactTypeLabel(type)
    },
    triggerText(triggerType) {
      switch (triggerType) {
        case 1:
          return '手动触发'
        case 2:
          return '代码提交触发'
        case 3:
          return '定时触发'
      }
      return '-'
    },
    stageProgress(row) {
      if (row.currentStageName) {
        if (row.stageTotal) {
          return `第 ${row.stageDone || 0} / ${row.stageTotal} 阶段`
        }
        return ''
      }
      return '-'
    },
    statusText(status) {
      return STATUS_TEXT[status] || '未执行'
    },
    statusType(status) {
      switch (status) {
        case 1:
          return 'success'
        case 2:
          return 'danger'
        case 3:
          return 'warning'
        case 4:
          return 'primary'
      }
      return 'info'
    },
    nodeStatusText(status) {
      if (status === undefined || status === null) {
        return '未执行'
      }
      return NODE_STATUS_TEXT[status] || '未执行'
    },
    durationText(row) {
      if (!row.startTime || !row.endTime) {
        return '-'
      }
      let seconds = Math.max(
        0,
        Math.round((row.endTime - row.startTime) / 1000)
      )
      if (seconds < 60) {
        return `${seconds}s`
      }
      return `${Math.floor(seconds / 60)}m${seconds % 60}s`
    },
    openBinding() {
      this.bindingVisible = true
    },
    // 开发阶段：打开应用配置抽屉（管理关联流水线，后续扩展更多发布配置）
    openAppConfig() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.appConfigVisible = true
    },
    openEmptyAction() {
      if (this.activeStage == 'dev') {
        this.openAppConfig()
      } else {
        this.openBinding()
      }
    },
    openRun() {
      let defaultPipelineId =
        this.currentBindingPipelineId ||
        (this.devPipelines[0] && this.devPipelines[0].pipelineId) ||
        ''
      this.runForm = {
        pipelineId: defaultPipelineId,
        branch: this.branches.length ? this.branches[0] : '',
        paramList: { tagName: '', version: '' },
      }
      this.runConfirmChecked = false
      this.runVisible = true
    },
    submitRun() {
      let pipelineId = this.runForm.pipelineId || this.currentBindingPipelineId
      if (!pipelineId) {
        this.$message.warning('请选择要执行的流水线')
        return
      }
      this.running = true
      let payload = { serviceId: this.serviceId, branch: this.runForm.branch }
      if (this.isPublishPipeline) {
        payload.paramList = this.runForm.paramList
      }
      executionApi
        .runPipeline(pipelineId, payload)
        .then(() => {
          this.$notify.success('已触发运行')
          this.runVisible = false
          this.currentPage = 1
          this.loadHistories()
          this.startPoll()
        })
        .catch(() => {})
        .finally(() => {
          this.running = false
        })
    },
    resetRun() {
      this.runForm = {
        pipelineId: '',
        branch: '',
        paramList: { tagName: '', version: '' },
      }
      this.runConfirmChecked = false
    },
    // 运行后短轮询，直到状态不再是「运行中」
    startPoll() {
      this.stopPoll()
      this.pollCount = 0
      this.pollTimer = setInterval(() => {
        this.pollCount++
        this.loadHistories()
        if (this.pollCount >= 12) {
          this.stopPoll()
        }
      }, 5000)
    },
    stopPoll() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer)
        this.pollTimer = null
      }
    },
    showDetail(row) {
      this.detailHistory = row
      this.detailStages = []
      this.detailVisible = true
      if (!row.historyId) {
        return
      }
      this.detailLoading = true
      executionApi
        .getHistoryStatus(row.historyId)
        .then((res) => {
          let data = res.data || {}
          this.detailStages = data.stageList || []
        })
        .catch(() => {
          this.detailStages = []
        })
        .finally(() => {
          this.detailLoading = false
        })
    },
    openChange() {
      this.changeForm = {
        changeName: '',
        changeDesc: '',
        branchType: 'default',
        changeBranch: '',
        relationType: 1,
        relationId: '',
      }
      this.relationName = ''
      this.onBranchTypeChange('default')
      this.changeVisible = true
    },
    onBranchTypeChange(value) {
      if (value == 'default') {
        this.changeForm.changeBranch = this.buildBranchName()
      } else {
        this.changeForm.changeBranch = ''
      }
    },
    buildBranchName() {
      let today = new Date()
      let DD = String(today.getDate()).padStart(2, '0')
      let MM = String(today.getMonth() + 1).padStart(2, '0')
      let yyyy = today.getFullYear()
      return `develop_${yyyy}${MM}${DD}_${this.$utils.randomString(6)}`
    },
    onRelationTypeChange() {
      this.relationName = ''
      this.changeForm.relationId = ''
    },
    queryRelation(text, cb) {
      let name = text || ''
      if (this.changeForm.relationType == 1) {
        DemandApi.getUserDemands(1, 20, name).then((res) => {
          cb(this.mapRelation(res, 'demandName', 'demandId'))
        })
        return
      }
      if (this.changeForm.relationType == 2) {
        BugApi.getUserbugs(1, 20, name).then((res) => {
          cb(this.mapRelation(res, 'bugName', 'bugId'))
        })
        return
      }
      WorkTask.getTaskPage(1, 20, name).then((res) => {
        cb(this.mapRelation(res, 'taskName', 'taskId'))
      })
    },
    mapRelation(res, nameKey, idKey) {
      let list = (res.data && res.data.data) || []
      return list.map((item) => {
        return {
          value: item[nameKey],
          relationId: item[idKey],
        }
      })
    },
    onRelationSelect(item) {
      this.changeForm.relationId = item.relationId
    },
    submitChange() {
      if (!this.changeForm.changeName) {
        this.$message.warning('请输入变更名称')
        return
      }
      if (!this.changeForm.changeBranch) {
        this.$message.warning('请选择分支')
        return
      }
      this.changeSaving = true
      let payload = Object.assign({}, this.changeForm, {
        serviceId: this.serviceId,
        relationName: this.relationName,
      })
      changeApi
        .saveCodeChange(payload)
        .then((res) => {
          let data = res.data || {}
          let message = '创建变更成功'
          if (data.branch) {
            message += `，分支 ${data.branch}`
          }
          this.$notify.success(message)
          this.changeVisible = false
          this.loadBranches()
        })
        .finally(() => {
          this.changeSaving = false
        })
    },
    resetChange() {
      this.changeForm = {}
      this.relationName = ''
    },
  },
  created() {
    this.serviceId = this.$store.state.serviceId || ''
    this.getServices()
  },
  beforeDestroy() {
    this.stopPoll()
  },
}
</script>
<style scoped>
.content {
  padding: 12px;
}
/* 顶部服务条 */
.wb-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.wb-bar__label {
  font-size: 12px;
  color: var(--wd-text-3);
}
.wb-bar__divider {
  width: 1px;
  height: 18px;
  margin: 0 2px;
  background: var(--wd-border);
}
/* 顶栏右侧当前阶段标识，随阶段变色 */
.wb-bar__stage {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  font-size: 12px;
  color: var(--stage-color);
  border: 1px solid var(--stage-color);
  border-radius: 11px;
  background: var(--stage-soft);
}
/* 当前阶段工作区容器 */
.wb-layout {
  margin-top: 12px;
}
.stage-main {
  flex: 1;
  min-width: 0;
}
/* 阶段横幅：左侧阶段色条 + 同色系渐变底 */
.stage-hero {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: linear-gradient(120deg, var(--stage-soft), var(--wd-surface) 58%);
  box-shadow: 0 14px 30px -24px var(--stage-glow);
}
.stage-hero::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: var(--stage-color);
}
.stage-hero__top {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px 16px 24px;
}
.stage-hero__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 12px;
  font-size: 22px;
  color: var(--stage-color);
  background: var(--stage-soft);
  box-shadow: inset 0 0 0 1px var(--stage-glow);
}
.stage-hero__text {
  flex: 1;
  min-width: 0;
}
.stage-hero__title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.stage-hero__name {
  font-size: 18px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.stage-hero__level {
  padding: 1px 8px;
  line-height: 18px;
  font-size: 11px;
  color: var(--stage-color);
  background: var(--stage-soft);
  border-radius: 9px;
}
.stage-hero__owner {
  font-size: 12px;
  color: var(--wd-text-3);
}
.stage-hero__desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--wd-text-2);
}
.stage-hero__policy {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 3px 10px;
  font-size: 11px;
  color: var(--stage-color);
  border: 1px solid var(--stage-color);
  border-radius: 11px;
  background: var(--stage-soft);
}
/* 当前流水线信息条：直接给出本阶段的流水线与主操作 */
.stage-hero__bottom {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px 10px 24px;
  border-top: 1px solid var(--wd-border);
}
.stage-hero__label {
  font-size: 12px;
  color: var(--wd-text-3);
}
.stage-hero__pipeline {
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}
.stage-hero__bottom .el-button + .el-button {
  margin-left: 0;
}
.stage-hero__hint {
  font-size: 11px;
  color: var(--wd-text-3);
}
.stage-hero__sep {
  width: 1px;
  height: 16px;
  margin: 0 2px;
  background: var(--wd-border);
}
.stage-hero__artifact {
  font-family: var(--wd-font-mono);
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}
.stage-hero__artifact.is-empty {
  font-family: inherit;
  font-size: 12px;
  font-weight: 400;
  color: var(--wd-text-3);
}
.stage-hero__artifact-time {
  font-size: 11px;
  color: var(--wd-text-3);
}
/* 空态卡片 / 执行历史卡片 */
.stage-empty-card,
.history-card {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.history-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
}
.history-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.history-card__count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.history-card ::v-deep .el-table th.el-table__cell {
  background: var(--stage-soft);
}
.stage-empty {
  padding: 54px 0 60px;
  text-align: center;
}
.stage-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin: 0 auto 12px;
  border-radius: 50%;
  font-size: 26px;
  color: var(--stage-color);
  background: var(--stage-soft);
}
.stage-empty__title {
  margin: 0;
  font-size: 14px;
  color: var(--wd-text-2);
}
.stage-empty__sub {
  margin: 6px 0 16px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.run-dialog__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.run-dialog__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.run-hero {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-left: 3px solid var(--stage-color);
  border-radius: var(--wd-radius-sm);
  background: linear-gradient(120deg, var(--stage-soft), var(--wd-surface) 70%);
}
.run-hero__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 10px;
  font-size: 19px;
  color: var(--stage-color);
  background: var(--stage-soft);
}
.run-hero__text {
  min-width: 0;
}
.run-hero__title {
  display: flex;
  align-items: center;
  gap: 6px;
}
.run-hero__env {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.run-hero__level {
  padding: 1px 8px;
  line-height: 18px;
  font-size: 11px;
  color: var(--stage-color);
  background: var(--stage-soft);
  border-radius: 9px;
}
.run-hero__owner {
  font-size: 12px;
  color: var(--wd-text-3);
}
.run-hero__desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--wd-text-2);
}
.run-form ::v-deep .el-form-item {
  margin-bottom: 16px;
}
.run-pipeline {
  display: flex;
  align-items: center;
  gap: 8px;
}
.run-pipeline__name {
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}
.run-form-hint {
  margin: -10px 0 14px 96px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.option-current {
  float: right;
  margin-left: 16px;
  font-size: 11px;
  color: var(--wd-success);
}
.run-confirm {
  margin-top: 12px;
  color: var(--wd-danger);
  font-weight: 600;
}
.spacer {
  flex: 1;
}
.cell-main {
  font-size: 12px;
  color: var(--wd-text-1);
}
.cell-sub {
  font-size: 11px;
  color: var(--wd-text-3);
}
.commit-msg {
  display: inline-block;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
.pagination {
  padding: 8px 16px 12px;
  text-align: right;
}
.detail-body {
  padding: 0 20px 20px 20px;
}
.detail-head {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}
.detail-branch {
  font-size: 14px;
  font-weight: 500;
  color: var(--wd-text-1);
  margin-right: 10px;
}
.detail-artifact {
  margin-left: 8px;
}
.mono {
  font-family: var(--wd-font-mono);
}
.message-list {
  margin-top: 16px;
}
.message-group {
  margin-bottom: 12px;
}
.message-stage {
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
  margin-bottom: 6px;
}
.message-node {
  display: flex;
  align-items: center;
  padding: 4px 0;
  font-size: 12px;
  color: var(--wd-text-2);
}
.message-node-name {
  min-width: 160px;
}
.message-node-status {
  color: var(--wd-text-3);
}
.empty-tip {
  padding: 12px 0;
  color: var(--wd-text-3);
  font-size: 12px;
}
</style>
