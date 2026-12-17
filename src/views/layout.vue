<template>
  <div class="app-shell" :class="{ 'is-collapsed': collapsed }">
    <!-- 左侧导航 -->
    <aside class="app-aside">
      <div class="app-brand" title="展开 / 收起菜单" @click="toggleAside">
        <img
          class="app-brand__logo"
          :src="logoUrl"
          alt="Windy"
          width="30"
          height="26"
        />
        <span class="app-brand__text">Windy</span>
      </div>

      <nav class="app-nav">
        <div v-for="group in menuGroups" :key="group.key" class="app-nav__group">
          <p v-if="group.title" class="app-nav__caption">{{ group.title }}</p>
          <span v-else class="app-nav__gap"></span>
          <el-tooltip
            v-for="item in group.items"
            :key="item.key"
            :content="item.label"
            placement="right"
            :disabled="!collapsed"
            append-to-body
          >
            <a
              class="app-nav__item"
              :class="{ 'is-active': isActive(item) }"
              @click="handleSelect(item)"
            >
              <i class="app-nav__icon" :class="item.icon"></i>
              <span class="app-nav__label">{{ item.label }}</span>
            </a>
          </el-tooltip>
        </div>
      </nav>

      <div class="app-aside__footer" @click="toggleAside">
        <i :class="collapsed ? 'el-icon-s-unfold' : 'el-icon-s-fold'"></i>
        <span class="app-aside__footer-text">收起菜单</span>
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
          <el-popover
            placement="bottom-end"
            :width="330"
            trigger="click"
            popper-class="theme-popover"
          >
            <div class="theme-panel">
              <p class="theme-panel__head">
                <span class="theme-panel__title">界面主题</span>
                <span class="theme-panel__hint">一键切换整体配色</span>
              </p>
              <div v-for="group in themeGroups" :key="group.key" class="theme-group">
                <p class="theme-group__title">{{ group.label }}</p>
                <div class="theme-grid">
                  <button
                    v-for="t in group.items"
                    :key="t.key"
                    type="button"
                    class="theme-card"
                    :class="{ 'is-active': theme === t.key }"
                    :title="t.desc"
                    @click="changeTheme(t.key)"
                  >
                    <span class="theme-card__swatch" :style="{ background: t.swatch }">
                      <i v-if="theme === t.key" class="el-icon-check theme-card__check"></i>
                    </span>
                    <span class="theme-card__name">{{ t.name }}</span>
                  </button>
                </div>
              </div>
            </div>
            <a
              slot="reference"
              class="app-theme-trigger"
              :title="`切换界面主题（当前：${currentTheme.name}）`"
            >
              <i class="el-icon-brush"></i>
              <span class="app-theme-trigger__label">主题</span>
              <span class="app-theme-trigger__name">{{ currentTheme.name }}</span>
            </a>
          </el-popover>
          <a
            class="app-topbar__link"
            href="https://github.com/languyue/Windy"
            target="_blank"
            rel="noopener"
          >
            <img :src="githubMarkUrl" width="18" height="18" alt="GitHub" />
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
// 侧边栏只显示 26px 高，用缩好的小图，避免每次刷新都要下载/解码 50~128KB 的大图
import imageLogoLight from '../assets/windy-mark-white.png'
import imageLogoDark from '../assets/windy-mark.png'
// GitHub 官方 Invertocat 标志：白色用于暗色主题，黑色用于亮色主题
import imageGithubLight from '../assets/github-mark.svg'
import imageGithubDark from '../assets/github-mark-black.svg'
import menuList from '../lib/menu'
import { THEMES, getTheme, getThemeMeta, applyTheme } from '../lib/theme'
import monitor from './service/monitor.vue'
export default {
  components: {
    monitor,
  },
  data() {
    return {
      user: {},
      showDrawer: false,
      // 左侧菜单默认收起，只留图标栏
      collapsed: true,
      theme: getTheme(),
      themes: THEMES,
    }
  },
  computed: {
    // 当前主题元信息，用于顶栏按钮展示当前主题名称
    currentTheme() {
      return getThemeMeta(this.theme)
    },
    // 暗色主题用白色 logo，亮色主题换回深色 logo
    logoUrl() {
      return getThemeMeta(this.theme).dark ? imageLogoLight : imageLogoDark
    },
    // 顶栏 GitHub 图标随主题明暗切换，避免亮色背景上看不见白色图标
    githubMarkUrl() {
      return getThemeMeta(this.theme).dark ? imageGithubLight : imageGithubDark
    },
    themeGroups() {
      return [
        { key: 'dark', label: '暗色主题', items: this.themes.filter((t) => t.dark) },
        { key: 'light', label: '亮色主题', items: this.themes.filter((t) => !t.dark) },
      ]
    },
    menuGroups() {
      const rbac = this.$store.state.rbacList || []
      // 权限未加载完成前不渲染菜单项，加载后按实际权限码过滤，避免空列表时展示全部
      if (!this.$store.state.rbacLoaded) return []
      const allow = (code) => !code || rbac.includes(code)
      return menuList
        .filter((g) => allow(g.auth))
        .map((g) => ({ ...g, items: g.items.filter((i) => allow(i.auth)) }))
        .filter((g) => g.items.length > 0)
    },
    // 当前命中的菜单项：子路由（如 /pipeline/workbench/dev）按最长前缀归属到所属菜单，
    // 避免 /pipeline/workbench/dev 同时命中 /pipeline 与 /pipeline/workbench
    activeMenu() {
      const path = this.$route.path
      const items = menuList.flatMap((g) =>
        g.title
          ? g.items.map((i) => ({ ...i, group: g.title }))
          : g.items.map((i) => ({ ...i, group: '' }))
      )
      const exact = items.find((i) => i.path === path)
      if (exact) return exact
      const matched = items
        .filter((i) => path.indexOf(i.path + '/') === 0)
        .sort((a, b) => b.path.length - a.path.length)
      return matched[0] || null
    },
    breadcrumb() {
      const hit = this.activeMenu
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
      resourceApi
        .getUserMenuList()
        .then((res) => {
          const array = (res.data || []).map((element) => element.content)
          this.$store.commit('UPDATE_RBAC_LIST', array)
          this.$store.commit('UPDATE_RBAC_LOADED', true)
        })
        .catch(() => {
          // 拉取失败不缓存空权限，下一次导航由路由守卫重试
          this.$store.commit('UPDATE_RBAC_LIST', [])
          this.$store.commit('UPDATE_RBAC_LOADED', false)
        })
    },
    isActive(item) {
      return !!this.activeMenu && this.activeMenu.key === item.key
    },
    toggleAside() {
      this.collapsed = !this.collapsed
    },
    changeTheme(key) {
      this.theme = applyTheme(key)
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
      if (this.isActive(item)) return // 当前已在该菜单或其子页面，避免重复导航报错
      this.$router.push({ path: item.path })
    },
    handleClick(command) {
      if (command == 'logout') {
        userApi.logout().then(() => {
          cookies.remove('token')
          this.$store.commit('UPDATE_SERVICE_ID', '')
          this.$store.commit('UPDATE_RBAC_LIST', [])
          this.$store.commit('UPDATE_RBAC_LOADED', false)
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
  background: var(--wd-aside-bg);
  border-right: 1px solid var(--wd-border);
  overflow: hidden;
  transition: width 0.26s cubic-bezier(0.4, 0, 0.2, 1), background 0.35s ease;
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
  cursor: pointer;
  user-select: none;
  /* 内边距与间距一起过渡：收起时 logo 平滑滑到图标栏中轴，不会跳 */
  transition: opacity 0.16s ease, padding 0.26s cubic-bezier(0.4, 0, 0.2, 1),
    gap 0.26s cubic-bezier(0.4, 0, 0.2, 1);
}

.app-brand:hover {
  opacity: 0.82;
}

/* 固定尺寸：图片未解码前也占好位置，避免 logo 每次刷新“蹦”出来 */
.app-brand__logo {
  width: 30px;
  height: 26px;
  flex-shrink: 0;
  object-fit: contain;
}

/* 收起态不切 justify-content（不能动画），只把左内边距挪到居中位置 */
.is-collapsed .app-brand {
  padding-left: calc((var(--wd-aside-width-collapsed) - 30px) / 2);
  padding-right: 0;
  gap: 0;
}

.app-brand__text {
  max-width: 90px;
  overflow: hidden;
  opacity: 1;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: var(--wd-text-1);
  white-space: nowrap;
  transition: max-width 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.16s ease 0.06s;
}

.is-collapsed .app-brand__text {
  max-width: 0;
  opacity: 0;
  transition: max-width 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.12s ease;
}

.app-nav {
  flex: 1;
  /* 收起动画中内容变窄，不隐藏横向溢出会瞬间闪出滚动条 */
  overflow-x: hidden;
  overflow-y: auto;
  padding: 8px 0;
}

.app-nav__group {
  padding-bottom: var(--wd-s2);
}

.app-nav__caption {
  margin: 0;
  padding: 12px 20px 6px;
  max-height: 40px;
  overflow: hidden;
  opacity: 1;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--wd-text-3);
  white-space: nowrap;
  transition: max-height 0.26s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.16s ease 0.06s;
}

/* 分组标题随高度一起收起，下方菜单不会“跳”上去 */
.is-collapsed .app-nav__caption {
  max-height: 0;
  padding-top: 0;
  padding-bottom: 0;
  opacity: 0;
  transition: max-height 0.26s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.12s ease;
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
  transition: background 0.16s ease, color 0.16s ease,
    padding 0.26s cubic-bezier(0.4, 0, 0.2, 1), gap 0.26s cubic-bezier(0.4, 0, 0.2, 1);
}

.app-nav__item:hover {
  background: var(--wd-overlay-hover);
  color: var(--wd-text-1);
}

/* 折叠后只剩图标：左内边距对齐图标栏中轴，与展开态只差 4px，动画里几乎看不到位移 */
.is-collapsed .app-nav__item {
  padding-left: 16px;
  padding-right: 0;
  gap: 0;
}

.app-nav__item.is-active {
  color: var(--wd-nav-active-text);
  background: var(--wd-nav-active);
  box-shadow: inset 0 0 0 1px var(--wd-nav-ring);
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
  max-width: 160px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 1;
  transition: max-width 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.16s ease 0.06s;
}

/* 文字不 display:none（会瞬间消失），改为宽度收拢 + 淡出 */
.is-collapsed .app-nav__label {
  max-width: 0;
  opacity: 0;
  transition: max-width 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.12s ease;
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
  transition: color 0.16s ease, gap 0.26s cubic-bezier(0.4, 0, 0.2, 1);
}

.app-aside__footer:hover {
  color: var(--wd-text-1);
}

.app-aside__footer-text {
  max-width: 80px;
  overflow: hidden;
  white-space: nowrap;
  opacity: 1;
  transition: max-width 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.16s ease 0.06s;
}

.is-collapsed .app-aside__footer {
  gap: 0;
}

.is-collapsed .app-aside__footer-text {
  max-width: 0;
  opacity: 0;
  transition: max-width 0.26s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.12s ease;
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
  background: var(--wd-topbar-bg);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--wd-border);
  transition: background 0.35s ease;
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

/* 顶栏主题切换按钮：图标 + 当前主题名，带描边的胶囊样式更醒目 */
.app-theme-trigger {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--wd-border);
  background: var(--wd-overlay);
  color: var(--wd-text-2);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  text-decoration: none;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.app-theme-trigger i {
  font-size: 15px;
}

.app-theme-trigger__name {
  position: relative;
  padding-left: 7px;
  font-weight: 500;
  color: var(--wd-text-1);
  transition: color 0.16s ease;
}

.app-theme-trigger__name::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 1px;
  height: 11px;
  transform: translateY(-50%);
  background: var(--wd-border-strong);
}

.app-theme-trigger:hover {
  background: var(--wd-brand-soft);
  border-color: var(--wd-brand-ring);
  color: var(--wd-brand-hover);
}

.app-theme-trigger:hover .app-theme-trigger__name {
  color: var(--wd-brand-hover);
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
  /* 侧栏宽度变化时页面变窄，避免瞬间闪出横向滚动条 */
  overflow-x: hidden;
  overflow-y: auto;
  min-height: 0;
}
</style>

<style lang="less">
/* 主题切换面板：popper 挂载在 body 下，scoped 样式作用不到，只能写全局 */
.theme-popover {
  padding: 0 !important;
  border: 1px solid var(--wd-border) !important;
  border-radius: var(--wd-radius) !important;
  background: var(--wd-surface) !important;
  box-shadow: var(--wd-shadow-pop) !important;

  .popper__arrow {
    display: none;
  }

  .theme-panel {
    padding: 14px;
  }

  .theme-panel__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin: 0 0 10px;
  }

  .theme-panel__title {
    font-size: 13px;
    font-weight: 600;
    color: var(--wd-text-1);
  }

  .theme-panel__hint {
    font-size: 11px;
    color: var(--wd-text-3);
  }

  .theme-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .theme-group + .theme-group {
    margin-top: 12px;
  }

  .theme-group__title {
    margin: 0 0 8px;
    font-size: 11px;
    letter-spacing: 0.06em;
    color: var(--wd-text-3);
  }

  .theme-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px;
    border: 1px solid var(--wd-border);
    border-radius: 10px;
    background: var(--wd-overlay);
    font-family: inherit;
    cursor: pointer;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;

    &:hover {
      border-color: var(--wd-border-strong);
    }

    &.is-active {
      border-color: var(--wd-brand);
      box-shadow: 0 0 0 1px var(--wd-brand-soft), 0 8px 18px -12px var(--wd-brand-glow);
    }
  }

  .theme-card__swatch {
    position: relative;
    display: block;
    height: 46px;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1px var(--wd-inset-ring);
  }

  .theme-card__check {
    position: absolute;
    right: 4px;
    bottom: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--wd-surface);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
    color: var(--wd-brand);
    font-size: 10px;
  }

  .theme-card__name {
    font-size: 12px;
    line-height: 1;
    padding-bottom: 2px;
    text-align: center;
    color: var(--wd-text-2);
  }

  .theme-card.is-active .theme-card__name {
    color: var(--wd-text-1);
  }
}
</style>
