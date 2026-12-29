<template>
  <div class="gc-detail">
    <template v-if="rows.length">
      <div class="gc-summary">
        <div class="gc-stat">
          <span class="gc-stat__label">累计收集次数</span>
          <b class="gc-stat__value">{{ totalCount }}</b>
        </div>
        <div class="gc-stat">
          <span class="gc-stat__label">累计耗时</span>
          <b class="gc-stat__value">{{ totalTimeText }}</b>
        </div>
        <div class="gc-stat">
          <span class="gc-stat__label">收集器数量</span>
          <b class="gc-stat__value">{{ rows.length }}</b>
        </div>
      </div>
      <el-table :data="rows" size="mini" class="gc-table">
        <el-table-column
          label="收集器"
          prop="collector"
          min-width="170"
        ></el-table-column>
        <el-table-column label="收集次数" width="96" align="right">
          <template slot-scope="scope">{{ scope.row.collectCount }}</template>
        </el-table-column>
        <el-table-column label="累计耗时" width="110" align="right">
          <template slot-scope="scope">{{ scope.row.timeText }}</template>
        </el-table-column>
        <el-table-column label="近5分钟频次" width="104" align="right">
          <template slot-scope="scope">
            <span :class="{ 'is-warning-text': scope.row.recentCount >= 3 }">
              {{ scope.row.recentCountText }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="近5分钟耗时/分" width="118" align="right">
          <template slot-scope="scope">{{ scope.row.recentTimeText }}</template>
        </el-table-column>
        <el-table-column label="耗时占比" min-width="130">
          <template slot-scope="scope">
            <div class="gc-ratio">
              <div class="gc-ratio__bar">
                <span :style="{ width: scope.row.ratio + '%' }"></span>
              </div>
              <span class="gc-ratio__text">{{ scope.row.ratio }}%</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <p class="gc-tip">
        <i class="el-icon-info"></i>
        GC 次数与耗时为 JVM 启动以来的累计值；“近5分钟”列为服务端换算的每分钟增量，
        用于判断是否变频繁。
      </p>
    </template>
    <div v-else class="empty-tip">该实例未上报垃圾回收数据</div>
  </div>
</template>

<script>
import { formatMillis, gcdSummary, parseMillis } from '../../../lib/monitor'

export default {
  name: 'GcDetail',
  props: {
    histories: {
      type: Array,
      default: () => [],
    },
  },
  computed: {
    rows() {
      const list = Array.isArray(this.histories) ? this.histories : []
      const items = []
      let totalMillis = 0
      list.forEach((item) => {
        if (!item) {
          return
        }
        const timeMs = parseMillis(item.collectTime)
        totalMillis += timeMs
        const count = Number(item.collectCount)
        const recentCount = Number(item.recentCountPerMin)
        const recentTime = Number(item.recentTimeMsPerMin)
        const hasRecent =
          typeof item.recentCountPerMin === 'number' ||
          typeof item.recentTimeMsPerMin === 'number'
        items.push({
          collector: item.collector || '未知收集器',
          collectCount: isNaN(count) || count < 0 ? 0 : count,
          timeMs,
          timeText: formatMillis(timeMs),
          recentCount: isNaN(recentCount) || recentCount < 0 ? 0 : recentCount,
          recentCountText: hasRecent
            ? `${isNaN(recentCount) || recentCount < 0 ? 0 : recentCount} 次/分`
            : '—',
          recentTimeText: hasRecent
            ? formatMillis(isNaN(recentTime) || recentTime < 0 ? 0 : recentTime)
            : '—',
        })
      })
      return items.map((item) =>
        Object.assign({}, item, {
          ratio:
            totalMillis > 0 ? Math.round((item.timeMs * 100) / totalMillis) : 0,
        })
      )
    },
    summary() {
      return gcdSummary(this.histories)
    },
    totalCount() {
      return this.summary.count
    },
    totalTimeText() {
      return this.summary.totalText
    },
  },
}
</script>

<style lang="less" scoped>
.gc-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gc-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.gc-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);

  &__label {
    font-size: 11.5px;
    color: var(--wd-text-3);
  }

  &__value {
    font-size: 16px;
    font-weight: 600;
    color: var(--wd-text-1);
    font-variant-numeric: tabular-nums;
  }
}

.gc-table {
  ::v-deep th.el-table__cell {
    background: var(--wd-surface-2);
  }
}

.gc-ratio {
  display: flex;
  align-items: center;
  gap: 8px;
}

.gc-ratio__bar {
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
  }
}

.gc-ratio__text {
  width: 34px;
  font-size: 11.5px;
  color: var(--wd-text-2);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.gc-tip {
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

.is-warning-text {
  color: var(--wd-warning);
  font-weight: 600;
}

.empty-tip {
  padding: 28px 16px;
  text-align: center;
  color: var(--wd-text-3);
  font-size: 13px;
}
</style>
