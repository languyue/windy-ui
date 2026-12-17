<template>
  <div class="space-page">
    <div v-if="!spacesLoaded" v-loading="true" class="space-loading"></div>

    <div v-else-if="!hasSpace" class="space-welcome">
      <i class="el-icon-folder-opened space-welcome__icon" />
      <p class="space-welcome__title">你还未加入任何空间</p>
      <p class="space-welcome__desc">
        可以创建一个新空间并邀请成员，或联系空间管理员邀请你加入空间。
      </p>
      <el-button type="primary" icon="el-icon-plus" @click="openCreateSpace"
        >创建空间</el-button
      >
    </div>

    <template v-else>
    <header class="space-head">
      <el-popover
        placement="bottom-start"
        v-model="showPop"
        :width="420"
        trigger="click"
        popper-class="space-switcher-popper"
        :visible-arrow="false"
      >
        <spaceList
          :space="spaceId"
          @switchSpace="selecteSpace"
          @close="showPop = false"
          @changed="getSpaceList"
        ></spaceList>
        <div slot="reference" class="space-identity">
          <span class="space-identity__logo">{{ spaceInitial }}</span>
          <span class="space-identity__name">{{ spaceName || '选择空间' }}</span>
          <i class="el-icon-arrow-down space-identity__caret" />
        </div>
      </el-popover>

      <nav class="space-nav">
        <a
          v-for="tab in tabs"
          :key="tab.index"
          class="space-nav__item"
          :class="{ 'is-active': showIndex == tab.index }"
          @click="selectMenu(tab.index)"
          >{{ tab.label }}</a
        >
      </nav>

      <div class="space-members">
        <el-button
          v-if="spaceAdmin"
          class="space-members__invite"
          size="mini"
          type="primary"
          icon="el-icon-plus"
          @click="openInviteMember"
          >邀请成员</el-button
        >
        <button
          v-if="members.length || !spaceAdmin"
          type="button"
          class="space-members__trigger"
          :class="{ 'is-admin': spaceAdmin }"
          title="空间成员管理"
          @click="openMemberDialog"
        >
          <span v-if="members.length" class="space-members__stack">
            <i
              v-for="m in visibleMembers"
              :key="m.userId"
              class="space-members__avatar"
              >{{ initialOf(m) }}</i
            >
          </span>
          <i v-else class="el-icon-user space-members__icon" />
          <span class="space-members__label">空间成员</span>
          <span v-if="members.length" class="space-members__count">{{
            members.length
          }}</span>
        </button>
      </div>
    </header>

    <el-dialog
      title="空间成员管理"
      :visible.sync="memberDialog"
      width="460px"
      append-to-body
    >
      <div class="member-panel">
        <div class="member-panel__head">
          <span>共 {{ members.length }} 位成员</span>
          <em>{{ spaceName || '当前空间' }}</em>
        </div>

        <div v-if="spaceAdmin" class="member-panel__add">
          <p class="member-panel__add-title">添加成员</p>
          <el-select
            ref="memberSelect"
            v-model="addingUserId"
            popper-class="space-member-select"
            size="small"
            filterable
            remote
            clearable
            :remote-method="searchUser"
            :loading="userLoading"
            placeholder="搜索用户名 / 昵称后添加"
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

        <ul v-if="members.length" class="member-panel__list">
          <li v-for="m in members" :key="m.userId" class="member-item">
            <span class="member-item__avatar">{{ initialOf(m) }}</span>
            <span class="member-item__name">{{ nameOf(m) }}</span>
            <span
              v-if="isSpaceCreator(m)"
              class="member-item__badge"
              title="空间创建者，不可被移出空间"
              >管理员</span
            >
            <span class="member-item__id">{{ m.userId }}</span>
            <el-button
              v-if="spaceAdmin"
              class="member-item__remove"
              type="text"
              size="mini"
              :disabled="isSpaceCreator(m)"
              :title="
                isSpaceCreator(m) ? '空间创建者，不可被移出空间' : '移出成员'
              "
              :loading="removingUserId === m.userId"
              @click="removeMember(m)"
              >移出</el-button
            >
          </li>
        </ul>
        <p v-else class="member-panel__empty">
          {{
            spaceAdmin
              ? '这个空间还没有成员，在上方搜索用户后添加'
              : '这个空间还没有成员'
          }}
        </p>

        <p v-if="!spaceAdmin" class="member-panel__tip">
          仅空间管理员可添加或移出成员
        </p>
      </div>
      <span slot="footer">
        <el-button size="small" @click="memberDialog = false">关 闭</el-button>
      </span>
    </el-dialog>

    <div class="space-body">
      <demand v-if="showIndex == 1" :space="spaceId"></demand>
      <iteration
        v-else-if="showIndex == 3"
        :space="spaceId"
        :initial-iteration="initialIterationId"
      ></iteration>
      <bug v-else-if="showIndex == 2" :space="spaceId"></bug>
      <div v-else class="space-empty">
        <i class="el-icon-document space-empty__icon" />
        <p class="space-empty__title">文档</p>
        <p class="space-empty__desc">
          当前版本尚未接入空间文档模块，接入后在此展示目录与正文。
        </p>
      </div>
    </div>
    </template>

    <el-dialog
      title="创建空间"
      :visible.sync="createSpaceDialog"
      width="440px"
      append-to-body
    >
      <el-form
        ref="createSpaceForm"
        :model="createSpaceForm"
        :rules="createSpaceRules"
        label-width="80px"
        size="mini"
      >
        <el-form-item label="空间名称" prop="spaceName">
          <el-input
            v-model="createSpaceForm.spaceName"
            placeholder="请输入空间名称"
          />
        </el-form-item>
        <el-form-item label="空间描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 8 }"
            v-model="createSpaceForm.description"
            placeholder="请输入空间描述信息"
          />
        </el-form-item>
      </el-form>
      <span slot="footer">
        <el-button size="small" @click="createSpaceDialog = false"
          >取 消</el-button
        >
        <el-button
          size="small"
          type="primary"
          :loading="creatingSpace"
          @click="submitCreateSpace"
          >确 定</el-button
        >
      </span>
    </el-dialog>
  </div>
</template>
<script>
import bug from '../demand/bug.vue'
import iteration from '../demand/iteration.vue'
import demand from '../demand/demand.vue'
import spaceList from '../demand/space-list.vue'
import spaceApi from '../../http/Space'
import userApi from '../../http/User'
import memberSource from '../../lib/space-member-source'
export default {
  components: {
    bug,
    demand,
    iteration,
    spaceList,
  },
  data() {
    const query = this.$route.query || {}
    return {
      showIndex: query.tab || '1',
      showPop: false,
      spacesLoaded: false,
      spaceName: '',
      spaceId: query.spaceId || '',
      // 当前用户是否当前空间的管理员（即空间创建者）
      spaceAdmin: false,
      spaceOwnerId: '',
      // 从需求详情跳过来时，迭代页直接打开对应迭代
      initialIterationId: query.iterationId || '',
      // 顺序与空间内导航一致：需求 / 缺陷 / 迭代 / 文档
      tabs: [
        { index: '1', label: '需求' },
        { index: '2', label: '缺陷' },
        { index: '3', label: '迭代' },
        { index: '4', label: '文档' },
      ],
      members: [],
      userOptions: [],
      addingUserId: '',
      userLoading: false,
      removingUserId: '',
      memberDialog: false,
      createSpaceDialog: false,
      creatingSpace: false,
      createSpaceForm: {
        spaceName: '',
        description: '',
      },
      createSpaceRules: {
        spaceName: [
          { required: true, message: '请输入空间名称', trigger: 'blur' },
          { min: 2, message: '空间名称最少2个字符', trigger: 'blur' },
        ],
        description: [
          { required: true, message: '请输入空间描述', trigger: 'change' },
        ],
      },
    }
  },
  computed: {
    hasSpace() {
      return !!this.spaceId
    },
    spaceInitial() {
      return this.spaceName ? this.spaceName.charAt(0) : 'W'
    },
    // 头像堆叠只展示前 4 位，其余看人数
    visibleMembers() {
      return this.members.slice(0, 4)
    },
  },
  watch: {
    spaceId(val) {
      if (val) {
        this.loadMembers()
      }
    },
    // 已经在空间页时，从需求详情点击空间/迭代只改 query，需要同步切页
    '$route.query'(query) {
      if (this.$route.name !== 'Space') return
      const spaceId = query.spaceId || ''
      if (spaceId && spaceId !== this.spaceId) {
        this.spaceId = spaceId
        this.spaceName = ''
        this.spaceAdmin = false
        this.spaceOwnerId = ''
        this.getSpaceList()
      }
      if (query.tab) {
        this.showIndex = query.tab
      }
      this.initialIterationId = query.iterationId || ''
    },
  },
  methods: {
    applySpace(space) {
      this.spaceName = space.spaceName || ''
      this.spaceId = space.spaceId || ''
      this.spaceAdmin = space.admin === true
      this.spaceOwnerId = space.userId || ''
    },
    selecteSpace(space) {
      this.applySpace(space)
      this.initialIterationId = ''
      this.showPop = false
      this.$store.commit('UPDATE_SPACE', this.spaceId)
    },
    selectMenu(index) {
      this.showIndex = index
      if (index != 3) {
        this.initialIterationId = ''
      }
      // 手动切 tab 时同步地址栏，避免从需求详情再次跳转时 query 还是旧值
      if (String(this.$route.query.tab || '') === String(index)) return
      this.$router
        .replace({
          path: '/space',
          query: { spaceId: this.spaceId, tab: index },
        })
        .catch(() => {})
    },
    getSpaceList() {
      spaceApi
        .getSpaceList()
        .then((res) => {
          const list = res.data || []
          this.spacesLoaded = true
          if (!list.length) {
            this.spaceId = ''
            this.spaceName = ''
            this.spaceAdmin = false
            this.spaceOwnerId = ''
            this.members = []
            this.$store.commit('UPDATE_SPACE', '')
            return
          }
          const prevSpaceId = this.spaceId
          let current = list.find((item) => item.spaceId === prevSpaceId)
          if (!current) {
            current = list[0]
          }
          this.applySpace(current)
          this.$store.commit('UPDATE_SPACE', this.spaceId)
          // spaceId 未变化时 watcher 不会触发，这里手动加载成员
          if (this.spaceId === prevSpaceId) {
            this.loadMembers()
          }
        })
        .catch(() => {
          this.spacesLoaded = true
          this.spaceId = ''
          this.spaceName = ''
          this.spaceAdmin = false
          this.spaceOwnerId = ''
          this.members = []
          this.$store.commit('UPDATE_SPACE', '')
        })
    },
    // ------------------------------------------------------------------ 创建
    openCreateSpace() {
      this.createSpaceForm = { spaceName: '', description: '' }
      this.createSpaceDialog = true
    },
    submitCreateSpace() {
      this.$refs.createSpaceForm.validate((valid) => {
        if (!valid) return
        this.creatingSpace = true
        spaceApi
          .createSpace(this.createSpaceForm)
          .then((res) => {
            const created = res.data
            if (created && created.spaceId) {
              this.$notify.success('创建空间成功')
              this.createSpaceDialog = false
              this.applySpace({ ...created, admin: true })
              this.$store.commit('UPDATE_SPACE', this.spaceId)
              this.getSpaceList()
            } else {
              this.$notify.error('创建空间失败')
            }
          })
          .catch(() => {})
          .finally(() => {
            this.creatingSpace = false
          })
      })
    },
    // ------------------------------------------------------------------ 成员
    openMemberDialog() {
      if (!this.spaceId) return
      this.memberDialog = true
      if (this.spaceAdmin && !this.userOptions.length) {
        this.searchUser('')
      }
    },
    openInviteMember() {
      this.openMemberDialog()
      this.$nextTick(() => {
        const select = this.$refs.memberSelect
        if (select && select.focus) {
          select.focus()
        }
      })
    },
    loadMembers() {
      memberSource
        .queryMembers(this.spaceId)
        .then((list) => {
          this.members = list || []
        })
        .catch(() => {
          this.members = []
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
          this.userLoading = false
        })
        .catch(() => {
          this.userOptions = []
          this.userLoading = false
        })
    },
    addMember(userId) {
      if (!userId || !this.spaceAdmin) {
        return
      }
      const user = this.userOptions.find((item) => item.userId === userId) || {
        userId: userId,
      }
      memberSource
        .addMember(this.spaceId, user)
        .then((list) => {
          this.members = list || []
          // 已加入的不再出现在待选项里，避免重复选中
          this.userOptions = this.userOptions.filter(
            (item) => item.userId !== user.userId
          )
          this.addingUserId = ''
          this.$notify.success(`已将 ${this.nameOf(user)} 添加到空间`)
        })
        .catch(() => {
          this.addingUserId = ''
        })
    },
    removeMember(member) {
      if (!this.spaceAdmin || this.isSpaceCreator(member)) return
      if (this.removingUserId) return
      this.removingUserId = member.userId
      memberSource
        .checkUnfinished(this.spaceId, member.userId)
        .then((unfinished) => {
          this.removingUserId = ''
          const demandCount = unfinished.demandCount || 0
          const bugCount = unfinished.bugCount || 0
          if (demandCount > 0 || bugCount > 0) {
            const detail = []
            if (demandCount > 0) detail.push(`${demandCount} 个未完成需求`)
            if (bugCount > 0) detail.push(`${bugCount} 个未完成缺陷`)
            this.$confirm(
              `${this.nameOf(member)} 在空间下还有 ${detail.join(
                '、'
              )}，请先将其流转至终态后再移出；如需立即移出，可强制移除。`,
              '存在未完成工作项',
              {
                type: 'warning',
                confirmButtonText: '强制移除',
                cancelButtonText: '暂不移出',
              }
            )
              .then(() => {
                this.doRemoveMember(member, true)
              })
              .catch(() => {})
            return
          }
          this.$confirm(
            `确认将 ${this.nameOf(
              member
            )} 移出空间？移出后TA将无法查看空间及空间下的数据。`,
            '移出成员',
            {
              type: 'warning',
              confirmButtonText: '移 出',
              cancelButtonText: '取 消',
            }
          )
            .then(() => {
              this.doRemoveMember(member, false)
            })
            .catch(() => {})
        })
        .catch(() => {
          this.removingUserId = ''
        })
    },
    doRemoveMember(member, force) {
      this.removingUserId = member.userId
      memberSource
        .removeMember(this.spaceId, member.userId, force)
        .then((list) => {
          this.members = list || []
          this.removingUserId = ''
          this.$notify.success(
            force
              ? `已强制移出成员 ${this.nameOf(member)}`
              : `已将 ${this.nameOf(member)} 移出空间`
          )
          // 移出后恢复为可选项
          if (this.memberDialog) {
            this.searchUser('')
          }
        })
        .catch(() => {
          this.removingUserId = ''
        })
    },
    isSpaceCreator(member) {
      if (!member) return false
      if (member.admin === true) return true
      return !!this.spaceOwnerId && member.userId === this.spaceOwnerId
    },
    nameOf(user) {
      return (
        user.nickName || user.userName || user.label || user.userId || '未知用户'
      )
    },
    initialOf(user) {
      return this.nameOf(user).charAt(0).toUpperCase()
    },
  },
  created() {
    this.getSpaceList()
  },
}
</script>
<style lang="less" scoped>
.space-page {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s4);
  padding: var(--wd-s3) var(--wd-s5) var(--wd-s5);
  min-height: 100%;
}

.space-loading {
  flex: 1;
  min-height: 240px;
}

/* --------------------------------------------- 无空间空态 */
.space-welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--wd-s3);
  min-height: 360px;
  padding: var(--wd-s6) var(--wd-s5);
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.space-welcome__icon {
  font-size: 30px;
  color: var(--wd-text-3);
}

.space-welcome__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.space-welcome__desc {
  margin: 0;
  max-width: 420px;
  font-size: 12.5px;
  line-height: 1.7;
  text-align: center;
  color: var(--wd-text-3);
}

/* --------------------------------------------- 空间标识 + 一级导航 */
.space-head {
  display: flex;
  align-items: flex-end;
  gap: var(--wd-s5);
  border-bottom: 1px solid var(--wd-border);
}

.space-identity {
  display: inline-flex;
  align-items: center;
  gap: var(--wd-s2);
  height: 40px;
  padding-right: var(--wd-s2);
  cursor: pointer;
  user-select: none;
}

.space-identity__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 4px 12px -6px var(--wd-brand-glow);
}

.space-identity__name {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.space-identity:hover .space-identity__name {
  color: var(--wd-brand-hover);
}

.space-identity__caret {
  font-size: 12px;
  color: var(--wd-text-3);
}

.space-nav {
  display: flex;
  align-items: center;
  gap: var(--wd-s5);
}

.space-nav__item {
  position: relative;
  height: 40px;
  line-height: 40px;
  font-size: 14px;
  color: var(--wd-text-2);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.16s ease;
}

.space-nav__item:hover {
  color: var(--wd-text-1);
}

.space-nav__item.is-active {
  color: var(--wd-brand-hover);
  font-weight: 500;
}

.space-nav__item.is-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: linear-gradient(90deg, var(--wd-brand), var(--wd-brand-cyan));
}

/* --------------------------------------------- 空间成员 */
.space-members {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  margin-left: auto;
  padding-bottom: var(--wd-s2);
}

.space-members__invite {
  height: 28px;
  padding: 6px 12px;
}

.space-members__trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--wd-border);
  border-radius: 14px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}

.space-members__trigger:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-2);
  color: var(--wd-text-1);
}

.space-members__trigger.is-admin {
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}

.space-members__trigger.is-admin:hover {
  border-color: var(--wd-brand-hover);
  color: var(--wd-brand-hover);
}

.space-members__icon {
  font-size: 13px;
}

.space-members__count {
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  text-align: center;
}

.space-members__trigger.is-admin .space-members__count {
  background: var(--wd-brand);
  color: #fff;
}

.space-members__stack {
  display: inline-flex;
  align-items: center;
}

.space-members__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-right: -6px;
  border: 1px solid var(--wd-bg);
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 10px;
  font-style: normal;
}

.space-members__label {
  font-size: 12.5px;
  color: inherit;
}

.member-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: var(--wd-s2);
  border-bottom: 1px solid var(--wd-border);
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.member-panel__head em {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 6px;
  height: 16px;
  line-height: 16px;
  border-radius: 8px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  font-style: normal;
  font-weight: 400;
}

.member-panel__empty {
  margin: var(--wd-s4) 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.member-panel__list {
  margin: var(--wd-s2) 0;
  padding: 0;
  list-style: none;
  max-height: 260px;
  overflow-y: auto;
}

.member-panel__add-title {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.member-item {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  height: 34px;
  padding: 0 6px;
  border-radius: var(--wd-radius-xs);
}

.member-item:hover {
  background: var(--wd-surface-2);
}

.member-item__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 11px;
}

.member-item__name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--wd-text-1);
}

.member-item__badge {
  flex-shrink: 0;
  height: 18px;
  line-height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
}

.member-item__id {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.member-item__remove {
  flex-shrink: 0;
  padding: 0 2px;
  font-size: 12px;
  color: var(--wd-text-2);
}

.member-item__remove:hover,
.member-item__remove:focus {
  color: var(--wd-danger);
}

.member-item__remove.is-disabled,
.member-item__remove.is-disabled:hover,
.member-item__remove.is-disabled:focus {
  background: transparent;
  border-color: transparent;
  color: var(--wd-text-3);
  opacity: 0.5;
  cursor: not-allowed;
}

.member-panel__add {
  margin-top: var(--wd-s2);
  padding-bottom: var(--wd-s2);
  border-bottom: 1px solid var(--wd-border);

  ::v-deep .el-select {
    width: 100%;
  }
}

.member-panel__tip {
  margin: var(--wd-s2) 0 0;
  padding-top: var(--wd-s2);
  border-top: 1px solid var(--wd-border);
  font-size: 12px;
  color: var(--wd-text-3);
}

.space-body {
  flex: 1;
  min-height: 0;
}

/* --------------------------------------------- 文档占位（模块未接入） */
.space-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--wd-s2);
  min-height: 320px;
  padding: var(--wd-s6) var(--wd-s5);
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.space-empty__icon {
  font-size: 26px;
  color: var(--wd-text-3);
}

.space-empty__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.space-empty__desc {
  margin: 0;
  max-width: 380px;
  font-size: 12.5px;
  line-height: 1.7;
  text-align: center;
  color: var(--wd-text-3);
}
</style>

<style lang="less">
/* 空间切换弹层：popper 挂在 body 下，组件内 scoped 样式作用不到，必须写全局 */
.space-switcher-popper {
  margin-top: 6px !important;
  padding: 0 !important;
  overflow: hidden;
  border: 1px solid var(--wd-border) !important;
  border-radius: var(--wd-radius) !important;
  background: var(--wd-surface) !important;
  box-shadow: var(--wd-shadow-pop) !important;

  .popper__arrow {
    display: none;
  }
}

/* 成员搜索下拉挂在 body 下，scoped 样式作用不到，放全局块 */
.space-member-select.el-select-dropdown {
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

.space-member-select .member-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  line-height: 20px;
}

.space-member-select .member-option__avatar {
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

.space-member-select .member-option__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: inherit;
}

.space-member-select .member-option__id {
  flex-shrink: 0;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}
</style>
