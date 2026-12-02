<template>
  <div class="space-page">
    <header class="space-head">
      <el-popover placement="bottom-start" v-model="showPop" width="800" trigger="click">
        <spaceList :space="spaceId" @switchSpace="selecteSpace"></spaceList>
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
        <div class="space-members__trigger" title="空间成员" @click="openMemberDialog">
          <span v-if="members.length" class="space-members__stack">
            <i
              v-for="m in visibleMembers"
              :key="m.userId"
              class="space-members__avatar"
              >{{ initialOf(m) }}</i
            >
          </span>
          <span class="space-members__label">
            {{ members.length ? members.length + ' 位成员' : '添加成员' }}
          </span>
        </div>
      </div>
    </header>

    <el-dialog
      title="空间成员"
      :visible.sync="memberDialog"
      width="440px"
      append-to-body
    >
      <div class="member-panel">
        <div class="member-panel__head">
          <span>共 {{ members.length }} 位成员</span>
          <em>{{ spaceName || '当前空间' }}</em>
        </div>

        <ul v-if="members.length" class="member-panel__list">
          <li v-for="m in members" :key="m.userId" class="member-item">
            <span class="member-item__avatar">{{ initialOf(m) }}</span>
            <span class="member-item__name">{{ nameOf(m) }}</span>
            <span class="member-item__id">{{ m.userId }}</span>
            <i
              class="el-icon-close member-item__del"
              title="移出空间"
              @click="removeMember(m)"
            />
          </li>
        </ul>
        <p v-else class="member-panel__empty">
          这个空间还没有成员，搜索用户名或昵称添加
        </p>

        <div class="member-panel__add">
          <el-select
            v-model="addingUserId"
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
            />
          </el-select>
        </div>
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
      spaceName: '',
      spaceId: query.spaceId || '',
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
      memberDialog: false,
    }
  },
  computed: {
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
        this.getSpaceList()
      }
      if (query.tab) {
        this.showIndex = query.tab
      }
      this.initialIterationId = query.iterationId || ''
    },
  },
  methods: {
    selecteSpace(space) {
      this.spaceName = space.spaceName
      this.spaceId = space.spaceId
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
      spaceApi.getSpaceList().then((res) => {
        const list = res.data || []
        if (!this.spaceId) {
          if (!list.length) return
          this.spaceName = list[0].spaceName
          this.spaceId = list[0].spaceId
          this.$store.commit('UPDATE_SPACE', this.spaceId)
          return
        }
        // 带 spaceId 跳转进来时补上空间名称
        if (!this.spaceName) {
          const current = list.find((item) => item.spaceId === this.spaceId)
          if (current) {
            this.spaceName = current.spaceName
          }
        }
      })
    },
    // ------------------------------------------------------------------ 成员
    openMemberDialog() {
      this.memberDialog = true
      if (!this.userOptions.length) {
        this.searchUser('')
      }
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
      if (!userId) {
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
      memberSource
        .removeMember(this.spaceId, member.userId)
        .then((list) => {
          this.members = list || []
          // 移出后恢复为可选项
          if (this.memberDialog) {
            this.searchUser('')
          }
        })
        .catch(() => {})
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
    // 带 spaceId 直达时 watcher 不会触发首次加载
    if (this.spaceId) {
      this.loadMembers()
    }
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
  margin-left: auto;
  padding-bottom: var(--wd-s2);
}

.space-members__trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--wd-s2);
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--wd-border);
  border-radius: 14px;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.space-members__trigger:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-2);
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
  color: var(--wd-text-2);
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

.member-item__id {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.member-item__del {
  color: var(--wd-text-3);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.16s ease, color 0.16s ease;
}

.member-item:hover .member-item__del {
  opacity: 1;
}

.member-item__del:hover {
  color: var(--wd-danger);
}

.member-panel__add {
  padding-top: var(--wd-s2);
  border-top: 1px solid var(--wd-border);

  ::v-deep .el-select {
    width: 100%;
  }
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
