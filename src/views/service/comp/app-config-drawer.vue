<template>
  <el-drawer
    class="app-config-drawer"
    :visible="visible"
    title="应用配置"
    :size="drawerSize"
    :wrapper-closable="false"
    @close="close"
  >
    <div class="acd">
      <!-- 左边缘拖拽把手：拖动调节抽屉宽度，双击恢复默认 -->
      <div
        class="acd__resizer"
        :class="{ 'is-active': drawerResizing }"
        title="拖动调整宽度，双击恢复默认"
        @mousedown.prevent="startDrawerResize"
        @dblclick="resetDrawerWidth"
      >
        <span class="acd__resizer-tip">{{
          drawerResizing
            ? '宽度 ' + drawerWidth + 'px'
            : '拖动调整宽度 · 双击恢复默认'
        }}</span>
      </div>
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
            服务级应用配置：管理基本信息、成员列表、开发 / PR发布 / 预发 / 生产阶段的流水线等配置
          </div>
        </div>

        <!-- 分区切换：基本信息 / 成员列表 / 流水线配置，三个分区切换查看不平铺 -->
        <div class="config-switch">
          <el-radio-group v-model="activeSection" size="mini">
            <el-radio-button label="service">
              <i class="el-icon-edit-outline"></i>
              <span>基本信息</span>
            </el-radio-button>
            <el-radio-button label="member">
              <i class="el-icon-user"></i>
              <span>成员列表（{{ members.length }}）</span>
            </el-radio-button>
            <el-radio-button label="pipeline">
              <i class="el-icon-s-operation"></i>
              <span>流水线配置</span>
            </el-radio-button>
          </el-radio-group>
        </div>

        <!-- 成员列表 -->
        <div v-if="activeSection === 'member'" class="config-section">
          <div class="config-section__head">
            <span class="config-section__title">成员列表</span>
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

        <!-- 流水线配置：开发 / PR发布 / 预发 / 生产 tab 切换 -->
        <div v-else-if="activeSection === 'pipeline'" class="config-section">
          <div class="config-section__head">
            <span class="config-section__title">流水线配置</span>
            <span class="config-section__count">开发 / PR发布 / 预发 / 生产</span>
          </div>
          <div class="config-section__desc">
            管理当前服务在开发、PR发布、预发、生产阶段的流水线：开发环境可关联多个模版；PR发布、预发与生产阶段每服务仅一条专属流水线（初始化后不可删除）
          </div>
          <el-tabs v-model="activeStage" class="stage-tabs">
            <el-tab-pane name="dev">
              <span slot="label" class="stage-tab">
                <i class="stage-tab__dot is-dev"></i>
                <span>开发环境</span>
                <span class="stage-tab__meta">{{
                  devPipelines.length ? `共 ${devPipelines.length} 条` : '未关联'
                }}</span>
              </span>
              <publish-config-panel
                :service-id="serviceId"
                :service-name="serviceName"
                stage="dev"
                :pipelines="pipelines"
                :loading="pipelinesLoading"
                @refresh="loadPipelines"
                @changed="loadPipelines"
              />
            </el-tab-pane>
            <el-tab-pane name="pr">
              <span slot="label" class="stage-tab">
                <i class="stage-tab__dot is-pr"></i>
                <span>PR发布</span>
                <span class="stage-tab__meta">{{
                  prPipelines.length ? '已初始化' : '未初始化'
                }}</span>
              </span>
              <publish-config-panel
                :service-id="serviceId"
                :service-name="serviceName"
                stage="pr"
                :pipelines="pipelines"
                :loading="pipelinesLoading"
                @refresh="loadPipelines"
                @changed="loadPipelines"
              />
            </el-tab-pane>
            <el-tab-pane name="staging">
              <span slot="label" class="stage-tab">
                <i class="stage-tab__dot is-staging"></i>
                <span>预发环境</span>
                <span class="stage-tab__meta">{{
                  stagingPipelines.length ? '已初始化' : '未初始化'
                }}</span>
              </span>
              <publish-config-panel
                :service-id="serviceId"
                :service-name="serviceName"
                stage="staging"
                :pipelines="pipelines"
                :loading="pipelinesLoading"
                @refresh="loadPipelines"
                @changed="loadPipelines"
              />
            </el-tab-pane>
            <el-tab-pane name="prod">
              <span slot="label" class="stage-tab">
                <i class="stage-tab__dot is-prod"></i>
                <span>生产环境</span>
                <span class="stage-tab__meta">{{
                  prodPipelines.length ? '已初始化' : '未初始化'
                }}</span>
              </span>
              <publish-config-panel
                :service-id="serviceId"
                :service-name="serviceName"
                stage="prod"
                :pipelines="pipelines"
                :loading="pipelinesLoading"
                @refresh="loadPipelines"
                @changed="loadPipelines"
              />
            </el-tab-pane>
          </el-tabs>
        </div>
        <service-edit-panel
          v-else
          ref="servicePanel"
          :service="service"
          @saved="onServiceSaved"
        />
      </div>
    </div>
  </el-drawer>
</template>
<script>
import serviceApi from '../../../http/Service'
import userApi from '../../../http/User'
import pipelineApi from '../../../http/Pipeline'
import PublishConfigPanel from '../../pipeline/comp/publish-config-panel.vue'
import ServiceEditPanel from './service-edit-panel.vue'

// 应用配置抽屉宽度：支持拖动左边缘调节，宽度持久化到 localStorage
const DRAWER_WIDTH_STORAGE_KEY = 'wd-app-config-drawer-width'
const DRAWER_WIDTH_DEFAULT = 820
const DRAWER_WIDTH_MIN = 560

function clampDrawerWidth(width) {
  const viewportMax = Math.max(
    DRAWER_WIDTH_MIN,
    typeof window !== 'undefined' ? window.innerWidth : DRAWER_WIDTH_DEFAULT
  )
  const numeric = Number(width)
  const safeWidth = Number.isFinite(numeric) ? numeric : DRAWER_WIDTH_DEFAULT
  return Math.min(Math.max(Math.round(safeWidth), DRAWER_WIDTH_MIN), viewportMax)
}

function readDrawerWidth() {
  try {
    const saved = window.localStorage.getItem(DRAWER_WIDTH_STORAGE_KEY)
    if (saved) {
      const parsed = Number(saved)
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed
      }
    }
  } catch (e) {
    // localStorage 不可用时使用默认宽度
  }
  return DRAWER_WIDTH_DEFAULT
}

export default {
  name: 'ServiceAppConfigDrawer',
  components: { PublishConfigPanel, ServiceEditPanel },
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
    // 服务行数据（含 serviceConfig）：供「服务信息」分区编辑使用
    service: {
      type: Object,
      default: null,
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
      activeSection: 'service',
      activeStage: 'dev',
      pipelines: [],
      pipelinesLoading: false,
      drawerWidth: clampDrawerWidth(readDrawerWidth()),
      drawerResizing: false,
      drawerResizeStartX: 0,
      drawerResizeStartWidth: 0,
    }
  },
  computed: {
    drawerSize() {
      return `${this.drawerWidth}px`
    },
    initialOfService() {
      const name = (this.serviceName || this.serviceId || '').trim()
      return name ? name.charAt(0).toUpperCase() : 'A'
    },
    devPipelines() {
      return this.pipelines.filter((e) => !e || !e.stage || e.stage == 'dev')
    },
    // PR发布阶段：每个服务固定一条 PR 发布流水线（stage=pr）
    prPipelines() {
      return this.pipelines.filter((e) => e && String(e.stage) == 'pr')
    },
    stagingPipelines() {
      return this.pipelines.filter((e) => e && e.stage == 'staging')
    },
    prodPipelines() {
      return this.pipelines.filter((e) => e && e.stage == 'prod')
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
      this.pipelines = []
      this.activeSection = 'service'
      this.activeStage = 'dev'
      this.loadMembers()
      this.loadPipelines()
      // 重新打开抽屉时回到只读模式，并恢复为当前保存的服务配置
      this.$nextTick(() => {
        const panel = this.$refs.servicePanel
        if (panel) {
          panel.resetEditing()
        }
      })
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
    loadPipelines() {
      if (!this.serviceId) {
        this.pipelines = []
        return
      }
      this.pipelinesLoading = true
      pipelineApi
        .pipelineList(this.serviceId)
        .then((res) => {
          this.pipelines = res.data || []
        })
        .catch(() => {
          this.pipelines = []
        })
        .finally(() => {
          this.pipelinesLoading = false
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
    // 拖动抽屉左边缘调节宽度：向左拖变宽，向右拖变窄
    startDrawerResize(event) {
      if (event.button !== 0) {
        return
      }
      const drawerEl = event.currentTarget.closest('.el-drawer')
      this.drawerResizeStartWidth = drawerEl
        ? drawerEl.getBoundingClientRect().width
        : this.drawerWidth
      this.drawerResizeStartX = event.clientX
      this.drawerResizing = true
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
      document.addEventListener('mousemove', this.onDrawerResizeMove)
      document.addEventListener('mouseup', this.onDrawerResizeEnd)
    },
    onDrawerResizeMove(event) {
      if (!this.drawerResizing) {
        return
      }
      const delta = this.drawerResizeStartX - event.clientX
      this.drawerWidth = clampDrawerWidth(
        this.drawerResizeStartWidth + delta
      )
    },
    onDrawerResizeEnd() {
      if (!this.drawerResizing) {
        return
      }
      this.drawerResizing = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', this.onDrawerResizeMove)
      document.removeEventListener('mouseup', this.onDrawerResizeEnd)
      this.saveDrawerWidth()
    },
    saveDrawerWidth() {
      try {
        window.localStorage.setItem(
          DRAWER_WIDTH_STORAGE_KEY,
          String(this.drawerWidth)
        )
      } catch (e) {
        // localStorage 不可用时忽略持久化
      }
    },
    // 双击拖动手柄恢复默认宽度
    resetDrawerWidth() {
      this.drawerWidth = clampDrawerWidth(DRAWER_WIDTH_DEFAULT)
      try {
        window.localStorage.removeItem(DRAWER_WIDTH_STORAGE_KEY)
      } catch (e) {
        // localStorage 不可用时忽略
      }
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
    onServiceSaved(payload) {
      this.$emit('saved', payload)
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
  beforeDestroy() {
    if (this.drawerResizing) {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', this.onDrawerResizeMove)
      document.removeEventListener('mouseup', this.onDrawerResizeEnd)
    }
  },
}
</script>
<style lang="less" scoped>
/* 抽屉 body 让出滚动权给内部容器，便于左边缘把手固定不随内容滚动 */
.app-config-drawer ::v-deep .el-drawer__body {
  padding: 0;
  overflow: hidden;
}

.acd {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
}

/* 左边缘拖拽把手：悬停 / 拖拽时高亮并显示当前宽度（与执行详情抽屉一致） */
.acd__resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  width: 14px;
  cursor: col-resize;
  background: transparent;
  transition: background 0.16s ease;
}

.acd__resizer::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 2px;
  background: transparent;
  transition: background 0.16s ease;
}

/* 居中抓手：常驻显示，带三点拖拽纹 */
.acd__resizer::after {
  --grip-dot: var(--wd-text-2);
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  width: 10px;
  height: 44px;
  margin-top: -22px;
  border: 1px solid var(--wd-border-strong);
  border-left: none;
  border-radius: 0 8px 8px 0;
  background-color: var(--wd-surface-2);
  background-image: radial-gradient(
      circle,
      var(--grip-dot) 1.5px,
      transparent 1.6px
    ),
    radial-gradient(circle, var(--grip-dot) 1.5px, transparent 1.6px),
    radial-gradient(circle, var(--grip-dot) 1.5px, transparent 1.6px);
  background-position: center 12px, center center, center calc(100% - 12px);
  background-size: 4px 4px;
  background-repeat: no-repeat;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.acd__resizer:hover,
.acd__resizer.is-active {
  background: var(--wd-brand-soft);
}

.acd__resizer:hover::before,
.acd__resizer.is-active::before {
  background: var(--wd-brand);
}

.acd__resizer:hover::after,
.acd__resizer.is-active::after {
  --grip-dot: #fff;
  border-color: var(--wd-brand);
  background-color: var(--wd-brand);
}

/* 悬停 / 拖拽时在抓手右侧展示操作提示 / 当前宽度 */
.acd__resizer-tip {
  position: absolute;
  top: 50%;
  left: 18px;
  transform: translateY(-50%);
  padding: 4px 9px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-3);
  box-shadow: var(--wd-shadow);
  color: var(--wd-text-1);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.16s ease;
}

.acd__resizer:hover .acd__resizer-tip,
.acd__resizer.is-active .acd__resizer-tip {
  opacity: 1;
}

.config-body {
  box-sizing: border-box;
  height: 100%;
  padding: 0 20px 24px;
  overflow-y: auto;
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

/* 分区切换：环境流水线配置 / 应用成员 */
.config-switch {
  display: flex;
  align-items: center;
  margin-top: 12px;
}

.config-switch ::v-deep .el-radio-button__inner {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/* 环境流水线 tab */
.stage-tabs ::v-deep .el-tabs__header {
  margin: 0;
  padding: 6px 16px 0;
}

.stage-tabs ::v-deep .el-tabs__nav-wrap::after {
  height: 1px;
  background: var(--wd-border);
}

.stage-tabs ::v-deep .el-tabs__item {
  height: 36px;
  line-height: 36px;
  font-size: 13px;
}

.stage-tabs ::v-deep .el-tabs__content {
  padding: 0 0 8px;
}

.stage-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.stage-tab__dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;

  &.is-dev {
    background: var(--wd-brand);
  }

  &.is-pr {
    background: var(--wd-purple);
  }

  &.is-staging {
    background: var(--wd-warning, #e6a23c);
  }

  &.is-prod {
    background: var(--wd-danger);
  }
}

.stage-tab__meta {
  font-size: 11px;
  color: var(--wd-text-3);
  font-weight: 400;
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
