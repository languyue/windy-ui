<template>
  <div class="app-shell" :class="{ 'is-collapsed': collapsed }">
    <!-- 左侧导航 -->
    <aside class="app-aside">
      <div class="app-brand">
        <img class="app-brand__logo" :src="logoUrl" alt="Windy" />
        <span v-show="!collapsed" class="app-brand__text"
          >Windy<span class="app-brand__dot">.</span></span
        >
      </div>

      <nav class="app-nav">
        <div v-for="group in menuGroups" :key="group.key" class="app-nav__group">
          <p v-if="group.title && !collapsed" class="app-nav__caption">
            {{ group.title }}
          </p>
          <span v-else-if="!group.title && !collapsed" class="app-nav__gap"></span>
          <el-tooltip
            v-for="item in group.items"
            :key="item.key"
            :content="item.label"
            placement="right"
            :disabled="!collapsed"
          >
            <a
              class="app-nav__item"
              :class="{ 'is-active': isActive(item) }"
              @click="handleSelect(item)"
            >
              <i class="app-nav__icon" :class="item.icon"></i>
              <span v-show="!collapsed" class="app-nav__label">{{ item.label }}</span>
            </a>
          </el-tooltip>
        </div>
      </nav>

      <div class="app-aside__footer" @click="collapsed = !collapsed">
        <i :class="collapsed ? 'el-icon-s-unfold' : 'el-icon-s-fold'"></i>
        <span v-show="!collapsed">收起菜单</span>
      </div>
    </aside>

    <!-- 主区域 -->
    <div class="app-body">
      <header class="app-topbar">
        <el-breadcrumb separator="/" class="app-breadcrumb">
          <el-breadcrumb-item :to="{ path: '/' }">
            <i class="el-icon-s-home"></i>
          </el-breadcrumb-item>
          <el-breadcrumb-item v-for="(crumb, i) in breadcrumb" :key="i">{{
            crumb
          }}</el-breadcrumb-item>
        </el-breadcrumb>

        <div class="app-topbar__actions">
          <a
            class="app-topbar__link"
            href="https://github.com/languyue/Windy"
            target="_blank"
            rel="noopener"
          >
            <img src="../assets/github-mark.svg" width="18" height="18" alt="GitHub" />
          </a>
          <el-divider direction="vertical"></el-divider>
          <el-dropdown trigger="click" @command="handleClick">
            <span class="app-user">
              <span class="app-user__avatar">{{ avatarText }}</span>
              <span class="app-user__name">{{
                user.nickName || user.userName || '未登录'
              }}</span>
              <i class="el-icon-arrow-down app-user__caret"></i>
            </span>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item command="profile" icon="el-icon-user"
                >个人信息</el-dropdown-item
              >
              <el-dropdown-item command="logout" icon="el-icon-switch-button" divided
                >退出登录</el-dropdown-item
              >
            </el-dropdown-menu>
          </el-dropdown>
        </div>
      </header>

      <main class="app-main">
        <transition name="page-fade" mode="out-in">
          <router-view></router-view>
        </transition>
      </main>
    </div>

    <el-drawer
      title="节点监控"
      :visible.sync="showDrawer"
      direction="rtl"
      size="72%"
      custom-class="app-drawer"
    >
      <monitor />
    </el-drawer>
  </div>
</template>
<script>
import resourceApi from '../http/Resource'
import userApi from '../http/User'
import cookies from 'js-cookie'
import imageLogo from '../assets/windy-white.png'
import menuList from '../lib/menu'
import monitor from './service/monitor.vue'
export default {
  components: {
    monitor,
  },
  data() {
    return {
      user: {},
      logoUrl: imageLogo,
      showDrawer: false,
      collapsed: false,
    }
  },
  computed: {
    menuGroups() {
      const rbac = this.$store.state.rbacList || []
      // rbac 为空（尚未加载）时全部展示，与 v-auth 指令的既有行为保持一致
      const allow = (code) => rbac.length === 0 || !code || rbac.includes(code)
      return menuList
        .filter((g) => allow(g.auth))
        .map((g) => ({ ...g, items: g.items.filter((i) => allow(i.auth)) }))
        .filter((g) => g.items.length > 0)
    },
    breadcrumb() {
      const hit = menuList
        .flatMap((g) =>
          g.title
            ? g.items.map((i) => ({ ...i, group: g.title }))
            : g.items.map((i) => ({ ...i, group: '' }))
        )
        .find((i) => i.path === this.$route.path)
      if (!hit) return this.$route.name ? [this.$route.name] : []
      return hit.group ? [hit.group, hit.label] : [hit.label]
    },
    avatarText() {
      const name = this.user.nickName || this.user.userName || ''
      return name ? name.charAt(0).toUpperCase() : 'U'
    },
  },
  methods: {
    getUserMenus() {
      resourceApi.getUserMenuList().then((res) => {
        let array = []
        res.data.forEach((element) => {
          array.push(element.content)
        })

        this.$store.commit('UPDATE_RBAC_LIST', array)
      })
    },
    isActive(item) {
      return item.path === this.$route.path
    },
    handleSelect(item) {
      if (item.external) {
        window.open(item.external, '_blank')
        return
      }
      if (item.drawer === 'monitor') {
        this.showDrawer = true
        return
      }
      if (item.path === this.$route.path) return // 避免重复导航报错
      this.$router.push({ path: item.path })
    },
    handleClick(command) {
      if (command == 'logout') {
        userApi.logout().then(() => {
          cookies.remove('token')
          this.$store.commit('UPDATE_SERVICE_ID', '')
          this.$router.push({ path: '/login' })
        })
      }
      if (command == 'profile') {
        this.$router.push({ path: '/user' })
      }
    },
  },
  mounted() {
    userApi.getUserDetail().then((res) => {
      this.user = res.data
    })
    this.getUserMenus()
  },
}
</script>
<style lang="less" scoped>
.app-shell {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

/* ------------------------------------------------------------- 左侧导航 */
.app-aside {
  width: var(--wd-aside-width);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #0b1322, #080e19);
  border-right: 1px solid var(--wd-border);
  transition: width 0.22s ease;
}

.is-collapsed .app-aside {
  width: var(--wd-aside-width-collapsed);
}

.app-brand {
  height: var(--wd-topbar-height);
  padding: 0 var(--wd-s4);
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  flex-shrink: 0;
  overflow: hidden;
}

.app-brand__logo {
  height: 26px;
  flex-shrink: 0;
}

.is-collapsed .app-brand {
  justify-content: center;
  padding: 0;
}

.app-brand__text {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: var(--wd-text-1);
  white-space: nowrap;
}

.app-brand__dot {
  color: var(--wd-brand-cyan);
}

.app-nav {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.app-nav__group {
  padding-bottom: var(--wd-s2);
}

.app-nav__caption {
  margin: 0;
  padding: 12px 20px 6px;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.app-nav__gap {
  display: block;
  height: 1px;
  margin: 8px 16px;
  background: var(--wd-border);
}

.app-nav__item {
  position: relative;
  height: 38px;
  margin: 2px 10px;
  padding: 0 var(--wd-s3);
  border-radius: var(--wd-radius-sm);
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13.5px;
  color: var(--wd-text-2);
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  text-decoration: none;
  transition: background 0.16s ease, color 0.16s ease;
}

.app-nav__item:hover {
  background: rgba(255, 255, 255, 0.045);
  color: var(--wd-text-1);
}

/* 折叠后只剩图标，水平居中 */
.is-collapsed .app-nav__item {
  justify-content: center;
  padding: 0;
}

.app-nav__item.is-active {
  color: #fff;
  background: linear-gradient(90deg, rgba(59, 130, 246, 0.24), rgba(34, 211, 238, 0.08));
  box-shadow: inset 0 0 0 1px rgba(59, 130, 246, 0.28);
}

.is-active::before {
  content: '';
  position: absolute;
  left: -10px;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 18px;
  border-radius: 0 3px 3px 0;
  background: linear-gradient(180deg, var(--wd-brand), var(--wd-brand-cyan));
  box-shadow: 0 0 12px var(--wd-brand-glow);
}

.app-nav__icon {
  font-size: 16px;
  color: var(--wd-text-3);
  flex-shrink: 0;
}

.app-nav__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-nav__item.is-active .app-nav__icon {
  color: var(--wd-brand-hover);
}

.app-aside__footer {
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--wd-s2);
  border-top: 1px solid var(--wd-border);
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
  user-select: none;
  transition: color 0.16s ease;
}

.app-aside__footer:hover {
  color: var(--wd-text-1);
}

/* --------------------------------------------------------------- 主区域 */
.app-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.app-topbar {
  height: var(--wd-topbar-height);
  padding: 0 var(--wd-s5);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s4);
  background: rgba(10, 16, 28, 0.72);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--wd-border);
}

.app-breadcrumb {
  font-size: 13px;
  min-width: 0;
}

.app-topbar__actions {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  flex-shrink: 0;
}

.app-topbar__link {
  display: flex;
  align-items: center;
  opacity: 0.75;
  text-decoration: none;
  transition: opacity 0.16s ease;
}

.app-topbar__link:hover {
  opacity: 1;
}

.app-user {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  cursor: pointer;
  font-size: 13px;
  color: var(--wd-text-2);
  transition: color 0.16s ease;
}

.app-user:hover {
  color: var(--wd-text-1);
}

.app-user__avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #fff;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
}

.app-user__name {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-user__caret {
  font-size: 12px;
  color: var(--wd-text-3);
}

.app-main {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
</style>
