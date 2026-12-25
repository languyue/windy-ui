/*
 * 效能看板图表主题。
 * 颜色直接读取 tokens.less 里的 CSS 变量，并通过 isLightTheme() 建立响应式依赖：
 * 切换主题时，引用 chartTheme() 的 computed 会自动重算，图表随之刷新。
 */
import { isLightTheme } from '../../../lib/theme'

function cssVar(name, fallback) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(name)
  return value ? value.trim() : fallback
}

export function chartTheme() {
  isLightTheme()
  const brand = cssVar('--wd-brand', '#3b82f6')
  const cyan = cssVar('--wd-brand-cyan', '#22d3ee')
  const purple = cssVar('--wd-purple', '#c4b5fd')
  const success = cssVar('--wd-success', '#34d399')
  const warning = cssVar('--wd-warning', '#fbbf24')
  const danger = cssVar('--wd-danger', '#f87171')
  const info = cssVar('--wd-info', '#94a3b8')

  return {
    brand,
    cyan,
    purple,
    success,
    warning,
    danger,
    info,
    text: cssVar('--wd-text-2', '#9fb0cc'),
    textStrong: cssVar('--wd-text-1', '#e6edf9'),
    axis: cssVar('--wd-border-strong', '#2a3d61'),
    split: cssVar('--wd-grid-line', 'rgba(255, 255, 255, 0.05)'),
    surface: cssVar('--wd-surface', '#101a2b'),
    border: cssVar('--wd-border', '#1c2942'),
    stageDev: cssVar('--wd-stage-dev', '#4b9fff'),
    stageStaging: cssVar('--wd-stage-staging', '#f5b544'),
    stageProd: cssVar('--wd-stage-prod', '#ff6b6b'),
    palette: [brand, cyan, success, warning, purple, danger, info],
  }
}

// 坐标轴通用样式：grid 为 true 时显示横向网格线
export function axisStyle(t, { grid = false } = {}) {
  return {
    axisLine: { lineStyle: { color: t.axis } },
    axisTick: { show: false },
    axisLabel: { color: t.text, fontSize: 11 },
    splitLine: { show: grid, lineStyle: { color: t.split, type: 'dashed' } },
  }
}

// 柱状图顶部圆角
export const BAR_RADIUS = [4, 4, 0, 0]
