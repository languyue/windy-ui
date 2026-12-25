<template>
  <div class="sparkline" :class="tone">
    <svg
      class="sparkline__svg"
      :viewBox="`0 0 ${width} ${height}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        v-if="hasArea"
        class="sparkline__area"
        :points="areaPoints"
      ></polygon>
      <polyline
        v-if="hasLine"
        class="sparkline__line"
        :points="linePoints"
        vector-effect="non-scaling-stroke"
      ></polyline>
    </svg>
    <span v-if="!hasLine" class="sparkline__empty">{{ emptyText }}</span>
  </div>
</template>

<script>
// 轻量趋势图：只负责把一组 0~max 的点画成折线 + 面积，不做坐标轴与交互。
// 数据来自页面本地采样（见 monitor.vue 的 trendMap），刷新即追加一个点。
export default {
  name: 'Sparkline',
  props: {
    points: {
      type: Array,
      default: () => [],
    },
    // 刻度上限：使用率类固定 0~100
    max: {
      type: Number,
      default: 100,
    },
    tone: {
      type: String,
      default: '',
    },
    emptyText: {
      type: String,
      default: '趋势采集中',
    },
  },
  data() {
    return {
      width: 100,
      height: 28,
    }
  },
  computed: {
    coords() {
      const list = Array.isArray(this.points) ? this.points : []
      const values = []
      list.forEach((item) => {
        const num = Number(item)
        if (!isNaN(num)) {
          values.push(Math.max(0, Math.min(this.max, num)))
        }
      })
      const count = values.length
      if (!count) {
        return []
      }
      const pad = 2
      const innerHeight = this.height - pad * 2
      return values.map((value, index) => {
        const x = count === 1 ? this.width / 2 : (index / (count - 1)) * this.width
        const y = pad + innerHeight - (value / this.max) * innerHeight
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
    },
    hasLine() {
      return this.coords.length >= 2
    },
    hasArea() {
      return this.coords.length >= 2
    },
    linePoints() {
      return this.coords.join(' ')
    },
    areaPoints() {
      if (!this.hasArea) {
        return ''
      }
      const first = this.coords[0].split(',')[0]
      const last = this.coords[this.coords.length - 1].split(',')[0]
      return `${this.linePoints} ${last},${this.height} ${first},${this.height}`
    },
  },
}
</script>

<style lang="less" scoped>
.sparkline {
  position: relative;
  width: 100%;
  height: 28px;
  color: var(--wd-brand);
}

.sparkline__svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.sparkline__line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.sparkline__area {
  fill: currentColor;
  opacity: 0.12;
  stroke: none;
}

.sparkline__empty {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10.5px;
  color: var(--wd-text-3);
}

.sparkline.is-warning {
  color: var(--wd-warning);
}

.sparkline.is-danger {
  color: var(--wd-danger);
}

.sparkline.is-idle {
  color: var(--wd-info);
}

.sparkline.is-normal {
  color: var(--wd-success);
}
</style>
