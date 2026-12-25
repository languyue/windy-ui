<template>
  <div class="pr-panel">
    <div class="pr-card">
      <div class="pr-card__head">
        <span class="pr-card__title">PR 列表</span>
        <span class="pr-card__count">共 {{ prs.length }} 条</span>
        <span class="pr-card__hint"
          >PR 状态以 Git 平台为准：webhook 自动同步，可点击「同步状态」主动刷新兜底</span
        >
        <div class="spacer"></div>
        <el-select
          v-model="stateFilter"
          size="mini"
          style="width: 112px"
          @change="loadPrs"
        >
          <el-option
            v-for="item in stateOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          ></el-option>
        </el-select>
        <el-button
          type="text"
          icon="el-icon-refresh"
          :loading="loading"
          @click="loadPrs"
          >刷新</el-button
        >
        <span
          :title="pipelineReady ? '' : '请先初始化 PR 发布流水线'"
          class="pr-card__create-wrap"
        >
          <el-button
            type="primary"
            size="mini"
            icon="el-icon-plus"
            :disabled="!pipelineReady"
            @click="openCreate"
            >创建 PR</el-button
          >
        </span>
      </div>

      <el-table
        v-loading="loading"
        :data="prs"
        :height="$tableHeight"
        size="mini"
        style="width: 100%"
      >
        <template slot="empty">
          <span class="cell-sub"
            >暂无 PR 记录，点击右上角「创建 PR」发起 PR 发布</span
          >
        </template>
        <el-table-column label="PR" min-width="260">
          <template slot-scope="scope">
            <div class="pr-title-line">
              <a
                v-if="scope.row.prUrl"
                :href="scope.row.prUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="pr-no-link"
                @click.stop
                >#{{ scope.row.prNumber || '-' }}</a
              >
              <span v-else class="pr-no">#{{ scope.row.prNumber || '-' }}</span>
              <span class="pr-title" :title="scope.row.title">{{
                scope.row.title || '-'
              }}</span>
              <el-tag v-if="scope.row.draft" size="mini" type="info"
                >草稿</el-tag
              >
            </div>
            <div class="cell-sub pr-sub">
              <span :title="scope.row.repoFullName">{{
                scope.row.repoFullName || '-'
              }}</span>
              <span v-if="scope.row.author"> · {{ scope.row.author }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="分支" min-width="190">
          <template slot-scope="scope">
            <div class="pr-branch mono" :title="scope.row.sourceBranch">
              {{ scope.row.sourceBranch || '-' }}
            </div>
            <div class="cell-sub pr-branch mono" :title="scope.row.targetBranch">
              → {{ scope.row.targetBranch || '-' }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="CR 审核" width="180">
          <template slot-scope="scope">
            <el-tag size="mini" :type="reviewTagType(scope.row.reviewStatus)">{{
              reviewText(scope.row.reviewStatus)
            }}</el-tag>
            <div class="cell-sub pr-sub">
              已通过 {{ scope.row.approvedCount || 0 }} /
              {{ scope.row.requiredCrCount || 1 }}
              <span v-if="formatApprovers(scope.row)">
                · {{ formatApprovers(scope.row) }}</span
              >
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template slot-scope="scope">
            <el-tag size="mini" :type="stateTagType(scope.row.state)">{{
              stateText(scope.row.state)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最近动作" min-width="190">
          <template slot-scope="scope">
            <div
              class="cell-main pr-ellipsis"
              :title="scope.row.lastMessage || ''"
            >
              {{ scope.row.lastMessage || '-' }}
            </div>
            <div
              class="cell-sub pr-sub pr-ellipsis"
              :title="scope.row.lastOperator || ''"
            >
              {{ lastActionText(scope.row.lastAction) }}
              <span v-if="scope.row.lastActionTime">
                · {{ formatShortTime(scope.row.lastActionTime) }}</span
              >
            </div>
          </template>
        </el-table-column>
        <el-table-column label="流水线" width="110">
          <template slot-scope="scope">
            <el-button
              v-if="scope.row.pipelineHistoryId"
              type="text"
              size="mini"
              @click.stop="openHistory(scope.row)"
              >执行详情</el-button
            >
            <el-button
              v-else-if="scope.row.pipelineId"
              type="text"
              size="mini"
              @click.stop="openDetail(scope.row)"
              >流水线</el-button
            >
            <span v-else class="cell-sub">-</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right">
          <template slot-scope="scope">
            <div class="row-actions">
              <el-button type="text" size="mini" @click.stop="openDetail(scope.row)"
                >详情</el-button
              >
              <el-button
                type="text"
                size="mini"
                :loading="actionKey === 'sync:' + scope.row.prId"
                :disabled="!!actionKey"
                @click.stop="onSync(scope.row)"
                >同步状态</el-button
              >
              <el-button
                v-if="scope.row.state === 'OPEN'"
                type="text"
                size="mini"
                class="danger-text"
                :loading="actionKey === 'close:' + scope.row.prId"
                :disabled="!!actionKey"
                @click.stop="onClose(scope.row)"
                >驳回</el-button
              >
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- PR 详情：Git 信息快照，不提供「通过」按钮，同步/驳回均以 Git 平台为准 -->
    <el-drawer
      :visible.sync="detailVisible"
      size="760px"
      :wrapper-closable="true"
      @close="onDetailClose"
    >
      <template slot="title">
        <div class="pr-drawer-head">
          <div class="pr-drawer-head__icon"><i class="el-icon-share"></i></div>
          <div class="pr-drawer-head__text">
            <div class="pr-drawer-head__title">PR 详情</div>
            <div class="pr-drawer-head__sub">
              {{ serviceName || serviceId || '未选择服务' }} ·
              PR 审核状态与 Git 平台 CR 状态保持一致
            </div>
          </div>
        </div>
      </template>

      <div v-if="detailPr" class="pr-detail">
        <div class="pr-detail__head">
          <div class="pr-detail__title-row">
            <span class="pr-detail__no">#{{ detailPr.prNumber || '-' }}</span>
            <span class="pr-detail__title" :title="detailPr.title">{{
              detailPr.title || '-'
            }}</span>
            <el-tag size="mini" :type="stateTagType(detailPr.state)">{{
              stateText(detailPr.state)
            }}</el-tag>
            <el-tag v-if="detailPr.draft" size="mini" type="info">草稿</el-tag>
            <el-tag
              size="mini"
              :type="reviewTagType(detailPr.reviewStatus)"
              >{{ reviewText(detailPr.reviewStatus) }}</el-tag
            >
          </div>
          <div class="pr-detail__meta">
            <span class="pr-detail__meta-item">
              <i class="el-icon-link"></i>
              <span :title="detailPr.repoFullName">{{
                detailPr.repoFullName || '-'
              }}</span>
            </span>
            <el-tag v-if="detailPr.platform" size="mini" type="info">{{
              detailPr.platform
            }}</el-tag>
            <span class="pr-detail__meta-item">
              <i class="el-icon-user"></i>
              {{ detailPr.author || '-' }}
            </span>
            <a
              v-if="detailPr.prUrl"
              :href="detailPr.prUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="pr-git-link"
              >在 Git 平台查看 <i class="el-icon-top-right"></i
            ></a>
          </div>
          <!-- 分支详情：置顶展示源/目标分支与提交信息 -->
          <div class="pr-detail__branch">
            <div class="pr-branch-pair">
              <span class="pr-branch-pair__label">源分支</span>
              <span
                class="pr-branch-pair__name mono"
                :title="detailPr.sourceBranch || ''"
                >{{ detailPr.sourceBranch || '-' }}</span
              >
              <i class="el-icon-right pr-branch-pair__arrow"></i>
              <span class="pr-branch-pair__label">目标分支</span>
              <span
                class="pr-branch-pair__name mono"
                :title="detailPr.targetBranch || ''"
                >{{ detailPr.targetBranch || '-' }}</span
              >
            </div>
            <div class="pr-branch-commits">
              <span class="pr-commit">
                <span class="pr-commit__label">最新提交</span>
                <span class="pr-commit__sha mono" :title="detailPr.headSha || ''">{{
                  shortSha(detailPr.headSha)
                }}</span>
              </span>
              <span class="pr-commit">
                <span class="pr-commit__label">合并提交</span>
                <span
                  class="pr-commit__sha mono"
                  :title="detailPr.mergeCommitSha || ''"
                  >{{ shortSha(detailPr.mergeCommitSha) }}</span
                >
              </span>
            </div>
          </div>
        </div>

        <el-alert
          v-if="detailPr.state === 'MERGED'"
          type="success"
          :closable="false"
          show-icon
          class="pr-detail__tip"
          :title="mergedAlertText"
        ></el-alert>
        <el-alert
          v-else-if="detailPr.state === 'CLOSED'"
          type="warning"
          :closable="false"
          show-icon
          class="pr-detail__tip"
          :title="closedAlertText"
        ></el-alert>

        <!-- CR 审核进度：同步状态 / 驳回 收拢到卡片头部 -->
        <div class="pr-detail__section pr-cr">
          <div class="pr-cr__head">
            <span class="pr-cr__title">CR 审核进度</span>
            <el-tag size="mini" :type="reviewTagType(detailPr.reviewStatus)">{{
              reviewText(detailPr.reviewStatus)
            }}</el-tag>
            <div class="spacer"></div>
            <div class="pr-cr__actions">
              <el-button
                size="mini"
                plain
                icon="el-icon-refresh"
                :loading="actionKey === 'sync:' + detailPr.prId"
                :disabled="!!actionKey"
                @click="onSync(detailPr)"
                >同步状态</el-button
              >
              <el-button
                v-if="detailPr.state === 'OPEN'"
                size="mini"
                type="danger"
                plain
                icon="el-icon-close"
                title="驳回并关闭 PR"
                :loading="actionKey === 'close:' + detailPr.prId"
                :disabled="!!actionKey"
                @click="onClose(detailPr)"
                >驳回</el-button
              >
            </div>
          </div>
          <div class="pr-cr__body">
            <div class="pr-cr__bar">
              <div
                class="pr-cr__bar-fill"
                :class="'is-' + reviewTagType(detailPr.reviewStatus)"
                :style="{ width: crProgressPercent + '%' }"
              ></div>
            </div>
            <div class="pr-detail__kv">
              <div class="pr-detail__k">评审要求</div>
              <div class="pr-detail__v">
                {{ detailPr.requiredCrCount || 1 }} 人通过 CR（PR 作者不计）
              </div>
              <div class="pr-detail__k">当前进度</div>
              <div class="pr-detail__v">
                已通过 {{ detailPr.approvedCount || 0 }} /
                {{ detailPr.requiredCrCount || 1 }} ·
                {{ reviewText(detailPr.reviewStatus) }}
              </div>
              <div class="pr-detail__k">审核人</div>
              <div class="pr-detail__v">{{ detailApprovers || '-' }}</div>
            </div>
            <div v-if="detailPr.state === 'OPEN'" class="pr-cr__hint">
              <i class="el-icon-info"></i>
              <span
                >PR 审核与 Git 平台 CR 是同一个状态：由 webhook 自动同步，也可点击「同步状态」主动查询。CR
                达标后由流水线「合并PR」节点自动合并 PR。</span
              >
            </div>
          </div>
        </div>

        <!-- PR 发布流水线：按流水线方式展示阶段流程与节点状态 -->
        <div class="pr-detail__section pr-flow">
          <div class="pr-flow__head">
            <span class="pr-detail__section-title pr-flow__title"
              >PR 发布流水线</span
            >
            <span
              class="pr-flow__name"
              :title="detailPipelineName || detailPr.pipelineId || ''"
              >{{ detailPipelineName || shortId(detailPr.pipelineId) }}</span
            >
            <el-tag size="mini" :type="detailPipelineStatusTagType">{{
              detailPipelineStatusText
            }}</el-tag>
            <span v-if="detailCurrentStageName" class="pr-flow__current">
              <i class="el-icon-position"></i>
              当前阶段：{{ detailCurrentStageName }}
            </span>
            <div class="spacer"></div>
            <el-button
              type="text"
              size="mini"
              icon="el-icon-refresh"
              :loading="detailPipelineLoading"
              @click="refreshDetailPipeline"
              >刷新</el-button
            >
            <span
              class="pr-flow__detail-wrap"
              :title="
                detailPr.pipelineHistoryId
                  ? ''
                  : '该 PR 尚未关联 PR 发布流水线执行记录'
              "
            >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-data-line"
                :disabled="!detailPr.pipelineHistoryId"
                @click="openHistory(detailPr)"
                >执行详情</el-button
              >
            </span>
          </div>
          <div v-loading="detailPipelineLoading" class="pr-flow__body">
            <stage-flow
              v-if="detailStages.length"
              :stages="detailStages"
              selectable
              :selected-node-id="detailSelectedNodeId"
              @node-click="onDetailNodeClick"
            />
            <div v-else class="pr-flow__empty">
              <i class="el-icon-s-operation"></i>
              {{ detailPipelineEmptyText }}
            </div>
          </div>
          <div v-if="detailSelectedEntry" class="pr-flow__node">
            <div class="pr-flow__node-head">
              <span
                class="pr-flow__node-dot"
                :class="nodeStatusTone(detailSelectedEntry.node.status)"
              ></span>
              <span class="pr-flow__node-name">{{
                detailSelectedEntry.node.nodeName || '未命名节点'
              }}</span>
              <span class="pr-flow__node-stage">{{
                detailSelectedEntry.stage.stageName || ''
              }}</span>
              <span
                class="pr-flow__node-state"
                :class="nodeStatusTone(detailSelectedEntry.node.status)"
                >{{ nodeStateText(detailSelectedEntry.node) }}</span
              >
            </div>
            <div
              v-if="nodeLogText(detailSelectedEntry.node)"
              class="pr-flow__node-log"
              >{{ nodeLogText(detailSelectedEntry.node) }}</div
            >
            <div v-else class="pr-flow__node-hint">
              {{ nodeHintText(detailSelectedEntry.node) }}
            </div>
          </div>
          <div v-if="!detailPr.pipelineHistoryId" class="pr-flow__foot-tip">
            <i class="el-icon-info"></i>
            <span
              >该 PR 尚未关联流水线执行记录，当前展示 PR 发布流水线的编排流程；创建 PR
              后自动触发 PR 发布流水线，可在「最近动作」查看触发结果。</span
            >
          </div>
        </div>

        <!-- 次要信息统一收拢到底部，可折叠展开 -->
        <div
          class="pr-detail__section pr-extra"
          :class="{ 'is-open': extraExpanded }"
        >
          <button
            type="button"
            class="pr-extra__toggle"
            :aria-expanded="extraExpanded ? 'true' : 'false'"
            @click="extraExpanded = !extraExpanded"
          >
            <span class="pr-extra__title">更多信息</span>
            <span class="pr-extra__summary"
              >合并后动作 · PR 描述 · 流水线动作</span
            >
            <i
              class="pr-extra__arrow"
              :class="extraExpanded ? 'el-icon-arrow-up' : 'el-icon-arrow-down'"
            ></i>
          </button>
          <div v-show="extraExpanded" class="pr-extra__body">
            <div class="pr-extra__block">
              <div class="pr-extra__block-title">合并后动作</div>
              <div class="pr-detail__kv pr-extra__kv">
                <div class="pr-detail__k">创建 tag</div>
                <div class="pr-detail__v">
                  {{ detailPr.createTag ? '是' : '否' }}
                  <span v-if="detailPr.tagName" class="mono">
                    · {{ detailPr.tagName }}</span
                  >
                </div>
                <div class="pr-detail__k">删除源分支</div>
                <div class="pr-detail__v">
                  {{ detailPr.deleteSourceBranch ? '是' : '否' }}
                </div>
              </div>
            </div>
            <div class="pr-extra__block">
              <div class="pr-extra__block-title">PR 描述</div>
              <pre class="pr-detail__desc">{{
                detailPr.description || '暂无描述'
              }}</pre>
            </div>
            <div class="pr-extra__block">
              <div class="pr-extra__block-title">流水线动作</div>
              <div class="pr-detail__kv pr-extra__kv">
                <div class="pr-detail__k">PR 发布流水线</div>
                <div class="pr-detail__v">
                  <span :title="detailPr.pipelineId || ''">{{
                    detailPipelineName || shortId(detailPr.pipelineId)
                  }}</span>
                </div>
                <div class="pr-detail__k">最近动作</div>
                <div class="pr-detail__v">
                  {{ lastActionText(detailPr.lastAction) }}
                  <span v-if="detailPr.lastOperator">
                    · {{ detailPr.lastOperator }}</span
                  >
                  <span v-if="detailPr.lastActionTime">
                    · {{ formatTime(detailPr.lastActionTime) }}</span
                  >
                </div>
                <div class="pr-detail__k">动作说明</div>
                <div class="pr-detail__v">
                  {{ detailPr.lastMessage || '-' }}
                </div>
                <div class="pr-detail__k">最近同步</div>
                <div class="pr-detail__v">
                  {{ formatTime(detailPr.lastSyncTime) || '-' }}
                </div>
                <div class="pr-detail__k">创建信息</div>
                <div class="pr-detail__v">
                  {{ detailPr.createUser || '-' }}
                  <span v-if="detailPr.createTime">
                    · {{ formatTime(detailPr.createTime) }}</span
                  >
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-drawer>

    <pr-create-dialog
      :visible.sync="createVisible"
      :service-id="serviceId"
      :service-name="serviceName"
      @created="onCreated"
    />
  </div>
</template>
<script>
import prApi from '../../../http/PipelinePr'
import pipelineApi from '../../../http/Pipeline'
import executionApi from '../../../http/PipelineExecution'
import actionApi from '../../../http/PipelineAction'
import PrCreateDialog from './pr-create-dialog.vue'
import StageFlow from './stage-flow.vue'

const STATE_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'OPEN', label: '进行中' },
  { value: 'MERGED', label: '已合并' },
  { value: 'CLOSED', label: '已关闭' },
]

const LAST_ACTION_TEXT = {
  CREATE: '创建 PR',
  PUSH: '源分支新提交',
  SYNC: '同步状态',
  WINDY_MERGE_STARTED: '开始合并 PR',
  WINDY_MERGED: '合并完成',
  MERGE_FAILED: '合并失败',
  CLOSE: '驳回并关闭 PR',
}

const PIPELINE_POLL_INTERVAL = 3000

const PROCESS_STATUS_TEXT = {
  1: '成功',
  2: '失败',
  3: '超时',
  4: '运行中',
  5: '不稳定',
  6: '已停止',
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

function formatTime(timestamp) {
  if (!timestamp) {
    return ''
  }
  let date = new Date(Number(timestamp))
  if (isNaN(date.getTime())) {
    return ''
  }
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
      date.getDate()
    )} ` +
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(
      date.getSeconds()
    )}`
  )
}

function formatShortTime(timestamp) {
  if (!timestamp) {
    return ''
  }
  let date = new Date(Number(timestamp))
  if (isNaN(date.getTime())) {
    return ''
  }
  return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(
    date.getHours()
  )}:${pad2(date.getMinutes())}`
}

export default {
  name: 'PrPanel',
  components: { PrCreateDialog, StageFlow },
  props: {
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
      type: String,
      default: '',
    },
    pipelineReady: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      stateOptions: STATE_OPTIONS,
      stateFilter: '',
      prs: [],
      loading: false,
      seq: 0,
      actionKey: '',
      detailVisible: false,
      detailPr: null,
      createVisible: false,
      detailStages: [],
      detailCurrentStageId: '',
      detailSelectedNodeId: '',
      detailPipelineName: '',
      detailHistoryStatus: undefined,
      detailPipelineLoading: false,
      detailPipelineSeq: 0,
      detailPipelineTimer: null,
      detailActionTypes: {},
      detailActionTypePending: {},
      extraExpanded: false,
    }
  },
  computed: {
    detailHasHistory() {
      return !!(this.detailPr && this.detailPr.pipelineHistoryId)
    },
    detailPipelineStatusText() {
      if (!this.detailHasHistory) {
        return '未执行'
      }
      let status = this.detailHistoryStatus
      if (status === undefined) {
        return '加载中'
      }
      if (status === null) {
        return '状态未知'
      }
      return PROCESS_STATUS_TEXT[status] || '状态未知'
    },
    detailPipelineStatusTagType() {
      if (!this.detailHasHistory) {
        return 'info'
      }
      switch (this.detailHistoryStatus) {
        case 1:
          return 'success'
        case 2:
          return 'danger'
        case 3:
        case 5:
          return 'warning'
        case 4:
          return 'primary'
      }
      return 'info'
    },
    detailCurrentStageName() {
      if (!this.detailCurrentStageId) {
        return ''
      }
      let stage = this.detailStages.find(
        (item) => item.stageId === this.detailCurrentStageId
      )
      return (stage && stage.stageName) || ''
    },
    detailSelectedEntry() {
      return this.findDetailNode(this.detailSelectedNodeId)
    },
    detailPipelineEmptyText() {
      if (this.detailPipelineLoading) {
        return '正在加载 PR 发布流水线…'
      }
      if (!this.detailPr || !this.detailPr.pipelineId) {
        return '该 PR 暂未关联 PR 发布流水线'
      }
      return '暂未获取到 PR 发布流水线阶段信息，可点击「刷新」重试'
    },
    isDetailPipelineRunning() {
      return this.detailHasHistory && this.detailHistoryStatus === 4
    },
    detailApprovers() {
      let value = (this.detailPr && this.detailPr.approvers) || ''
      let list = value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
      return list.join('、')
    },
    crProgressPercent() {
      let pr = this.detailPr || {}
      let required = Number(pr.requiredCrCount) || 1
      let approved = Number(pr.approvedCount) || 0
      if (required <= 0) {
        return 0
      }
      let percent = Math.round((approved / required) * 100)
      return Math.max(0, Math.min(100, percent))
    },
    mergedAlertText() {
      let pr = this.detailPr || {}
      let parts = ['PR 已合并']
      if (pr.mergedBy) {
        parts.push(`合并人：${pr.mergedBy}`)
      }
      if (pr.mergedTime) {
        parts.push(`时间：${formatTime(pr.mergedTime)}`)
      }
      return parts.join('，')
    },
    closedAlertText() {
      let pr = this.detailPr || {}
      let parts = ['PR 已关闭，PR 审核节点已同步为已停止']
      if (pr.closedBy) {
        parts.push(`关闭人：${pr.closedBy}`)
      }
      if (pr.closedTime) {
        parts.push(`时间：${formatTime(pr.closedTime)}`)
      }
      return parts.join('，')
    },
  },
  watch: {
    serviceId() {
      this.detailVisible = false
      this.resetDetailState()
      this.actionKey = ''
      this.loadPrs()
    },
  },
  mounted() {
    this.loadPrs()
  },
  beforeDestroy() {
    this.stopDetailPipelinePoll()
  },
  methods: {
    reload() {
      return this.loadPrs()
    },
    loadPrs() {
      this.seq += 1
      let seq = this.seq
      if (!this.serviceId) {
        this.prs = []
        this.loading = false
        return
      }
      this.loading = true
      prApi
        .listPrs(this.serviceId, this.stateFilter)
        .then((res) => {
          if (seq !== this.seq) {
            return
          }
          let data = (res && res.data) || []
          this.prs = Array.isArray(data) ? data : data.data || []
          this.syncDetailFromList()
        })
        .catch(() => {
          if (seq !== this.seq) {
            return
          }
          this.prs = []
        })
        .finally(() => {
          if (seq === this.seq) {
            this.loading = false
          }
        })
    },
    syncDetailFromList() {
      if (!this.detailVisible || !this.detailPr || !this.detailPr.prId) {
        return
      }
      let matched = this.prs.find(
        (item) => item && item.prId === this.detailPr.prId
      )
      if (matched) {
        let prevHistoryId = this.detailPr.pipelineHistoryId || ''
        let prevPipelineId = this.detailPr.pipelineId || ''
        this.detailPr = Object.assign({}, this.detailPr, matched)
        if (
          (this.detailPr.pipelineHistoryId || '') !== prevHistoryId ||
          (this.detailPr.pipelineId || '') !== prevPipelineId
        ) {
          this.loadDetailPipeline(true)
        }
      }
    },
    openCreate() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      if (!this.pipelineReady) {
        this.$message.warning('请先初始化 PR 发布流水线')
        return
      }
      this.createVisible = true
    },
    onCreated(pr) {
      this.loadPrs()
      this.$emit('created', pr)
    },
    applyPrUpdate(updated) {
      if (!updated || !updated.prId) {
        return
      }
      let index = this.prs.findIndex((item) => item && item.prId === updated.prId)
      if (index > -1) {
        this.$set(this.prs, index, Object.assign({}, this.prs[index], updated))
      }
      if (
        this.detailPr &&
        this.detailPr.prId === updated.prId &&
        this.detailVisible
      ) {
        this.detailPr = Object.assign({}, this.detailPr, updated)
      }
    },
    syncMessage(pr) {
      if (!pr) {
        return '已同步 PR 状态'
      }
      if (pr.state === 'MERGED') {
        return '已同步：PR 已合并'
      }
      if (pr.state === 'CLOSED') {
        return '已同步：PR 已关闭'
      }
      if (String(pr.reviewStatus || '').toUpperCase() === 'APPROVED') {
        return '已同步：CR 审核已通过'
      }
      return '已同步 PR 状态'
    },
    onSync(row) {
      if (!row || !row.prId || this.actionKey) {
        return
      }
      this.actionKey = `sync:${row.prId}`
      prApi
        .syncPr(row.prId)
        .then((res) => {
          let updated = (res && res.data) || {}
          this.$notify.success(this.syncMessage(updated))
          this.applyPrUpdate(updated)
          this.loadPrs()
          this.$emit('changed')
          if (
            this.detailVisible &&
            this.detailPr &&
            this.detailPr.prId === updated.prId
          ) {
            this.loadDetailPipeline(false)
          }
        })
        .catch(() => {})
        .finally(() => {
          if (this.actionKey === `sync:${row.prId}`) {
            this.actionKey = ''
          }
        })
    },
    onClose(row) {
      if (!row || !row.prId || this.actionKey) {
        return
      }
      let label = `PR #${row.prNumber || '-'}「${row.title || row.sourceBranch || ''}」`
      this.$confirm(
        `确认驳回 ${label}？驳回等价于直接关闭 Git 平台 PR：PR 审核节点会同步为已停止，并终止当前 PR 流水线。`,
        '驳回 PR',
        {
          type: 'warning',
          confirmButtonText: '驳回并关闭 PR',
          cancelButtonText: '取消',
        }
      )
        .then(() => {
          this.actionKey = `close:${row.prId}`
          return prApi
            .closePr(row.prId)
            .then((res) => {
              let updated = (res && res.data) || {}
              this.$notify.success('已驳回并关闭 PR')
              this.applyPrUpdate(updated)
              this.loadPrs()
              this.$emit('changed')
            })
            .catch(() => {})
            .finally(() => {
              if (this.actionKey === `close:${row.prId}`) {
                this.actionKey = ''
              }
            })
        })
        .catch(() => {})
    },
    openDetail(row) {
      if (!row) {
        return
      }
      this.stopDetailPipelinePoll()
      this.detailPipelineSeq += 1
      this.detailPr = Object.assign({}, row)
      this.detailStages = []
      this.detailCurrentStageId = ''
      this.detailSelectedNodeId = ''
      this.detailPipelineName = ''
      this.detailHistoryStatus = undefined
      this.detailPipelineLoading = false
      this.extraExpanded = false
      this.detailVisible = true
      this.loadDetailPipeline(true)
    },
    onDetailClose() {
      this.resetDetailState()
    },
    resetDetailState() {
      this.stopDetailPipelinePoll()
      this.detailPipelineSeq += 1
      this.detailPipelineLoading = false
      this.detailPr = null
      this.detailStages = []
      this.detailCurrentStageId = ''
      this.detailSelectedNodeId = ''
      this.detailPipelineName = ''
      this.detailHistoryStatus = undefined
      this.extraExpanded = false
    },
    refreshDetailPipeline() {
      if (!this.detailPr) {
        return
      }
      this.loadDetailPipeline(false)
    },
    // PR 已关联执行记录时展示执行态阶段流程；尚未执行时展示 PR 流水线编排（未执行态）
    loadDetailPipeline(initial) {
      if (!this.detailPr) {
        return Promise.resolve(false)
      }
      let historyId = this.detailPr.pipelineHistoryId
      let pipelineId = this.detailPr.pipelineId
      if (!historyId && !pipelineId) {
        this.detailStages = []
        return Promise.resolve(false)
      }
      if (!initial && this.detailPipelineLoading) {
        return Promise.resolve(this.isDetailPipelineRunning)
      }
      this.detailPipelineSeq += 1
      let seq = this.detailPipelineSeq
      this.detailPipelineLoading = true
      let request = historyId
        ? executionApi
            .getHistoryStatus(historyId)
            .then((res) => ({ kind: 'history', data: (res && res.data) || {} }))
        : pipelineApi
            .queryPipeline(pipelineId)
            .then((res) => ({ kind: 'pipeline', data: (res && res.data) || {} }))
      return request
        .then((result) => {
          if (seq !== this.detailPipelineSeq) {
            return false
          }
          let data = result.data || {}
          if (result.kind === 'history') {
            let hasStatus =
              data.pipelineStatus !== undefined && data.pipelineStatus !== null
            this.detailHistoryStatus = hasStatus ? data.pipelineStatus : null
            this.detailCurrentStageId = data.currentStageId || ''
            this.detailStages = this.normalizeHistoryStages(
              data.stageList || []
            )
          } else {
            this.detailPipelineName = data.pipelineName || ''
            this.detailCurrentStageId = ''
            this.detailHistoryStatus = null
            this.detailStages = this.normalizePipelineStages(
              data.stageList || []
            )
          }
          this.resolveDetailNodeTypes()
          if (!this.findDetailNode(this.detailSelectedNodeId)) {
            this.pickDefaultDetailNode()
          }
          let running = this.isDetailPipelineRunning
          if (running && this.detailVisible) {
            if (!this.detailPipelineTimer) {
              this.startDetailPipelinePoll()
            }
          } else {
            this.stopDetailPipelinePoll()
          }
          return running
        })
        .catch(() => {
          if (seq !== this.detailPipelineSeq) {
            return false
          }
          if (initial) {
            this.detailStages = []
            this.detailSelectedNodeId = ''
            this.detailCurrentStageId = ''
          }
          return this.isDetailPipelineRunning
        })
        .finally(() => {
          if (seq === this.detailPipelineSeq) {
            this.detailPipelineLoading = false
          }
        })
    },
    normalizeHistoryStages(stageList) {
      return (stageList || []).map((stage) => {
        return {
          stageId: stage.stageId,
          stageName: stage.stageName,
          status: stage.status,
          nodes: (stage.nodes || []).map((node) => {
            return {
              nodeId: node.nodeId,
              nodeName: node.nodeName,
              actionId: node.actionId || '',
              executeType: node.executeType || '',
              recordId: node.recordId,
              status: node.status,
              message: node.message,
            }
          }),
        }
      })
    },
    normalizePipelineStages(stageList) {
      return (stageList || []).map((stage) => {
        return {
          stageId: stage.stageId,
          stageName: stage.stageName,
          status: undefined,
          nodes: (stage.nodes || []).map((node) => {
            let config = node.configDetail || {}
            return {
              nodeId: node.nodeId,
              nodeName: node.nodeName,
              actionId: config.actionId || node.actionId || '',
              executeType: node.executeType || '',
              status: undefined,
              message: [],
            }
          }),
        }
      })
    },
    // 节点 actionId → executeType 异步补全（PR审核 / 合并PR 等专属展示标识）
    resolveDetailNodeTypes() {
      let stages = this.detailStages || []
      let missing = {}
      stages.forEach((stage) => {
        let nodes = (stage && stage.nodes) || []
        nodes.forEach((node) => {
          if (!node || node.executeType || !node.actionId) {
            return
          }
          if (
            Object.prototype.hasOwnProperty.call(
              this.detailActionTypes,
              node.actionId
            )
          ) {
            this.$set(
              node,
              'executeType',
              this.detailActionTypes[node.actionId] || ''
            )
            return
          }
          missing[node.actionId] = true
        })
      })
      Object.keys(missing).forEach((actionId) => {
        if (this.detailActionTypePending[actionId]) {
          return
        }
        this.detailActionTypePending[actionId] = true
        actionApi
          .getAction(actionId)
          .then((res) => {
            let action = (res && res.data) || {}
            this.detailActionTypes[actionId] = action.executeType || ''
          })
          .catch(() => {
            this.detailActionTypes[actionId] = ''
          })
          .finally(() => {
            this.detailActionTypePending[actionId] = false
            this.applyDetailNodeType(actionId)
          })
      })
    },
    applyDetailNodeType(actionId) {
      let type = this.detailActionTypes[actionId] || ''
      if (!type) {
        return
      }
      this.detailStages.forEach((stage) => {
        let nodes = (stage && stage.nodes) || []
        nodes.forEach((node) => {
          if (node && !node.executeType && node.actionId === actionId) {
            this.$set(node, 'executeType', type)
          }
        })
      })
    },
    findDetailNode(nodeId) {
      if (!nodeId) {
        return null
      }
      let matched = null
      this.detailStages.forEach((stage) => {
        if (matched) {
          return
        }
        let node = (stage.nodes || []).find((item) => item.nodeId === nodeId)
        if (node) {
          matched = { stage: stage, node: node }
        }
      })
      return matched
    },
    // 默认选中运行中的节点，没有运行中节点时选中第一个节点
    pickDefaultDetailNode() {
      let firstNodeId = ''
      let runningNodeId = ''
      this.detailStages.forEach((stage) => {
        let nodes = stage.nodes || []
        nodes.forEach((node) => {
          if (!node.nodeId) {
            return
          }
          if (!firstNodeId) {
            firstNodeId = node.nodeId
          }
          if (!runningNodeId && node.status === 4) {
            runningNodeId = node.nodeId
          }
        })
      })
      this.detailSelectedNodeId = runningNodeId || firstNodeId
    },
    onDetailNodeClick(entry) {
      if (entry && entry.node && entry.node.nodeId) {
        this.detailSelectedNodeId = entry.node.nodeId
      }
    },
    startDetailPipelinePoll() {
      this.stopDetailPipelinePoll()
      if (!this.detailVisible || !this.isDetailPipelineRunning) {
        return
      }
      this.detailPipelineTimer = setInterval(() => {
        if (!this.detailVisible || !this.isDetailPipelineRunning) {
          this.stopDetailPipelinePoll()
          return
        }
        this.loadDetailPipeline(false)
      }, PIPELINE_POLL_INTERVAL)
    },
    stopDetailPipelinePoll() {
      if (this.detailPipelineTimer) {
        clearInterval(this.detailPipelineTimer)
        this.detailPipelineTimer = null
      }
    },
    isApprovalNode(node) {
      return (
        !!node && String(node.executeType || '').toUpperCase() === 'APPROVAL'
      )
    },
    isPrReviewNode(node) {
      return (
        !!node && String(node.executeType || '').toUpperCase() === 'PR_REVIEW'
      )
    },
    isPrMergeNode(node) {
      return (
        !!node && String(node.executeType || '').toUpperCase() === 'PR_MERGE'
      )
    },
    nodeStateText(node) {
      if (this.isApprovalNode(node)) {
        return this.approvalStatusText(node && node.status)
      }
      if (this.isPrReviewNode(node)) {
        return this.prNodeStatusText(node && node.status, '审核中', '审核通过')
      }
      if (this.isPrMergeNode(node)) {
        return this.prNodeStatusText(node && node.status, '待合并', '已合并')
      }
      return this.nodeStatusText(node && node.status)
    },
    prNodeStatusText(status, runningText, successText) {
      switch (status) {
        case 1:
          return successText
        case 4:
          return runningText
      }
      return this.nodeStatusText(status)
    },
    approvalStatusText(status) {
      switch (status) {
        case 1:
          return '已通过'
        case 2:
          return '已驳回'
        case 3:
          return '已超时'
        case 4:
          return '待审批'
        case 6:
          return '已停止'
      }
      return '未执行'
    },
    nodeStatusText(status) {
      if (status === undefined || status === null) {
        return '未执行'
      }
      return PROCESS_STATUS_TEXT[status] || '未执行'
    },
    nodeStatusTone(status) {
      switch (status) {
        case 1:
          return 'is-success'
        case 2:
          return 'is-danger'
        case 3:
        case 5:
          return 'is-warning'
        case 4:
          return 'is-running'
        case 6:
          return 'is-stopped'
      }
      return 'is-pending'
    },
    nodeHintText(node) {
      let status = node && node.status
      if (status === undefined || status === null) {
        return '节点尚未执行，等待上游阶段完成'
      }
      if (status === 4) {
        if (this.isApprovalNode(node)) {
          return '审批节点等待人工审批操作（可在执行详情中处理）'
        }
        if (this.isPrReviewNode(node)) {
          return 'PR 审核状态与 Git 平台 CR 同步中：可点击「同步状态」主动刷新，CR 达标后节点自动通过'
        }
        if (this.isPrMergeNode(node)) {
          return '等待 CR 通过且前序节点完成后自动合并 PR；可点击「同步状态」刷新 CR 状态'
        }
        return '节点执行中，等待日志输出'
      }
      return '暂无执行日志'
    },
    nodeLogText(node) {
      let message = node && node.message
      if (!message) {
        return ''
      }
      const formatLines = (lines) =>
        lines
          .filter((line) => line !== null && line !== undefined)
          .map((line) =>
            typeof line === 'string' ? line : JSON.stringify(line)
          )
          .join('\n')
      if (Array.isArray(message)) {
        return formatLines(message)
      }
      if (typeof message !== 'string') {
        return ''
      }
      let text = message.trim()
      if (!text) {
        return ''
      }
      if (text.startsWith('[')) {
        try {
          let parsed = JSON.parse(text)
          if (Array.isArray(parsed)) {
            return formatLines(parsed)
          }
        } catch (e) {
          // 非 JSON 文本按原文展示
        }
      }
      return text
    },
    openHistory(row) {
      if (!row || !row.pipelineHistoryId) {
        this.$message.warning('该 PR 暂未关联 PR 发布流水线执行记录')
        return
      }
      this.detailVisible = false
      this.$emit('open-history', row)
    },
    stateText(state) {
      switch (String(state || '').toUpperCase()) {
        case 'OPEN':
          return '进行中'
        case 'MERGED':
          return '已合并'
        case 'CLOSED':
          return '已关闭'
      }
      return state || '-'
    },
    stateTagType(state) {
      switch (String(state || '').toUpperCase()) {
        case 'OPEN':
          return 'primary'
        case 'MERGED':
          return 'success'
        case 'CLOSED':
          return 'info'
      }
      return 'info'
    },
    reviewText(status) {
      switch (String(status || '').toUpperCase()) {
        case 'APPROVED':
          return 'CR 已通过'
        case 'CHANGES_REQUESTED':
          return '需要修改'
        case 'PENDING':
          return 'CR 审核中'
      }
      return '待审核'
    },
    reviewTagType(status) {
      switch (String(status || '').toUpperCase()) {
        case 'APPROVED':
          return 'success'
        case 'CHANGES_REQUESTED':
          return 'danger'
        case 'PENDING':
          return 'warning'
      }
      return 'info'
    },
    lastActionText(action) {
      let key = String(action || '').toUpperCase()
      return LAST_ACTION_TEXT[key] || action || '-'
    },
    formatApprovers(row) {
      let value = (row && row.approvers) || ''
      return value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .join('、')
    },
    shortSha(sha) {
      if (!sha) {
        return '-'
      }
      return String(sha).slice(0, 8)
    },
    shortId(id) {
      let text = id || '-'
      if (text.length <= 16) {
        return text
      }
      return `${text.slice(0, 8)}…${text.slice(-4)}`
    },
    formatTime(timestamp) {
      return formatTime(timestamp)
    },
    formatShortTime(timestamp) {
      return formatShortTime(timestamp)
    },
  },
}
</script>
<style scoped>
.pr-panel {
  min-width: 0;
}
.pr-card {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.pr-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
}
.pr-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.pr-card__count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.pr-card__hint {
  font-size: 11px;
  color: var(--wd-text-3);
}
.pr-card__create-wrap {
  display: inline-block;
}
.pr-card ::v-deep .el-table th.el-table__cell {
  background-color: var(--wd-surface);
  background-image: linear-gradient(
    var(--wd-purple-soft),
    var(--wd-purple-soft)
  );
}
.pr-card ::v-deep .el-table__fixed-right-patch {
  background-color: var(--wd-surface);
  background-image: linear-gradient(
    var(--wd-purple-soft),
    var(--wd-purple-soft)
  );
}
.pr-card ::v-deep .el-table__fixed-body-wrapper .el-table__body td.el-table__cell,
.pr-card
  ::v-deep
  .el-table__fixed-right
  .el-table__fixed-body-wrapper
  .el-table__body
  td.el-table__cell {
  background-color: var(--wd-surface);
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
.mono {
  font-family: var(--wd-font-mono);
}
.pr-title-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.pr-no-link,
.pr-no {
  flex: none;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-purple);
  text-decoration: none;
}
.pr-no-link:hover {
  text-decoration: underline;
}
.pr-title {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-sub {
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-branch {
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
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
  padding: 0;
}
.danger-text {
  color: var(--wd-danger);
}
.danger-text:hover {
  color: var(--wd-danger-solid);
}
/* 详情抽屉 */
.pr-drawer-head {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.pr-drawer-head__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 10px;
  font-size: 18px;
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
  box-shadow: inset 0 0 0 1px var(--wd-purple-border);
}
.pr-drawer-head__text {
  flex: 1;
  min-width: 0;
}
.pr-drawer-head__title {
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  color: var(--wd-text-1);
}
.pr-drawer-head__sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-detail {
  padding: 0 20px 24px;
}
.pr-detail__head {
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.pr-detail__title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.pr-detail__no {
  font-family: var(--wd-font-mono);
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-purple);
}
.pr-detail__title {
  min-width: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-detail__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--wd-text-2);
}
.pr-detail__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.pr-git-link {
  margin-left: auto;
  font-size: 12px;
  color: var(--wd-brand-hover);
  text-decoration: none;
}
.pr-git-link:hover {
  text-decoration: underline;
}
.pr-detail__tip {
  margin-top: 12px;
}
.pr-detail__section {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.pr-detail__section-title {
  padding: 10px 14px;
  border-bottom: 1px solid var(--wd-border);
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  background: var(--wd-surface-2);
}
.pr-detail__kv {
  display: grid;
  grid-template-columns: 96px 1fr;
  padding: 4px 14px 10px;
}
.pr-detail__k,
.pr-detail__v {
  padding: 5px 0;
  font-size: 12px;
  line-height: 1.6;
}
.pr-detail__k {
  color: var(--wd-text-3);
}
.pr-detail__v {
  min-width: 0;
  color: var(--wd-text-1);
  word-break: break-word;
}
.pr-detail__desc {
  margin: 0;
  padding: 10px 14px 14px;
  max-height: 220px;
  overflow-y: auto;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
/* 顶部：分支详情 */
.pr-detail__branch {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--wd-border);
}
.pr-branch-pair {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.pr-branch-pair__label {
  flex: none;
  font-size: 11px;
  color: var(--wd-text-3);
}
.pr-branch-pair__name {
  max-width: 190px;
  overflow: hidden;
  padding: 1px 7px;
  border-radius: var(--wd-radius-xs);
  font-size: 12px;
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-branch-pair__arrow {
  font-size: 12px;
  color: var(--wd-text-3);
}
.pr-branch-commits {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-left: auto;
}
.pr-commit {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
}
.pr-commit__label {
  font-size: 11px;
  color: var(--wd-text-3);
}
.pr-commit__sha {
  color: var(--wd-text-2);
}
/* CR 审核进度 */
.pr-cr__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
}
.pr-cr__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.pr-cr__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pr-cr__actions ::v-deep .el-button {
  margin-left: 0;
}
.pr-cr__bar {
  height: 6px;
  margin: 12px 14px 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--wd-surface-3);
}
.pr-cr__bar-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--wd-purple);
  transition: width 0.25s ease;
}
.pr-cr__bar-fill.is-success {
  background: var(--wd-success);
}
.pr-cr__bar-fill.is-warning {
  background: var(--wd-warning);
}
.pr-cr__bar-fill.is-danger {
  background: var(--wd-danger);
}
.pr-cr__bar-fill.is-info {
  background: var(--wd-info);
}
.pr-cr__hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 14px 10px;
  padding: 8px 10px;
  border-radius: var(--wd-radius-sm);
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
  background: var(--wd-overlay);
}
.pr-cr__hint i {
  margin-top: 2px;
}
/* 底部可折叠：更多信息 */
.pr-extra__toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 14px;
  border: 0;
  background: var(--wd-surface-2);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}
.pr-extra__toggle:hover {
  background: var(--wd-surface-3);
}
.pr-extra__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.pr-extra__summary {
  min-width: 0;
  overflow: hidden;
  font-size: 11px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-extra__arrow {
  margin-left: auto;
  font-size: 12px;
  color: var(--wd-text-3);
}
.pr-extra__body {
  padding: 2px 0 6px;
}
.pr-extra__block + .pr-extra__block {
  border-top: 1px dashed var(--wd-border);
}
.pr-extra__block-title {
  padding: 10px 14px 2px;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-2);
}
.pr-extra__kv {
  padding-top: 0;
}
/* PR 发布流水线区块 */
.pr-flow__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
}
.pr-flow__title {
  padding: 0;
  border: 0;
  background: transparent;
}
.pr-flow__name {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pr-flow__current {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--wd-purple);
}
.pr-flow__detail-wrap {
  display: inline-flex;
  align-items: center;
}
.pr-flow__body {
  padding: 12px 14px;
  min-height: 60px;
}
.pr-flow__empty {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 14px 0;
  font-size: 12px;
  color: var(--wd-text-3);
}
.pr-flow__node {
  margin: 0 14px 14px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.pr-flow__node-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.pr-flow__node-dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
  background: var(--wd-text-3);
}
.pr-flow__node-dot.is-success {
  background: var(--wd-success);
}
.pr-flow__node-dot.is-danger {
  background: var(--wd-danger);
}
.pr-flow__node-dot.is-warning {
  background: var(--wd-warning);
}
.pr-flow__node-dot.is-running {
  background: var(--wd-purple);
}
.pr-flow__node-dot.is-stopped {
  background: var(--wd-info);
}
.pr-flow__node-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.pr-flow__node-stage {
  font-size: 11px;
  color: var(--wd-text-3);
}
.pr-flow__node-state {
  margin-left: auto;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-2);
}
.pr-flow__node-state.is-success {
  color: var(--wd-success);
}
.pr-flow__node-state.is-danger {
  color: var(--wd-danger);
}
.pr-flow__node-state.is-warning {
  color: var(--wd-warning);
}
.pr-flow__node-state.is-running {
  color: var(--wd-purple);
}
.pr-flow__node-state.is-stopped {
  color: var(--wd-info);
}
.pr-flow__node-log {
  margin-top: 8px;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.pr-flow__node-hint {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.pr-flow__foot-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 0 14px 12px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
</style>
