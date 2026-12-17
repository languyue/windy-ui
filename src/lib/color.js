// 动态状态色可读性处理
// 后端字典下发的 statusColor 多为适配暗底的亮色 hex（如 #34d399 / #60a5fa），
// 在亮色主题的浅底上直接作为文字色对比度不足。这里在亮色主题下按相对亮度把颜色压暗。
import { isLightTheme } from './theme'

// 浅底可读的目标相对亮度：白底上文字对比度约 5:1
const READABLE_LUMINANCE = 0.16

function parseHex(hex) {
  if (!hex) {
    return null
  }
  const value = String(hex)
    .trim()
    .replace('#', '')
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    return [
      parseInt(value[0] + value[0], 16),
      parseInt(value[1] + value[1], 16),
      parseInt(value[2] + value[2], 16),
    ]
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) {
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
    ]
  }
  return null
}

export function relativeLuminance(rgb) {
  const channels = rgb.map((channel) => {
    const value = channel / 255
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function toHex(rgb) {
  return (
    '#' +
    rgb
      .map((channel) => {
        const value = Math.max(0, Math.min(255, Math.round(channel)))
        return value.toString(16).padStart(2, '0')
      })
      .join('')
  )
}

// 向黑色等比混合直到达到目标亮度；颜色本身已够深则原样返回
function darkenToReadable(rgb) {
  if (relativeLuminance(rgb) <= READABLE_LUMINANCE) {
    return toHex(rgb)
  }
  for (let ratio = 0.05; ratio < 1; ratio += 0.05) {
    const mixed = rgb.map((channel) => channel * (1 - ratio))
    if (relativeLuminance(mixed) <= READABLE_LUMINANCE) {
      return toHex(mixed)
    }
  }
  return '#111111'
}

/**
 * 返回当前主题下可读的状态文字色。
 * 暗色主题保持原色；亮色主题压暗到浅底可读的亮度。
 * 内部读取 isLightTheme()，在模板中调用即可随主题切换自动重新渲染。
 */
export function statusReadableColor(hex) {
  if (!hex) {
    return ''
  }
  if (!isLightTheme()) {
    return hex
  }
  const rgb = parseHex(hex)
  if (!rgb) {
    return hex
  }
  return darkenToReadable(rgb)
}
