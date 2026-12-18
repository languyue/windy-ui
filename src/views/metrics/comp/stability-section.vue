<template>
  <div v-loading="loading" class="metric-grid">
    <data-card
      class="span-2"
      title="部署频率与变更失败率"
      :subtitle="deploySubtitle"
    >
      <metric-chart
        :option="deployOption"
        :empty="!loading && !data"
        height="300px"
      />
    </data-card>

    <data-card title="研发健康度" subtitle="需求、缺陷完成与逾期综合评估">
      <div class="health-wrap">
        <div class="health-gauge">
          <metric-chart
            :option="gaugeOption"
            :empty="!loading && !data"
            height="170px"
          />
          <div v-if="health" class="health-center">
            <strong class="health-score">{{ health.score }}</strong>
            <span class="health-level" :class="`is-${health.key}`">
              {{ health.text }}
            </span>
          </div>
        </div>

        <div v-if="composition.length" class="health-list">
          <div v-for="item in composition" :key="item.key" class="health-row">
            <div class="health-row__head">
              <span class="health-row__name">{{ item.name }}</span>
              <b class="health-row__value">
                {{ item.value }}<em>{{ item.unit }}</em>
              </b>
            </div>
            <div class="health-row__track">
              <span
                class="health-row__bar"
                :style="{ width: item.width, background: item.color }"
              ></span>
            </div>
          </div>
        </div>
        <div
          v-else
          class="metric-empty metric-empty--slim"
          :class="{ 'is-loading': loading }"
        >
          {{ loading ? '' : '暂无数据' }}
        </div>
      </div>
    </data-card>
  </div>
</template>

<script>
import DataCard from '../../../components/data-card.vue'
import MetricChart from './metric-chart.vue'
import { chartTheme, axisStyle, BAR_RADIUS } from './metric-theme'

const COMPOSE_COLOR = {
  demandComplete: 'brand',
  bugComplete: 'success',
  overdue: 'warning',
}

export default {
  name: 'StabilitySection',
  components: { DataCard, MetricChart },
  props: {
    data: { type: Object, default: null },
    loading: { type: Boolean, default: false },
  },
  computed: {
    theme() {
      return chartTheme()
    },
    deploySubtitle() {
      const summary = this.data && this.data.summary
      if (!summary) return '成功 / 失败部署与变更失败率'
      return `周期内共 ${summary.total} 次部署 · 失败 ${summary.failed} 次`
    },
    health() {
      if (!this.data || !this.data.health) return null
      const score = this.data.health.score
      let key = 'success'
      let text = '健康'
      if (score < 25) {
        key = 'danger'
        text = '低效'
      } else if (score < 50) {
        key = 'warning'
        text = '阻塞'
      } else if (score < 75) {
        key = 'cyan'
        text = '正常'
      }
      return { score, key, text }
    },
    composition() {
      if (!this.data || !this.data.health) return []
      const t = this.theme
      return (this.data.health.composition || []).map((item) => ({
        ...item,
        color: t[COMPOSE_COLOR[item.key]] || t.info,
        width: `${Math.min(100, Math.max(0, item.value))}%`,
      }))
    },
    deployOption() {
      if (!this.data) return null
      const t = this.theme
      const { buckets, success = [], failed = [], failureRate = [] } =
        this.data.deployTrend
      const axis = axisStyle(t)
      const unitMap = {
        成功部署: ' 次',
        失败部署: ' 次',
        变更失败率: '%',
      }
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
            name: '次',
            nameTextStyle: { color: t.text, fontSize: 11 },
            ...axisStyle(t, { grid: true }),
          },
          {
            type: 'value',
            name: '%',
            nameTextStyle: { color: t.text, fontSize: 11 },
            ...axisStyle(t),
          },
        ],
        series: [
          {
            name: '成功部署',
            type: 'bar',
            stack: 'deploy',
            barMaxWidth: 24,
            itemStyle: { color: t.success },
            data: success,
          },
          {
            name: '失败部署',
            type: 'bar',
            stack: 'deploy',
            barMaxWidth: 24,
            itemStyle: { color: t.danger, borderRadius: BAR_RADIUS },
            data: failed,
          },
          {
            name: '变更失败率',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: { width: 2.5, color: t.warning },
            itemStyle: { color: t.warning },
            data: failureRate,
          },
        ],
      }
    },
    gaugeOption() {
      if (!this.data || !this.health) return null
      const t = this.theme
      const color = t[this.health.key] || t.brand
      return {
        series: [
          {
            type: 'gauge',
            startAngle: 205,
            endAngle: -25,
            min: 0,
            max: 100,
            center: ['50%', '68%'],
            radius: '104%',
            axisLine: {
              lineStyle: { width: 12, color: [[1, t.border]] },
            },
            progress: {
              show: true,
              width: 12,
              roundCap: true,
              itemStyle: { color },
            },
            pointer: { show: false },
            axisTick: { show: false },
            splitLine: { show: false },
            axisLabel: { show: false },
            detail: { show: false },
            title: { show: false },
            data: [{ value: this.health.score }],
          },
        ],
      }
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

.health-wrap {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.health-gauge {
  position: relative;
}

.health-center {
  position: absolute;
  top: 68%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  pointer-events: none;
}

.health-score {
  font-size: 30px;
  font-weight: 600;
  line-height: 1.05;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;
}

.health-level {
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;

  &.is-success {
    color: var(--wd-success);
    background: var(--wd-success-soft);
  }

  &.is-cyan {
    color: var(--wd-brand-cyan);
    background: var(--wd-brand-cyan-soft);
  }

  &.is-warning {
    color: var(--wd-warning);
    background: var(--wd-warning-soft);
  }

  &.is-danger {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }
}

.health-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.health-row__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.health-row__name {
  font-size: 12px;
  color: var(--wd-text-2);
}

.health-row__value {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  em {
    margin-left: 1px;
    font-style: normal;
    font-weight: 400;
    color: var(--wd-text-3);
  }
}

.health-row__track {
  height: 6px;
  border-radius: 999px;
  background: var(--wd-surface-2);
  overflow: hidden;
}

.health-row__bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.4s ease;
}

.metric-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--wd-text-3);
}

.metric-empty--slim {
  min-height: 40px;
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
