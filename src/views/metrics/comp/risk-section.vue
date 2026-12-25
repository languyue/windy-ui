<template>
  <div v-loading="loading" class="risk-wrap">
    <data-card
      title="风险工作项"
      subtitle="按逾期、阻塞、滞留排序，需重点关注"
      flush
    >
      <template #actions>
        <template v-if="summary">
          <span class="risk-chip is-overdue">逾期 {{ summary.overdue }}</span>
          <span class="risk-chip is-blocked">阻塞 {{ summary.blocked }}</span>
          <span class="risk-chip is-aging">滞留 {{ summary.aging }}</span>
        </template>
      </template>

      <div v-if="items.length" class="risk-table">
        <div class="risk-table__head">
          <span>编号</span>
          <span>工作项</span>
          <span>类型</span>
          <span>状态</span>
          <span>负责人</span>
          <span>风险</span>
        </div>
        <div v-for="item in items" :key="item.id" class="risk-row">
          <span class="risk-row__id" :title="item.id">{{ shortId(item.id) }}</span>
          <span class="risk-row__title" :title="item.title">{{ item.title }}</span>
          <span class="risk-row__type">{{ item.typeName }}</span>
          <span class="risk-row__status">{{ item.status }}</span>
          <span class="risk-row__owner">{{ item.owner }}</span>
          <span class="risk-tag" :class="`is-${item.risk}`">{{ item.riskName }}</span>
        </div>
      </div>

      <div v-else-if="!loading" class="risk-empty">
        <i class="el-icon-circle-check"></i>
        <span>暂无风险工作项，交付状态良好</span>
      </div>
      <div v-else class="risk-empty risk-empty--loading"></div>
    </data-card>
  </div>
</template>

<script>
import DataCard from '../../../components/data-card.vue'

export default {
  name: 'RiskSection',
  components: { DataCard },
  props: {
    data: { type: Object, default: null },
    loading: { type: Boolean, default: false },
  },
  computed: {
    summary() {
      return (this.data && this.data.summary) || null
    },
    items() {
      return (this.data && this.data.items) || []
    },
  },
  methods: {
    shortId(id) {
      const text = id || ''
      if (text.length <= 14) {
        return text
      }
      return `${text.slice(0, 8)}…${text.slice(-4)}`
    },
  },
}
</script>

<style lang="less" scoped>
.risk-wrap {
  border-radius: var(--wd-radius);
}

.risk-chip {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  white-space: nowrap;

  &.is-overdue {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }

  &.is-blocked {
    color: var(--wd-purple);
    background: var(--wd-purple-soft);
  }

  &.is-aging {
    color: var(--wd-warning);
    background: var(--wd-warning-soft);
  }
}

.risk-table {
  font-size: 13px;
}

.risk-table__head,
.risk-row {
  display: grid;
  grid-template-columns: 108px minmax(0, 1fr) 64px 92px 88px 128px;
  align-items: center;
  gap: 12px;
  padding: 0 20px;
}

.risk-table__head {
  height: 40px;
  font-size: 12px;
  color: var(--wd-text-3);
  background: var(--wd-surface-2);
  border-bottom: 1px solid var(--wd-border);
}

.risk-row {
  height: 46px;
  border-bottom: 1px solid var(--wd-border);
  transition: background 0.2s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--wd-overlay-hover);
  }
}

.risk-row__id {
  min-width: 0;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.risk-row__title {
  min-width: 0;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.risk-row__type,
.risk-row__status,
.risk-row__owner {
  min-width: 0;
  font-size: 12px;
  color: var(--wd-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.risk-tag {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  white-space: nowrap;

  &.is-overdue {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }

  &.is-blocked {
    color: var(--wd-purple);
    background: var(--wd-purple-soft);
  }

  &.is-aging {
    color: var(--wd-warning);
    background: var(--wd-warning-soft);
  }
}

.risk-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 48px 0;
  font-size: 13px;
  color: var(--wd-text-3);

  i {
    font-size: 28px;
    color: var(--wd-success);
    opacity: 0.85;
  }
}

.risk-empty--loading {
  min-height: 140px;
  padding: 0;
}

@media (max-width: 900px) {
  .risk-table__head,
  .risk-row {
    grid-template-columns: 96px minmax(0, 1fr) 64px 84px 96px;
  }

  .risk-table__head span:nth-child(5),
  .risk-row__owner {
    display: none;
  }
}
</style>
