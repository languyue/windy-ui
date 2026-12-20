<template>
  <div class="log-list">
    <div v-if="!resultList.length" class="log-empty">
      <i class="el-icon-document"></i>
      <p>暂无日志记录</p>
    </div>
    <template v-else>
      <div class="log-toolbar">
        <span class="log-toolbar__summary">
          共 <b>{{ resultList.length }}</b> 个执行点
          <template v-if="errorCount > 0">
            <span class="log-toolbar__dot">·</span>
            异常 <b class="is-danger">{{ errorCount }}</b> 个
          </template>
        </span>
        <div class="log-toolbar__actions">
          <button type="button" class="log-link-btn" @click="toggleAll(true)">
            全部展开
          </button>
          <span class="log-toolbar__sep"></span>
          <button type="button" class="log-link-btn" @click="toggleAll(false)">
            全部收起
          </button>
        </div>
      </div>

      <div
        v-for="point in resultList"
        :key="point.key"
        class="log-point"
        :class="{ 'is-open': point.show, 'is-error': point.isError }"
      >
        <div class="log-point__head" @click="togglePoint(point)">
          <i
            class="log-chevron"
            :class="point.show ? 'el-icon-arrow-down' : 'el-icon-arrow-right'"
          ></i>
          <i
            class="log-status-icon"
            :class="[point.statusMeta.cls, point.statusMeta.icon]"
          ></i>
          <span class="log-point__name" :title="point.name">{{
            point.name
          }}</span>
          <span v-if="point.typeLabel" class="log-type-chip">{{
            point.typeLabel
          }}</span>
          <span class="log-point__spacer"></span>
          <span
            v-if="point.startTimeText"
            class="log-meta-chip"
            :title="'组件开始执行时间：' + point.startTimeText"
          >
            <i class="el-icon-time"></i>开始 {{ point.startTimeText }}
          </span>
          <span v-if="point.totalSpend > 0" class="log-meta-chip">
            <i class="el-icon-timer"></i>{{ point.totalSpend }}ms
          </span>
          <span class="log-status-pill" :class="point.statusMeta.cls">{{
            point.statusMeta.label
          }}</span>
        </div>

        <div v-if="point.show" class="log-point__body">
          <div v-if="point.compareError" class="log-alert">
            <i class="el-icon-warning-outline"></i>
            <div class="log-alert__text">
              <span class="log-alert__label">断言失败</span>
              {{ point.compareError }}
            </div>
          </div>

          <div v-if="!point.resultList.length" class="log-result-empty">
            该执行点暂无请求 / 响应记录
          </div>

          <div
            v-for="result in point.resultList"
            :key="result.key"
            v-show="!result.hiddenByParent"
            class="log-result"
            :class="{ 'is-nested': result.depth > 0 }"
          >
            <div
              v-if="result.showHead"
              class="log-result__head"
              :class="{ 'is-collapsed': !result.show }"
              @click="toggleResult(point, result)"
            >
              <i
                class="log-chevron"
                :class="
                  result.show ? 'el-icon-arrow-down' : 'el-icon-arrow-right'
                "
              ></i>
              <span class="log-result__name" :title="result.name">{{
                result.name
              }}</span>
              <span class="log-result__spacer"></span>
              <span
                v-if="result.startTimeText"
                class="log-meta-chip"
                :title="'组件开始执行时间：' + result.startTimeText"
              >
                <i class="el-icon-time"></i>开始 {{ result.startTimeText }}
              </span>
              <span v-if="result.spendTime" class="log-meta-chip">
                <i class="el-icon-timer"></i>{{ result.spendTime }}
              </span>
              <span class="log-status-pill" :class="result.statusMeta.cls">{{
                result.statusMeta.label
              }}</span>
            </div>

            <div v-show="result.show" class="log-result__body">
              <div
                v-if="
                  !result.showHead && (result.startTimeText || result.spendTime)
                "
                class="log-result__meta"
              >
                <span v-if="result.startTimeText" class="log-meta-chip">
                  <i class="el-icon-time"></i>开始执行
                  {{ result.startTimeText }}
                </span>
                <span v-if="result.spendTime" class="log-meta-chip">
                  <i class="el-icon-timer"></i>请求耗时 {{ result.spendTime }}
                </span>
              </div>

              <div v-if="result.compareError" class="log-alert">
                <i class="el-icon-warning-outline"></i>
                <div class="log-alert__text">
                  <span class="log-alert__label">断言失败</span>
                  {{ result.compareError }}
                </div>
              </div>

              <div v-if="result.errorMessage" class="log-alert">
                <i class="el-icon-warning-outline"></i>
                <div class="log-alert__text">
                  <span class="log-alert__label">执行报错</span>
                  <span class="log-alert__message">{{
                    result.errorMessage
                  }}</span>
                </div>
              </div>

              <div v-if="result.hasRequest" class="log-section">
                <div class="log-section__head">
                  <span class="log-section__title">
                    <i class="el-icon-s-promotion"></i> 请求信息
                  </span>
                  <button
                    type="button"
                    class="log-copy-btn"
                    @click="copyContent(result.requestRaw)"
                  >
                    <i class="el-icon-document-copy"></i> 复制
                  </button>
                </div>
                <div class="log-code">
                  <json-viewer
                    :value="result.requestValue"
                    :expand-depth="4"
                  ></json-viewer>
                </div>
              </div>

              <div v-if="result.hasResponse" class="log-section">
                <div class="log-section__head">
                  <span class="log-section__title">
                    <i class="el-icon-camera-solid"></i> 响应信息
                  </span>
                  <button
                    type="button"
                    class="log-copy-btn"
                    @click="copyContent(result.responseRaw)"
                  >
                    <i class="el-icon-document-copy"></i> 复制
                  </button>
                </div>
                <div class="log-code">
                  <json-viewer
                    :value="result.responseValue"
                    :expand-depth="4"
                  ></json-viewer>
                </div>
              </div>

              <div
                v-if="
                  !result.hasRequest &&
                  !result.hasResponse &&
                  !result.errorMessage &&
                  !result.compareError
                "
                class="log-result-empty"
              >
                未记录请求 / 响应内容
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
<script>
import JsonViewer from 'vue-json-viewer'
export default {
  name: 'PanelList',
  components: { JsonViewer },
  props: {
    list: {
      type: Array,
      default: () => [],
    },
  },
  data() {
    return {
      resultList: [],
    }
  },
  computed: {
    errorCount() {
      return this.resultList.filter((item) => item.isError).length
    },
  },
  watch: {
    list: {
      handler(value) {
        this.exchangeData(value)
      },
      immediate: true,
    },
  },
  methods: {
    isGroupType(executeType) {
      const type = Number(executeType)
      return type === 2 || type === 3 || type === 7
    },
    typeMeta(executeType) {
      const type = Number(executeType)
      if (type === 2) {
        return { label: '循环', chip: '循环' }
      }
      if (type === 3) {
        return { label: '条件', chip: '条件' }
      }
      if (type === 6) {
        return { label: '脚本', chip: '脚本' }
      }
      if (type === 7) {
        return { label: '异步', chip: '异步' }
      }
      if (type === 4 || type === 5) {
        return { label: '模版', chip: '模版' }
      }
      return { label: '', chip: '' }
    },
    resolveStatus(status, compare) {
      if (status !== undefined && status !== null && status !== '') {
        const num = Number(status)
        if (!isNaN(num)) {
          return num
        }
      }
      if (
        compare &&
        typeof compare === 'object' &&
        compare.compareSuccess !== undefined &&
        compare.compareSuccess !== null
      ) {
        return compare.compareSuccess ? 1 : 2
      }
      return 0
    },
    statusMeta(status) {
      switch (Number(status)) {
        case 1:
          return {
            label: '处理成功',
            cls: 'is-success',
            icon: 'el-icon-circle-check',
          }
        case 2:
          return {
            label: '处理失败',
            cls: 'is-danger',
            icon: 'el-icon-circle-close',
          }
        case 3:
          return {
            label: '处理超时',
            cls: 'is-warning',
            icon: 'el-icon-time',
          }
        case 4:
          return {
            label: '运行中',
            cls: 'is-primary',
            icon: 'el-icon-loading',
          }
        case 5:
          return {
            label: '跳过失败',
            cls: 'is-warning',
            icon: 'el-icon-remove-outline',
          }
        case 6:
          return {
            label: '停止运行',
            cls: 'is-muted',
            icon: 'el-icon-circle-close',
          }
        default:
          return {
            label: '未知状态',
            cls: 'is-muted',
            icon: 'el-icon-question',
          }
      }
    },
    compareErrorOf(compare) {
      if (!compare || typeof compare !== 'object') {
        return ''
      }
      if (compare.compareSuccess !== false) {
        return ''
      }
      return String(compare.description || compare.errorMessage || '')
    },
    toText(value) {
      if (value === null || value === undefined) {
        return ''
      }
      if (typeof value === 'string') {
        return value.trim()
      }
      try {
        return JSON.stringify(value)
      } catch (e) {
        return String(value)
      }
    },
    hasContent(value) {
      if (value === null || value === undefined) {
        return false
      }
      if (typeof value === 'string') {
        return value.trim() !== ''
      }
      return true
    },
    parseValue(value) {
      if (value === null || value === undefined || value === '') {
        return null
      }
      if (typeof value !== 'string') {
        return value
      }
      const text = value.trim()
      if (!text) {
        return null
      }
      if (/^[[{]/.test(text)) {
        try {
          return JSON.parse(text)
        } catch (e) {
          return value
        }
      }
      return value
    },
    parseSpend(value) {
      if (value === null || value === undefined || value === '') {
        return null
      }
      const num = Number(value)
      if (!isFinite(num)) {
        return null
      }
      return Math.round(num * 100) / 100
    },
    parseStartTime(value) {
      if (value === null || value === undefined || value === '') {
        return null
      }
      const num = Number(value)
      if (!isFinite(num) || num <= 0) {
        return null
      }
      return num
    },
    formatStartTime(timestamp) {
      if (!timestamp) return ''
      const date = new Date(timestamp)
      if (isNaN(date.getTime())) return ''
      const pad = (value, length) => String(value).padStart(length, '0')
      return (
        `${date.getFullYear()}-${pad(date.getMonth() + 1, 2)}-${pad(
          date.getDate(),
          2
        )} ${pad(date.getHours(), 2)}:${pad(date.getMinutes(), 2)}:${pad(
          date.getSeconds(),
          2
        )}.${pad(date.getMilliseconds(), 3)}`
      )
    },
    exchangeData(array) {
      const list = Array.isArray(array) ? array : []
      const single = list.length === 1
      const expandErrors = list.length <= 3
      this.resultList = list.map((item, index) =>
        this.normalizePoint(item, index, single, expandErrors)
      )
      this.resultList.forEach((point) => {
        this.refreshResultVisibility(point.resultList)
      })
    },
    normalizePoint(source, index, autoOpen, expandErrors) {
      const raw = source || {}
      const type = this.typeMeta(raw.executeType)
      const isGroup = this.isGroupType(raw.executeType)
      const status = this.resolveStatus(raw.status, raw.compareResult)
      const records = Array.isArray(raw.recordResult) ? raw.recordResult : []
      const resultList = []
      if (records.length) {
        this.collectResults(records, 0, resultList, isGroup)
      }
      let totalSpend = 0
      let earliestStart = null
      resultList.forEach((item) => {
        if (item.spendNumber > 0) {
          totalSpend += item.spendNumber
        }
        if (
          item.startTimestamp &&
          (earliestStart === null || item.startTimestamp < earliestStart)
        ) {
          earliestStart = item.startTimestamp
        }
      })
      const isError = status !== 0 && status !== 1
      return {
        key: `point-${index}`,
        name: raw.executePointName || '未命名执行点',
        executeType: raw.executeType,
        typeLabel: type.chip,
        isGroup,
        status,
        statusMeta: this.statusMeta(status),
        compareError: this.compareErrorOf(raw.compareResult),
        resultList,
        startTimeText: this.formatStartTime(earliestStart),
        totalSpend: Math.round(totalSpend * 100) / 100,
        show:
          resultList.length > 0 && (autoOpen || (expandErrors && isError)),
        isError,
      }
    },
    collectResults(records, depth, out, parentIsGroup) {
      records.forEach((record) => {
        const raw = record || {}
        const nested = Array.isArray(raw.recordResult)
          ? raw.recordResult
          : Array.isArray(raw.resultList)
          ? raw.resultList
          : []
        out.push(this.normalizeResult(raw, out.length, depth, parentIsGroup))
        if (nested.length) {
          this.collectResults(nested, depth + 1, out, true)
        }
      })
    },
    normalizeResult(raw, index, depth, parentIsGroup) {
      const detail = raw.executeDetailVo || {}
      const resp = detail.responseDetailVo || {}
      const status = this.resolveStatus(raw.status, raw.compareResult)
      const startTimestamp = this.parseStartTime(raw.startTime)
      const spendNumber = this.parseSpend(raw.spendTime)
      const requestRaw = detail.requestTips
      const responseRaw = resp.responseBody
      return {
        key: `record-${index}`,
        name:
          raw.name ||
          raw.executePointName ||
          raw.recordName ||
          `记录 ${index + 1}`,
        depth,
        showHead: parentIsGroup || depth > 0,
        show: true,
        hiddenByParent: false,
        status,
        statusMeta: this.statusMeta(status),
        startTimestamp,
        startTimeText: this.formatStartTime(startTimestamp),
        spendNumber,
        spendTime: spendNumber === null ? '' : `${spendNumber}ms`,
        compareError: this.compareErrorOf(raw.compareResult),
        errorMessage: this.toText(resp.errorMessage),
        hasRequest: this.hasContent(requestRaw),
        requestRaw,
        requestValue: this.parseValue(requestRaw),
        hasResponse: this.hasContent(responseRaw),
        responseRaw,
        responseValue: this.parseValue(responseRaw),
      }
    },
    togglePoint(point) {
      point.show = !point.show
    },
    toggleResult(point, result) {
      result.show = !result.show
      this.refreshResultVisibility(point.resultList)
    },
    refreshResultVisibility(list) {
      const openStack = []
      list.forEach((item) => {
        const parentOpen =
          item.depth === 0 ? true : openStack[item.depth - 1] !== false
        item.hiddenByParent = !parentOpen
        openStack.length = item.depth
        openStack[item.depth] = parentOpen && item.show
      })
    },
    toggleAll(open) {
      this.resultList.forEach((point) => {
        point.show = open
        point.resultList.forEach((result) => {
          result.show = open
        })
        this.refreshResultVisibility(point.resultList)
      })
    },
    stringifyForCopy(raw) {
      if (raw === null || raw === undefined || raw === '') {
        return ''
      }
      if (typeof raw === 'string') {
        const parsed = this.parseValue(raw)
        if (parsed !== raw && typeof parsed === 'object' && parsed !== null) {
          try {
            return JSON.stringify(parsed, null, 2)
          } catch (e) {
            return raw
          }
        }
        return raw
      }
      try {
        return JSON.stringify(raw, null, 2)
      } catch (e) {
        return String(raw)
      }
    },
    copyContent(raw) {
      const text = this.stringifyForCopy(raw)
      if (!text) {
        this.$message.warning('暂无可复制的内容')
        return
      }
      this.writeClipboard(text)
        .then(() => {
          this.$message.success('已复制到剪贴板')
        })
        .catch(() => {
          this.$message.error('复制失败，请手动选择内容复制')
        })
    },
    writeClipboard(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).catch(() => {
          return this.fallbackCopy(text)
        })
      }
      return new Promise((resolve, reject) => {
        try {
          this.fallbackCopy(text)
          resolve()
        } catch (e) {
          reject(e)
        }
      })
    },
    fallbackCopy(text) {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.top = '-9999px'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(textarea)
      if (!ok) {
        throw new Error('copy failed')
      }
    },
  },
}
</script>
<style lang="less" scoped>
.log-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  color: var(--wd-text-1);
}

.log-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 36px 0;
  color: var(--wd-text-3);
  font-size: 12.5px;

  i {
    font-size: 28px;
    opacity: 0.6;
  }

  p {
    margin: 0;
  }
}

.log-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 2px;
  font-size: 12px;
  color: var(--wd-text-3);

  b {
    color: var(--wd-text-1);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  b.is-danger {
    color: var(--wd-danger);
  }
}

.log-toolbar__dot {
  margin: 0 4px;
}

.log-toolbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.log-toolbar__sep {
  width: 1px;
  height: 10px;
  background: var(--wd-border-strong);
}

.log-link-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: color 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
  }
}

.log-point {
  min-width: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
  transition: border-color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }

  &.is-open {
    border-color: var(--wd-border-strong);
  }

  &.is-error {
    border-color: var(--wd-danger-border);
  }
}

.log-point__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 14px;
  cursor: pointer;
  user-select: none;
  transition: background 0.16s ease;

  &:hover {
    background: var(--wd-surface-2);
  }
}

.log-chevron {
  flex: none;
  width: 12px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.log-status-icon {
  flex: none;
  font-size: 15px;
  line-height: 1;

  &.is-success {
    color: var(--wd-success);
  }

  &.is-danger {
    color: var(--wd-danger);
  }

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-primary {
    color: var(--wd-brand-hover);
  }

  &.is-muted {
    color: var(--wd-text-3);
  }
}

.log-point__name {
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.log-type-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border: 1px solid var(--wd-border);
  border-radius: 9px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 10.5px;
  line-height: 1;
}

.log-point__spacer,
.log-result__spacer {
  flex: 1 1 auto;
}

.log-meta-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 7px;
  border: 1px solid var(--wd-border);
  border-radius: 10px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  line-height: 1;

  i {
    font-size: 11px;
    color: var(--wd-text-3);
  }
}

.log-status-pill {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;

  &.is-success {
    border-color: var(--wd-success-border);
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }

  &.is-danger {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }

  &.is-warning {
    border-color: var(--wd-warning-border);
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-primary {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-muted {
    border-color: var(--wd-border);
    background: var(--wd-surface-2);
    color: var(--wd-text-3);
  }
}

.log-point__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 14px 14px;
  border-top: 1px solid var(--wd-border);
}

.log-result {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;

  &.is-nested {
    padding-left: 12px;
    border-left: 2px solid var(--wd-border);
  }
}

.log-result + .log-result:not(.is-nested) {
  padding-top: 12px;
  border-top: 1px dashed var(--wd-border);
}

.log-result__meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.log-result__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  cursor: pointer;
  user-select: none;
  transition: border-color 0.16s ease, background 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-3);
  }
}

.log-result__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.log-result__name {
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.log-alert {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--wd-danger-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-danger-soft);
  font-size: 12.5px;
  line-height: 1.6;

  > i {
    flex: none;
    margin-top: 2px;
    font-size: 14px;
    color: var(--wd-danger);
  }
}

.log-alert__text {
  min-width: 0;
  color: var(--wd-text-1);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.log-alert__label {
  display: inline-block;
  margin-right: 6px;
  font-weight: 600;
  color: var(--wd-danger);
}

.log-alert__message {
  white-space: pre-wrap;
}

.log-section {
  min-width: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-bg);
  overflow: hidden;
}

.log-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 34px;
  padding: 0 8px 0 12px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
}

.log-section__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-2);

  i {
    font-size: 13px;
    color: var(--wd-text-3);
  }
}

.log-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-3);
  font-family: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.16s ease;

  i {
    font-size: 12px;
  }

  &:hover {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

.log-code {
  max-height: 380px;
  padding: 10px 12px;
  overflow: auto;
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 12px;
  line-height: 1.6;

  ::v-deep .jv-container.jv-light {
    .jv-code {
      padding: 0 !important;
      overflow: visible !important;
    }

    .jv-code.open {
      padding-bottom: 0 !important;
    }

    .jv-more:after {
      background: linear-gradient(
        180deg,
        transparent 20%,
        var(--wd-bg)
      ) !important;
    }
  }
}

.log-result-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px 10px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  font-size: 12px;
}
</style>
