<template>
  <div
    ref="monitorRoot"
    class="monitor"
    :class="{ 'is-fullscreen': isFullscreen, 'is-standalone': standalone }"
  >
    <!-- 工具条 -->
    <div class="mon-toolbar">
      <div class="mon-toolbar__meta">
        <span v-if="standalone" class="mon-standalone-title">
          <i class="el-icon-monitor"></i> 节点监控
        </span>
        <span
          class="live-dot"
          :class="{ 'is-running': autoRefresh && !loadError }"
        ></span>
        <span v-if="lastUpdatedText" class="refresh-time"
          >数据采样于 {{ lastUpdatedText }}</span
        >
        <span v-else class="refresh-time">{{
          isLoading ? '正在加载监控数据…' : '尚未刷新'
        }}</span>
        <span v-if="loadError" class="load-error">
          <i class="el-icon-warning-outline"></i>{{ loadError }}
        </span>
      </div>
      <div class="mon-toolbar__actions">
        <div class="auto-refresh">
          <el-switch v-model="autoRefresh"></el-switch>
          <span class="auto-refresh__label">自动刷新</span>
          <el-select
            v-model="refreshInterval"
            size="mini"
            :disabled="!autoRefresh"
            class="interval-select"
          >
            <el-option :value="10" label="10 秒"></el-option>
            <el-option :value="30" label="30 秒"></el-option>
            <el-option :value="60" label="60 秒"></el-option>
          </el-select>
        </div>
        <el-button
          type="primary"
          size="mini"
          icon="el-icon-refresh"
          :loading="isLoading"
          @click="refresh"
        >
          刷新
        </el-button>
        <el-tooltip
          v-if="!standalone"
          content="在新标签页全屏打开监控"
          placement="bottom"
          :open-delay="200"
        >
          <el-button size="mini" icon="el-icon-top-right" @click="openStandalone">
            新标签页
          </el-button>
        </el-tooltip>
        <el-button
          size="mini"
          :icon="isFullscreen ? 'el-icon-scale-to-original' : 'el-icon-full-screen'"
          @click="toggleFullscreen"
        >
          {{ isFullscreen ? '退出全屏' : '全屏' }}
        </el-button>
        <el-button v-if="standalone" size="mini" icon="el-icon-back" @click="goBack">
          返回系统
        </el-button>
      </div>
    </div>

    <!-- 首次加载骨架 -->
    <div v-if="isFirstLoading" class="skeleton">
      <div class="skeleton__banner"></div>
      <div class="skeleton__stats">
        <div v-for="n in 4" :key="n" class="skeleton__card"></div>
      </div>
      <div class="skeleton__nodes">
        <div v-for="n in 2" :key="'n' + n" class="skeleton__node"></div>
      </div>
    </div>

    <template v-else>
      <!-- 容量评估结论 -->
      <section class="verdict" :class="'is-' + verdict.level">
        <div class="verdict__icon">
          <i :class="verdict.icon"></i>
        </div>
        <div class="verdict__main">
          <div class="verdict__title">{{ verdict.title }}</div>
          <div class="verdict__desc">{{ verdict.desc }}</div>
          <div v-if="attentionNodes.length" class="verdict__issues">
            <button
              v-for="node in attentionNodes"
              :key="node.key"
              type="button"
              class="issue-chip"
              :class="'is-' + attentionKey(node)"
              :title="`查看 ${node.ip} 详情`"
              @click="focusNode(node)"
            >
              <i class="issue-chip__dot"></i>
              <span class="issue-chip__status">{{ attentionLabel(node) }}</span>
              <span class="issue-chip__ip">{{ node.ip }}</span>
            </button>
          </div>
        </div>
        <div class="verdict__legend">
          <button
            v-for="chip in levelChips"
            :key="chip.level"
            type="button"
            class="legend-chip"
            :class="['is-' + chip.key, { 'is-active': statusFilter === chip.level }]"
            :title="`点击筛选「${chip.label}」节点`"
            @click="toggleStatusFilter(chip.level)"
          >
            <i class="legend-chip__dot"></i>{{ chip.label }}
            <b>{{ chip.count }}</b>
          </button>
          <button
            v-if="unavailableCount > 0"
            type="button"
            class="legend-chip"
            :class="['is-offline', { 'is-active': statusFilter === 'OFFLINE' }]"
            title="点击筛选「不可达」节点"
            @click="toggleStatusFilter('OFFLINE')"
          >
            <i class="legend-chip__dot"></i>不可达
            <b>{{ unavailableCount }}</b>
          </button>
        </div>
      </section>

      <!-- 总览指标 -->
      <section class="stat-grid">
        <div class="stat-card">
          <div class="stat-card__head">
            <span class="stat-card__label">Client 节点</span>
            <span class="stat-card__icon is-brand"
              ><i class="el-icon-cpu"></i
            ></span>
          </div>
          <div class="stat-card__value">{{ clientData.length }}</div>
          <div class="stat-card__sub">{{ clientStatSub }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__head">
            <span class="stat-card__label">Client 最高使用率</span>
            <span class="stat-card__icon" :class="clientMaxTone">
              <i class="el-icon-odometer"></i>
            </span>
          </div>
          <div class="stat-card__value" :class="clientMaxTone">
            {{ clientMaxPercentText }}
          </div>
          <div class="stat-card__sub">{{ clientMaxSub }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__head">
            <span class="stat-card__label">Master 节点</span>
            <span class="stat-card__icon is-cyan"
              ><i class="el-icon-s-platform"></i
            ></span>
          </div>
          <div class="stat-card__value">{{ masterData.length }}</div>
          <div class="stat-card__sub">{{ masterStatSub }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__head">
            <span class="stat-card__label">需关注节点</span>
            <span class="stat-card__icon" :class="attentionTone">
              <i class="el-icon-warning-outline"></i>
            </span>
          </div>
          <div class="stat-card__value" :class="attentionTone">
            {{ attentionCount }}
          </div>
          <div class="stat-card__sub">{{ attentionSub }}</div>
        </div>
      </section>

      <!-- 状态筛选提示 -->
      <div v-if="statusFilter" class="filter-bar">
        <i class="el-icon-filter"></i>
        <span>仅显示「{{ statusFilterLabel }}」节点</span>
        <button type="button" class="filter-bar__clear" @click="clearStatusFilter">
          显示全部
        </button>
      </div>

      <!-- 节点列表：Client / Master 平行切换，默认先看 Client -->
      <section class="node-section">
        <header class="node-section__head">
          <div class="node-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              class="node-tab"
              :class="{ 'is-active': activeKind === 'client' }"
              :aria-selected="activeKind === 'client' ? 'true' : 'false'"
              @click="activeKind = 'client'"
            >
              <span class="node-tab__mark is-client"></span>
              <span class="node-tab__title">Client 节点</span>
              <span class="node-tab__count">{{ clientCountText }}</span>
              <span
                v-if="clientAttentionCount > 0"
                class="node-tab__alert"
                :class="clientAttentionTone"
                >{{ clientAttentionCount }} 需关注</span
              >
            </button>
            <button
              type="button"
              role="tab"
              class="node-tab"
              :class="{ 'is-active': activeKind === 'master' }"
              :aria-selected="activeKind === 'master' ? 'true' : 'false'"
              @click="activeKind = 'master'"
            >
              <span class="node-tab__mark is-master"></span>
              <span class="node-tab__title">Master 节点</span>
              <span class="node-tab__count">{{ masterCountText }}</span>
              <span
                v-if="masterAttentionCount > 0"
                class="node-tab__alert"
                :class="masterAttentionTone"
                >{{ masterAttentionCount }} 需关注</span
              >
            </button>
          </div>
          <span class="node-section__hint">{{ activeKindHint }}</span>
        </header>
        <div v-if="activeVisibleNodes.length" class="node-list">
          <div
            v-for="node in activeVisibleNodes"
            :id="anchorId(node)"
            :key="node.key"
            class="node-item"
            :class="[
              'is-' + statusKeyOf(node),
              { 'is-expanded': expandedKey === node.key },
            ]"
          >
            <node-row
              :node="node"
              :expanded="expandedKey === node.key"
              @toggle="toggleNode"
            />
            <div v-if="expandedKey === node.key" class="node-detail">
              <node-card
                :node="node"
                @open-pools="openPools"
                @open-gc="openGc"
              />
            </div>
          </div>
        </div>
        <div v-else class="node-empty">
          <i
            :class="activeKind === 'client' ? 'el-icon-cpu' : 'el-icon-s-platform'"
          ></i>
          <p>{{ activeKind === 'client' ? clientEmptyText : masterEmptyText }}</p>
        </div>
      </section>

      <p class="mon-footnote">
        <i class="el-icon-info"></i>
        <span>
          口径说明：容量使用率 = max(线程利用率, 队列利用率)，线程利用率 = 活跃 ÷
          最大线程，队列利用率 = 排队 ÷ 队列容量；队列已满或线程顶满且仍有排队判定为
          饱和。最近 5 分钟窗口统计拒绝、慢任务、完成吞吐与排队等待峰值，出现拒绝即升级为“拒绝”
          等级。基础设施池与轮询池不计入业务使用率。趋势图为页面打开期间的本地采样，仅当前
          会话可见。CPU 取进程视角（附系统 CPU 与负载），堆内存附已用/上限，GC
          附每分钟增量。
        </span>
      </p>
    </template>

    <!-- 线程池明细 -->
    <el-dialog
      :visible.sync="poolDialog.visible"
      :title="poolDialogTitle"
      width="1140px"
      top="6vh"
      custom-class="monitor-detail-dialog"
      append-to-body
    >
      <pool-detail
        v-if="poolDialogNode"
        :collect="poolDialogNode.poolCollect"
        :pressure-pools="poolDialogPressures"
      />
    </el-dialog>

    <!-- 垃圾回收明细 -->
    <el-dialog
      :visible.sync="gcDialog.visible"
      :title="gcDialogTitle"
      width="620px"
      top="12vh"
      custom-class="monitor-gc-dialog"
      append-to-body
    >
      <gc-detail v-if="gcDialogNode" :histories="gcDialogNode.histories" />
    </el-dialog>
  </div>
</template>

<script>
import systemApi from '../../http/System'
import nodeCard from './comp/node-card.vue'
import nodeRow from './comp/node-row.vue'
import poolDetail from './comp/pool-detail.vue'
import gcDetail from './comp/gc-detail.vue'
import {
  LEVEL_ORDER,
  formatMillis,
  levelKey,
  levelLabel,
  parsePercent,
  pressureTone,
  pushTrend,
} from '../../lib/monitor'

export default {
  name: 'NodeMonitor',
  components: {
    nodeCard,
    nodeRow,
    poolDetail,
    gcDetail,
  },
  props: {
    // 独立全屏页模式：由 /monitor-screen 路由打开，不套侧边栏 / 顶栏
    standalone: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      clientData: [],
      masterData: [],
      isLoading: false,
      loaded: false,
      loadError: '',
      lastUpdated: null,
      trendMap: {},
      statusFilter: '',
      activeKind: 'client',
      expandedKey: '',
      autoExpanded: false,
      isFullscreen: false,
      autoRefresh: true,
      refreshInterval: 30,
      refreshTimer: null,
      poolDialog: {
        visible: false,
        node: null,
      },
      gcDialog: {
        visible: false,
        node: null,
      },
    }
  },
  computed: {
    isFirstLoading() {
      return this.isLoading && !this.loaded
    },
    lastUpdatedText() {
      if (!this.lastUpdated) {
        return ''
      }
      return this.formatClock(this.lastUpdated)
    },
    allNodes() {
      return [...this.clientData, ...this.masterData]
    },
    statusCounts() {
      const counts = {
        IDLE: 0,
        NORMAL: 0,
        BUSY: 0,
        SATURATED: 0,
        REJECTING: 0,
        UNKNOWN: 0,
      }
      this.allNodes.forEach((node) => {
        if (node.unavailable) {
          return
        }
        const level =
          node.usage && node.usage.level ? node.usage.level : 'UNKNOWN'
        if (counts[level] === undefined) {
          counts[level] = 0
        }
        counts[level] += 1
      })
      return counts
    },
    unavailableCount() {
      return this.allNodes.filter((node) => node.unavailable).length
    },
    levelChips() {
      return LEVEL_ORDER.filter(
        (level) => level !== 'UNKNOWN' || this.statusCounts.UNKNOWN > 0
      ).map((level) => ({
        level,
        key: levelKey(level),
        label: levelLabel(level),
        count: this.statusCounts[level] || 0,
      }))
    },
    statusFilterLabel() {
      if (!this.statusFilter) {
        return ''
      }
      return this.statusFilter === 'OFFLINE'
        ? '不可达'
        : levelLabel(this.statusFilter)
    },
    visibleClients() {
      return this.sortNodes(this.filterNodes(this.clientData))
    },
    visibleMasters() {
      return this.sortNodes(this.filterNodes(this.masterData))
    },
    activeVisibleNodes() {
      return this.activeKind === 'client'
        ? this.visibleClients
        : this.visibleMasters
    },
    activeKindHint() {
      if (this.statusFilter) {
        return `仅显示「${this.statusFilterLabel}」节点 · 点击节点展开详情`
      }
      const label = this.activeKind === 'client' ? 'Client' : 'Master'
      return `${label} 按异常程度置顶，点击节点展开详情`
    },
    clientAttentionCount() {
      return this.clientData.filter((node) => this.isAttentionNode(node)).length
    },
    clientAttentionTone() {
      return this.attentionToneOf(this.clientData)
    },
    masterAttentionCount() {
      return this.masterData.filter((node) => this.isAttentionNode(node)).length
    },
    masterAttentionTone() {
      return this.attentionToneOf(this.masterData)
    },
    clientCountText() {
      return this.statusFilter
        ? `${this.visibleClients.length} / ${this.clientData.length}`
        : String(this.clientData.length)
    },
    masterCountText() {
      return this.statusFilter
        ? `${this.visibleMasters.length} / ${this.masterData.length}`
        : String(this.masterData.length)
    },
    clientEmptyText() {
      if (this.statusFilter && this.clientData.length) {
        return `当前筛选条件下没有「${this.statusFilterLabel}」Client 节点`
      }
      return '暂无 Client 节点数据'
    },
    masterEmptyText() {
      if (this.statusFilter && this.masterData.length) {
        return `当前筛选条件下没有「${this.statusFilterLabel}」Master 节点`
      }
      return '暂无 Master 节点数据'
    },
    clientTotalInFlight() {
      return this.clientData.reduce(
        (sum, node) => sum + (node.inFlightTaskCount || 0),
        0
      )
    },
    clientWaitQueryTotal() {
      return this.clientData.reduce(
        (sum, node) => sum + (node.waitQuerySize || 0),
        0
      )
    },
    clientWaitNodeTotal() {
      return this.clientData.reduce(
        (sum, node) => sum + (node.waitNodeSize || 0),
        0
      )
    },
    clientMaxUsage() {
      let percent = null
      let node = null
      this.clientData.forEach((item) => {
        if (!item.usage || typeof item.usage.usagePercent !== 'number') {
          return
        }
        if (percent === null || item.usage.usagePercent > percent) {
          percent = item.usage.usagePercent
          node = item
        }
      })
      return { percent, node }
    },
    clientMaxPercentText() {
      const percent = this.clientMaxUsage.percent
      return percent === null ? '—' : `${percent}%`
    },
    clientMaxSub() {
      if (!this.clientData.length) {
        return '暂无 Client 节点'
      }
      const max = this.clientMaxUsage
      if (max.percent === null || !max.node) {
        return '节点未上报使用率'
      }
      const pool = max.node.usage && max.node.usage.bottleneckPool
      return `${max.node.ip}${pool ? ' · ' + pool : ''}`
    },
    clientMaxTone() {
      return pressureTone(this.clientMaxUsage.percent)
    },
    clientRecentRejected() {
      return this.clientData.reduce(
        (sum, node) =>
          sum +
          (node.usage && typeof node.usage.recentRejectedCount === 'number'
            ? node.usage.recentRejectedCount
            : 0),
        0
      )
    },
    clientStatSub() {
      if (!this.clientData.length) {
        return '暂无 Client 节点'
      }
      const parts = [
        `在途 ${this.clientTotalInFlight}`,
        `等回执 ${this.clientWaitQueryTotal}（含计时 ${this.clientWaitNodeTotal}）`,
      ]
      if (this.clientRecentRejected > 0) {
        parts.push(`近5分钟拒绝 ${this.clientRecentRejected}`)
      }
      return parts.join(' · ')
    },
    masterTaskTotal() {
      return this.masterData.reduce(
        (sum, node) => sum + (node.taskCount || 0),
        0
      )
    },
    masterHasRunningStats() {
      return this.masterData.some(
        (node) => typeof node.runningTaskCount === 'number'
      )
    },
    masterRunningTotal() {
      return this.masterData.reduce(
        (sum, node) =>
          sum +
          (typeof node.runningTaskCount === 'number'
            ? node.runningTaskCount
            : 0),
        0
      )
    },
    masterPendingTotal() {
      return this.masterData.reduce(
        (sum, node) =>
          sum +
          (typeof node.pendingTaskCount === 'number'
            ? node.pendingTaskCount
            : 0),
        0
      )
    },
    masterDispatchFailures() {
      return this.masterData.reduce(
        (sum, node) =>
          sum +
          (typeof node.dispatchFailures === 'number'
            ? node.dispatchFailures
            : 0),
        0
      )
    },
    masterMaxPressure() {
      let max = null
      this.masterData.forEach((node) => {
        if (!node.usage) {
          return
        }
        let value = null
        if (typeof node.usage.usagePercent === 'number') {
          value = node.usage.usagePercent
        }
        if (value === null) {
          return
        }
        if (max === null || value > max) {
          max = value
        }
      })
      return max
    },
    masterStatSub() {
      if (!this.masterData.length) {
        return '暂无 Master 节点'
      }
      const pressureText =
        this.masterMaxPressure === null ? '—' : `${this.masterMaxPressure}%`
      const parts = []
      if (this.masterHasRunningStats) {
        parts.push(`运行 ${this.masterRunningTotal}`)
        parts.push(`待执行 ${this.masterPendingTotal}`)
      } else {
        parts.push(`处理中任务 ${this.masterTaskTotal}`)
      }
      parts.push(`最高压力 ${pressureText}`)
      if (this.masterDispatchFailures > 0) {
        parts.push(`近5分钟分发失败 ${this.masterDispatchFailures}`)
      }
      return parts.join(' · ')
    },
    highestUsageNode() {
      let highest = null
      this.allNodes.forEach((node) => {
        if (!node.usage || typeof node.usage.usagePercent !== 'number') {
          return
        }
        if (
          !highest ||
          node.usage.usagePercent > highest.usage.usagePercent
        ) {
          highest = node
        }
      })
      return highest
    },
    attentionNodes() {
      const list = this.allNodes.filter((node) => this.isAttentionNode(node))
      return this.sortNodes(list)
    },
    attentionCount() {
      return this.attentionNodes.length
    },
    attentionTone() {
      const counts = this.statusCounts
      if (counts.REJECTING > 0 || counts.SATURATED > 0) {
        return 'is-danger'
      }
      if (this.attentionCount > 0) {
        return 'is-warning'
      }
      return 'is-success'
    },
    attentionSub() {
      const counts = this.statusCounts
      const parts = [
        `繁忙 ${counts.BUSY}`,
        `饱和 ${counts.SATURATED}`,
        `拒绝 ${counts.REJECTING}`,
      ]
      const deadlocks = this.allNodes.filter(
        (node) => node.poolCollect && node.poolCollect.deadlockedThreadCount > 0
      ).length
      if (deadlocks > 0) {
        parts.push(`死锁 ${deadlocks}`)
      }
      if (counts.UNKNOWN > 0) {
        parts.push(`未上报 ${counts.UNKNOWN}`)
      }
      if (this.unavailableCount > 0) {
        parts.push(`不可达 ${this.unavailableCount}`)
      }
      return parts.join(' · ')
    },
    verdict() {
      return this.buildVerdict()
    },
    poolDialogNode() {
      return this.resolveNode(this.poolDialog.node)
    },
    poolDialogTitle() {
      const node = this.poolDialogNode
      if (!node) {
        return '线程池明细'
      }
      return `线程池明细 · ${this.kindLabel(node.kind)} ${node.ip}`
    },
    poolDialogPressures() {
      const node = this.poolDialogNode
      if (!node || !node.usage) {
        return []
      }
      return node.usage.pools || []
    },
    gcDialogNode() {
      return this.resolveNode(this.gcDialog.node)
    },
    gcDialogTitle() {
      const node = this.gcDialogNode
      if (!node) {
        return '垃圾回收'
      }
      return `垃圾回收 · ${this.kindLabel(node.kind)} ${node.ip}`
    },
  },
  watch: {
    autoRefresh(val) {
      if (val) {
        this.scheduleAutoRefresh()
      } else {
        this.stopAutoRefresh()
      }
    },
    refreshInterval() {
      if (this.autoRefresh) {
        this.scheduleAutoRefresh()
      }
    },
  },
  created() {
    this.getMonitor()
    this.scheduleAutoRefresh()
  },
  mounted() {
    document.addEventListener('fullscreenchange', this.handleFullscreenChange)
    document.addEventListener(
      'webkitfullscreenchange',
      this.handleFullscreenChange
    )
  },
  beforeDestroy() {
    this.stopAutoRefresh()
    document.removeEventListener('fullscreenchange', this.handleFullscreenChange)
    document.removeEventListener(
      'webkitfullscreenchange',
      this.handleFullscreenChange
    )
    const doc = document
    const fsElement = doc.fullscreenElement || doc.webkitFullscreenElement
    if (fsElement && fsElement === this.$refs.monitorRoot) {
      if (doc.exitFullscreen) {
        doc.exitFullscreen()
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen()
      }
    }
  },
  methods: {
    // 需关注判定：不可达、繁忙及以上、未上报，或存在死锁线程
    isAttentionNode(node) {
      if (node.unavailable) {
        return true
      }
      const level = this.nodeLevel(node)
      if (
        level === 'BUSY' ||
        level === 'SATURATED' ||
        level === 'REJECTING' ||
        level === 'UNKNOWN'
      ) {
        return true
      }
      return !!(
        node.poolCollect && node.poolCollect.deadlockedThreadCount > 0
      )
    },
    attentionToneOf(nodes) {
      let danger = false
      let warning = false
      nodes.forEach((node) => {
        if (!this.isAttentionNode(node)) {
          return
        }
        const level = this.nodeLevel(node)
        if (level === 'REJECTING' || level === 'SATURATED') {
          danger = true
        } else {
          warning = true
        }
      })
      if (danger) {
        return 'is-danger'
      }
      return warning ? 'is-warning' : 'is-success'
    },
    // 状态分级优先级：拒绝 > 饱和 > 繁忙 > 不可达 > 未上报 > 正常 > 空闲
    nodeLevel(node) {
      if (node.unavailable) {
        return 'OFFLINE'
      }
      return node.usage && node.usage.level ? node.usage.level : 'UNKNOWN'
    },
    sortNodes(nodes) {
      const rank = {
        REJECTING: 0,
        SATURATED: 1,
        BUSY: 2,
        OFFLINE: 3,
        UNKNOWN: 4,
        NORMAL: 5,
        IDLE: 6,
      }
      return nodes
        .map((node, index) => ({ node, index }))
        .sort((a, b) => {
          const ra = rank[this.nodeLevel(a.node)]
          const rb = rank[this.nodeLevel(b.node)]
          const pa = typeof ra === 'number' ? ra : 4
          const pb = typeof rb === 'number' ? rb : 4
          if (pa !== pb) {
            return pa - pb
          }
          return a.index - b.index
        })
        .map((item) => item.node)
    },
    filterNodes(nodes) {
      if (!this.statusFilter) {
        return nodes
      }
      return nodes.filter((node) => this.nodeLevel(node) === this.statusFilter)
    },
    toggleStatusFilter(level) {
      this.statusFilter = this.statusFilter === level ? '' : level
    },
    clearStatusFilter() {
      this.statusFilter = ''
    },
    statusKeyOf(node) {
      const level = this.nodeLevel(node)
      return level === 'OFFLINE' ? 'offline' : levelKey(level)
    },
    // 需关注节点芯片：正常/空闲但因线程死锁上榜的单独标记
    attentionKey(node) {
      const level = this.nodeLevel(node)
      if (level === 'OFFLINE') {
        return 'offline'
      }
      if (level === 'NORMAL' || level === 'IDLE') {
        return 'rejecting'
      }
      return levelKey(level)
    },
    attentionLabel(node) {
      const level = this.nodeLevel(node)
      if (level === 'OFFLINE') {
        return '不可达'
      }
      if (level === 'NORMAL' || level === 'IDLE') {
        return '死锁'
      }
      return levelLabel(level)
    },
    anchorId(node) {
      return 'node-anchor-' + node.key
    },
    toggleNode(node) {
      this.expandedKey = this.expandedKey === node.key ? '' : node.key
    },
    focusNode(node) {
      if (this.statusFilter && this.nodeLevel(node) !== this.statusFilter) {
        this.statusFilter = ''
      }
      this.activeKind = node.kind === 'master' ? 'master' : 'client'
      this.expandedKey = node.key
      this.$nextTick(() => {
        const el = document.getElementById(this.anchorId(node))
        if (el && el.scrollIntoView) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      })
    },
    openStandalone() {
      const target = this.$router.resolve({ name: 'MonitorScreen' })
      window.open(target.href, '_blank')
    },
    toggleFullscreen() {
      const doc = document
      const fsElement = doc.fullscreenElement || doc.webkitFullscreenElement
      if (fsElement) {
        if (doc.exitFullscreen) {
          doc.exitFullscreen()
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen()
        }
        return
      }
      const el = this.$refs.monitorRoot
      const request = el.requestFullscreen || el.webkitRequestFullscreen
      if (!request) {
        this.$message.warning('当前浏览器不支持全屏，请使用「新标签页」打开')
        return
      }
      const result = request.call(el)
      if (result && typeof result.catch === 'function') {
        result.catch(() => {
          this.$message.warning('进入全屏失败，请检查浏览器权限')
        })
      }
    },
    handleFullscreenChange() {
      const doc = document
      this.isFullscreen = !!(doc.fullscreenElement || doc.webkitFullscreenElement)
    },
    goBack() {
      if (window.opener) {
        window.close()
        return
      }
      this.$router.push('/monitor')
    },
    refresh() {
      this.getMonitor()
    },
    getMonitor() {
      if (this.isLoading) {
        return
      }
      this.isLoading = true
      this.loadError = ''
      systemApi
        .getMonitor()
        .then((res) => {
          const data = res && res.data ? res.data : {}
          const clients = this.mapNodes(data.clients, 'client')
          const masters = this.mapNodes(data.masters, 'master')
          this.pruneTrends([...clients, ...masters])
          this.clientData = clients
          this.masterData = masters
          // 默认先看 Client；Client 为空时自动切到 Master
          if (!this.autoExpanded) {
            this.activeKind =
              clients.length || !masters.length ? 'client' : 'master'
          }
          // 首次加载自动展开最需要关注的节点，单节点时等价于直接看详情
          if (!this.autoExpanded && (clients.length || masters.length)) {
            this.autoExpanded = true
            const first =
              this.sortNodes(clients)[0] || this.sortNodes(masters)[0]
            this.expandedKey = first ? first.key : ''
          }
          this.lastUpdated =
            typeof data.collectedEpochMs === 'number' &&
            data.collectedEpochMs > 0
              ? new Date(data.collectedEpochMs)
              : new Date()
        })
        .catch(() => {
          this.loadError = '监控数据加载失败'
        })
        .finally(() => {
          this.isLoading = false
          this.loaded = true
        })
    },
    scheduleAutoRefresh() {
      this.stopAutoRefresh()
      if (!this.autoRefresh) {
        return
      }
      this.refreshTimer = setInterval(() => {
        this.getMonitor()
      }, this.refreshInterval * 1000)
    },
    stopAutoRefresh() {
      if (this.refreshTimer) {
        clearInterval(this.refreshTimer)
        this.refreshTimer = null
      }
    },
    pruneTrends(nodes) {
      const alive = {}
      nodes.forEach((node) => {
        alive[node.key] = true
      })
      Object.keys(this.trendMap).forEach((key) => {
        if (!alive[key]) {
          delete this.trendMap[key]
        }
      })
    },
    mapNodes(list, kind) {
      const nodes = []
      const source = Array.isArray(list) ? list : []
      const seen = {}
      const now = Date.now()
      source.forEach((raw) => {
        if (!raw) {
          return
        }
        const physics = raw.physics || {}
        const poolCollect = raw.poolCollect || null
        const reachable = raw.reachable !== false && !!raw.physics
        const ip = raw.ip || physics.ip || '未知 IP'
        let key = `${kind}-${ip}`
        const duplicate = seen[key] || 0
        seen[key] = duplicate + 1
        if (duplicate > 0) {
          key = `${key}-${duplicate}`
        }
        const usage = raw.usage || null
        let trend = Array.isArray(this.trendMap[key]) ? this.trendMap[key] : []
        if (usage && typeof usage.usagePercent === 'number') {
          trend = pushTrend(trend, { t: now, usage: usage.usagePercent })
          this.trendMap[key] = trend
        }
        const base = {
          key,
          kind,
          ip,
          version: raw.version || '',
          unavailable: !reachable,
          error: raw.error || '',
          elapsedMs: typeof raw.elapsedMs === 'number' ? raw.elapsedMs : null,
          physics,
          cpu: physics.cpu || null,
          cpuValue: parsePercent(physics.cpu),
          heap: physics.heap || null,
          heapValue: parsePercent(physics.heap),
          threads:
            typeof physics.threads === 'number' ? physics.threads : null,
          histories: Array.isArray(physics.histories)
            ? physics.histories
            : [],
          poolCollect,
          trend,
        }
        if (kind === 'client') {
          const waitQuerySize = raw.waitQuerySize || 0
          const waitNodeSize = raw.waitNodeSize || 0
          const inFlight =
            usage && typeof usage.inFlightTaskCount === 'number'
              ? usage.inFlightTaskCount
              : Math.max(waitQuerySize, waitNodeSize)
          nodes.push(
            Object.assign({}, base, {
              usage,
              waitQuerySize,
              waitNodeSize,
              inFlightTaskCount: inFlight,
              taskCount: null,
              runningTaskCount: null,
              pendingTaskCount: null,
              dispatchAttempts: null,
              dispatchFailures: null,
              dispatchAvgMs: null,
            })
          )
          return
        }
        nodes.push(
          Object.assign({}, base, {
            usage,
            waitQuerySize: 0,
            waitNodeSize: 0,
            inFlightTaskCount: null,
            taskCount: typeof raw.taskCount === 'number' ? raw.taskCount : 0,
            runningTaskCount:
              typeof raw.runningTaskCount === 'number'
                ? raw.runningTaskCount
                : null,
            pendingTaskCount:
              typeof raw.pendingTaskCount === 'number'
                ? raw.pendingTaskCount
                : null,
            dispatchAttempts:
              typeof raw.recentDispatchAttempts === 'number'
                ? raw.recentDispatchAttempts
                : null,
            dispatchFailures:
              typeof raw.recentDispatchFailures === 'number'
                ? raw.recentDispatchFailures
                : null,
            dispatchAvgMs:
              typeof raw.recentDispatchAvgMs === 'number'
                ? raw.recentDispatchAvgMs
                : null,
          })
        )
      })
      return nodes
    },
    resolveNode(snapshot) {
      if (!snapshot) {
        return null
      }
      const list =
        snapshot.kind === 'master' ? this.masterData : this.clientData
      for (let i = 0; i < list.length; i += 1) {
        if (list[i].kind === snapshot.kind && list[i].ip === snapshot.ip) {
          return list[i]
        }
      }
      return snapshot
    },
    openPools(node) {
      this.poolDialog.node = node
      this.poolDialog.visible = true
    },
    openGc(node) {
      this.gcDialog.node = node
      this.gcDialog.visible = true
    },
    kindLabel(kind) {
      return kind === 'master' ? 'Master' : 'Client'
    },
    formatClock(date) {
      const pad = (value) => (value < 10 ? `0${value}` : `${value}`)
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
        date.getSeconds()
      )}`
    },
    buildVerdict() {
      const all = this.allNodes
      if (!all.length) {
        return {
          level: 'info',
          icon: 'el-icon-info',
          title: '暂无节点监控数据',
          desc: '当前没有可用的 Master 或 Client 节点，请确认节点已注册并正常运行',
        }
      }
      const monitored = all.filter((node) => !node.unavailable && node.usage)
      const unavailable = all.filter((node) => node.unavailable)
      const unknownCount = all.filter(
        (node) => !node.unavailable && !node.usage
      ).length
      const noteParts = []
      if (unknownCount > 0) {
        noteParts.push(`${unknownCount} 个节点未上报监控数据`)
      }
      if (unavailable.length > 0) {
        noteParts.push(`${unavailable.length} 个节点不可达`)
      }
      const suffix = noteParts.length ? `；另有 ${noteParts.join('、')}` : ''
      const describe = (node) => {
        const name = `${this.kindLabel(node.kind)} ${node.ip}`
        const metricName = node.kind === 'client' ? '使用率' : '池压力'
        const parts = [
          `${metricName} ${node.usage.usagePercent}%（${levelLabel(
            node.usage.level
          )}）`,
        ]
        if (node.usage.bottleneckPool) {
          parts.push(`瓶颈池 ${node.usage.bottleneckPool}`)
        }
        if (
          typeof node.usage.recentRejectedCount === 'number' &&
          node.usage.recentRejectedCount > 0
        ) {
          parts.push(`近5分钟拒绝 ${node.usage.recentRejectedCount}`)
        }
        if (
          typeof node.usage.recentWaitMaxMs === 'number' &&
          node.usage.recentWaitMaxMs > 0
        ) {
          parts.push(`最长等待 ${formatMillis(node.usage.recentWaitMaxMs)}`)
        }
        return `${name} ${parts.join(' · ')}`
      }
      const byLevel = (level) =>
        monitored.filter((node) => node.usage.level === level)

      const rejecting = byLevel('REJECTING')
      if (rejecting.length) {
        return {
          level: 'danger',
          icon: 'el-icon-circle-close',
          title: '已有节点拒绝任务，存在阻塞风险，建议立即扩容',
          desc: rejecting.map(describe).join('；') + suffix,
        }
      }
      const saturated = byLevel('SATURATED')
      if (saturated.length) {
        return {
          level: 'danger',
          icon: 'el-icon-warning',
          title: '节点容量已饱和，建议尽快扩容',
          desc: saturated.map(describe).join('；') + suffix,
        }
      }
      const deadlocked = all.filter(
        (node) => node.poolCollect && node.poolCollect.deadlockedThreadCount > 0
      )
      if (deadlocked.length) {
        return {
          level: 'danger',
          icon: 'el-icon-warning',
          title: '检测到死锁线程，可能造成任务阻塞',
          desc:
            deadlocked
              .map(
                (node) =>
                  `${this.kindLabel(node.kind)} ${node.ip} 有 ${
                    node.poolCollect.deadlockedThreadCount
                  } 个死锁线程`
              )
              .join('；') + suffix,
        }
      }
      const busy = byLevel('BUSY')
      if (busy.length) {
        return {
          level: 'warning',
          icon: 'el-icon-warning-outline',
          title: '节点负载偏高、存在排队积压风险，建议提前准备扩容',
          desc: busy.map(describe).join('；') + suffix,
        }
      }
      if (unavailable.length) {
        return {
          level: 'warning',
          icon: 'el-icon-warning-outline',
          title: `有 ${unavailable.length} 个节点无法采集监控，容量评估不完整`,
          desc:
            unavailable
              .map(
                (node) =>
                  `${this.kindLabel(node.kind)} ${node.ip}：${
                    node.error || '采集失败'
                  }`
              )
              .join('；') +
            (unknownCount > 0
              ? `；另有 ${unknownCount} 个节点未上报监控数据`
              : ''),
        }
      }
      if (!monitored.length) {
        return {
          level: 'info',
          icon: 'el-icon-warning-outline',
          title: '监控数据不可用，暂无法评估容量',
          desc: '所有节点均未上报线程池使用率，请检查节点版本或监控采集是否正常',
        }
      }
      const highest = this.highestUsageNode
      let desc = '所有节点均处于空闲或正常水平，暂无扩容需要'
      if (highest) {
        const metricName = highest.kind === 'client' ? '使用率' : '池压力'
        const poolText = highest.usage.bottleneckPool
          ? ` · 瓶颈池 ${highest.usage.bottleneckPool}`
          : ''
        desc = `最高负载：${this.kindLabel(highest.kind)} ${
          highest.ip
        } ${metricName} ${highest.usage.usagePercent}%${poolText}`
      }
      return {
        level: 'success',
        icon: 'el-icon-circle-check',
        title: '节点运行正常，暂无扩容需要',
        desc: desc + suffix,
      }
    },
  },
}
</script>

<style lang="less" scoped>
.monitor {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 100%;
  padding: 16px 22px 24px;
  color: var(--wd-text-1);

  /* 浏览器全屏态与独立全屏页：根容器自己成为滚动容器 */
  &.is-fullscreen,
  &.is-standalone {
    height: 100vh;
    overflow-y: auto;
    padding: 16px 24px 24px;
    background-color: var(--wd-bg);
  }
}

/* ------------------------------------------------------------- 工具条 */
.mon-toolbar {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 9px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.mon-toolbar__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

.mon-standalone-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-right: 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);

  i {
    font-size: 15px;
    color: var(--wd-brand);
  }
}

.live-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--wd-text-3);

  &.is-running {
    background: var(--wd-success);
    animation: mon-pulse 2s ease-out infinite;
  }
}

.refresh-time {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.load-error {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--wd-danger);

  i {
    font-size: 13px;
  }
}

.mon-toolbar__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
}

.auto-refresh {
  display: flex;
  align-items: center;
  gap: 6px;
}

.auto-refresh__label {
  font-size: 12px;
  color: var(--wd-text-2);
  white-space: nowrap;
}

.interval-select {
  width: 88px;
}

/* ------------------------------------------------------------- 首次加载骨架 */
.skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.skeleton__banner,
.skeleton__card,
.skeleton__node {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: linear-gradient(
    90deg,
    var(--wd-surface-2) 25%,
    var(--wd-surface-3) 37%,
    var(--wd-surface-2) 63%
  );
  background-size: 400% 100%;
  animation: mon-shimmer 1.4s ease infinite;
}

.skeleton__banner {
  height: 64px;
}

.skeleton__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.skeleton__card {
  height: 96px;
}

.skeleton__nodes {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.skeleton__node {
  height: 64px;
  border-radius: var(--wd-radius-sm);
}

/* ------------------------------------------------------------- 容量评估结论 */
.verdict {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 12px 16px;
  border: 1px solid var(--wd-border);
  border-left-width: 3px;
  border-radius: var(--wd-radius-sm);
  background-color: var(--wd-surface);

  .verdict__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: var(--wd-info-soft);
    color: var(--wd-info);
    font-size: 18px;
  }

  &.is-success {
    border-left-color: var(--wd-success);
    background-image: linear-gradient(
      90deg,
      var(--wd-success-soft),
      transparent 45%
    );

    .verdict__icon {
      background: var(--wd-success-soft);
      color: var(--wd-success);
    }
  }

  &.is-warning {
    border-left-color: var(--wd-warning);
    background-image: linear-gradient(
      90deg,
      var(--wd-warning-soft),
      transparent 45%
    );

    .verdict__icon {
      background: var(--wd-warning-soft);
      color: var(--wd-warning);
    }
  }

  &.is-danger {
    border-left-color: var(--wd-danger);
    background-image: linear-gradient(
      90deg,
      var(--wd-danger-soft),
      transparent 45%
    );

    .verdict__icon {
      background: var(--wd-danger-soft);
      color: var(--wd-danger);
    }
  }

  &.is-info {
    border-left-color: var(--wd-info);
    background-image: linear-gradient(
      90deg,
      var(--wd-info-soft),
      transparent 45%
    );
  }
}

.verdict__main {
  flex: 1 1 260px;
  min-width: 0;
}

.verdict__title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.verdict__desc {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-2);
  word-break: break-word;
}

.verdict__issues {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.issue-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border: 1px solid var(--wd-border);
  border-radius: 999px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 11.5px;
  line-height: 1.5;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    border-color: currentColor;
  }

  &__dot {
    flex-shrink: 0;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
  }

  &__status {
    font-weight: 600;
  }

  &__ip {
    font-family: var(--wd-font-mono);
    color: var(--wd-text-1);
  }

  &.is-busy {
    border-color: var(--wd-warning-border);
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-saturated,
  &.is-rejecting,
  &.is-offline {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }

  &.is-unknown {
    border-color: var(--wd-border-strong);
    color: var(--wd-text-3);
  }

  &.is-normal {
    border-color: var(--wd-success-border);
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }

  &.is-idle {
    border-color: var(--wd-info-border);
    background: var(--wd-info-soft);
    color: var(--wd-info);
  }
}

.verdict__legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  flex-shrink: 0;
}

.legend-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border: 1px solid var(--wd-border);
  border-radius: 999px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 11.5px;
  line-height: 1.45;
  white-space: nowrap;
  cursor: pointer;
  transition: box-shadow 0.16s ease, border-color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }

  &.is-active {
    box-shadow: 0 0 0 2px currentColor;
  }

  b {
    font-weight: 600;
    color: var(--wd-text-1);
    font-variant-numeric: tabular-nums;
  }

  &__dot {
    flex-shrink: 0;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
  }

  &.is-idle {
    border-color: var(--wd-info-border);
    background: var(--wd-info-soft);
    color: var(--wd-info);

    b {
      color: inherit;
    }
  }

  &.is-normal {
    border-color: var(--wd-success-border);
    background: var(--wd-success-soft);
    color: var(--wd-success);

    b {
      color: inherit;
    }
  }

  &.is-busy {
    border-color: var(--wd-warning-border);
    background: var(--wd-warning-soft);
    color: var(--wd-warning);

    b {
      color: inherit;
    }
  }

  &.is-saturated,
  &.is-rejecting {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);

    b {
      color: inherit;
    }
  }

  &.is-unknown {
    color: var(--wd-text-3);

    b {
      color: var(--wd-text-2);
    }
  }

  &.is-offline {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);

    b {
      color: inherit;
    }
  }
}

/* ------------------------------------------------------------- 状态筛选提示 */
.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-brand-soft);
  font-size: 12px;
  color: var(--wd-text-2);

  i {
    color: var(--wd-brand);
  }

  &__clear {
    margin-left: auto;
    padding: 2px 8px;
    border: 1px solid var(--wd-border-strong);
    border-radius: 4px;
    background: var(--wd-surface);
    color: var(--wd-text-1);
    font-family: inherit;
    font-size: 11.5px;
    cursor: pointer;

    &:hover {
      border-color: var(--wd-brand);
      color: var(--wd-brand);
    }
  }
}

/* ------------------------------------------------------------- 总览指标 */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.stat-card {
  min-width: 0;
  padding: 13px 15px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  transition: border-color 0.18s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }
}

.stat-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.stat-card__label {
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stat-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 13px;

  &.is-brand {
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-cyan {
    background: var(--wd-brand-cyan-soft);
    color: var(--wd-brand-cyan);
  }

  &.is-warning {
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-danger {
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }

  &.is-success {
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }
}

.stat-card__value {
  margin-top: 7px;
  font-size: 25px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.3px;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-danger {
    color: var(--wd-danger);
  }

  &.is-success {
    color: var(--wd-success);
  }
}

.stat-card__sub {
  margin-top: 5px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
  overflow-wrap: break-word;
}

/* ------------------------------------------------------------- 节点分区 */
.node-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.node-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.node-tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.node-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border: 1px solid transparent;
  border-radius: calc(var(--wd-radius-sm) - 2px);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.5;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease,
    border-color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    background: var(--wd-overlay-hover);
    color: var(--wd-text-1);
  }

  &.is-active {
    border-color: var(--wd-border);
    background: var(--wd-surface);
    color: var(--wd-text-1);
    box-shadow: var(--wd-shadow);
  }

  &__mark {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 2px;

    &.is-client {
      background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
    }

    &.is-master {
      background: linear-gradient(135deg, var(--wd-purple), var(--wd-brand));
    }
  }

  &__title {
    font-weight: 600;
  }

  &__count {
    padding: 0 6px;
    border-radius: 999px;
    background: var(--wd-overlay);
    color: var(--wd-text-2);
    font-size: 11px;
    line-height: 17px;
    font-variant-numeric: tabular-nums;
  }

  &__alert {
    padding: 0 6px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    line-height: 17px;
    white-space: nowrap;

    &.is-danger {
      color: var(--wd-danger);
      background: var(--wd-danger-soft);
    }

    &.is-warning {
      color: var(--wd-warning);
      background: var(--wd-warning-soft);
    }
  }
}

.node-section__hint {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

.node-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.node-item {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 3px;
    background: transparent;
    pointer-events: none;
  }

  &.is-busy::before {
    background: var(--wd-warning);
  }

  &.is-saturated::before,
  &.is-rejecting::before,
  &.is-offline::before {
    background: var(--wd-danger);
  }

  &.is-unknown::before {
    background: var(--wd-text-3);
  }

  &.is-expanded {
    border-color: var(--wd-border-strong);
    box-shadow: var(--wd-shadow-pop, var(--wd-shadow));
  }
}

.node-detail {
  border-top: 1px dashed var(--wd-border);
  background: var(--wd-surface-2);
}

.node-empty {
  padding: 32px 16px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  text-align: center;
  color: var(--wd-text-3);

  i {
    display: block;
    margin-bottom: 6px;
    font-size: 24px;
    opacity: 0.65;
  }

  p {
    margin: 0;
    font-size: 12.5px;
  }
}

/* ------------------------------------------------------------- 口径说明 */
.mon-footnote {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 10px 12px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-overlay);
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--wd-text-3);

  i {
    flex-shrink: 0;
    margin-top: 3px;
    font-size: 12px;
  }
}

@keyframes mon-pulse {
  0% {
    box-shadow: 0 0 0 0 var(--wd-success-border);
  }
  70% {
    box-shadow: 0 0 0 4px transparent;
  }
  100% {
    box-shadow: 0 0 0 0 transparent;
  }
}

@keyframes mon-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}

@media (max-width: 1180px) {
  .stat-grid,
  .skeleton__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .stat-grid,
  .skeleton__stats {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .live-dot.is-running,
  .skeleton__banner,
  .skeleton__card,
  .skeleton__node {
    animation: none;
  }
}
</style>

<style lang="less">
/* 节点监控的明细弹窗：内容较宽，限制不超出视口，并统一标题与内边距 */
.monitor-detail-dialog,
.monitor-gc-dialog {
  max-width: calc(100vw - 32px);

  .el-dialog__header {
    padding: 16px 20px 12px;
    border-bottom: 1px solid var(--wd-border);
  }

  .el-dialog__title {
    font-size: 14px;
    font-weight: 600;
    color: var(--wd-text-1);
  }

  .el-dialog__headerbtn {
    top: 17px;
    right: 18px;
  }

  .el-dialog__body {
    padding: 16px 20px 18px;
  }
}
</style>
