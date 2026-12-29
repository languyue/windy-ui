<template>
  <div v-loading="loading" class="metric-grid">
    <data-card
      class="span-2"
      title="需求交付周期分解"
      subtitle="各阶段平均耗时（天）"
    >
      <metric-chart
        :option="cycleOption"
        :empty="!loading && !data"
        height="300px"
      />
    </data-card>

    <data-card title="在途需求分布" subtitle="当前未完成需求的状态构成">
      <div class="donut-wrap">
        <metric-chart
          :option="wipOption"
          :empty="!loading && !data"
          height="290px"
        />
        <div v-if="wipTotal" class="donut-center">
          <strong>{{ wipTotal }}</strong>
          <span>在途需求</span>
        </div>
      </div>
    </data-card>

    <data-card
      class="span-2"
      title="吞吐量与前置时间趋势"
      subtitle="吞吐量（个）· 前置时间 / 交付周期（天）"
    >
      <metric-chart
        :option="flowOption"
        :empty="!loading && !data"
        height="300px"
      />
    </data-card>

    <data-card title="需求价值类型排名" subtitle="按需求数量排序">
      <div v-if="demandTypes.length" class="rank-list">
        <div v-for="(item, index) in demandTypes" :key="item.name" class="rank-row">
          <span class="rank-row__idx" :class="{ 'is-top': index < 3 }">
            {{ index + 1 }}
          </span>
          <div class="rank-row__main">
            <div class="rank-row__head">
              <span class="rank-row__name" :title="item.name">{{ item.name }}</span>
              <span class="rank-row__value">
                {{ item.count }} 个<em>· 工作量 {{ item.workload }}</em>
              </span>
            </div>
            <div class="rank-row__track">
              <span
                class="rank-row__bar"
                :style="{ width: barWidth(item.count) }"
              ></span>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="metric-empty" :class="{ 'is-loading': loading }">
        {{ loading ? '' : '暂无数据' }}
      </div>
    </data-card>
  </div>
</template>

<script>
import DataCard from '../../../components/data-card.vue'
import MetricChart from './metric-chart.vue'
import { chartTheme, axisStyle, BAR_RADIUS } from './metric-theme'

const PHASE_COLOR = {
  wait: 'info',
  accept: 'warning',
  dev: 'brand',
  verify: 'cyan',
}

const WIP_COLOR = {
  notHandle: 'info',
  accepted: 'warning',
  working: 'brand',
  waitTest: 'cyan',
  acceptFailed: 'danger',
}

export default {
  name: 'DeliverySection',
  components: { DataCard, MetricChart },
  props: {
    data: { type: Object, default: null },
    loading: { type: Boolean, default: false },
  },
  computed: {
    theme() {
      return chartTheme()
    },
    wipTotal() {
      return this.data && this.data.wipStatus ? this.data.wipStatus.total : 0
    },
    demandTypes() {
      return (this.data && this.data.demandTypes) || []
    },
    maxCount() {
      return Math.max(1, ...this.demandTypes.map((item) => item.count))
    },
    cycleOption() {
      if (!this.data) return null
      const t = this.theme
      const { buckets, phases } = this.data.cycleBreakdown
      const axis = axisStyle(t)
      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          valueFormatter: (value) => `${value} 天`,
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
          name: '天',
          nameTextStyle: { color: t.text, fontSize: 11 },
          ...axisStyle(t, { grid: true }),
        },
        series: phases.map((phase, index) => ({
          name: phase.name,
          type: 'bar',
          stack: 'cycle',
          barMaxWidth: 26,
          itemStyle: {
            color: t[PHASE_COLOR[phase.key]] || t.brand,
            borderRadius: index === phases.length - 1 ? BAR_RADIUS : 0,
          },
          emphasis: { focus: 'series' },
          data: phase.data,
        })),
      }
    },
    wipOption() {
      if (!this.data) return null
      const t = this.theme
      const { items } = this.data.wipStatus
      return {
        tooltip: {
          trigger: 'item',
          formatter: '{b}：{c} 个（{d}%）',
        },
        legend: {
          bottom: 0,
          left: 'center',
          icon: 'circle',
          itemWidth: 8,
          itemHeight: 8,
          itemGap: 14,
        },
        series: [
          {
            name: '在途需求',
            type: 'pie',
            radius: ['58%', '78%'],
            center: ['50%', '43%'],
            label: { show: false },
            labelLine: { show: false },
            itemStyle: {
              borderColor: t.surface,
              borderWidth: 2,
              borderRadius: 4,
            },
            emphasis: { scale: true, scaleSize: 4 },
            data: items.map((item) => ({
              name: item.name,
              value: item.value,
              itemStyle: { color: t[WIP_COLOR[item.key]] || t.brand },
            })),
          },
        ],
      }
    },
    flowOption() {
      if (!this.data) return null
      const t = this.theme
      const { buckets, series } = this.data.flowTrend
      const byKey = {}
      const unitMap = {}
      series.forEach((item) => {
        byKey[item.key] = item
        unitMap[item.name] = item.unit
      })
      const throughput = byKey.throughput || { name: '吞吐量', data: [] }
      const leadTime = byKey.leadTime || { name: '前置时间', data: [] }
      const cycleTime = byKey.cycleTime || { name: '交付周期', data: [] }
      const axis = axisStyle(t)
      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (params) => {
            const head = params.length ? params[0].axisValue : ''
            const lines = params.map(
              (p) => `${p.marker}${p.seriesName}：${p.value}${unitMap[p.seriesName] || ''}`
            )
            return [head].concat(lines).join('<br/>')
          },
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
        yAxis: [
          {
            type: 'value',
            name: '个',
            nameTextStyle: { color: t.text, fontSize: 11 },
            ...axisStyle(t, { grid: true }),
          },
          {
            type: 'value',
            name: '天',
            nameTextStyle: { color: t.text, fontSize: 11 },
            ...axisStyle(t),
          },
        ],
        series: [
          {
            name: throughput.name,
            type: 'bar',
            yAxisIndex: 0,
            barMaxWidth: 24,
            itemStyle: { color: t.brand, borderRadius: BAR_RADIUS },
            data: throughput.data,
          },
          {
            name: leadTime.name,
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: { width: 2.5, color: t.cyan },
            itemStyle: { color: t.cyan },
            data: leadTime.data,
          },
          {
            name: cycleTime.name,
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: { width: 2.5, color: t.warning },
            itemStyle: { color: t.warning },
            data: cycleTime.data,
          },
        ],
      }
    },
  },
  methods: {
    barWidth(count) {
      return `${Math.max(4, Math.round((count / this.maxCount) * 100))}%`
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

.donut-wrap {
  position: relative;
}

.donut-center {
  position: absolute;
  top: 43%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  pointer-events: none;

  strong {
    font-size: 26px;
    font-weight: 600;
    line-height: 1.1;
    color: var(--wd-text-1);
    font-variant-numeric: tabular-nums;
  }

  span {
    font-size: 11px;
    color: var(--wd-text-3);
  }
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 2px;
}

.rank-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.rank-row__idx {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-3);
  background: var(--wd-surface-2);

  &.is-top {
    color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }
}

.rank-row__main {
  flex: 1;
  min-width: 0;
}

.rank-row__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.rank-row__name {
  font-size: 13px;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-row__value {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  em {
    margin-left: 4px;
    font-style: normal;
    font-weight: 400;
    color: var(--wd-text-3);
  }
}

.rank-row__track {
  height: 6px;
  border-radius: 999px;
  background: var(--wd-surface-2);
  overflow: hidden;
}

.rank-row__bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--wd-brand), var(--wd-brand-cyan));
  transition: width 0.4s ease;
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

@media (max-width: 1200px) {
  .metric-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .span-2 {
    grid-column: auto;
  }
}
</style>
