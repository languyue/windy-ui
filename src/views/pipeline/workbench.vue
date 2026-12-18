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
        icon="el-icon-s-order"
        @click="openChangeDrawer"
        >变更记录</el-button
      >
      <el-button
        v-if="activeStage == 'dev'"
        type="primary"
        plain
        size="mini"
        icon="el-icon-setting"
        @click="openPublishConfig"
        >发布配置</el-button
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
            <template v-if="activeStage == 'dev'">
              <span class="stage-hero__label">开发流水线</span>
              <span class="stage-hero__hint"
                >已关联 {{ devPipelines.length }} 条，触发运行时选择要执行的流水线</span
              >
              <el-button type="text" size="mini" @click="openPublishConfig"
                >管理流水线</el-button
              >
            </template>
            <template v-else>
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
                在「发布配置」中可以关联多个流水线模版，并管理已关联的流水线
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
              {{ activeStage == 'dev' ? '打开发布配置' : '查看说明' }}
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
            <el-table-column label="分支" min-width="180">
              <template slot-scope="scope">
                <div class="cell-main">{{ scope.row.branch || '-' }}</div>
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
                  >选择或输入仓库中已有的分支</span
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
          <el-select
            v-if="changeMode === 'custom'"
            v-model="changeForm.changeBranch"
            filterable
            allow-create
            default-first-option
            clearable
            placeholder="选择已有分支，或输入分支名"
            style="width: 100%"
            @change="onBranchChange"
          >
            <el-option
              v-for="item in branches"
              :key="item"
              :label="item"
              :value="item"
            ></el-option>
          </el-select>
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
              自定义分支需为仓库中已有的分支，如需自动创建请选择「固定前缀 + 自定义」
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
            {{
              changeMode === 'prefix'
                ? '分支不存在时将自动创建'
                : '仅可使用仓库已有分支'
            }}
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

    <binding-drawer
      :visible.sync="bindingVisible"
      :service-id="serviceId"
      :stage="activeStage"
      @saved="loadBindings"
    />

    <!-- 发布配置：管理关联流水线、参数配置，后续扩展更多发布配置 -->
    <publish-config-drawer
      :visible.sync="publishConfigVisible"
      :service-id="serviceId"
      :service-name="currentServiceName"
      stage="dev"
      @changed="refreshAll"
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
  </div>
</template>
<script>
import serviceApi from '../../http/Service'
import bindingApi from '../../http/PipelineBinding'
import executionApi from '../../http/PipelineExecution'
import pipelineApi from '../../http/Pipeline'
import changeApi from '../../http/CodeChange'
import DemandApi from '../../http/DemandApi'
import BugApi from '../../http/BugApi'
import WorkTask from '../../http/WorkTask'
import StageFlow from './comp/stage-flow.vue'
import BindingDrawer from './comp/binding-drawer.vue'
import PublishConfigDrawer from './comp/publish-config-drawer.vue'
import ChangeDrawer from './comp/change-drawer.vue'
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
  components: { StageFlow, BindingDrawer, PublishConfigDrawer, ChangeDrawer },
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
      detailHistory: {},
      detailStages: [],
      bindingVisible: false,
      publishConfigVisible: false,
      changeDrawerVisible: false,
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
    // 开发阶段不设默认流水线，运行弹窗中选择要执行的那一条
    hasPipeline() {
      if (this.activeStage == 'dev') {
        return this.devPipelines.length > 0
      }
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
      // 预发 / 生产流水线均来自阶段模版，固定按发布流水线处理（需 tagName / version）
      if (this.activeStage != 'dev') {
        return true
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
      return (
        !!this.changeForm.changeBranch &&
        this.branches.indexOf(this.changeForm.changeBranch) > -1
      )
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
      this.loadBranches()
      this.loadDeployments()
      // 历史列表按 serviceId + stage 查询，需等流水线与绑定加载完再刷新
      Promise.all([this.loadPipelines(), this.loadBindings()]).then(() => {
        this.loadHistories()
      })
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
    loadBindings() {
      if (!this.serviceId) {
        return Promise.resolve()
      }
      return bindingApi
        .getBindings(this.serviceId)
        .then((res) => {
          let map = {}
          let list = res.data || []
          list.forEach((item) => {
            map[item.stage] = item
          })
          this.bindings = map
        })
        .catch(() => {
          this.bindings = {}
        })
    },
    loadBranches() {
      if (!this.serviceId) {
        return
      }
      serviceApi
        .getServiceBranches(this.serviceId)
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
          stage: this.activeStage,
          page: this.currentPage,
          size: this.pageSize,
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
    // 开发阶段：打开发布配置抽屉（管理关联流水线，后续扩展更多发布配置）
    openPublishConfig() {
      if (!this.serviceId) {
        this.$message.warning('请先选择服务')
        return
      }
      this.publishConfigVisible = true
    },
    openEmptyAction() {
      if (this.activeStage == 'dev') {
        this.openPublishConfig()
      } else {
        this.openBinding()
      }
    },
    openRun() {
      this.runForm = {
        pipelineId: '',
        branch: this.branches.length ? this.branches[0] : '',
        paramList: { tagName: '', version: '' },
      }
      this.runConfirmChecked = false
      this.runVisible = true
    },
    submitRun() {
      let pipelineId =
        this.activeStage == 'dev'
          ? this.runForm.pipelineId
          : this.currentBinding && this.currentBinding.pipelineId
      if (!pipelineId) {
        this.$message.warning(
          this.activeStage == 'dev'
            ? '请选择要执行的开发流水线'
            : '当前阶段还未配置流水线'
        )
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
</style>
