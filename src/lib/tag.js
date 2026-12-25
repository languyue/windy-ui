// 需求/缺陷标签统一处理
// 后端 demand.tag / bug.tags 都是 TEXT 字段，这里约定用一个字符串保存多个标签：
// 以英文逗号拼接，前端读写时统一解析成数组，避免同一字段出现「名称 / 数字字典值」两种形态。
import { statusReadableColor } from './color'

const SEPARATOR = ','
const MAX_TAG_LENGTH = 12

// 后端 business_status 字典为空时的兜底默认标签（与 DEMAND_TAG 初始化数据保持一致）
export const DEFAULT_DEMAND_TAGS = ['个人定制', '业务需求', '延期需求']
// 缺陷标签字典默认没有数据，这里给一组常用标签兜底，输入框仍可自由新增
export const DEFAULT_BUG_TAGS = ['线上问题', '性能问题', '兼容性', '安全']

export function normalizeTag(value) {
  if (value === null || value === undefined) {
    return ''
  }
  return String(value)
    .replace(/,/g, '')
    .trim()
    .slice(0, MAX_TAG_LENGTH)
}

// 'a,b' / ['a','b'] / '' -> ['a','b']，去空、去重、保序
export function parseTags(value) {
  if (!value) {
    return []
  }
  const array = Array.isArray(value) ? value : String(value).split(SEPARATOR)
  const result = []
  array.forEach((item) => {
    const tag = normalizeTag(item)
    if (tag && result.indexOf(tag) < 0) {
      result.push(tag)
    }
  })
  return result
}

export function joinTags(list) {
  return parseTags(list).join(SEPARATOR)
}

// 字典项 -> 下拉/标签选项；字典为空时用默认标签补齐
export function tagOptions(dictionary, fallback) {
  const list = dictionary && dictionary.length ? dictionary : []
  if (list.length) {
    return list
      .filter((item) => item && item.statusName)
      .map((item) => ({
        name: item.statusName,
        color: item.statusColor || '',
        value: item.value,
      }))
  }
  return (fallback || []).map((name) => ({ name: name, color: '', value: name }))
}

// 历史数据可能存的是字典 value（数字），展示时优先映射回名称
export function tagLabel(tag, options) {
  const hit = (options || []).find(
    (item) => String(item.value) === String(tag) || item.name === tag
  )
  return hit ? hit.name : tag
}

export function tagColor(tag, options) {
  const hit = (options || []).find(
    (item) => String(item.value) === String(tag) || item.name === tag
  )
  return hit ? hit.color : ''
}

// #RGB / #RRGGBB -> rgba(r, g, b, alpha)，用于标签的浅色底
export function softColor(hex, alpha) {
  if (!hex) {
    return ''
  }
  let value = String(hex)
    .trim()
    .replace('#', '')
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2]
  }
  if (!/^[0-9a-fA-F]{6}$/.test(value)) {
    return hex
  }
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

// 状态胶囊统一样式：文字色按主题明暗可读化，底色/描边跟随同色系
// 模板中调用本方法即可随主题切换重新计算，无需刷新页面
export function statusPillStyle(hex) {
  if (!hex) {
    return {}
  }
  const color = statusReadableColor(hex)
  return {
    color: color,
    borderColor: softColor(color, 0.42),
    backgroundColor: softColor(color, 0.12),
  }
}

export { statusReadableColor }
