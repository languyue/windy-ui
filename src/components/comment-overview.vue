<template>
  <!-- 评论速览：右侧抽屉按时间顺序连贯展示全部聊天记录 -->
  <el-drawer
    :visible.sync="drawerVisible"
    size="540px"
    direction="rtl"
    :with-header="false"
    append-to-body
    class="cmt-overview-drawer"
    @opened="onOpened"
  >
    <div class="cmo">
      <div class="cmo__head">
        <div class="cmo__head-main">
          <span class="cmo__title">评论速览</span>
          <span v-if="title" class="cmo__sub" :title="title">{{
            title
          }}</span>
        </div>
        <div class="cmo__head-actions">
          <span class="cmo__count">
            {{ loading ? '加载中…' : list.length + ' 条' }}
          </span>
          <button
            type="button"
            class="cmo__icon-btn"
            :class="{ 'is-loading': loading }"
            title="刷新聊天记录"
            @click="load()"
          >
            <i class="el-icon-refresh" />
          </button>
          <button
            type="button"
            class="cmo__icon-btn"
            title="关闭"
            @click="drawerVisible = false"
          >
            <i class="el-icon-close" />
          </button>
        </div>
      </div>
      <div ref="body" class="cmo__body">
        <div v-if="loading && !thread.length" class="cmo__state">
          <i class="el-icon-loading cmo__state-icon" />
          <span>正在加载全部聊天记录…</span>
        </div>
        <div v-else-if="error && !thread.length" class="cmo__state">
          <i class="el-icon-warning-outline cmo__state-icon" />
          <span>聊天记录加载失败，请重试</span>
          <el-button size="mini" plain @click="load()">重新加载</el-button>
        </div>
        <div v-else-if="!thread.length" class="cmo__state">
          <i class="el-icon-chat-dot-round cmo__state-icon" />
          <span>还没有聊天记录，发一条消息开始交流吧</span>
        </div>
        <template v-else>
          <div v-if="loading" class="cmo__refreshing">
            <i class="el-icon-loading" /> 正在刷新…
          </div>
          <div v-for="msg in thread" :key="msg.key" class="cmo__entry">
            <div v-if="msg.divider" class="cmo__divider">
              <span>{{ msg.divider }}</span>
            </div>
            <div
              class="cmo__msg"
              :class="{ 'is-self': msg.self, 'is-continued': msg.continued }"
            >
              <span
                class="cmo__avatar"
                :class="{ 'is-hidden': msg.continued }"
                >{{ msg.initial }}</span
              >
              <div class="cmo__msg-main">
                <div v-if="msg.showMeta" class="cmo__meta">
                  <span class="cmo__name">{{ msg.name }}</span>
                </div>
                <div class="cmo__bubble">{{ msg.text }}</div>
              </div>
            </div>
          </div>
        </template>
      </div>
      <div class="cmo__composer">
        <el-input
          v-model="msg"
          type="textarea"
          :autosize="{ minRows: 1, maxRows: 4 }"
          resize="none"
          :placeholder="placeholder"
          @keydown.native="onKeydown"
        />
        <el-button
          class="cmo__send"
          type="primary"
          size="small"
          :loading="submitting"
          :disabled="!msg.trim()"
          @click="submit"
          >发送</el-button
        >
      </div>
    </div>
  </el-drawer>
</template>
<script>
import CommentApi from '../http/Comment'
import userApi from '../http/User'

export default {
  name: 'CommentOverview',
  props: {
    // 抽屉显隐，配合 .sync 使用
    visible: Boolean,
    // 评论关联对象 ID：需求 / 缺陷 / 迭代
    relativeId: {
      type: String,
      default: '',
    },
    // 抽屉头部展示的对象名称
    title: {
      type: String,
      default: '',
    },
    placeholder: {
      type: String,
      default: '写一条评论……（Ctrl + Enter 发送）',
    },
  },
  data() {
    return {
      loading: false,
      error: false,
      list: [],
      msg: '',
      submitting: false,
      requestSeq: 0,
      currentUserId: '',
      currentUserName: '',
    }
  },
  computed: {
    drawerVisible: {
      get() {
        return this.visible
      },
      set(val) {
        this.$emit('update:visible', val)
      },
    },
    // 按时间正序排成连贯的聊天流，相邻同人消息合并；
    // 时间参考微信：首条 / 跨天 / 间隔超过 5 分钟才在消息流中居中展示一次
    thread() {
      const timeGap = 5 * 60 * 1000
      const items = (this.list || []).map((item, index) => ({
        item,
        index,
        ts: this.commentTimeValue(item),
      }))
      items.sort((a, b) => {
        if (a.ts && b.ts && a.ts !== b.ts) return a.ts - b.ts
        if (a.ts && !b.ts) return -1
        if (!a.ts && b.ts) return 1
        return a.index - b.index
      })
      const result = []
      let prevTs = 0
      let prevDay = ''
      let prevSender = ''
      let prevSelf = false
      items.forEach((entry) => {
        const item = entry.item
        const ts = entry.ts
        const day = ts ? this.commentDayText(ts) : ''
        const sender = item.userName || '匿名'
        const self = this.commentIsSelf(item)
        let divider = ''
        if (ts) {
          if (!prevTs || day !== prevDay || ts - prevTs > timeGap) {
            divider = this.commentTimeLabel(ts)
          }
        }
        const continued =
          !divider &&
          !!prevTs &&
          !!ts &&
          ts - prevTs <= timeGap &&
          sender === prevSender &&
          self === prevSelf
        result.push({
          key: `${item.commentId || item.id || 'comment'}-${entry.index}`,
          divider,
          self,
          continued,
          showMeta: !continued,
          initial: sender.charAt(0) || '?',
          name: sender,
          text: item.comment || '',
        })
        if (ts) {
          prevTs = ts
          prevDay = day
        }
        prevSender = sender
        prevSelf = self
      })
      return result
    },
  },
  watch: {
    visible(val) {
      if (val) {
        this.msg = ''
        this.error = false
        this.list = []
        this.load()
      }
    },
    relativeId() {
      if (this.visible) {
        this.load()
      }
    },
  },
  methods: {
    load() {
      const relativeId = this.relativeId
      if (!relativeId) return
      const seq = ++this.requestSeq
      this.loading = true
      this.error = false
      CommentApi.getComments(relativeId)
        .then((res) => {
          if (seq !== this.requestSeq) return
          const list = res.data || []
          this.list = list
          // 同步给父组件，页面内评论列表与速览保持一致
          this.$emit('loaded', list)
          this.scrollToBottom()
        })
        .catch(() => {
          if (seq !== this.requestSeq) return
          this.error = true
        })
        .finally(() => {
          if (seq !== this.requestSeq) return
          this.loading = false
        })
    },
    scrollToBottom() {
      this.$nextTick(() => {
        const scroller = this.$refs.body
        if (scroller) {
          scroller.scrollTop = scroller.scrollHeight
        }
      })
    },
    onOpened() {
      this.scrollToBottom()
    },
    submit() {
      const content = (this.msg || '').trim()
      if (!content || !this.relativeId || this.submitting) {
        return
      }
      this.submitting = true
      CommentApi.createComment({ comment: content, relativeId: this.relativeId })
        .then((res) => {
          if (res.data) {
            this.msg = ''
            this.$notify.success('添加评论成功')
            this.load()
          } else {
            this.$notify.error('添加评论失败')
          }
        })
        .catch(() => {})
        .finally(() => {
          this.submitting = false
        })
    },
    onKeydown(evt) {
      if (!evt) return
      if (
        (evt.ctrlKey || evt.metaKey) &&
        (evt.key === 'Enter' || evt.keyCode === 13)
      ) {
        evt.preventDefault()
        this.submit()
      }
    },
    commentTimeValue(item) {
      const raw = item && item.createTime
      if (raw === undefined || raw === null || raw === '') return 0
      if (typeof raw === 'number') return raw
      const text = String(raw)
      if (/^\d+$/.test(text)) return Number(text)
      let time = new Date(text).getTime()
      if (isNaN(time)) {
        // Safari 不识别 yyyy-MM-dd HH:mm:ss，换成斜杠再解析
        time = new Date(text.replace(/-/g, '/')).getTime()
      }
      return isNaN(time) ? 0 : time
    },
    commentDayText(ts) {
      const date = new Date(ts)
      if (!ts || isNaN(date.getTime())) return ''
      const mm = String(date.getMonth() + 1).padStart(2, '0')
      const dd = String(date.getDate()).padStart(2, '0')
      return `${date.getFullYear()}-${mm}-${dd}`
    },
    commentClockText(ts) {
      const date = new Date(ts)
      if (!ts || isNaN(date.getTime())) return ''
      const hh = String(date.getHours()).padStart(2, '0')
      const mm = String(date.getMinutes()).padStart(2, '0')
      return `${hh}:${mm}`
    },
    commentTimeLabel(ts) {
      const date = new Date(ts)
      if (!ts || isNaN(date.getTime())) return ''
      const clock = this.commentClockText(ts)
      const now = new Date()
      const dayStart = (d) =>
        new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
      const diffDays = Math.round(
        (dayStart(now) - dayStart(date)) / (24 * 60 * 60 * 1000)
      )
      if (diffDays === 0) return clock
      if (diffDays === 1) return `昨天 ${clock}`
      if (diffDays > 1 && diffDays < 7) {
        const weekdays = [
          '星期日',
          '星期一',
          '星期二',
          '星期三',
          '星期四',
          '星期五',
          '星期六',
        ]
        return `${weekdays[date.getDay()]} ${clock}`
      }
      if (diffDays >= 0 && date.getFullYear() === now.getFullYear()) {
        return `${date.getMonth() + 1}月${date.getDate()}日 ${clock}`
      }
      return `${date.getFullYear()}年${date.getMonth() + 1}月${
        date.getDate()
      }日 ${clock}`
    },
    commentIsSelf(item) {
      if (!item) return false
      if (item.userId && this.currentUserId) {
        return String(item.userId) === String(this.currentUserId)
      }
      return !!(item.userName && item.userName === this.currentUserName)
    },
    getCurrentUser() {
      userApi
        .getUserDetail()
        .then((res) => {
          const user = res.data || {}
          this.currentUserId = user.userId || user.id || ''
          this.currentUserName = user.nickName || user.userName || ''
        })
        .catch(() => {})
    },
  },
  created() {
    this.getCurrentUser()
  },
  beforeDestroy() {
    this.requestSeq += 1
  },
}
</script>
<style lang="less" scoped>
/* 评论速览抽屉：右侧滑出，按时间正序的聊天流 */
.cmt-overview-drawer {
  ::v-deep .el-drawer {
    max-width: 100vw;
    background: var(--wd-surface);
    border-left: 1px solid var(--wd-border);
    box-shadow: var(--wd-shadow-pop);
  }
  ::v-deep .el-drawer__body {
    display: flex;
    padding: 0;
    overflow: hidden;
  }
}
.cmo {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--wd-surface);
  color: var(--wd-text-1);
}
.cmo__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s2);
  flex: none;
  height: 56px;
  padding: 0 14px 0 20px;
  border-bottom: 1px solid var(--wd-border);
}
.cmo__head-main {
  display: flex;
  align-items: baseline;
  gap: var(--wd-s2);
  min-width: 0;
}
.cmo__title {
  flex: none;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.cmo__sub {
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cmo__head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.cmo__count {
  margin-right: 2px;
  font-size: 12px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.cmo__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--wd-surface-3);
    color: var(--wd-text-1);
  }
  &.is-loading i {
    animation: rotating 0.9s linear infinite;
  }
}
.cmo__body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px 18px;
  overflow-y: auto;
  background: var(--wd-bg);
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: var(--wd-border-strong);
  }
}
.cmo__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 100%;
  min-height: 220px;
  padding: 24px 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}
.cmo__state-icon {
  font-size: 28px;
  color: var(--wd-text-3);
}
.cmo__refreshing {
  margin-bottom: 6px;
  text-align: center;
  font-size: 12px;
  color: var(--wd-text-3);
}
.cmo__divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 14px 0 2px;
  font-size: 11px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--wd-border);
  }
}
.cmo__entry:first-child .cmo__divider {
  margin-top: 2px;
}
.cmo__refreshing + .cmo__entry .cmo__divider {
  margin-top: 2px;
}
.cmo__msg {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 12px;

  &.is-continued {
    margin-top: 4px;
  }
  &.is-self {
    flex-direction: row-reverse;
  }
}
.cmo__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 12px;

  &.is-hidden {
    visibility: hidden;
  }
}
.cmo__msg-main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  max-width: calc(100% - 40px);
  min-width: 0;
}
.cmo__msg.is-self .cmo__msg-main {
  align-items: flex-end;
}
.cmo__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  line-height: 1.2;
}
.cmo__name {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-2);
}
.cmo__bubble {
  max-width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--wd-border);
  border-radius: 4px 12px 12px 12px;
  background: var(--wd-surface-2);
  color: var(--wd-text-1);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}
.cmo__msg.is-continued .cmo__bubble {
  border-top-left-radius: 12px;
}
.cmo__msg.is-self .cmo__bubble {
  border-color: var(--wd-brand-ring);
  border-radius: 12px 4px 12px 12px;
  background: var(--wd-brand-soft);
}
.cmo__msg.is-self.is-continued .cmo__bubble {
  border-top-right-radius: 12px;
}
.cmo__composer {
  display: flex;
  align-items: flex-end;
  gap: var(--wd-s2);
  flex: none;
  padding: 12px 16px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface);

  ::v-deep .el-textarea__inner {
    padding: 8px 10px;
    font-size: 13px;
    line-height: 1.5;
    resize: none;
  }
}
.cmo__send {
  flex: none;
  min-width: 64px;
  height: 36px;
}
</style>
