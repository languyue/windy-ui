<template>
  <div
    class="node-row"
    :class="['is-' + statusKey, { 'is-expanded': expanded }]"
    role="button"
    tabindex="0"
    :aria-expanded="expanded ? 'true' : 'false'"
    :title="rowTip"
    @click="$emit('toggle', node)"
    @keydown.enter.prevent="$emit('toggle', node)"
    @keydown.space.prevent="$emit('toggle', node)"
  >
    <!-- 身份与状态 -->
    <div class="row-identity">
      <span class="row-status" :class="'is-' + statusKey">
        <i class="row-status__dot"></i>{{ statusLabel }}
      </span>
      <div class="row-identity__text">
        <div class="row-ip" :title="node.ip">{{ node.ip }}</div>
        <div class="row-meta">
          <span>{{ isClient ? 'Client' : 'Master' }}</span>
          <span class="row-meta__dot">·</span>
          <span v-if="node.version">v{{ node.version }}</span>
          <span v-else class="is-muted">版本未知</span>
        </div>
      </div>
    </div>

    <!-- 容量使用率 -->
    <div class="row-capacity">
      <template v-if="unavailable">
        <div class="row-offline">
          <i class="el-icon-warning-outline"></i>
          <span :title="offlineText">{{ offlineText }}</span>
        </div>
        <div class="row-sub">采集耗时 {{ elapsedText }}</div>
      </template>
      <template v-else-if="hasUsage">
        <div class="row-capacity__head">
          <span class="row-capacity__value" :class="percentTone">{{ percentText }}</span>
          <span class="row-capacity__label">容量使用率</span>
        </div>
        <div class="row-bar">
          <span :class="percentTone" :style="{ width: percentText }"></span>
        </div>
        <div class="row-sub">
          瓶颈
          <span v-if="bottleneckPool" class="row-pool" :title="bottleneckPool">{{
            bottleneckPool
          }}</span>
          <span v-else>无</span>
        </div>
      </template>
      <template v-else>
        <div class="row-offline is-muted">
          <i class="el-icon-warning-outline"></i>
          <span>未上报线程池指标</span>
        </div>
        <div class="row-sub">暂无法评估使用率</div>
      </template>
    </div>

    <!-- 关键指标 -->
    <div class="row-kpis">
      <div class="row-kpi">
        <span class="row-kpi__label">{{ isClient ? '在途任务' : '运行 / 待执行' }}</span>
        <b class="row-kpi__value">{{ taskValue }}</b>
        <span v-if="taskSub" class="row-kpi__sub">{{ taskSub }}</span>
      </div>
      <template v-if="hasWindowMetrics">
        <div
          class="row-kpi"
          :class="{
            'is-danger': windowRejected > 0,
            'is-warning': windowRejected === 0 && windowSlow > 0,
          }"
        >
          <span class="row-kpi__label">近5分拒绝</span>
          <b class="row-kpi__value">{{ windowRejected }}</b>
        </div>
        <div class="row-kpi" :class="{ 'is-warning': windowSlow > 0 }">
          <span class="row-kpi__label">慢任务</span>
          <b class="row-kpi__value">{{ windowSlow }}</b>
        </div>
        <div class="row-kpi" :class="{ 'is-warning': windowWaitHigh }">
          <span class="row-kpi__label">等待峰值</span>
          <b class="row-kpi__value">{{ windowWaitMaxText }}</b>
        </div>
      </template>
      <div v-if="dispatchFailures > 0" class="row-kpi is-warning">
        <span class="row-kpi__label">分发失败</span>
        <b class="row-kpi__value">{{ dispatchFailures }}</b>
      </div>
    </div>

    <!-- 资源 -->
    <div class="row-resources">
      <div class="row-resource">
        <span class="row-kpi__label">CPU（进程）</span>
        <b class="row-kpi__value" :class="cpuTone">{{ cpuText }}</b>
      </div>
      <div class="row-resource">
        <span class="row-kpi__label">堆内存</span>
        <b class="row-kpi__value" :class="heapTone">{{ heapText }}</b>
      </div>
      <div class="row-resource">
        <span class="row-kpi__label">线程</span>
        <b class="row-kpi__value">{{ threadsText }}</b>
      </div>
    </div>

    <!-- 趋势 -->
    <div class="row-trend">
      <sparkline
        v-if="hasTrend"
        :points="trendPoints"
        :tone="trendTone"
        empty-text=""
      />
      <span v-else class="row-trend__empty">采集中</span>
    </div>

    <span class="row-action">
      <span class="row-action__label">{{ expanded ? '收起' : '详情' }}</span>
      <i class="el-icon-arrow-down" :class="{ 'is-open': expanded }"></i>
    </span>
  </div>
</template>

<script>
import {
  clampPercent,
  formatMillis,
  levelKey,
  levelLabel,
  pressureTone,
  resourceTone,
} from '../../../lib/monitor'
import sparkline from './sparkline.vue'

export default {
  name: 'NodeRow',
  components: {
    sparkline,
  },
  props: {
    node: {
      type: Object,
      required: true,
    },
    expanded: {
      type: Boolean,
      default: false,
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
    unavailable() {
      return !!this.node.unavailable
    },
    hasUsage() {
      return !this.unavailable && !!this.usage
    },
    statusKey() {
      if (this.unavailable) {
        return 'offline'
      }
      if (!this.usage) {
        return 'unknown'
      }
      return levelKey(this.usage.level)
    },
    statusLabel() {
      if (this.unavailable) {
        return '不可达'
      }
      if (!this.usage) {
        return levelLabel('UNKNOWN')
      }
      return levelLabel(this.usage.level)
    },
    offlineText() {
      return this.node.error || '实例无响应'
    },
    elapsedText() {
      return typeof this.node.elapsedMs === 'number'
        ? `${this.node.elapsedMs} ms`
        : '—'
    },
    percentValue() {
      if (!this.hasUsage) {
        return null
      }
      return clampPercent(this.usage.usagePercent)
    },
    percentText() {
      return this.percentValue === null ? '—' : `${Math.round(this.percentValue)}%`
    },
    percentTone() {
      return pressureTone(this.percentValue)
    },
    bottleneckPool() {
      return this.usage && this.usage.bottleneckPool
        ? this.usage.bottleneckPool
        : ''
    },
    taskValue() {
      if (this.isClient) {
        return typeof this.node.inFlightTaskCount === 'number'
          ? this.node.inFlightTaskCount
          : '—'
      }
      const running = this.node.runningTaskCount
      const pending = this.node.pendingTaskCount
      if (typeof running === 'number' && typeof pending === 'number') {
        return `${running} / ${pending}`
      }
      return typeof this.node.taskCount === 'number' ? this.node.taskCount : '—'
    },
    taskSub() {
      if (this.unavailable) {
        return ''
      }
      if (this.isClient) {
        const waitQuery = this.node.waitQuerySize || 0
        return waitQuery > 0 ? `等回执 ${waitQuery}` : ''
      }
      if (typeof this.node.dispatchAttempts === 'number') {
        return `近5分分发 ${this.node.dispatchAttempts}`
      }
      return ''
    },
    dispatchFailures() {
      if (this.isClient) {
        return 0
      }
      return typeof this.node.dispatchFailures === 'number'
        ? this.node.dispatchFailures
        : 0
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
    cpuText() {
      return this.node.cpu || '—'
    },
    cpuTone() {
      return resourceTone(this.node.cpuValue)
    },
    heapText() {
      return this.node.heap || '—'
    },
    heapTone() {
      return resourceTone(this.node.heapValue)
    },
    threadsText() {
      const threads = this.node.threads
      return threads === null || threads === undefined ? '—' : threads
    },
    trendPoints() {
      const list = Array.isArray(this.node.trend) ? this.node.trend : []
      return list
        .filter((item) => item && typeof item.usage === 'number')
        .map((item) => item.usage)
    },
    hasTrend() {
      return this.hasUsage && this.trendPoints.length >= 2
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
    rowTip() {
      return `${this.expanded ? '点击收起' : '点击展开'} ${this.node.ip} 详情`
    },
  },
}
</script>

<style lang="less" scoped>
.node-row {
  position: relative;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 20px;
  min-width: 0;
  padding: 11px 14px 11px 16px;
  cursor: pointer;
  outline: none;
  transition: background-color 0.16s ease;

  &:hover {
    background-color: var(--wd-surface-2);
  }

  &:focus-visible {
    box-shadow: inset 0 0 0 2px var(--wd-brand);
  }

  &.is-busy {
    background: linear-gradient(90deg, var(--wd-warning-soft), transparent 60%);
  }

  &.is-saturated,
  &.is-rejecting,
  &.is-offline {
    background: linear-gradient(90deg, var(--wd-danger-soft), transparent 60%);
  }

  &.is-expanded {
    background-color: var(--wd-surface-2);
  }
}

/* ------------------------------------------------------------- 身份 */
.row-identity {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: 0 0 196px;
  min-width: 0;
}

.row-status {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 5px;
  padding: 2px 8px;
  border: 1px solid var(--wd-border);
  border-radius: 999px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.45;
  white-space: nowrap;

  &__dot {
    width: 6px;
    height: 6px;
    flex-shrink: 0;
    border-radius: 50%;
    background: currentColor;
  }

  &.is-idle {
    border-color: var(--wd-info-border);
    background: var(--wd-info-soft);
    color: var(--wd-info);
  }

  &.is-normal {
    border-color: var(--wd-success-border);
    background: var(--wd-success-soft);
    color: var(--wd-success);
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
    color: var(--wd-text-3);
  }
}

.row-identity__text {
  min-width: 0;
}

.row-ip {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--wd-text-3);
  white-space: nowrap;

  &__dot {
    opacity: 0.7;
  }

  .is-muted {
    color: var(--wd-text-3);
  }
}

/* ------------------------------------------------------------- 容量使用率 */
.row-capacity {
  flex: 1 1 170px;
  min-width: 150px;
  max-width: 230px;
}

.row-capacity__head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  line-height: 1.25;
}

.row-capacity__value {
  font-size: 17px;
  font-weight: 600;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-danger {
    color: var(--wd-danger);
  }
}

.row-capacity__label {
  font-size: 11px;
  color: var(--wd-text-3);
}

.row-bar {
  height: 5px;
  margin: 5px 0 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--wd-surface-3);

  > span {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--wd-success);
    transition: width 0.4s ease;

    &.is-warning {
      background: var(--wd-warning);
    }

    &.is-danger {
      background: var(--wd-danger);
    }
  }
}

.row-sub {
  overflow: hidden;
  font-size: 11px;
  line-height: 1.4;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-pool {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-2);
}

.row-offline {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-danger);

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  i {
    flex-shrink: 0;
    font-size: 13px;
  }

  &.is-muted {
    color: var(--wd-text-2);

    i {
      color: var(--wd-warning);
    }
  }
}

/* ------------------------------------------------------------- 关键指标 */
.row-kpis {
  display: flex;
  align-items: center;
  flex: 2 1 300px;
  flex-wrap: wrap;
  gap: 8px 16px;
  min-width: 260px;
}

.row-kpi,
.row-resource {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  line-height: 1.3;

  &__label {
    font-size: 10.5px;
    color: var(--wd-text-3);
    white-space: nowrap;
  }

  &__value {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--wd-text-1);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__sub {
    font-size: 10.5px;
    color: var(--wd-text-3);
    white-space: nowrap;
  }

  &.is-warning {
    .row-kpi__label {
      color: var(--wd-warning);
    }

    .row-kpi__value {
      color: var(--wd-warning);
    }
  }

  &.is-danger {
    .row-kpi__label {
      color: var(--wd-danger);
    }

    .row-kpi__value {
      color: var(--wd-danger);
    }
  }
}

/* ------------------------------------------------------------- 资源 */
.row-resources {
  display: flex;
  align-items: center;
  flex: 1 1 180px;
  gap: 14px;
  min-width: 160px;

  .row-kpi__value {
    &.is-warning {
      color: var(--wd-warning);
    }

    &.is-danger {
      color: var(--wd-danger);
    }
  }
}

/* ------------------------------------------------------------- 趋势与操作 */
.row-trend {
  display: flex;
  align-items: center;
  flex: 0 0 84px;
  height: 28px;
}

.row-trend__empty {
  font-size: 10.5px;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.row-action {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 3px;
  margin-left: auto;
  font-size: 11.5px;
  color: var(--wd-text-3);
  white-space: nowrap;

  i {
    font-size: 12px;
    transition: transform 0.2s ease;

    &.is-open {
      transform: rotate(180deg);
    }
  }
}

.node-row:hover .row-action {
  color: var(--wd-brand);
}
</style>
