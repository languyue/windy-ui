<template>
  <article class="node-card" :class="'is-' + statusKey">
    <div class="node-card__body">
      <div class="gauge-wrap">
        <div class="gauge" :class="'is-' + statusKey">
          <svg class="gauge__svg" viewBox="0 0 100 100" aria-hidden="true">
            <circle class="gauge__track" cx="50" cy="50" r="42" />
            <circle
              v-if="gaugePercent > 0"
              class="gauge__value"
              cx="50"
              cy="50"
              r="42"
              :stroke-dasharray="gaugeDash"
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div class="gauge__center">
            <span class="gauge__number"
              >{{ gaugeNumber }}<small v-if="hasUsage">%</small></span
            >
          </div>
        </div>
        <el-tooltip :content="gaugeTip" placement="top" :open-delay="200">
          <span class="gauge__caption">
            {{ gaugeCaption }}
            <i class="el-icon-info"></i>
          </span>
        </el-tooltip>
      </div>

      <div class="node-facts">
        <div v-if="node.unavailable" class="fact-offline">
          <i class="el-icon-warning-outline"></i>
          <div class="fact-offline__text">
            <div class="fact-offline__title">{{ offlineReason }}</div>
            <div class="fact-offline__sub">{{ offlineSub }}</div>
          </div>
        </div>
        <template v-else-if="hasUsage">
          <div class="fact-row">
            <span class="fact-label">瓶颈池</span>
            <span
              v-if="bottleneckPool"
              class="pool-chip text-mono"
              :title="bottleneckPool"
              >{{ bottleneckPool }}</span
            >
            <span v-else class="fact-muted">无</span>
            <span
              v-if="bottleneckPressure !== null"
              class="pressure-tag"
              :class="bottleneckTone"
            >
              {{ bottleneckPressure }}%
            </span>
          </div>
          <div class="fact-row">
            <span
              class="fact-label"
              title="业务池活跃线程 ÷ 最大线程，不含排队"
              >线程占用</span
            >
            <span class="fact-value">{{ resourcePercentText }}</span>
            <span class="fact-sep"></span>
            <template v-if="isClient">
              <span class="fact-label">在途任务</span>
              <span class="fact-value fact-value--lead">{{
                node.inFlightTaskCount
              }}</span>
            </template>
            <template v-else>
              <span class="fact-label">运行/待执行</span>
              <span class="fact-value fact-value--lead">{{ masterTaskText }}</span>
            </template>
          </div>
          <div class="fact-row fact-row--sub">
            <span>core 占用 {{ coreUsageText }}</span>
            <template v-if="isClient">
              <span class="fact-sep"></span>
              <span
                >等回执 {{ node.waitQuerySize }}（其中等计时
                {{ node.waitNodeSize }}）</span
              >
            </template>
            <template v-else-if="dispatchWindowText">
              <span class="fact-sep"></span>
              <span>{{ dispatchWindowText }}</span>
            </template>
          </div>
          <div v-if="hasWindowMetrics" class="kpi-strip">
            <div class="kpi" :class="{ 'is-danger': windowRejected > 0 }">
              <span class="kpi__label">近5分钟拒绝</span>
              <b class="kpi__value">{{ windowRejected }}</b>
            </div>
            <div class="kpi" :class="{ 'is-warning': windowSlow > 0 }">
              <span class="kpi__label">慢任务</span>
              <b class="kpi__value">{{ windowSlow }}</b>
            </div>
            <div class="kpi" :class="{ 'is-warning': windowWaitHigh }">
              <span class="kpi__label">等待峰值</span>
              <b class="kpi__value">{{ windowWaitMaxText }}</b>
            </div>
            <div class="kpi">
              <span class="kpi__label">完成/分</span>
              <b class="kpi__value">{{ windowCompletedPerMin }}</b>
            </div>
          </div>
          <div v-if="hostInfoText" class="fact-row fact-row--sub">
            {{ hostInfoText }}
          </div>
        </template>
        <div v-else class="fact-empty">
          <i class="el-icon-warning-outline"></i>
          <span>{{ emptyUsageText }}</span>
        </div>
      </div>
    </div>

    <div v-if="hasTrend" class="trend-row" :title="trendTip">
      <span class="trend-row__label">{{ gaugeCaption }}趋势</span>
      <sparkline
        class="trend-row__chart"
        :points="trendUsagePoints"
        :tone="trendTone"
      />
      <span class="trend-row__meta">{{ trendMeta }}</span>
    </div>

    <div class="metric-grid">
      <div class="metric" :title="cpuTip">
        <div class="metric__head">
          <span class="metric__label">CPU（进程）</span>
          <b class="metric__value">{{ cpuText }}</b>
        </div>
        <div class="mini-bar">
          <span :class="cpuTone" :style="{ width: barWidth(node.cpuValue) }"></span>
        </div>
        <div v-if="cpuSubText" class="metric__sub">{{ cpuSubText }}</div>
      </div>
      <div class="metric" :title="heapTip">
        <div class="metric__head">
          <span class="metric__label">堆内存</span>
          <b class="metric__value">{{ heapText }}</b>
        </div>
        <div class="mini-bar">
          <span
            :class="heapTone"
            :style="{ width: barWidth(node.heapValue) }"
          ></span>
        </div>
        <div v-if="heapSubText" class="metric__sub">{{ heapSubText }}</div>
      </div>
      <div class="metric">
        <div class="metric__head">
          <span class="metric__label">线程</span>
          <b class="metric__value">{{ threadsText }}</b>
        </div>
        <div class="metric__sub" :title="threadsSub">{{ threadsSub }}</div>
      </div>
      <div class="metric">
        <div class="metric__head">
          <span class="metric__label">线程池</span>
          <b class="metric__value">{{ poolCount }}</b>
        </div>
        <div
          class="metric__sub"
          :class="{ 'is-danger-text': poolSubDanger }"
          :title="poolSubTip"
        >
          {{ poolSub }}
        </div>
      </div>
    </div>

    <footer class="node-card__foot">
      <span class="foot-info" :class="{ 'is-danger': deadlocked > 0 }">
        <template v-if="deadlocked > 0">
          <i class="el-icon-warning"></i> 检测到 {{ deadlocked }} 个死锁线程
        </template>
        <template v-else-if="hasGc">
          GC 累计 {{ gcSummary.count }} 次 · {{ gcSummary.totalText }}
          <span v-if="gcSummary.recentCountPerMin > 0"
            >· 近5分钟 {{ gcSummary.recentCountPerMin }} 次/分</span
          >
        </template>
        <template v-else>暂无 GC 数据</template>
      </span>
      <div class="foot-actions">
        <button
          type="button"
          class="ghost-btn"
          :disabled="!poolCount"
          @click="$emit('open-pools', node)"
        >
          <i class="el-icon-set-up"></i>线程池明细
        </button>
        <button
          type="button"
          class="ghost-btn"
          :disabled="!hasGc"
          @click="$emit('open-gc', node)"
        >
          <i class="el-icon-refresh"></i>垃圾回收
        </button>
      </div>
    </footer>
  </article>
</template>

<script>
import {
  clampPercent,
  formatBytes,
  formatMillis,
  formatUptime,
  gcdSummary,
  levelKey,
  pressureTone,
  resourceTone,
} from '../../../lib/monitor'
import sparkline from './sparkline.vue'

export default {
  name: 'NodeCard',
  components: {
    sparkline,
  },
  props: {
    node: {
      type: Object,
      required: true,
    },
  },
  computed: {
    isClient() {
      return this.node.kind === 'client'
    },
    physics() {
      return this.node.physics || {}
    },
    usage() {
      return this.node.usage || null
    },
    hasUsage() {
      return !this.node.unavailable && !!this.usage
    },
    statusKey() {
      if (this.node.unavailable) {
        return 'offline'
      }
      if (!this.usage) {
        return 'unknown'
      }
      return levelKey(this.usage.level)
    },
    gaugePercent() {
      if (!this.hasUsage) {
        return null
      }
      return clampPercent(this.usage.usagePercent)
    },
    gaugeNumber() {
      return this.gaugePercent === null ? '—' : Math.round(this.gaugePercent)
    },
    gaugeDash() {
      const circumference = 2 * Math.PI * 42
      const percent = this.gaugePercent === null ? 0 : this.gaugePercent
      const filled = (circumference * percent) / 100
      return `${filled.toFixed(1)} ${circumference.toFixed(1)}`
    },
    gaugeCaption() {
      return '容量使用率'
    },
    gaugeTip() {
      return '容量使用率 = max(线程利用率, 队列利用率)：线程利用率 = 活跃线程 ÷ 最大线程，队列利用率 = 排队 ÷ 队列容量。取最忙业务池的值，排除基础设施池与轮询池，由服务端计算'
    },
    emptyUsageText() {
      return '未上报线程池指标，暂无法评估使用率'
    },
    offlineReason() {
      return this.node.error || '实例无响应'
    },
    offlineSub() {
      const parts = []
      if (typeof this.node.elapsedMs === 'number') {
        parts.push(`采集耗时 ${this.node.elapsedMs} ms`)
      }
      parts.push('注册中心仍有该实例，可能已下线或网络不通')
      return parts.join(' · ')
    },
    bottleneckPool() {
      return this.usage && this.usage.bottleneckPool
        ? this.usage.bottleneckPool
        : ''
    },
    bottleneckPressure() {
      if (!this.usage || !this.bottleneckPool) {
        return null
      }
      const pools = this.usage.pools || []
      for (let i = 0; i < pools.length; i += 1) {
        if (pools[i] && pools[i].name === this.usage.bottleneckPool) {
          const pool = pools[i]
          return pool.capacityPercent !== undefined &&
            pool.capacityPercent !== null
            ? pool.capacityPercent
            : pool.pressurePercent
        }
      }
      return null
    },
    bottleneckTone() {
      return pressureTone(this.bottleneckPressure)
    },
    resourcePercentText() {
      const value = this.usage ? this.usage.resourceUsagePercent : null
      return value === null || value === undefined ? '—' : `${value}%`
    },
    coreUsageText() {
      const value = this.usage ? this.usage.coreUsagePercent : null
      return value === null || value === undefined ? '—' : `${value}%`
    },
    masterTaskText() {
      const running = this.node.runningTaskCount
      const pending = this.node.pendingTaskCount
      if (typeof running === 'number' && typeof pending === 'number') {
        return `${running} / ${pending}`
      }
      const taskCount = this.node.taskCount
      return taskCount === null || taskCount === undefined ? '—' : taskCount
    },
    dispatchWindowText() {
      if (typeof this.node.dispatchAttempts !== 'number') {
        return ''
      }
      const failures = this.node.dispatchFailures || 0
      const avg =
        typeof this.node.dispatchAvgMs === 'number'
          ? formatMillis(this.node.dispatchAvgMs)
          : '—'
      return `近5分钟分发 ${this.node.dispatchAttempts} 次 · 失败 ${failures} · 均耗时 ${avg}`
    },
    hasWindowMetrics() {
      const usage = this.usage
      if (!usage) {
        return false
      }
      return (
        typeof usage.recentRejectedCount === 'number' ||
        typeof usage.recentCompletedPerMin === 'number' ||
        typeof usage.recentSlowCount === 'number' ||
        typeof usage.recentWaitMaxMs === 'number'
      )
    },
    windowRejected() {
      return this.usage && typeof this.usage.recentRejectedCount === 'number'
        ? this.usage.recentRejectedCount
        : 0
    },
    windowSlow() {
      return this.usage && typeof this.usage.recentSlowCount === 'number'
        ? this.usage.recentSlowCount
        : 0
    },
    windowCompletedPerMin() {
      return this.usage && typeof this.usage.recentCompletedPerMin === 'number'
        ? this.usage.recentCompletedPerMin
        : 0
    },
    windowWaitMaxText() {
      return this.usage ? formatMillis(this.usage.recentWaitMaxMs) : '0 ms'
    },
    windowWaitHigh() {
      return (
        !!this.usage &&
        typeof this.usage.recentWaitMaxMs === 'number' &&
        this.usage.recentWaitMaxMs >= 1000
      )
    },
    hostInfoText() {
      const physics = this.physics
      const parts = []
      if (physics.loadAverage && physics.loadAverage !== '—') {
        parts.push(`负载 ${physics.loadAverage}`)
      }
      if (physics.disk && physics.disk !== '—') {
        parts.push(`磁盘 ${physics.disk}`)
      }
      if (
        physics.uptimeSeconds !== null &&
        physics.uptimeSeconds !== undefined
      ) {
        parts.push(`运行 ${formatUptime(physics.uptimeSeconds)}`)
      }
      return parts.join(' · ')
    },
    cpuText() {
      return this.node.cpu || '—'
    },
    cpuSubText() {
      const physics = this.physics
      const parts = []
      if (physics.systemCpu && physics.systemCpu !== '—') {
        parts.push(`系统 ${physics.systemCpu}`)
      }
      if (typeof physics.cpuCores === 'number' && physics.cpuCores > 0) {
        parts.push(`${physics.cpuCores} 核`)
      }
      return parts.join(' · ')
    },
    cpuTip() {
      const physics = this.physics
      const parts = [`进程 CPU ${this.cpuText}`]
      if (physics.systemCpu && physics.systemCpu !== '—') {
        parts.push(`系统 CPU ${physics.systemCpu}`)
      }
      if (physics.loadAverage && physics.loadAverage !== '—') {
        parts.push(`负载 ${physics.loadAverage}`)
      }
      if (typeof physics.cpuCores === 'number' && physics.cpuCores > 0) {
        parts.push(`${physics.cpuCores} 核`)
      }
      return parts.join(' · ')
    },
    heapText() {
      return this.node.heap || '—'
    },
    heapSubText() {
      const physics = this.physics
      const used = physics.heapUsedBytes
      const max = physics.heapMaxBytes
      if (typeof used !== 'number') {
        return ''
      }
      if (typeof max === 'number' && max > 0) {
        return `${formatBytes(used)} / ${formatBytes(max)}`
      }
      if (typeof physics.heapCommittedBytes === 'number') {
        return `已用 ${formatBytes(used)} / 已提交 ${formatBytes(
          physics.heapCommittedBytes
        )}`
      }
      return `已用 ${formatBytes(used)}`
    },
    heapTip() {
      const physics = this.physics
      const parts = [`堆使用率 ${this.heapText}`]
      if (typeof physics.heapUsedBytes === 'number') {
        parts.push(`已用 ${formatBytes(physics.heapUsedBytes)}`)
      }
      if (typeof physics.heapMaxBytes === 'number') {
        parts.push(`上限 ${formatBytes(physics.heapMaxBytes)}`)
      }
      if (typeof physics.heapCommittedBytes === 'number') {
        parts.push(`已提交 ${formatBytes(physics.heapCommittedBytes)}`)
      }
      if (typeof physics.metaspaceUsedBytes === 'number') {
        parts.push(`Metaspace ${formatBytes(physics.metaspaceUsedBytes)}`)
      }
      if (typeof physics.nonHeapUsedBytes === 'number') {
        parts.push(`堆外 ${formatBytes(physics.nonHeapUsedBytes)}`)
      }
      return parts.join(' · ')
    },
    cpuTone() {
      return resourceTone(this.node.cpuValue)
    },
    heapTone() {
      return resourceTone(this.node.heapValue)
    },
    threadsText() {
      const threads = this.node.threads
      return threads === null || threads === undefined ? '—' : threads
    },
    threadsSub() {
      const collect = this.poolCollect
      if (!collect) {
        return '未上报'
      }
      const peak = collect.peakThreadCount
      return peak === null || peak === undefined ? '未上报峰值' : `峰值 ${peak}`
    },
    poolCollect() {
      return this.node.poolCollect || null
    },
    poolList() {
      return this.poolCollect && Array.isArray(this.poolCollect.pools)
        ? this.poolCollect.pools
        : []
    },
    poolCount() {
      return this.poolList.length
    },
    deadlocked() {
      if (!this.poolCollect) {
        return 0
      }
      return this.poolCollect.deadlockedThreadCount || 0
    },
    poolActiveTotal() {
      return this.poolList.reduce(
        (sum, pool) => sum + (pool && pool.activeCount ? pool.activeCount : 0),
        0
      )
    },
    poolQueueTotal() {
      return this.poolList.reduce(
        (sum, pool) => sum + (pool && pool.queueSize ? pool.queueSize : 0),
        0
      )
    },
    rejectedTotal() {
      return this.poolList.reduce(
        (sum, pool) => sum + (pool && pool.rejectedCount ? pool.rejectedCount : 0),
        0
      )
    },
    slowTotal() {
      return this.poolList.reduce(
        (sum, pool) => sum + (pool && pool.slowTaskCount ? pool.slowTaskCount : 0),
        0
      )
    },
    poolSub() {
      if (!this.poolCount) {
        return '未上报'
      }
      if (this.hasWindowMetrics) {
        return `拒绝 ${this.windowRejected} · 慢 ${this.windowSlow}`
      }
      return `拒绝 ${this.rejectedTotal} · 慢 ${this.slowTotal}`
    },
    poolSubDanger() {
      return this.hasWindowMetrics
        ? this.windowRejected > 0
        : this.rejectedTotal > 0
    },
    poolSubTip() {
      const parts = []
      if (this.hasWindowMetrics) {
        parts.push(`近5分钟拒绝 ${this.windowRejected}`)
        parts.push(`慢任务 ${this.windowSlow}`)
      }
      parts.push(`累计拒绝 ${this.rejectedTotal}`)
      parts.push(`累计慢任务 ${this.slowTotal}`)
      return parts.join(' · ')
    },
    trendSamples() {
      const list = Array.isArray(this.node.trend) ? this.node.trend : []
      return list.filter((item) => item && typeof item.usage === 'number')
    },
    trendUsagePoints() {
      return this.trendSamples.map((item) => item.usage)
    },
    hasTrend() {
      return this.hasUsage && this.trendUsagePoints.length >= 2
    },
    trendPeak() {
      return this.trendUsagePoints.reduce(
        (max, value) => (value > max ? value : max),
        0
      )
    },
    trendMeta() {
      return `近 ${this.trendUsagePoints.length} 次 · 峰值 ${Math.round(
        this.trendPeak
      )}%`
    },
    trendTip() {
      return '基于页面打开期间每次刷新的本地采样绘制，仅当前会话可见；离开页面后重新累计'
    },
    trendTone() {
      if (this.statusKey === 'busy') {
        return 'is-warning'
      }
      if (this.statusKey === 'saturated' || this.statusKey === 'rejecting') {
        return 'is-danger'
      }
      return `is-${this.statusKey}`
    },
    gcSummary() {
      return gcdSummary(this.node.histories)
    },
    hasGc() {
      return Array.isArray(this.node.histories) && this.node.histories.length > 0
    },
  },
  methods: {
    barWidth(value) {
      return `${clampPercent(value)}%`
    },
  },
}
</script>

<style lang="less" scoped>
.node-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 14px 16px 16px;
  background: transparent;
}

/* ------------------------------------------------------------- 使用率环 */
.node-card__body {
  display: flex;
  align-items: center;
  gap: 18px;
}

.gauge-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  width: 108px;
}

.gauge {
  position: relative;
  width: 104px;
  height: 104px;
  color: var(--wd-text-3);

  &.is-idle {
    color: var(--wd-info);
  }

  &.is-normal {
    color: var(--wd-success);
  }

  &.is-busy {
    color: var(--wd-warning);
  }

  &.is-saturated,
  &.is-rejecting {
    color: var(--wd-danger);
  }

  &.is-unknown {
    color: var(--wd-text-3);
  }

  &.is-offline {
    color: var(--wd-danger);
  }
}

.gauge__svg {
  display: block;
  width: 100%;
  height: 100%;
}

.gauge__track {
  fill: none;
  stroke: var(--wd-surface-3);
  stroke-width: 8;
}

.gauge__value {
  fill: none;
  stroke: currentColor;
  stroke-width: 8;
  stroke-linecap: round;
  transition: stroke-dasharray 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}

.gauge__center {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.gauge__number {
  font-size: 25px;
  font-weight: 600;
  line-height: 1;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  small {
    margin-left: 1px;
    font-size: 12px;
    font-weight: 500;
    color: var(--wd-text-3);
  }
}

.gauge__caption {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 500;
  color: var(--wd-text-2);
  cursor: default;

  i {
    font-size: 11px;
    color: var(--wd-text-3);
  }
}

/* ------------------------------------------------------------- 说明区 */
.node-facts {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.fact-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--wd-text-2);

  &--sub {
    gap: 4px;
    font-size: 11.5px;
    color: var(--wd-text-3);
  }
}

.fact-label {
  color: var(--wd-text-3);
}

.fact-value {
  color: var(--wd-text-1);
  font-weight: 600;
  font-variant-numeric: tabular-nums;

  &--lead {
    font-size: 16px;
    line-height: 1.2;
  }
}

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: 6px;
  margin-top: 2px;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 5px 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);

  &__label {
    font-size: 10.5px;
    line-height: 1.35;
    color: var(--wd-text-3);
    white-space: nowrap;
  }

  &__value {
    overflow: hidden;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--wd-text-1);
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-warning {
    border-color: var(--wd-warning-border);
    background: var(--wd-warning-soft);

    .kpi__value {
      color: var(--wd-warning);
    }
  }

  &.is-danger {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);

    .kpi__value {
      color: var(--wd-danger);
    }
  }
}

.fact-muted {
  color: var(--wd-text-3);
}

.fact-sep {
  width: 1px;
  height: 11px;
  margin: 0 2px;
  background: var(--wd-border-strong);
}

.pool-chip {
  display: inline-block;
  max-width: 190px;
  overflow: hidden;
  padding: 2px 7px;
  border: 1px solid var(--wd-border-strong);
  border-radius: 4px;
  background: var(--wd-surface-2);
  color: var(--wd-text-1);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pressure-tag {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.55;

  &.is-warning {
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-danger {
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }
}

.fact-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);

  i {
    flex-shrink: 0;
    font-size: 14px;
    color: var(--wd-warning);
  }
}

.fact-offline {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 10px;
  border: 1px solid var(--wd-danger-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-danger-soft);

  > i {
    flex-shrink: 0;
    margin-top: 1px;
    font-size: 15px;
    color: var(--wd-danger);
  }
}

.fact-offline__text {
  min-width: 0;
}

.fact-offline__title {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--wd-danger);
  word-break: break-word;
}

.fact-offline__sub {
  margin-top: 2px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--wd-text-2);
  word-break: break-word;
}

.trend-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 7px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
}

.trend-row__label {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.trend-row__chart {
  flex: 1;
  min-width: 0;
}

.trend-row__meta {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--wd-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* ------------------------------------------------------------- 指标格 */
.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
  margin-bottom: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--wd-border);
}

.metric {
  min-width: 0;
}

.metric__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0 6px;
}

.metric__label {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.metric__value {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;
}

.metric__sub {
  margin-top: 5px;
  overflow: hidden;
  font-size: 11px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;

  &.is-danger-text {
    color: var(--wd-danger);
    font-weight: 600;
  }
}

.mini-bar {
  height: 4px;
  margin-top: 7px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--wd-surface-3);

  span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--wd-brand), var(--wd-brand-cyan));
    transition: width 0.4s ease;

    &.is-warning {
      background: var(--wd-warning);
    }

    &.is-danger {
      background: var(--wd-danger);
    }
  }
}

/* ------------------------------------------------------------- 卡片底部 */
.node-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--wd-border);
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.foot-info {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.is-danger {
    color: var(--wd-danger);
    font-weight: 600;
  }
}

.foot-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ghost-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 11.5px;
  line-height: 1;
  cursor: pointer;
  transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease;

  i {
    font-size: 12px;
  }

  &:hover:not(:disabled) {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gauge__value {
    transition: none;
  }
}
</style>
