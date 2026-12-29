/*
 * 界面主题：一键切换整体配色。
 * 主题取值通过 <html data-theme="..."> 落到 tokens.less 里的皮肤令牌上，
 * 选择结果持久化到 localStorage，刷新后保持。
 *
 * dark 字段用于区分暗色 / 亮色主题：主题面板分组、侧边栏 logo 取色都依赖它。
 * 亮色主题的 key 统一以 "-light" 结尾，登录页样式据此切换 logo（见 login.vue）。
 */
import Vue from 'vue'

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
    key: 'moonlight',
    name: '月夜暖棕',
    desc: 'Gruvbox 暖暗基调，低蓝光护眼',
    dark: true,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(217, 142, 74, 0.52), transparent 60%), radial-gradient(120% 120% at 100% 100%, rgba(143, 192, 169, 0.28), transparent 55%), linear-gradient(160deg, #2e2924, #12100e)',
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
    key: 'dawn-light',
    name: '晨曦莫兰迪',
    desc: 'Rosé Pine Dawn 暖雾，低饱和柔和',
    dark: false,
    swatch:
      'radial-gradient(120% 120% at 0% 0%, rgba(40, 105, 131, 0.26), transparent 62%), radial-gradient(120% 120% at 100% 100%, rgba(144, 122, 169, 0.2), transparent 55%), linear-gradient(160deg, #fffaf3, #eee4da)',
  },
]

function isValid(key) {
  return THEMES.some((t) => t.key === key)
}

/** 读取持久化的主题，异常（无痕模式等）时回退默认主题 */
function readTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isValid(saved)) return saved
  } catch (e) {
    /* localStorage 不可用时忽略 */
  }
  return DEFAULT_THEME
}

/**
 * 当前主题的响应式镜像。
 * 依赖主题明暗的动态计算结果（如后端下发的 statusColor 压暗）读取它建立依赖，
 * 切换主题时即可自动重新渲染，无需刷新页面。
 */
export const themeState = Vue.observable({ key: readTheme() })

export function getTheme() {
  return themeState.key
}

/** 主题元信息（含 dark 标识），非法 key 回退默认主题 */
export function getThemeMeta(key) {
  return THEMES.find((t) => t.key === key) || THEMES.find((t) => t.key === DEFAULT_THEME)
}

/** 当前（或指定）主题是否为亮色主题 */
export function isLightTheme(key) {
  const theme = key || themeState.key
  return !getThemeMeta(theme).dark
}

/** 应用并持久化主题，返回实际生效的主题 key */
export function applyTheme(key) {
  const theme = isValid(key) ? key : DEFAULT_THEME
  document.documentElement.setAttribute('data-theme', theme)
  themeState.key = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch (e) {
    /* localStorage 不可用时忽略 */
  }
  return theme
}
