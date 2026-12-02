/*
 * 表格视口统一取值
 *
 * mini 密度下一行 = 内容行高 23px + 上下 padding 6px + 1px 分隔线 = 36px，
 * 表头同样是 36px，因此「表头 + 10 行」= 396px；
 * 再留 8px 给横向滚动条（列多时会出现，否则会把第 10 行挤出一条竖向滚动条）：
 * - 不超过 10 行时内容撑不满视口，不会出现竖向滚动条；
 * - 超过 10 行时才开始滚动。
 *
 * 页面模板里统一绑 :height="$tableHeight"（main.js 注入），
 * 不要在页面里再写 400 / 500 / 600 这类随手高度。
 */
export const TABLE_ROW_COUNT = 10
export const TABLE_ROW_HEIGHT = 36
export const TABLE_SCROLLBAR_BUFFER = 8
export const TABLE_HEIGHT =
  TABLE_ROW_HEIGHT * (TABLE_ROW_COUNT + 1) + TABLE_SCROLLBAR_BUFFER
