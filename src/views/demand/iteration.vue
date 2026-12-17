<template>
  <div class="iteration-shell" :class="{ 'is-standalone': standalone }">
    <el-container class="iteration-container" style="width: 100%">
      <!-- 左侧迭代列表开始 -->
      <el-aside
        v-if="!standalone"
        v-bind:style="{ width: detailWidth + 'px' }"
        id="resize"
      >
        <div class="top-op">
          <el-row>
            <el-col :span="8"
              ><div class="create-line" @click="showIterationDialog">
                <i class="el-icon-plus" /> 创建
              </div></el-col
            >
            <el-col :span="16"
              ><div class="query-div">
                <el-input
                  size="mini"
                  clearable
                  v-model="filterName"
                  placeholder="过滤迭代名称"
                >
                  <i slot="prefix" class="el-input__icon el-icon-search"></i
                ></el-input></div
            ></el-col>
          </el-row>
        </div>
        <el-scrollbar>
          <div
            class="iteration-div"
            :class="{ 'is-active': isActiveIteration(item) }"
            v-for="(item, index) in iterations"
            :key="index"
            @click="clickIteration(item)"
          >
            <div class="title">
              <text-view :text="item.name" :len="30"></text-view>
            </div>
            <div class="period">
              周期: {{ item.startTime | dayFormat }} ~
              {{ item.endTime | dayFormat }}
            </div>
            <div class="split-line"></div>
            <div class="status">
              状态:
              <span
                class="status-pill"
                :class="'is-' + matchStatus(item.status).type"
              >
                {{ matchStatus(item.status).name }}
              </span>
            </div>
            <div class="op-div">
              <el-dropdown
                size="mini"
                placement="right-start"
                @command="selectCommand($event, item)"
              >
                <span>
                  <i class="el-icon-s-tools" />
                </span>
                <el-dropdown-menu slot="dropdown">
                  <el-dropdown-item command="edit">编辑</el-dropdown-item>
                  <el-dropdown-item command="delete">删除</el-dropdown-item>
                </el-dropdown-menu>
              </el-dropdown>
            </div>
          </div>
        </el-scrollbar>
      </el-aside>
      <div v-if="!standalone" class="split-div">
        <div
          class="dragWidth"
          id="set_menu_width"
          @click="dragControllerDiv"
        ></div>
        <i
          v-bind:class="{
            'el-icon-arrow-left': !isCollapse,
            'el-icon-arrow-right': isCollapse,
            'left-icon': true,
          }"
          @click="hideMenu"
        />
      </div>
      <!-- 左侧迭代列表结束 -->
      <!-- 右侧内容开始 -->
      <el-main class="iteration-main">
        <el-empty
          v-if="iterationInfo == null && !standalone"
          description="请在左侧选择迭代"
        ></el-empty>
        <!-- 独立看板页：加载中 / 未找到迭代 -->
        <div v-else-if="iterationInfo == null" class="board-page-state">
          <i
            v-if="boardPageLoading"
            class="el-icon-loading board-page-state__icon"
          />
          <div class="board-page-state__title">
            {{ boardPageLoading ? '正在加载看板…' : '未找到对应迭代' }}
          </div>
          <template v-if="!boardPageLoading">
            <div class="board-page-state__desc">
              迭代可能已被删除，或你没有访问权限
            </div>
            <el-button
              size="small"
              plain
              icon="el-icon-back"
              @click="backToHome"
            >
              返回主页
            </el-button>
          </template>
        </div>
        <div
          v-else
          class="main-content"
          :class="{ 'is-standalone': standalone }"
        >
          <div v-if="!standalone" class="iteration-head">
            <div class="iteration-head__main">
              <h2 class="iteration-head__name">
                <text-view :text="iterationInfo.name" :len="40"></text-view>
              </h2>
              <el-dropdown
                size="small"
                placement="bottom-start"
                :disabled="statusUpdating"
                @command="updateIterationStatus"
              >
                <span
                  class="status-pill iteration-head__status"
                  :class="[
                    'is-' + matchStatus(iterationInfo.status).type,
                    { 'is-checking': statusUpdating },
                  ]"
                >
                  <i v-if="statusUpdating" class="el-icon-loading" />
                  {{ matchStatus(iterationInfo.status).name || '未设置' }}
                  <i v-if="!statusUpdating" class="el-icon-arrow-down" />
                </span>
                <el-dropdown-menu slot="dropdown">
                  <el-dropdown-item
                    :command="item.value"
                    v-for="(item, index) in statusList"
                    :key="index"
                  >
                    <span
                      :style="{ color: statusReadableColor(item.statusColor) }"
                      >{{ item.statusName }}</span
                    >
                  </el-dropdown-item>
                </el-dropdown-menu>
              </el-dropdown>
              <span class="iteration-head__period">
                <i class="el-icon-date"></i>
                {{ iterationInfo.startTime | dayFormat }} ~
                {{ iterationInfo.endTime | dayFormat }}
              </span>
            </div>
            <div class="iteration-head__actions">
              <el-button
                size="mini"
                plain
                icon="el-icon-edit"
                @click="editCurrentIteration"
                >编辑</el-button
              >
              <button
                type="button"
                class="member-trigger"
                title="迭代成员管理"
                @click="openMemberDialog"
              >
                <span v-if="visibleMembers.length" class="member-trigger__stack">
                  <i
                    v-for="m in visibleMembers"
                    :key="m.userId"
                    class="member-trigger__avatar"
                    >{{ memberInitial(m) }}</i
                  >
                </span>
                <i v-else class="el-icon-user member-trigger__icon" />
                <span class="member-trigger__label">迭代成员</span>
                <span v-if="members.length" class="member-trigger__count">{{
                  members.length
                }}</span>
              </button>
            </div>
          </div>
          <el-tabs
            v-model="activeName"
            class="iteration-tabs"
            :class="{ 'is-board-only': standalone }"
            @tab-click="handleClick"
          >
            <!-- 预览开始 -->
            <el-tab-pane v-if="!standalone" label="概览" name="review">
              <div class="overview">
                <div class="ov-kpis">
                  <div class="ov-kpi is-clickable" @click="switchTab('demand')">
                    <div class="ov-kpi__head">
                      <span class="ov-kpi__title">需求进展</span>
                      <i class="el-icon-right ov-kpi__arrow" />
                    </div>
                    <div
                      class="ov-kpi__value"
                      :class="{ 'is-empty': !demandTotal }"
                    >
                      <template v-if="demandTotal"
                        >{{ demandPercent
                        }}<span class="ov-kpi__unit">%</span></template
                      >
                      <template v-else>—</template>
                    </div>
                    <div class="ov-kpi__sub">
                      {{
                        demandTotal
                          ? '已完成 ' +
                            demandCounts.complete +
                            ' / 共 ' +
                            demandTotal
                          : '暂无关联需求'
                      }}
                    </div>
                    <div v-if="demandTotal" class="ov-kpi__foot">
                      进行中 {{ demandCounts.process }} · 未开始
                      {{ demandCounts.noStart }}
                    </div>
                    <div v-if="demandTotal" class="ov-kpi__track">
                      <i
                        class="ov-kpi__fill is-brand"
                        :style="{ width: demandPercent + '%' }"
                      />
                    </div>
                  </div>

                  <div class="ov-kpi is-clickable" @click="switchTab('bug')">
                    <div class="ov-kpi__head">
                      <span class="ov-kpi__title">缺陷情况</span>
                      <i class="el-icon-right ov-kpi__arrow" />
                    </div>
                    <div class="ov-kpi__value" :class="bugValueClass">
                      <template v-if="bugTotal">{{ bugOpen }}</template>
                      <template v-else>—</template>
                    </div>
                    <div class="ov-kpi__sub">
                      {{
                        bugTotal
                          ? '未关闭 ' + bugOpen + ' / 共 ' + bugTotal
                          : '暂无关联缺陷'
                      }}
                    </div>
                    <div v-if="bugTotal" class="ov-kpi__foot">
                      已关闭 {{ bugCounts.complete }}
                    </div>
                    <div v-if="bugTotal" class="ov-kpi__track">
                      <i
                        class="ov-kpi__fill is-success"
                        :style="{ width: bugClosedPercent + '%' }"
                      />
                    </div>
                  </div>

                  <div class="ov-kpi">
                    <div class="ov-kpi__head">
                      <span class="ov-kpi__title">时间进度</span>
                    </div>
                    <div
                      class="ov-kpi__value"
                      :class="{
                        'is-empty': timeMeta.value === null,
                        'is-danger':
                          timeMeta.tone === 'is-danger' &&
                          timeMeta.value !== null,
                        'is-warning':
                          timeMeta.tone === 'is-warning' &&
                          timeMeta.value !== null,
                      }"
                    >
                      <template v-if="timeMeta.value !== null">
                        {{ timeMeta.value
                        }}<span class="ov-kpi__unit">{{ timeMeta.unit }}</span>
                      </template>
                      <template v-else>—</template>
                    </div>
                    <div class="ov-kpi__sub">{{ timeMeta.sub }}</div>
                    <div v-if="timeMeta.foot" class="ov-kpi__foot">
                      {{ timeMeta.foot }}
                    </div>
                    <div class="ov-kpi__track">
                      <i
                        class="ov-kpi__fill"
                        :class="timeMeta.tone"
                        :style="{ width: timeMeta.percent + '%' }"
                      />
                    </div>
                  </div>

                  <div class="ov-kpi">
                    <div class="ov-kpi__head">
                      <span class="ov-kpi__title">总工时</span>
                    </div>
                    <div class="ov-kpi__value">
                      {{ workloadValue
                      }}<span class="ov-kpi__unit">人/日</span>
                    </div>
                    <div class="ov-kpi__sub">
                      投入成员 {{ members.length }} 人
                    </div>
                  </div>
                </div>

                <div v-if="risks.length" class="ov-risk">
                  <i class="el-icon-warning-outline ov-risk__icon" />
                  <div class="ov-risk__list">
                    <span
                      v-for="(r, i) in risks"
                      :key="i"
                      class="ov-risk__item"
                      :class="{
                        'is-link': !!r.tab,
                        'is-danger': r.tone === 'danger',
                      }"
                      @click="r.tab && switchTab(r.tab)"
                    >
                      {{ r.text }}
                      <i v-if="r.tab" class="el-icon-right" />
                    </span>
                  </div>
                </div>

                <div class="ov-grid">
                  <div class="ov-col ov-col--main">
                    <data-card title="进展分布" subtitle="按看板列聚合需求与缺陷">
                      <div class="dist">
                        <div class="dist__group">
                          <div class="dist__head">
                            <span class="dist__name">需求</span>
                            <span class="dist__total"
                              >共 {{ demandTotal }} 条</span
                            >
                            <el-button
                              class="dist__link"
                              type="text"
                              size="mini"
                              @click="switchTab('demand')"
                              >查看需求</el-button
                            >
                          </div>
                          <template v-if="demandTotal">
                            <div
                              class="dist__row"
                              v-for="item in demandBucketList"
                              :key="item.key"
                            >
                              <span class="dist__label">
                                <i
                                  class="dist__dot"
                                  :style="{ backgroundColor: item.color }"
                                />
                                {{ item.name }}
                              </span>
                              <span class="dist__track">
                                <i
                                  class="dist__fill"
                                  :style="{
                                    width: percentWidth(
                                      item.count,
                                      demandTotal
                                    ),
                                    backgroundColor: item.color,
                                  }"
                                />
                              </span>
                              <span class="dist__num">{{ item.count }}</span>
                            </div>
                          </template>
                          <div v-else class="dist__empty">
                            本迭代还没有关联需求
                          </div>
                        </div>
                        <div class="dist__group">
                          <div class="dist__head">
                            <span class="dist__name">缺陷</span>
                            <span class="dist__total"
                              >共 {{ bugTotal }} 条</span
                            >
                            <el-button
                              class="dist__link"
                              type="text"
                              size="mini"
                              @click="switchTab('bug')"
                              >查看缺陷</el-button
                            >
                          </div>
                          <template v-if="bugTotal">
                            <div
                              class="dist__row"
                              v-for="item in bugBucketList"
                              :key="item.key"
                            >
                              <span class="dist__label">
                                <i
                                  class="dist__dot"
                                  :style="{ backgroundColor: item.color }"
                                />
                                {{ item.name }}
                              </span>
                              <span class="dist__track">
                                <i
                                  class="dist__fill"
                                  :style="{
                                    width: percentWidth(item.count, bugTotal),
                                    backgroundColor: item.color,
                                  }"
                                />
                              </span>
                              <span class="dist__num">{{ item.count }}</span>
                            </div>
                          </template>
                          <div v-else class="dist__empty">
                            本迭代还没有关联缺陷
                          </div>
                        </div>
                      </div>
                    </data-card>

                    <data-card
                      title="迭代动态"
                      :subtitle="comments.length ? comments.length + ' 条' : ''"
                    >
                      <template #actions>
                        <button
                          type="button"
                          class="cmt-overview-btn"
                          title="连贯查看全部聊天记录"
                          @click="openCommentOverview"
                        >
                          <i class="el-icon-chat-dot-round" />
                          评论速览
                        </button>
                      </template>
                      <!-- 评论输入放在列表上方，评论多时不用滚到底部 -->
                      <div class="cmt-editor">
                        <el-input
                          type="textarea"
                          :autosize="{ minRows: 2, maxRows: 6 }"
                          placeholder="写一条迭代备注……"
                          v-model="commentMsg"
                        />
                        <div class="cmt-editor__foot">
                          <el-button
                            size="mini"
                            type="primary"
                            :disabled="!commentMsg.trim()"
                            @click="addComment"
                            >发表评论</el-button
                          >
                        </div>
                      </div>
                      <div class="cmt-list">
                        <div
                          class="cmt"
                          v-for="(item, index) in comments"
                          :key="index"
                        >
                          <span class="cmt__avatar">{{
                            (item.userName || '?').charAt(0)
                          }}</span>
                          <div class="cmt__body">
                            <div class="cmt__meta">
                              <span class="cmt__name">{{
                                item.userName || '匿名'
                              }}</span>
                              <span class="cmt__time">{{
                                item.createTime | dateFormat
                              }}</span>
                            </div>
                            <div class="cmt__text">{{ item.comment }}</div>
                          </div>
                        </div>
                        <div v-if="!comments.length" class="cmt-empty">
                          还没有讨论，写下第一条迭代备注
                        </div>
                      </div>
                    </data-card>
                  </div>

                  <div class="ov-col ov-col--side">
                    <data-card title="迭代信息">
                      <div class="info-section">
                        <div class="info-label">描述</div>
                        <div
                          class="info-desc"
                          :class="{ 'is-empty': !iterationInfo.description }"
                        >
                          {{ iterationInfo.description || '暂无迭代描述' }}
                        </div>
                      </div>
                      <div class="info-section">
                        <div class="info-label">成员</div>
                        <div class="info-members">
                          <span
                            v-for="m in members"
                            :key="m.userId"
                            class="info-member"
                          >
                            <i class="info-member__avatar">{{
                              memberInitial(m)
                            }}</i>
                            <span class="info-member__name">{{
                              memberName(m)
                            }}</span>
                          </span>
                          <span v-if="!members.length" class="info-empty"
                            >暂无成员</span
                          >
                        </div>
                      </div>
                      <div class="info-section info-section--id">
                        <span class="info-label">迭代 ID</span>
                        <span class="info-id" :title="iterationInfo.iterationId"
                          >{{ iterationInfo.iterationId }}</span
                        >
                        <el-tooltip content="复制迭代 ID" placement="top">
                          <i
                            class="el-icon-document-copy info-id__copy"
                            @click="copyIterationId"
                          />
                        </el-tooltip>
                      </div>
                    </data-card>
                  </div>
                </div>
              </div>
            </el-tab-pane>
            <!-- 预览结束 -->
            <!-- 需求列表开始 -->
            <el-tab-pane v-if="!standalone" label="需求" name="demand">
              <iterationDemand
                :iteration="iterationInfo.iterationId"
              ></iterationDemand>
            </el-tab-pane>
            <!-- 需求列表结束 -->
            <!-- 缺陷列表开始 -->
            <el-tab-pane v-if="!standalone" label="缺陷" name="bug">
              <iterationBug
                :iteration="iterationInfo.iterationId"
              ></iterationBug>
            </el-tab-pane>
            <!-- 缺陷列表结束 -->
            <!-- 看板开始 -->
            <el-tab-pane label="看板" name="card">
              <div
                class="board"
                :class="{
                  'is-expanded': boardExpanded,
                  'is-standalone': standalone,
                }"
              >
                <div class="board-bar">
                  <div class="board-bar__left">
                    <span
                      v-if="standalone && iterationInfo"
                      class="board-bar__iter"
                      :title="iterationInfo.name"
                    >
                      {{ iterationInfo.name }}
                    </span>
                    <div class="board-type">
                      <button
                        type="button"
                        class="board-type__btn"
                        :class="{ 'is-active': cardType === 'demand' }"
                        @click="switchCardType('demand')"
                      >
                        需求
                      </button>
                      <button
                        type="button"
                        class="board-type__btn"
                        :class="{ 'is-active': cardType === 'bug' }"
                        @click="switchCardType('bug')"
                      >
                        缺陷
                      </button>
                    </div>
                    <span v-if="!cardLoading" class="board-bar__count">
                      <template v-if="hasBoardFilter && cardRawRows.length">
                        筛选后 {{ cardTotal }} / {{ cardRawRows.length }} 项
                      </template>
                      <template v-else>共 {{ cardTotal }} 项</template>
                    </span>
                    <span class="board-bar__hint">
                      <i class="el-icon-rank" />
                      拖拽卡片可修改状态，点击卡片查看详情
                    </span>
                  </div>
                  <div class="board-bar__tools">
                    <el-input
                      v-model="boardKeyword"
                      class="board-search"
                      size="mini"
                      clearable
                      prefix-icon="el-icon-search"
                      placeholder="搜索名称 / ID"
                    />
                    <el-select
                      v-model="boardOwner"
                      class="board-owner"
                      size="mini"
                      clearable
                      placeholder="负责人"
                    >
                      <el-option
                        v-if="currentUserId || currentUserName"
                        label="我负责的"
                        value="__me__"
                      />
                      <el-option
                        v-for="m in members"
                        :key="m.userId"
                        :label="memberName(m)"
                        :value="m.userId"
                      />
                    </el-select>
                    <el-select
                      v-model="boardSort"
                      class="board-sort"
                      size="mini"
                    >
                      <el-option label="默认排序" value="default" />
                      <el-option label="优先级优先" value="level" />
                      <el-option label="截止日期优先" value="due" />
                    </el-select>
                    <template v-if="!standalone">
                      <button
                        type="button"
                        class="board-tool"
                        :class="{ 'is-active': boardExpanded }"
                        :title="boardExpanded ? '退出全屏' : '全屏看板'"
                        @click="toggleBoardExpanded"
                      >
                        <i
                          :class="
                            boardExpanded
                              ? 'el-icon-close'
                              : 'el-icon-full-screen'
                          "
                        />
                        {{ boardExpanded ? '退出全屏' : '全屏' }}
                      </button>
                      <button
                        type="button"
                        class="board-tool"
                        title="在新标签页打开看板"
                        @click="openBoardWindow"
                      >
                        <i class="el-icon-top-right" />
                        新标签页
                      </button>
                    </template>
                    <el-tooltip content="刷新看板" placement="top">
                      <button
                        type="button"
                        class="board-refresh"
                        :class="{ 'is-loading': cardLoading }"
                        title="刷新看板"
                        @click="loadCard()"
                      >
                        <i class="el-icon-refresh" />
                      </button>
                    </el-tooltip>
                  </div>
                </div>

                <!-- 首次加载 -->
                <div v-if="cardLoading && !cardTotal" class="board-state">
                  <i class="el-icon-loading board-state__icon" />
                  <div class="board-state__title">正在加载看板…</div>
                </div>

                <!-- 加载失败 -->
                <div
                  v-else-if="cardLoadError && !cardTotal"
                  class="board-state"
                >
                  <div class="board-state__icon">
                    <i class="el-icon-warning-outline" />
                  </div>
                  <div class="board-state__title">看板数据加载失败</div>
                  <div class="board-state__desc">请检查网络后重试</div>
                  <el-button size="small" plain @click="loadCard()">
                    重新加载
                  </el-button>
                </div>

                <!-- 空态：筛选无结果 / 当前类型没有任何工作项 -->
                <div v-else-if="!cardTotal" class="board-state">
                  <template v-if="hasBoardFilter && cardRawRows.length">
                    <div class="board-state__icon">
                      <i class="el-icon-search" />
                    </div>
                    <div class="board-state__title">没有符合筛选条件的工作项</div>
                    <div class="board-state__desc">
                      换个关键词或负责人试试
                    </div>
                    <el-button size="small" plain @click="clearBoardFilters">
                      清除筛选
                    </el-button>
                  </template>
                  <template v-else>
                    <div class="board-state__icon">
                      <i
                        :class="
                          cardType === 'bug'
                            ? 'el-icon-warning-outline'
                            : 'el-icon-document'
                        "
                      />
                    </div>
                    <div class="board-state__title">
                      {{
                        cardType === 'bug'
                          ? '本迭代还没有关联缺陷'
                          : '本迭代还没有关联需求'
                      }}
                    </div>
                    <div class="board-state__desc">
                      在看板里可以按状态推进工作项，先创建一个工作项或去对应页签关联
                    </div>
                    <div class="board-state__actions">
                      <el-button
                        size="small"
                        type="primary"
                        plain
                        :disabled="!boardSpaceId"
                        @click="openBoardCreate"
                      >
                        新建{{ cardType === 'bug' ? '缺陷' : '需求' }}
                      </el-button>
                      <el-button size="small" plain @click="switchTab(cardType)" v-if="!standalone">
                        去「{{ cardType === 'bug' ? '缺陷' : '需求' }}」查看
                      </el-button>
                    </div>
                  </template>
                </div>

                <!-- 真实状态列，横向滚动 -->
                <div v-else ref="boardScroll" class="board-scroll">
                  <div class="board-cols">
                    <section
                      v-for="col in cardColumns"
                      :key="col.key"
                      class="board-col"
                      :class="{ 'is-terminal': col.terminal }"
                    >
                      <header class="board-col__head">
                        <i
                          class="board-col__dot"
                          :style="{ backgroundColor: col.dotColor }"
                        />
                        <span class="board-col__name">{{ col.statusName }}</span>
                        <span class="board-col__count">{{ col.data.length }}</span>
                        <span
                          v-if="col.terminal"
                          class="board-col__lock"
                          title="终态列，已完结的条目不可拖出"
                        >
                          <i class="el-icon-lock" />
                        </span>
                        <button
                          v-else
                          type="button"
                          class="board-col__add"
                          :title="cardType === 'bug' ? '新建缺陷' : '新建需求'"
                          @click="openBoardCreate"
                        >
                          <i class="el-icon-plus" />
                        </button>
                      </header>
                      <div class="board-col__body">
                        <draggable
                          class="board-col__drag"
                          :list="col.data"
                          :group="cardDragGroup(col)"
                          :sort="false"
                          :scroll="false"
                          :animation="160"
                          ghost-class="kcard--ghost"
                          :move="onCardDragMove"
                          @start="onCardDragStart"
                          @end="onCardDragEnd"
                          @change="onCardDragChange(col, $event)"
                        >
                          <div
                            v-for="it in col.data"
                            :key="it.id"
                            class="kcard"
                            :class="{ 'is-updating': it.updating }"
                            @click="openCardDetail(it)"
                          >
                            <div class="kcard__head">
                              <span
                                class="kcard__type"
                                :class="{ 'is-bug': it.type === 2 }"
                                >{{ it.type === 2 ? 'B' : 'S' }}</span
                              >
                              <span class="kcard__id">{{ it.id }}</span>
                              <span
                                v-if="it.level"
                                class="kcard__level"
                                :class="'is-l' + it.level"
                                :title="'优先级：' + levelText(it.level)"
                                >{{ levelText(it.level) }}</span
                              >
                              <i
                                v-if="it.updating"
                                class="el-icon-loading kcard__saving"
                              />
                            </div>
                            <div class="kcard__title" :title="it.name">
                              {{ it.name }}
                            </div>
                            <div
                              v-if="it.ownerName || it.expectTime"
                              class="kcard__meta"
                            >
                              <span v-if="it.ownerName" class="kcard__owner">
                                <i class="kcard__avatar">{{
                                  ownerInitial(it.ownerName)
                                }}</i>
                                <span class="kcard__owner-name">{{
                                  it.ownerName
                                }}</span>
                              </span>
                              <span
                                v-if="it.expectTime"
                                class="kcard__date"
                                :class="{ 'is-overdue': it.overdue }"
                              >
                                <i class="el-icon-date" />
                                {{ it.expectTime | dayFormat }}
                                <em v-if="it.overdue">逾期</em>
                              </span>
                            </div>
                            <div
                              v-if="it.tags.length || !col.terminal"
                              class="kcard__tags"
                              @click.stop
                            >
                              <i
                                v-for="tag in it.tags.slice(0, 2)"
                                :key="tag"
                                class="card-tag"
                                :style="tagStyle(tag, it.type)"
                                :title="tagText(tag, it.type)"
                                >{{ tagText(tag, it.type) }}</i
                              >
                              <span v-if="it.tags.length > 2" class="kcard__more"
                                >+{{ it.tags.length - 2 }}</span
                              >
                              <el-popover
                                v-if="!col.terminal"
                                placement="bottom-start"
                                width="220"
                                trigger="click"
                                v-model="it.showPop"
                              >
                                <div class="tag-picker">
                                  <div class="tag-picker__list">
                                    <div
                                      v-for="tag in tagOptionsOf(it.type)"
                                      :key="tag.name"
                                      class="tag-picker__item"
                                      :class="{
                                        'is-used': it.tags.indexOf(tag.name) > -1,
                                      }"
                                      @click="addCardTag(it, tag.name)"
                                    >
                                      <i
                                        v-if="tag.color"
                                        class="tag-picker__dot"
                                        :style="{
                                          backgroundColor: statusReadableColor(
                                            tag.color
                                          ),
                                        }"
                                      />
                                      {{ tag.name }}
                                    </div>
                                  </div>
                                  <el-input
                                    v-model="it.tagInput"
                                    size="mini"
                                    maxlength="12"
                                    placeholder="自定义标签，回车添加"
                                    @keyup.enter.native="addCardTag(it, it.tagInput)"
                                  />
                                </div>
                                <span
                                  slot="reference"
                                  class="card-tag card-tag--add"
                                  title="添加标签"
                                  >+</span
                                >
                              </el-popover>
                            </div>
                          </div>
                        </draggable>
                        <div v-if="!col.data.length" class="board-col__empty">
                          暂无{{ cardType === 'bug' ? '缺陷' : '需求' }}
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            </el-tab-pane>
            <!-- 看板结束 -->
          </el-tabs>
        </div>
      </el-main>
      <!-- 右侧内容结束 -->
    </el-container>
    <!-- 创建迭代开始 -->
    <el-dialog
      title="迭代"
      :visible.sync="showIteration"
      width="40%"
      :close-on-click-modal="false"
      :before-close="closeIteration"
    >
      <el-form
        :model="iterationForm"
        ref="iterationForm"
        :rules="iterationRule"
        label-width="80px"
        size="mini"
      >
        <el-form-item label="迭代名称" prop="name">
          <el-input v-model="iterationForm.name" placeholder="请输入迭代名称" />
        </el-form-item>
        <el-form-item
          label="迭代周期"
          prop="selectedDate"
          :rules="[
            {
              required: true,
              message: '迭代执行时间点不能为空',
              trigger: 'select',
            },
          ]"
        >
          <el-date-picker
            v-model="iterationForm.selectedDate"
            type="daterange"
            value-format="timestamp"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          >
          </el-date-picker>
        </el-form-item>
        <el-form-item label="迭代描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 5, maxRows: 10 }"
            v-model="iterationForm.description"
            placeholder="请输入迭代描述"
          />
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button size="mini" @click="closeIteration">取 消</el-button>
        <el-button
          size="mini"
          type="primary"
          @click="submitIteration('iterationForm')"
          >确 定</el-button
        >
      </span>
    </el-dialog>
    <!-- 创建迭代结束 -->
    <!-- 成员管理开始 -->
    <el-dialog
      title="迭代成员管理"
      :visible.sync="memberDialog"
      width="460px"
      append-to-body
    >
      <div class="member-panel">
        <div class="member-panel__head">
          <span>共 {{ members.length }} 位成员</span>
          <em>{{ iterationInfo ? iterationInfo.name : '' }}</em>
        </div>
        <div class="member-panel__add">
          <p class="member-panel__add-title">添加成员</p>
          <el-select
            v-model="addingUserId"
            size="small"
            filterable
            remote
            clearable
            :remote-method="searchUser"
            :loading="userLoading"
            placeholder="搜索用户名 / 昵称后添加"
            style="width: 100%"
            @change="addMember"
          >
            <el-option
              v-for="u in userOptions"
              :key="u.userId"
              :label="memberName(u)"
              :value="u.userId"
            >
              <span class="member-option">
                <i class="member-option__avatar">{{ memberInitial(u) }}</i>
                <span class="member-option__name">{{ memberName(u) }}</span>
                <span class="member-option__id">{{ u.userId }}</span>
              </span>
            </el-option>
          </el-select>
        </div>
        <ul v-if="members.length" class="member-panel__list">
          <li v-for="m in members" :key="m.userId" class="member-item">
            <span class="member-item__avatar">{{ memberInitial(m) }}</span>
            <span class="member-item__name">{{ memberName(m) }}</span>
            <span
              v-if="isIterationCreator(m)"
              class="member-item__badge"
              title="迭代创建者，不可被移出迭代"
              >创建人</span
            >
            <span class="member-item__id">{{ m.userId }}</span>
            <el-button
              class="member-item__remove"
              type="text"
              size="mini"
              :loading="removingUserId === m.userId"
              :disabled="isIterationCreator(m) || members.length <= 1"
              :title="
                isIterationCreator(m)
                  ? '迭代创建者，不可被移出迭代'
                  : members.length <= 1
                  ? '迭代至少保留一位成员'
                  : '移出成员'
              "
              @click="deleteMember(m.userId)"
              >移出</el-button
            >
          </li>
        </ul>
        <p v-else class="member-panel__empty">
          这个迭代还没有成员，在上方搜索用户后添加
        </p>
      </div>
      <span slot="footer">
        <el-button size="small" @click="memberDialog = false">关 闭</el-button>
      </span>
    </el-dialog>
    <!-- 成员管理结束 -->
    <!-- 完成迭代校验：展示待解决的需求与缺陷 -->
    <el-dialog
      title="无法完成迭代"
      :visible.sync="unfinishedDialog"
      width="720px"
      append-to-body
    >
      <div class="unfinished-panel">
        <div class="unfinished-panel__tip">
          <i class="el-icon-warning-outline" />
          <span>
            迭代「{{ unfinishedIterationName }}」下还有
            <em>{{ unfinishedSummary }}</em>
            未进入终态，请全部解决后再将迭代切换为已完成。
          </span>
        </div>
        <div
          v-for="group in unfinishedGroups"
          :key="group.type"
          class="unfinished-group"
        >
          <div class="unfinished-group__head">
            <span class="unfinished-group__title">{{ group.title }}</span>
            <span class="unfinished-group__count">{{ group.items.length }}</span>
          </div>
          <div class="unfinished-list">
            <div class="unfinished-list__head">
              <span>编号</span>
              <span>名称</span>
              <span>处理人</span>
              <span>状态</span>
              <span>操作</span>
            </div>
            <ul class="unfinished-list__body">
              <li
                v-for="item in group.items"
                :key="item.id"
                class="unfinished-item"
              >
                <span class="unfinished-item__id-cell">
                  <span class="unfinished-item__id" :title="item.id">{{
                    item.id
                  }}</span>
                  <el-tooltip effect="dark" content="复制编号" placement="top">
                    <i
                      class="unfinished-item__copy el-icon-document-copy"
                      @click.stop="copyText(item.id)"
                    />
                  </el-tooltip>
                </span>
                <span class="unfinished-item__name" :title="item.name">{{
                  item.name
                }}</span>
                <span
                  class="unfinished-item__owner"
                  :title="item.ownerName"
                  >{{ item.ownerName || '-' }}</span
                >
                <span
                  class="status-pill unfinished-item__status"
                  :style="item.statusStyle"
                  >{{ item.statusName }}</span
                >
                <el-button
                  type="text"
                  size="mini"
                  class="unfinished-item__action"
                  @click="viewUnfinishedItem(group.type, item)"
                  >查看</el-button
                >
              </li>
            </ul>
          </div>
        </div>
      </div>
      <span slot="footer">
        <el-button size="small" @click="unfinishedDialog = false"
          >知道了</el-button
        >
      </span>
    </el-dialog>
    <!-- 看板卡片详情：点击卡片打开，复用现有需求 / 缺陷详情 -->
    <el-dialog
      :visible.sync="showDemandDetail"
      width="88%"
      top="5vh"
      class="wd-dialog-plain"
      :show-close="false"
      append-to-body
      @close="onBoardDetailClosed"
    >
      <detail
        v-if="showDemandDetail"
        :demand="demandDetailId"
        @close="showDemandDetail = false"
        @updated="onBoardDetailUpdated"
        @deleted="onBoardDemandDeleted"
      />
    </el-dialog>
    <el-dialog
      :visible.sync="showBugDetail"
      width="90%"
      top="5vh"
      class="wd-dialog-plain wd-dialog-bug"
      append-to-body
      @close="onBoardDetailClosed"
    >
      <bug-detail
        v-if="showBugDetail"
        :bug="bugDetailId"
        :edit="false"
        :space="spaceId"
        :iteration="iterationInfo ? iterationInfo.iterationId : ''"
        @cancel="showBugDetail = false"
        @updated="onBoardDetailUpdated"
      />
    </el-dialog>
    <!-- 看板快速新建：需求 / 缺陷表单自动带上当前迭代 -->
    <el-dialog
      :visible.sync="showBoardCreate"
      width="880px"
      :close-on-click-modal="false"
      append-to-body
      class="board-create-dialog"
    >
      <div slot="title" class="board-create-dialog__head">
        <span class="board-create-dialog__title">
          新建{{ cardType === 'bug' ? '缺陷' : '需求' }}
        </span>
        <span class="board-create-dialog__sub">
          创建后自动关联到当前迭代
        </span>
      </div>
      <demand-create
        v-if="showBoardCreate && cardType === 'demand'"
        :space="boardSpaceId"
        :iteration="iterationInfo ? iterationInfo.iterationId : ''"
        :disabled="!boardSpaceId"
        @created="onBoardCreated"
        @cancel="showBoardCreate = false"
      />
      <bug-detail
        v-else-if="showBoardCreate"
        :edit="false"
        :space="boardSpaceId"
        :iteration="iterationInfo ? iterationInfo.iterationId : ''"
        :disabled="!boardSpaceId"
        @cancel="onBoardCreated"
      />
    </el-dialog>
    <!-- 评论速览：右侧抽屉按时间顺序连贯展示全部聊天记录 -->
    <el-drawer
      :visible.sync="commentOverviewVisible"
      size="540px"
      direction="rtl"
      :with-header="false"
      append-to-body
      class="cmt-overview-drawer"
      @opened="onCommentOverviewOpened"
    >
      <div class="cmo">
        <div class="cmo__head">
          <div class="cmo__head-main">
            <span class="cmo__title">评论速览</span>
            <span v-if="iterationInfo" class="cmo__sub">{{
              iterationInfo.name
            }}</span>
          </div>
          <div class="cmo__head-actions">
            <span class="cmo__count">
              {{
                commentOverviewLoading
                  ? '加载中…'
                  : commentOverviewList.length + ' 条'
              }}
            </span>
            <button
              type="button"
              class="cmo__icon-btn"
              :class="{ 'is-loading': commentOverviewLoading }"
              title="刷新聊天记录"
              @click="loadCommentOverview()"
            >
              <i class="el-icon-refresh" />
            </button>
            <button
              type="button"
              class="cmo__icon-btn"
              title="关闭"
              @click="commentOverviewVisible = false"
            >
              <i class="el-icon-close" />
            </button>
          </div>
        </div>
        <div ref="commentOverviewBody" class="cmo__body">
          <div
            v-if="commentOverviewLoading && !commentThread.length"
            class="cmo__state"
          >
            <i class="el-icon-loading cmo__state-icon" />
            <span>正在加载全部聊天记录…</span>
          </div>
          <div
            v-else-if="commentOverviewError && !commentThread.length"
            class="cmo__state"
          >
            <i class="el-icon-warning-outline cmo__state-icon" />
            <span>聊天记录加载失败，请重试</span>
            <el-button size="mini" plain @click="loadCommentOverview()">
              重新加载
            </el-button>
          </div>
          <div v-else-if="!commentThread.length" class="cmo__state">
            <i class="el-icon-chat-dot-round cmo__state-icon" />
            <span>还没有聊天记录，发一条消息开始交流吧</span>
          </div>
          <template v-else>
            <div v-if="commentOverviewLoading" class="cmo__refreshing">
              <i class="el-icon-loading" /> 正在刷新…
            </div>
            <div
              v-for="msg in commentThread"
              :key="msg.key"
              class="cmo__entry"
            >
              <div v-if="msg.divider" class="cmo__divider">
                <span>{{ msg.divider }}</span>
              </div>
              <div
                class="cmo__msg"
                :class="{ 'is-self': msg.self, 'is-continued': msg.continued }"
              >
                <span
                  class="cmo__avatar"
                  :class="{ 'is-hidden': msg.continued }"
                  >{{ msg.initial }}</span
                >
                <div class="cmo__msg-main">
                  <div v-if="msg.showMeta" class="cmo__meta">
                    <span class="cmo__name">{{ msg.name }}</span>
                  </div>
                  <div class="cmo__bubble">{{ msg.text }}</div>
                </div>
              </div>
            </div>
          </template>
        </div>
        <div class="cmo__composer">
          <el-input
            v-model="commentOverviewMsg"
            type="textarea"
            :autosize="{ minRows: 1, maxRows: 4 }"
            resize="none"
            placeholder="写一条迭代备注……（Ctrl + Enter 发送）"
            @keydown.native="onCommentOverviewKeydown"
          />
          <el-button
            class="cmo__send"
            type="primary"
            size="small"
            :loading="commentOverviewSubmitting"
            :disabled="!commentOverviewMsg.trim()"
            @click="submitCommentOverview"
            >发送</el-button
          >
        </div>
      </div>
    </el-drawer>
  </div>
</template>
<script>
import iterationDemand from '../demand/demand.vue'
import iterationBug from '../demand/bug.vue'
import detail from './detail.vue'
import bugDetail from './bug-detail.vue'
import demandCreate from './demand-create.vue'
import draggable from 'vuedraggable'
import iterationApi from '../../http/Iteration'
import TextView from '../../components/text-view.vue'
import DataCard from '../../components/data-card.vue'
import CommentApi from '../../http/Comment'
import DemandApi from '../../http/DemandApi'
import BugApi from '../../http/BugApi'
import userApi from '../../http/User'
import {
  parseTags,
  joinTags,
  normalizeTag,
  tagOptions,
  tagLabel,
  tagColor,
  statusPillStyle,
  statusReadableColor,
  DEFAULT_DEMAND_TAGS,
  DEFAULT_BUG_TAGS,
} from '../../lib/tag'
// 状态字典接口异常时的兜底，与后端 business_status 种子一致；operateType>=2 表示终态
const FALLBACK_DEMAND_STATUSES = [
  { value: 1, statusName: '待接受', sort: 1, operateType: 1 },
  { value: 2, statusName: '已接受', sort: 2, operateType: 1 },
  { value: 3, statusName: '研发中', sort: 3, operateType: 1 },
  { value: 4, statusName: '待验收', sort: 4, operateType: 1 },
  { value: 5, statusName: '已发布', sort: 5, operateType: 1 },
  { value: 6, statusName: '已拒绝', sort: 8, operateType: 3 },
  { value: 7, statusName: '验收未通过', sort: 6, operateType: 1 },
  { value: 8, statusName: '已验收', sort: 7, operateType: 2 },
]
const FALLBACK_BUG_STATUSES = [
  { value: 1, statusName: '待处理', sort: 1, operateType: 1 },
  { value: 2, statusName: '处理中', sort: 2, operateType: 1 },
  { value: 3, statusName: '待验证', sort: 3, operateType: 1 },
  { value: 4, statusName: '已拒绝', sort: 4, operateType: 1 },
  { value: 5, statusName: '测试通过', sort: 5, operateType: 1 },
  { value: 6, statusName: '已发布', sort: 6, operateType: 2 },
]
export default {
  props: {
    space: {
      type: String,
      default: '',
    },
    // 从需求详情跳转过来时，指定要直接打开的迭代
    initialIteration: {
      type: String,
      default: '',
    },
    // 独立看板页：只展示看板，不显示侧边栏、页头与页签栏
    standalone: {
      type: Boolean,
      default: false,
    },
    // 独立看板页从 query 透传的初始展示类型
    initialCardType: {
      type: String,
      default: '',
    },
  },
  components: {
    iterationDemand,
    iterationBug,
    detail,
    bugDetail,
    demandCreate,
    draggable,
    TextView,
    DataCard,
  },
  watch: {
    space: {
      handler(val) {
        this.spaceId = val
        this.getIterationList()
      },
      immediate: true,
    },
    initialIteration() {
      this.openInitialIteration()
    },
    boardKeyword() {
      this.applyBoardView()
    },
    boardOwner() {
      this.applyBoardView()
    },
    boardSort() {
      this.applyBoardView()
    },
  },
  data() {
    return {
      // 看板当前展示类型：'demand' | 'bug'，切回看板页签时保留上次选择
      cardType: this.initialCardType === 'bug' ? 'bug' : 'demand',
      cardColumns: [],
      // 当前类型未经筛选的完整卡片，筛选 / 排序只改变 cardColumns 视图
      cardRawRows: [],
      cardLoading: false,
      cardLoadError: false,
      cardDragOldIndex: null,
      cardJustDragged: false,
      boardKeyword: '',
      boardOwner: '',
      boardSort: 'default',
      currentUserId: '',
      currentUserName: '',
      boardExpanded: false,
      boardPageLoading: this.standalone,
      boardDragging: false,
      boardDragX: null,
      boardDragY: null,
      boardAutoRaf: null,
      boardOnDragOver: null,
      boardOnDragEnd: null,
      showBoardCreate: false,
      showDemandDetail: false,
      demandDetailId: '',
      showBugDetail: false,
      bugDetailId: '',
      commentMsg: '',
      comments: [],
      commentOverviewVisible: false,
      commentOverviewLoading: false,
      commentOverviewError: false,
      commentOverviewList: [],
      commentOverviewMsg: '',
      commentOverviewSubmitting: false,
      statistic: {},
      iterationInfo: null,
      demandList: [],
      bugList: [],
      memberDialog: false,
      addingUserId: '',
      userOptions: [],
      userLoading: false,
      removingUserId: '',
      isEditIteration: false,
      iterationRule: {
        name: [
          { required: true, message: '请输入迭代名称', trigger: 'blur' },
          { min: 4, message: '迭代名称最少4个字符', trigger: 'blur' },
          { max: 50, message: '迭代名称最多50个字符', trigger: 'blur' },
        ],
        description: [
          { max: 256, message: '迭代描述最多个256字符', trigger: 'blur' },
        ],
      },
      iterationList: [],
      iterationForm: {},
      showIteration: false,
      selectedDate: [],
      spaceId: '',
      showIndex: '',
      selectSpacce: '',
      detailWidth: 250,
      isCollapse: false,
      activeName: this.standalone ? 'card' : 'review',
      demandTagList: [],
      bugTagList: [],
      demandStatusList: [],
      bugStatusList: [],
      members: [],
      filterName: '',
      statusList: [],
      // 迭代状态切换请求中（含完成前待解决工作项校验）
      statusUpdating: false,
      unfinishedDialog: false,
      unfinishedIterationName: '',
      unfinishedDemands: [],
      unfinishedBugs: [],
    }
  },
  computed: {
    iterations() {
      return this.iterationList.filter((item) => {
        return item.name.toLowerCase().includes(this.filterName.toLowerCase())
      })
    },
    visibleMembers() {
      return this.members.slice(0, 4)
    },
    demandTotal() {
      return this.demandList.length
    },
    bugTotal() {
      return this.bugList.length
    },
    demandCounts() {
      return this.bucketize(this.demandList, 1)
    },
    bugCounts() {
      return this.bucketize(this.bugList, 2)
    },
    demandPercent() {
      return this.demandTotal
        ? Math.round((this.demandCounts.complete / this.demandTotal) * 100)
        : 0
    },
    bugOpen() {
      return this.bugTotal ? this.bugTotal - this.bugCounts.complete : 0
    },
    bugClosedPercent() {
      return this.bugTotal
        ? Math.round((this.bugCounts.complete / this.bugTotal) * 100)
        : 0
    },
    bugValueClass() {
      if (!this.bugTotal) return 'is-empty'
      return this.bugOpen > 0 ? 'is-danger' : 'is-success'
    },
    demandBucketList() {
      return this.bucketListOf(this.demandCounts)
    },
    bugBucketList() {
      return this.bucketListOf(this.bugCounts)
    },
    workloadValue() {
      const value = this.statistic && this.statistic.workload
      return value === undefined || value === null || value === '' ? 0 : value
    },
    timeMeta() {
      return this.computeTimeMeta()
    },
    risks() {
      return this.computeRisks()
    },
    cardTotal() {
      return this.cardColumns.reduce(
        (sum, col) => sum + (col.data ? col.data.length : 0),
        0
      )
    },
    hasBoardFilter() {
      return !!(String(this.boardKeyword || '').trim() || this.boardOwner)
    },
    boardSpaceId() {
      if (this.spaceId) return this.spaceId
      if (this.space) return this.space
      return (this.$store && this.$store.state.spaceId) || ''
    },
    // 评论速览：按时间正序排成连贯的聊天流，相邻同人消息合并；
    // 时间参考微信：首条 / 跨天 / 间隔超过 5 分钟才在消息流中居中展示一次
    commentThread() {
      const timeGap = 5 * 60 * 1000
      const list = (this.commentOverviewList || []).map((item, index) => ({
        item,
        index,
        ts: this.commentTimeValue(item),
      }))
      list.sort((a, b) => {
        if (a.ts && b.ts && a.ts !== b.ts) return a.ts - b.ts
        if (a.ts && !b.ts) return -1
        if (!a.ts && b.ts) return 1
        return a.index - b.index
      })
      const result = []
      let prevTs = 0
      let prevDay = ''
      let prevSender = ''
      let prevSelf = false
      list.forEach((entry) => {
        const item = entry.item
        const ts = entry.ts
        const day = ts ? this.commentDayText(ts) : ''
        const sender = item.userName || '匿名'
        const self = this.commentIsSelf(item)
        let divider = ''
        if (ts) {
          if (!prevTs || day !== prevDay || ts - prevTs > timeGap) {
            divider = this.commentTimeLabel(ts)
          }
        }
        const continued =
          !divider &&
          !!prevTs &&
          !!ts &&
          ts - prevTs <= timeGap &&
          sender === prevSender &&
          self === prevSelf
        result.push({
          key: `${item.commentId || item.id || 'comment'}-${entry.index}`,
          divider,
          self,
          continued,
          showMeta: !continued,
          initial: sender.charAt(0) || '?',
          name: sender,
          text: item.comment || '',
        })
        if (ts) {
          prevTs = ts
          prevDay = day
        }
        prevSender = sender
        prevSelf = self
      })
      return result
    },
    unfinishedGroups() {
      const groups = []
      if (this.unfinishedDemands.length) {
        groups.push({
          type: 1,
          title: '待解决需求',
          items: this.unfinishedDemands,
        })
      }
      if (this.unfinishedBugs.length) {
        groups.push({
          type: 2,
          title: '待解决缺陷',
          items: this.unfinishedBugs,
        })
      }
      return groups
    },
    unfinishedSummary() {
      const parts = []
      if (this.unfinishedDemands.length) {
        parts.push(`${this.unfinishedDemands.length} 个需求`)
      }
      if (this.unfinishedBugs.length) {
        parts.push(`${this.unfinishedBugs.length} 个缺陷`)
      }
      return parts.join('、')
    },
  },
  methods: {
    // 模板里直接调用，import 的函数不会自动挂到组件实例上
    statusReadableColor,
    isActiveIteration(item) {
      return (
        !!item &&
        !!this.iterationInfo &&
        item.iterationId === this.iterationInfo.iterationId
      )
    },
    loadOverviewData() {
      if (!this.iterationInfo || !this.iterationInfo.iterationId) return
      const iterationId = this.iterationInfo.iterationId
      const isCurrent = () =>
        this.iterationInfo && this.iterationInfo.iterationId === iterationId
      DemandApi.getIterationDemandList(iterationId)
        .then((res) => {
          if (isCurrent()) {
            this.demandList = res.data || []
          }
        })
        .catch(() => {})
      BugApi.getIterationBugs(iterationId)
        .then((res) => {
          if (isCurrent()) {
            this.bugList = res.data || []
          }
        })
        .catch(() => {})
    },
    bucketize(list, type) {
      const counts = { noStart: 0, process: 0, complete: 0 }
      const items = list || []
      items.forEach((item) => {
        const column = this.statusColumnOf(item.status, type)
        if (counts[column] !== undefined) {
          counts[column] += 1
        }
      })
      return counts
    },
    bucketListOf(counts) {
      return [
        {
          key: 'noStart',
          name: '未开始',
          count: counts.noStart,
          color: 'var(--wd-text-3)',
        },
        {
          key: 'process',
          name: '处理中',
          count: counts.process,
          color: 'var(--wd-brand)',
        },
        {
          key: 'complete',
          name: '已完成',
          count: counts.complete,
          color: 'var(--wd-success)',
        },
      ]
    },
    percentWidth(count, total) {
      if (!total) return '0%'
      return Math.round((count / total) * 100) + '%'
    },
    startOfDay(value) {
      if (!value) return null
      const date = new Date(value)
      if (isNaN(date.getTime())) return null
      date.setHours(0, 0, 0, 0)
      return date.getTime()
    },
    dayText(value) {
      const date = new Date(value)
      if (!value || isNaN(date.getTime())) return '-'
      const mm = String(date.getMonth() + 1).padStart(2, '0')
      const dd = String(date.getDate()).padStart(2, '0')
      return `${date.getFullYear()}-${mm}-${dd}`
    },
    computeTimeMeta() {
      const info = this.iterationInfo || {}
      const start = this.startOfDay(info.startTime)
      const end = this.startOfDay(info.endTime)
      const DAY = 86400000
      const result = {
        value: null,
        unit: '',
        sub: '未设置迭代周期',
        foot: '',
        percent: 0,
        tone: 'is-brand',
      }
      if (!start || !end) return result
      const today = this.startOfDay(Date.now())
      const totalDays = Math.max(1, Math.round((end - start) / DAY) + 1)
      if (info.status === 3) {
        return {
          value: null,
          unit: '',
          sub: '迭代已取消',
          foot: `周期共 ${totalDays} 天`,
          percent: 0,
          tone: 'is-muted',
        }
      }
      if (info.status === 4) {
        return {
          value: totalDays,
          unit: '天',
          sub: '迭代已完成',
          foot: `周期共 ${totalDays} 天`,
          percent: 100,
          tone: 'is-success',
        }
      }
      if (info.status === 1) {
        const daysToStart = Math.round((start - today) / DAY)
        let value = 0
        let sub = '今天开始'
        let tone = 'is-brand'
        if (daysToStart > 0) {
          value = daysToStart
          sub = '天后开始'
        } else if (daysToStart < 0) {
          value = Math.abs(daysToStart)
          sub = '已超过计划开始'
          tone = 'is-warning'
        }
        return {
          value,
          unit: '天',
          sub,
          foot: `周期 ${this.dayText(info.startTime)} → ${this.dayText(
            info.endTime
          )}`,
          percent: 0,
          tone,
        }
      }
      const dayIndex = Math.min(
        totalDays,
        Math.max(1, Math.round((today - start) / DAY) + 1)
      )
      const remaining = Math.round((end - today) / DAY)
      const percent = Math.min(
        100,
        Math.max(0, Math.round((dayIndex / totalDays) * 100))
      )
      if (remaining < 0) {
        return {
          value: Math.abs(remaining),
          unit: '天',
          sub: '已超期',
          foot: `第 ${dayIndex} / ${totalDays} 天`,
          percent,
          tone: 'is-danger',
        }
      }
      return {
        value: remaining,
        unit: '天',
        sub: remaining === 0 ? '今天截止' : '剩余时间',
        foot: `第 ${dayIndex} / ${totalDays} 天`,
        percent,
        tone: remaining <= 3 ? 'is-warning' : 'is-brand',
      }
    },
    computeRisks() {
      const info = this.iterationInfo
      const risks = []
      if (!info || info.status === 3 || info.status === 4) return risks
      const today = this.startOfDay(Date.now())
      const DAY = 86400000
      const end = this.startOfDay(info.endTime)
      const pendingCount =
        this.demandCounts.process +
        this.demandCounts.noStart +
        this.bugCounts.process +
        this.bugCounts.noStart
      if (info.status === 2 && end && today > end && pendingCount > 0) {
        const overdueDays = Math.round((today - end) / DAY)
        risks.push({
          tone: 'danger',
          text: `迭代已超期 ${overdueDays} 天，仍有 ${pendingCount} 个工作项未完成`,
        })
      }
      const overdueDemands = this.demandList.filter((item) => {
        if (!item.expectTime) return false
        if (this.statusColumnOf(item.status, 1) === 'complete') return false
        const expect = this.startOfDay(item.expectTime)
        return expect !== null && expect < today
      }).length
      if (overdueDemands > 0) {
        risks.push({
          tone: 'warning',
          text: `${overdueDemands} 条需求已超过预计结束时间`,
          tab: 'demand',
        })
      }
      if (this.bugOpen > 0) {
        risks.push({
          tone: 'warning',
          text: `${this.bugOpen} 个缺陷未关闭`,
          tab: 'bug',
        })
      }
      return risks
    },
    switchTab(name) {
      this.activeName = name
      this.onTabChange(name)
    },
    onTabChange(name) {
      if (name === 'card') {
        // 记住上次看板展示类型，切回看板时直接刷新当前类型
        this.loadCard()
      }
      if (name === 'review') {
        this.loadOverviewData()
      }
    },
    editCurrentIteration() {
      const row = this.iterationInfo
      if (!row) return
      this.iterationForm = {
        name: row.name,
        description: row.description,
        iterationId: row.iterationId,
        selectedDate: [row.startTime, row.endTime],
      }
      this.isEditIteration = true
      this.showIteration = true
    },
    copyIterationId() {
      this.copyText(this.iterationInfo && this.iterationInfo.iterationId)
    },
    copyText(text) {
      if (!text) return
      const done = () => this.$notify.success('复制成功')
      const fallback = () => {
        const input = document.createElement('textarea')
        input.value = text
        input.setAttribute('readonly', '')
        input.style.position = 'fixed'
        input.style.opacity = '0'
        document.body.appendChild(input)
        input.select()
        try {
          document.execCommand('copy')
          done()
        } catch (e) {
          this.$notify.error('复制失败')
        }
        document.body.removeChild(input)
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback)
      } else {
        fallback()
      }
    },
    // 需求 / 缺陷开始后后端会自动把未开始迭代推进为进行中，这里同步刷新头部与左侧列表
    refreshIterationHeadIfNotStarted() {
      const current = this.iterationInfo
      if (!current || !current.iterationId || current.status !== 1) return
      const iterationId = current.iterationId
      iterationApi
        .getIterationDetail(iterationId)
        .then((res) => {
          if (
            res.data &&
            this.iterationInfo &&
            this.iterationInfo.iterationId === iterationId
          ) {
            this.iterationInfo = res.data
          }
        })
        .catch(() => {})
      this.getIterationList()
    },
    isCurrentIteration(iterationId) {
      return (
        !!this.iterationInfo && this.iterationInfo.iterationId === iterationId
      )
    },
    statusMetaOf(status, type) {
      return (
        this.boardStatusList(type).find(
          (item) => String(item.value) === String(status)
        ) || {}
      )
    },
    // operateType>=2 为状态字典定义的终态
    isTerminalStatus(status, type) {
      const meta = this.statusMetaOf(status, type)
      return (meta.operateType || 0) >= 2
    },
    collectUnfinishedWorkItems(demands, bugs) {
      const mapItem = (row, type) => {
        const meta = this.statusMetaOf(row.status, type)
        return {
          id: type === 2 ? row.bugId : row.demandId,
          name: (type === 2 ? row.bugName : row.demandName) || '未命名',
          ownerName: row.acceptorName || row.acceptor || '',
          statusName: meta.statusName || `状态 ${row.status}`,
          statusStyle: statusPillStyle(meta.statusColor),
        }
      }
      return {
        demands: (demands || [])
          .filter((item) => !this.isTerminalStatus(item.status, 1))
          .map((item) => mapItem(item, 1)),
        bugs: (bugs || [])
          .filter((item) => !this.isTerminalStatus(item.status, 2))
          .map((item) => mapItem(item, 2)),
      }
    },
    // 切换为已完成前查询迭代下待解决的需求与缺陷，存在则弹窗展示并阻止切换
    updateIterationStatus(type) {
      if (!this.iterationInfo || this.statusUpdating) return
      if (Number(type) === Number(this.iterationInfo.status)) return
      if (Number(type) === 4) {
        this.checkBeforeComplete(type)
        return
      }
      this.doUpdateIterationStatus(type)
    },
    checkBeforeComplete(type) {
      const iteration = this.iterationInfo
      const iterationId = iteration.iterationId
      const iterationName = iteration.name
      this.statusUpdating = true
      return Promise.all([
        DemandApi.getIterationDemandList(iterationId),
        BugApi.getIterationBugs(iterationId),
      ])
        .then(([demandRes, bugRes]) => {
          if (!this.isCurrentIteration(iterationId)) {
            this.statusUpdating = false
            return
          }
          const unfinished = this.collectUnfinishedWorkItems(
            (demandRes && demandRes.data) || [],
            (bugRes && bugRes.data) || []
          )
          if (unfinished.demands.length || unfinished.bugs.length) {
            this.statusUpdating = false
            this.showUnfinishedDialog(iterationName, unfinished)
            return
          }
          this.doUpdateIterationStatus(type)
        })
        .catch(() => {
          // 查询失败时不阻断用户，由后端终态校验兜底
          this.statusUpdating = false
          if (this.isCurrentIteration(iterationId)) {
            this.doUpdateIterationStatus(type)
          }
        })
    },
    doUpdateIterationStatus(type) {
      if (!this.iterationInfo || !this.iterationInfo.iterationId) {
        this.statusUpdating = false
        return
      }
      const iterationId = this.iterationInfo.iterationId
      const iterationName = this.iterationInfo.name
      this.statusUpdating = true
      iterationApi
        .updateIteration(iterationId, {
          iterationId: iterationId,
          status: type,
        })
        .then((res) => {
          if (res.data) {
            this.$notify({
              message: `修改迭代【${iterationName}】状态成功`,
              type: 'success',
            })
            iterationApi.getIterationDetail(iterationId).then((detail) => {
              if (detail.data && this.isCurrentIteration(iterationId)) {
                this.iterationInfo = detail.data
              }
            })
            this.getIterationList()
          } else {
            this.$notify({
              message: `修改迭代【${iterationName}】状态失败`,
              type: 'error',
            })
          }
        })
        .catch((e) => {
          // 并发场景下后端终态校验拒绝时，补查待解决工作项并展示
          if (this.isUnfinishedWorkItemError(e)) {
            return this.loadUnfinishedForDialog(iterationId, iterationName)
          }
        })
        .finally(() => {
          this.statusUpdating = false
        })
    },
    loadUnfinishedForDialog(iterationId, iterationName) {
      return Promise.all([
        DemandApi.getIterationDemandList(iterationId),
        BugApi.getIterationBugs(iterationId),
      ])
        .then(([demandRes, bugRes]) => {
          if (!this.isCurrentIteration(iterationId)) return
          const unfinished = this.collectUnfinishedWorkItems(
            (demandRes && demandRes.data) || [],
            (bugRes && bugRes.data) || []
          )
          if (unfinished.demands.length || unfinished.bugs.length) {
            this.showUnfinishedDialog(iterationName, unfinished)
          }
        })
        .catch(() => {})
    },
    isUnfinishedWorkItemError(error) {
      const data = error && error.response && error.response.data
      return !!data && data.code === 'Iteration.000008'
    },
    showUnfinishedDialog(iterationName, unfinished) {
      this.unfinishedIterationName = iterationName || ''
      this.unfinishedDemands = unfinished.demands
      this.unfinishedBugs = unfinished.bugs
      this.unfinishedDialog = true
    },
    // 点击查看待解决需求/缺陷详情，复用看板已有的详情弹窗，保留待解决列表弹窗以便继续查看
    // 此处为查看场景，缺陷详情以只读方式打开
    viewUnfinishedItem(type, item) {
      if (!item) return
      this.openCardDetail({ type: Number(type), id: item.id })
    },
    getIterationStatus() {
      iterationApi.getIterationStatuses().then((res) => {
        this.statusList = res.data
      })
    },
    memberName(member) {
      if (!member) return '-'
      return (
        member.nickName ||
        member.userName ||
        member.name ||
        member.userId ||
        '-'
      )
    },
    memberInitial(member) {
      return (this.memberName(member) || '?').charAt(0)
    },
    isIterationCreator(member) {
      if (!member || !this.iterationInfo) return false
      return (
        !!this.iterationInfo.userId &&
        String(member.userId) === String(this.iterationInfo.userId)
      )
    },
    openMemberDialog() {
      if (!this.iterationInfo) return
      this.memberDialog = true
      this.getserviceMember(this.iterationInfo.iterationId).then(() => {
        this.searchUser('')
      })
    },
    searchUser(keyword) {
      this.userLoading = true
      userApi
        .queryUserByName(keyword || '')
        .then((res) => {
          const joined = this.members.map((item) => item.userId)
          this.userOptions = (res.data || []).filter(
            (user) => joined.indexOf(user.userId) < 0
          )
        })
        .catch(() => {
          this.userOptions = []
        })
        .finally(() => {
          this.userLoading = false
        })
    },
    addMember(userId) {
      if (!userId || !this.iterationInfo) return
      const user = this.userOptions.find((item) => item.userId === userId)
      iterationApi
        .addMembers({
          iterationId: this.iterationInfo.iterationId,
          userId,
        })
        .then((res) => {
          if (res.data) {
            this.$notify.success(
              `已将 ${user ? this.memberName(user) : userId} 添加到迭代`
            )
            this.getserviceMember(this.iterationInfo.iterationId)
            this.userOptions = this.userOptions.filter(
              (item) => item.userId !== userId
            )
          } else {
            this.$notify.error('添加成员失败')
          }
        })
        .catch(() => {})
        .finally(() => {
          this.addingUserId = ''
        })
    },
    getserviceMember(iterationId) {
      return iterationApi
        .getMembers(iterationId)
        .then((res) => {
          this.members = res.data || []
        })
        .catch(() => {})
    },
    deleteMember(userId) {
      if (!this.iterationInfo || this.removingUserId) return
      const target = this.members.find((item) => item.userId === userId)
      if (this.isIterationCreator(target)) return
      this.removingUserId = userId
      iterationApi
        .deleteMembers(this.iterationInfo.iterationId, userId)
        .then((res) => {
          if (res.data) {
            this.$notify.success('已移出成员')
            this.getserviceMember(this.iterationInfo.iterationId)
          } else {
            this.$notify.error('移出成员失败')
          }
        })
        .catch(() => {})
        .finally(() => {
          this.removingUserId = ''
        })
    },
    // ------------------------------------------------------------ 看板
    switchCardType(type) {
      if (this.cardType === type) return
      this.cardType = type
      // 切换类型时清掉上一类型的搜索 / 负责人条件，避免新类型被旧条件误过滤
      this.boardKeyword = ''
      this.boardOwner = ''
      this.loadCard()
    },
    getCurrentUser() {
      userApi
        .getUserDetail()
        .then((res) => {
          const user = res.data || {}
          this.currentUserId = user.userId || user.id || ''
          this.currentUserName = user.nickName || user.userName || ''
        })
        .catch(() => {})
    },
    loadCard() {
      if (!this.iterationInfo || !this.iterationInfo.iterationId) {
        this.cardColumns = []
        this.cardRawRows = []
        return
      }
      const iterationId = this.iterationInfo.iterationId
      const type = this.cardType
      this.getTagDictionaries()
      this.cardLoading = true
      this.cardLoadError = false
      this.cardRawRows = []
      // 先按状态字典铺好空列，数据回来后再填卡片
      this.cardColumns = this.buildColumns(type)
      const request =
        type === 'bug'
          ? BugApi.getIterationBugs(iterationId)
          : DemandApi.getIterationDemandList(iterationId)
      request
        .then((res) => {
          // 请求期间切换了迭代或类型时丢弃过期响应
          if (
            !this.iterationInfo ||
            this.iterationInfo.iterationId !== iterationId ||
            this.cardType !== type
          ) {
            return
          }
          this.cardRawRows = (res.data || []).map((row) =>
            this.mapBoardItem(row, type)
          )
          this.applyBoardView()
        })
        .catch(() => {
          // 错误提示由全局拦截器统一弹出；无数据时由空态提供重试入口
          if (
            this.iterationInfo &&
            this.iterationInfo.iterationId === iterationId &&
            this.cardType === type
          ) {
            this.cardLoadError = true
          }
        })
        .finally(() => {
          if (
            this.iterationInfo &&
            this.iterationInfo.iterationId === iterationId &&
            this.cardType === type
          ) {
            this.cardLoading = false
          }
        })
    },
    boardStatusList(type) {
      // 看板调用方传 'bug'/'demand' 字符串，概览统计传 1/2 数字，这里统一兼容
      const isBug = type === 2 || type === 'bug'
      const source = isBug ? this.bugStatusList : this.demandStatusList
      const list =
        source && source.length
          ? source
          : isBug
          ? FALLBACK_BUG_STATUSES
          : FALLBACK_DEMAND_STATUSES
      return list
        .slice()
        .sort((a, b) => (a.sort || a.value) - (b.sort || b.value))
    },
    buildColumns(type) {
      return this.boardStatusList(type).map((meta) => ({
        key: `${type}-${meta.value}`,
        value: meta.value,
        statusName: meta.statusName || `状态 ${meta.value}`,
        statusColor: meta.statusColor || '',
        dotColor: meta.statusColor
          ? statusReadableColor(meta.statusColor)
          : 'var(--wd-text-3)',
        // operateType>=2 为终态：整条记录锁定，列内卡片不可拖出
        terminal: (meta.operateType || 0) >= 2,
        data: [],
      }))
    },
    // 搜索 / 负责人筛选 / 排序只影响看板视图，完整卡片保留在 cardRawRows 中
    applyBoardView() {
      const type = this.cardType
      const keyword = String(this.boardKeyword || '').trim().toLowerCase()
      const owner = this.boardOwner
      let items = this.cardRawRows.slice()
      if (keyword || owner) {
        items = items.filter((item) => {
          if (keyword) {
            const text = `${item.name || ''} ${item.id || ''}`.toLowerCase()
            if (text.indexOf(keyword) < 0) return false
          }
          if (owner && !this.matchesBoardOwner(item, owner)) return false
          return true
        })
      }
      if (this.boardSort === 'level') {
        items.sort(
          (a, b) =>
            (a.level || 99) - (b.level || 99) ||
            this.dueRank(a) - this.dueRank(b)
        )
      } else if (this.boardSort === 'due') {
        items.sort(
          (a, b) =>
            this.dueRank(a) - this.dueRank(b) ||
            (a.level || 99) - (b.level || 99)
        )
      }
      this.fillColumns(type, items)
    },
    dueRank(item) {
      return item.expectTime
        ? Number(item.expectTime)
        : Number.MAX_SAFE_INTEGER
    },
    matchesBoardOwner(item, owner) {
      if (owner === '__me__') {
        if (
          this.currentUserId &&
          String(item.ownerId) === String(this.currentUserId)
        ) {
          return true
        }
        return !!(
          item.ownerName &&
          this.currentUserName &&
          item.ownerName === this.currentUserName
        )
      }
      if (String(item.ownerId) === String(owner)) return true
      // 列表接口没返回负责人 ID 时按成员名称兜底匹配
      const member = this.members.find(
        (m) => String(m.userId) === String(owner)
      )
      return !!(
        member &&
        item.ownerName &&
        this.memberName(member) === item.ownerName
      )
    },
    fillColumns(type, items) {
      const columns = this.buildColumns(type)
      const columnMap = {}
      columns.forEach((col) => {
        columnMap[String(col.value)] = col
      })
      let unknownCol = null
      items.forEach((item) => {
        let col = columnMap[String(item.status)]
        if (!col) {
          if (!unknownCol) {
            unknownCol = {
              key: `${type}-unknown`,
              value: '',
              statusName: '其他状态',
              statusColor: '',
              dotColor: 'var(--wd-text-3)',
              terminal: false,
              data: [],
            }
          }
          col = unknownCol
        }
        col.data.push(item)
      })
      if (unknownCol) {
        columns.push(unknownCol)
      }
      this.cardColumns = columns
    },
    // 卡片字段做容错：接口没返回负责人 / 优先级 / 预计时间时自动隐藏对应区域
    mapBoardItem(row, type) {
      const isBug = type === 'bug'
      const statusMeta =
        this.boardStatusList(isBug ? 2 : 1).find(
          (meta) => String(meta.value) === String(row.status)
        ) || {}
      const terminal = (statusMeta.operateType || 0) >= 2
      const ownerName = row.acceptorName || row.acceptor || ''
      return {
        name: isBug ? row.bugName : row.demandName,
        id: isBug ? row.bugId : row.demandId,
        type: isBug ? 2 : 1,
        status: row.status,
        ownerName,
        ownerId: row.acceptor || ownerName,
        level: row.level || 0,
        expectTime: row.expectTime || 0,
        overdue: this.isOverdueByTime(row.expectTime, row.overdue, terminal),
        tags: parseTags(isBug ? row.tags : row.tag),
        showPop: false,
        tagInput: '',
        updating: false,
      }
    },
    isOverdueByTime(expectTime, flag, terminal) {
      if (terminal) return false
      if (flag === true) return true
      if (!expectTime) return false
      const expect = this.startOfDay(expectTime)
      const today = this.startOfDay(Date.now())
      return expect !== null && expect < today
    },
    levelText(level) {
      switch (Number(level)) {
        case 1:
          return 'P1'
        case 2:
          return 'P2'
        case 3:
          return 'P3'
        default:
          return ''
      }
    },
    ownerInitial(name) {
      const text = (name || '').trim()
      return text ? text.charAt(0).toUpperCase() : '?'
    },
    cardDragGroup(col) {
      return {
        name: 'iteration-board',
        // 终态列不可拖出（后端终态锁定，任何更新都会被拒绝）
        pull: !col.terminal,
        put: true,
      }
    },
    onCardDragStart(evt) {
      this.cardDragOldIndex =
        evt && typeof evt.oldIndex === 'number' ? evt.oldIndex : null
      this.cardJustDragged = true
      // Sortable 自带滚动在横向多列看板里不稳定，改为自己按指针位置滚动
      this.startBoardAutoScroll()
    },
    onCardDragEnd() {
      this.stopBoardAutoScroll()
      // 拖拽结束后短时间内的 click 不触发详情打开
      setTimeout(() => {
        this.cardJustDragged = false
      }, 120)
    },
    startBoardAutoScroll() {
      this.stopBoardAutoScroll()
      this.boardDragging = true
      this.boardDragX = null
      this.boardDragY = null
      this.boardOnDragOver = (evt) => {
        const point = evt.touches && evt.touches[0] ? evt.touches[0] : evt
        this.boardDragX = point.clientX
        this.boardDragY = point.clientY
      }
      this.boardOnDragEnd = () => this.stopBoardAutoScroll()
      document.addEventListener('dragover', this.boardOnDragOver, true)
      document.addEventListener('dragend', this.boardOnDragEnd, true)
      this.boardAutoRaf = requestAnimationFrame(this.boardAutoScrollStep)
    },
    stopBoardAutoScroll() {
      this.boardDragging = false
      if (this.boardAutoRaf) {
        cancelAnimationFrame(this.boardAutoRaf)
        this.boardAutoRaf = null
      }
      if (this.boardOnDragOver) {
        document.removeEventListener('dragover', this.boardOnDragOver, true)
        this.boardOnDragOver = null
      }
      if (this.boardOnDragEnd) {
        document.removeEventListener('dragend', this.boardOnDragEnd, true)
        this.boardOnDragEnd = null
      }
    },
    boardAutoScrollStep() {
      if (!this.boardDragging) return
      const x = this.boardDragX
      const y = this.boardDragY
      if (typeof x === 'number' && typeof y === 'number') {
        // 横向：拖到看板容器左右边缘时自动滚动，方便拖到最远的列
        const scroller = this.$refs.boardScroll
        if (scroller) {
          const rect = scroller.getBoundingClientRect()
          const edge = 80
          const maxSpeed = 26
          let deltaX = 0
          if (x >= rect.left - 20 && x <= rect.left + edge) {
            const ratio = Math.min(
              1,
              Math.max(0, (rect.left + edge - x) / edge)
            )
            deltaX = -Math.ceil(maxSpeed * ratio)
          } else if (x >= rect.right - edge && x <= rect.right + 20) {
            const ratio = Math.min(
              1,
              Math.max(0, (x - (rect.right - edge)) / edge)
            )
            deltaX = Math.ceil(maxSpeed * ratio)
          }
          if (deltaX) scroller.scrollLeft += deltaX
        }
        // 纵向：拖到列内容区上下边缘时自动滚动列内卡片
        const el = document.elementFromPoint(x, y)
        const body = el && el.closest ? el.closest('.board-col__body') : null
        if (body && body.scrollHeight > body.clientHeight) {
          const brect = body.getBoundingClientRect()
          const vEdge = 56
          const maxV = 18
          let deltaY = 0
          if (y >= brect.top && y <= brect.top + vEdge) {
            const ratio = Math.min(1, (brect.top + vEdge - y) / vEdge)
            deltaY = -Math.ceil(maxV * ratio)
          } else if (y >= brect.bottom - vEdge && y <= brect.bottom) {
            const ratio = Math.min(1, (y - (brect.bottom - vEdge)) / vEdge)
            deltaY = Math.ceil(maxV * ratio)
          }
          if (deltaY) body.scrollTop += deltaY
        }
      }
      this.boardAutoRaf = requestAnimationFrame(this.boardAutoScrollStep)
    },
    onCardDragMove(evt) {
      const dragged = evt && evt.draggedContext && evt.draggedContext.element
      // 状态提交中的卡片不允许再次拖动，避免并发更新互相覆盖
      return !(dragged && dragged.updating)
    },
    onCardDragChange(col, evt) {
      if (!evt || !evt.added) return
      const item = evt.added.element
      if (!item) return
      if (item.updating) {
        this.rollbackCard(item, item.status)
        return
      }
      this.moveCardToStatus(item, col)
    },
    // 拖拽改状态：拖拽已由组件乐观移动，接口失败再回滚到原列
    moveCardToStatus(item, targetCol) {
      const prevStatus = item.status
      if (String(prevStatus) === String(targetCol.value)) return
      const targetStatus = targetCol.value
      item.updating = true
      let silentFailure = false
      const request =
        item.type === 2
          ? BugApi.updateBug({ bugId: item.id, status: targetStatus })
          : DemandApi.updateDemand({ demandId: item.id, status: targetStatus })
      request
        .then((res) => {
          if (!res || res.data === false) {
            silentFailure = true
            throw new Error('status update failed')
          }
          item.status = targetStatus
          item.updating = false
          item.overdue = this.isOverdueByTime(
            item.expectTime,
            undefined,
            targetCol.terminal
          )
          this.refreshIterationHeadIfNotStarted()
          this.$notify.success(`已更新为「${targetCol.statusName}」`)
        })
        .catch(() => {
          item.updating = false
          this.rollbackCard(item, prevStatus)
          // HTTP 异常与非法流转由全局拦截器统一提示，这里只负责把卡片放回原列
          if (silentFailure) {
            this.$notify.error('状态更新失败')
          }
        })
    },
    rollbackCard(item, prevStatus) {
      // 先清掉可能因视图重建 / 拖拽而重复出现在多列里的卡片
      this.cardColumns.forEach((col) => {
        const at = col.data.indexOf(item)
        if (at > -1) col.data.splice(at, 1)
      })
      const originCol =
        this.cardColumns.find(
          (col) => String(col.value) === String(prevStatus)
        ) || this.cardColumns[0]
      if (!originCol) return
      const maxIndex = originCol.data.length
      const at =
        typeof this.cardDragOldIndex === 'number'
          ? Math.max(0, Math.min(this.cardDragOldIndex, maxIndex))
          : maxIndex
      originCol.data.splice(at, 0, item)
      this.cardDragOldIndex = null
    },
    openCardDetail(item) {
      if (!item || item.updating || this.cardJustDragged) return
      if (item.type === 2) {
        // 缺陷详情默认只读展示，编辑通过详情头部的编辑按钮进入
        this.bugDetailId = item.id
        this.showBugDetail = true
      } else {
        this.demandDetailId = item.id
        this.showDemandDetail = true
      }
    },
    // 详情内编辑 / 复制 / 子需求 / 转缺陷等操作后同步看板与概览
    onBoardDetailUpdated() {
      this.loadOverviewData()
      if (this.activeName === 'card') {
        this.loadCard()
      }
      this.refreshIterationHeadIfNotStarted()
    },
    onBoardDemandDeleted() {
      this.showDemandDetail = false
    },
    // 关窗后刷新，确保详情里改过的状态 / 负责人 / 标签回到看板
    onBoardDetailClosed() {
      this.loadOverviewData()
      if (this.activeName === 'card') {
        this.loadCard()
      }
      this.refreshIterationHeadIfNotStarted()
    },
    clearBoardFilters() {
      this.boardKeyword = ''
      this.boardOwner = ''
    },
    openBoardCreate() {
      if (!this.boardSpaceId) {
        this.$notify.warning('当前迭代未关联空间，无法新建工作项')
        return
      }
      this.showBoardCreate = true
    },
    // 需求表单创建后 emit created，缺陷表单创建成功后通过 cancel 关闭
    // 取消时同样收起弹窗，并刷新看板与概览
    onBoardCreated() {
      this.showBoardCreate = false
      this.loadOverviewData()
      if (this.activeName === 'card') {
        this.loadCard()
      }
    },
    toggleBoardExpanded() {
      this.setBoardExpanded(!this.boardExpanded)
    },
    setBoardExpanded(expanded) {
      if (this.boardExpanded === expanded) return
      this.boardExpanded = expanded
      if (expanded) {
        document.addEventListener('keydown', this.onBoardFullscreenKeydown)
      } else {
        document.removeEventListener('keydown', this.onBoardFullscreenKeydown)
      }
    },
    onBoardFullscreenKeydown(evt) {
      if (evt.key === 'Escape' || evt.keyCode === 27) {
        this.setBoardExpanded(false)
      }
    },
    // 新标签页打开独立看板：只保留看板，不带侧边栏 / 顶栏
    openBoardWindow() {
      const iterationId = this.iterationInfo && this.iterationInfo.iterationId
      if (!iterationId) return
      const spaceId =
        this.boardSpaceId ||
        (this.iterationInfo && this.iterationInfo.spaceId) ||
        '-'
      const routeData = this.$router.resolve({
        name: 'BoardPage',
        params: { spaceId, iterationId },
        query: { type: this.cardType },
      })
      window.open(routeData.href, '_blank')
    },
    // 独立看板页找不到迭代时无法重新加载，直接回个人工作台
    backToHome() {
      this.$router.push('/workbench')
    },
    getCommentsList() {
      const iterationId = this.iterationInfo && this.iterationInfo.iterationId
      if (!iterationId) return
      CommentApi.getComments(iterationId).then((res) => {
        if (
          !this.iterationInfo ||
          this.iterationInfo.iterationId !== iterationId
        ) {
          return
        }
        this.comments = res.data || []
      })
    },
    addComment() {
      const content = (this.commentMsg || '').trim()
      if (!content || !this.iterationInfo) return
      let data = {
        comment: content,
        relativeId: this.iterationInfo.iterationId,
      }
      CommentApi.createComment(data).then((res) => {
        if (res.data) {
          this.$notify.success('添加评论成功')
          this.getCommentsList()
          this.commentMsg = ''
          if (this.commentOverviewVisible) {
            this.loadCommentOverview()
          }
        } else {
          this.$notify.error('添加评论失败')
        }
      })
    },
    // ------------------------------------------------------------ 评论速览
    commentTimeValue(item) {
      const raw = item && item.createTime
      if (raw === undefined || raw === null || raw === '') return 0
      if (typeof raw === 'number') return raw
      const text = String(raw)
      if (/^\d+$/.test(text)) return Number(text)
      let time = new Date(text).getTime()
      if (isNaN(time)) {
        // Safari 不识别 yyyy-MM-dd HH:mm:ss，换成斜杠再解析
        time = new Date(text.replace(/-/g, '/')).getTime()
      }
      return isNaN(time) ? 0 : time
    },
    commentDayText(ts) {
      const date = new Date(ts)
      if (!ts || isNaN(date.getTime())) return ''
      const mm = String(date.getMonth() + 1).padStart(2, '0')
      const dd = String(date.getDate()).padStart(2, '0')
      return `${date.getFullYear()}-${mm}-${dd}`
    },
    commentClockText(ts) {
      const date = new Date(ts)
      if (!ts || isNaN(date.getTime())) return ''
      const hh = String(date.getHours()).padStart(2, '0')
      const mm = String(date.getMinutes()).padStart(2, '0')
      return `${hh}:${mm}`
    },
    // 微信式时间标签：今天 HH:mm，昨天 HH:mm，一周内 星期X HH:mm，更早展示日期
    commentTimeLabel(ts) {
      const date = new Date(ts)
      if (!ts || isNaN(date.getTime())) return ''
      const clock = this.commentClockText(ts)
      const now = new Date()
      const dayStart = (d) =>
        new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
      const diffDays = Math.round(
        (dayStart(now) - dayStart(date)) / (24 * 60 * 60 * 1000)
      )
      if (diffDays === 0) return clock
      if (diffDays === 1) return `昨天 ${clock}`
      if (diffDays > 1 && diffDays < 7) {
        const weekdays = [
          '星期日',
          '星期一',
          '星期二',
          '星期三',
          '星期四',
          '星期五',
          '星期六',
        ]
        return `${weekdays[date.getDay()]} ${clock}`
      }
      if (diffDays >= 0 && date.getFullYear() === now.getFullYear()) {
        return `${date.getMonth() + 1}月${date.getDate()}日 ${clock}`
      }
      return `${date.getFullYear()}年${date.getMonth() + 1}月${
        date.getDate()
      }日 ${clock}`
    },
    commentIsSelf(item) {
      if (!item) return false
      if (item.userId && this.currentUserId) {
        return String(item.userId) === String(this.currentUserId)
      }
      return !!(item.userName && item.userName === this.currentUserName)
    },
    openCommentOverview() {
      if (!this.iterationInfo || !this.iterationInfo.iterationId) return
      this.commentOverviewMsg = ''
      this.commentOverviewList = []
      this.commentOverviewError = false
      this.commentOverviewVisible = true
      this.loadCommentOverview()
    },
    loadCommentOverview(options) {
      const iterationId = this.iterationInfo && this.iterationInfo.iterationId
      if (!iterationId) return
      const shouldScroll = !options || options.scroll !== false
      this.commentOverviewLoading = true
      this.commentOverviewError = false
      CommentApi.getComments(iterationId)
        .then((res) => {
          if (
            !this.iterationInfo ||
            this.iterationInfo.iterationId !== iterationId
          ) {
            return
          }
          const list = res.data || []
          this.commentOverviewList = list
          // 速览与页面内列表共用数据，打开后两边保持同步
          this.comments = list
          if (shouldScroll) {
            this.scrollCommentOverviewToBottom()
          }
        })
        .catch(() => {
          if (
            this.iterationInfo &&
            this.iterationInfo.iterationId === iterationId
          ) {
            this.commentOverviewError = true
          }
        })
        .finally(() => {
          if (
            this.iterationInfo &&
            this.iterationInfo.iterationId === iterationId
          ) {
            this.commentOverviewLoading = false
          }
        })
    },
    scrollCommentOverviewToBottom() {
      this.$nextTick(() => {
        const scroller = this.$refs.commentOverviewBody
        if (scroller) {
          scroller.scrollTop = scroller.scrollHeight
        }
      })
    },
    onCommentOverviewOpened() {
      this.scrollCommentOverviewToBottom()
    },
    submitCommentOverview() {
      const content = (this.commentOverviewMsg || '').trim()
      if (!content || !this.iterationInfo || this.commentOverviewSubmitting) {
        return
      }
      const iterationId = this.iterationInfo.iterationId
      this.commentOverviewSubmitting = true
      CommentApi.createComment({ comment: content, relativeId: iterationId })
        .then((res) => {
          if (res.data) {
            this.commentOverviewMsg = ''
            this.$notify.success('添加评论成功')
            this.loadCommentOverview()
          } else {
            this.$notify.error('添加评论失败')
          }
        })
        .catch(() => {})
        .finally(() => {
          this.commentOverviewSubmitting = false
        })
    },
    onCommentOverviewKeydown(evt) {
      if (!evt) return
      if (
        (evt.ctrlKey || evt.metaKey) &&
        (evt.key === 'Enter' || evt.keyCode === 13)
      ) {
        evt.preventDefault()
        this.submitCommentOverview()
      }
    },
    clickIteration(row) {
      this.demandList = []
      this.bugList = []
      this.cardColumns = []
      this.cardRawRows = []
      this.cardLoading = false
      this.cardLoadError = false
      this.statistic = {}
      this.members = []
      this.comments = []
      this.commentOverviewVisible = false
      this.commentOverviewLoading = false
      this.commentOverviewError = false
      this.commentOverviewList = []
      this.commentOverviewMsg = ''
      this.commentOverviewSubmitting = false
      iterationApi
        .getIterationDetail(row.iterationId)
        .then((res) => {
          this.iterationInfo = res.data
          this.getCommentsList()
          this.loadOverviewData()
          if (this.activeName === 'card') {
            this.loadCard()
          }
        })
        .catch(() => {})
        .finally(() => {
          this.boardPageLoading = false
        })
      iterationApi.getIterationStatistic(row.iterationId).then((res) => {
        this.statistic = res.data || {}
      })
      this.getserviceMember(row.iterationId)
    },
    selectCommand(event, row) {
      if (event == 'edit') {
        this.iterationForm = {
          name: row.name,
          description: row.description,
          iterationId: row.iterationId,
          selectedDate: [row.startTime, row.endTime],
        }
        this.showIteration = true
        this.isEditIteration = true
      }
      if (event == 'delete') {
        iterationApi.deleteIteration(row.iterationId).then((res) => {
          if (res.data) {
            this.$notify({
              title: '成功',
              message: '删除迭代成功',
              type: 'success',
            })
            this.getIterationList()
          } else {
            this.$notify({
              title: '失败',
              message: '删除迭代失败',
              type: 'danger',
            })
          }
        })
      }
    },
    matchStatus(status) {
      if (!status) {
        return {}
      }
      switch (status) {
        case 1:
          return { name: '未开始', type: 'info' }
        case 2:
          return { name: '进行中', type: 'primary' }
        case 3:
          return { name: '已取消', type: 'danger' }
        case 4:
          return { name: '已完成', type: 'success' }
      }
      return {}
    },
    getIterationList() {
      iterationApi
        .getIterationList(this.spaceId)
        .then((res) => {
          this.iterationList = res.data || []
          this.openInitialIteration()
        })
        .catch(() => {
          this.boardPageLoading = false
        })
    },
    // 列表回来后自动打开 query 指定的迭代
    openInitialIteration() {
      if (!this.initialIteration) {
        this.boardPageLoading = false
        return
      }
      if (
        this.iterationInfo &&
        this.iterationInfo.iterationId === this.initialIteration
      ) {
        return
      }
      const target = this.iterationList.find(
        (item) => item.iterationId === this.initialIteration
      )
      if (target) {
        this.clickIteration(target)
      } else {
        this.boardPageLoading = false
      }
    },
    submitIteration(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }

        if (!this.spaceId) {
          this.$message.warning('未选择空间，创建迭代失败')
          return
        }
        this.iterationForm.spaceId = this.spaceId
        this.iterationForm.startTime = this.iterationForm.selectedDate[0]
        this.iterationForm.endTime = this.iterationForm.selectedDate[1]
        if (this.isEditIteration) {
          const editingId = this.iterationForm.iterationId
          iterationApi
            .updateIteration(editingId, this.iterationForm)
            .then((res) => {
              if (res.data) {
                this.$notify.success('修改迭代成功')
                this.closeIteration()
                this.getIterationList()
                if (
                  this.iterationInfo &&
                  this.iterationInfo.iterationId === editingId
                ) {
                  iterationApi.getIterationDetail(editingId).then((detail) => {
                    if (detail.data) {
                      this.iterationInfo = detail.data
                    }
                  })
                }
              } else {
                this.$notify.error('修改迭代失败')
              }
            })
          return
        }

        iterationApi.createIteration(this.iterationForm).then((res) => {
          if (res.data) {
            this.$notify.success('创建迭代成功')
            this.closeIteration()
            this.getIterationList()
          } else {
            this.$notify.error('创建迭代失败')
          }
        })
      })
    },
    showIterationDialog() {
      this.showIteration = true
    },
    closeIteration() {
      this.isEditIteration = false
      this.iterationForm = {}
      this.selectedDate = []
      this.showIteration = false
    },
    // 看板标签：默认标签取字典，字典为空时用内置默认值兜底
    tagOptionsOf(type) {
      return type === 2
        ? tagOptions(this.bugTagList, DEFAULT_BUG_TAGS)
        : tagOptions(this.demandTagList, DEFAULT_DEMAND_TAGS)
    },
    tagText(tag, type) {
      return tagLabel(tag, this.tagOptionsOf(type))
    },
    tagStyle(tag, type) {
      const color = tagColor(tag, this.tagOptionsOf(type))
      if (!color) {
        return {}
      }
      return statusPillStyle(color)
    },
    addCardTag(item, rawTag) {
      const tag = normalizeTag(rawTag)
      item.tagInput = ''
      if (!tag) {
        return
      }
      const current = parseTags(item.tags)
      if (current.indexOf(tag) > -1) {
        item.showPop = false
        return
      }
      const next = current.concat(tag)
      const request =
        item.type === 2
          ? BugApi.updateBug({ bugId: item.id, tags: joinTags(next) })
          : DemandApi.updateDemand({ demandId: item.id, tag: joinTags(next) })
      request
        .then((res) => {
          if (res.data) {
            item.tags = next
            item.showPop = false
            this.$notify.success(`已添加标签「${tag}」`)
          } else {
            this.$notify.error('添加标签失败')
          }
        })
        .catch(() => {})
    },
    handleClick(tab) {
      this.onTabChange(tab.name)
    },
    selectMenu(index) {
      this.showIndex = index
    },
    hideMenu() {
      this.isCollapse = !this.isCollapse
      this.detailWidth = this.isCollapse ? 0 : 250
    },
    dragControllerDiv() {
      let data = this
      let resize = document.getElementById('set_menu_width')
      resize.onmousedown = function (e) {
        // 颜色改变提醒
        // resize.style.background = "#67c23a";
        let startX = e.clientX
        resize.left = resize.offsetLeft
        document.onmousemove = function (e) {
          // 计算并应用位移量
          let endX = e.clientX
          let moveLen = endX - startX
          startX = endX

          let len = data.detailWidth + moveLen
          if (len <= 100) {
            data.detailWidth = 100
            return
          }
          data.detailWidth += moveLen
        }
        document.onmouseup = function () {
          // 颜色恢复
          resize.style.background = ''
          document.onmousemove = null
          document.onmouseup = null
        }
        return false
      }
    },
    getTagDictionaries() {
      DemandApi.getDemandTags()
        .then((res) => {
          this.demandTagList = res.data || []
        })
        .catch(() => {
          this.demandTagList = []
        })
      BugApi.getBugTags()
        .then((res) => {
          this.bugTagList = res.data || []
        })
        .catch(() => {
          this.bugTagList = []
        })
    },
    // 看板列由状态字典推导：首个状态为未开始，operateType>=2 的终态归入已完成，其余为处理中
    // 概览页的需求 / 缺陷进展分布仍沿用这套分桶
    statusColumnOf(status, type) {
      const source = type === 2 ? this.bugStatusList : this.demandStatusList
      const list =
        source && source.length
          ? source
          : type === 2
          ? FALLBACK_BUG_STATUSES
          : FALLBACK_DEMAND_STATUSES
      const sorted = list
        .slice()
        .sort((a, b) => (a.sort || a.value) - (b.sort || b.value))
      const first = sorted[0]
      if (first && status == first.value) {
        return 'noStart'
      }
      const meta = sorted.find((item) => item.value == status)
      if (meta && meta.operateType >= 2) {
        return 'complete'
      }
      return 'process'
    },
    getStatusDictionaries() {
      Promise.all([
        DemandApi.getDemandStatuses()
          .then((res) => {
            this.demandStatusList = res.data || []
          })
          .catch(() => {
            this.demandStatusList = []
          }),
        BugApi.getBugStatuses()
          .then((res) => {
            this.bugStatusList = res.data || []
          })
          .catch(() => {
            this.bugStatusList = []
          }),
      ]).then(() => this.refreshCardIfNeeded())
    },
    // 字典晚于看板返回时重算分列（使用上次选中的展示类型）
    refreshCardIfNeeded() {
      if (this.activeName !== 'card' || !this.iterationInfo) return
      this.loadCard()
    },
  },
  created() {
    this.getIterationStatus()
    this.getTagDictionaries()
    this.getStatusDictionaries()
    this.getCurrentUser()
  },
  beforeDestroy() {
    this.stopBoardAutoScroll()
    if (this.boardExpanded) {
      document.removeEventListener('keydown', this.onBoardFullscreenKeydown)
    }
  },
}
</script>
<style lang="less" scoped>
.dragWidth {
  position: relative;
  width: 5px;
  height: calc(100vh - 50px);
  cursor: e-resize;
  border-left: solid 1px var(--wd-border);
}
.dragWidth:hover {
  border-left: solid 3px var(--wd-brand);
}
.left-icon {
  position: absolute;
  left: 0px;
  top: 200px;
  line-height: 30px;
  width: 12px;
  height: 30px;
  background-color: var(--wd-surface-3);
  color: var(--wd-text-1);
  font-size: 16px;
  vertical-align: middle;
  text-align: center;
  border-top-right-radius: 5px;
  border-bottom-right-radius: 5px;
}
.left-icon:hover {
  background-color: var(--wd-border-strong);
  cursor: pointer;
}
.split-div {
  position: relative;
}
.space-box {
  width: 200px;
}
.collapse-space {
  border-radius: 5px;
  height: 30px;
  width: 30px;

  cursor: pointer;
  margin: 10px;
  margin-left: 20px;
  line-height: 30px;
  color: #fff;
  font-weight: 800;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  text-align: center;
  vertical-align: middle;
}

.iteration-div {
  margin: 5px;
  position: relative;
  background-color: var(--wd-surface);
  padding: 10px 8px;
  border: solid 1px var(--wd-border);
  border-radius: var(--wd-radius-sm);
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease;

  .split-line {
    border-top: dashed 1px var(--wd-border);
    margin-bottom: 10px;
  }

  .title {
    font-size: 14px;
    margin-bottom: 10px;
  }
  .period {
    font-size: 12px;
    margin-bottom: 10px;
  }
  .status {
    font-size: 13px;
  }
  .op-div {
    position: absolute;
    top: 10px;
    display: none;
    right: 10px;
    background-color: var(--wd-surface-3);
    width: 30px;
    height: 30px;
    line-height: 30px;
    border-radius: var(--wd-radius-xs);
    text-align: center;
    vertical-align: middle;
  }

  &:hover {
    background-color: var(--wd-brand-soft);
    border-color: var(--wd-brand);
    .op-div {
      display: block; // 悬浮时显示子 div
    }
  }
}

.create-line {
  font-size: 14px;
  cursor: pointer;
}

.create-line i {
  font-weight: 900;
}

.create-line:hover {
  color: var(--wd-brand-hover);
}
/* 左侧列表的创建 / 过滤行紧贴顶部，不再留出大块空白 */
.top-op {
  margin: 6px var(--wd-s3) 8px;
}
.main-content {
  width: 100%;
}
/* 右侧内容区紧贴页头：去掉 el-main 默认的 20px 内边距，顶部不再空一大块 */
::v-deep .el-main {
  padding: 0 0 0 var(--wd-s4);
}
.iteration-shell {
  width: 100%;
}
.iteration-container {
  width: 100%;
}
/* 独立看板页：铺满视口，只展示看板 */
.iteration-shell.is-standalone {
  height: 100vh;
  overflow: hidden;

  ::v-deep .iteration-container {
    height: 100%;
  }
  ::v-deep .el-main {
    height: 100%;
    padding: 0;
    overflow: hidden;
  }
}
.main-content.is-standalone {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.iteration-tabs.is-board-only {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  ::v-deep .el-tabs__header {
    display: none;
  }
  ::v-deep .el-tabs__content {
    flex: 1;
    min-height: 0;
    padding: 0;
  }
  ::v-deep .el-tab-pane {
    height: 100%;
  }
}
.board-page-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--wd-s2);
  height: 100%;
  color: var(--wd-text-3);

  &__icon {
    font-size: 28px;
  }
  &__title {
    font-size: 14px;
    font-weight: 600;
    color: var(--wd-text-1);
  }
  &__desc {
    margin-bottom: var(--wd-s2);
    font-size: 12.5px;
  }
}
.iteration-div.is-active {
  background-color: var(--wd-brand-soft);
  border-color: var(--wd-brand);

  .title {
    color: var(--wd-brand-hover);
    font-weight: 600;
  }
}
.iteration-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s3);
  flex-wrap: wrap;
  margin: 0 0 var(--wd-s3);
}
.iteration-head__main {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  min-width: 0;
  flex-wrap: wrap;
}
.iteration-head__name {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--wd-text-1);
}
.iteration-head .iteration-head__status {
  margin-left: 0;
  gap: 2px;
  cursor: pointer;

  .el-icon-arrow-down {
    margin-left: 2px;
    font-size: 12px;
  }

  .el-icon-loading {
    margin-right: 2px;
    font-size: 12px;
  }

  &.is-checking {
    cursor: progress;
  }
}
.iteration-head__period {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
}
.iteration-head__actions {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  flex-shrink: 0;
}
.member-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--wd-border);
  border-radius: 14px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
  }
}
.member-trigger__stack {
  display: inline-flex;
  align-items: center;
}
.member-trigger__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-right: -6px;
  border: 1px solid var(--wd-bg);
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 10px;
  font-style: normal;

  &:last-child {
    margin-right: 0;
  }
}
.member-trigger__icon {
  font-size: 13px;
}
.member-trigger__count {
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  text-align: center;
}

/* 迭代列表状态：不再用 el-tag 默认的浅色底，统一深色胶囊 + 状态色文字 */
.status-pill {
  display: inline-flex;
  align-items: center;
  height: 20px;
  margin-left: 4px;
  padding: 0 8px;
  font-size: 12px;
  line-height: 1;
  vertical-align: middle;
  color: var(--wd-text-2);
  background-color: var(--wd-surface-3);
  border: 1px solid var(--wd-border);
  border-radius: 10px;

  &.is-primary {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand-ring);
    background-color: var(--wd-brand-soft);
  }

  &.is-info {
    color: var(--wd-info);
    border-color: var(--wd-info-border);
    background-color: var(--wd-info-soft);
  }

  &.is-warning {
    color: var(--wd-warning);
    border-color: var(--wd-warning-border);
    background-color: var(--wd-warning-soft);
  }

  &.is-danger {
    color: var(--wd-danger);
    border-color: var(--wd-danger-border);
    background-color: var(--wd-danger-soft);
  }

  &.is-success {
    color: var(--wd-success);
    border-color: var(--wd-success-border);
    background-color: var(--wd-success-soft);
  }
}

/* 看板标签：弹层内容会被 append 到 body，样式不能嵌在卡片下面，
   否则 .kcard .tag-picker 选择器能匹配到模板但不匹配弹层 DOM */
.card-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  margin: 0;
  padding: 0 6px;
  font-size: 12px;
  font-style: normal;
  line-height: 1;
  color: var(--wd-text-2);
  background-color: var(--wd-surface-3);
  border: 1px solid var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  white-space: nowrap;
}

.card-tag--add {
  justify-content: center;
  width: 20px;
  padding: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  color: var(--wd-text-3);
  background-color: transparent;
  border-style: dashed;
  cursor: pointer;

  &:hover {
    color: var(--wd-text-1);
    border-color: var(--wd-text-3);
  }
}

.tag-picker {
  &__list {
    max-height: 180px;
    margin-bottom: 8px;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: center;
    height: 28px;
    padding: 0 8px;
    font-size: 12px;
    color: var(--wd-text-1);
    border-radius: var(--wd-radius-xs);
    cursor: pointer;

    &:hover {
      background-color: var(--wd-surface-2);
    }

    &.is-used {
      color: var(--wd-text-3);
      cursor: default;

      &:hover {
        background-color: transparent;
      }
    }
  }

  &__dot {
    width: 8px;
    height: 8px;
    margin-right: 6px;
    flex: none;
    border-radius: 50%;
    display: inline-block;
  }
}
/* ------------------------------------------------ 看板 */
.board {
  padding: 4px 0 var(--wd-s4);
}
/* 全屏浮层 / 独立看板：用 flex 撑满可用高度 */
.board.is-expanded {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1900;
  padding: var(--wd-s4);
  background: var(--wd-bg);
}
.board.is-expanded,
.board.is-standalone {
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .board-bar {
    flex: none;
  }
  .board-scroll {
    flex: 1;
    min-height: 0;
    padding-bottom: 0;
  }
  .board-cols {
    height: 100%;
    align-items: stretch;
  }
  .board-col {
    height: auto;
    min-height: 0;
  }
  .board-state {
    flex: 1;
    min-height: 0;
  }
}
.board.is-standalone {
  height: 100%;
  padding: var(--wd-s4);
}
.board-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2) var(--wd-s3);
  min-height: 28px;
  margin-bottom: var(--wd-s3);
}
.board-bar__left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2) var(--wd-s3);
  min-width: 0;
}
.board-bar__tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2);
  margin-left: auto;
}
.board-search {
  width: 178px;
}
.board-owner {
  width: 128px;
}
.board-sort {
  width: 124px;
}
.board-bar__iter {
  max-width: 240px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.board-tool {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    color: var(--wd-text-1);
  }
  &.is-active {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}
.board-type {
  display: inline-flex;
  padding: 2px;
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}
.board-type__btn {
  height: 24px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
  }

  &.is-active {
    background: var(--wd-surface);
    color: var(--wd-text-1);
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
  }
}
.board-bar__count {
  font-size: 12.5px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
}
.board-bar__hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.board-refresh {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    color: var(--wd-text-1);
  }

  &.is-loading {
    color: var(--wd-text-3);
    cursor: default;
  }
  &.is-loading i {
    animation: rotating 0.9s linear infinite;
  }
}
/* 加载 / 全局空态 */
.board-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--wd-s2);
  min-height: 360px;
  padding: var(--wd-s6) var(--wd-s4);
  background: var(--wd-surface-2);
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius);

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 52px;
    height: 52px;
    margin-bottom: var(--wd-s1);
    border-radius: 50%;
    background: var(--wd-surface-3);
    color: var(--wd-text-3);
    font-size: 24px;
  }
  &__title {
    font-size: 14px;
    font-weight: 600;
    color: var(--wd-text-1);
  }
  &__desc {
    margin-bottom: var(--wd-s2);
    font-size: 12.5px;
    color: var(--wd-text-3);
  }
  &__actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--wd-s2);
  }
}
/* 真实状态列：固定列宽，横向滚动 */
.board-scroll {
  padding-bottom: var(--wd-s2);
  overflow-x: auto;
  overflow-y: hidden;

  &::-webkit-scrollbar {
    height: 8px;
  }
  &::-webkit-scrollbar-thumb {
    border-radius: 4px;
    background: var(--wd-border-strong);
  }
}
.board-cols {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s3);
  min-width: min-content;
}
.board-col {
  display: flex;
  flex-direction: column;
  flex: 0 0 288px;
  width: 288px;
  height: calc(100vh - 240px);
  min-height: 380px;
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  overflow: hidden;

  &.is-terminal {
    background: transparent;
  }
}
.board-col__head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  height: 42px;
  padding: 0 12px;
  border-bottom: 1px solid var(--wd-border);
}
.board-col__dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
}
.board-col__name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.board-col__count {
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.board-col__lock {
  margin-left: auto;
  font-size: 12px;
  color: var(--wd-text-3);
}
.board-col__add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-left: auto;
  padding: 0;
  border: 0;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--wd-surface-3);
    color: var(--wd-brand-hover);
  }
}
.board-col__body {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding: 10px;
  overflow-y: auto;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: var(--wd-border-strong);
  }
}
.board-col__drag {
  flex: 1 0 auto;
}
.board-col__empty {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  padding: 18px 8px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  color: var(--wd-text-3);
  font-size: 12px;
  text-align: center;
  pointer-events: none;
}
/* 看板卡片 */
.kcard {
  margin-bottom: 10px;
  padding: 12px;
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: 10px;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, opacity 0.16s ease;

  &:last-child {
    margin-bottom: 0;
  }
  &:hover {
    border-color: var(--wd-brand);
    box-shadow: var(--wd-shadow);
  }
  &.is-updating {
    opacity: 0.6;
  }
}
.kcard--ghost {
  opacity: 0.35;
  border-style: dashed;
}
.kcard__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}
.kcard__type {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 10px;
  font-weight: 700;

  &.is-bug {
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }
}
.kcard__id {
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.kcard__level {
  height: 18px;
  margin-left: auto;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 18px;

  &.is-l1 {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }
  &.is-l2 {
    color: var(--wd-warning);
    background: var(--wd-warning-soft);
  }
  &.is-l3 {
    color: var(--wd-info);
    background: var(--wd-info-soft);
  }
}
.kcard__saving {
  font-size: 12px;
  color: var(--wd-text-3);
}
.kcard__title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--wd-text-1);
  word-break: break-word;
}
.kcard__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s2);
  margin-top: 10px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.kcard__owner {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.kcard__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 10px;
  font-style: normal;
}
.kcard__owner-name {
  overflow: hidden;
  color: var(--wd-text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.kcard__date {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
  font-variant-numeric: tabular-nums;

  em {
    font-style: normal;
    font-size: 11px;
    color: var(--wd-danger);
  }
  &.is-overdue {
    color: var(--wd-danger);
  }
}
.kcard__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
}
.kcard__more {
  height: 20px;
  padding: 0 5px;
  font-size: 11px;
  line-height: 20px;
  color: var(--wd-text-3);
}
.kcard__tags .card-tag--add {
  opacity: 0;
  transition: opacity 0.16s ease;
}
.kcard:hover .card-tag--add {
  opacity: 1;
}
@media (hover: none) {
  .kcard__tags .card-tag--add {
    opacity: 1;
  }
}
@media (max-width: 1360px) {
  .board-bar__hint {
    display: none;
  }
}
/* 看板快速新建弹窗 */
.board-create-dialog {
  ::v-deep .el-dialog {
    max-width: calc(100vw - 32px);
  }
  ::v-deep .el-dialog__header {
    padding: 14px 52px 10px 20px;
    border-bottom: 1px solid var(--wd-border);
  }
  ::v-deep .el-dialog__body {
    padding: 0;
  }
}
.board-create-dialog__head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--wd-s2);
  min-width: 0;
}
.board-create-dialog__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.board-create-dialog__sub {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.overview {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s3);
  padding: 4px 0 var(--wd-s4);
}
.ov-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--wd-s3);
}
@media (max-width: 1280px) {
  .ov-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.ov-kpi {
  display: flex;
  flex-direction: column;
  min-height: 116px;
  padding: var(--wd-s3) var(--wd-s4);
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  transition: border-color 0.16s ease, background 0.16s ease;

  &.is-clickable {
    cursor: pointer;

    &:hover {
      border-color: var(--wd-brand-ring);
      background: var(--wd-surface-2);

      .ov-kpi__arrow {
        color: var(--wd-brand-hover);
        transform: translateX(2px);
      }
    }
  }
}
.ov-kpi__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--wd-s1);
}
.ov-kpi__title {
  font-size: 12.5px;
  color: var(--wd-text-2);
}
.ov-kpi__arrow {
  font-size: 12px;
  color: var(--wd-text-3);
  transition: color 0.16s ease, transform 0.16s ease;
}
.ov-kpi__value {
  display: flex;
  align-items: baseline;
  gap: 2px;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.15;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  &.is-empty {
    color: var(--wd-text-3);
  }

  &.is-danger {
    color: var(--wd-danger);
  }

  &.is-success {
    color: var(--wd-success);
  }

  &.is-warning {
    color: var(--wd-warning);
  }
}
.ov-kpi__unit {
  margin-left: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-2);
}
.ov-kpi__sub {
  margin-top: var(--wd-s1);
  font-size: 12px;
  color: var(--wd-text-2);
}
.ov-kpi__foot {
  margin-top: 2px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.ov-kpi__track {
  height: 4px;
  margin-top: var(--wd-s2);
  overflow: hidden;
  border-radius: 2px;
  background: var(--wd-surface-3);
}
.ov-kpi__fill {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--wd-brand);
  transition: width 0.3s ease;

  &.is-brand {
    background: var(--wd-brand);
  }

  &.is-success {
    background: var(--wd-success);
  }

  &.is-warning {
    background: var(--wd-warning);
  }

  &.is-danger {
    background: var(--wd-danger);
  }

  &.is-muted {
    background: var(--wd-text-3);
  }
}
.ov-risk {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s2);
  padding: 9px 12px;
  border: 1px solid var(--wd-warning-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-warning-soft);
  font-size: 12.5px;
  color: var(--wd-text-1);
}
.ov-risk__icon {
  margin-top: 2px;
  flex-shrink: 0;
  color: var(--wd-warning);
}
.ov-risk__list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}
.ov-risk__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;

  &.is-danger {
    color: var(--wd-danger);
  }

  &.is-link {
    cursor: pointer;

    &:hover {
      color: var(--wd-brand-hover);
      text-decoration: underline;
    }
  }
}
.ov-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: var(--wd-s3);
  align-items: start;
}
@media (max-width: 1280px) {
  .ov-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
.ov-col {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s3);
  min-width: 0;
}

/* 进展分布 */
.dist {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s4);
}
.dist__group + .dist__group {
  padding-top: var(--wd-s4);
  border-top: 1px dashed var(--wd-border);
}
.dist__head {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  margin-bottom: var(--wd-s3);
}
.dist__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.dist__total {
  flex: 1;
  font-size: 12px;
  color: var(--wd-text-3);
}
.dist__link {
  padding: 0;
  font-size: 12px;
}
.dist__row {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  height: 28px;
}
.dist__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 68px;
  flex-shrink: 0;
  font-size: 12.5px;
  color: var(--wd-text-2);
}
.dist__dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
}
.dist__track {
  flex: 1;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--wd-surface-3);
}
.dist__fill {
  display: block;
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s ease;
}
.dist__num {
  width: 28px;
  flex-shrink: 0;
  text-align: right;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;
}
.dist__empty {
  padding: var(--wd-s2) 0;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

/* 迭代动态 */
.cmt-editor {
  padding-bottom: var(--wd-s3);
  border-bottom: 1px solid var(--wd-border);
}
.cmt-editor__foot {
  margin-top: var(--wd-s2);
  text-align: right;
}
.cmt-list {
  max-height: 320px;
  overflow-y: auto;
}
.cmt {
  display: flex;
  gap: var(--wd-s2);
  padding: var(--wd-s2) 0;

  & + .cmt {
    border-top: 1px solid var(--wd-border);
  }
}
.cmt__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 12px;
}
.cmt__body {
  flex: 1;
  min-width: 0;
}
.cmt__meta {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.cmt__name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.cmt__time {
  font-size: 12px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
}
.cmt__text {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.cmt-empty {
  padding: var(--wd-s4) 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}
.cmt-overview-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;

  i {
    font-size: 13px;
  }
  &:hover {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

/* 评论速览抽屉：右侧滑出，按时间正序的聊天流 */
.cmt-overview-drawer {
  ::v-deep .el-drawer {
    max-width: 100vw;
    background: var(--wd-surface);
    border-left: 1px solid var(--wd-border);
    box-shadow: var(--wd-shadow-pop);
  }
  ::v-deep .el-drawer__body {
    display: flex;
    padding: 0;
    overflow: hidden;
  }
}
.cmo {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--wd-surface);
  color: var(--wd-text-1);
}
.cmo__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s2);
  flex: none;
  height: 56px;
  padding: 0 14px 0 20px;
  border-bottom: 1px solid var(--wd-border);
}
.cmo__head-main {
  display: flex;
  align-items: baseline;
  gap: var(--wd-s2);
  min-width: 0;
}
.cmo__title {
  flex: none;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.cmo__sub {
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cmo__head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.cmo__count {
  margin-right: 2px;
  font-size: 12px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.cmo__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--wd-surface-3);
    color: var(--wd-text-1);
  }
  &.is-loading i {
    animation: rotating 0.9s linear infinite;
  }
}
.cmo__body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px 18px;
  overflow-y: auto;
  background: var(--wd-bg);
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: var(--wd-border-strong);
  }
}
.cmo__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 100%;
  min-height: 220px;
  padding: 24px 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}
.cmo__state-icon {
  font-size: 28px;
  color: var(--wd-text-3);
}
.cmo__refreshing {
  margin-bottom: 6px;
  text-align: center;
  font-size: 12px;
  color: var(--wd-text-3);
}
.cmo__divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 14px 0 2px;
  font-size: 11px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--wd-border);
  }
}
.cmo__entry:first-child .cmo__divider {
  margin-top: 2px;
}
.cmo__refreshing + .cmo__entry .cmo__divider {
  margin-top: 2px;
}
.cmo__msg {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 12px;

  &.is-continued {
    margin-top: 4px;
  }
  &.is-self {
    flex-direction: row-reverse;
  }
}
.cmo__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 12px;

  &.is-hidden {
    visibility: hidden;
  }
}
.cmo__msg-main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  max-width: calc(100% - 40px);
  min-width: 0;
}
.cmo__msg.is-self .cmo__msg-main {
  align-items: flex-end;
}
.cmo__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  line-height: 1.2;
}
.cmo__name {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-2);
}
.cmo__bubble {
  max-width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--wd-border);
  border-radius: 4px 12px 12px 12px;
  background: var(--wd-surface-2);
  color: var(--wd-text-1);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}
.cmo__msg.is-continued .cmo__bubble {
  border-top-left-radius: 12px;
}
.cmo__msg.is-self .cmo__bubble {
  border-color: var(--wd-brand-ring);
  border-radius: 12px 4px 12px 12px;
  background: var(--wd-brand-soft);
}
.cmo__msg.is-self.is-continued .cmo__bubble {
  border-top-right-radius: 12px;
}
.cmo__composer {
  display: flex;
  align-items: flex-end;
  gap: var(--wd-s2);
  flex: none;
  padding: 12px 16px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface);

  ::v-deep .el-textarea__inner {
    padding: 8px 10px;
    font-size: 13px;
    line-height: 1.5;
    resize: none;
  }
}
.cmo__send {
  flex: none;
  min-width: 64px;
  height: 36px;
}

/* 迭代信息 */
.info-section + .info-section {
  margin-top: var(--wd-s4);
  padding-top: var(--wd-s4);
  border-top: 1px solid var(--wd-border);
}
.info-label {
  margin-bottom: var(--wd-s2);
  font-size: 12px;
  color: var(--wd-text-3);
}
.info-desc {
  font-size: 13px;
  line-height: 1.65;
  color: var(--wd-text-1);
  white-space: pre-wrap;
  word-break: break-word;

  &.is-empty {
    color: var(--wd-text-3);
  }
}
.info-members {
  display: flex;
  flex-wrap: wrap;
  gap: var(--wd-s2);
}
.info-member {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 8px 0 3px;
  border: 1px solid var(--wd-border);
  border-radius: 12px;
  background: var(--wd-surface-2);
  font-size: 12px;
  color: var(--wd-text-1);
}
.info-member__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 10px;
  font-style: normal;
}
.info-member__name {
  max-width: 90px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.info-empty {
  font-size: 12.5px;
  color: var(--wd-text-3);
}
.info-section--id {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);

  .info-label {
    margin-bottom: 0;
    flex-shrink: 0;
  }
}
.info-id {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);
}
.info-id__copy {
  cursor: pointer;
  color: var(--wd-text-3);
  transition: color 0.15s ease;

  &:hover {
    color: var(--wd-brand-hover);
  }
}

/* 迭代成员管理弹窗 */
.member-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: var(--wd-s2);
  border-bottom: 1px solid var(--wd-border);
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);

  em {
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0 6px;
    height: 16px;
    line-height: 16px;
    border-radius: 8px;
    background: var(--wd-surface-3);
    color: var(--wd-text-2);
    font-size: 11px;
    font-style: normal;
    font-weight: 400;
  }
}
.member-panel__add {
  margin: var(--wd-s3) 0;
}
.member-panel__add-title {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.member-panel__list {
  margin: var(--wd-s2) 0 0;
  padding: 0;
  list-style: none;
  max-height: 260px;
  overflow-y: auto;
}
.member-panel__empty {
  margin: var(--wd-s4) 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}
.member-item {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  height: 34px;
  padding: 0 6px;
  border-radius: var(--wd-radius-xs);

  &:hover {
    background: var(--wd-surface-2);
  }
}
.member-item__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 11px;
}
.member-item__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--wd-text-1);
}
.member-item__badge {
  flex-shrink: 0;
  height: 18px;
  line-height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
}
.member-item__id {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}
.member-item__remove {
  padding: 0;
}
.member-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.member-option__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 10px;
  font-style: normal;
}
.member-option__name {
  color: var(--wd-text-1);
}
.member-option__id {
  margin-left: auto;
  padding-left: 10px;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.query-div {
  i {
    cursor: pointer;
  }
}

/* 完成迭代校验弹窗 */
.unfinished-panel__tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: var(--wd-s2) var(--wd-s3);
  border: 1px solid var(--wd-warning-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-warning-soft);
  color: var(--wd-text-1);
  font-size: 13px;
  line-height: 1.6;

  i {
    margin-top: 2px;
    color: var(--wd-warning);
    font-size: 15px;
  }

  em {
    margin: 0 2px;
    font-style: normal;
    font-weight: 600;
    color: var(--wd-warning);
  }
}
.unfinished-group {
  margin-top: var(--wd-s3);
}
.unfinished-group__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: var(--wd-s2);
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.unfinished-group__count {
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  font-weight: 400;
  text-align: center;
}
.unfinished-list {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}
.unfinished-list__head {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr) 68px 64px 44px;
  align-items: center;
  gap: var(--wd-s2);
  padding: 6px 10px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 12px;
}
.unfinished-list__body {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 220px;
  overflow-y: auto;
}
.unfinished-item {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr) 68px 64px 44px;
  align-items: center;
  gap: var(--wd-s2);
  padding: 8px 10px;
  font-size: 13px;
  color: var(--wd-text-1);

  & + & {
    border-top: 1px solid var(--wd-border);
  }
}
.unfinished-item__id-cell {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.unfinished-item__id {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}
.unfinished-item__copy {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--wd-text-3);
  opacity: 0;
  cursor: pointer;
  transition: opacity 0.15s ease, color 0.15s ease;

  &:hover {
    color: var(--wd-brand);
  }
}
.unfinished-item__id-cell:hover .unfinished-item__copy {
  opacity: 1;
}
.unfinished-item__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.unfinished-item__owner {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-3);
}
.unfinished-item__status {
  justify-self: start;
  margin-left: 0;
}
.unfinished-item__action {
  padding: 0;
  font-size: 12px;
  color: var(--wd-brand);

  &:hover,
  &:focus {
    color: var(--wd-brand-hover);
  }
}
</style>
