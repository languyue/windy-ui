<template>
  <div class="fallback-panel">
    <!-- 直连统一环境 -->
    <div v-if="noFallback" class="fallback-empty">
      <i class="el-icon-info"></i>
      <div>
        <p class="fallback-empty__title">直连统一环境</p>
        <p class="fallback-empty__desc">
          当前项目环境路由模式为「直连统一环境」，应用调用全部直接走统一环境实例。
        </p>
      </div>
    </div>

    <template v-else>
      <div class="fallback-head">
        <div class="fallback-head__main">
          <div class="fallback-head__row">
            <span class="fallback-head__label">路由模式</span>
            <el-tag size="mini">{{ modeLabel }}</el-tag>
          </div>
          <p class="fallback-head__desc">{{ modeDesc }}</p>
        </div>
        <el-button
          v-if="canManage"
          type="primary"
          plain
          size="mini"
          icon="el-icon-refresh"
          :loading="refreshing"
          @click="refresh"
          >刷新路由视图</el-button
        >
      </div>

      <div class="fallback-view">
        <span class="fallback-view__label">{{ viewLabel }}</span>
        <span class="fallback-view__value text-mono">{{ viewText }}</span>
      </div>

      <div class="fallback-summary">
        <span>已部署应用 <b>{{ apps.length }}</b> 个</span>
        <span class="fallback-summary__sep"></span>
        <span>本地实例 <b>{{ localTotal }}</b> 个</span>
        <span class="fallback-summary__sep"></span>
        <span>回退实例 <b>{{ fallbackTotal }}</b> 个</span>
      </div>

      <el-table
        v-loading="loading"
        :data="apps"
        size="mini"
        class="fallback-table"
        :empty-text="loading ? '加载中...' : '暂无路由视图数据'"
      >
        <el-table-column label="应用" min-width="180">
          <template slot-scope="{ row }">
            <div class="app-cell__name" :title="row.serviceName || row.serviceId">
              {{ row.serviceName || row.serviceId }}
            </div>
            <div
              v-if="row.serviceName && row.serviceId"
              class="app-cell__id text-mono"
            >
              {{ row.serviceId }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="版本" width="100">
          <template slot-scope="{ row }">
            <span v-if="row.version" class="text-mono">{{ row.version }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="hasDeployStatus"
          label="部署状态"
          width="96"
        >
          <template slot-scope="{ row }">
            <span v-if="row.deployStatus">{{ row.deployStatus }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="部署时间" width="150">
          <template slot-scope="{ row }">
            <span v-if="row.deployTime" class="text-mono text-muted">{{
              row.deployTime
            }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="本地实例" width="88" align="center">
          <template slot-scope="{ row }">
            <span
              class="inst-count"
              :class="{ 'is-zero': !row.localInstanceCount }"
              >{{ row.localInstanceCount || 0 }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="回退实例" width="88" align="center">
          <template slot-scope="{ row }">
            <span
              class="inst-count is-fallback"
              :class="{ 'is-zero': !row.fallbackInstanceCount }"
              >{{ row.fallbackInstanceCount || 0 }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="说明" min-width="150">
          <template slot-scope="{ row }">
            <span v-if="row.message" class="app-cell__msg" :title="row.message">{{
              row.message
            }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
      </el-table>

      <p class="fallback-hint">
        本地实例来自项目环境自身部署；回退实例由 Windy 镜像关联统一环境生成。项目环境部署同名应用后，回退实例将替换为本地实例，应用下线后自动补回。
      </p>
    </template>
  </div>
</template>

<script>
import envApi from '../../../../http/Environment'
import {
  FALLBACK_MODE,
  FALLBACK_META,
  fallbackModeLabel,
} from './env-constants'

export default {
  name: 'EnvFallbackPanel',
  props: {
    env: {
      type: Object,
      default: null,
    },
    envId: {
      type: String,
      default: '',
    },
    /** 面板处于激活状态（详情抽屉打开且当前 Tab 选中）时才加载数据 */
    active: {
      type: Boolean,
      default: true,
    },
    canManage: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      loading: false,
      refreshing: false,
      apps: [],
    }
  },
  computed: {
    currentEnvId() {
      return this.envId || (this.env && this.env.envId) || ''
    },
    noFallback() {
      return !!this.env && this.env.fallbackMode == FALLBACK_MODE.NONE
    },
    modeLabel() {
      return fallbackModeLabel(this.env ? this.env.fallbackMode : 0)
    },
    modeDesc() {
      const meta = FALLBACK_META[this.env && this.env.fallbackMode] || {}
      return meta.desc || ''
    },
    mode() {
      return this.env ? this.env.fallbackMode : FALLBACK_MODE.NONE
    },
    isK8sMode() {
      return this.mode == FALLBACK_MODE.K8S_SERVICE
    },
    viewLabel() {
      return this.isK8sMode ? '服务名路由映射' : '注册视图'
    },
    viewText() {
      const code = (this.env && this.env.envCode) || '{envCode}'
      if (this.isK8sMode) {
        return 'namespace「' + code + '」内同名 ExternalName Service → 统一环境服务'
      }
      return this.registryViewText(code)
    },
    localTotal() {
      return this.apps.reduce(
        (sum, item) => sum + (Number(item.localInstanceCount) || 0),
        0
      )
    },
    fallbackTotal() {
      return this.apps.reduce(
        (sum, item) => sum + (Number(item.fallbackInstanceCount) || 0),
        0
      )
    },
    hasDeployStatus() {
      return this.apps.some(
        (item) => typeof item.deployStatus === 'string' && item.deployStatus
      )
    },
  },
  watch: {
    active(value) {
      if (value) {
        this.load()
      }
    },
    currentEnvId() {
      if (this.active) {
        this.load()
      }
    },
  },
  mounted() {
    if (this.active) {
      this.load()
    }
  },
  methods: {
    registryViewText(code) {
      const list = (this.env && this.env.registryList) || []
      const texts = []
      list.forEach((reg) => {
        if (!reg || !reg.type) {
          return
        }
        const type = String(reg.type).toUpperCase()
        if (type === 'NACOS' && texts.indexOf('Nacos: windy-' + code) < 0) {
          texts.push('Nacos: windy-' + code)
        }
        if (
          type === 'ZOOKEEPER' &&
          texts.indexOf('ZK: /windy/' + code) < 0
        ) {
          texts.push('ZK: /windy/' + code)
        }
      })
      if (!texts.length) {
        return 'Nacos: windy-' + code + ' / ZK: /windy/' + code
      }
      return texts.join(' / ')
    },
    load() {
      const envId = this.currentEnvId
      if (!envId) {
        this.apps = []
        return
      }
      this.loading = true
      envApi
        .getEnvApps(envId)
        .then((res) => {
          const body = res && res.data
          let list = body || []
          if (!Array.isArray(list)) {
            list = list.list || list.data || []
          }
          this.apps = Array.isArray(list) ? list : []
        })
        .catch(() => {
          this.apps = []
        })
        .finally(() => {
          this.loading = false
        })
    },
    refresh() {
      if (!this.currentEnvId || this.refreshing) {
        return
      }
      this.refreshing = true
      envApi
        .refreshFallback(this.currentEnvId)
        .then((res) => {
          if (!res || res.data === false) {
            this.$notify.warning('刷新路由视图未被受理')
            return
          }
          this.$notify.success('路由视图已刷新')
          this.load()
        })
        .catch(() => {})
        .finally(() => {
          this.refreshing = false
        })
    },
  },
}
</script>

<style lang="less" scoped>
.fallback-panel {
  padding-top: 4px;
}

.fallback-empty {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px 16px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);

  i {
    margin-top: 2px;
    font-size: 15px;
  }
}

.fallback-empty__title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.fallback-empty__desc {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
}

.fallback-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.fallback-head__main {
  min-width: 0;
}

.fallback-head__row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.fallback-head__label {
  font-size: 12.5px;
  color: var(--wd-text-2);
}

.fallback-head__desc {
  margin: 5px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.fallback-view {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  margin-top: 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.fallback-view__label {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.fallback-view__value {
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-1);
  word-break: break-all;
}

.fallback-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0 8px;
  font-size: 12.5px;
  color: var(--wd-text-2);

  b {
    color: var(--wd-text-1);
    font-weight: 600;
  }
}

.fallback-summary__sep {
  width: 1px;
  height: 10px;
  background: var(--wd-border-strong);
}

.fallback-table {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  overflow: hidden;
}

.app-cell__name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-cell__id {
  margin-top: 1px;
  font-size: 11px;
  color: var(--wd-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-cell__msg {
  display: inline-block;
  max-width: 100%;
  font-size: 12px;
  color: var(--wd-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.inst-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: var(--wd-success-soft);
  color: var(--wd-success);
  font-size: 12px;
  font-weight: 600;

  &.is-fallback {
    background: var(--wd-info-soft);
    color: var(--wd-info);
  }

  &.is-zero {
    background: var(--wd-surface-3);
    color: var(--wd-text-3);
    font-weight: 400;
  }
}

.fallback-hint {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
</style>
