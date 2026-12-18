<template>
  <div class="kpi-area">
    <div v-if="abnormalKpis.length" class="kpi-alert" role="alert">
      <span class="kpi-alert__title">
        <i class="el-icon-warning"></i>
        异常指标
        <em>{{ abnormalKpis.length }}</em>
      </span>
      <div class="kpi-alert__list">
        <span v-for="item in abnormalKpis" :key="item.key" class="kpi-alert__item">
          <span class="kpi-alert__name">{{ item.label }}</span>
          <b class="kpi-alert__value">{{ item.value }}{{ item.unit }}</b>
          <span class="kpi-alert__reason">{{ item.abnormalText }}</span>
        </span>
      </div>
    </div>

    <div class="kpi-grid">
      <template v-if="kpis.length">
        <article
          v-for="item in kpis"
          :key="item.key"
          class="kpi-card"
          :class="{ 'is-abnormal': item.abnormal }"
          :title="cardTitle(item)"
        >
          <div class="kpi-card__head">
            <span class="kpi-card__label">
              <i v-if="item.abnormal" class="el-icon-warning"></i>
              <span class="kpi-card__label-text">{{ item.label }}</span>
            </span>
            <span class="kpi-card__delta" :class="deltaClass(item)">
              <i
                v-if="item.delta"
                :class="item.delta > 0 ? 'el-icon-caret-top' : 'el-icon-caret-bottom'"
              ></i>
              {{ deltaText(item.delta) }}
            </span>
          </div>

          <div class="kpi-card__value-row">
            <span class="kpi-card__value">{{ item.value }}</span>
            <span class="kpi-card__unit">{{ item.unit }}</span>
          </div>

          <div class="kpi-card__foot">
            <span class="kpi-card__hint">{{ hintText(item) }}</span>
            <svg
              class="kpi-spark"
              :class="deltaClass(item)"
              viewBox="0 0 88 26"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon
                :points="sparkArea(item.trend)"
                fill="currentColor"
                fill-opacity="0.12"
              />
              <polyline
                :points="sparkPoints(item.trend)"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
        </article>
      </template>

      <template v-else-if="loading">
        <article v-for="i in 6" :key="i" class="kpi-card is-placeholder">
          <span class="kpi-skeleton kpi-skeleton--label"></span>
          <span class="kpi-skeleton kpi-skeleton--value"></span>
          <span class="kpi-skeleton kpi-skeleton--hint"></span>
        </article>
      </template>

      <div v-else class="kpi-empty">
        <i class="el-icon-data-line"></i>
        <span>暂无 KPI 数据</span>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'MetricKpiCards',
  props: {
    kpis: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  computed: {
    abnormalKpis() {
      return this.kpis.filter((item) => item.abnormal)
    },
  },
  methods: {
    cardTitle(item) {
      return item.abnormal ? `${item.hint}；${item.abnormalText}` : item.hint
    },
    hintText(item) {
      return item.abnormal ? item.abnormalText : item.extra || item.hint
    },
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
    sparkPoints(trend = []) {
      if (!trend.length) return ''
      const width = 88
      const bottom = 18
      const top = 4
      const min = Math.min(...trend)
      const max = Math.max(...trend)
      const span = max - min || 1
      return trend
        .map((value, index) => {
          const x = trend.length === 1 ? width / 2 : (index * width) / (trend.length - 1)
          const y = bottom - ((value - min) / span) * (bottom - top)
          return `${x.toFixed(1)},${y.toFixed(1)}`
        })
        .join(' ')
    },
    sparkArea(trend = []) {
      const points = this.sparkPoints(trend)
      if (!points) return ''
      return `${points} 88,26 0,26`
    },
  },
}
</script>

<style lang="less" scoped>
.kpi-area {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s3);
}

.kpi-alert {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-danger-soft);
  border: 1px solid var(--wd-danger-border);
}

.kpi-alert__title {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  height: 22px;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-danger);
  white-space: nowrap;

  i {
    font-size: 14px;
  }

  em {
    margin-left: 2px;
    padding: 0 6px;
    border-radius: 999px;
    font-style: normal;
    font-size: 11px;
    line-height: 16px;
    color: var(--wd-on-danger);
    background: var(--wd-danger-solid);
  }
}

.kpi-alert__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.kpi-alert__item {
  display: inline-flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0 6px;
  min-height: 22px;
  max-width: 100%;
  padding: 1px 10px;
  border-radius: 11px;
  background: var(--wd-surface);
  border: 1px solid var(--wd-danger-border);
  font-size: 12px;
  line-height: 20px;
}

.kpi-alert__name {
  color: var(--wd-text-2);
}

.kpi-alert__value {
  font-weight: 600;
  color: var(--wd-danger);
  font-variant-numeric: tabular-nums;
}

.kpi-alert__reason {
  color: var(--wd-text-3);
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: var(--wd-s4);
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px 14px;
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  box-shadow: var(--wd-shadow);
  transition: border-color 0.2s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }

  &.is-abnormal {
    border-color: var(--wd-danger-border);
    box-shadow: inset 2px 0 0 var(--wd-danger), var(--wd-shadow);

    .kpi-card__label {
      color: var(--wd-text-1);
    }

    .kpi-card__value {
      color: var(--wd-danger);
    }

    .kpi-card__hint {
      color: var(--wd-danger);
    }
  }
}

.kpi-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.kpi-card__label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 12px;
  color: var(--wd-text-3);

  i {
    flex-shrink: 0;
    font-size: 13px;
    color: var(--wd-danger);
  }
}

.kpi-card__label-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kpi-card__delta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;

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

.kpi-card__value-row {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.kpi-card__value {
  font-size: 26px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: 0.2px;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;
}

.kpi-card__unit {
  font-size: 12px;
  color: var(--wd-text-3);
}

.kpi-card__foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
  min-height: 26px;
}

.kpi-card__hint {
  font-size: 11px;
  color: var(--wd-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kpi-spark {
  width: 88px;
  height: 26px;
  flex-shrink: 0;

  &.is-good {
    color: var(--wd-success);
  }

  &.is-bad {
    color: var(--wd-danger);
  }

  &.is-flat {
    color: var(--wd-info);
  }
}

.kpi-card.is-placeholder {
  gap: 12px;
}

.kpi-empty {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 0;
  font-size: 13px;
  color: var(--wd-text-3);
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);

  i {
    font-size: 20px;
    opacity: 0.5;
  }
}

.kpi-skeleton {
  display: block;
  border-radius: 6px;
  background: linear-gradient(
    90deg,
    var(--wd-surface-2),
    var(--wd-surface-3),
    var(--wd-surface-2)
  );
  background-size: 200% 100%;
  animation: kpi-shimmer 1.4s ease infinite;
}

.kpi-skeleton--label {
  width: 46%;
  height: 12px;
}

.kpi-skeleton--value {
  width: 68%;
  height: 26px;
}

.kpi-skeleton--hint {
  width: 82%;
  height: 12px;
}

@keyframes kpi-shimmer {
  0% {
    background-position: 0% 0;
  }

  100% {
    background-position: -200% 0;
  }
}

@media (max-width: 1500px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
