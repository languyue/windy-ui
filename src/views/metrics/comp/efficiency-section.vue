<template>
  <div v-loading="loading" class="metric-grid">
    <data-card
      class="span-2"
      title="流水线运行效率"
      subtitle="运行次数（次）· 平均耗时（分钟）"
    >
      <metric-chart
        :option="pipelineOption"
        :empty="!loading && !data"
        height="300px"
      />
    </data-card>

    <data-card title="阶段平均耗时" subtitle="开发 / 预发 / 生产环境部署耗时">
      <div v-if="stages.length" class="stage-list">
        <div v-for="item in stages" :key="item.key" class="stage-row">
          <div class="stage-row__head">
            <span class="stage-row__dot" :style="{ background: item.color }"></span>
            <span class="stage-row__name">{{ item.name }}</span>
            <b class="stage-row__value">
              {{ item.value }}<em>{{ item.unit }}</em>
            </b>
          </div>
          <div class="stage-row__track">
            <span
              class="stage-row__bar"
              :style="{ width: item.width, background: item.color }"
            ></span>
          </div>
        </div>
      </div>
      <div v-else class="metric-empty" :class="{ 'is-loading': loading }">
        {{ loading ? '' : '暂无数据' }}
      </div>
    </data-card>

    <data-card class="span-3" title="失败 Top 节点" subtitle="按失败次数排序">
      <div v-if="failureNodes.length" class="fn-grid">
        <div v-for="(node, index) in failureNodes" :key="node.name" class="fn-tile">
          <div class="fn-tile__head">
            <span class="fn-tile__rank" :class="{ 'is-top': index === 0 }">
              {{ index + 1 }}
            </span>
            <span class="fn-tile__name" :title="node.name">{{ node.name }}</span>
            <span class="fn-tile__count">{{ node.count }} 次</span>
          </div>
          <div class="fn-tile__track">
            <span class="fn-tile__bar" :style="{ width: node.width }"></span>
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
    </data-card>
  </div>
</template>

<script>
import DataCard from '../../../components/data-card.vue'
import MetricChart from './metric-chart.vue'
import { chartTheme, axisStyle, BAR_RADIUS } from './metric-theme'

const STAGE_COLOR = {
  dev: 'stageDev',
  staging: 'stageStaging',
  prod: 'stageProd',
}

export default {
  name: 'EfficiencySection',
  components: { DataCard, MetricChart },
  props: {
    data: { type: Object, default: null },
    loading: { type: Boolean, default: false },
  },
  computed: {
    theme() {
      return chartTheme()
    },
    stages() {
      const list = (this.data && this.data.stages) || []
      if (!list.length) return []
      const t = this.theme
      const max = Math.max(1, ...list.map((item) => item.value))
      return list.map((item) => ({
        ...item,
        color: t[STAGE_COLOR[item.key]] || t.brand,
        width: `${Math.max(4, Math.round((item.value / max) * 100))}%`,
      }))
    },
    failureNodes() {
      const list = (this.data && this.data.failureNodes) || []
      if (!list.length) return []
      const max = Math.max(1, ...list.map((item) => item.count))
      return list.map((item) => ({
        ...item,
        width: `${Math.max(6, Math.round((item.count / max) * 100))}%`,
      }))
    },
    pipelineOption() {
      if (!this.data) return null
      const t = this.theme
      const { buckets, success = [], failed = [], avgDuration = [] } =
        this.data.pipelineTrend
      const axis = axisStyle(t)
      const unitMap = {
        成功: ' 次',
        失败: ' 次',
        平均耗时: ' 分钟',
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
            name: '分钟',
            nameTextStyle: { color: t.text, fontSize: 11 },
            ...axisStyle(t),
          },
        ],
        series: [
          {
            name: '成功',
            type: 'bar',
            stack: 'pipeline',
            barMaxWidth: 24,
            itemStyle: { color: t.success },
            data: success,
          },
          {
            name: '失败',
            type: 'bar',
            stack: 'pipeline',
            barMaxWidth: 24,
            itemStyle: { color: t.danger, borderRadius: BAR_RADIUS },
            data: failed,
          },
          {
            name: '平均耗时',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: { width: 2.5, color: t.cyan },
            itemStyle: { color: t.cyan },
            data: avgDuration,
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

.span-3 {
  grid-column: span 3;
}

.stage-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-top: 4px;
}

.stage-row__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.stage-row__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.stage-row__name {
  font-size: 13px;
  color: var(--wd-text-2);
}

.stage-row__value {
  margin-left: auto;
  font-size: 15px;
  font-weight: 600;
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

.stage-row__track {
  height: 8px;
  border-radius: 999px;
  background: var(--wd-surface-2);
  overflow: hidden;
}

.stage-row__bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.4s ease;
}

.fn-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.fn-tile {
  padding: 12px 14px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  border: 1px solid transparent;
  transition: border-color 0.2s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }
}

.fn-tile__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.fn-tile__rank {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--wd-text-3);
  background: var(--wd-surface-3);

  &.is-top {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }
}

.fn-tile__name {
  font-size: 13px;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fn-tile__count {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;
}

.fn-tile__track {
  height: 6px;
  border-radius: 999px;
  background: var(--wd-surface-3);
  overflow: hidden;
}

.fn-tile__bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--wd-danger), var(--wd-warning));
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

  .fn-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
