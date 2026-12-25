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
      <template v-if="activeStage == 'dev'">
        <el-radio-group
          v-model="devPhase"
          size="mini"
          class="wb-bar__phase"
          @change="onDevPhaseChange"
        >
          <el-radio-button label="self">研发自测阶段</el-radio-button>
          <el-radio-button label="pr">PR发布阶段</el-radio-button>
        </el-radio-group>
        <span class="wb-bar__divider"></span>
      </template>
      <el-button
        v-if="activeStage == 'dev' && !isPrPhase"
        type="primary"
        plain
        size="mini"
        icon="el-icon-plus"
        @click="openChange"
        >创建变更</el-button
      >
      <el-button
        v-if="activeStage == 'dev' && !isPrPhase"
        type="primary"
        plain
        size="mini"
        icon="el-icon-s-order"
        @click="openChangeDrawer"
        >变更记录</el-button
      >
      <el-button plain size="mini" icon="el-icon-refresh" @click="refreshAll"
        >刷新</el-button
      >
      <div class="spacer"></div>
      <span class="wb-bar__stage" :style="panelStyle">
        <i :class="heroMeta.icon"></i>
        {{ stageBadgeText }}
      </span>
    </div>

    <div class="wb-layout">
      <!-- 当前阶段工作区：阶段切换由左侧菜单完成，页面内只处理这一个阶段 -->
      <section class="stage-main" :style="panelStyle">
        <!-- 阶段横幅：环境职责 / 风险级别 / 编排策略 -->
        <div class="stage-hero">
          <div class="stage-hero__top">
            <div class="stage-hero__icon">
              <i :class="heroMeta.icon"></i>
            </div>
            <div class="stage-hero__text">
              <div class="stage-hero__title">
                <span class="stage-hero__name">{{ heroMeta.env }}</span>
                <template v-if="isPrPhase || activeStage != 'dev'">
                  <span class="stage-hero__level">{{ heroMeta.level }}</span>
                  <span class="stage-hero__owner">{{ heroMeta.owner }}</span>
                </template>
              </div>
              <div
                v-if="isPrPhase || activeStage != 'dev'"
                class="stage-hero__desc"
              >
                {{ heroMeta.desc }}
              </div>
            </div>
            <span v-if="isPrPhase" class="stage-hero__policy">
              <i class="el-icon-s-operation"></i>
              固定一条 PR 流水线 · 不可删除
            </span>
            <span v-else-if="activeStage != 'dev'" class="stage-hero__policy">
              <i class="el-icon-s-operation"></i>
              固定一条流水线 · 不可删除
            </span>
          </div>

          <!-- PR 发布阶段：固定一条 PR 发布流水线，创建 PR 时自动触发，不提供手动运行 -->
          <div v-if="isPrPhase" class="stage-hero__bottom">
            <template v-if="currentStagePipeline">
              <span class="stage-hero__label">PR 发布流水线</span>
              <span class="stage-hero__pipeline">{{ currentPipelineName }}</span>
              <el-tag size="mini" type="info">{{ currentPipelineType }}</el-tag>
              <span class="stage-hero__hint"
                >创建 PR 后自动触发，需同时包含「PR审核」与「合并PR」节点</span
              >
            </template>
            <template v-else>
              <span class="stage-hero__label">PR 发布流水线</span>
              <span class="stage-hero__hint"
                >当前服务还没有初始化 PR 发布流水线，请先从平台 PR 发布模版初始化</span
              >
            </template>
            <div class="spacer"></div>
            <el-button
              v-if="currentStagePipeline"
              plain
              size="mini"
              icon="el-icon-s-operation"
              @click="openPipelineEditor"
              >编排</el-button
            >
            <el-button
              v-else
              plain
              size="mini"
              icon="el-icon-circle-plus-outline"
              @click="openPrTemplatePicker"
              >从 PR 模版初始化</el-button
            >
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              :disabled="!currentStagePipeline"
              :title="currentStagePipeline ? '' : '请先初始化 PR 发布流水线'"
              @click="openPrCreate"
              >创建 PR</el-button
            >
          </div>
          <div v-else-if="hasPipeline" class="stage-hero__bottom">
            <template v-if="activeStage == 'dev'">
              <span class="stage-hero__label">开发流水线</span>
              <span class="stage-hero__hint"
                >已关联 {{ devPipelines.length }} 条，触发运行时选择要执行的流水线</span
              >
            </template>
            <template v-else>
              <span class="stage-hero__label">当前流水线</span>
              <span class="stage-hero__pipeline">{{
                currentStagePipeline &&
                  (currentStagePipeline.pipelineName ||
                    currentStagePipeline.pipelineId)
              }}</span>
              <el-tag v-if="currentPipelineType" size="mini" type="info">{{
                currentPipelineType
              }}</el-tag>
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
              icon="el-icon-tickets"
              @click="openDeploymentHistory"
              >部署记录</el-button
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

        <!-- PR 发布阶段：Git PR 列表与详情（同步 / 驳回），不做后台轮询 -->
        <pr-panel
          v-if="isPrPhase"
          ref="prPanel"
          :service-id="serviceId"
          :service-name="currentServiceName"
          :pipeline-ready="!!currentStagePipeline"
          @created="onPrCreated"
          @changed="onPrChanged"
          @open-history="onPrOpenHistory"
        />

        <!-- 未配置：只在当前阶段内引导配置，不混入其它阶段内容 -->
        <div v-if="!hasPipeline" class="stage-empty-card">
          <div class="stage-empty">
            <div class="stage-empty__icon">
              <i :class="heroMeta.icon"></i>
            </div>
            <p class="stage-empty__title">
              <template v-if="isPrPhase">
                PR发布阶段还没有初始化 PR 发布流水线
              </template>
              <template v-else-if="activeStage == 'dev'">
                开发阶段还没有关联流水线
              </template>
              <template v-else>
                {{ activeMeta.env }}阶段还没有初始化流水线
              </template>
            </p>
            <p class="stage-empty__sub">
              <template v-if="isPrPhase">
                从平台 PR发布模版初始化本服务专属流水线，流水线必须同时包含「PR审核」与「合并PR」节点
              </template>
              <template v-else-if="activeStage == 'dev'">
                在服务列表的「应用配置 - 流水线配置」中可以关联多个流水线模版，并管理已关联的流水线
              </template>
              <template v-else>
                从平台{{ activeMeta.env }}模版初始化本服务专属流水线，初始化后流水线不可删除
              </template>
            </p>
            <el-button
              v-if="isPrPhase || activeStage != 'dev'"
              :type="isPrPhase ? 'primary' : activeMeta.tagType"
              size="mini"
              plain
              @click="openEmptyAction"
            >
              {{
                isPrPhase
                  ? '从平台 PR 模版初始化流水线'
                  : '从平台模版初始化流水线'
              }}
            </el-button>
          </div>
        </div>

        <!-- 当前阶段的执行历史 -->
        <div v-else class="history-card">
          <div class="history-card__head">
            <span class="history-card__title">{{
              isPrPhase ? 'PR 发布流水线执行历史' : '执行历史'
            }}</span>
            <span class="history-card__count">共 {{ historyTotal }} 条</span>
            <div class="spacer"></div>
            <el-input
              v-model="filter.artifactVersion"
              size="mini"
              clearable
              placeholder="制品版本"
              style="width: 140px"
              @keyup.enter.native="startQuery"
              @clear="startQuery"
            ></el-input>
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
            <el-table-column label="流水线" min-width="160">
              <template slot-scope="scope">
                <div class="cell-main">
                  {{ scope.row.pipelineName || scope.row.pipelineId || '-' }}
                </div>
                <div class="cell-sub">
                  {{ triggerText(scope.row.triggerType) }}
                </div>
              </template>
            </el-table-column>
            <el-table-column label="执行人" width="110">
              <template slot-scope="scope">
                <span class="cell-main">{{ executorText(scope.row) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="分支" min-width="180">
              <template slot-scope="scope">
                <div class="cell-main">{{ scope.row.branch || '-' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="提交" min-width="170">
              <template slot-scope="scope">
                <template v-if="scope.row.commitId">
                  <div class="cell-main">
                    <el-tooltip
                      placement="top"
                      effect="dark"
                      :open-delay="150"
                    >
                      <div slot="content" class="commit-tip">
                        <div class="commit-tip__row">
                          <span class="commit-tip__label">提交人</span>
                          <span class="commit-tip__value">{{
                            scope.row.commitUser || '-'
                          }}</span>
                        </div>
                        <div class="commit-tip__row">
                          <span class="commit-tip__label">提交描述</span>
                          <span class="commit-tip__value commit-tip__msg">{{
                            scope.row.commitMessage || '-'
                          }}</span>
                        </div>
                        <div class="commit-tip__id mono">
                          {{ scope.row.commitId }}
                        </div>
                      </div>
                      <span class="commit-id mono">{{
                        shortCommit(scope.row.commitId)
                      }}</span>
                    </el-tooltip>
                  </div>
                  <div class="cell-sub">
                    {{ scope.row.commitUser || '-' }}
                    <span v-if="scope.row.commitMessage" class="commit-msg">
                      · {{ scope.row.commitMessage }}
                    </span>
                  </div>
                </template>
                <span v-else class="cell-sub">-</span>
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
            <el-table-column
              v-if="activeStage == 'prod'"
              label="创建时间"
              width="160"
            >
              <template slot-scope="scope">
                <span class="cell-sub">
                  {{ scope.row.createTime | dateFormat }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template slot-scope="scope">
                <div class="row-actions">
                  <el-button
                    type="text"
                    size="mini"
                    @click.stop="showDetail(scope.row)"
                    >详情</el-button
                  >
                  <el-button
                    v-if="canRetryHistory(scope.row)"
                    type="text"
                    size="mini"
                    :loading="retryingId === scope.row.historyId"
                    @click.stop="retryHistory(scope.row)"
                    >重试</el-button
                  >
                  <el-button
                    v-if="scope.row.pipelineStatus == 4 && !isPrPhase"
                    type="text"
                    size="mini"
                    class="danger-text"
                    :loading="cancelingId === scope.row.historyId"
                    @click.stop="cancelHistory(scope.row)"
                    >取消</el-button
                  >
                </div>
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
      class="exec-detail-drawer"
      :visible.sync="detailVisible"
      :with-header="false"
      :append-to-body="true"
      :wrapper-closable="false"
      :size="detailDrawerSize"
      @close="onDetailClose"
    >
      <div class="ed">
        <div
          class="ed__resizer"
          :class="{ 'is-active': detailResizing }"
          title="拖动调整宽度，双击恢复默认"
          @mousedown.prevent="startDetailResize"
          @dblclick="resetDetailWidth"
        >
          <span class="ed__resizer-tip">{{
            detailResizing
              ? '宽度 ' + detailWidth + 'px'
              : '拖动调整宽度 · 双击恢复默认'
          }}</span>
        </div>
        <div class="ed__head">
          <div class="ed__head-main">
            <span class="ed__eyebrow">执行详情</span>
            <div class="ed__title-row">
              <span class="ed__title" :title="detailPipelineTitle">{{
                detailPipelineTitle
              }}</span>
              <span
                v-if="detailHasStatus"
                class="ed__status"
                :class="'is-' + statusType(detailHistory.pipelineStatus)"
              >
                <i :class="statusIcon(detailHistory.pipelineStatus)"></i>
                {{ statusText(detailHistory.pipelineStatus) }}
              </span>
              <span v-if="isDetailRunning" class="ed__polling">
                <i class="el-icon-loading"></i>
                自动刷新中
              </span>
            </div>
            <div class="ed__meta">
              <span class="ed__meta-item">
                <i class="el-icon-share"></i>
                <span class="ed__meta-label">分支</span>
                <span
                  class="ed__meta-value mono"
                  :title="detailHistory.branch || ''"
                  >{{ detailHistory.branch || '-' }}</span
                >
              </span>
              <span
                v-if="detailHistory.executorName || detailHistory.executor"
                class="ed__meta-item"
              >
                <i class="el-icon-user"></i>
                <span class="ed__meta-label">执行人</span>
                <span class="ed__meta-value">{{
                  executorText(detailHistory)
                }}</span>
              </span>
              <span v-if="detailHistory.commitId" class="ed__meta-item">
                <i class="el-icon-document"></i>
                <span class="ed__meta-label">提交</span>
                <el-tooltip placement="top" effect="dark" :open-delay="150">
                  <div slot="content" class="commit-tip">
                    <div class="commit-tip__row">
                      <span class="commit-tip__label">提交人</span>
                      <span class="commit-tip__value">{{
                        detailHistory.commitUser || '-'
                      }}</span>
                    </div>
                    <div class="commit-tip__row">
                      <span class="commit-tip__label">提交描述</span>
                      <span class="commit-tip__value commit-tip__msg">{{
                        detailHistory.commitMessage || '-'
                      }}</span>
                    </div>
                    <div class="commit-tip__id mono">
                      {{ detailHistory.commitId }}
                    </div>
                  </div>
                  <span class="ed__meta-value mono commit-id">{{
                    shortCommit(detailHistory.commitId)
                  }}</span>
                </el-tooltip>
                <span v-if="detailHistory.commitUser" class="ed__meta-sub">{{
                  detailHistory.commitUser
                }}</span>
              </span>
              <span
                v-if="detailHistory.artifactVersion"
                class="ed__meta-item"
                :title="detailHistory.artifactDigest || ''"
              >
                <i class="el-icon-box"></i>
                <span class="ed__meta-label">制品</span>
                <span class="ed__meta-value mono">{{
                  detailHistory.artifactVersion
                }}</span>
              </span>
              <span class="ed__meta-item">
                <i class="el-icon-time"></i>
                <span class="ed__meta-label">开始</span>
                <span class="ed__meta-value">{{ detailStartTimeText }}</span>
              </span>
              <span class="ed__meta-item">
                <i class="el-icon-timer"></i>
                <span class="ed__meta-label">耗时</span>
                <span class="ed__meta-value">{{ detailDurationText }}</span>
              </span>
              <span v-if="detailHistory.triggerType" class="ed__meta-item">
                <i class="el-icon-s-promotion"></i>
                <span class="ed__meta-label">触发</span>
                <span class="ed__meta-value">{{
                  triggerText(detailHistory.triggerType)
                }}</span>
              </span>
            </div>
          </div>
          <div class="ed__head-actions">
            <el-button
              v-if="detailCanRetry"
              type="primary"
              size="mini"
              class="ed__retry-btn"
              :loading="retryingId === detailHistory.historyId"
              @click="retryHistory(detailHistory)"
              >重试</el-button
            >
            <button
              type="button"
              class="ed__icon-btn"
              :class="{ 'is-loading': detailLoading || detailFetching }"
              title="刷新详情"
              :disabled="detailLoading || detailFetching"
              @click="refreshDetail"
            >
              <i class="el-icon-refresh"></i>
            </button>
            <button
              type="button"
              class="ed__icon-btn"
              title="关闭"
              @click="closeDetail"
            >
              <i class="el-icon-close"></i>
            </button>
          </div>
        </div>

        <div v-loading="detailLoading" class="ed__body">
          <template v-if="detailStages.length">
            <section class="ed-card">
              <div class="ed-card__head">
                <span class="ed-card__title">阶段流程</span>
                <span class="ed-card__sub">
                  共 {{ detailStages.length }} 个阶段 · 成功
                  {{ detailStageDone }} 个
                </span>
                <span class="ed-card__spacer"></span>
                <span v-if="detailCurrentStageName" class="ed-card__current">
                  <i class="el-icon-position"></i>
                  当前阶段：{{ detailCurrentStageName }}
                </span>
              </div>
              <div class="ed-card__body ed-flow">
                <stage-flow
                  :stages="detailStages"
                  selectable
                  :selected-node-id="detailSelectedNodeId"
                  @node-click="onDetailNodeClick"
                />
              </div>
            </section>

            <section class="ed-card">
              <div class="ed-card__head">
                <span class="ed-card__title">节点执行明细</span>
                <span class="ed-card__sub"
                  >共 {{ detailNodeTotal }} 个节点</span
                >
                <span class="ed-card__spacer"></span>
                <span class="ed-card__hint">
                  <i class="el-icon-pointer"></i>
                  点击上方阶段流程中的节点切换
                </span>
              </div>
              <div class="ed-card__body">
                <div
                  v-if="detailSelectedEntry"
                  class="ed-node"
                  :class="nodeStatusTone(detailSelectedEntry.node.status)"
                >
                  <div class="ed-node__head">
                    <span class="ed-node__dot"></span>
                    <span
                      class="ed-node__name"
                      :title="detailSelectedEntry.node.nodeName"
                      >{{
                        detailSelectedEntry.node.nodeName || '未命名节点'
                      }}</span
                    >
                    <span class="ed-node__stage">{{
                      detailSelectedEntry.stage.stageName || '未命名阶段'
                    }}</span>
                    <span class="ed-node__state">{{
                      nodeStateText(detailSelectedEntry.node)
                    }}</span>
                  </div>
                  <template v-if="isApprovalNode(detailSelectedEntry.node)">
                    <!-- 等待审批：提供通过 / 驳回操作 -->
                    <div v-if="detailApprovalPending" class="ed-approval">
                      <div class="ed-approval__tip">
                        <i class="el-icon-user"></i>
                        该节点等待人工审批：通过后流水线继续执行后续节点，驳回后节点将标记为失败。
                      </div>
                      <el-input
                        v-model="detailApprovalComment"
                        type="textarea"
                        :rows="3"
                        maxlength="500"
                        show-word-limit
                        resize="none"
                        placeholder="填写审批意见（驳回时必填）"
                      ></el-input>
                      <div class="ed-approval__actions">
                        <el-button
                          size="mini"
                          type="danger"
                          plain
                          :loading="detailApprovalSubmitting === 'reject'"
                          :disabled="!!detailApprovalSubmitting"
                          @click="submitApproval(2)"
                          >驳回</el-button
                        >
                        <el-button
                          size="mini"
                          type="primary"
                          :loading="detailApprovalSubmitting === 'pass'"
                          :disabled="!!detailApprovalSubmitting"
                          @click="submitApproval(1)"
                          >通过</el-button
                        >
                      </div>
                    </div>
                    <!-- 审批完成：展示审批结论与意见 -->
                    <div
                      v-else-if="
                        approvalOutcomeLabel(detailSelectedEntry.node.status)
                      "
                      class="ed-approval-result"
                      :class="
                        'is-' +
                        approvalOutcomeTone(detailSelectedEntry.node.status)
                      "
                    >
                      <div class="ed-approval-result__head">
                        <i
                          :class="
                            approvalOutcomeIcon(detailSelectedEntry.node.status)
                          "
                        ></i>
                        <span class="ed-approval-result__label">{{
                          approvalOutcomeLabel(detailSelectedEntry.node.status)
                        }}</span>
                      </div>
                      <div
                        v-if="approvalCommentText(detailSelectedEntry.node)"
                        class="ed-approval-result__comment"
                      >
                        <span class="ed-approval-result__comment-label"
                          >审批意见</span
                        >
                        <span>{{
                          approvalCommentText(detailSelectedEntry.node)
                        }}</span>
                      </div>
                    </div>
                    <div v-else class="ed-node__hint">
                      {{ nodeHintText(detailSelectedEntry.node) }}
                    </div>
                  </template>
                  <template v-else>
                    <div
                      v-if="nodeLogText(detailSelectedEntry.node)"
                      class="ed-node__log is-detail"
                      >{{ nodeLogText(detailSelectedEntry.node) }}</div
                    >
                    <div v-else class="ed-node__hint">
                      {{ nodeHintText(detailSelectedEntry.node) }}
                    </div>
                  </template>
                </div>
                <div v-else class="ed-empty-line">
                  点击上方阶段流程中的任意节点，查看节点执行详情与日志
                </div>
              </div>
            </section>
          </template>
          <div v-else-if="!detailLoading" class="ed-empty">
            <i class="el-icon-s-data"></i>
            <p class="ed-empty__title">暂无执行明细</p>
            <p class="ed-empty__sub">
              未获取到该次执行的阶段与节点信息，可稍后点击右上角刷新重试
            </p>
          </div>
        </div>
      </div>
    </el-drawer>

    <!-- 运行 -->
    <el-dialog
      :title="runDialogTitle"
      :visible.sync="runVisible"
      :width="runDialogWidth"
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
            @change="onRunPipelineChange"
          >
            <el-option
              v-for="pipeline in devPipelines"
              :key="pipeline.pipelineId"
              :label="pipeline.pipelineName || pipeline.pipelineId"
              :value="pipeline.pipelineId"
            >
              <span>{{ pipeline.pipelineName || pipeline.pipelineId }}</span>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item v-else label="执行流水线">
          <div class="run-pipeline">
            <span class="run-pipeline__name">{{
              currentStagePipeline &&
                (currentStagePipeline.pipelineName ||
                  currentStagePipeline.pipelineId)
            }}</span>
            <el-tag size="mini" :type="activeMeta.tagType">{{
              activeMeta.env
            }}</el-tag>
          </div>
        </el-form-item>
        <template v-if="activeStage == 'dev'">
          <el-form-item label="运行分支" required>
            <el-select
              v-model="runForm.branch"
              :loading="branchesLoading"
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
              <template slot="empty">
                <div class="branch-empty">
                  <template v-if="branchesLoading">
                    <i class="el-icon-loading"></i>
                    <span>加载中...</span>
                  </template>
                  <template v-else>无数据</template>
                </div>
              </template>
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
        </template>
        <el-form-item v-else label="发布制品" required>
          <div class="artifact-picker">
            <div class="artifact-picker__head">
              <el-input
                v-model="runArtifactKeyword"
                size="mini"
                clearable
                prefix-icon="el-icon-search"
                placeholder="按版本号过滤可用制品"
                @keyup.enter.native="startRunArtifactQuery"
                @clear="startRunArtifactQuery"
              ></el-input>
              <el-button
                size="mini"
                icon="el-icon-refresh"
                :loading="runArtifactLoading"
                @click="startRunArtifactQuery"
                >刷新</el-button
              >
            </div>
            <div v-loading="runArtifactLoading" class="artifact-picker__body">
              <template v-if="runArtifacts.length">
                <div
                  v-for="item in runArtifacts"
                  :key="item.artifactId"
                  class="artifact-picker__item"
                  :class="{
                    'is-active': runForm.artifactId === item.artifactId,
                  }"
                  @click="selectRunArtifact(item)"
                >
                  <span class="artifact-picker__radio"></span>
                  <div class="artifact-picker__main">
                    <div class="artifact-picker__title">
                      <span class="artifact-picker__version">{{
                        item.version || '-'
                      }}</span>
                      <el-tag
                        v-if="isCurrentRunArtifact(item)"
                        size="mini"
                        type="success"
                        >当前部署</el-tag
                      >
                      <el-tag v-if="item.type" size="mini" type="info">{{
                        artifactTypeText(item.type)
                      }}</el-tag>
                    </div>
                    <div class="artifact-picker__meta">
                      <span class="mono" :title="item.digest || ''">{{
                        digestText(item.digest)
                      }}</span>
                      <span v-if="item.branch">{{ item.branch }}</span>
                      <span v-if="item.commitId">{{
                        shortCommit(item.commitId)
                      }}</span>
                      <span>{{ item.createTime | dateFormat }}</span>
                    </div>
                  </div>
                </div>
                <div
                  v-if="runArtifacts.length < runArtifactTotal"
                  class="artifact-picker__more"
                >
                  <el-button
                    type="text"
                    size="mini"
                    :loading="runArtifactLoading"
                    @click="loadMoreRunArtifacts"
                    >加载更多（共 {{ runArtifactTotal }} 个）</el-button
                  >
                </div>
              </template>
              <div
                v-else-if="!runArtifactLoading"
                class="artifact-picker__empty"
              >
                <i class="el-icon-box"></i>
                <p>请先在开发阶段构建产出制品</p>
                <span v-if="runArtifactKeyword"
                  >当前过滤条件下暂无可用制品</span
                >
              </div>
            </div>
            <div class="artifact-picker__foot">
              <span>共 {{ runArtifactTotal }} 个可用制品</span>
              <span v-if="runForm.artifactId" class="artifact-picker__picked">
                已选：{{ selectedRunArtifactVersion }}
              </span>
            </div>
          </div>
        </el-form-item>
      </el-form>
      <div
        v-if="activeStage == 'dev' ? runForm.pipelineId : currentPipelineId"
        class="run-param"
      >
        <div class="run-param__head">
          <span class="run-param__title">节点参数预检</span>
          <el-tag v-if="runParamCheckLoading" size="mini" type="info"
            >检查中</el-tag
          >
          <el-tag
            v-else-if="runParamMissing.length"
            size="mini"
            type="danger"
            >缺少 {{ runParamMissing.length }} 项必填</el-tag
          >
          <el-tag
            v-else-if="runParamNodes.length"
            size="mini"
            type="success"
            >必填参数已齐备</el-tag
          >
          <div class="spacer"></div>
          <el-button
            v-if="runParamNodes.length && !runParamCheckLoading"
            type="text"
            size="mini"
            @click="runParamExpanded = !runParamExpanded"
            >{{ runParamExpanded ? '收起参数配置' : '查看 / 修改节点参数' }}</el-button
          >
        </div>
        <el-alert
          v-if="runParamMissing.length"
          class="run-param__alert"
          type="warning"
          :closable="false"
          show-icon
          :title="`有 ${runParamMissing.length} 处必填参数未配置，请补齐后再运行`"
          :description="runParamMissingText"
        ></el-alert>
        <node-param-panel
          v-if="runParamExpanded"
          :nodes="runParamNodes"
          :stage="activeStage"
          editable-at="all"
          :service-id="serviceId"
          @inputs-change="onRunNodeInputsChange"
          @assertions-change="onRunNodeAssertionsChange"
        />
      </div>
      <el-alert
        v-if="isProdStage"
        :type="runAlertType"
        :closable="false"
        show-icon
        :title="runAlertTitle"
        description="请再次核对所选制品版本与目标环境，确认无误后再执行"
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
          :disabled="runSubmitDisabled"
          @click="submitRun"
          >{{ runSubmitText }}</el-button
        >
      </span>
    </el-dialog>

    <!-- 创建 / 编辑变更 -->
    <el-dialog
      :title="changeDialogTitle"
      :visible.sync="changeVisible"
      width="640px"
      custom-class="change-dialog"
      :close-on-click-modal="false"
      @close="resetChange"
    >
      <template slot="title">
        <div class="change-title">
          <span class="change-title__icon">
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <line x1="6" y1="3" x2="6" y2="15"></line>
              <circle cx="18" cy="6" r="3"></circle>
              <circle cx="6" cy="18" r="3"></circle>
              <path d="M18 9a9 9 0 0 1-9 9"></path>
            </svg>
          </span>
          <div class="change-title__text">
            <div class="change-title__main">{{ changeDialogTitle }}</div>
            <div class="change-title__sub">
              {{
                isEditChange
                  ? '修改变更信息、分支与关联对象'
                  : `为 ${currentServiceName} 创建代码变更并关联需求、缺陷或工作项`
              }}
            </div>
          </div>
        </div>
      </template>

      <el-form
        ref="changeForm"
        :model="changeForm"
        :rules="changeRules"
        label-position="top"
        size="small"
        class="change-form"
        @submit.native.prevent
      >
        <el-form-item label="变更名称" prop="changeName">
          <el-input
            v-model="changeForm.changeName"
            maxlength="100"
            placeholder="请输入变更名称，如：订单超时问题修复"
            autocomplete="off"
          ></el-input>
        </el-form-item>
        <el-form-item label="详细说明">
          <el-input
            type="textarea"
            v-model="changeForm.changeDesc"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="补充变更背景、影响范围等（选填）"
          ></el-input>
        </el-form-item>

        <el-form-item label="分支来源">
          <div class="branch-source">
            <label
              class="branch-source__card"
              :class="{ 'is-active': changeMode === 'custom' }"
            >
              <input
                type="radio"
                class="branch-source__radio"
                v-model="changeMode"
                value="custom"
                @change="onChangeModeChange('custom')"
              />
              <span class="branch-source__dot"></span>
              <span class="branch-source__body">
                <span class="branch-source__name">使用自定义分支</span>
                <span class="branch-source__desc"
                  >输入分支名或选择远程分支，不存在时自动创建</span
                >
              </span>
            </label>
            <label
              class="branch-source__card"
              :class="{ 'is-active': changeMode === 'prefix' }"
            >
              <input
                type="radio"
                class="branch-source__radio"
                v-model="changeMode"
                value="prefix"
                @change="onChangeModeChange('prefix')"
              />
              <span class="branch-source__dot"></span>
              <span class="branch-source__body">
                <span class="branch-source__name">固定前缀 + 自定义</span>
                <span class="branch-source__desc"
                  >以 {{ branchPrefix }} 开头，后缀自定义并自动建分支</span
                >
              </span>
            </label>
          </div>
        </el-form-item>

        <el-form-item label="分支" prop="changeBranch">
          <template v-if="changeMode === 'custom'">
            <el-autocomplete
              v-model="changeForm.changeBranch"
              class="custom-branch-input"
              popper-class="branch-suggest-popper"
              :fetch-suggestions="queryBranchSuggestions"
              :trigger-on-focus="true"
              :select-when-unmatched="true"
              :debounce="0"
              clearable
              placeholder="输入分支名，或从远程分支中选择"
              style="width: 100%"
              @input="onCustomBranchInput"
              @select="onBranchChange"
              @blur="onCustomBranchBlur"
              @clear="onCustomBranchClear"
            >
              <template slot-scope="{ item }">
                <div class="branch-suggest" :class="{ 'is-create': item.create }">
                  <i
                    class="branch-suggest__icon"
                    :class="item.create ? 'el-icon-plus' : 'el-icon-share'"
                  ></i>
                  <span class="branch-suggest__name">{{ item.value }}</span>
                  <span class="branch-suggest__tag">{{
                    item.create ? '自动创建' : '远程分支'
                  }}</span>
                </div>
              </template>
            </el-autocomplete>
            <div class="branch-preview">
              <span class="branch-preview__label">实际分支名</span>
              <span
                class="branch-preview__value"
                :class="{ 'is-empty': !changeForm.changeBranch }"
                >{{ changeForm.changeBranch || '输入或选择远程分支' }}</span
              >
              <el-tag
                v-if="changeForm.changeBranch"
                size="mini"
                :type="branchExists ? 'info' : 'success'"
                >{{
                  branchExists ? '远程分支已存在，将复用' : '远程分支不存在，保存后自动创建'
                }}</el-tag
              >
            </div>
          </template>
          <div v-else class="branch-prefix">
            <el-input
              v-model="branchSuffix"
              placeholder="输入分支后缀"
              autocomplete="off"
              @input="onBranchSuffixInput"
              @blur="onBranchSuffixBlur"
            >
              <template slot="prepend">{{ branchPrefix }}</template>
            </el-input>
            <div class="branch-preview">
              <span class="branch-preview__label">实际分支名</span>
              <span
                class="branch-preview__value"
                :class="{ 'is-empty': !changeForm.changeBranch }"
                >{{ changeForm.changeBranch || branchPrefix + '…' }}</span
              >
              <el-tag
                v-if="changeForm.changeBranch"
                size="mini"
                :type="branchExists ? 'info' : 'success'"
                >{{ branchExists ? '已存在，将复用' : '保存后自动创建' }}</el-tag
              >
            </div>
          </div>
          <div class="field-hint">
            <template v-if="changeMode === 'prefix'">
              固定前缀 {{ branchPrefix }} 不可修改；分支已存在时直接复用，不存在时自动创建
            </template>
            <template v-else>
              可手动输入分支名，也可从下拉列表选择远程分支；远程分支不存在时保存后自动创建
            </template>
          </div>
        </el-form-item>

        <el-form-item label="关联对象">
          <el-popover
            v-model="relationPickerVisible"
            trigger="click"
            placement="bottom-start"
            popper-class="relation-picker-popper"
            :width="relationPopoverWidth"
            :visible-arrow="false"
            @show="onRelationPickerShow"
            @hide="onRelationPickerHide"
          >
            <div class="relation-picker-panel">
              <div class="relation-picker__search">
                <el-input
                  ref="relationSearch"
                  v-model="relationKeyword"
                  size="small"
                  prefix-icon="el-icon-search"
                  :placeholder="'搜索' + searchRelationTypeMeta.label + '名称'"
                  @input="onRelationKeywordInput"
                  @keydown.native="onRelationSearchKeydown"
                ></el-input>
              </div>
              <div class="relation-picker__tabs">
                <button
                  v-for="tab in relationTabs"
                  :key="tab.value"
                  type="button"
                  class="relation-picker__tab"
                  :class="{ 'is-active': searchRelationType === tab.value }"
                  @click="onRelationTabClick(tab.value)"
                >
                  <i :class="tab.icon"></i>{{ tab.label }}
                </button>
              </div>
              <div ref="relationList" class="relation-picker__list">
                <div v-if="relationLoading" class="relation-picker__state">
                  <i class="el-icon-loading"></i>
                  <span>搜索中…</span>
                </div>
                <template v-else-if="relationOptions.length">
                  <button
                    v-for="(item, index) in relationOptions"
                    :key="item.type + '-' + item.relationId"
                    type="button"
                    class="relation-picker__item"
                    :class="{
                      'is-highlighted': relationHighlight === index,
                      'is-selected': isRelationSelected(item),
                    }"
                    @mouseenter="relationHighlight = index"
                    @click="onRelationPick(item)"
                  >
                    <span
                      class="relation-picker__item-icon"
                      :class="'is-' + item.typeKey"
                    >
                      <i :class="item.icon"></i>
                    </span>
                    <span class="relation-picker__item-name"
                      >{{ item.value }}</span
                    >
                    <span class="relation-picker__item-id"
                      >#{{ item.relationId }}</span
                    >
                    <i
                      v-if="isRelationSelected(item)"
                      class="el-icon-check relation-picker__item-check"
                    ></i>
                  </button>
                </template>
                <div v-else class="relation-picker__state">
                  <i class="el-icon-search"></i>
                  <span
                    >{{ relationKeyword ? '未找到匹配的' : '暂无可关联的'
                    }}{{ searchRelationTypeMeta.label }}</span
                  >
                </div>
              </div>
            </div>
            <div
              slot="reference"
              ref="relationTrigger"
              class="relation-picker__trigger"
              :class="{
                'is-open': relationPickerVisible,
                'is-picked': hasRelation,
              }"
            >
              <template v-if="hasRelation">
                <span
                  class="relation-picker__type"
                  :class="'is-' + relationTypeMeta.key"
                >
                  <i :class="relationTypeMeta.icon"></i>
                </span>
                <span class="relation-picker__name">{{ relationName }}</span>
                <span class="relation-picker__id"
                  >#{{ changeForm.relationId }}</span
                >
                <i
                  class="el-icon-close relation-picker__clear"
                  title="清除关联"
                  @click.stop="onRelationClear"
                ></i>
              </template>
              <template v-else>
                <i class="el-icon-search relation-picker__prefix"></i>
                <span class="relation-picker__place"
                  >搜索并选择需求 / 缺陷 / 工作项</span
                >
              </template>
              <i class="el-icon-arrow-down relation-picker__caret"></i>
            </div>
          </el-popover>
        </el-form-item>
      </el-form>
      <template slot="footer">
        <div class="change-footer">
          <span class="change-footer__tip">
            <i class="el-icon-info"></i>
            远程分支不存在时将自动创建
          </span>
          <el-button size="small" @click="changeVisible = false"
            >取消</el-button
          >
          <el-button
            type="primary"
            size="small"
            :loading="changeSaving"
            @click="submitChange"
            >{{ isEditChange ? '保存修改' : '创建变更' }}</el-button
          >
        </div>
      </template>
    </el-dialog>

    <!-- 预发 / 生产 / PR发布：从平台阶段模版初始化本服务专属流水线 -->
    <template-picker
      :visible.sync="templatePickerVisible"
      :service-id="serviceId"
      :service-name="currentServiceName"
      :stage="pickerStage"
      :title="pickerTitle"
      @created="onPipelineInitialized"
    />

    <!-- PR 发布流水线编排（节点增删改查与参数绑定） -->
    <pipeline-flow-editor
      :visible.sync="pipelineEditorVisible"
      :service-id="serviceId"
      :pipeline-id="pipelineEditorId"
      @saved="refreshAll"
    />

    <!-- 变更记录：承接原「变更列表」菜单的查看 / 编辑 / 删除能力 -->
    <change-drawer
      ref="changeDrawer"
      :visible.sync="changeDrawerVisible"
      :service-id="serviceId"
      :service-name="currentServiceName"
      @create="openChange"
      @edit="openChangeEdit"
      @changed="loadBranches"
    />

    <!-- 部署记录：预发 / 生产阶段历史部署与重新部署 / 回滚入口 -->
    <deployment-history-drawer
      ref="deploymentDrawer"
      :visible.sync="deploymentHistoryVisible"
      :service-id="serviceId"
      :service-name="currentServiceName"
      :stage="activeStage"
      :pipeline-id="currentPipelineId"
      :current-deployment="currentDeployment"
      :can-execute="canExecutePipeline"
      @refresh="onDeploymentActionTriggered"
      @changed="loadDeployments"
      @open-history="openHistoryFromDeployment"
    />
  </div>
</template>
<script>
import serviceApi from '../../http/Service'
import executionApi from '../../http/PipelineExecution'
import pipelineApi from '../../http/Pipeline'
import actionApi from '../../http/PipelineAction'
import changeApi from '../../http/CodeChange'
import DemandApi from '../../http/DemandApi'
import BugApi from '../../http/BugApi'
import WorkTask from '../../http/WorkTask'
import StageFlow from './comp/stage-flow.vue'
import TemplatePicker from './comp/template-picker.vue'
import PipelineFlowEditor from './comp/pipeline-flow-editor.vue'
import NodeParamPanel from './comp/node-param-panel.vue'
import ChangeDrawer from './comp/change-drawer.vue'
import DeploymentHistoryDrawer from './comp/deployment-history-drawer.vue'
import PrPanel from './comp/pr-panel.vue'
import artifactApi from '../../http/PipelineArtifact'
import {
  artifactTypeLabel as getArtifactTypeLabel,
  shortDigest,
} from '../../lib/artifact'
import { missingFields } from '../../lib/pipeline-schema'
import {
  loadPipelineDetailNodes,
  savePipelineNodeBindings,
} from '../../lib/pipeline-nodes'

const STATUS_TEXT = {
  1: '成功',
  2: '失败',
  3: '超时',
  4: '运行中',
  6: '已取消',
}

const NODE_STATUS_TEXT = {
  1: '成功',
  2: '失败',
  3: '不稳定',
  4: '运行中',
  5: '不稳定',
  6: '已停止',
}

// 抽屉详情独立轮询间隔：抽屉打开且仍处于运行中时定时刷新节点状态
const DETAIL_POLL_INTERVAL = 3000

// 执行详情抽屉宽度：支持拖动左边缘调节，宽度持久化到 localStorage
const DETAIL_WIDTH_STORAGE_KEY = 'wd-pipeline-detail-width'
const DETAIL_WIDTH_DEFAULT = 900
const DETAIL_WIDTH_MIN = 480

function clampDetailWidth(width) {
  const viewportMax = Math.max(
    DETAIL_WIDTH_MIN,
    typeof window !== 'undefined' ? window.innerWidth : DETAIL_WIDTH_DEFAULT
  )
  const numeric = Number(width)
  const safeWidth = Number.isFinite(numeric) ? numeric : DETAIL_WIDTH_DEFAULT
  return Math.min(Math.max(Math.round(safeWidth), DETAIL_WIDTH_MIN), viewportMax)
}

function readDetailWidth() {
  try {
    const saved = window.localStorage.getItem(DETAIL_WIDTH_STORAGE_KEY)
    if (saved) {
      const parsed = Number(saved)
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed
      }
    }
  } catch (e) {
    // localStorage 不可用时使用默认宽度
  }
  return DETAIL_WIDTH_DEFAULT
}

// 固定前缀模式的分支前缀：前端负责拼接，后端按 branchType=default 自动建分支
const BRANCH_PREFIX = 'develop_'

// 关联对象类型：value 与后端 relationType 一致，nameKey / idKey 对应各列表接口字段
const RELATION_TYPES = [
  {
    value: 1,
    label: '需求',
    key: 'demand',
    icon: 'el-icon-document',
    nameKey: 'demandName',
    idKey: 'demandId',
  },
  {
    value: 2,
    label: '缺陷',
    key: 'bug',
    icon: 'el-icon-warning-outline',
    nameKey: 'bugName',
    idKey: 'bugId',
  },
  {
    value: 3,
    label: '工作项',
    key: 'task',
    icon: 'el-icon-s-order',
    nameKey: 'taskName',
    idKey: 'taskId',
  },
]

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
    owner: '服务自主维护',
    desc: '上线前验证，每个服务独立维护一条预发流水线，可增删改查节点，流水线不可删除',
    icon: 'el-icon-s-claim',
    color: 'var(--wd-stage-staging)',
    soft: 'var(--wd-stage-staging-soft)',
    glow: 'var(--wd-stage-staging-glow)',
    tagType: 'warning',
  },
  prod: {
    env: '生产环境',
    level: '高危',
    owner: '服务自主维护',
    desc: '线上发布，每个服务独立维护一条生产流水线，可增删改查节点，流水线不可删除，执行会直接影响真实用户',
    icon: 'el-icon-warning-outline',
    color: 'var(--wd-stage-prod)',
    soft: 'var(--wd-stage-prod-soft)',
    glow: 'var(--wd-stage-prod-glow)',
    tagType: 'danger',
  },
}

// PR发布阶段：开发环境内的第二个子阶段，固定一条 PR 发布流水线，品牌色用紫色区分
const PR_PHASE_META = {
  env: 'PR发布阶段',
  level: '开发环境',
  owner: 'Git PR 自动合并',
  desc: '每个服务固定一条 PR 发布流水线：创建 PR 后自动触发，PR 审核状态与 Git 平台 CR 同步，CR 未达标时等待，达标后自动合并 PR',
  icon: 'el-icon-s-promotion',
  color: 'var(--wd-purple)',
  soft: 'var(--wd-purple-soft)',
  glow: 'rgba(167, 139, 250, 0.28)',
  tagType: 'primary',
}

export default {
  name: 'PipelineWorkbench',
  components: {
    StageFlow,
    TemplatePicker,
    PipelineFlowEditor,
    NodeParamPanel,
    ChangeDrawer,
    DeploymentHistoryDrawer,
    PrPanel,
  },
  data() {
    return {
      services: [],
      serviceId: '',
      // 开发环境内部子阶段：self 研发自测阶段 / pr PR发布阶段
      devPhase: 'self',
      pipelines: [],
      filter: { branch: '', status: '', artifactVersion: '' },
      statusOptions: [
        { value: 1, label: '成功' },
        { value: 2, label: '失败' },
        { value: 3, label: '超时' },
        { value: 4, label: '运行中' },
        { value: 6, label: '已取消' },
      ],
      historyList: [],
      cancelingId: '',
      retryingId: '',
      historyTotal: 0,
      currentPage: 1,
      pageSize: 10,
      historyLoading: false,
      historySeq: 0,
      // 当前阶段已部署的制品（来自部署记录），用于阶段横幅展示
      currentDeployment: null,
      deploymentSeq: 0,
      branches: [],
      branchesLoading: false,
      branchSeq: 0,
      runVisible: false,
      running: false,
      runForm: {
        pipelineId: '',
        branch: '',
        paramList: { tagName: '', version: '' },
        artifactId: '',
      },
      // 阶段流水线运行弹窗的可用制品列表（按版本过滤、分页加载）
      runArtifacts: [],
      runArtifactTotal: 0,
      runArtifactPage: 1,
      runArtifactPageSize: 10,
      runArtifactLoading: false,
      runArtifactKeyword: '',
      runArtifactSeq: 0,
      presetArtifactId: '',
      presetConsumed: false,
      runConfirmChecked: false,
      changeVisible: false,
      changeSaving: false,
      changeMode: 'prefix',
      branchSuffix: '',
      changeForm: {},
      relationName: '',
      // 关联对象下拉选择器状态
      relationTabs: RELATION_TYPES,
      relationPickerVisible: false,
      relationPopoverWidth: 592,
      relationKeyword: '',
      relationOptions: [],
      relationLoading: false,
      relationHighlight: -1,
      searchRelationType: 1,
      relationRequestSeq: 0,
      relationSearchTimer: null,
      detailVisible: false,
      detailLoading: false,
      detailFetching: false,
      detailHistory: {},
      detailStages: [],
      detailCurrentStageId: '',
      detailSelectedNodeId: '',
      // 节点 actionId -> executeType 缓存：识别执行明细里的审批节点
      detailActionTypes: {},
      detailActionTypePending: {},
      detailApprovalComment: '',
      detailApprovalSubmitting: '',
      detailNow: 0,
      detailSeq: 0,
      detailPollTimer: null,
      detailWidth: clampDetailWidth(readDetailWidth()),
      detailResizing: false,
      detailResizeStartX: 0,
      detailResizeStartWidth: 0,
      templatePickerVisible: false,
      pipelineEditorVisible: false,
      pipelineEditorId: '',
      changeDrawerVisible: false,
      deploymentHistoryVisible: false,
      // 运行前节点参数预检：当前流水线详情、节点 bindings 与缺失项
      runPipelineDetail: null,
      runParamNodes: [],
      runParamCheckLoading: false,
      runParamDirty: false,
      runParamExpanded: false,
      runParamSeq: 0,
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
    // 开发环境内部再分两个阶段：研发自测阶段（默认）/ PR发布阶段
    isPrPhase() {
      return this.activeStage == 'dev' && this.devPhase == 'pr'
    },
    // 查询执行历史时使用的实际阶段：PR发布阶段固定 stage=pr
    effectiveStage() {
      return this.isPrPhase ? 'pr' : this.activeStage
    },
    // 页面主视觉元信息：PR发布阶段使用紫色主题
    heroMeta() {
      return this.isPrPhase ? PR_PHASE_META : this.activeMeta
    },
    stageBadgeText() {
      if (this.isPrPhase) {
        return '开发环境 · PR发布阶段'
      }
      return this.activeMeta.env
    },
    // 只有生产环境需要保留风险提示与二次确认
    isProdStage() {
      return this.activeStage == 'prod'
    },
    // 制品库与工作台共用 m10005 权限码，具备该权限才允许部署记录内操作
    canExecutePipeline() {
      let list =
        (this.$store && this.$store.state && this.$store.state.rbacList) || []
      return list.indexOf('m10005') > -1
    },
    currentPipelineId() {
      let pipeline = this.currentStagePipeline
      return (pipeline && pipeline.pipelineId) || ''
    },
    currentPipelineName() {
      let pipeline = this.currentStagePipeline
      return (
        (pipeline && (pipeline.pipelineName || pipeline.pipelineId)) || ''
      )
    },
    panelStyle() {
      let meta = this.heroMeta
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
    pickerStage() {
      return this.isPrPhase ? 'pr' : this.activeStage
    },
    pickerTitle() {
      return this.isPrPhase ? '初始化 PR 发布流水线' : '关联流水线模版'
    },
    runDialogWidth() {
      return this.activeStage == 'dev' ? '560px' : '680px'
    },
    runSubmitDisabled() {
      if (this.runParamCheckLoading || this.runParamMissing.length) {
        return true
      }
      if (this.activeStage == 'dev') {
        if (!this.runForm.pipelineId || !this.runForm.branch) {
          return true
        }
      } else if (!this.runForm.artifactId) {
        return true
      }
      return this.isProdStage && !this.runConfirmChecked
    },
    // 运行前必填参数缺失项（按节点自身 bindings + definition 计算）
    runParamMissing() {
      let list = []
      ;(this.runParamNodes || []).forEach((node) => {
        if (!node || !node.definition) {
          return
        }
        list = list.concat(missingFields(node))
      })
      return list
    },
    runParamMissingText() {
      return this.runParamMissing
        .slice(0, 5)
        .map((item) => item.message)
        .join('；')
    },
    runSubmitText() {
      if (this.runParamDirty) {
        return this.isProdStage ? '保存参数并执行' : '保存参数并运行'
      }
      return this.isProdStage ? '确认执行' : '运 行'
    },
    selectedRunArtifactVersion() {
      let selected = this.runArtifacts.find(
        (item) => item && item.artifactId === this.runForm.artifactId
      )
      if (!selected) {
        return this.runForm.artifactId || ''
      }
      return selected.version || selected.artifactId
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
      return this.pipelines.filter((e) => !e.stage || e.stage == 'dev')
    },
    // PR发布阶段：每个服务固定一条 PR 发布流水线（stage=pr）
    prPipelines() {
      return this.pipelines.filter((e) => e && String(e.stage) == 'pr')
    },
    // 研发自测阶段 dev 可多条；PR发布 / 预发 / 生产每阶段仅一条专属流水线
    stagePipelines() {
      if (this.isPrPhase) {
        return this.prPipelines
      }
      if (this.activeStage == 'dev') {
        return this.devPipelines
      }
      return this.pipelines.filter(
        (e) => e && String(e.stage) == this.activeStage
      )
    },
    currentStagePipeline() {
      if (this.activeStage == 'dev' && !this.isPrPhase) {
        return null
      }
      return this.stagePipelines[0] || null
    },
    // 研发自测阶段不设默认流水线，运行弹窗中选择要执行的那一条
    hasPipeline() {
      if (this.isPrPhase) {
        return !!this.currentStagePipeline
      }
      if (this.activeStage == 'dev') {
        return this.devPipelines.length > 0
      }
      return !!this.currentStagePipeline
    },
    currentPipeline() {
      if (this.activeStage == 'dev' && !this.isPrPhase) {
        return this.runSelectedPipeline
      }
      return this.currentStagePipeline
    },
    currentPipelineType() {
      if (!this.currentPipeline) {
        return ''
      }
      if (this.isPrPhase) {
        return 'PR 发布流水线'
      }
      switch (this.currentPipeline.pipelineType) {
        case 1:
          return '发布流水线'
        case 2:
          return '定时流水线'
        case 4:
          return '阶段流水线'
      }
      return '自定义流水线'
    },
    runSelectedPipeline() {
      if (!this.runForm.pipelineId) {
        return null
      }
      return (
        this.devPipelines.find(
          (e) => e.pipelineId == this.runForm.pipelineId
        ) || null
      )
    },
    isPublishPipeline() {
      // 预发 / 生产阶段统一选择制品发布，不再需要运行级发布参数
      if (this.activeStage != 'dev') {
        return false
      }
      // 开发阶段仅发布类型的流水线需要运行级发布参数
      return (
        !!this.runSelectedPipeline && this.runSelectedPipeline.pipelineType == 1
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
    branchPrefix() {
      return BRANCH_PREFIX
    },
    branchExists() {
      let branch = ((this.changeForm && this.changeForm.changeBranch) || '').trim()
      return !!branch && this.branches.indexOf(branch) > -1
    },
    hasRelation() {
      return !!(this.changeForm.relationId && this.relationName)
    },
    relationTypeMeta() {
      return this.relationTypeByValue(this.changeForm.relationType)
    },
    searchRelationTypeMeta() {
      return this.relationTypeByValue(this.searchRelationType)
    },
    changeDialogTitle() {
      return this.isEditChange ? '编辑变更' : '创建变更'
    },
    // 表单带 changeId 即编辑态：复用创建弹窗，提交时沿用同一保存接口
    isEditChange() {
      return !!this.changeForm.changeId
    },
    // 抽屉详情状态是否仍在运行，用于决定是否继续独立轮询
    isDetailRunning() {
      return this.isStatusRunning(
        this.detailHistory && this.detailHistory.pipelineStatus
      )
    },
    detailHasStatus() {
      return (
        !!this.detailHistory &&
        this.detailHistory.pipelineStatus !== undefined &&
        this.detailHistory.pipelineStatus !== null
      )
    },
    // 开发 / 预发阶段支持重试，生产阶段不提供重试；PR 流水线由 PR 创建 / push 触发，不提供手动重试
    canRetryStage() {
      return (
        !this.isPrPhase &&
        (this.activeStage == 'dev' || this.activeStage == 'staging')
      )
    },
    // 开发 / 预发环境的失败流水线记录可在执行详情内重试
    detailCanRetry() {
      return (
        this.canRetryStage &&
        this.detailHasStatus &&
        this.isRetryableStatus(this.detailHistory.pipelineStatus)
      )
    },
    detailPipelineTitle() {
      return (
        (this.detailHistory &&
          (this.detailHistory.pipelineName || this.detailHistory.pipelineId)) ||
        '流水线执行'
      )
    },
    detailStartTimeText() {
      const startTime = this.detailHistory && this.detailHistory.startTime
      if (!startTime) {
        return '-'
      }
      const date = new Date(startTime)
      const pad = (value) => String(value).padStart(2, '0')
      return (
        `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
          date.getDate()
        )} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
          date.getSeconds()
        )}`
      )
    },
    detailDurationText() {
      return this.durationText(this.detailHistory || {}, this.isDetailRunning)
    },
    detailCurrentStageName() {
      if (!this.detailCurrentStageId) {
        return ''
      }
      const stage = this.detailStages.find(
        (item) => item.stageId === this.detailCurrentStageId
      )
      return (stage && stage.stageName) || ''
    },
    detailStageDone() {
      return this.detailStages.filter((item) => item.status === 1).length
    },
    detailNodeTotal() {
      return this.detailStages.reduce(
        (total, item) => total + ((item.nodes && item.nodes.length) || 0),
        0
      )
    },
    detailSelectedEntry() {
      return this.findDetailNode(this.detailSelectedNodeId)
    },
    // 当前选中的审批节点是否处于等待审批状态
    detailApprovalPending() {
      const entry = this.detailSelectedEntry
      if (!entry || !entry.node) {
        return false
      }
      return this.isApprovalNode(entry.node) && entry.node.status === 4
    },
    detailDrawerSize() {
      return `${this.detailWidth}px`
    },
    changeRules() {
      return {
        changeName: [
          { validator: this.validateChangeName, trigger: 'blur' },
        ],
        changeBranch: [
          { validator: this.validateChangeBranch, trigger: 'blur' },
        ],
      }
    },
  },
  watch: {
    // 路由切到另一个阶段页面时，重置筛选与分页并只加载该阶段自己的历史
    activeStage() {
      this.onStageChange()
    },
    // 切换选中节点时清空审批意见输入
    detailSelectedNodeId() {
      this.detailApprovalComment = ''
      this.detailApprovalSubmitting = ''
    },
    '$route.query.artifactId'(value) {
      if (value) {
        this.presetConsumed = false
        this.$nextTick(() => this.openPresetArtifactIfNeeded())
      }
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
      this.deploymentHistoryVisible = false
      this.closeDetail()
      this.refreshAll()
    },
    refreshAll() {
      this.loadBranches()
      this.loadDeployments()
      this.reloadPrPanel()
      // 历史列表按 serviceId + stage 查询，需等当前服务流水线加载完再刷新
      this.loadPipelines().then(() => {
        this.loadHistories()
        this.openPresetArtifactIfNeeded()
      })
    },
    reloadPrPanel() {
      if (this.$refs.prPanel && this.$refs.prPanel.reload) {
        this.$refs.prPanel.reload()
      }
    },
    loadPipelines() {
      if (!this.serviceId) {
        this.pipelines = []
        return Promise.resolve()
      }
      return pipelineApi
        .pipelineList(this.serviceId)
        .then((res) => {
          this.pipelines = res.data || []
        })
        .catch(() => {
          this.pipelines = []
        })
    },
    loadBranches() {
      if (!this.serviceId) {
        this.branchSeq++
        this.branches = []
        this.branchesLoading = false
        return
      }
      let seq = ++this.branchSeq
      this.branchesLoading = true
      serviceApi
        .getServiceBranches(this.serviceId)
        .then((res) => {
          if (seq !== this.branchSeq) {
            return
          }
          this.branches = (res.data || []).filter(Boolean)
          // 运行弹窗已打开且分支尚未选中时，回填第一个分支
          if (
            !this.runForm.branch &&
            this.runVisible &&
            this.activeStage == 'dev' &&
            this.branches.length
          ) {
            this.runForm.branch = this.branches[0]
          }
        })
        .catch(() => {
          if (seq !== this.branchSeq) {
            return
          }
          this.branches = []
        })
        .then(() => {
          if (seq !== this.branchSeq) {
            return
          }
          this.branchesLoading = false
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
      if (this.activeStage != 'dev') {
        this.devPhase = 'self'
      }
      this.closeDetail()
      this.deploymentHistoryVisible = false
      this.currentPage = 1
      this.filter = { branch: '', status: '', artifactVersion: '' }
      this.currentDeployment = null
      this.loadHistories()
      this.loadDeployments()
    },
    // 开发环境内切换 研发自测阶段 / PR发布阶段
    onDevPhaseChange() {
      this.closeDetail()
      this.currentPage = 1
      this.filter = { branch: '', status: '', artifactVersion: '' }
      this.loadHistories()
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
      if (!this.serviceId || !this.hasPipeline) {
        this.historyList = []
        this.historyTotal = 0
        this.historyLoading = false
        return
      }
      this.historyLoading = true
      executionApi
        .getServiceHistories({
          serviceId: this.serviceId,
          stage: this.effectiveStage,
          page: this.currentPage,
          size: this.pageSize,
          branch: this.filter.branch,
          status: this.filter.status,
          artifactVersion: this.filter.artifactVersion,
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
    executorText(row) {
      if (!row) {
        return '-'
      }
      return row.executorName || row.executor || '-'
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
        case 4:
          return '重跑'
        case 5:
          return '回滚'
        case 6:
          return 'PR 触发'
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
    isStatusRunning(status) {
      return status === 4 || status === '4'
    },
    statusIcon(status) {
      switch (status) {
        case 1:
          return 'el-icon-circle-check'
        case 2:
          return 'el-icon-circle-close'
        case 3:
        case 5:
          return 'el-icon-warning-outline'
        case 4:
          return 'el-icon-loading'
        case 6:
          return 'el-icon-remove-outline'
      }
      return 'el-icon-time'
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
    findDetailNode(nodeId) {
      if (!nodeId) {
        return null
      }
      let matched = null
      this.detailStages.forEach((stage) => {
        if (matched) {
          return
        }
        const node = (stage.nodes || []).find(
          (item) => item.nodeId === nodeId
        )
        if (node) {
          matched = { stage, node }
        }
      })
      return matched
    },
    // 默认选中第一个运行中的节点，没有运行中节点时选中第一个节点
    pickDefaultDetailNode() {
      let firstNodeId = ''
      let runningNodeId = ''
      this.detailStages.forEach((stage) => {
        const nodes = stage.nodes || []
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
    approvalOutcomeLabel(status) {
      switch (status) {
        case 1:
          return '审批通过'
        case 2:
          return '审批驳回'
        case 3:
          return '审批超时'
        case 5:
          return '审批忽略失败'
        case 6:
          return '审批已停止'
      }
      return ''
    },
    approvalOutcomeTone(status) {
      switch (status) {
        case 1:
          return 'success'
        case 2:
          return 'danger'
        case 3:
        case 5:
          return 'warning'
      }
      return 'info'
    },
    approvalOutcomeIcon(status) {
      switch (status) {
        case 1:
          return 'el-icon-circle-check'
        case 2:
          return 'el-icon-circle-close'
        case 3:
        case 5:
          return 'el-icon-warning-outline'
      }
      return 'el-icon-remove-outline'
    },
    // 审批意见沿用节点 message 的格式化逻辑
    approvalCommentText(node) {
      return this.nodeLogText(node)
    },
    // 拉取节点 action 定义中的 executeType，识别执行明细里的审批节点
    resolveDetailNodeTypes() {
      const stages = this.detailStages || []
      const missing = {}
      stages.forEach((stage) => {
        const nodes = (stage && stage.nodes) || []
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
            const action = (res && res.data) || {}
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
      const type = this.detailActionTypes[actionId] || ''
      if (!type) {
        return
      }
      const stages = this.detailStages || []
      stages.forEach((stage) => {
        const nodes = (stage && stage.nodes) || []
        nodes.forEach((node) => {
          if (node && !node.executeType && node.actionId === actionId) {
            this.$set(node, 'executeType', type)
          }
        })
      })
    },
    // 提交审批结论：status 1 通过 / 2 驳回
    submitApproval(status) {
      const entry = this.detailSelectedEntry
      const historyId = this.detailHistory && this.detailHistory.historyId
      if (!entry || !entry.node || !historyId || !this.detailApprovalPending) {
        return
      }
      const pass = status === 1
      const comment = (this.detailApprovalComment || '').trim()
      if (!pass && !comment) {
        this.$message.warning('驳回时请填写审批意见')
        return
      }
      const nodeName = entry.node.nodeName || '审批节点'
      const actionText = pass ? '通过' : '驳回'
      this.$confirm(`确认${actionText}节点【${nodeName}】的审批？`, '审批确认', {
        type: 'warning',
        confirmButtonText: `确认${actionText}`,
        cancelButtonText: '取消',
      })
        .then(() => {
          this.detailApprovalSubmitting = pass ? 'pass' : 'reject'
          return executionApi
            .approveNode({
              historyId: historyId,
              nodeId: entry.node.nodeId,
              type: status,
              message: comment,
            })
            .then((res) => {
              if (res && res.data === false) {
                this.$message.warning('审批未生效，节点可能已不在待审批状态')
                return
              }
              this.$message.success(`已${actionText}审批`)
              this.detailApprovalComment = ''
              // 立即刷新节点状态；若流水线仍在运行则继续轮询
              this.detailFetching = false
              return this.fetchDetailStatus(false).then((running) => {
                if (running && this.detailVisible) {
                  this.startDetailPoll()
                }
              })
            })
        })
        .catch((e) => {
          if (e === 'cancel' || e === 'close') {
            return
          }
        })
        .finally(() => {
          this.detailApprovalSubmitting = ''
        })
    },
    nodeHintText(node) {
      const status = node && node.status
      if (status === undefined || status === null) {
        return '节点尚未执行，等待上游阶段完成'
      }
      if (status === 4) {
        if (this.isApprovalNode(node)) {
          return '审批节点等待审批操作'
        }
        if (this.isPrReviewNode(node)) {
          return 'PR 审核状态与 Git 平台 CR 同步中：可点击 PR 列表的「同步状态」主动刷新，CR 达标后节点自动通过'
        }
        if (this.isPrMergeNode(node)) {
          return '等待 CR 通过且前序节点完成后自动合并 PR；可点击 PR 列表的「同步状态」刷新 CR 状态'
        }
        return '节点执行中，等待日志输出'
      }
      return '暂无执行日志'
    },
    nodeLogText(node) {
      const message = node && node.message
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
      const text = message.trim()
      if (!text) {
        return ''
      }
      if (text.startsWith('[')) {
        try {
          const parsed = JSON.parse(text)
          if (Array.isArray(parsed)) {
            return formatLines(parsed)
          }
        } catch (e) {
          // 非 JSON 文本按原文展示
        }
      }
      return text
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
    durationText(row, running) {
      if (!row || !row.startTime) {
        return '-'
      }
      let endTime = row.endTime
      if (!endTime && running) {
        endTime = this.detailNow || Date.now()
      }
      if (!endTime) {
        return '-'
      }
      let seconds = Math.max(0, Math.round((endTime - row.startTime) / 1000))
      if (seconds < 60) {
        return `${seconds}s`
      }
      if (seconds < 3600) {
        return `${Math.floor(seconds / 60)}m${seconds % 60}s`
      }
      return `${Math.floor(seconds / 3600)}h${Math.floor(
        (seconds % 3600) / 60
      )}m`
    },
    openDeploymentHistory() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.deploymentHistoryVisible = true
    },
    // 部署记录抽屉触发重新部署 / 回滚后：刷新当前部署横幅、历史列表并短轮询
    onDeploymentActionTriggered() {
      this.loadDeployments()
      this.currentPage = 1
      this.loadHistories()
      this.startPoll()
    },
    openHistoryFromDeployment(row) {
      if (!row || !row.historyId) {
        return
      }
      this.deploymentHistoryVisible = false
      let matched = this.historyList.find(
        (item) => item && item.historyId === row.historyId
      )
      if (matched) {
        this.showDetail(matched)
        return
      }
      this.showDetail({
        historyId: row.historyId,
        pipelineName: this.currentPipelineName || '部署流水线',
        pipelineStatus: null,
        branch: '',
        artifactId: row.artifactId || '',
        artifactVersion: row.artifactVersion || '',
        artifactDigest: row.artifactDigest || '',
      })
    },
    openEmptyAction() {
      if (this.isPrPhase) {
        this.openPrTemplatePicker()
        return
      }
      // 预发 / 生产：首次从平台阶段模版初始化本服务专属流水线
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.templatePickerVisible = true
    },
    // PR发布阶段：从 PR 发布模版初始化服务专属 PR 流水线
    openPrTemplatePicker() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.templatePickerVisible = true
    },
    // PR发布阶段：打开创建 PR 弹窗（PR 创建后自动触发当前服务的 PR 发布流水线）
    openPrCreate() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      if (!this.currentStagePipeline) {
        this.$message.warning('请先初始化 PR 发布流水线')
        return
      }
      if (this.$refs.prPanel && this.$refs.prPanel.openCreate) {
        this.$refs.prPanel.openCreate()
      }
    },
    // PR 创建成功：自动触发 PR 流水线，刷新执行历史并短轮询运行状态
    onPrCreated() {
      this.currentPage = 1
      this.loadHistories()
      this.startPoll()
    },
    // 同步 / 驳回 PR 后刷新 PR 流水线执行历史（可能伴随 PR 节点推进或流水线终止）
    onPrChanged() {
      this.loadHistories()
    },
    // 查看 PR 关联的 PR 流水线执行详情
    onPrOpenHistory(pr) {
      if (!pr || !pr.pipelineHistoryId) {
        return
      }
      let matched = this.historyList.find(
        (item) => item && item.historyId === pr.pipelineHistoryId
      )
      if (matched) {
        this.showDetail(matched)
        return
      }
      this.showDetail({
        historyId: pr.pipelineHistoryId,
        pipelineName: this.currentPipelineName || 'PR 发布流水线',
        pipelineStatus: null,
        branch: pr.sourceBranch || '',
        artifactVersion: '',
      })
    },
    // 预发 / 生产：从平台模版初始化流水线后刷新当前阶段数据
    onPipelineInitialized() {
      this.refreshAll()
    },
    // PR 发布：打开编排抽屉增删改查节点（PR 流水线必须同时包含 PR审核与合并PR 节点）
    openPipelineEditor() {
      let pipeline = this.currentStagePipeline
      if (!pipeline || !pipeline.pipelineId) {
        this.$message.warning('当前阶段还没有流水线')
        return
      }
      this.pipelineEditorId = String(pipeline.pipelineId)
      this.pipelineEditorVisible = true
    },
    openRun() {
      this.resetRun()
      if (this.activeStage == 'dev') {
        this.runForm.branch = this.branches.length ? this.branches[0] : ''
        // 分支数据尚未返回或为空时重新拉取，下拉中展示加载中
        if (!this.branches.length && !this.branchesLoading) {
          this.loadBranches()
        }
      } else {
        let queryArtifactId =
          this.$route && this.$route.query ? this.$route.query.artifactId : ''
        this.presetArtifactId = queryArtifactId ? String(queryArtifactId) : ''
        this.loadRunArtifacts(false)
      }
      this.runVisible = true
      if (this.currentPipelineId) {
        this.loadRunParams(this.currentPipelineId)
      }
    },
    // 开发阶段运行弹窗切换流水线后重新做节点参数预检
    onRunPipelineChange() {
      this.loadRunParams(this.runForm.pipelineId)
    },
    // 读取流水线节点参数做运行前预检；缺失必填项时自动展开参数面板
    loadRunParams(pipelineId) {
      this.runPipelineDetail = null
      this.runParamNodes = []
      this.runParamDirty = false
      this.runParamExpanded = false
      this.runParamCheckLoading = false
      let seq = ++this.runParamSeq
      if (!pipelineId) {
        return
      }
      this.runParamCheckLoading = true
      loadPipelineDetailNodes(pipelineId)
        .then((res) => {
          if (seq !== this.runParamSeq) {
            return
          }
          this.runPipelineDetail = res.detail
          this.runParamNodes = res.nodes
          if (this.runParamMissing.length) {
            this.runParamExpanded = true
          }
        })
        .catch(() => {
          if (seq !== this.runParamSeq) {
            return
          }
          this.runPipelineDetail = null
          this.runParamNodes = []
        })
        .finally(() => {
          if (seq === this.runParamSeq) {
            this.runParamCheckLoading = false
          }
        })
    },
    onRunNodeInputsChange(node, value) {
      if (!node) {
        return
      }
      let bindings = node.bindings || {}
      this.$set(node, 'bindings', {
        inputs: Object.assign({}, value),
        assertions: Object.assign({}, bindings.assertions || {}),
      })
      this.runParamDirty = true
    },
    onRunNodeAssertionsChange(node, value) {
      if (!node) {
        return
      }
      let bindings = node.bindings || {}
      this.$set(node, 'bindings', {
        inputs: Object.assign({}, bindings.inputs || {}),
        assertions: Object.assign({}, value),
      })
      this.runParamDirty = true
    },
    // 从制品库「用于发布」跳转时自动打开运行弹窗并预选制品
    openPresetArtifactIfNeeded() {
      if (this.presetConsumed || this.activeStage == 'dev') {
        return
      }
      let query = (this.$route && this.$route.query) || {}
      if (!query.artifactId) {
        return
      }
      this.presetConsumed = true
      if (!this.hasPipeline) {
        return
      }
      this.openRun()
      let nextQuery = Object.assign({}, query)
      delete nextQuery.artifactId
      if (this.$router && this.$router.replace) {
        this.$router
          .replace({ path: this.$route.path, query: nextQuery })
          .catch(() => {})
      }
    },
    loadRunArtifacts(append) {
      if (!this.serviceId) {
        return
      }
      if (append && this.runArtifacts.length >= this.runArtifactTotal) {
        return
      }
      let page = append ? this.runArtifactPage + 1 : 1
      let seq = ++this.runArtifactSeq
      this.runArtifactLoading = true
      artifactApi
        .getArtifacts(this.serviceId, {
          page: page,
          size: this.runArtifactPageSize,
          status: 1,
          version: (this.runArtifactKeyword || '').trim(),
        })
        .then((res) => {
          if (seq !== this.runArtifactSeq) {
            return
          }
          let data = res.data || {}
          let list = Array.isArray(data) ? data : data.data || []
          let total = Array.isArray(data) ? data.length : data.total || 0
          this.runArtifactPage = page
          this.runArtifactTotal = total
          let merged = append ? this.runArtifacts.concat(list) : list
          let preset = !append ? this.presetArtifactId : ''
          let hasPreset =
            !preset ||
            merged.some((item) => item && item.artifactId === preset)
          if (hasPreset) {
            this.runArtifacts = this.sortRunArtifacts(merged)
            if (!append) {
              this.applyDefaultRunArtifact()
              this.presetArtifactId = ''
            }
            return
          }
          // 「用于发布」预选的制品可能不在第一页，单独拉取详情后置顶
          return artifactApi
            .getArtifactDetail(preset)
            .then((detailRes) => {
              if (seq !== this.runArtifactSeq) {
                return
              }
              let item = detailRes && detailRes.data
              if (
                item &&
                item.artifactId &&
                item.status == 1 &&
                (!item.serviceId || item.serviceId == this.serviceId)
              ) {
                merged = [item].concat(
                  merged.filter((e) => e && e.artifactId !== item.artifactId)
                )
              }
              this.runArtifacts = this.sortRunArtifacts(merged)
              this.applyDefaultRunArtifact()
              this.presetArtifactId = ''
            })
            .catch(() => {
              if (seq !== this.runArtifactSeq) {
                return
              }
              this.runArtifacts = this.sortRunArtifacts(merged)
              this.applyDefaultRunArtifact()
              this.presetArtifactId = ''
            })
        })
        .catch(() => {
          if (seq !== this.runArtifactSeq) {
            return
          }
          if (!append) {
            this.runArtifacts = []
            this.runArtifactTotal = 0
          }
        })
        .finally(() => {
          if (seq === this.runArtifactSeq) {
            this.runArtifactLoading = false
          }
        })
    },
    loadMoreRunArtifacts() {
      this.loadRunArtifacts(true)
    },
    startRunArtifactQuery() {
      this.runArtifactPage = 1
      this.loadRunArtifacts(false)
    },
    selectRunArtifact(item) {
      if (item && item.artifactId) {
        this.runForm.artifactId = item.artifactId
      }
    },
    sortRunArtifacts(list) {
      let currentId = this.currentDeployment && this.currentDeployment.artifactId
      if (!currentId || !Array.isArray(list)) {
        return list || []
      }
      let index = list.findIndex((item) => item && item.artifactId === currentId)
      if (index <= 0) {
        return list
      }
      let next = list.slice()
      let current = next.splice(index, 1)[0]
      next.unshift(current)
      return next
    },
    applyDefaultRunArtifact() {
      let exists = (id) =>
        !!id && this.runArtifacts.some((item) => item && item.artifactId === id)
      if (exists(this.runForm.artifactId)) {
        return
      }
      if (exists(this.presetArtifactId)) {
        this.runForm.artifactId = this.presetArtifactId
        return
      }
      let currentId = this.currentDeployment && this.currentDeployment.artifactId
      if (exists(currentId)) {
        this.runForm.artifactId = currentId
        return
      }
      this.runForm.artifactId = ''
    },
    isCurrentRunArtifact(item) {
      return (
        !!item &&
        !!this.currentDeployment &&
        this.currentDeployment.artifactId === item.artifactId
      )
    },
    submitRun() {
      let pipelineId =
        this.activeStage == 'dev'
          ? this.runForm.pipelineId
          : this.currentPipelineId
      if (!pipelineId) {
        this.$message.warning(
          this.activeStage == 'dev'
            ? '请选择要执行的开发流水线'
            : '当前阶段还没有流水线'
        )
        return
      }
      if (this.runParamCheckLoading) {
        this.$message.warning('节点参数预检中，请稍候')
        return
      }
      if (this.runParamMissing.length) {
        this.runParamExpanded = true
        this.$message.warning(
          `有 ${this.runParamMissing.length} 处必填参数未配置，请补齐后再运行`
        )
        return
      }
      let payload
      if (this.activeStage == 'dev') {
        payload = {
          serviceId: this.serviceId,
          branch: this.runForm.branch,
        }
        if (this.isPublishPipeline) {
          payload.paramList = this.runForm.paramList
        }
      } else {
        if (!this.runForm.artifactId) {
          this.$message.warning('请选择要发布的制品')
          return
        }
        payload = {
          serviceId: this.serviceId,
          artifactId: this.runForm.artifactId,
        }
      }
      this.running = true
      // 运行弹窗内就地补齐的参数：先保存节点 bindings，再触发运行
      let saveTask =
        this.runParamDirty && this.runPipelineDetail
          ? savePipelineNodeBindings(
              this.serviceId,
              this.runPipelineDetail,
              this.runParamNodes
            )
          : Promise.resolve()
      saveTask
        .then(() => {
          return executionApi.runPipeline(pipelineId, payload)
        })
        .then(() => {
          this.$notify.success('已触发运行')
          this.runVisible = false
          this.currentPage = 1
          this.loadHistories()
          this.startPoll()
        })
        .catch((err) => {
          // 后端兜底校验：节点必填参数缺失时刷新预检结果，引导就地补齐
          let body = (err && err.response && err.response.data) || err || {}
          if (body.code == 'PIPELINE.PARAM.REQUIRED_MISSING') {
            this.runParamExpanded = true
            this.loadRunParams(pipelineId)
          }
        })
        .finally(() => {
          this.running = false
        })
    },
    resetRun() {
      this.runForm = {
        pipelineId: '',
        branch: '',
        paramList: { tagName: '', version: '' },
        artifactId: '',
      }
      this.runConfirmChecked = false
      this.presetArtifactId = ''
      this.runArtifacts = []
      this.runArtifactTotal = 0
      this.runArtifactPage = 1
      this.runArtifactKeyword = ''
      this.runArtifactLoading = false
      this.runArtifactSeq++
      this.runPipelineDetail = null
      this.runParamNodes = []
      this.runParamCheckLoading = false
      this.runParamDirty = false
      this.runParamExpanded = false
      this.runParamSeq++
    },
    // 运行后短轮询，直到状态不再是「运行中」
    startPoll() {
      this.stopPoll()
      this.pollCount = 0
      this.pollTimer = setInterval(() => {
        this.pollCount++
        this.loadHistories()
        this.loadDeployments()
        if (
          this.deploymentHistoryVisible &&
          this.$refs.deploymentDrawer &&
          this.$refs.deploymentDrawer.reload
        ) {
          this.$refs.deploymentDrawer.reload()
        }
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
      this.stopDetailPoll()
      this.detailSeq++
      this.detailFetching = false
      this.detailLoading = false
      this.detailHistory = Object.assign({}, row)
      this.detailStages = []
      this.detailCurrentStageId = ''
      this.detailSelectedNodeId = ''
      this.detailNow = Date.now()
      this.detailVisible = true
      if (!row || !row.historyId) {
        return
      }
      this.fetchDetailStatus(true).then((running) => {
        if (running && this.detailVisible) {
          this.startDetailPoll()
        }
      })
    },
    // 拉取抽屉详情状态：initial 为 true 时展示整体 loading，轮询刷新保持静默
    fetchDetailStatus(initial) {
      const historyId = this.detailHistory && this.detailHistory.historyId
      if (!historyId) {
        return Promise.resolve(false)
      }
      if (!initial && this.detailFetching) {
        return Promise.resolve(this.isDetailRunning)
      }
      this.detailSeq++
      const seq = this.detailSeq
      if (initial) {
        this.detailLoading = true
      } else {
        this.detailFetching = true
      }
      return executionApi
        .getHistoryStatus(historyId)
        .then((res) => {
          if (seq !== this.detailSeq) {
            return false
          }
          const data = res.data || {}
          this.detailNow = Date.now()
          this.detailStages = data.stageList || []
          this.detailCurrentStageId = data.currentStageId || ''
          this.resolveDetailNodeTypes()
          if (!this.findDetailNode(this.detailSelectedNodeId)) {
            this.pickDefaultDetailNode()
          }
          const hasStatus =
            data.pipelineStatus !== undefined && data.pipelineStatus !== null
          const status = hasStatus
            ? data.pipelineStatus
            : this.detailHistory.pipelineStatus
          if (hasStatus) {
            this.detailHistory = Object.assign({}, this.detailHistory, {
              pipelineStatus: data.pipelineStatus,
            })
            // 同步列表行状态，关闭抽屉后列表无需等待下一次轮询
            const row = this.historyList.find(
              (item) => item.historyId === historyId
            )
            if (row) {
              row.pipelineStatus = data.pipelineStatus
            }
          }
          const running = this.isStatusRunning(status)
          if (!running) {
            this.stopDetailPoll()
          }
          return running
        })
        .catch(() => {
          if (seq !== this.detailSeq) {
            return false
          }
          if (initial) {
            this.detailStages = []
            this.detailSelectedNodeId = ''
          }
          return this.isDetailRunning
        })
        .finally(() => {
          if (seq !== this.detailSeq) {
            return
          }
          if (initial) {
            this.detailLoading = false
          }
          this.detailFetching = false
        })
    },
    // 抽屉独立轮询：只在抽屉打开且流水线仍处于运行中时定时刷新
    startDetailPoll() {
      this.stopDetailPoll()
      if (!this.detailVisible || !this.isDetailRunning) {
        return
      }
      this.detailPollTimer = setInterval(() => {
        if (!this.detailVisible || !this.isDetailRunning) {
          this.stopDetailPoll()
          return
        }
        this.fetchDetailStatus(false)
      }, DETAIL_POLL_INTERVAL)
    },
    stopDetailPoll() {
      if (this.detailPollTimer) {
        clearInterval(this.detailPollTimer)
        this.detailPollTimer = null
      }
    },
    onDetailClose() {
      this.stopDetailPoll()
      this.detailSeq++
      this.detailFetching = false
      this.detailLoading = false
    },
    closeDetail() {
      this.detailVisible = false
      this.onDetailClose()
    },
    refreshDetail() {
      if (!this.detailHistory || !this.detailHistory.historyId) {
        return
      }
      this.fetchDetailStatus(false)
    },
    // 拖动抽屉左边缘调节宽度：向左拖变宽，向右拖变窄
    startDetailResize(event) {
      if (event.button !== 0) {
        return
      }
      const drawerEl = event.currentTarget.closest('.el-drawer')
      this.detailResizeStartWidth = drawerEl
        ? drawerEl.getBoundingClientRect().width
        : this.detailWidth
      this.detailResizeStartX = event.clientX
      this.detailResizing = true
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
      document.addEventListener('mousemove', this.onDetailResizeMove)
      document.addEventListener('mouseup', this.onDetailResizeEnd)
    },
    onDetailResizeMove(event) {
      if (!this.detailResizing) {
        return
      }
      const delta = this.detailResizeStartX - event.clientX
      this.detailWidth = clampDetailWidth(
        this.detailResizeStartWidth + delta
      )
    },
    onDetailResizeEnd() {
      if (!this.detailResizing) {
        return
      }
      this.detailResizing = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', this.onDetailResizeMove)
      document.removeEventListener('mouseup', this.onDetailResizeEnd)
      this.saveDetailWidth()
    },
    saveDetailWidth() {
      try {
        window.localStorage.setItem(
          DETAIL_WIDTH_STORAGE_KEY,
          String(this.detailWidth)
        )
      } catch (e) {
        // localStorage 不可用时忽略持久化
      }
    },
    // 双击拖动手柄恢复默认宽度
    resetDetailWidth() {
      this.detailWidth = clampDetailWidth(DETAIL_WIDTH_DEFAULT)
      try {
        window.localStorage.removeItem(DETAIL_WIDTH_STORAGE_KEY)
      } catch (e) {
        // localStorage 不可用时忽略
      }
    },
    isRetryableStatus(status) {
      return status === 2 || status === '2' || status === 3 || status === '3'
    },
    canRetryHistory(row) {
      return (
        this.canRetryStage &&
        !!row &&
        this.isRetryableStatus(row.pipelineStatus)
      )
    },
    retryHistory(row) {
      if (!row || !row.historyId || this.retryingId) {
        return
      }
      let name = row.pipelineName || row.pipelineId || row.historyId
      this.$confirm(
        `确认重试执行【${name}】？将从失败节点重新开始执行。`,
        '重试执行',
        {
          confirmButtonText: '确认重试',
          cancelButtonText: '再想想',
          type: 'warning',
        }
      )
        .then(() => {
          this.retryingId = row.historyId
          return executionApi
            .retryPipelineHistory(row.historyId)
            .then((res) => {
              if (!res || res.data === false) {
                this.$message.warning('重试指令未被受理，该执行可能已结束')
                return
              }
              this.$notify.success('已触发重试')
              const runningStatus = 4
              const listRow = this.historyList.find(
                (item) => item.historyId === row.historyId
              )
              if (listRow) {
                listRow.pipelineStatus = runningStatus
                listRow.endTime = null
                listRow.duration = null
              }
              if (
                this.detailVisible &&
                this.detailHistory &&
                this.detailHistory.historyId === row.historyId
              ) {
                this.detailHistory = Object.assign({}, this.detailHistory, {
                  pipelineStatus: runningStatus,
                  endTime: null,
                  duration: null,
                })
                this.detailNow = Date.now()
                this.fetchDetailStatus(false).then((running) => {
                  if (running && this.detailVisible) {
                    this.startDetailPoll()
                  }
                })
              }
              this.loadHistories()
              this.startPoll()
            })
            .catch(() => {})
            .finally(() => {
              this.retryingId = ''
            })
        })
        .catch(() => {})
    },
    cancelHistory(row) {
      if (!row || !row.historyId || this.cancelingId) {
        return
      }
      let name = row.pipelineName || row.pipelineId || row.historyId
      this.$confirm(`确认取消执行【${name}】？取消后将停止正在运行的节点。`, '取消执行', {
        confirmButtonText: '确认取消',
        cancelButtonText: '再想想',
        type: 'warning',
      })
        .then(() => {
          this.cancelingId = row.historyId
          return executionApi
            .pausePipeline(row.historyId)
            .then((res) => {
              if (!res || res.data === false) {
                this.$message.warning('取消指令未被受理，该执行可能已结束')
              } else {
                this.$notify.success('已发送取消指令')
              }
              this.loadHistories()
              this.startPoll()
            })
            .catch(() => {})
            .finally(() => {
              this.cancelingId = ''
            })
        })
        .catch(() => {})
    },
    openChange() {
      this.changeMode = 'prefix'
      this.branchSuffix = this.buildBranchSuffix()
      this.changeForm = {
        changeName: '',
        changeDesc: '',
        branchType: 'default',
        changeBranch: BRANCH_PREFIX + this.branchSuffix,
        relationType: 1,
        relationId: '',
      }
      this.relationName = ''
      this.changeVisible = true
      // 重新拉取远程分支，保证下拉选择的是最新分支列表
      this.loadBranches()
      this.$nextTick(() => {
        if (this.$refs.changeForm) {
          this.$refs.changeForm.clearValidate()
        }
      })
    },
    // 开发阶段：打开变更记录抽屉（原独立「变更列表」菜单已合并到工作台）
    openChangeDrawer() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.changeDrawerVisible = true
    },
    // 编辑已有变更：回填表单，分支命中固定前缀时回到「固定前缀 + 自定义」模式
    openChangeEdit(row) {
      let branch = (row.changeBranch || '').trim()
      let isPrefix =
        branch.indexOf(BRANCH_PREFIX) === 0 &&
        branch.length > BRANCH_PREFIX.length
      this.changeMode = isPrefix ? 'prefix' : 'custom'
      this.branchSuffix = isPrefix ? branch.slice(BRANCH_PREFIX.length) : ''
      this.changeForm = {
        changeId: row.changeId,
        changeName: row.changeName || '',
        changeDesc: row.changeDesc || '',
        branchType: isPrefix ? 'default' : 'custom',
        changeBranch: branch,
        relationType: row.relationType || 1,
        relationId: row.relationId || '',
      }
      this.relationName = row.relationName || ''
      this.changeVisible = true
      this.loadBranches()
      this.$nextTick(() => {
        if (this.$refs.changeForm) {
          this.$refs.changeForm.clearValidate()
        }
      })
    },
    reloadChangeDrawer() {
      if (this.$refs.changeDrawer) {
        this.$refs.changeDrawer.reload()
      }
    },
    onChangeModeChange(mode) {
      this.changeMode = mode
      if (mode === 'prefix') {
        if (!this.branchSuffix) {
          this.branchSuffix = this.buildBranchSuffix()
        }
        this.changeForm.branchType = 'default'
        this.syncBranchValue()
      } else {
        this.changeForm.branchType = 'custom'
        this.branchSuffix = ''
        this.changeForm.changeBranch = ''
      }
      this.$nextTick(() => {
        if (this.$refs.changeForm) {
          this.$refs.changeForm.clearValidate('changeBranch')
        }
      })
    },
    onBranchSuffixInput() {
      this.syncBranchValue()
    },
    onBranchSuffixBlur() {
      this.syncBranchValue()
      if (this.$refs.changeForm) {
        this.$refs.changeForm.validateField('changeBranch')
      }
    },
    syncBranchValue() {
      let suffix = (this.branchSuffix || '').trim()
      this.changeForm.changeBranch = suffix ? BRANCH_PREFIX + suffix : ''
      this.changeForm.branchType = 'default'
    },
    onBranchChange() {
      if (this.changeForm.changeBranch) {
        this.changeForm.changeBranch = this.changeForm.changeBranch.trim()
      }
      if (this.changeMode === 'custom') {
        this.changeForm.branchType = 'custom'
      }
      if (this.$refs.changeForm) {
        this.$refs.changeForm.clearValidate('changeBranch')
      }
    },
    // 自定义分支联想：从已拉取的远程分支中过滤，输入不存在时提供「自动创建」选项
    queryBranchSuggestions(queryString, callback) {
      let rawKeyword = (queryString || '').trim()
      let keyword = rawKeyword.toLowerCase()
      let list = (this.branches || [])
        .map((item) => String(item || ''))
        .filter(Boolean)
      let hasExact = list.indexOf(rawKeyword) > -1
      if (keyword) {
        list = list
          .filter((item) => item.toLowerCase().indexOf(keyword) > -1)
          .sort((a, b) => {
            // 前缀命中优先，便于快速选中目标远程分支
            let aPrefix = a.toLowerCase().indexOf(keyword) === 0 ? 0 : 1
            let bPrefix = b.toLowerCase().indexOf(keyword) === 0 ? 0 : 1
            return aPrefix - bPrefix || a.localeCompare(b)
          })
      }
      let suggestions = list.slice(0, 50).map((item) => ({ value: item }))
      if (rawKeyword && !hasExact) {
        suggestions.push({ value: rawKeyword, create: true })
      }
      callback(suggestions)
    },
    onCustomBranchInput() {
      this.changeForm.branchType = 'custom'
      if (this.$refs.changeForm) {
        this.$refs.changeForm.clearValidate('changeBranch')
      }
    },
    onCustomBranchBlur() {
      if (this.changeForm.changeBranch) {
        this.changeForm.changeBranch = this.changeForm.changeBranch.trim()
      }
      if (this.changeMode === 'custom') {
        this.changeForm.branchType = 'custom'
      }
      if (this.$refs.changeForm) {
        this.$refs.changeForm.validateField('changeBranch')
      }
    },
    onCustomBranchClear() {
      this.changeForm.changeBranch = ''
      this.changeForm.branchType = 'custom'
      if (this.$refs.changeForm) {
        this.$refs.changeForm.clearValidate('changeBranch')
      }
    },
    buildBranchSuffix() {
      let today = new Date()
      let DD = String(today.getDate()).padStart(2, '0')
      let MM = String(today.getMonth() + 1).padStart(2, '0')
      let yyyy = today.getFullYear()
      return `${yyyy}${MM}${DD}_${this.$utils.randomString(6)}`
    },
    validateChangeName(rule, value, callback) {
      if (!(value || '').trim()) {
        callback(new Error('请输入变更名称'))
        return
      }
      callback()
    },
    validateChangeBranch(rule, value, callback) {
      if (this.changeMode === 'prefix') {
        let suffix = (this.branchSuffix || '').trim()
        if (!suffix) {
          callback(new Error('请输入分支后缀'))
          return
        }
        if (!this.isValidBranchName(BRANCH_PREFIX + suffix)) {
          callback(new Error('分支名包含不支持的字符，请检查后缀'))
          return
        }
        callback()
        return
      }
      let branch = (value || '').trim()
      if (!branch) {
        callback(new Error('请选择或输入分支名称'))
        return
      }
      if (!this.isValidBranchName(branch)) {
        callback(new Error('分支名不符合 Git 命名规范，请检查'))
        return
      }
      callback()
    },
    isValidBranchName(name) {
      if (!name) {
        return false
      }
      if (/\s/.test(name)) {
        return false
      }
      let invalidChars = ['~', '^', ':', '?', '*', '[', '\\']
      for (let i = 0; i < invalidChars.length; i++) {
        if (name.indexOf(invalidChars[i]) > -1) {
          return false
        }
      }
      if (name.indexOf('..') > -1 || name.indexOf('@{') > -1) {
        return false
      }
      if (name.indexOf('//') > -1) {
        return false
      }
      if (
        name.charAt(0) === '/' ||
        name.charAt(name.length - 1) === '/' ||
        name.charAt(name.length - 1) === '.'
      ) {
        return false
      }
      if (name.slice(-5) === '.lock') {
        return false
      }
      return true
    },
    relationTypeByValue(value) {
      return (
        RELATION_TYPES.find((item) => item.value == value) || RELATION_TYPES[0]
      )
    },
    onRelationPickerShow() {
      // 面板与触发器等宽，挂到 body 下由 popper 自动避让空间
      let trigger = this.$refs.relationTrigger
      if (trigger && trigger.offsetWidth) {
        this.relationPopoverWidth = trigger.offsetWidth
      }
      // 已选对象时定位到其类型，未选时沿用上次搜索的类型
      if (this.changeForm.relationId && this.changeForm.relationType) {
        this.searchRelationType = this.changeForm.relationType
      }
      this.relationKeyword = ''
      this.relationHighlight = -1
      this.loadRelationOptions('')
      this.$nextTick(() => {
        if (this.$refs.relationSearch) {
          this.$refs.relationSearch.focus()
        }
      })
    },
    onRelationPickerHide() {
      this.cancelRelationSearch()
      this.relationRequestSeq += 1
      this.relationLoading = false
      this.relationKeyword = ''
      this.relationOptions = []
      this.relationHighlight = -1
    },
    onRelationKeywordInput() {
      this.relationHighlight = -1
      this.cancelRelationSearch()
      // 丢弃仍在途的旧关键词请求，避免结果回闪；等新请求发起时再结束 loading
      this.relationRequestSeq += 1
      this.relationSearchTimer = setTimeout(() => {
        this.relationSearchTimer = null
        this.loadRelationOptions(this.relationKeyword)
      }, 300)
    },
    cancelRelationSearch() {
      if (this.relationSearchTimer) {
        clearTimeout(this.relationSearchTimer)
        this.relationSearchTimer = null
      }
    },
    onRelationTabClick(value) {
      if (this.searchRelationType === value) {
        return
      }
      this.searchRelationType = value
      this.relationKeyword = ''
      this.relationHighlight = -1
      this.cancelRelationSearch()
      this.loadRelationOptions('')
      this.$nextTick(() => {
        if (this.$refs.relationSearch) {
          this.$refs.relationSearch.focus()
        }
      })
    },
    loadRelationOptions(keyword) {
      let meta = this.searchRelationTypeMeta
      let keywordText = (keyword || '').trim()
      let seq = ++this.relationRequestSeq
      this.relationLoading = true
      let request
      if (meta.value === 1) {
        request = DemandApi.getUserDemands(1, 20, keywordText)
      } else if (meta.value === 2) {
        request = BugApi.getUserbugs(1, 20, keywordText)
      } else {
        request = WorkTask.getTaskPage(1, 20, keywordText)
      }
      request
        .then((res) => {
          if (seq !== this.relationRequestSeq) {
            return
          }
          this.relationOptions = this.mapRelation(res, meta)
          this.relationHighlight = this.relationOptions.length ? 0 : -1
        })
        .catch(() => {
          if (seq !== this.relationRequestSeq) {
            return
          }
          this.relationOptions = []
          this.relationHighlight = -1
        })
        .finally(() => {
          if (seq === this.relationRequestSeq) {
            this.relationLoading = false
          }
        })
    },
    mapRelation(res, meta) {
      let list = (res.data && res.data.data) || []
      return list.map((item) => {
        return {
          value: item[meta.nameKey],
          relationId: item[meta.idKey],
          type: meta.value,
          typeKey: meta.key,
          icon: meta.icon,
        }
      })
    },
    isRelationSelected(item) {
      return (
        this.changeForm.relationType == item.type &&
        this.changeForm.relationId == item.relationId
      )
    },
    onRelationPick(item) {
      this.changeForm.relationType = item.type
      this.changeForm.relationId = item.relationId
      this.relationName = item.value
      this.searchRelationType = item.type
      this.relationPickerVisible = false
    },
    onRelationSearchKeydown(e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        this.moveRelationHighlight(e.key === 'ArrowDown' ? 1 : -1)
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        if (!this.relationLoading && this.relationHighlight >= 0) {
          let item = this.relationOptions[this.relationHighlight]
          if (item) {
            this.onRelationPick(item)
          }
        }
        return
      }
      if (e.key === 'Escape') {
        e.stopPropagation()
        this.relationPickerVisible = false
      }
    },
    moveRelationHighlight(step) {
      let len = this.relationOptions.length
      if (!len || this.relationLoading) {
        return
      }
      let next = this.relationHighlight + step
      if (next < 0) {
        next = len - 1
      }
      if (next >= len) {
        next = 0
      }
      this.relationHighlight = next
      this.$nextTick(() => {
        let list = this.$refs.relationList
        if (!list) {
          return
        }
        let active = list.querySelector('.relation-picker__item.is-highlighted')
        if (active && active.scrollIntoView) {
          active.scrollIntoView({ block: 'nearest' })
        }
      })
    },
    onRelationClear() {
      this.relationName = ''
      this.changeForm.relationId = ''
    },
    submitChange() {
      if (this.changeSaving) {
        return
      }
      if (this.changeMode === 'prefix') {
        this.syncBranchValue()
      }
      this.$refs.changeForm.validate((valid) => {
        if (!valid) {
          return
        }
        let relationName = (this.relationName || '').trim()
        if (relationName && !this.changeForm.relationId) {
          this.$message.warning('请从下拉列表中选择关联对象')
          return
        }
        this.changeSaving = true
        // 固定前缀模式由后端按 default 自动创建分支，自定义分支沿用仓库已有分支
        let branchType = this.changeMode === 'prefix' ? 'default' : 'custom'
        let payload = Object.assign({}, this.changeForm, {
          changeName: (this.changeForm.changeName || '').trim(),
          changeDesc: (this.changeForm.changeDesc || '').trim(),
          branchType: branchType,
          changeBranch: (this.changeForm.changeBranch || '').trim(),
          serviceId: this.serviceId,
          relationName: relationName,
        })
        changeApi
          .saveCodeChange(payload)
          .then((res) => {
            let data = res.data || {}
            let message = this.isEditChange ? '变更已保存' : '创建变更成功'
            if (data.branch) {
              message += `，分支 ${data.branch}`
            }
            this.$notify.success(message)
            this.changeVisible = false
            this.loadBranches()
            this.reloadChangeDrawer()
          })
          .finally(() => {
            this.changeSaving = false
          })
      })
    },
    resetChange() {
      this.changeForm = {}
      this.changeMode = 'prefix'
      this.branchSuffix = ''
      this.relationName = ''
      this.relationPickerVisible = false
      this.searchRelationType = 1
      this.cancelRelationSearch()
      this.changeSaving = false
      if (this.$refs.changeForm) {
        this.$refs.changeForm.clearValidate()
      }
    },
  },
  created() {
    this.serviceId = this.$store.state.serviceId || ''
    this.getServices()
  },
  beforeDestroy() {
    this.cancelRelationSearch()
    this.stopPoll()
    this.onDetailClose()
    this.onDetailResizeEnd()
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
/* 表头用不透明的实底叠加阶段色：fixed 操作列表头若用半透明底色，
   横向滚动时下层列文字会透出来与操作列重叠 */
.history-card ::v-deep .el-table th.el-table__cell {
  background-color: var(--wd-surface);
  background-image: linear-gradient(var(--stage-soft), var(--stage-soft));
}
.history-card ::v-deep .el-table__fixed-right-patch {
  background-color: var(--wd-surface);
  background-image: linear-gradient(var(--stage-soft), var(--stage-soft));
}
.history-card ::v-deep .el-table__fixed-body-wrapper .el-table__body td.el-table__cell,
.history-card ::v-deep .el-table__fixed-right .el-table__fixed-body-wrapper .el-table__body td.el-table__cell {
  background-color: var(--wd-surface);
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
.branch-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 0;
  font-size: 13px;
  color: var(--wd-text-3);
  line-height: 1.4;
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
.run-param {
  margin-bottom: 12px;
}
.run-param__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.run-param__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.run-param__alert {
  margin-bottom: 10px;
}
.artifact-picker {
  width: 100%;
}
.artifact-picker__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.artifact-picker__head .el-input {
  flex: 1;
}
.artifact-picker__body {
  margin-top: 8px;
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.artifact-picker__item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  cursor: pointer;
  border-bottom: 1px solid var(--wd-border);
  transition: background 0.15s ease;
}
.artifact-picker__item:last-child {
  border-bottom: none;
}
.artifact-picker__item:hover {
  background: var(--wd-surface-3);
}
.artifact-picker__item.is-active {
  background: var(--wd-brand-soft);
}
.artifact-picker__radio {
  flex-shrink: 0;
  width: 12px;
  height: 12px;
  margin-top: 3px;
  border: 1px solid var(--wd-border-strong);
  border-radius: 50%;
  background: var(--wd-surface);
}
.artifact-picker__item.is-active .artifact-picker__radio {
  border-color: var(--wd-brand-hover);
  background: var(--wd-brand-hover);
  box-shadow: inset 0 0 0 2px var(--wd-surface);
}
.artifact-picker__main {
  flex: 1;
  min-width: 0;
}
.artifact-picker__title {
  display: flex;
  align-items: center;
  gap: 6px;
}
.artifact-picker__version {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.artifact-picker__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 3px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.artifact-picker__more {
  padding: 4px 0 6px;
  text-align: center;
}
.artifact-picker__empty {
  padding: 28px 0;
  text-align: center;
  color: var(--wd-text-3);
  font-size: 12px;
}
.artifact-picker__empty i {
  font-size: 24px;
  opacity: 0.6;
}
.artifact-picker__empty p {
  margin: 6px 0 2px;
}
.artifact-picker__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.artifact-picker__picked {
  color: var(--wd-brand-hover);
}
.run-confirm {
  margin-top: 12px;
  color: var(--wd-danger);
  font-weight: 600;
}
/* 创建变更弹窗：顶部标题 + 卡片式分支来源 + 实际分支预览 */
::v-deep .change-dialog {
  overflow: hidden;
  border-radius: 16px;
}
::v-deep .change-dialog .el-dialog__header {
  padding: 20px 24px 0;
}
::v-deep .change-dialog .el-dialog__headerbtn {
  top: 18px;
  right: 20px;
  font-size: 18px;
}
::v-deep .change-dialog .el-dialog__body {
  max-height: 68vh;
  padding: 16px 24px 4px;
  overflow-y: auto;
}
::v-deep .change-dialog .el-dialog__footer {
  padding: 12px 24px 18px;
  border-top: 1px solid var(--wd-border);
}
.change-title {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-right: 24px;
}
.change-title__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 10px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  box-shadow: inset 0 0 0 1px var(--wd-brand-ring);
}
.change-title__text {
  min-width: 0;
}
.change-title__main {
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  color: var(--wd-text-1);
}
.change-title__sub {
  margin-top: 2px;
  max-width: 500px;
  overflow: hidden;
  font-size: 12px;
  line-height: 18px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.change-form ::v-deep .el-form-item {
  margin-bottom: 18px;
}
.change-form ::v-deep .el-form-item__label {
  padding: 0 0 6px;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--wd-text-2);
}
.change-form ::v-deep .el-form-item__content {
  line-height: 1.5;
}
.branch-source {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.branch-source__card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  cursor: pointer;
  user-select: none;
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
}
.branch-source__card:hover {
  border-color: var(--wd-brand-ring);
  background: var(--wd-overlay-hover);
}
.branch-source__card.is-active {
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
  box-shadow: 0 4px 14px -10px var(--wd-brand-glow);
}
.branch-source__card:focus-within {
  outline: 2px solid var(--wd-brand-ring);
  outline-offset: 2px;
}
.branch-source__radio {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
}
.branch-source__dot {
  position: relative;
  width: 16px;
  height: 16px;
  margin-top: 1px;
  flex: none;
  box-sizing: border-box;
  border: 1.5px solid var(--wd-border-strong);
  border-radius: 50%;
  background: var(--wd-surface);
  transition: border-color 0.15s;
}
.branch-source__dot::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--wd-brand);
  transform: translate(-50%, -50%) scale(0);
  transition: transform 0.15s;
}
.branch-source__card.is-active .branch-source__dot {
  border-color: var(--wd-brand);
}
.branch-source__card.is-active .branch-source__dot::after {
  transform: translate(-50%, -50%) scale(1);
}
.branch-source__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.branch-source__name {
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  color: var(--wd-text-1);
}
.branch-source__desc {
  font-size: 11px;
  line-height: 16px;
  color: var(--wd-text-3);
}
.branch-source__card.is-active .branch-source__desc {
  color: var(--wd-text-2);
}
.branch-prefix ::v-deep .el-input-group__prepend {
  padding: 0 10px;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);
}
.branch-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 12px;
}
.branch-preview__label {
  color: var(--wd-text-3);
}
.branch-preview__value {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 500;
  color: var(--wd-text-1);
  word-break: break-all;
}
.branch-preview__value.is-empty {
  font-weight: 400;
  color: var(--wd-text-3);
}
.field-hint {
  margin-top: 6px;
  font-size: 11px;
  line-height: 16px;
  color: var(--wd-text-3);
}
/* 关联对象选择器：输入框样式的触发器，面板挂在 body 下（样式见文件尾全局块） */
.change-form ::v-deep .el-popover__reference-wrapper {
  display: block;
}
.relation-picker__trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  box-sizing: border-box;
  border: 1px solid var(--wd-border-strong);
  border-radius: 4px;
  background: var(--wd-surface-2);
  font-size: 13px;
  cursor: pointer;
  user-select: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.relation-picker__trigger.is-open {
  border-color: var(--wd-brand);
  box-shadow: 0 0 0 3px var(--wd-brand-soft);
}
.relation-picker__prefix {
  flex: none;
  font-size: 14px;
  color: var(--wd-text-3);
}
.relation-picker__place {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.relation-picker__type {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: 6px;
  font-size: 12px;
}
.relation-picker__type.is-demand {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.relation-picker__type.is-bug {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}
.relation-picker__type.is-task {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.relation-picker__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.relation-picker__id {
  flex: none;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}
.relation-picker__clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex: none;
  border-radius: 50%;
  font-size: 12px;
  color: var(--wd-text-3);
  transition: color 0.15s, background 0.15s;
}
.relation-picker__clear:hover {
  color: var(--wd-text-1);
  background: var(--wd-overlay-hover);
}
.relation-picker__caret {
  flex: none;
  font-size: 12px;
  color: var(--wd-text-3);
  transition: transform 0.15s;
}
.relation-picker__trigger.is-open .relation-picker__caret {
  transform: rotate(180deg);
}
.change-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.change-footer__tip {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-right: auto;
  font-size: 12px;
  color: var(--wd-text-3);
}
.change-footer__tip i {
  font-size: 13px;
}
.change-footer .el-button + .el-button {
  margin-left: 0;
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
.commit-id {
  cursor: pointer;
  border-bottom: 1px dashed var(--wd-border-strong);
  transition: color 0.15s, border-color 0.15s;
}
.commit-id:hover {
  color: var(--wd-brand-hover);
  border-bottom-color: var(--wd-brand-hover);
}
.pagination {
  padding: 8px 16px 12px;
  text-align: right;
}
.mono {
  font-family: var(--wd-font-mono);
}
/* 执行详情抽屉 */
.exec-detail-drawer ::v-deep .el-drawer {
  max-width: 100vw;
  background: var(--wd-surface);
  border-left: 1px solid var(--wd-border);
  box-shadow: var(--wd-shadow-pop);
}
.exec-detail-drawer ::v-deep .el-drawer__body {
  display: flex;
  padding: 0;
  overflow: hidden;
}
@media (max-width: 900px) {
  .exec-detail-drawer ::v-deep .el-drawer {
    width: 100% !important;
  }
}
.ed {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--wd-surface);
  color: var(--wd-text-1);
}
.ed__resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  width: 14px;
  cursor: col-resize;
  background: transparent;
  transition: background 0.16s ease;
}
/* 全高分隔高亮条：悬停 / 拖拽时整条边缘亮起，提示可拖拽范围 */
.ed__resizer::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 2px;
  background: transparent;
  transition: background 0.16s ease;
}
/* 居中抓手：常驻显示，带三点拖拽纹 */
.ed__resizer::after {
  --grip-dot: var(--wd-text-2);
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  width: 10px;
  height: 44px;
  margin-top: -22px;
  border: 1px solid var(--wd-border-strong);
  border-left: none;
  border-radius: 0 8px 8px 0;
  background-color: var(--wd-surface-2);
  background-image: radial-gradient(
      circle,
      var(--grip-dot) 1.5px,
      transparent 1.6px
    ),
    radial-gradient(circle, var(--grip-dot) 1.5px, transparent 1.6px),
    radial-gradient(circle, var(--grip-dot) 1.5px, transparent 1.6px);
  background-position: center 12px, center center, center calc(100% - 12px);
  background-size: 4px 4px;
  background-repeat: no-repeat;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}
.ed__resizer:hover,
.ed__resizer.is-active {
  background: var(--wd-brand-soft);
}
.ed__resizer:hover::before,
.ed__resizer.is-active::before {
  background: var(--wd-brand);
}
.ed__resizer:hover::after,
.ed__resizer.is-active::after {
  --grip-dot: #fff;
  border-color: var(--wd-brand);
  background-color: var(--wd-brand);
}
/* 悬停 / 拖拽时在抓手右侧展示操作提示 / 当前宽度 */
.ed__resizer-tip {
  position: absolute;
  top: 50%;
  left: 18px;
  transform: translateY(-50%);
  padding: 4px 9px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-3);
  box-shadow: var(--wd-shadow);
  color: var(--wd-text-1);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.16s ease;
}
.ed__resizer:hover .ed__resizer-tip,
.ed__resizer.is-active .ed__resizer-tip {
  opacity: 1;
}
.ed__head {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 14px 14px 20px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}
.ed__head-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ed__eyebrow {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--wd-text-2);
}
.ed__title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.ed__title {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ed__status {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 11px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;
}
.ed__status i {
  font-size: 12px;
}
.ed__status.is-success {
  border-color: var(--wd-success-border);
  background: var(--wd-success-soft);
  color: var(--wd-success);
}
.ed__status.is-danger {
  border-color: var(--wd-danger-border);
  background: var(--wd-danger-soft);
  color: var(--wd-danger);
}
.ed__status.is-warning {
  border-color: var(--wd-warning-border);
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
}
.ed__status.is-primary {
  border-color: var(--wd-brand-ring);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}
.ed__status.is-info {
  border-color: var(--wd-info-border);
  background: var(--wd-info-soft);
  color: var(--wd-info);
}
.ed__polling {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 11px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 11.5px;
  line-height: 1;
}
.ed__polling i {
  font-size: 12px;
  color: var(--wd-brand-hover);
}
.ed__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 16px;
  font-size: 12px;
  color: var(--wd-text-2);
}
.ed__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.ed__meta-item i {
  font-size: 12px;
  color: var(--wd-text-2);
}
.ed__meta-label {
  color: var(--wd-text-2);
}
.ed__meta-value {
  max-width: 280px;
  overflow: hidden;
  color: var(--wd-text-1);
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ed__meta-sub {
  color: var(--wd-text-2);
}
.ed__head-actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
}
.ed__retry-btn {
  height: 30px;
  padding: 0 14px;
}
.ed__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-sm);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
.ed__icon-btn:hover:not(:disabled) {
  border-color: var(--wd-border);
  background: var(--wd-surface-2);
  color: var(--wd-text-1);
}
.ed__icon-btn:disabled {
  cursor: default;
  opacity: 0.7;
}
.ed__icon-btn.is-loading i {
  animation: ed-spin 0.9s linear infinite;
}
@keyframes ed-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
.ed__body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px 20px 24px;
  overflow-y: auto;
  background: var(--wd-bg);
}
.ed-card {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  overflow: hidden;
}
.ed-card + .ed-card {
  margin-top: 14px;
}
.ed-card__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 11px 16px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}
.ed-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.ed-card__sub {
  font-size: 11.5px;
  color: var(--wd-text-2);
  font-variant-numeric: tabular-nums;
}
.ed-card__spacer {
  flex: 1;
}
.ed-card__current {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--wd-brand-hover);
}
.ed-card__body {
  padding: 14px 16px;
}
.ed-card__hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--wd-text-2);
}
.ed-node {
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-left: 3px solid var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.ed-node.is-success {
  border-left-color: var(--wd-success);
}
.ed-node.is-danger {
  border-left-color: var(--wd-danger);
}
.ed-node.is-warning {
  border-left-color: var(--wd-warning);
}
.ed-node.is-running {
  border-left-color: var(--wd-brand);
}
.ed-node.is-stopped {
  border-left-color: var(--wd-info);
}
.ed-node__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ed-node__dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
  background: var(--wd-text-3);
}
.ed-node.is-success .ed-node__dot {
  background: var(--wd-success);
}
.ed-node.is-danger .ed-node__dot {
  background: var(--wd-danger);
}
.ed-node.is-warning .ed-node__dot {
  background: var(--wd-warning);
}
.ed-node.is-running .ed-node__dot {
  background: var(--wd-brand);
  box-shadow: 0 0 0 3px var(--wd-brand-soft);
  animation: ed-blink 1s infinite;
}
.ed-node.is-stopped .ed-node__dot {
  background: var(--wd-info);
}
@keyframes ed-blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
.ed-node__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ed-node__stage {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 10px;
  background: var(--wd-surface);
  box-shadow: inset 0 0 0 1px var(--wd-border);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 1;
}
.ed-node__state {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border: 1px solid var(--wd-border);
  border-radius: 10px;
  background: var(--wd-surface);
  color: var(--wd-text-2);
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
}
.ed-node.is-success .ed-node__state {
  border-color: var(--wd-success-border);
  background: var(--wd-success-soft);
  color: var(--wd-success);
}
.ed-node.is-danger .ed-node__state {
  border-color: var(--wd-danger-border);
  background: var(--wd-danger-soft);
  color: var(--wd-danger);
}
.ed-node.is-warning .ed-node__state {
  border-color: var(--wd-warning-border);
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
}
.ed-node.is-running .ed-node__state {
  border-color: var(--wd-brand-ring);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}
.ed-node.is-stopped .ed-node__state {
  border-color: var(--wd-info-border);
  background: var(--wd-info-soft);
  color: var(--wd-info);
}
.ed-approval {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid var(--wd-warning-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-warning-soft);
}
.ed-approval__tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 10px;
  color: var(--wd-text-1);
  font-size: 12px;
  line-height: 1.6;
}
.ed-approval__tip i {
  margin-top: 2px;
  color: var(--wd-warning);
}
.ed-approval__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
.ed-approval-result {
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.ed-approval-result__head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.ed-approval-result.is-success .ed-approval-result__head {
  color: var(--wd-success);
}
.ed-approval-result.is-danger .ed-approval-result__head {
  color: var(--wd-danger);
}
.ed-approval-result.is-warning .ed-approval-result__head {
  color: var(--wd-warning);
}
.ed-approval-result.is-info .ed-approval-result__head {
  color: var(--wd-info);
}
.ed-approval-result__comment {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 8px;
  color: var(--wd-text-1);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}
.ed-approval-result__comment-label {
  flex: none;
  color: var(--wd-text-2);
}
.ed-node__log.is-detail {
  max-height: 360px;
}
.ed-node__log {
  margin-top: 10px;
  padding: 10px 12px;
  max-height: 200px;
  overflow: auto;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-all;
}
.ed-node__hint {
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--wd-text-2);
}
.ed-empty-line {
  font-size: 12px;
  color: var(--wd-text-2);
}
.ed-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 64px 0 40px;
}
.ed-empty i {
  font-size: 30px;
  color: var(--wd-text-3);
  opacity: 0.7;
}
.ed-empty__title {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}
.ed-empty__sub {
  margin: 0;
  font-size: 12px;
  color: var(--wd-text-2);
}
</style>
<style>
/* 关联对象选择面板挂在 body 下，scoped 样式作用不到，单独放全局块 */
.relation-picker-popper {
  margin-top: 6px !important;
  padding: 0 !important;
  overflow: hidden;
  border: 1px solid var(--wd-border) !important;
  border-radius: 10px !important;
  background: var(--wd-surface) !important;
  box-shadow: var(--wd-shadow-pop) !important;
}
.relation-picker-popper .relation-picker-panel {
  display: flex;
  flex-direction: column;
}
.relation-picker-popper .relation-picker__search {
  padding: 8px 8px 6px;
}
.relation-picker-popper .relation-picker__search .el-input__inner {
  height: 32px;
  line-height: 32px;
  border-color: var(--wd-border);
  border-radius: 6px;
}
.relation-picker-popper .relation-picker__tabs {
  display: flex;
  gap: 4px;
  padding: 0 8px 6px;
  border-bottom: 1px solid var(--wd-border);
}
.relation-picker-popper .relation-picker__tab {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 12px;
  line-height: 16px;
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.15s, background 0.15s;
}
.relation-picker-popper .relation-picker__tab:hover {
  color: var(--wd-text-1);
  background: var(--wd-overlay-hover);
}
.relation-picker-popper .relation-picker__tab.is-active {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.relation-picker-popper .relation-picker__list {
  max-height: 232px;
  padding: 4px;
  overflow-y: auto;
}
.relation-picker-popper .relation-picker__item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 13px;
  line-height: 20px;
  text-align: left;
  color: var(--wd-text-1);
  cursor: pointer;
}
.relation-picker-popper .relation-picker__item.is-highlighted {
  background: var(--wd-overlay-hover);
}
.relation-picker-popper .relation-picker__item.is-selected {
  background: var(--wd-brand-soft);
}
.relation-picker-popper .relation-picker__item-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 6px;
  font-size: 12px;
}
.relation-picker-popper .relation-picker__item-icon.is-demand {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.relation-picker-popper .relation-picker__item-icon.is-bug {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}
.relation-picker-popper .relation-picker__item-icon.is-task {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.relation-picker-popper .relation-picker__item-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.relation-picker-popper .relation-picker__item-id {
  flex: none;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}
.relation-picker-popper .relation-picker__item-check {
  flex: none;
  font-size: 13px;
  color: var(--wd-brand-hover);
}
.relation-picker-popper .relation-picker__state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 28px 12px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.relation-picker-popper .relation-picker__state i {
  font-size: 14px;
}
/* 自定义分支联想下拉挂在 body 下，scoped 样式作用不到，单独放全局块 */
.branch-suggest-popper {
  min-width: 280px;
}
.branch-suggest-popper.el-autocomplete-suggestion {
  border-color: var(--wd-border);
  border-radius: 8px;
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow-pop);
}
.branch-suggest-popper.el-autocomplete-suggestion li {
  padding: 0 12px;
  line-height: 34px;
  color: var(--wd-text-1);
}
.branch-suggest-popper.el-autocomplete-suggestion li.highlighted {
  background: var(--wd-overlay-hover);
}
.branch-suggest {
  display: flex;
  align-items: center;
  gap: 8px;
}
.branch-suggest__icon {
  flex: none;
  font-size: 13px;
  color: var(--wd-text-3);
}
.branch-suggest__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 12.5px;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.branch-suggest__tag {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11px;
  line-height: 1;
}
.branch-suggest.is-create .branch-suggest__icon,
.branch-suggest.is-create .branch-suggest__name {
  color: var(--wd-success);
}
.branch-suggest.is-create .branch-suggest__tag {
  background: var(--wd-success-soft);
  color: var(--wd-success);
}
/* commit 悬浮提示挂在 body 下，scoped 样式作用不到，单独放全局块 */
.commit-tip {
  max-width: 320px;
  font-size: 12px;
  line-height: 1.6;
}
.commit-tip__row {
  display: flex;
  gap: 8px;
}
.commit-tip__row + .commit-tip__row {
  margin-top: 2px;
}
.commit-tip__label {
  flex: none;
  color: var(--wd-text-3);
}
.commit-tip__value {
  min-width: 0;
  color: var(--wd-text-1);
  word-break: break-word;
}
.commit-tip__msg {
  white-space: pre-wrap;
}
.commit-tip__id {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--wd-border-strong);
  color: var(--wd-text-3);
  font-size: 11px;
  word-break: break-all;
}
</style>
