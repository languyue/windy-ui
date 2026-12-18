<template>
  <el-drawer
    :visible="visible"
    title="应用配置"
    size="640px"
    :wrapper-closable="false"
    @close="close"
  >
    <div class="config-body">
      <!-- 应用信息 -->
      <div class="app-head">
        <div class="app-head__main">
          <span class="app-head__avatar">{{ initialOfService }}</span>
          <span class="app-head__name" :title="serviceName || serviceId">{{
            serviceName || serviceId || '未选择服务'
          }}</span>
          <span v-if="serviceName && serviceId" class="app-head__id">{{
            serviceId
          }}</span>
        </div>
        <div class="app-head__sub">
          服务级应用配置：管理应用成员等配置，后续将扩展更多应用配置项
        </div>
      </div>

      <!-- 应用成员 -->
      <div class="config-section">
        <div class="config-section__head">
          <span class="config-section__title">应用成员</span>
          <span class="config-section__count">共 {{ members.length }} 人</span>
        </div>
        <div class="config-section__desc">
          应用成员可参与该服务的开发与发布协作；至少保留一名成员，移除后立即生效
        </div>
        <div class="config-section__body">
          <div class="member-add">
            <p class="member-add__title">添加成员</p>
            <el-select
              ref="memberSelect"
              v-model="addingUserId"
              popper-class="service-member-select"
              size="small"
              filterable
              remote
              clearable
              :remote-method="searchUser"
              :loading="userLoading"
              placeholder="搜索用户名 / 昵称后添加"
              style="width: 100%"
              @change="addMember"
            >
              <el-option
                v-for="u in userOptions"
                :key="u.userId"
                :label="nameOf(u)"
                :value="u.userId"
              >
                <span class="member-option">
                  <i class="member-option__avatar">{{ initialOf(u) }}</i>
                  <span class="member-option__name">{{ nameOf(u) }}</span>
                  <span class="member-option__id">{{ u.userId }}</span>
                </span>
              </el-option>
            </el-select>
          </div>

          <ul v-if="members.length" class="member-list">
            <li v-for="m in members" :key="m.userId" class="member-item">
              <span class="member-item__avatar">{{ initialOf(m) }}</span>
              <span class="member-item__name" :title="memberTitle(m)">{{
                nameOf(m)
              }}</span>
              <span class="member-item__id">{{ m.userId }}</span>
              <el-button
                class="member-item__remove"
                type="text"
                size="mini"
                :loading="removingUserId === m.userId"
                :disabled="members.length <= 1"
                :title="
                  members.length <= 1 ? '应用至少保留一名成员' : '移除成员'
                "
                @click="removeMember(m)"
                >移除</el-button
              >
            </li>
          </ul>
          <p v-else class="member-empty">
            {{
              membersLoading
                ? '加载中...'
                : '这个应用还没有成员，在上方搜索用户后添加'
            }}
          </p>
        </div>
      </div>

      <!-- 后续配置项预留入口 -->
      <div class="config-placeholder">
        <i class="el-icon-more-outline"></i>
        更多应用配置项（如应用角色、通知规则等）后续将在此扩展
      </div>
    </div>
  </el-drawer>
</template>
<script>
import serviceApi from '../../../http/Service'
import userApi from '../../../http/User'

export default {
  name: 'ServiceAppConfigDrawer',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      members: [],
      membersLoading: false,
      removingUserId: '',
      userOptions: [],
      addingUserId: '',
      userLoading: false,
    }
  },
  computed: {
    initialOfService() {
      const name = (this.serviceName || this.serviceId || '').trim()
      return name ? name.charAt(0).toUpperCase() : 'A'
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.init()
      }
    },
    serviceId() {
      if (this.visible) {
        this.init()
      }
    },
  },
  methods: {
    init() {
      this.members = []
      this.userOptions = []
      this.addingUserId = ''
      this.removingUserId = ''
      this.loadMembers()
    },
    loadMembers() {
      if (!this.serviceId) {
        this.members = []
        return
      }
      this.membersLoading = true
      serviceApi
        .getServiceMembers(this.serviceId)
        .then((res) => {
          this.members = res.data || []
        })
        .catch(() => {
          this.members = []
        })
        .finally(() => {
          this.membersLoading = false
          if (this.visible && this.serviceId) {
            this.searchUser('')
          }
        })
    },
    searchUser(keyword) {
      this.userLoading = true
      userApi
        .queryUserByName(keyword || '')
        .then((res) => {
          const joined = this.members.map((item) => item.userId)
          this.userOptions = (res.data || []).filter(
            (user) => joined.indexOf(user.userId) < 0
          )
        })
        .catch(() => {
          this.userOptions = []
        })
        .finally(() => {
          this.userLoading = false
        })
    },
    addMember(userId) {
      if (!userId || !this.serviceId) {
        return
      }
      const user = this.userOptions.find((item) => item.userId === userId) || {
        userId,
      }
      serviceApi
        .addServiceMembers({ serviceId: this.serviceId, userId })
        .then((res) => {
          this.addingUserId = ''
          if (res.data) {
            this.$notify.success(`已将 ${this.nameOf(user)} 添加到应用`)
            this.loadMembers()
          }
        })
        .catch(() => {
          this.addingUserId = ''
        })
    },
    removeMember(member) {
      if (this.members.length <= 1 || this.removingUserId) {
        return
      }
      this.removingUserId = member.userId
      serviceApi
        .removeMember(this.serviceId, member.userId)
        .then((res) => {
          if (res.data) {
            this.$notify.success(`已将 ${this.nameOf(member)} 移出应用`)
            this.loadMembers()
          }
        })
        .catch(() => {})
        .finally(() => {
          this.removingUserId = ''
        })
    },
    memberTitle(member) {
      const name = this.nameOf(member)
      return member.userId ? `${name}（${member.userId}）` : name
    },
    nameOf(user) {
      if (!user) {
        return '-'
      }
      return user.nickName || user.userName || user.name || user.userId || '-'
    },
    initialOf(user) {
      const name = this.nameOf(user)
      return name ? name.charAt(0).toUpperCase() : '?'
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style lang="less" scoped>
.config-body {
  padding: 0 20px 24px;
}

.app-head {
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.app-head__main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.app-head__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.app-head__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.app-head__id {
  flex-shrink: 0;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.app-head__sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.config-section {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.config-section__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
}

.config-section__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.config-section__count {
  font-size: 11px;
  color: var(--wd-text-3);
}

.config-section__desc {
  padding: 10px 16px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.config-section__body {
  padding: 12px 16px 16px;
}

.member-add {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--wd-border);
}

.member-add__title {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.member-list {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  max-height: 320px;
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
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.member-item__remove {
  flex-shrink: 0;
  padding: 0 2px;
  font-size: 12px;
  color: var(--wd-text-2);

  &:hover,
  &:focus {
    color: var(--wd-danger);
  }

  &.is-disabled,
  &.is-disabled:hover,
  &.is-disabled:focus {
    background: transparent;
    border-color: transparent;
    color: var(--wd-text-3);
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.member-empty {
  margin: var(--wd-s4) 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.config-placeholder {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius);
  font-size: 12px;
  color: var(--wd-text-3);
}
</style>

<style lang="less">
/* 成员搜索下拉挂在 body 下，scoped 样式作用不到，放全局块 */
.service-member-select.el-select-dropdown {
  padding: 6px;
  overflow: hidden;
  border-radius: 10px;

  .el-select-dropdown__list {
    padding: 0;
  }

  .el-select-dropdown__item {
    height: auto;
    line-height: normal;
    padding: 0;
    border-radius: var(--wd-radius-xs);
  }

  .el-select-dropdown__empty {
    padding: 10px 0;
    font-size: 12.5px;
  }
}

.service-member-select .member-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  line-height: 20px;
}

.service-member-select .member-option__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 11px;
  font-style: normal;
}

.service-member-select .member-option__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: inherit;
}

.service-member-select .member-option__id {
  flex-shrink: 0;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}
</style>
