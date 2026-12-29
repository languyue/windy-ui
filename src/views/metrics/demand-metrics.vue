<template>
  <div class="page metric-page">
    <page-header
      title="研发效能"
      description="从交付效率、交付质量、交付稳定性与工程效能四个维度全局观察研发效能，并定位需要关注的风险工作项"
    >
      <template #title-extra>
        <span
          v-if="isMock"
          class="metric-mock-tag"
          title="当前为 Mock 示例数据，确认看板结构后再接入后端聚合接口"
        >
          <i class="el-icon-data-line"></i>
          示例数据
        </span>
      </template>

      <template #actions>
        <div class="metric-filters">
          <el-select
            v-model="filters.spaceId"
            size="small"
            class="metric-filters__space"
            @change="loadAll"
          >
            <el-option
              v-for="item in spaces"
              :key="item.spaceId"
              :label="item.spaceName"
              :value="item.spaceId"
            />
          </el-select>

          <el-radio-group v-model="filters.days" size="small" @change="loadAll">
            <el-radio-button :label="7">近 7 天</el-radio-button>
            <el-radio-button :label="30">近 30 天</el-radio-button>
            <el-radio-button :label="90">近 90 天</el-radio-button>
          </el-radio-group>

          <el-button
            size="small"
            icon="el-icon-refresh"
            :loading="refreshing"
            @click="loadAll"
          >
            刷新
          </el-button>
        </div>
      </template>
    </page-header>

    <metric-kpi-cards :kpis="overview.kpis" :loading="loading.overview" />

    <section class="metric-section">
      <div class="metric-section__head">
        <h2 class="metric-section__title">交付效率</h2>
        <span class="metric-section__sub">Flow Metrics</span>
      </div>
      <delivery-section :data="delivery" :loading="loading.delivery" />
    </section>

    <section class="metric-section">
      <div class="metric-section__head">
        <h2 class="metric-section__title">交付质量</h2>
        <span class="metric-section__sub">Quality</span>
      </div>
      <quality-section :data="quality" :loading="loading.quality" />
    </section>

    <section class="metric-section">
      <div class="metric-section__head">
        <h2 class="metric-section__title">交付稳定性</h2>
        <span class="metric-section__sub">Stability · DORA</span>
      </div>
      <stability-section :data="stability" :loading="loading.stability" />
    </section>

    <section class="metric-section">
      <div class="metric-section__head">
        <h2 class="metric-section__title">工程效能</h2>
        <span class="metric-section__sub">Engineering Efficiency</span>
      </div>
      <efficiency-section :data="efficiency" :loading="loading.efficiency" />
    </section>

    <section class="metric-section">
      <div class="metric-section__head">
        <h2 class="metric-section__title">风险关注</h2>
        <span class="metric-section__sub">Risks</span>
      </div>
      <risk-section :data="risks" :loading="loading.risks" />
    </section>
  </div>
</template>

<script>
import PageHeader from '../../components/page-header.vue'
import MetricKpiCards from './comp/metric-kpi-cards.vue'
import DeliverySection from './comp/delivery-section.vue'
import QualitySection from './comp/quality-section.vue'
import StabilitySection from './comp/stability-section.vue'
import EfficiencySection from './comp/efficiency-section.vue'
import RiskSection from './comp/risk-section.vue'
import source, { usingMock } from '../../lib/metric-source'

export default {
  name: 'DemandMetrics',
  components: {
    PageHeader,
    MetricKpiCards,
    DeliverySection,
    QualitySection,
    StabilitySection,
    EfficiencySection,
    RiskSection,
  },
  data() {
    return {
      isMock: usingMock,
      spaces: [{ spaceId: '', spaceName: '全部空间' }],
      filters: { spaceId: '', days: 30 },
      refreshing: false,
      loading: {
        overview: false,
        delivery: false,
        quality: false,
        stability: false,
        efficiency: false,
        risks: false,
      },
      overview: { kpis: [] },
      delivery: null,
      quality: null,
      stability: null,
      efficiency: null,
      risks: null,
    }
  },
  created() {
    // queryToken 用于丢弃过期响应：连续切换筛选时只接受最后一次请求的结果
    this.queryToken = 0
    this.loadSpaces()
    this.loadAll()
  },
  methods: {
    loadSpaces() {
      source
        .querySpaces()
        .then((list) => {
          if (Array.isArray(list) && list.length) {
            this.spaces = list
          }
        })
        .catch(() => {})
    },
    loadAll() {
      const token = this.queryToken + 1
      this.queryToken = token
      const { days, spaceId } = this.filters
      const params = { days, spaceId }
      this.refreshing = true

      const tasks = [
        {
          key: 'overview',
          request: () => source.queryOverview(params),
          apply: (data) => {
            this.overview = data
          },
          fallback: () => {
            this.overview = { kpis: [] }
          },
        },
        {
          key: 'delivery',
          request: () => source.queryDelivery(params),
          apply: (data) => {
            this.delivery = data
          },
          fallback: () => {
            this.delivery = null
          },
        },
        {
          key: 'quality',
          request: () => source.queryQuality(params),
          apply: (data) => {
            this.quality = data
          },
          fallback: () => {
            this.quality = null
          },
        },
        {
          key: 'stability',
          request: () => source.queryStability(params),
          apply: (data) => {
            this.stability = data
          },
          fallback: () => {
            this.stability = null
          },
        },
        {
          key: 'efficiency',
          request: () => source.queryEfficiency(params),
          apply: (data) => {
            this.efficiency = data
          },
          fallback: () => {
            this.efficiency = null
          },
        },
        {
          key: 'risks',
          request: () => source.queryRisks({ spaceId }),
          apply: (data) => {
            this.risks = data
          },
          fallback: () => {
            this.risks = null
          },
        },
      ]

      let failed = false
      Promise.all(
        tasks.map((task) => {
          this.loading[task.key] = true
          return task
            .request()
            .then(
              (data) => {
                if (token === this.queryToken) task.apply(data)
              },
              () => {
                failed = true
                if (token === this.queryToken) task.fallback()
              }
            )
            .then(() => {
              if (token === this.queryToken) this.loading[task.key] = false
            })
        })
      ).then(() => {
        if (token !== this.queryToken) return
        this.refreshing = false
        if (failed) {
          this.$message.error('部分效能数据加载失败，请稍后重试')
        }
      })
    },
  },
}
</script>

<style scoped lang="less">
.metric-page {
  position: relative;
}

.metric-mock-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
  border: 1px solid var(--wd-warning-border);
  cursor: help;
}

.metric-filters {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--wd-s2);
}

.metric-filters__space {
  width: 150px;
}

.metric-section {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s3);
}

.metric-section__head {
  display: flex;
  align-items: baseline;
  gap: var(--wd-s2);
}

.metric-section__title {
  position: relative;
  margin: 0;
  padding-left: 10px;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 50%;
    width: 3px;
    height: 14px;
    border-radius: 2px;
    background: var(--wd-brand);
    transform: translateY(-50%);
  }
}

.metric-section__sub {
  font-size: 12px;
  color: var(--wd-text-3);
  letter-spacing: 0.2px;
}
</style>
