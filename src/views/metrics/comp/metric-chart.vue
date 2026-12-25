<template>
  <div ref="root" class="metric-chart" :style="{ height }">
    <div ref="canvas" class="metric-chart__canvas"></div>
    <div v-if="empty" class="metric-chart__empty">
      <i class="el-icon-data-line"></i>
      <span>{{ emptyText }}</span>
    </div>
  </div>
</template>

<script>
import * as echarts from 'echarts'
import { chartTheme } from './metric-theme'

export default {
  name: 'MetricChart',
  props: {
    option: { type: Object, default: null },
    height: { type: String, default: '300px' },
    empty: { type: Boolean, default: false },
    emptyText: { type: String, default: '暂无数据' },
  },
  computed: {
    // 统一注入主题色、tooltip 与图例的文字色，页面只需要关心业务配置
    themedOption() {
      const t = chartTheme()
      const option = this.option || {}
      const tooltip = option.tooltip || {}
      const legend = option.legend || {}
      return {
        color: t.palette,
        animationDuration: 600,
        ...option,
        tooltip: {
          backgroundColor: t.surface,
          borderColor: t.border,
          borderWidth: 1,
          padding: [8, 12],
          ...tooltip,
          textStyle: {
            color: t.textStrong,
            fontSize: 12,
            ...(tooltip.textStyle || {}),
          },
          extraCssText: 'border-radius: 10px; box-shadow: var(--wd-shadow-pop);',
        },
        legend: {
          ...legend,
          textStyle: {
            color: t.text,
            fontSize: 12,
            ...(legend.textStyle || {}),
          },
        },
      }
    },
  },
  watch: {
    themedOption: {
      handler() {
        this.render()
      },
      deep: true,
    },
    empty() {
      this.render()
    },
  },
  mounted() {
    this.chart = echarts.init(this.$refs.canvas)
    this.render()
    // 侧边栏收起等布局变化不会触发 window.resize，优先用 ResizeObserver
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        if (this.resizeRaf) return
        this.resizeRaf = requestAnimationFrame(() => {
          this.resizeRaf = null
          if (this.chart) this.chart.resize()
        })
      })
      this.observer.observe(this.$refs.root)
    } else {
      this.onResize = () => {
        if (this.chart) this.chart.resize()
      }
      window.addEventListener('resize', this.onResize)
    }
  },
  beforeDestroy() {
    if (this.observer) this.observer.disconnect()
    if (this.resizeRaf) cancelAnimationFrame(this.resizeRaf)
    if (this.onResize) window.removeEventListener('resize', this.onResize)
    if (this.chart) {
      this.chart.dispose()
      this.chart = null
    }
  },
  methods: {
    render() {
      if (!this.chart) return
      if (this.empty || !this.option) {
        this.chart.clear()
        return
      }
      this.chart.setOption(this.themedOption, true)
    },
  },
}
</script>

<style lang="less" scoped>
.metric-chart {
  position: relative;
  width: 100%;
}

.metric-chart__canvas {
  width: 100%;
  height: 100%;
}

.metric-chart__empty {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--wd-text-3);
  font-size: 13px;
  pointer-events: none;

  i {
    font-size: 28px;
    opacity: 0.45;
  }
}
</style>
