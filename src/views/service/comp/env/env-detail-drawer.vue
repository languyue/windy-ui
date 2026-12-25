<template>
  <el-drawer
    :visible="visible"
    title="项目环境详情"
    size="760px"
    :wrapper-closable="false"
    :close-on-press-escape="false"
    @close="handleClose"
  >
    <div v-loading="loading" class="detail-body">
      <div v-if="loadFailed" class="detail-failed">
        <i class="el-icon-warning-outline"></i>
        <p>加载环境详情失败</p>
        <el-button size="mini" @click="loadDetail">重新加载</el-button>
      </div>

      <template v-else-if="env">
        <div class="detail-content">
          <!-- 头部概要 -->
          <div class="env-head">
            <div class="env-head__main">
              <span class="env-head__avatar">{{ initialOfName }}</span>
              <div class="env-head__title">
                <div class="env-head__row">
                  <span class="env-head__name" :title="env.envName">{{
                    env.envName
                  }}</span>
                  <el-tag size="mini" :type="envStatusTagType(env.envStatus)">{{
                    envStatusLabel(env.envStatus)
                  }}</el-tag>
                  <el-tag
                    size="mini"
                    effect="plain"
                    :type="healthTagType(env.healthStatus)"
                    >{{ healthLabel(env.healthStatus) }}</el-tag
                  >
                </div>
                <div class="env-head__sub">
                  <span class="text-mono">{{ env.envCode }}</span>
                  <span
                    v-if="expireHint"
                    class="env-head__expire"
                    :class="expireHint.cls"
                    >· {{ expireHint.text }}</span
                  >
                </div>
              </div>
            </div>
            <el-button
              v-if="canCheck"
              size="mini"
              plain
              icon="el-icon-refresh"
              :loading="checking"
              @click="checkNow"
              >健康检测</el-button
            >
          </div>

          <!-- 基本信息 -->
          <div class="info-card">
            <div class="info-grid">
              <div class="info-item">
                <span class="info-item__label">关联统一环境</span>
                <span class="info-item__value">
                  <template v-if="env.baselineEnvName">
                    {{ env.baselineEnvName }}
                    <span
                      v-if="env.baselineEnvCode"
                      class="text-mono text-muted info-item__weak"
                      >{{ env.baselineEnvCode }}</span
                    >
                  </template>
                  <span v-else class="text-muted">—</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">部署类型</span>
                <span class="info-item__value">{{
                  envTypeLabel(effectiveEnvType)
                }}</span>
              </div>
              <div class="info-item">
                <span class="info-item__label">路由模式</span>
                <span class="info-item__value">
                  <el-tag
                    size="mini"
                    effect="plain"
                    :type="env.fallbackMode == 0 ? 'info' : ''"
                    >{{ fallbackModeLabel(env.fallbackMode) }}</el-tag
                  >
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">入口地址</span>
                <span class="info-item__value">
                  <template v-if="env.entryUrl">
                    <a
                      v-if="isLink"
                      :href="env.entryUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="detail-link text-mono"
                      >{{ env.entryUrl }}</a
                    >
                    <span v-else class="text-mono">{{ env.entryUrl }}</span>
                  </template>
                  <span v-else class="text-muted">—</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">到期时间</span>
                <span class="info-item__value">
                  <template v-if="env.expireAt">
                    <span class="text-mono">{{ env.expireAt }}</span>
                    <span
                      v-if="expireHint"
                      class="info-item__weak"
                      :class="expireHint.cls"
                      >（{{ expireHint.text }}）</span
                    >
                  </template>
                  <span v-else class="text-muted">—</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">负责人</span>
                <span class="info-item__value">
                  {{ env.ownerName || env.ownerId || '—' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">创建人</span>
                <span class="info-item__value">
                  {{ env.creatorName || env.creatorId || '—' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">创建时间</span>
                <span class="info-item__value text-mono">{{
                  env.createTime || '—'
                }}</span>
              </div>
              <div
                v-if="env.healthStatus && env.healthStatus != 0"
                class="info-item info-item--full"
              >
                <span class="info-item__label">最近检测</span>
                <span class="info-item__value">
                  <span class="text-mono">{{ env.lastCheckAt || '—' }}</span>
                  <span
                    v-if="env.lastCheckMsg"
                    class="check-msg"
                    :class="{ 'is-error': env.healthStatus == 2 }"
                    >{{ env.lastCheckMsg }}</span
                  >
                </span>
              </div>
              <div v-if="env.remark" class="info-item info-item--full">
                <span class="info-item__label">备注</span>
                <span class="info-item__value info-item__remark">{{
                  env.remark
                }}</span>
              </div>
            </div>
          </div>

          <!-- 成员与权限 -->
          <div class="detail-section">
            <div class="detail-section__head">
              <span class="detail-section__title">成员与权限</span>
              <span class="detail-section__count"
                >共 {{ allMembers.length }} 人</span
              >
            </div>
            <p class="detail-section__desc">
              所有登录用户可见；仅负责人、成员与平台管理员可部署、编辑、归档，续期仅负责人可操作
            </p>
            <ul v-if="allMembers.length" class="member-list">
              <li
                v-for="m in allMembers"
                :key="m.userId"
                class="member-item"
              >
                <span class="member-item__avatar">{{
                  initialOfUser(m)
                }}</span>
                <span class="member-item__name" :title="nameOfUser(m)">{{
                  nameOfUser(m)
                }}</span>
                <span class="member-item__id text-mono">{{ m.userId }}</span>
                <el-tag
                  v-if="m.role == 'OWNER'"
                  size="mini"
                  type="warning"
                  effect="plain"
                  >负责人</el-tag
                >
                <el-tag v-else size="mini" type="info" effect="plain"
                  >成员</el-tag
                >
              </li>
            </ul>
            <p v-else class="member-empty">暂未登记成员</p>
          </div>

          <!-- 路由视图与环境变量 -->
          <div class="detail-tabs">
            <el-tabs v-model="activeTab">
              <el-tab-pane label="路由视图" name="fallback"></el-tab-pane>
              <el-tab-pane label="环境变量" name="variables"></el-tab-pane>
            </el-tabs>
            <env-fallback-panel
              v-show="activeTab === 'fallback'"
              :env="env"
              :env-id="env.envId"
              :active="visible && activeTab === 'fallback'"
              :can-manage="canEdit"
            />
            <env-variable-panel
              v-show="activeTab === 'variables'"
              :env-id="env.envId"
              :active="visible && activeTab === 'variables'"
              :editable="canEdit"
              @changed="$emit('changed')"
            />
          </div>
        </div>

        <footer class="detail-foot">
          <span class="detail-foot__hint"
            >配置变更与环境变量修改需重新部署应用后生效</span
          >
          <div class="detail-foot__actions">
            <el-button
              v-if="canEdit"
              size="small"
              icon="el-icon-edit-outline"
              @click="$emit('edit', env)"
              >编辑</el-button
            >
            <el-button
              v-if="canRenew"
              size="small"
              icon="el-icon-date"
              @click="$emit('renew', env)"
              >续期</el-button
            >
            <el-button size="small" @click="handleClose">关闭</el-button>
          </div>
        </footer>
      </template>
    </div>
  </el-drawer>
</template>

<script>
import envApi from '../../../../http/Environment'
import envFallbackPanel from './env-fallback-panel.vue'
import envVariablePanel from './env-variable-panel.vue'
import {
  ENV_STATUS,
  envStatusLabel,
  envStatusTagType,
  healthLabel,
  healthTagType,
  envTypeLabel,
  fallbackModeLabel,
  daysLeft,
  nameOfUser,
  initialOfUser,
} from './env-constants'

export default {
  name: 'EnvDetailDrawer',
  components: {
    envFallbackPanel,
    envVariablePanel,
  },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    envId: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      loading: false,
      loadFailed: false,
      checking: false,
      env: null,
      activeTab: 'fallback',
      loadSeq: 0,
    }
  },
  computed: {
    initialOfName() {
      const name = (this.env && this.env.envName) || ''
      return name ? name.charAt(0).toUpperCase() : 'E'
    },
    effectiveEnvType() {
      if (!this.env) {
        return ''
      }
      if (this.env.envType) {
        return this.env.envType
      }
      return this.env.baselineEnvType || ''
    },
    isLink() {
      const url = (this.env && this.env.entryUrl) || ''
      return /^https?:\/\//i.test(url)
    },
    expireHint() {
      if (!this.env || this.env.envStatus == ENV_STATUS.ARCHIVED) {
        return null
      }
      const days = daysLeft(this.env.expireAt)
      if (days === null) {
        return null
      }
      if (days < 0) {
        return { text: '已过期', cls: 'is-danger' }
      }
      if (days === 0) {
        return { text: '今天到期', cls: 'is-danger' }
      }
      if (days <= 3) {
        return { text: '剩 ' + days + ' 天', cls: 'is-warning' }
      }
      return { text: '还剩 ' + days + ' 天', cls: 'is-muted' }
    },
    canEdit() {
      if (!this.env) {
        return false
      }
      if (
        this.env.envStatus != ENV_STATUS.ACTIVE &&
        this.env.envStatus != ENV_STATUS.DISABLED
      ) {
        return false
      }
      return this.env.canManage !== false
    },
    canRenew() {
      if (!this.env) {
        return false
      }
      if (
        this.env.envStatus != ENV_STATUS.ACTIVE &&
        this.env.envStatus != ENV_STATUS.DISABLED
      ) {
        return false
      }
      return this.env.canRenew !== false
    },
    canCheck() {
      return this.canEdit
    },
    allMembers() {
      if (!this.env) {
        return []
      }
      const ownerId = this.env.ownerId || ''
      const members = Array.isArray(this.env.members) ? this.env.members : []
      let owner = null
      const others = []
      members.forEach((m) => {
        if (!m) {
          return
        }
        if (m.role == 'OWNER' || (ownerId && m.userId == ownerId)) {
          owner = Object.assign({}, m, { role: 'OWNER' })
        } else {
          others.push(
            Object.assign({}, m, { role: m.role || 'MEMBER' })
          )
        }
      })
      const list = []
      if (owner || ownerId) {
        list.push(
          Object.assign(
            {
              userId: ownerId,
              name: this.env.ownerName || ownerId,
              role: 'OWNER',
            },
            owner || {}
          )
        )
      }
      others.forEach((m) => {
        if (ownerId && m.userId == ownerId) {
          return
        }
        list.push(m)
      })
      return list.filter((m, index) => {
        return (
          m &&
          m.userId &&
          list.findIndex((item) => item.userId == m.userId) === index
        )
      })
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.activeTab = 'fallback'
        this.loadDetail()
      }
    },
    envId() {
      if (this.visible) {
        this.loadDetail()
      }
    },
  },
  methods: {
    envStatusLabel(status) {
      return envStatusLabel(status)
    },
    envStatusTagType(status) {
      return envStatusTagType(status)
    },
    healthLabel(status) {
      return healthLabel(status)
    },
    healthTagType(status) {
      return healthTagType(status)
    },
    envTypeLabel(type) {
      return envTypeLabel(type)
    },
    fallbackModeLabel(mode) {
      return fallbackModeLabel(mode)
    },
    nameOfUser(user) {
      return nameOfUser(user)
    },
    initialOfUser(user) {
      return initialOfUser(user)
    },
    loadDetail() {
      if (!this.envId) {
        this.env = null
        return
      }
      const seq = ++this.loadSeq
      this.loading = true
      this.loadFailed = false
      envApi
        .getEnvDetail(this.envId)
        .then((res) => {
          if (seq !== this.loadSeq) {
            return
          }
          const data = (res && res.data) || null
          if (!data) {
            this.loadFailed = true
            this.env = null
            return
          }
          this.env = data
        })
        .catch(() => {
          if (seq === this.loadSeq) {
            this.loadFailed = true
          }
        })
        .finally(() => {
          if (seq === this.loadSeq) {
            this.loading = false
          }
        })
    },
    checkNow() {
      if (!this.env || this.checking) {
        return
      }
      this.checking = true
      envApi
        .checkHealth(this.env.envId)
        .then((res) => {
          const data = res && res.data
          let healthy = true
          let message = ''
          if (data && typeof data === 'object') {
            healthy = data.healthy !== false
            message = data.message || ''
          } else if (data === false) {
            healthy = false
          }
          if (healthy) {
            this.$notify.success(message || '环境检测通过')
          } else {
            this.$notify.warning(message || '环境检测未通过')
          }
          this.loadDetail()
          this.$emit('changed')
        })
        .catch(() => {})
        .finally(() => {
          this.checking = false
        })
    },
    handleClose() {
      this.$emit('update:visible', false)
    },
  },
}
</script>

<style lang="less" scoped>
.detail-body {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding: 0 20px 20px;
}

.detail-content {
  flex: 1;
}

.detail-failed {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 60px 0;
  font-size: 13px;
  color: var(--wd-text-3);

  i {
    font-size: 26px;
  }

  p {
    margin: 0;
  }
}

.env-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.env-head__main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.env-head__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 14px;
  font-weight: 600;
}

.env-head__title {
  min-width: 0;
}

.env-head__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.env-head__name {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.env-head__sub {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.env-head__expire {
  &.is-danger {
    color: var(--wd-danger);
  }

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-muted {
    color: var(--wd-text-3);
  }
}

.info-card {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 20px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.info-item--full {
  grid-column: 1 / -1;
}

.info-item__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.info-item__value {
  font-size: 13px;
  line-height: 1.55;
  color: var(--wd-text-1);
  word-break: break-all;
}

.info-item__weak {
  font-size: 12px;
  color: var(--wd-text-3);

  &.is-danger {
    color: var(--wd-danger);
  }

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-muted {
    color: var(--wd-text-3);
  }
}

.info-item__remark {
  white-space: pre-wrap;
}

.check-msg {
  display: inline-block;
  margin-left: 8px;
  font-size: 12px;
  color: var(--wd-text-2);

  &.is-error {
    color: var(--wd-danger);
  }
}

.detail-link {
  color: var(--wd-brand-hover);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.detail-section {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.detail-section__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-section__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.detail-section__count {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.detail-section__desc {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.member-list {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  max-height: 220px;
  overflow-y: auto;
}

.member-item {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  height: 36px;
  padding: 0 6px;
  border-radius: var(--wd-radius-xs);
  transition: background 0.16s ease;

  &:hover {
    background: var(--wd-surface-2);
  }
}

.member-item__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

.member-item__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--wd-text-1);
}

.member-item__id {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--wd-text-3);
}

.member-empty {
  margin: var(--wd-s4) 0 var(--wd-s2);
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.detail-tabs {
  margin-top: 12px;
  padding: 4px 16px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.detail-tabs ::v-deep .el-tabs__header {
  margin-bottom: 8px;
}

.detail-foot {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0 0;
  margin-top: 12px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-bg);
}

.detail-foot__hint {
  font-size: 12px;
  color: var(--wd-text-3);
}

.detail-foot__actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
</style>
