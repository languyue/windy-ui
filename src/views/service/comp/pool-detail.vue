<template>
  <div class="pool-detail">
    <template v-if="collect">
      <div class="pool-summary">
        <div class="summary-chip">
          <span class="summary-chip__label">JVM 线程</span>
          <b>{{ collect.jvmThreadCount }}</b>
        </div>
        <div class="summary-chip">
          <span class="summary-chip__label">受管池</span>
          <b>{{ collect.managedThreadCount }}</b>
        </div>
        <div
          class="summary-chip"
          title="Tomcat 工作线程、GC、事件循环等，不归池配置管"
        >
          <span class="summary-chip__label">未受管</span>
          <b>{{ unmanagedThreadCount }}</b>
        </div>
        <div class="summary-chip">
          <span class="summary-chip__label">历史峰值</span>
          <b>{{ collect.peakThreadCount }}</b>
        </div>
        <div class="summary-chip">
          <span class="summary-chip__label">累计创建</span>
          <b>{{ collect.totalStartedThreadCount }}</b>
        </div>
        <div class="summary-chip">
          <span class="summary-chip__label">守护线程</span>
          <b>{{ collect.daemonThreadCount }}</b>
        </div>
        <div class="summary-chip" :class="{ 'is-danger': deadlocked > 0 }">
          <span class="summary-chip__label">死锁</span>
          <b>{{ deadlocked }}</b>
        </div>
        <span class="pool-collect-time">
          <i class="el-icon-time"></i>
          采集于 {{ collectTimeText }}
        </span>
      </div>

      <div v-if="deadlocked > 0" class="deadlock-alert">
        <i class="el-icon-warning"></i>
        检测到 {{ deadlocked }} 个死锁线程，线程池之间可能存在互相等待
      </div>

      <el-table :data="pools" size="mini" class="pool-table">
        <el-table-column label="线程池" min-width="160">
          <template slot-scope="scope">
            <span class="pool-name text-mono" :title="scope.row.name">{{
              scope.row.name
            }}</span>
            <span v-if="isPollingPool(scope.row.name)" class="pool-tag">轮询</span>
            <span
              v-else-if="isInfrastructurePool(scope.row.name)"
              class="pool-tag is-muted"
              >基础设施</span
            >
          </template>
        </el-table-column>
        <el-table-column label="状态" width="82">
          <template slot-scope="scope">
            <span
              class="state-pill"
              :class="'is-' + stateMeta(scope.row.state).key"
            >
              {{ stateMeta(scope.row.state).label }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="容量占用" width="124">
          <template slot-scope="scope">
            <div
              v-if="
                capacityOf(scope.row) !== null &&
                !isInfrastructurePool(scope.row.name)
              "
              class="press-cell"
            >
              <div class="mini-bar">
                <span
                  :class="pressureToneClass(capacityOf(scope.row))"
                  :style="{
                    width: pressureWidth(capacityOf(scope.row)),
                  }"
                ></span>
              </div>
              <span
                class="press-text"
                :class="pressureToneClass(capacityOf(scope.row))"
              >
                {{ capacityOf(scope.row) }}%
              </span>
            </div>
            <span
              v-else
              class="text-muted"
              title="基础设施池不参与业务使用率计算"
              >—</span
            >
          </template>
        </el-table-column>
        <el-table-column label="线程 活跃/core/max" width="148">
          <template slot-scope="scope">
            <span class="cell-main"
              >{{ scope.row.activeCount }} / {{ scope.row.corePoolSize }} /
              {{ scope.row.maxPoolSize }}</span
            >
            <span class="cell-sub"
              >当前 {{ scope.row.poolSize }} · 峰值
              {{ scope.row.largestPoolSize }}
              <template v-if="threadUtilOf(scope.row) !== null"
                >· 线程 {{ threadUtilOf(scope.row) }}%</template
              ></span
            >
          </template>
        </el-table-column>
        <el-table-column label="排队/容量" width="140">
          <template slot-scope="scope">
            <span class="cell-main" :class="queueToneClass(scope.row)">
              {{ scope.row.queueSize }} /
              {{ formatCapacity(scope.row.queueCapacity) }}
            </span>
            <div v-if="hasQueueCapacity(scope.row)" class="mini-bar thin">
              <span
                :class="queueToneClass(scope.row)"
                :style="{ width: queuePercent(scope.row) }"
              ></span>
            </div>
            <span class="cell-sub"
              >近5分钟峰值 {{ scope.row.queueWatermark }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="等待耗时 均/峰" width="116" align="right">
          <template slot-scope="scope">
            <span class="cell-main">{{ formatWait(scope.row.waitMsAvg) }}</span>
            <span class="cell-sub">峰值 {{ formatWait(scope.row.waitMsMax) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="近5分钟 拒/慢" width="112" align="right">
          <template slot-scope="scope">
            <span
              class="cell-main"
              :class="{
                'is-danger-text': scope.row.recentRejectedCount > 0,
              }"
            >
              拒 {{ countOrZero(scope.row.recentRejectedCount) }} · 慢
              {{ countOrZero(scope.row.recentSlowCount) }}
            </span>
            <span class="cell-sub"
              >完成 {{ countOrZero(scope.row.recentCompletedPerMin) }}/分</span
            >
          </template>
        </el-table-column>
        <el-table-column label="累计 完成/拒/慢" width="128" align="right">
          <template slot-scope="scope">
            <span class="cell-main">{{
              countOrZero(scope.row.completedTaskCount)
            }}</span>
            <span class="cell-sub">
              拒 {{ countOrZero(scope.row.rejectedCount) }} · 慢
              {{ countOrZero(scope.row.slowTaskCount) }}
            </span>
          </template>
        </el-table-column>
      </el-table>

      <p class="pool-foot-tip">
        <i class="el-icon-info"></i>
        容量占用 = max(线程利用率, 队列利用率)：线程利用率 = 活跃 ÷ 最大线程，队列利用率 =
        排队 ÷ 队列容量；队列已满或线程顶满且仍有排队判定为饱和。基础设施池不参与业务使用率，
        轮询池仅展示不参与业务判定。等待耗时与窗口指标为服务端近 5 分钟滚动统计。
      </p>
    </template>
    <div v-else class="empty-tip">该实例未上报线程池指标</div>
  </div>
</template>

<script>
import {
  formatMillis,
  isInfrastructurePool,
  isPollingPool,
  poolStateMeta,
  pressureTone,
} from '../../../lib/monitor'

export default {
  name: 'PoolDetail',
  props: {
    collect: {
      type: Object,
      default: null,
    },
    // 服务端算好的业务池压力结论（ClientUsage.pools，Master 由前端按同口径推导），
    // 池压力进度条直接消费这份数据，不在组件内重新发出口径
    pressurePools: {
      type: Array,
      default: () => [],
    },
  },
  computed: {
    pools() {
      return this.collect && Array.isArray(this.collect.pools)
        ? this.collect.pools
        : []
    },
    // JVM 线程总数减去受管池线程数，就是没有走 WindyThreadPool 的那些
    unmanagedThreadCount() {
      if (!this.collect) {
        return 0
      }
      const jvm = this.collect.jvmThreadCount || 0
      const managed = this.collect.managedThreadCount || 0
      return Math.max(0, jvm - managed)
    },
    deadlocked() {
      if (!this.collect) {
        return 0
      }
      return this.collect.deadlockedThreadCount || 0
    },
    pressureMap() {
      const map = {}
      const list = Array.isArray(this.pressurePools) ? this.pressurePools : []
      list.forEach((item) => {
        if (item && item.name) {
          map[item.name] = item
        }
      })
      return map
    },
    collectTimeText() {
      if (!this.collect) {
        return '—'
      }
      if (typeof this.collect.collectEpochMs === 'number') {
        return this.formatClock(new Date(this.collect.collectEpochMs))
      }
      return this.collect.collectTime || '—'
    },
  },
  methods: {
    stateMeta(state) {
      return poolStateMeta(state)
    },
    isInfrastructurePool(name) {
      return isInfrastructurePool(name)
    },
    isPollingPool(name) {
      return isPollingPool(name)
    },
    // 容量占用取服务端 PoolUsage；旧后端没有该字段时回退到原始池指标按新口径现算
    capacityOf(row) {
      const item = this.pressureMap[row.name]
      if (item && typeof item.capacityPercent === 'number') {
        return item.capacityPercent
      }
      if (item && typeof item.pressurePercent === 'number') {
        return item.pressurePercent
      }
      const threadUtil = this.threadUtilOf(row)
      if (threadUtil === null) {
        return null
      }
      let queueUtil = 0
      if (this.hasQueueCapacity(row)) {
        queueUtil = Math.min(
          100,
          Math.round(((row.queueSize || 0) * 100) / row.queueCapacity)
        )
      }
      return Math.max(threadUtil, queueUtil)
    },
    threadUtilOf(row) {
      const item = this.pressureMap[row.name]
      if (item && typeof item.threadUtilizationPercent === 'number') {
        return item.threadUtilizationPercent
      }
      const max = row.maxPoolSize
      if (!max) {
        return null
      }
      return Math.min(100, Math.round(((row.activeCount || 0) * 100) / max))
    },
    formatWait(value) {
      if (value === null || value === undefined) {
        return '—'
      }
      return formatMillis(value)
    },
    countOrZero(value) {
      return typeof value === 'number' && !isNaN(value) ? value : 0
    },
    formatClock(date) {
      const pad = (value) => (value < 10 ? `0${value}` : `${value}`)
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
        date.getSeconds()
      )}`
    },
    pressureToneClass(value) {
      return pressureTone(value)
    },
    pressureWidth(value) {
      const num = Number(value)
      if (isNaN(num)) {
        return '0%'
      }
      return `${Math.max(0, Math.min(100, num))}%`
    },
    hasQueueCapacity(row) {
      return row.queueCapacity !== null && row.queueCapacity !== undefined && row.queueCapacity > 0
    },
    formatCapacity(capacity) {
      return capacity === undefined || capacity === null || capacity < 0
        ? '∞'
        : capacity
    },
    queuePercent(row) {
      if (!this.hasQueueCapacity(row)) {
        return '0%'
      }
      const percent = ((row.queueSize || 0) * 100) / row.queueCapacity
      return `${Math.max(0, Math.min(100, percent))}%`
    },
    queueToneClass(row) {
      if (!this.hasQueueCapacity(row)) {
        return ''
      }
      const size = row.queueSize || 0
      if (size >= row.queueCapacity) {
        return 'is-danger'
      }
      if (size >= row.queueCapacity * 0.8) {
        return 'is-warning'
      }
      return ''
    },
  },
}
</script>

<style lang="less" scoped>
.pool-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pool-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
}

.summary-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-size: 12px;
  line-height: 1.4;

  &__label {
    color: var(--wd-text-3);
  }

  b {
    color: var(--wd-text-1);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  &.is-danger {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);

    .summary-chip__label,
    b {
      color: var(--wd-danger);
    }
  }
}

.pool-collect-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  font-size: 11.5px;
  color: var(--wd-text-3);

  i {
    font-size: 12px;
  }
}

.deadlock-alert {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1px solid var(--wd-danger-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-danger-soft);
  color: var(--wd-danger);
  font-size: 12px;

  i {
    font-size: 14px;
  }
}

.pool-table {
  ::v-deep th.el-table__cell {
    background: var(--wd-surface-2);
  }
}

.pool-name {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  color: var(--wd-text-1);
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}

.pool-tag {
  display: inline-block;
  margin-left: 5px;
  padding: 0 5px;
  border: 1px solid var(--wd-info-border);
  border-radius: 4px;
  background: var(--wd-info-soft);
  color: var(--wd-info);
  font-size: 10.5px;
  line-height: 16px;
  white-space: nowrap;
  vertical-align: bottom;

  &.is-muted {
    border-color: var(--wd-border);
    background: var(--wd-surface-2);
    color: var(--wd-text-3);
  }
}

.state-pill {
  display: inline-block;
  padding: 0 6px;
  border: 1px solid var(--wd-border);
  border-radius: 999px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;

  &.is-idle {
    border-color: var(--wd-info-border);
    background: var(--wd-info-soft);
    color: var(--wd-info);
  }

  &.is-healthy {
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
  &.is-rejecting {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }
}

.press-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.press-text {
  flex-shrink: 0;
  min-width: 36px;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--wd-text-1);
  text-align: right;

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-danger {
    color: var(--wd-danger);
  }
}

.mini-bar {
  flex: 1;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--wd-surface-3);

  span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--wd-brand), var(--wd-brand-cyan));

    &.is-warning {
      background: var(--wd-warning);
    }

    &.is-danger {
      background: var(--wd-danger);
    }
  }

  &.thin {
    margin-top: 5px;
  }
}

.cell-main {
  display: block;
  color: var(--wd-text-1);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.45;

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-danger {
    color: var(--wd-danger);
  }
}

.cell-sub {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--wd-text-3);
  font-size: 11px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-danger-text {
  color: var(--wd-danger);
  font-weight: 600;
}

.is-warning-text {
  color: var(--wd-warning);
  font-weight: 600;
}

.pool-foot-tip {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--wd-text-3);

  i {
    flex-shrink: 0;
    margin-top: 2px;
  }
}

.empty-tip {
  padding: 28px 16px;
  text-align: center;
  color: var(--wd-text-3);
  font-size: 13px;
}
</style>
