/*
 * 界面主题：一键切换整体配色。
 * 主题取值通过 <html data-theme="..."> 落到 tokens.less 里的皮肤令牌上，
 * 选择结果持久化到 localStorage，刷新后保持。
 *
 * dark 字段用于区分暗色 / 亮色主题：主题面板分组、侧边栏 logo 取色都依赖它。
 * 亮色主题的 key 统一以 "-light" 结尾，登录页样式据此切换 logo（见 login.vue）。
 */
const STORAGE_KEY = 'wd-theme'

export const DEFAULT_THEME = 'deep-blue'

export const THEMES = [
  {
    key: 'deep-blue',
    name: '深海蓝',
    desc: '经典科技蓝，沉稳克制',
    dark: true,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(59, 130, 246, 0.55), transparent 60%), linear-gradient(160deg, #16233a, #060a12)',
  },
  {
    key: 'obsidian',
    name: '曜石金',
    desc: '黑金质感，沉稳高端',
    dark: true,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(212, 162, 78, 0.55), transparent 60%), linear-gradient(160deg, #1d1710, #070605)',
  },
  {
    key: 'aurora',
    name: '极光紫',
    desc: '紫粉极光，灵动炫酷',
    dark: true,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(139, 92, 246, 0.6), transparent 60%), radial-gradient(120% 120% at 100% 100%, rgba(244, 114, 182, 0.35), transparent 55%), linear-gradient(160deg, #1a1531, #070511)',
  },
  {
    key: 'emerald',
    name: '翡翠墨绿',
    desc: '低饱和墨绿，克制高级',
    dark: true,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(16, 185, 129, 0.5), transparent 60%), linear-gradient(160deg, #10251c, #030c08)',
  },
  {
    key: 'cyber',
    name: '赛博霓虹',
    desc: '洋红霓虹，最强赛博感',
    dark: true,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(217, 70, 239, 0.55), transparent 60%), radial-gradient(120% 120% at 100% 100%, rgba(34, 211, 238, 0.4), transparent 55%), linear-gradient(160deg, #190f2e, #05030d)',
  },
  {
    key: 'intellij-light',
    name: '极昼白',
    desc: 'IDEA Light 风：白底冷灰 + 经典蓝',
    dark: false,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(53, 116, 240, 0.24), transparent 62%), linear-gradient(160deg, #ffffff, #e8edf4)',
  },
  {
    key: 'mono-light',
    name: '黑白配',
    desc: '黑白极简，去掉一切彩色',
    dark: false,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(24, 24, 27, 0.18), transparent 62%), linear-gradient(160deg, #ffffff, #e6e6e9)',
  },
  {
    key: 'paper-light',
    name: '暖沙纸感',
    desc: 'Solarized 米白，护眼暖调',
    dark: false,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(180, 83, 9, 0.22), transparent 62%), linear-gradient(160deg, #fffdf7, #efe6d2)',
  },
  {
    key: 'fog-light',
    name: '冷雾灰',
    desc: 'One Light 冷灰，清爽开发者风',
    dark: false,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(64, 120, 242, 0.24), transparent 62%), linear-gradient(160deg, #ffffff, #e9ecf3)',
  },
]

function isValid(key) {
  return THEMES.some((t) => t.key === key)
}

/** 读取持久化的主题，异常（无痕模式等）时回退默认主题 */
export function getTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isValid(saved)) return saved
  } catch (e) {
    /* localStorage 不可用时忽略 */
  }
  return DEFAULT_THEME
}

/** 主题元信息（含 dark 标识），非法 key 回退默认主题 */
export function getThemeMeta(key) {
  return THEMES.find((t) => t.key === key) || THEMES.find((t) => t.key === DEFAULT_THEME)
}

/** 应用并持久化主题，返回实际生效的主题 key */
export function applyTheme(key) {
  const theme = isValid(key) ? key : DEFAULT_THEME
  document.documentElement.setAttribute('data-theme', theme)
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch (e) {
    /* localStorage 不可用时忽略 */
  }
  return theme
}
