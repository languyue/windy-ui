<template>
  <div v-loading="loading" class="metric-grid">
    <data-card
      class="span-2"
      title="缺陷新增 / 关闭趋势"
      subtitle="新增、关闭与未关闭存量（个）"
    >
      <metric-chart
        :option="bugOption"
        :empty="!loading && !data"
        height="300px"
      />
    </data-card>

    <data-card title="交付质量指标" subtitle="周期内缺陷流转质量">
      <div v-if="metrics.length" class="qm-list">
        <div v-for="item in metrics" :key="item.key" class="qm-row" :title="item.hint">
          <div class="qm-row__main">
            <span class="qm-row__label">{{ item.label }}</span>
            <span class="qm-row__hint">{{ item.hint }}</span>
          </div>
          <div class="qm-row__side">
            <span class="qm-row__value">
              {{ item.value }}<em>{{ item.unit }}</em>
            </span>
            <span class="qm-delta" :class="deltaClass(item)">
              <i
                v-if="item.delta"
                :class="item.delta > 0 ? 'el-icon-caret-top' : 'el-icon-caret-bottom'"
              ></i>
              {{ deltaText(item.delta) }}
            </span>
          </div>
        </div>
      </div>
      <div v-else class="metric-empty" :class="{ 'is-loading': loading }">
        {{ loading ? '' : '暂无数据' }}
      </div>
    </data-card>

    <data-card
      class="span-3"
      title="缺陷发现环境分布"
      subtitle="按缺陷首次发现环境统计"
    >
      <div v-if="envItems.length" class="env-wrap">
        <div class="env-bar">
          <span
            v-for="env in envItems"
            :key="env.name"
            class="env-bar__seg"
            :style="{ width: env.width, background: env.color }"
            :title="`${env.name}：${env.value} 个（${env.percent}%）`"
          ></span>
        </div>
        <div class="env-legend">
          <div v-for="env in envItems" :key="env.name" class="env-legend__item">
            <span class="env-legend__dot" :style="{ background: env.color }"></span>
            <span class="env-legend__name">{{ env.name }}</span>
            <span class="env-legend__value">{{ env.value }} 个</span>
            <span class="env-legend__pct">{{ env.percent }}%</span>
          </div>
        </div>
      </div>
      <div v-else class="metric-empty metric-empty--slim" :class="{ 'is-loading': loading }">
        {{ loading ? '' : '暂无数据' }}
      </div>
    </data-card>
  </div>
</template>

<script>
import DataCard from '../../../components/data-card.vue'
import MetricChart from './metric-chart.vue'
import { chartTheme, axisStyle, BAR_RADIUS } from './metric-theme'

const ENV_COLOR = {
  生产: 'danger',
  预发: 'warning',
  测试: 'brand',
  开发: 'info',
}

export default {
  name: 'QualitySection',
  components: { DataCard, MetricChart },
  props: {
    data: { type: Object, default: null },
    loading: { type: Boolean, default: false },
  },
  computed: {
    theme() {
      return chartTheme()
    },
    metrics() {
      return (this.data && this.data.metrics) || []
    },
    envItems() {
      const list = (this.data && this.data.envDistribution) || []
      const total = list.reduce((sum, item) => sum + item.value, 0)
      if (!total) return []
      const t = this.theme
      return list.map((item) => {
        const percent = Math.round((item.value / total) * 100)
        return {
          ...item,
          color: t[ENV_COLOR[item.name]] || t.info,
          percent,
          width: `${percent}%`,
        }
      })
    },
    bugOption() {
      if (!this.data) return null
      const t = this.theme
      const { buckets, newBugs = [], closedBugs = [], openBugs = [] } =
        this.data.bugTrend
      const axis = axisStyle(t)
      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          valueFormatter: (value) => `${value} 个`,
        },
        legend: {
          top: 0,
          right: 0,
          icon: 'roundRect',
          itemWidth: 10,
          itemHeight: 10,
        },
        grid: { left: 8, right: 12, top: 40, bottom: 4, containLabel: true },
        xAxis: {
          type: 'category',
          data: buckets,
          ...axis,
          axisLabel: {
            ...axis.axisLabel,
            rotate: buckets.length > 8 ? 35 : 0,
          },
        },
        yAxis: {
          type: 'value',
          name: '个',
          nameTextStyle: { color: t.text, fontSize: 11 },
          ...axisStyle(t, { grid: true }),
        },
        series: [
          {
            name: '新增缺陷',
            type: 'bar',
            barMaxWidth: 20,
            itemStyle: { color: t.danger, borderRadius: BAR_RADIUS },
            data: newBugs,
          },
          {
            name: '关闭缺陷',
            type: 'bar',
            barMaxWidth: 20,
            itemStyle: { color: t.success, borderRadius: BAR_RADIUS },
            data: closedBugs,
          },
          {
            name: '未关闭存量',
            type: 'line',
            smooth: true,
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: { width: 2.5, color: t.warning },
            itemStyle: { color: t.warning },
            data: openBugs,
          },
        ],
      }
    },
  },
  methods: {
    deltaText(delta) {
      if (delta === null || delta === undefined) return '—'
      const pct = Math.round(delta * 100)
      if (pct === 0) return '0%'
      return `${pct > 0 ? '+' : ''}${pct}%`
    },
    deltaClass(item) {
      if (!item.delta) return 'is-flat'
      const good = item.goodWhen === 'up' ? item.delta > 0 : item.delta < 0
      return good ? 'is-good' : 'is-bad'
    },
  },
}
</script>

<style lang="less" scoped>
.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--wd-s4);
}

.span-2 {
  grid-column: span 2;
}

.span-3 {
  grid-column: span 3;
}

.qm-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.qm-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  border: 1px solid transparent;
  transition: border-color 0.2s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }
}

.qm-row__main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.qm-row__label {
  font-size: 13px;
  color: var(--wd-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qm-row__hint {
  font-size: 11px;
  color: var(--wd-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qm-row__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex-shrink: 0;
}

.qm-row__value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  em {
    margin-left: 2px;
    font-style: normal;
    font-size: 11px;
    font-weight: 400;
    color: var(--wd-text-3);
  }
}

.qm-delta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;

  i {
    font-size: 10px;
  }

  &.is-good {
    color: var(--wd-success);
    background: var(--wd-success-soft);
  }

  &.is-bad {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }

  &.is-flat {
    color: var(--wd-text-3);
    background: var(--wd-info-soft);
  }
}

.env-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.env-bar {
  display: flex;
  height: 12px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--wd-surface-2);
  gap: 2px;
}

.env-bar__seg {
  display: block;
  height: 100%;
  min-width: 2px;
  transition: width 0.4s ease;
}

.env-legend {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.env-legend__item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-size: 12px;
}

.env-legend__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.env-legend__name {
  color: var(--wd-text-2);
}

.env-legend__value {
  margin-left: auto;
  color: var(--wd-text-1);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.env-legend__pct {
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
}

.metric-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 260px;
  font-size: 13px;
  color: var(--wd-text-3);

  &.is-loading {
    min-height: 260px;
  }
}

.metric-empty--slim {
  min-height: 60px;

  &.is-loading {
    min-height: 60px;
  }
}

@media (max-width: 1200px) {
  .metric-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .span-2,
  .span-3 {
    grid-column: auto;
  }

  .env-legend {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
