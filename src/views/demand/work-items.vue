<template>
  <div class="page">
    <page-header title="个人工作台" :description="headerDesc">
      <template #actions>
        <div class="group-switch">
          <button
            v-for="g in groupOptions"
            :key="g.key"
            class="group-switch__item"
            :class="{ 'is-active': groupBy === g.key }"
            @click="changeGroup(g.key)"
          >
            <i :class="g.icon" />
            <span>{{ g.label }}</span>
          </button>
        </div>
      </template>
    </page-header>

    <data-card flush>
      <!-- 第一行：主操作 + 范围 + 视图设置 -->
      <div class="wi-toolbar">
        <el-button type="primary" icon="el-icon-plus" @click="openCreate"
          >创建工作项</el-button
        >

        <div class="wi-type">
          <button
            v-for="t in typeOptions"
            :key="t.key"
            class="wi-type__item"
            :class="{ 'is-active': workType === t.key }"
            @click="changeType(t.key)"
          >
            <i :class="t.icon" />
            <span>{{ t.label }}</span>
          </button>
        </div>

        <div class="wi-tabs">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            class="wi-tab"
            :class="{ 'is-active': scope === tab.key }"
            @click="changeScope(tab.key)"
          >
            {{ tab.label }}<em>{{ counts[tab.key] }}</em>
          </button>

          <el-dropdown trigger="click" @command="changeScope">
            <button class="wi-tab wi-tab--more" :class="{ 'is-active': moreActive }">
              {{ moreLabel }} <i class="el-icon-arrow-down" />
            </button>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item
                v-for="m in moreOptions"
                :key="m.key"
                :command="m.key"
                :disabled="m.disabled"
              >
                {{ m.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </el-dropdown>
        </div>

        <div class="wi-toolbar__right">
          <button
            class="wi-expiry-tip"
            :class="{
              'is-overdue': expiryOverdue.length > 0,
              'is-soon': !expiryOverdue.length && expirySoon.length > 0,
            }"
            @click="openExpiryDialog"
          >
            <i class="el-icon-warning-outline" />
            <span class="wi-expiry-tip__label">临期提醒</span>
            <b v-if="expiryOverdue.length" class="wi-expiry-tip__badge is-overdue">
              已过期 {{ expiryOverdue.length }}
            </b>
            <b v-if="expirySoon.length" class="wi-expiry-tip__badge is-soon">
              即将过期 {{ expirySoon.length }}
            </b>
          </button>

          <div
            class="wi-space"
            :class="{ 'is-disabled': groupBy !== 'space' }"
            :title="groupBy === 'space' ? '' : '优先级视图按全部空间统计'"
          >
            <i class="el-icon-folder-opened wi-space__icon" />
            <span class="wi-space__label">空间：</span>
            <el-select
              v-model="filters.spaceId"
              size="mini"
              class="wi-space__select"
              :placeholder="allSpaces.length ? '所有' : '暂无可选空间'"
              :disabled="groupBy !== 'space' || !allSpaces.length"
              @change="search"
            >
              <el-option label="所有" value="" />
              <el-option
                v-for="s in allSpaces"
                :key="s.spaceId"
                :label="s.spaceName"
                :value="s.spaceId"
              />
            </el-select>
          </div>

          <button
            class="wi-filter-btn"
            :class="{ 'is-active': filterOpen }"
            @click="filterOpen = !filterOpen"
          >
            <i class="el-icon-s-operation" />
            <span>过滤</span>
          </button>

          <span class="wi-count">共 {{ total }} 个</span>
          <span v-if="isLocalScope" class="wi-local-tag">本地数据</span>
        </div>
      </div>

      <!-- 第二行：条件筛选 -->
      <div v-show="filterOpen" class="wi-filters">
        <el-input
          ref="searchInput"
          v-model="filters.name"
          size="small"
          class="wi-filters__search"
          placeholder="搜索标题（⌘ + K）"
          prefix-icon="el-icon-search"
          clearable
          @keyup.enter.native="search"
          @clear="search"
        />
        <el-date-picker
          v-model="filters.createdRange"
          size="small"
          class="wi-filters__range"
          type="daterange"
          value-format="yyyy-MM-dd"
          range-separator="→"
          start-placeholder="创建开始"
          end-placeholder="创建结束"
          @change="search"
        />
        <el-date-picker
          v-model="filters.expectRange"
          size="small"
          class="wi-filters__range"
          type="daterange"
          value-format="yyyy-MM-dd"
          range-separator="→"
          start-placeholder="预计结束起"
          end-placeholder="预计结束止"
          @change="search"
        />
        <el-select
          v-model="filters.level"
          size="small"
          class="wi-filters__select"
          placeholder="优先级"
          clearable
          @change="search"
        >
          <el-option label="高" :value="1" />
          <el-option label="中" :value="2" />
          <el-option label="低" :value="3" />
        </el-select>
        <el-select
          v-model="filters.status"
          size="small"
          class="wi-filters__select"
          placeholder="状态"
          clearable
          @change="search"
        >
          <el-option v-for="s in statusOptions" :key="s.value" :label="s.name" :value="s.value" />
        </el-select>
        <button class="wi-text-btn" @click="resetFilters">
          <i class="el-icon-refresh-left" /> 清除条件
        </button>
      </div>

      <!-- 批量操作条 -->
      <div v-if="selectedIds.length" class="wi-batch">
        <span class="wi-batch__count">已选 {{ selectedIds.length }} 项</span>
        <el-dropdown trigger="click" @command="batchChangeStatus">
          <span class="wi-batch__action"> 批量修改状态 <i class="el-icon-arrow-down" /> </span>
          <el-dropdown-menu slot="dropdown">
            <el-dropdown-item v-for="s in statusOptions" :key="s.value" :command="s.value">
              {{ s.name }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </el-dropdown>
        <span class="wi-batch__action is-danger" @click="batchDelete">批量删除</span>
        <span class="wi-batch__action" @click="clearSelection">取消选择</span>
      </div>

      <!-- 列表 -->
      <div v-loading="loading" class="wi-table">
        <div class="wi-table__inner">
          <div class="wi-head">
            <div class="wi-cell wi-cell--check">
              <el-checkbox
                :value="allSelected"
                :indeterminate="partSelected"
                @change="toggleSelectAll"
              />
            </div>
            <div class="wi-cell wi-cell--caret"></div>
            <div class="wi-cell wi-cell--title">标题</div>
            <div class="wi-cell wi-cell--status">状态</div>
            <div class="wi-cell wi-cell--level is-sortable" @click="toggleSort('level')">
              优先级 <i :class="sortIcon('level')" />
            </div>
            <div class="wi-cell wi-cell--iteration">迭代</div>
            <div class="wi-cell wi-cell--date is-sortable" @click="toggleSort('expectTime')">
              预计结束 <i :class="sortIcon('expectTime')" />
            </div>
            <div class="wi-cell wi-cell--user">处理人</div>
            <div class="wi-cell wi-cell--time is-sortable" @click="toggleSort('updateTime')">
              处理时间 <i :class="sortIcon('updateTime')" />
            </div>
          </div>

          <template v-for="row in displayRows">
            <div
              v-if="row.kind === 'group'"
              :key="row.key"
              class="wi-group"
              @click="toggleGroup(row.key)"
            >
              <i
                class="wi-group__caret"
                :class="row.collapsed ? 'el-icon-caret-right' : 'el-icon-caret-bottom'"
              />
              <span class="wi-group__label">{{ row.label }}</span>
              <span class="wi-group__count">({{ row.count }})</span>
            </div>

            <div
              v-else
              :key="row.item.id"
              class="wi-row"
              :class="{ 'is-selected': isSelected(row.item.id), 'is-child': row.isChild }"
              @click="openDetail(row.item)"
            >
              <div class="wi-cell wi-cell--check" @click.stop>
                <el-checkbox
                  :value="isSelected(row.item.id)"
                  @change="toggleSelect(row.item.id)"
                />
              </div>
              <div class="wi-cell wi-cell--caret" @click.stop>
                <i
                  v-if="row.item.childCount"
                  class="wi-caret"
                  :class="
                    isExpanded(row.item.id) ? 'el-icon-caret-bottom' : 'el-icon-caret-right'
                  "
                  @click="toggleExpand(row.item.id)"
                />
              </div>
              <div class="wi-cell wi-cell--title">
                <span class="type-chip" :class="'is-' + row.item.type">{{
                  row.item.type === 'bug' ? 'BUG' : 'STORY'
                }}</span>
                <span class="wi-title" :title="row.item.title">{{ row.item.title }}</span>
                <i
                  v-if="row.item.overdue"
                  class="el-icon-warning-outline wi-risk"
                  title="已超过预计结束时间"
                />
              </div>
              <div class="wi-cell wi-cell--status" @click.stop>
                <el-dropdown
                  trigger="click"
                  @command="changeRowStatus(row.item, $event)"
                >
                  <span
                    class="status-pill is-editable"
                    :style="statusStyle(row.item.statusColor)"
                    >{{ row.item.statusName }}</span
                  >
                  <el-dropdown-menu slot="dropdown">
                    <el-dropdown-item
                      v-for="s in statusOptions"
                      :key="s.value"
                      :command="s.value"
                    >
                      {{ s.name }}
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </el-dropdown>
              </div>
              <div class="wi-cell wi-cell--level" @click.stop>
                <el-dropdown
                  trigger="click"
                  @command="changeRowLevel(row.item, $event)"
                >
                  <span
                    v-if="row.item.level"
                    class="level-chip is-editable"
                    :class="'is-l' + row.item.level"
                  >
                    {{ levelText(row.item.level) }}
                  </span>
                  <span v-else class="wi-empty is-editable">-</span>
                  <el-dropdown-menu slot="dropdown">
                    <el-dropdown-item :command="1">P1 · 高</el-dropdown-item>
                    <el-dropdown-item :command="2">P2 · 中</el-dropdown-item>
                    <el-dropdown-item :command="3">P3 · 低</el-dropdown-item>
                  </el-dropdown-menu>
                </el-dropdown>
              </div>
              <div class="wi-cell wi-cell--iteration">
                <span v-if="row.item.iterationName" :title="row.item.iterationName">{{
                  row.item.iterationName
                }}</span>
                <span v-else class="wi-empty">-</span>
              </div>
              <div class="wi-cell wi-cell--date text-mono">
                {{ row.item.expectTime ? fmtDay(row.item.expectTime) : '-' }}
              </div>
              <div class="wi-cell wi-cell--user">
                <template v-if="row.item.acceptorName">
                  <span class="avatar">{{ avatarOf(row.item.acceptorName) }}</span>
                  <span class="wi-user">{{ row.item.acceptorName }}</span>
                </template>
                <span v-else class="wi-empty">-</span>
              </div>
              <div class="wi-cell wi-cell--time text-mono">
                {{ fmtTime(row.item.updateTime || row.item.createTime) }}
              </div>
            </div>
          </template>

          <div v-if="!loading && !displayRows.length" class="wi-empty-state">
            <el-empty :description="emptyText" :image-size="80">
              <el-button size="small" @click="resetFilters"
                >清除筛选条件</el-button
              >
            </el-empty>
          </div>
        </div>
      </div>

      <div v-if="total > pageSize" class="pager">
        <el-pagination
          hide-on-single-page
          background
          layout="total, prev, pager, next"
          :page-size="pageSize"
          :current-page="page"
          :total="total"
          @current-change="onPageChange"
        />
      </div>
    </data-card>

    <!-- 临期提醒：用户点击提示后查看，按「已过期 / 3 天内即将过期」分区展示 -->
    <el-dialog
      :visible.sync="showExpiryDialog"
      width="780px"
      title="临期提醒"
      class="wi-expiry-dialog"
      append-to-body
    >
      <div v-loading="expiryLoading" class="wi-expiry-body">
        <template v-if="expiryOverdue.length || expirySoon.length">
          <div v-if="expiryOverdue.length" class="wi-expiry-section">
            <div class="wi-expiry-section__head is-overdue">
              <i class="el-icon-warning-outline" />
              <span>已过期</span>
              <em>{{ expiryOverdue.length }}</em>
            </div>
            <div
              v-for="item in expiryOverdue"
              :key="item.type + '-' + item.id"
              class="wi-expiry-row"
              @click="viewExpiryItem(item)"
            >
              <span class="type-chip" :class="'is-' + item.type">{{
                item.type === 'bug' ? 'BUG' : 'STORY'
              }}</span>
              <span class="wi-expiry-row__title" :title="item.title">{{ item.title }}</span>
              <span
                class="status-pill"
                :style="statusStyle(item.statusColor)"
                >{{ item.statusName }}</span
              >
              <span class="wi-expiry-row__space" :title="item.spaceName">{{
                item.spaceName || '-'
              }}</span>
              <span class="wi-expiry-row__date text-mono">{{ fmtDay(item.expectTime) }}</span>
              <span class="wi-expiry-row__diff is-overdue">{{ expiryTagText(item) }}</span>
            </div>
          </div>

          <div v-if="expirySoon.length" class="wi-expiry-section">
            <div class="wi-expiry-section__head is-soon">
              <i class="el-icon-time" />
              <span>即将过期（3 天内）</span>
              <em>{{ expirySoon.length }}</em>
            </div>
            <div
              v-for="item in expirySoon"
              :key="item.type + '-' + item.id"
              class="wi-expiry-row"
              @click="viewExpiryItem(item)"
            >
              <span class="type-chip" :class="'is-' + item.type">{{
                item.type === 'bug' ? 'BUG' : 'STORY'
              }}</span>
              <span class="wi-expiry-row__title" :title="item.title">{{ item.title }}</span>
              <span
                class="status-pill"
                :style="statusStyle(item.statusColor)"
                >{{ item.statusName }}</span
              >
              <span class="wi-expiry-row__space" :title="item.spaceName">{{
                item.spaceName || '-'
              }}</span>
              <span class="wi-expiry-row__date text-mono">{{ fmtDay(item.expectTime) }}</span>
              <span class="wi-expiry-row__diff is-soon">{{ expiryTagText(item) }}</span>
            </div>
          </div>
        </template>

        <div v-else-if="!expiryLoading" class="wi-expiry-empty">
          <i class="el-icon-circle-check" />
          <span class="wi-expiry-empty__title">暂无临期数据</span>
          <span class="wi-expiry-empty__sub">当前没有已过期或 3 天内即将过期的待办</span>
        </div>
      </div>
    </el-dialog>

    <!-- 创建工作项：沿用需求/缺陷表单，空间在弹窗头部选 -->
    <el-dialog
      :visible.sync="showCreateDialog"
      width="880px"
      class="wi-create-dialog"
      :close-on-click-modal="false"
      append-to-body
    >
      <div slot="title" class="wi-create-dialog__head">
        <div class="wi-create-dialog__titles">
          <span class="wi-create-dialog__title">{{ createTitle }}</span>
          <span class="wi-create-dialog__sub">{{ createSub }}</span>
        </div>
        <div class="wi-create-dialog__ops">
          <!-- 弹窗内直接切创建需求 / 缺陷，不影响列表当前类型 -->
          <div class="wi-type wi-create-dialog__type">
            <button
              v-for="t in typeOptions"
              :key="t.key"
              class="wi-type__item"
              :class="{ 'is-active': createType === t.key }"
              @click="switchCreateType(t.key)"
            >
              <i :class="t.icon" />
              <span>{{ t.label }}</span>
            </button>
          </div>
          <div class="wi-create-dialog__space">
            <span class="wi-create-dialog__space-label">所属空间</span>
            <el-select v-model="createSpaceId" size="mini" placeholder="选择空间">
              <el-option
                v-for="s in allSpaces"
                :key="s.spaceId"
                :label="s.spaceName"
                :value="s.spaceId"
              />
            </el-select>
          </div>
        </div>
      </div>
      <div v-if="!allSpaces.length" class="wi-create-dialog__empty">
        <i class="el-icon-warning-outline" />
        <span>暂无可选空间，请先创建空间或联系空间管理员邀请</span>
      </div>
      <demand-create
        v-if="showCreateDialog && createType === 'story'"
        :space="createSpaceId"
        :disabled="!allSpaces.length"
        @created="onWorkItemCreated"
        @cancel="showCreateDialog = false"
      />
      <bug-detail
        v-else-if="showCreateDialog"
        :edit="false"
        :space="createSpaceId"
        :disabled="!allSpaces.length"
        @cancel="onWorkItemCreated"
      />
    </el-dialog>

    <!-- 点行打开现有详情：需求走 detail.vue，缺陷走 bug-detail.vue -->
    <el-dialog
      :visible.sync="showDemandDetail"
      width="88%"
      top="5vh"
      class="wd-dialog-plain"
      :show-close="false"
      append-to-body
      @open="reloadDemandDetail"
      @close="onDetailClosed"
    >
      <detail
        v-if="showDemandDetail"
        ref="demandDetailRef"
        :demand="demandId"
        :prev-id="prevDemandId"
        :next-id="nextDemandId"
        @change="onDemandSwitch"
        @close="showDemandDetail = false"
        @deleted="onDemandDeleted"
        @updated="onDetailUpdated"
      />
    </el-dialog>
    <el-dialog
      :visible.sync="showBugDetail"
      width="90%"
      top="5vh"
      class="wd-dialog-plain wd-dialog-bug"
      append-to-body
      @close="onDetailClosed"
    >
      <bug-detail
        v-if="showBugDetail"
        :bug="bugId"
        :edit="false"
        :space="bugSpaceId"
        :iteration="bugIterationId"
        :prev-id="prevBugId"
        :next-id="nextBugId"
        @change="onBugSwitch"
        @cancel="showBugDetail = false"
        @updated="onDetailUpdated"
      />
    </el-dialog>
  </div>
</template>

<script>
import PageHeader from '../../components/page-header.vue'
import DataCard from '../../components/data-card.vue'
import detail from './detail.vue'
import bugDetail from './bug-detail.vue'
import demandCreate from './demand-create.vue'
import spaceApi from '../../http/Space'
import DemandApi from '../../http/DemandApi'
import BugApi from '../../http/BugApi'
import workbenchLocal from '../../lib/workbench-local'
import source, { usingMock } from '../../lib/work-item-source'
import { statusPillStyle } from '../../lib/tag'

export default {
  name: 'WorkItems',
  components: { PageHeader, DataCard, detail, bugDetail, demandCreate },
  data() {
    return {
      // 数据（全部来自 server 语义，页面不做二次排序与分页）
      roots: [],
      total: 0,
      counts: { todo: 0, done: 0, created: 0, all: 0 },
      groupCounts: [],
      statusOptions: [],
      loading: false,
      // 查询条件
      workType: 'story',
      typeOptions: [
        { key: 'story', label: '需求', icon: 'el-icon-document' },
        { key: 'bug', label: '缺陷', icon: 'el-icon-warning-outline' },
      ],
      scope: 'todo',
      tabs: [
        { key: 'todo', label: '待办' },
        { key: 'done', label: '已办' },
        { key: 'created', label: '已创建' },
      ],
      moreOptions: [
        // 后端只能返回 todo/done/created/all，这三个范围先落在本地
        { key: 'starred', label: '已关注' },
        { key: 'recent', label: '最近访问' },
        { key: 'draft', label: '草稿' },
      ],
      // 工作台只按「空间 / 优先级」铺开，不引入迭代维度
      groupOptions: [
        { key: 'space', label: '空间', icon: 'el-icon-folder-opened' },
        { key: 'level', label: '优先级', icon: 'el-icon-s-flag' },
      ],
      groupBy: 'space',
      sortBy: 'expectTime',
      sortOrder: 'asc',
      filterOpen: false,
      filters: {
        name: '',
        status: '',
        level: '',
        spaceId: '',
        createdRange: [],
        expectRange: [],
      },
      page: 1,
      pageSize: 10,
      selectedIds: [],
      expandedRows: {},
      collapsedGroups: {},
      // 详情弹窗：复用 demand.vue / bug.vue 里的同一套详情组件
      showDemandDetail: false,
      showBugDetail: false,
      demandId: '',
      bugId: '',
      bugSpaceId: '',
      bugIterationId: '',
      // 创建工作项：按当前类型打开需求/缺陷表单
      showCreateDialog: false,
      // 弹窗内可选的需求 / 缺陷类型，默认取列表当前类型
      createType: 'story',
      createSpaceId: '',
      allSpaces: [],
      // 临期提醒：当前用户未完成且预计结束时间在 3 天内（含已过期）的工作项
      showExpiryDialog: false,
      expiryLoading: false,
      expiryOverdue: [],
      expirySoon: [],
    }
  },
  computed: {
    headerDesc() {
      return `需求 / 缺陷统一视图 · ${usingMock ? '原型数据' : '实时数据'}`
    },
    moreActive() {
      return this.moreOptions.some((item) => item.key === this.scope)
    },
    // 已关注 / 最近访问 / 草稿 走 localStorage，不再请求后端
    isLocalScope() {
      return ['starred', 'recent', 'draft'].includes(this.scope)
    },
    emptyText() {
      if (this.scope === 'starred') {
        return this.workType === 'bug'
          ? '关注目前只支持需求，切到需求试试'
          : '还没有关注的需求，详情右上角点星标即可关注'
      }
      if (this.scope === 'recent') {
        return '还没有最近访问记录，打开详情后会自动记录'
      }
      if (this.scope === 'draft') {
        return this.workType === 'bug'
          ? '本地草稿目前只支持需求'
          : '还没有本地草稿，详情「更多 → 草稿缓存」可保存'
      }
      return '当前筛选下没有工作项'
    },
    // 详情头部上下切换：只在当前页的需求行里找上一条/下一条
    demandNavList() {
      return this.displayRows
        .filter((row) => row.kind === 'row' && row.item.type !== 'bug')
        .map((row) => row.item.id)
    },
    prevDemandId() {
      const index = this.demandNavList.indexOf(this.demandId)
      return index > 0 ? this.demandNavList[index - 1] : ''
    },
    nextDemandId() {
      const index = this.demandNavList.indexOf(this.demandId)
      return index > -1 && index < this.demandNavList.length - 1
        ? this.demandNavList[index + 1]
        : ''
    },
    // 缺陷详情头部上下切换：只在当前列表的缺陷行里找
    bugNavList() {
      return this.displayRows
        .filter((row) => row.kind === 'row' && row.item.type === 'bug')
        .map((row) => row.item.id)
    },
    prevBugId() {
      const index = this.bugNavList.indexOf(this.bugId)
      return index > 0 ? this.bugNavList[index - 1] : ''
    },
    nextBugId() {
      const index = this.bugNavList.indexOf(this.bugId)
      return index > -1 && index < this.bugNavList.length - 1
        ? this.bugNavList[index + 1]
        : ''
    },
    moreLabel() {
      const hit = this.moreOptions.find((item) => item.key === this.scope)
      return hit ? hit.label : '更多'
    },
    createTitle() {
      return this.createType === 'bug' ? '创建缺陷' : '创建需求'
    },
    createSub() {
      return this.createType === 'bug'
        ? '写清现象、复现步骤与预期，提交后可继续跟进'
        : '先写清背景与目标，创建后可继续补充讨论'
    },
    displayRows() {
      const rows = []
      const groups = new Map()
      this.roots.forEach((root) => {
        const key = this.groupKeyOf(root)
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key).push(root)
      })
      const counts = {}
      this.groupCounts.forEach((item) => {
        counts[item.key] = item
      })
      groups.forEach((items, key) => {
        const collapsed = !!this.collapsedGroups[key]
        const meta = counts[key]
        rows.push({
          kind: 'group',
          key,
          label: meta ? meta.label : this.groupLabelOf(items[0], key),
          count: meta ? meta.count : items.length,
          collapsed,
        })
        if (collapsed) return
        items.forEach((root) => {
          rows.push({ kind: 'row', item: root, isChild: false })
          if (!this.isExpanded(root.id)) return
          const children = root.children || []
          children.forEach((child) => rows.push({ kind: 'row', item: child, isChild: true }))
        })
      })
      return rows
    },
    visibleIds() {
      return this.displayRows.filter((row) => row.kind === 'row').map((row) => row.item.id)
    },
    allSelected() {
      return this.visibleIds.length > 0 && this.visibleIds.every((id) => this.isSelected(id))
    },
    partSelected() {
      const hit = this.visibleIds.filter((id) => this.isSelected(id)).length
      return hit > 0 && hit < this.visibleIds.length
    },
  },
  created() {
    this.loadStatusOptions()
    this.loadAllSpaces()
    this.fetchCounts()
    this.refresh()
    this.loadExpiryReminder()
    window.addEventListener('keydown', this.handleHotkey)
  },
  beforeDestroy() {
    window.removeEventListener('keydown', this.handleHotkey)
  },
  methods: {
    // ------------------------------------------------------------ 数据获取
    commonParams() {
      const created = this.rangeToParams(this.filters.createdRange)
      const expect = this.rangeToParams(this.filters.expectRange)
      return {
        type: this.workType,
        scope: this.scope,
        name: this.filters.name || '',
        status: this.filters.status || '',
        level: this.filters.level || '',
        // 优先级视图查当前用户全部空间的需求 / 缺陷，不按空间过滤
        spaceId: this.groupBy === 'space' ? this.filters.spaceId || '' : '',
        createTimeStart: created.start,
        createTimeEnd: created.end,
        expectTimeStart: expect.start,
        expectTimeEnd: expect.end,
      }
    },
    refresh() {
      if (this.isLocalScope) {
        this.loadLocalScope()
        return
      }
      this.loading = true
      const params = {
        ...this.commonParams(),
        groupBy: this.groupBy,
        page: this.page,
        size: this.pageSize,
        sortBy: this.sortBy,
        sortOrder: this.sortOrder,
      }
      const listTask = source.queryWorkItems(params)
      const groupTask = source.queryGroupCounts({ ...this.commonParams(), groupBy: this.groupBy })
      Promise.all([listTask, groupTask])
        .then(([list, groups]) => {
          this.roots = list.data || []
          this.total = list.total || 0
          this.groupCounts = groups || []
        })
        .catch(() => {
          this.$message.error('工作项列表加载失败')
        })
        .finally(() => {
          this.loading = false
        })
    },
    fetchCounts() {
      source
        .queryCounts({
          type: this.workType,
          spaceId: this.groupBy === 'space' ? this.filters.spaceId || '' : '',
        })
        .then((counts) => {
          this.counts = counts || this.counts
        })
        .catch(() => {
          this.$message.error('工作项计数加载失败')
        })
    },
    // 已关注 / 最近访问 / 草稿：数据来自 localStorage，筛选与分页在前端完成
    loadLocalScope() {
      const stores = {
        starred: workbenchLocal.getWatched(),
        recent: workbenchLocal.getRecent(),
        draft: workbenchLocal.getDrafts(),
      }
      const keyword = (this.filters.name || '').trim().toLowerCase()
      const list = (stores[this.scope] || []).filter((item) => {
        if ((item.type || 'story') !== this.workType) return false
        if (keyword && !(item.title || '').toLowerCase().includes(keyword)) return false
        if (this.filters.status && item.status != this.filters.status) return false
        if (this.filters.level && item.level != this.filters.level) return false
        if (
          this.groupBy === 'space' &&
          this.filters.spaceId &&
          item.spaceId !== this.filters.spaceId
        )
          return false
        return true
      })
      const start = (this.page - 1) * this.pageSize
      this.roots = list.slice(start, start + this.pageSize).map((item) => ({
        ...item,
        type: item.type || 'story',
        spaceName: item.spaceName || this.spaceNameOf(item.spaceId),
      }))
      this.total = list.length
      this.groupCounts = []
      this.selectedIds = []
      this.loading = false
    },
    spaceNameOf(spaceId) {
      if (!spaceId) return ''
      const space = this.allSpaces.find((item) => item.spaceId === spaceId)
      return space ? space.spaceName : ''
    },
    loadStatusOptions() {
      source
        .queryStatusOptions(this.workType)
        .then((options) => {
          this.statusOptions = options || []
          this.filters.status = ''
        })
        .catch(() => {
          this.statusOptions = []
        })
    },
    // 创建工作项要落到具体空间，这里取空间全量列表；空间下拉筛选项也复用这份列表，不随需求/缺陷类型切换
    loadAllSpaces() {
      spaceApi
        .getSpaceList()
        .then((res) => {
          this.allSpaces = res.data || []
          // 弹窗已经打开但空间还没选时，补一个默认空间
          if (this.showCreateDialog && !this.createSpaceId && this.allSpaces.length) {
            this.createSpaceId = this.allSpaces[0].spaceId
          }
          // 本地范围的空间名依赖空间字典，回来晚时重算一次分组标题
          if (this.isLocalScope) {
            this.loadLocalScope()
          }
        })
        .catch(() => {
          this.allSpaces = []
        })
    },
    // 临期提醒：查出当前用户（scope=todo，未完成）预计结束时间 <= 未来三天的需求/缺陷，
    // 再按当前时间区分已过期与 3 天内即将过期
    loadExpiryReminder() {
      const deadline = Date.now() + 3 * 24 * 60 * 60 * 1000
      this.expiryLoading = true
      Promise.all([
        this.fetchExpiryItems('story', deadline),
        this.fetchExpiryItems('bug', deadline),
      ])
        .then(([storyItems, bugItems]) => {
          const now = Date.now()
          const overdue = []
          const soon = []
          storyItems.concat(bugItems).forEach((item) => {
            if (!item.expectTime || item.expectTime > deadline) return
            if (item.expectTime < now) overdue.push(item)
            else soon.push(item)
          })
          const byExpectTime = (a, b) => a.expectTime - b.expectTime
          this.expiryOverdue = overdue.sort(byExpectTime)
          this.expirySoon = soon.sort(byExpectTime)
        })
        .catch(() => {})
        .finally(() => {
          this.expiryLoading = false
        })
    },
    // 列表分页只切根节点，这里按 total 翻页把所有命中的根节点取全再展平子节点
    fetchExpiryItems(type, deadline) {
      const size = 100
      const fetchPage = (page, acc) =>
        source
          .queryWorkItems({
            type,
            scope: 'todo',
            expectTimeEnd: deadline,
            page,
            size,
            sortBy: 'expectTime',
            sortOrder: 'asc',
          })
          .then((pageData) => {
            const roots = pageData.data || []
            const total = pageData.total || 0
            const next = acc.concat(roots)
            if (roots.length && next.length < total) {
              return fetchPage(page + 1, next)
            }
            return next
          })
      return fetchPage(1, []).then((roots) => this.flattenWorkItems(roots))
    },
    flattenWorkItems(list, result = []) {
      list.forEach((item) => {
        result.push(item)
        if (item.children && item.children.length) {
          this.flattenWorkItems(item.children, result)
        }
      })
      return result
    },
    openExpiryDialog() {
      this.showExpiryDialog = true
      this.loadExpiryReminder()
    },
    // 弹窗里点击条目直接打开对应需求/缺陷详情
    viewExpiryItem(item) {
      this.showExpiryDialog = false
      this.openDetail(item)
    },
    expiryTagText(item) {
      const diff = item.expectTime - Date.now()
      const abs = Math.abs(diff)
      const day = 24 * 60 * 60 * 1000
      const hour = 60 * 60 * 1000
      let remain = ''
      if (abs < hour) {
        return diff < 0 ? '刚刚过期' : '即将到期'
      }
      if (abs >= day) {
        remain = `${Math.floor(abs / day)} 天`
      } else {
        remain = `${Math.floor(abs / hour)} 小时`
      }
      return diff < 0 ? `已过期 ${remain}` : `剩余 ${remain}`
    },
    // ------------------------------------------------------------ 查询交互
    changeType(key) {
      if (this.workType === key) return
      this.workType = key
      this.selectedIds = []
      this.expandedRows = {}
      this.page = 1
      this.filters.status = ''
      // 空间筛选与当前类型无关，保持用户已选的空间不变
      this.loadStatusOptions()
      this.fetchCounts()
      this.refresh()
    },
    changeScope(key) {
      if (this.scope === key) return
      const target = this.moreOptions.find((item) => item.key === key)
      if (target && target.disabled) return
      this.scope = key
      this.page = 1
      this.clearSelection()
      this.refresh()
    },
    changeGroup(key) {
      if (this.groupBy === key) return
      this.groupBy = key
      this.collapsedGroups = {}
      this.page = 1
      this.clearSelection()
      this.refresh()
      this.fetchCounts()
    },
    search() {
      this.page = 1
      this.clearSelection()
      this.refresh()
    },
    resetFilters() {
      this.filters.name = ''
      this.filters.status = ''
      this.filters.level = ''
      this.filters.spaceId = ''
      this.filters.createdRange = []
      this.filters.expectRange = []
      this.search()
    },
    toggleSort(key) {
      if (this.sortBy === key) this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc'
      else {
        this.sortBy = key
        this.sortOrder = 'asc'
      }
      this.page = 1
      this.refresh()
    },
    sortIcon(key) {
      if (this.sortBy !== key) return 'el-icon-sort'
      return this.sortOrder === 'asc' ? 'el-icon-caret-top' : 'el-icon-caret-bottom'
    },
    onPageChange(page) {
      this.page = page
      this.clearSelection()
      this.refresh()
    },
    handleHotkey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        this.filterOpen = true
        this.$nextTick(() => {
          if (this.$refs.searchInput) this.$refs.searchInput.focus()
        })
      }
    },
    rangeToParams(range) {
      if (!range || range.length !== 2) return { start: '', end: '' }
      return {
        start: new Date(`${range[0]}T00:00:00`).getTime(),
        end: new Date(`${range[1]}T23:59:59`).getTime(),
      }
    },
    // ------------------------------------------------------------ 展开 / 分组
    groupKeyOf(item) {
      if (this.groupBy === 'level') return String(item.level || 0)
      return item.spaceId || ''
    },
    groupLabelOf(item, key) {
      if (this.groupBy === 'level') {
        return key === '0' ? '未设置优先级' : `${this.levelText(item.level)}优先级`
      }
      return item.spaceName || '默认空间'
    },
    isExpanded(id) {
      return !!this.expandedRows[id]
    },
    toggleExpand(id) {
      this.$set(this.expandedRows, id, !this.expandedRows[id])
    },
    toggleGroup(key) {
      this.$set(this.collapsedGroups, key, !this.collapsedGroups[key])
    },
    // ------------------------------------------------------------ 选择与批处理
    isSelected(id) {
      return this.selectedIds.includes(id)
    },
    toggleSelect(id) {
      const index = this.selectedIds.indexOf(id)
      if (index > -1) this.selectedIds.splice(index, 1)
      else this.selectedIds.push(id)
    },
    toggleSelectAll(checked) {
      if (checked) this.selectedIds = Array.from(new Set(this.selectedIds.concat(this.visibleIds)))
      else this.selectedIds = this.selectedIds.filter((id) => !this.visibleIds.includes(id))
    },
    clearSelection() {
      this.selectedIds = []
    },
    batchChangeStatus(status) {
      const count = this.selectedIds.length
      source
        .batchUpdateStatus({ type: this.workType, ids: this.selectedIds, status })
        .then(() => {
          this.$message.success(`已更新 ${count} 项状态`)
          this.clearSelection()
          this.refresh()
          this.fetchCounts()
          this.loadExpiryReminder()
        })
        .catch(() => {
          // 错误提示由全局拦截器统一弹出，这里只刷新恢复真实状态
          this.refresh()
          this.fetchCounts()
          this.loadExpiryReminder()
        })
    },
    batchDelete() {
      const count = this.selectedIds.length
      this.$confirm(`确认删除选中的 ${count} 个工作项？`, '批量删除', { type: 'warning' })
        .then(() =>
          source.batchDelete({ type: this.workType, ids: this.selectedIds }).then(() => {
            this.$message.success(`已删除 ${count} 项`)
            this.clearSelection()
            this.refresh()
            this.fetchCounts()
            this.loadExpiryReminder()
          })
        )
        .catch(() => {})
    },
    // ------------------------------------------------------------ 展示工具
    openDetail(item) {
      // 打开即记录到「最近访问」，快照与列表行字段同名
      workbenchLocal.pushRecent(workbenchLocal.snapshotOf(item))
      if (item.type === 'bug') {
        this.bugId = item.id
        // 缺陷详情提交时会带上空间/迭代，这里透传行上的值，避免编辑时被清空
        this.bugSpaceId = item.spaceId || ''
        this.bugIterationId = item.iterationId || ''
        this.showBugDetail = true
        return
      }
      this.demandId = item.id
      this.showDemandDetail = true
    },
    onDemandSwitch(id) {
      this.demandId = id
    },
    onBugSwitch(id) {
      if (!id) return
      this.bugId = id
      // 切换后同步行上的空间/迭代，避免继续编辑时归属错位
      const row = this.displayRows.find(
        (item) => item.kind === 'row' && String(item.item.id) === String(id)
      )
      if (row) {
        this.bugSpaceId = row.item.spaceId || ''
        this.bugIterationId = row.item.iterationId || ''
      }
    },
    // 弹窗打开后兜底：内容实例没拿到数据时重新拉一次
    reloadDemandDetail() {
      this.$nextTick(() => {
        const detail = this.$refs.demandDetailRef
        if (detail && detail.reloadIfNeeded) detail.reloadIfNeeded()
      })
    },
    onDemandDeleted() {
      this.showDemandDetail = false
      this.refresh()
      this.fetchCounts()
      this.loadExpiryReminder()
    },
    // 复制/移动/子需求/转缺陷后列表与角标可能变化
    onDetailUpdated() {
      this.refresh()
      this.fetchCounts()
      this.loadExpiryReminder()
    },
    // 行内改状态：单条也走批量接口，成功后同步本地快照
    changeRowStatus(item, status) {
      if (status == item.status) return
      const meta = this.statusOptions.find((option) => option.value == status) || {}
      source
        .batchUpdateStatus({ type: item.type, ids: [item.id], status })
        .then(() => {
          workbenchLocal.patchSnapshot(item.id, {
            status,
            statusName: meta.name,
            statusColor: meta.color,
          })
          this.$message.success('状态已更新')
          this.refresh()
          this.fetchCounts()
          this.loadExpiryReminder()
        })
        .catch(() => {
          // 错误提示由全局拦截器统一弹出，这里只刷新恢复真实状态
          this.refresh()
          this.fetchCounts()
          this.loadExpiryReminder()
        })
    },
    // 行内改优先级：后端更新按非空字段生效，只传 id + level 不会覆盖其它字段
    changeRowLevel(item, level) {
      if (level == item.level) return
      const request =
        item.type === 'bug'
          ? BugApi.updateBug({ bugId: item.id, level })
          : DemandApi.updateDemand({ demandId: item.id, level })
      request
        .then((res) => {
          if (!res.data) throw new Error('update failed')
          workbenchLocal.patchSnapshot(item.id, { level })
          this.$message.success('优先级已更新')
          this.refresh()
        })
        .catch(() => {
          this.$message.error('优先级更新失败')
        })
    },
    // 详情里可能改了状态/接受人，关窗后刷新列表与角标
    onDetailClosed() {
      this.refresh()
      this.fetchCounts()
      this.loadExpiryReminder()
    },
    // 创建工作项：默认落在工具栏筛选的空间，没有则取第一个空间
    openCreate() {
      // 默认跟列表当前类型一致，弹窗里可再切
      this.createType = this.workType
      this.createSpaceId =
        this.filters.spaceId ||
        (this.allSpaces[0] ? this.allSpaces[0].spaceId : '')
      this.showCreateDialog = true
    },
    // 弹窗内切类型只换表单，不改列表筛选
    switchCreateType(key) {
      if (this.createType === key) return
      this.createType = key
    },
    // 表单组件成功后 / 取消关闭时统一回调：关窗并刷新列表与角标
    onWorkItemCreated() {
      this.showCreateDialog = false
      this.refresh()
      this.fetchCounts()
      this.loadExpiryReminder()
    },
    levelText(level) {
      return { 1: '高', 2: '中', 3: '低' }[level] || '-'
    },
    avatarOf(name) {
      return name ? name.charAt(0) : '?'
    },
    statusStyle(hex) {
      return statusPillStyle(hex)
    },
    fmtDay(ts) {
      const d = new Date(ts)
      const p = (n) => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
    },
    fmtTime(ts) {
      const d = new Date(ts)
      const p = (n) => String(n).padStart(2, '0')
      return `${this.fmtDay(ts)} ${p(d.getHours())}:${p(d.getMinutes())}`
    },
  },
}
</script>

<style lang="less" scoped>
/* ------------------------------------------------------------ 分组切换器 */
.group-switch {
  display: inline-flex;
  align-items: center;
  gap: var(--wd-s1);
  padding: 4px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
}

.group-switch__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 var(--wd-s3);
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}

.group-switch__item:hover {
  color: var(--wd-text-1);
}

.group-switch__item.is-active {
  background: var(--wd-surface-3);
  color: var(--wd-text-1);
}

/* ---------------------------------------------------------------- 工具条 */
.wi-toolbar {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  flex-wrap: wrap;
  padding: var(--wd-s3) var(--wd-s5);
  border-bottom: 1px solid var(--wd-border);
}

.wi-tabs {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}

.wi-type {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
}

.wi-type__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 var(--wd-s3);
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}

.wi-type__item:hover {
  color: var(--wd-text-1);
}

.wi-type__item.is-active {
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  box-shadow: inset 0 0 0 1px var(--wd-nav-ring);
}

.wi-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 var(--wd-s4);
  border: 1px solid var(--wd-border);
  border-radius: 15px;
  background: transparent;
  color: var(--wd-text-2);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.wi-tab em {
  font-style: normal;
  font-size: 12px;
  color: var(--wd-text-3);
}

.wi-tab:hover {
  color: var(--wd-text-1);
  border-color: var(--wd-border-strong);
}

.wi-tab.is-active {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
}

.wi-tab.is-active em {
  color: var(--wd-brand-hover);
}

.wi-tab--more i {
  font-size: 11px;
}

.wi-toolbar__right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
}

.wi-space {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  color: var(--wd-text-2);
}

.wi-space.is-disabled {
  opacity: 0.55;
}

.wi-space__icon {
  color: var(--wd-text-3);
}

.wi-space__select {
  width: 92px;
}

.wi-space ::v-deep .el-input__inner {
  height: 26px;
  line-height: 26px;
  padding: 0 22px 0 6px;
  background: transparent;
  border-color: transparent;
  color: var(--wd-text-1);
}

.wi-space ::v-deep .el-input__inner:hover {
  border-color: var(--wd-border-strong);
}

.wi-expiry-tip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--wd-border);
  border-radius: 15px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease,
    box-shadow 0.16s ease;
}

.wi-expiry-tip:hover {
  color: var(--wd-text-1);
  border-color: var(--wd-border-strong);
}

.wi-expiry-tip__label {
  white-space: nowrap;
}

.wi-expiry-tip__badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 10px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.wi-expiry-tip__badge.is-overdue {
  color: var(--wd-on-danger);
  background: var(--wd-danger-solid);
  box-shadow: 0 0 0 3px var(--wd-danger-soft-strong);
}

.wi-expiry-tip__badge.is-soon {
  color: var(--wd-on-warning);
  background: var(--wd-warning);
  box-shadow: 0 0 0 3px var(--wd-warning-soft);
}

.wi-expiry-tip.is-overdue {
  color: var(--wd-danger);
  border-color: var(--wd-danger-border);
  background: var(--wd-danger-soft);
  font-weight: 600;
  box-shadow: 0 6px 18px -10px var(--wd-danger-border);
}

.wi-expiry-tip.is-overdue:hover {
  color: var(--wd-danger);
  border-color: var(--wd-danger);
  background: var(--wd-danger-soft-strong);
}

.wi-expiry-tip.is-soon {
  color: var(--wd-warning);
  border-color: var(--wd-warning-border);
  background: var(--wd-warning-soft);
  font-weight: 600;
  box-shadow: 0 6px 18px -10px var(--wd-warning-border);
}

.wi-expiry-tip.is-soon:hover {
  color: var(--wd-warning);
  border-color: var(--wd-warning);
  background: var(--wd-warning-soft-strong);
}

.wi-expiry-tip.is-overdue > i,
.wi-expiry-tip.is-soon > i {
  animation: wi-expiry-pulse 1.8s ease-in-out infinite;
}

@keyframes wi-expiry-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.5;
    transform: scale(1.18);
  }
}

.wi-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 var(--wd-s3);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}

.wi-filter-btn:hover {
  color: var(--wd-text-1);
  border-color: var(--wd-border-strong);
}

.wi-filter-btn.is-active {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
}

.wi-count {
  font-size: 12.5px;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.wi-local-tag {
  padding: 0 6px;
  font-size: 11px;
  line-height: 18px;
  color: var(--wd-warning);
  background: var(--wd-surface-2);
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  white-space: nowrap;
}

/* ------------------------------------------------------------ 条件筛选行 */
.wi-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2);
  padding: var(--wd-s2) var(--wd-s5);
  background: var(--wd-overlay);
  border-bottom: 1px solid var(--wd-border);
}

.wi-filters__search {
  width: 260px;
}

.wi-filters__range {
  width: 236px;
}

/* theme-chalk 把 daterange 写死 350px，这里按暗色工具栏密度收窄 */
.wi-filters ::v-deep .el-range-editor.el-input__inner {
  width: 236px;
  padding: 0 8px;
}

.wi-filters ::v-deep .el-range-input {
  font-size: 12.5px;
}

.wi-filters ::v-deep .el-range-separator {
  width: 18px;
  line-height: 30px;
  font-size: 12px;
}

.wi-filters__select {
  width: 108px;
}

.wi-text-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 var(--wd-s2);
  border: none;
  background: transparent;
  color: var(--wd-text-3);
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.16s ease;
}

.wi-text-btn:hover {
  color: var(--wd-text-1);
}

/* ------------------------------------------------------------ 批量操作条 */
.wi-batch {
  display: flex;
  align-items: center;
  gap: var(--wd-s4);
  padding: var(--wd-s2) var(--wd-s5);
  background: var(--wd-brand-soft);
  border-bottom: 1px solid var(--wd-border);
  font-size: 13px;
}

.wi-batch__count {
  color: var(--wd-brand-hover);
  font-weight: 500;
}

.wi-batch__action {
  color: var(--wd-text-2);
  cursor: pointer;
}

.wi-batch__action:hover {
  color: var(--wd-text-1);
}

.wi-batch__action.is-danger:hover {
  color: var(--wd-danger);
}

/* ------------------------------------------------------------------ 表格 */
.wi-table {
  overflow-x: auto;
  min-height: 120px;
}

.wi-table__inner {
  min-width: 1120px;
}

.wi-head,
.wi-row {
  display: grid;
  grid-template-columns:
    44px 28px minmax(260px, 1.6fr) 104px 92px 150px 116px 140px 156px;
  align-items: center;
}

.wi-head {
  height: 40px;
  background: var(--wd-surface-2);
  border-bottom: 1px solid var(--wd-border);
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.wi-cell {
  padding: 0 var(--wd-s2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wi-head .wi-cell.is-sortable {
  cursor: pointer;
  user-select: none;
}

.wi-head .wi-cell.is-sortable:hover {
  color: var(--wd-text-1);
}

.wi-head .wi-cell i {
  font-size: 12px;
  margin-left: 2px;
}

/* 分组标题 */
.wi-group {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  height: 44px;
  padding: 0 var(--wd-s4);
  background: var(--wd-surface-2);
  border-bottom: 1px solid var(--wd-border);
  cursor: pointer;
  user-select: none;
}

.wi-group:hover {
  background: var(--wd-surface-3);
}

.wi-group__caret {
  font-size: 12px;
  color: var(--wd-text-3);
}

.wi-group__label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.wi-group__count {
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 数据行 */
.wi-row {
  height: 46px;
  font-size: 13px;
  color: var(--wd-text-1);
  border-bottom: 1px solid var(--wd-border);
  cursor: pointer;
  transition: background 0.16s ease;
}

.wi-row:hover {
  background: var(--wd-surface-2);
}

.wi-row.is-selected {
  background: var(--wd-brand-soft);
}

.wi-row.is-child {
  background: var(--wd-overlay);
}

.wi-row.is-child .wi-cell--title {
  padding-left: var(--wd-s5);
}

.wi-caret {
  cursor: pointer;
  color: var(--wd-text-3);
  font-size: 12px;
}

.wi-caret:hover {
  color: var(--wd-text-1);
}

.wi-title {
  color: var(--wd-text-1);
}

.wi-row:hover .wi-title {
  color: var(--wd-brand-hover);
}

.wi-risk {
  margin-left: 6px;
  font-size: 13px;
  color: var(--wd-warning);
}

.wi-empty {
  color: var(--wd-text-3);
}

.wi-user {
  margin-left: 6px;
  color: var(--wd-text-2);
}

/* 类型 / 状态 / 优先级 */
.type-chip {
  display: inline-flex;
  align-items: center;
  height: 18px;
  margin-right: 8px;
  padding: 0 6px;
  border-radius: 3px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  vertical-align: middle;
}

.type-chip.is-bug {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
  border: 1px solid var(--wd-danger-border);
}

.type-chip.is-story {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  border: 1px solid var(--wd-brand-ring);
}

.status-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border: 1px solid var(--wd-border);
  border-radius: 11px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 12px;
}

/* 行内直改：胶囊 / 优先级点一下就能选 */
.status-pill.is-editable,
.level-chip.is-editable,
.wi-empty.is-editable {
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.status-pill.is-editable:hover,
.level-chip.is-editable:hover {
  opacity: 0.8;
}

.wi-cell--status ::v-deep .el-dropdown,
.wi-cell--level ::v-deep .el-dropdown {
  display: inline-flex;
  align-items: center;
}

.level-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11.5px;
  font-weight: 500;
}

.level-chip.is-l1 {
  color: var(--wd-on-danger);
  background: var(--wd-danger-solid);
}

.level-chip.is-l2 {
  color: var(--wd-on-warning);
  background: var(--wd-warning);
}

.level-chip.is-l3 {
  color: var(--wd-text-1);
  background: var(--wd-surface-3);
}

.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 11px;
  color: #fff;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  vertical-align: middle;
}

.wi-empty-state {
  padding: var(--wd-s6) 0;
}

/* ------------------------------------------------------ 临期提醒弹窗 */
.wi-expiry-dialog {
  ::v-deep .el-dialog {
    max-width: calc(100vw - 32px);
  }

  ::v-deep .el-dialog__body {
    padding: 8px 20px 18px;
  }
}

.wi-expiry-body {
  min-height: 120px;
}

.wi-expiry-section + .wi-expiry-section {
  margin-top: var(--wd-s4);
}

.wi-expiry-section__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: var(--wd-s2);
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.wi-expiry-section__head em {
  font-style: normal;
  font-size: 12px;
  font-weight: 400;
  color: var(--wd-text-3);
}

.wi-expiry-section__head.is-overdue {
  color: var(--wd-danger);
}

.wi-expiry-section__head.is-soon {
  color: var(--wd-warning);
}

.wi-expiry-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: var(--wd-s6) 0 var(--wd-s5);
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.wi-expiry-empty i {
  margin-bottom: 4px;
  font-size: 36px;
  color: var(--wd-success);
}

.wi-expiry-empty__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.wi-expiry-empty__sub {
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.wi-expiry-row {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  padding: 9px var(--wd-s3);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.wi-expiry-row + .wi-expiry-row {
  margin-top: 6px;
}

.wi-expiry-row:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-3);
}

.wi-expiry-row .status-pill {
  flex-shrink: 0;
}

.wi-expiry-row__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--wd-text-1);
}

.wi-expiry-row__space {
  width: 92px;
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-3);
}

.wi-expiry-row__date {
  width: 84px;
  flex-shrink: 0;
  font-size: 12px;
  color: var(--wd-text-2);
}

.wi-expiry-row__diff {
  width: 82px;
  flex-shrink: 0;
  text-align: right;
  font-size: 12px;
}

.wi-expiry-row__diff.is-overdue {
  color: var(--wd-danger);
}

.wi-expiry-row__diff.is-soon {
  color: var(--wd-warning);
}

/* ------------------------------------------------------ 创建工作项弹窗 */
.wi-create-dialog {
  ::v-deep .el-dialog {
    max-width: calc(100vw - 32px);
  }

  ::v-deep .el-dialog__header {
    /* 右侧留出关闭按钮的位置，避免所属空间与关闭图标重叠 */
    padding: 14px 52px 10px 20px;
    border-bottom: 1px solid var(--wd-border);
  }

  /* 需求/缺陷表单自带内边距与底部操作条 */
  ::v-deep .el-dialog__body {
    padding: 0;
  }
}

.wi-create-dialog__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s4);
}

.wi-create-dialog__titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.wi-create-dialog__ops {
  display: flex;
  align-items: center;
  gap: var(--wd-s4);
  flex-shrink: 0;
}

/* 弹窗里的需求/缺陷切换更紧凑一些 */
.wi-create-dialog__type {
  height: 28px;
  padding: 2px;
}

.wi-create-dialog__type .wi-type__item {
  height: 22px;
  padding: 0 10px;
  font-size: 12px;
}

.wi-create-dialog__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.wi-create-dialog__sub {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.wi-create-dialog__space {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  font-size: 12.5px;
  color: var(--wd-text-2);
}

.wi-create-dialog__space-label {
  color: var(--wd-text-3);
}

.wi-create-dialog__space ::v-deep .el-input {
  width: 156px;
}

.wi-create-dialog__space ::v-deep .el-input__inner {
  height: 28px;
  line-height: 28px;
}

.wi-create-dialog__empty {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
  background: var(--wd-warning-soft);
  border-bottom: 1px solid var(--wd-warning-border);
  font-size: 12.5px;
  color: var(--wd-warning);
}
</style>
