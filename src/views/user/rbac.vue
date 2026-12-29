<template>
  <div class="page access-page">
    <page-header
      title="用户角色管理"
      description="管理组织架构、成员账号与角色资源权限，控制平台菜单和接口的访问范围"
    >
      <template slot="actions">
        <el-button
          size="small"
          icon="el-icon-key"
          @click="openResetRequests"
          >忘记密码申请</el-button
        >
      </template>
    </page-header>

    <nav class="access-switch">
      <button
        v-for="tab in tabs"
        :key="tab.name"
        type="button"
        class="access-switch__item"
        :class="{ 'is-active': activeTab === tab.name }"
        @click="activeTab = tab.name"
      >
        <i :class="tab.icon"></i>
        <span class="access-switch__label">{{ tab.label }}</span>
        <span class="access-switch__desc">{{ tab.desc }}</span>
      </button>
    </nav>

    <div class="access-body">
      <group v-if="activeTab === 'group'" />
      <role v-else-if="activeTab === 'role'" />
      <resource v-else-if="activeTab === 'resource'" />
      <api-token v-else />
    </div>

    <!-- 忘记密码找回申请 -->
    <el-dialog
      title="忘记密码申请"
      :visible.sync="showResetRequestDialog"
      width="880px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="closeResetRequests"
    >
      <div class="session-bar">
        <el-radio-group
          v-model="resetRequestStatus"
          size="mini"
          @change="loadResetRequests"
        >
          <el-radio-button :label="0">待处理</el-radio-button>
          <el-radio-button :label="1">已完成</el-radio-button>
          <el-radio-button :label="2">已取消</el-radio-button>
          <el-radio-button label="">全部</el-radio-button>
        </el-radio-group>
        <el-button size="mini" icon="el-icon-refresh" @click="loadResetRequests"
          >刷新</el-button
        >
      </div>
      <el-table
        class="access-table"
        :data="resetRequests"
        size="mini"
        style="width: 100%"
        v-loading="resetRequestLoading"
      >
        <el-table-column prop="userName" label="用户名" min-width="120" />
        <el-table-column label="申请 IP" min-width="120">
          <template slot-scope="scope">{{ scope.row.requestIp || '-' }}</template>
        </el-table-column>
        <el-table-column label="申请时间" min-width="150">
          <template slot-scope="scope">{{ formatTime(scope.row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="86">
          <template slot-scope="scope">
            <span class="user-badge" :class="resetStatusClass(scope.row.status)">
              {{ resetStatusLabel(scope.row.status) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="处理人" min-width="100">
          <template slot-scope="scope">{{ scope.row.handleByName || '-' }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="130">
          <template slot-scope="scope">{{ scope.row.remark || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140">
          <template slot-scope="scope">
            <template v-if="scope.row.status == 0">
              <el-button
                type="text"
                size="mini"
                @click="completeResetRequest(scope.row)"
                >重置密码</el-button
              >
              <el-button
                type="text"
                size="mini"
                class="access-danger-btn"
                @click="cancelResetRequest(scope.row)"
                >取消</el-button
              >
            </template>
            <span v-else class="text-muted">已处理</span>
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="access-empty">
            <span class="access-empty__icon"><i class="el-icon-key"></i></span>
            <p class="access-empty__title">暂无找回申请</p>
            <p class="access-empty__desc">
              用户在登录页提交「忘记密码」申请后会展示在这里
            </p>
          </div>
        </template>
      </el-table>
    </el-dialog>

    <!-- 临时密码一次性展示 -->
    <el-dialog
      title="临时密码"
      :visible.sync="showTempPasswordDialog"
      width="500px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="closeTempPassword"
    >
      <div class="temp-pwd-tip">
        <i class="el-icon-warning-outline"></i>
        <span
          >临时密码只在本次展示一次，关闭后无法再次查看，请立即复制并线下告知用户
          {{ tempPasswordInfo.userName || '' }}。用户首次登录后需立即修改密码。</span
        >
      </div>
      <div class="temp-pwd-box">
        <code class="temp-pwd-value">{{
          tempPasswordInfo.temporaryPassword
        }}</code>
        <el-button
          size="mini"
          type="primary"
          plain
          icon="el-icon-document-copy"
          @click="copyTempPassword"
          >复制</el-button
        >
      </div>
      <p v-if="tempPasswordInfo.expireTime" class="temp-pwd-expire">
        临时密码有效期至 {{ formatTime(tempPasswordInfo.expireTime) }}，过期后需重新发起找回或联系管理员重置。
      </p>
      <div slot="footer" class="access-dialog-footer">
        <el-button size="mini" type="primary" @click="showTempPasswordDialog = false"
          >我已记录</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>
<script>
import pageHeader from '../../components/page-header.vue'
import group from './group.vue'
import role from './role.vue'
import resource from './resource.vue'
import apiToken from './api-token.vue'
import userApi from '../../http/User'
export default {
  components: {
    pageHeader,
    group,
    resource,
    role,
    apiToken,
  },
  data() {
    return {
      activeTab: 'group',
      showResetRequestDialog: false,
      resetRequestStatus: 0,
      resetRequests: [],
      resetRequestLoading: false,
      showTempPasswordDialog: false,
      tempPasswordInfo: {},
      tabs: [
        {
          name: 'group',
          label: '组织管理',
          desc: '组织架构与成员',
          icon: 'el-icon-office-building',
        },
        {
          name: 'role',
          label: '角色管理',
          desc: '角色与资源授权',
          icon: 'el-icon-s-check',
        },
        {
          name: 'resource',
          label: '资源管理',
          desc: '菜单与接口资源',
          icon: 'el-icon-menu',
        },
        {
          name: 'token',
          label: 'API 令牌',
          desc: '全员令牌治理',
          icon: 'el-icon-key',
        },
      ],
    }
  },
  methods: {
    askReauthPassword(title, message) {
      return this.$prompt(message, title || '二次确认', {
        inputType: 'password',
        inputPlaceholder: '当前登录密码',
        confirmButtonText: '确认',
        cancelButtonText: '取消',
        closeOnClickModal: false,
      })
        .then(({ value }) => value)
        .catch(() => null)
    },
    formatTime(timestamp) {
      if (!timestamp) {
        return '-'
      }
      const date = new Date(timestamp)
      const pad = (n) => String(n).padStart(2, '0')
      return (
        date.getFullYear() +
        '-' +
        pad(date.getMonth() + 1) +
        '-' +
        pad(date.getDate()) +
        ' ' +
        pad(date.getHours()) +
        ':' +
        pad(date.getMinutes()) +
        ':' +
        pad(date.getSeconds())
      )
    },
    openResetRequests() {
      this.resetRequestStatus = 0
      this.resetRequests = []
      this.showResetRequestDialog = true
      this.loadResetRequests()
    },
    closeResetRequests() {
      this.showResetRequestDialog = false
      this.resetRequests = []
      this.resetRequestLoading = false
    },
    loadResetRequests() {
      this.resetRequestLoading = true
      userApi
        .listPasswordResetRequests(this.resetRequestStatus)
        .then((res) => {
          this.resetRequests = res.data || []
          this.resetRequestLoading = false
        })
        .catch(() => {
          this.resetRequestLoading = false
        })
    },
    resetStatusLabel(status) {
      if (status == 1) return '已完成'
      if (status == 2) return '已取消'
      return '待处理'
    },
    resetStatusClass(status) {
      if (status == 1) return 'is-active'
      if (status == 2) return 'is-disabled'
      return 'is-pending'
    },
    completeResetRequest(row) {
      this.askReauthPassword(
        '重置密码',
        `将为用户「${row.userName}」重置密码并生成临时密码，请输入当前管理员登录密码确认`
      ).then((password) => {
        if (!password) {
          return
        }
        userApi
          .completePasswordResetRequest(row.requestId, {}, password)
          .then((res) => {
            const payload = (res.data && res.data.data) || res.data || {}
            if (!payload.temporaryPassword) {
              this.$notify.error('处理找回申请失败')
              return
            }
            this.showTempPasswordInfo({
              userName: row.userName,
              temporaryPassword: payload.temporaryPassword,
              expireTime: payload.expireTime,
            })
            this.loadResetRequests()
          })
      })
    },
    cancelResetRequest(row) {
      this.$confirm(
        `确定取消用户「${row.userName}」的找回密码申请吗？`,
        '取消申请',
        { type: 'warning' }
      )
        .then(() => {
          return this.askReauthPassword(
            '取消申请',
            '取消忘记密码申请属于敏感操作，请输入当前管理员登录密码确认'
          )
        })
        .then((password) => {
          if (!password) {
            return
          }
          userApi
            .cancelPasswordResetRequest(row.requestId, {}, password)
            .then(() => {
              this.$notify.success('已取消申请')
              this.loadResetRequests()
            })
        })
        .catch(() => {})
    },
    showTempPasswordInfo(info) {
      this.tempPasswordInfo = info || {}
      this.showTempPasswordDialog = true
    },
    closeTempPassword() {
      this.tempPasswordInfo = {}
    },
    copyTempPassword() {
      const text =
        (this.tempPasswordInfo && this.tempPasswordInfo.temporaryPassword) || ''
      const input = document.createElement('textarea')
      input.value = text
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      this.$notify.success('已复制临时密码')
    },
  },
}
</script>
<style lang="less" scoped>
.access-page {
  width: 100%;
}

/* 顶部模块切换：分段胶囊，替代原先固定高度的左侧选项卡 */
.access-switch {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  align-self: flex-start;
  gap: 4px;
  max-width: 100%;
  padding: 4px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.access-switch__item {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;

  i {
    font-size: 15px;
    color: var(--wd-text-3);
    transition: color 0.16s ease;
  }

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-overlay-hover);

    i {
      color: var(--wd-text-2);
    }
  }

  &.is-active {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);

    i {
      color: var(--wd-brand-hover);
    }

    .access-switch__desc {
      color: var(--wd-brand-hover);
      opacity: 0.75;
    }
  }
}

.access-switch__desc {
  padding-left: 8px;
  border-left: 1px solid var(--wd-border);
  font-size: 12px;
  font-weight: 400;
  color: var(--wd-text-3);
}

.access-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

@media (max-width: 960px) {
  .access-switch__desc {
    display: none;
  }
}
</style>
<style lang="less">
/* ---------------------------------------------------------------- 用户角色管理
   组织 / 角色 / 资源三个子页共用的零件样式，统一视觉语汇，
   颜色一律取自设计令牌，保证明暗主题一致。 */

/* 面板卡片 */
.access-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.access-panel__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-shrink: 0;
  gap: var(--wd-s4);
  padding: var(--wd-s4) var(--wd-s5);
  border-bottom: 1px solid var(--wd-border);
}

.access-panel__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.access-panel__sub {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.access-panel__body {
  flex: 1;
  min-height: 0;
}

/* 面板内表格：加描边与圆角，与卡片边界融合 */
.access-table {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}

.el-table.access-table::before {
  display: none;
}

/* 表格内的实体单元格：头像 / 图标 + 名称 + ID */
.access-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.access-cell__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  user-select: none;
}

.access-cell__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 14px;
}

.access-cell__main {
  min-width: 0;
  line-height: 1.35;
}

.access-cell__name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.access-cell__id {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

/* 表格 / 面板空状态 */
.access-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: var(--wd-s6) var(--wd-s5);
  line-height: 1.5;
}

.access-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 8px;
  border-radius: 50%;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 22px;
}

.access-empty__title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-2);
}

.access-empty__desc {
  margin: 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 表格操作列的删除按钮：悬浮变红 */
.el-button--text.access-danger-btn {
  color: var(--wd-brand-hover);
}

.el-button--text.access-danger-btn:hover,
.el-button--text.access-danger-btn:focus {
  color: var(--wd-danger);
}

/* 统一弹窗：标题栏与底部操作条加分隔线，正文留白更紧凑 */
.access-dialog {
  .el-dialog__header {
    padding: 18px 20px 14px;
    border-bottom: 1px solid var(--wd-border);
  }

  .el-dialog__body {
    padding: 16px 20px 8px;
  }

  .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--wd-border);
  }

  .el-form-item:last-child {
    margin-bottom: 0;
  }
}

.access-dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.access-dialog-footer .el-button + .el-button {
  margin-left: 0;
}

.access-dialog-footer__left {
  margin-right: auto;
  margin-left: 0 !important;
  padding: 0;
}

/* 绑定弹窗顶部：被授权对象信息卡 */
.access-target {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.access-target__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  text-transform: uppercase;

  &.is-org {
    border-radius: 10px;
  }
}

.access-target__main {
  flex: 1;
  min-width: 0;
  line-height: 1.4;
}

.access-target__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.access-target__id {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.access-target__tag {
  flex-shrink: 0;
  height: 20px;
  padding: 0 8px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 10px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  line-height: 18px;
}

/* 绑定弹窗里的选择区 */
.access-section {
  margin-top: 16px;
}

.access-section__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.access-section__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.access-section__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
}

.access-section__hint {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 弹窗内可多选的列表（角色 / 资源共用） */
.access-pick {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 280px;
  padding-right: 4px;
  overflow-y: auto;
}

.access-pick__item.el-checkbox {
  display: flex;
  align-items: center;
  width: 100%;
  height: auto;
  margin: 0;
  padding: 9px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-overlay);
  line-height: 1.4;
  transition: border-color 0.16s ease, background 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
  }

  &.is-checked {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }

  .el-checkbox__input {
    flex-shrink: 0;
  }

  .el-checkbox__label {
    flex: 1;
    min-width: 0;
    padding-left: 10px;
    white-space: normal;
  }
}

.access-pick__body {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.access-pick__name {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.access-pick__desc {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-3);
}

.access-pick__empty {
  padding: 20px 0;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

/* 忘记密码申请弹窗：筛选栏、状态标签与临时密码展示 */
.session-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.user-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 10px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 20px;
  white-space: nowrap;

  &.is-active {
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }

  &.is-disabled {
    background: var(--wd-surface-3);
    color: var(--wd-text-3);
  }

  &.is-pending {
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }
}

.temp-pwd-tip {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 12px;
  border: 1px solid var(--wd-warning-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-size: 12.5px;
  line-height: 1.6;

  i {
    flex-shrink: 0;
    margin-top: 2px;
    font-size: 14px;
  }
}

.temp-pwd-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.temp-pwd-value {
  flex: 1;
  min-width: 0;
  word-break: break-all;
  font-family: var(--wd-font-mono);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--wd-text-1);
}

.temp-pwd-expire {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
</style>
