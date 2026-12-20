<template>
  <div class="page audit-page">
    <page-header
      title="系统审计"
      description="记录登录认证、管理操作、越权访问等安全事件，支持按条件检索与导出（默认留存 30 天）"
    >
      <template #actions>
        <el-button icon="el-icon-refresh" :loading="loading" @click="getLogs"
          >刷新</el-button
        >
        <el-button
          type="primary"
          icon="el-icon-download"
          :loading="exporting"
          @click="exportLogs"
          >导出 CSV</el-button
        >
      </template>
    </page-header>

    <data-card flush>
      <div class="audit-toolbar">
        <el-input
          v-model="query.keyword"
          class="audit-toolbar__search"
          size="small"
          placeholder="关键词：操作人 / 对象 / URI / 详情"
          prefix-icon="el-icon-search"
          clearable
          @keyup.enter.native="startQuery"
          @clear="startQuery"
        />
        <el-select
          v-model="query.category"
          class="audit-toolbar__select"
          size="small"
          placeholder="事件类别"
          clearable
        >
          <el-option
            v-for="item in categoryOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select
          v-model="query.outcome"
          class="audit-toolbar__select is-narrow"
          size="small"
          placeholder="结果"
          clearable
        >
          <el-option
            v-for="item in outcomeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select
          v-model="query.riskLevel"
          class="audit-toolbar__select is-narrow"
          size="small"
          placeholder="风险级别"
          clearable
        >
          <el-option
            v-for="item in riskOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-input
          v-model="query.actor"
          class="audit-toolbar__short"
          size="small"
          placeholder="操作人"
          clearable
          @keyup.enter.native="startQuery"
        />
        <el-input
          v-model="query.clientIp"
          class="audit-toolbar__short"
          size="small"
          placeholder="客户端 IP"
          clearable
          @keyup.enter.native="startQuery"
        />
        <el-date-picker
          v-model="query.timeRange"
          class="audit-toolbar__date"
          size="small"
          type="daterange"
          value-format="yyyy-MM-dd"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          unlink-panels
          :picker-options="pickerOptions"
        />
        <el-button
          size="small"
          type="primary"
          icon="el-icon-search"
          @click="startQuery"
          >查询</el-button
        >
        <el-button size="small" icon="el-icon-refresh-left" @click="resetQuery"
          >重置</el-button
        >
        <span class="audit-toolbar__count">
          共 <b>{{ total }}</b> 条记录
        </span>
      </div>

      <el-table
        v-loading="loading"
        class="audit-table"
        :data="logs"
        :height="$tableHeight"
        size="mini"
      >
        <el-table-column label="时间" width="156">
          <template slot-scope="scope">
            <span class="audit-time">{{
              scope.row.createTime | dateFormat
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="类别" width="104">
          <template slot-scope="scope">
            <span
              class="audit-tag"
              :class="categoryClass(scope.row.category)"
              >{{ categoryLabel(scope.row.category) }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="动作" min-width="168">
          <template slot-scope="scope">
            <span class="audit-action">{{ scope.row.action || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="结果" width="84">
          <template slot-scope="scope">
            <span
              class="audit-tag"
              :class="outcomeClass(scope.row.outcome)"
              >{{ outcomeLabel(scope.row.outcome) }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="风险" width="76">
          <template slot-scope="scope">
            <span class="audit-tag" :class="riskClass(scope.row.riskLevel)">{{
              riskLabel(scope.row.riskLevel)
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作人" min-width="150">
          <template slot-scope="scope">
            <div class="audit-actor">
              <span class="audit-actor__name">{{ actorName(scope.row) }}</span>
              <span v-if="actorSub(scope.row)" class="audit-actor__sub">{{
                actorSub(scope.row)
              }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作对象" min-width="150">
          <template slot-scope="scope">
            <div
              v-if="hasTarget(scope.row)"
              class="audit-target"
            >
              <span v-if="scope.row.targetType" class="audit-target__type">{{
                scope.row.targetType
              }}</span>
              <span
                class="audit-target__name"
                :title="targetText(scope.row)"
                >{{ targetText(scope.row) }}</span
              >
            </div>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="请求" min-width="200">
          <template slot-scope="scope">
            <div v-if="scope.row.requestUri" class="audit-request">
              <span
                class="audit-method"
                :class="methodClass(scope.row.requestMethod)"
                >{{ scope.row.requestMethod || '—' }}</span
              >
              <span
                class="audit-request__uri"
                :title="scope.row.requestUri"
                >{{ scope.row.requestUri }}</span
              >
            </div>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="客户端 IP" width="128">
          <template slot-scope="scope">
            <span v-if="scope.row.clientIp" class="audit-ip">{{
              scope.row.clientIp
            }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="耗时" width="84" align="right">
          <template slot-scope="scope">
            <span
              v-if="
                scope.row.durationMs !== null &&
                scope.row.durationMs !== undefined
              "
              class="audit-duration"
              >{{ scope.row.durationMs }} ms</span
            >
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="78" fixed="right">
          <template slot-scope="scope">
            <el-button type="text" size="mini" @click="openDetail(scope.row)"
              >详情</el-button
            >
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="audit-empty">
            <span class="audit-empty__icon"
              ><i class="el-icon-document"></i
            ></span>
            <p class="audit-empty__title">暂无审计记录</p>
            <p class="audit-empty__desc">调整筛选条件或时间范围后重试</p>
          </div>
        </template>
      </el-table>

      <div class="audit-pager">
        <el-pagination
          background
          :current-page="page"
          :page-sizes="[20, 50, 100, 200]"
          :page-size="size"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="handleSizeChange"
          @current-change="handlePageChange"
        />
      </div>
    </data-card>

    <el-drawer
      title="审计事件详情"
      :visible.sync="detailVisible"
      size="520px"
      append-to-body
    >
      <div v-if="activeLog" class="audit-detail">
        <div class="audit-detail__hero">
          <div class="audit-detail__hero-main">
            <span class="audit-detail__action">{{
              activeLog.action || '—'
            }}</span>
            <span class="audit-detail__time">{{
              activeLog.createTime | dateFormat
            }}</span>
          </div>
          <div class="audit-detail__hero-tags">
            <span
              class="audit-tag"
              :class="outcomeClass(activeLog.outcome)"
              >{{ outcomeLabel(activeLog.outcome) }}</span
            >
            <span class="audit-tag" :class="riskClass(activeLog.riskLevel)"
              >风险：{{ riskLabel(activeLog.riskLevel) }}</span
            >
          </div>
        </div>

        <section class="audit-detail__section">
          <h4 class="audit-detail__caption">基本信息</h4>
          <dl class="audit-detail__list">
            <div class="audit-detail__row">
              <dt>事件 ID</dt>
              <dd class="text-mono">{{ activeLog.eventId || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>链路 ID</dt>
              <dd class="text-mono">{{ activeLog.traceId || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>类别</dt>
              <dd>
                <span
                  class="audit-tag"
                  :class="categoryClass(activeLog.category)"
                  >{{ categoryLabel(activeLog.category) }}</span
                >
              </dd>
            </div>
            <div class="audit-detail__row">
              <dt>结果</dt>
              <dd>
                <span
                  class="audit-tag"
                  :class="outcomeClass(activeLog.outcome)"
                  >{{ outcomeLabel(activeLog.outcome) }}</span
                >
              </dd>
            </div>
            <div class="audit-detail__row">
              <dt>风险级别</dt>
              <dd>
                <span
                  class="audit-tag"
                  :class="riskClass(activeLog.riskLevel)"
                  >{{ riskLabel(activeLog.riskLevel) }}</span
                >
              </dd>
            </div>
            <div class="audit-detail__row">
              <dt>耗时</dt>
              <dd>{{ durationText(activeLog.durationMs) }}</dd>
            </div>
          </dl>
        </section>

        <section class="audit-detail__section">
          <h4 class="audit-detail__caption">操作人</h4>
          <dl class="audit-detail__list">
            <div class="audit-detail__row">
              <dt>操作人</dt>
              <dd>{{ actorName(activeLog) }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>操作人 ID</dt>
              <dd class="text-mono">{{ activeLog.actorId || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>操作人类型</dt>
              <dd>{{ actorTypeLabel(activeLog.actorType) }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>客户端 IP</dt>
              <dd class="text-mono">{{ activeLog.clientIp || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>User-Agent</dt>
              <dd class="audit-detail__wrap">
                {{ activeLog.userAgent || '—' }}
              </dd>
            </div>
          </dl>
        </section>

        <section class="audit-detail__section">
          <h4 class="audit-detail__caption">请求与对象</h4>
          <dl class="audit-detail__list">
            <div class="audit-detail__row">
              <dt>请求</dt>
              <dd class="audit-detail__wrap">
                <span
                  v-if="activeLog.requestMethod"
                  class="audit-method"
                  :class="methodClass(activeLog.requestMethod)"
                  >{{ activeLog.requestMethod }}</span
                >
                <span class="text-mono">{{ activeLog.requestUri || '—' }}</span>
              </dd>
            </div>
            <div class="audit-detail__row">
              <dt>对象类型</dt>
              <dd>{{ activeLog.targetType || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>对象 ID</dt>
              <dd class="text-mono">{{ activeLog.targetId || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>对象名称</dt>
              <dd>{{ activeLog.targetName || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>错误码</dt>
              <dd class="text-mono">{{ activeLog.errorCode || '—' }}</dd>
            </div>
            <div class="audit-detail__row">
              <dt>错误信息</dt>
              <dd
                class="audit-detail__wrap"
                :class="{ 'is-error': activeLog.errorMessage }"
              >
                {{ activeLog.errorMessage || '—' }}
              </dd>
            </div>
          </dl>
        </section>

        <section class="audit-detail__section">
          <h4 class="audit-detail__caption">事件详情（已脱敏）</h4>
          <pre v-if="formattedDetail" class="audit-detail__json">{{
            formattedDetail
          }}</pre>
          <p v-else class="audit-detail__placeholder">无详情数据</p>
        </section>
      </div>
    </el-drawer>
  </div>
</template>

<script>
import PageHeader from '../../components/page-header.vue'
import DataCard from '../../components/data-card.vue'
import auditApi from '../../http/Audit'

const CATEGORY_OPTIONS = [
  { value: 'AUTH', label: '认证事件' },
  { value: 'ADMIN', label: '管理操作' },
  { value: 'AUTHORIZATION', label: '鉴权事件' },
  { value: 'SYSTEM', label: '系统事件' },
  { value: 'WORKITEM', label: '需求协作' },
  { value: 'FEATURE', label: '功能用例' },
  { value: 'PIPELINE', label: '流水线交付' },
  { value: 'SERVICE', label: '服务环境' },
]

const OUTCOME_OPTIONS = [
  { value: 'SUCCESS', label: '成功' },
  { value: 'FAILURE', label: '失败' },
  { value: 'DENIED', label: '被拒绝' },
]

const RISK_OPTIONS = [
  { value: 'LOW', label: '低' },
  { value: 'MEDIUM', label: '中' },
  { value: 'HIGH', label: '高' },
]

const ACTOR_TYPE_OPTIONS = [
  { value: 'USER', label: '用户' },
  { value: 'API_TOKEN', label: 'API Token' },
  { value: 'ANONYMOUS', label: '匿名' },
  { value: 'SYSTEM', label: '系统' },
]

const PICKER_OPTIONS = {
  shortcuts: [
    {
      text: '今天',
      onClick(picker) {
        const today = new Date()
        picker.$emit('pick', [today, today])
      },
    },
    {
      text: '最近 7 天',
      onClick(picker) {
        const end = new Date()
        const start = new Date()
        start.setDate(start.getDate() - 6)
        picker.$emit('pick', [start, end])
      },
    },
    {
      text: '最近 30 天',
      onClick(picker) {
        const end = new Date()
        const start = new Date()
        start.setDate(start.getDate() - 29)
        picker.$emit('pick', [start, end])
      },
    },
  ],
}

function parseDateParts(value) {
  const parts = String(value || '')
    .split('-')
    .map((item) => Number(item))
  if (parts.length !== 3 || parts.some((item) => isNaN(item))) {
    return null
  }
  return parts
}

function dayStart(value) {
  const parts = parseDateParts(value)
  if (!parts) {
    return undefined
  }
  return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).getTime()
}

function dayEnd(value) {
  const parts = parseDateParts(value)
  if (!parts) {
    return undefined
  }
  return new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).getTime()
}

function timestampText() {
  const now = new Date()
  const pad = (num) => String(num).padStart(2, '0')
  return (
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  )
}

function labelOf(options, value) {
  const hit = options.find((item) => item.value === value)
  return hit ? hit.label : value || '—'
}

export default {
  components: { PageHeader, DataCard },
  data() {
    return {
      loading: false,
      exporting: false,
      logs: [],
      total: 0,
      page: 1,
      size: 20,
      query: {
        keyword: '',
        category: '',
        outcome: '',
        riskLevel: '',
        actor: '',
        clientIp: '',
        timeRange: null,
      },
      categoryOptions: CATEGORY_OPTIONS,
      outcomeOptions: OUTCOME_OPTIONS,
      riskOptions: RISK_OPTIONS,
      pickerOptions: PICKER_OPTIONS,
      detailVisible: false,
      activeLog: null,
    }
  },
  computed: {
    formattedDetail() {
      const detail =
        this.activeLog && this.activeLog.detail ? this.activeLog.detail : ''
      if (!detail) {
        return ''
      }
      try {
        return JSON.stringify(JSON.parse(detail), null, 2)
      } catch (e) {
        return detail
      }
    },
  },
  created() {
    this.getLogs()
  },
  methods: {
    getLogs() {
      this.loading = true
      auditApi
        .queryLogs(this.buildFilters(), this.page, this.size)
        .then((res) => {
          const pageData = (res && res.data) || {}
          this.logs = pageData.data || []
          this.total = pageData.total || 0
          this.loading = false
        })
        .catch(() => {
          this.loading = false
        })
    },
    buildFilters() {
      const query = this.query
      const params = {}
      if (query.keyword && query.keyword.trim()) {
        params.keyword = query.keyword.trim()
      }
      if (query.category) {
        params.category = query.category
      }
      if (query.outcome) {
        params.outcome = query.outcome
      }
      if (query.riskLevel) {
        params.riskLevel = query.riskLevel
      }
      if (query.actor && query.actor.trim()) {
        params.actor = query.actor.trim()
      }
      if (query.clientIp && query.clientIp.trim()) {
        params.clientIp = query.clientIp.trim()
      }
      if (query.timeRange && query.timeRange.length === 2) {
        const startTime = dayStart(query.timeRange[0])
        const endTime = dayEnd(query.timeRange[1])
        if (startTime !== undefined) {
          params.startTime = startTime
        }
        if (endTime !== undefined) {
          params.endTime = endTime
        }
      }
      return params
    },
    startQuery() {
      this.page = 1
      this.getLogs()
    },
    resetQuery() {
      this.query = {
        keyword: '',
        category: '',
        outcome: '',
        riskLevel: '',
        actor: '',
        clientIp: '',
        timeRange: null,
      }
      this.page = 1
      this.getLogs()
    },
    handleSizeChange(size) {
      this.size = size
      this.page = 1
      this.getLogs()
    },
    handlePageChange(page) {
      this.page = page
      this.getLogs()
    },
    openDetail(row) {
      this.activeLog = row
      this.detailVisible = true
    },
    exportLogs() {
      if (this.exporting) {
        return
      }
      this.exporting = true
      auditApi
        .exportLogs(this.buildFilters())
        .then((res) => {
          const blob =
            res.data instanceof Blob ? res.data : new Blob([res.data || ''])
          const headers = (res && res.headers) || {}
          const disposition =
            headers['content-disposition'] ||
            headers['Content-Disposition'] ||
            ''
          let filename = ''
          const matched = /filename="?([^";]+)"?/i.exec(disposition)
          if (matched && matched[1]) {
            filename = matched[1]
          }
          if (!filename) {
            filename = `audit-logs-${timestampText()}.csv`
          }
          const downloadUrl = window.URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = downloadUrl
          link.download = filename
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
          window.URL.revokeObjectURL(downloadUrl)
          this.exporting = false
          this.$notify.success('审计日志已导出')
        })
        .catch(() => {
          this.exporting = false
        })
    },
    categoryLabel(value) {
      return labelOf(CATEGORY_OPTIONS, value)
    },
    categoryClass(value) {
      const map = {
        AUTH: 'is-brand',
        ADMIN: 'is-success',
        AUTHORIZATION: 'is-warning',
        SYSTEM: 'is-info',
        WORKITEM: 'is-brand',
        FEATURE: 'is-success',
        PIPELINE: 'is-warning',
        SERVICE: 'is-info',
      }
      return map[value] || 'is-muted'
    },
    outcomeLabel(value) {
      return labelOf(OUTCOME_OPTIONS, value)
    },
    outcomeClass(value) {
      const map = {
        SUCCESS: 'is-success',
        FAILURE: 'is-danger',
        DENIED: 'is-warning',
      }
      return map[value] || 'is-muted'
    },
    riskLabel(value) {
      return labelOf(RISK_OPTIONS, value)
    },
    riskClass(value) {
      const map = {
        LOW: 'is-info',
        MEDIUM: 'is-warning',
        HIGH: 'is-danger',
      }
      return map[value] || 'is-muted'
    },
    actorTypeLabel(value) {
      return labelOf(ACTOR_TYPE_OPTIONS, value || 'SYSTEM')
    },
    actorName(row) {
      if (row.actorName) {
        return row.actorName
      }
      if (row.actorId) {
        return row.actorId
      }
      return labelOf(ACTOR_TYPE_OPTIONS, row.actorType || 'ANONYMOUS')
    },
    actorSub(row) {
      const parts = []
      if (row.actorName && row.actorId) {
        parts.push(row.actorId)
      }
      if (row.actorType) {
        parts.push(labelOf(ACTOR_TYPE_OPTIONS, row.actorType))
      }
      return parts.join(' · ')
    },
    hasTarget(row) {
      return !!(row.targetType || row.targetName || row.targetId)
    },
    targetText(row) {
      return row.targetName || row.targetId || '—'
    },
    methodClass(method) {
      const value = (method || '').toUpperCase()
      if (value === 'GET' || value === 'HEAD') {
        return 'is-get'
      }
      if (value === 'POST') {
        return 'is-post'
      }
      if (value === 'PUT' || value === 'PATCH') {
        return 'is-put'
      }
      if (value === 'DELETE') {
        return 'is-del'
      }
      return 'is-any'
    },
    durationText(durationMs) {
      if (durationMs === null || durationMs === undefined) {
        return '—'
      }
      return `${durationMs} ms`
    },
  },
}
</script>

<style lang="less" scoped>
.audit-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2) var(--wd-s3);
  padding: var(--wd-s3) var(--wd-s5);
  border-bottom: 1px solid var(--wd-border);
}

.audit-toolbar__search {
  width: 252px;
}

.audit-toolbar__select {
  width: 132px;

  &.is-narrow {
    width: 108px;
  }
}

.audit-toolbar__short {
  width: 128px;
}

.audit-toolbar__date {
  width: 250px;
}

.audit-toolbar__count {
  margin-left: auto;
  font-size: 12px;
  color: var(--wd-text-3);
  white-space: nowrap;

  b {
    color: var(--wd-text-1);
    font-weight: 600;
  }
}

.audit-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-size: 11.5px;
  line-height: 18px;
  white-space: nowrap;

  &.is-brand {
    background: var(--wd-brand-soft);
    border-color: var(--wd-brand-ring);
    color: var(--wd-brand-hover);
  }

  &.is-success {
    background: var(--wd-success-soft);
    border-color: var(--wd-success-border);
    color: var(--wd-success);
  }

  &.is-warning {
    background: var(--wd-warning-soft);
    border-color: var(--wd-warning-border);
    color: var(--wd-warning);
  }

  &.is-danger {
    background: var(--wd-danger-soft);
    border-color: var(--wd-danger-border);
    color: var(--wd-danger);
  }

  &.is-info {
    background: var(--wd-info-soft);
    border-color: var(--wd-info-border);
    color: var(--wd-text-2);
  }

  &.is-muted {
    background: var(--wd-surface-2);
    border-color: var(--wd-border);
    color: var(--wd-text-3);
  }
}

.audit-time,
.audit-ip,
.audit-duration {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);
  white-space: nowrap;
}

.audit-action {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-1);
  word-break: break-all;
}

.audit-actor {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.4;
}

.audit-actor__name {
  color: var(--wd-text-1);
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.audit-actor__sub {
  margin-top: 2px;
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.audit-target {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.audit-target__type {
  flex-shrink: 0;
  padding: 0 5px;
  height: 18px;
  border: 1px solid var(--wd-border-strong);
  border-radius: 4px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  line-height: 16px;
}

.audit-target__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--wd-text-2);
  font-size: 12.5px;
}

.audit-request {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.audit-request__uri {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--wd-text-2);
  font-family: var(--wd-font-mono);
  font-size: 12px;
}

.audit-method {
  display: inline-block;
  flex-shrink: 0;
  min-width: 44px;
  height: 18px;
  padding: 0 5px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 16px;
  text-align: center;

  &.is-get {
    border-color: var(--wd-success-border);
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }

  &.is-post {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-put {
    border-color: var(--wd-warning-border);
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-del {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }

  &.is-any {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
    color: var(--wd-text-2);
  }
}

.audit-pager {
  display: flex;
  justify-content: flex-end;
  padding: var(--wd-s3) var(--wd-s5);
}

.audit-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--wd-s5) 0;
}

.audit-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-bottom: var(--wd-s2);
  border-radius: 50%;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 20px;
}

.audit-empty__title {
  margin: 0;
  color: var(--wd-text-2);
  font-size: 13px;
}

.audit-empty__desc {
  margin: 4px 0 0;
  color: var(--wd-text-3);
  font-size: 12px;
}

.audit-detail {
  padding: var(--wd-s4) var(--wd-s5) var(--wd-s5);
}

.audit-detail__hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--wd-s3);
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.audit-detail__hero-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.audit-detail__action {
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 15px;
  font-weight: 600;
  word-break: break-all;
}

.audit-detail__time {
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 12px;
}

.audit-detail__hero-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  flex-shrink: 0;
}

.audit-detail__section {
  margin-top: var(--wd-s5);
}

.audit-detail__caption {
  margin: 0 0 var(--wd-s2);
  color: var(--wd-text-2);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.audit-detail__list {
  margin: 0;
  padding: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  overflow: hidden;
}

.audit-detail__row {
  display: flex;
  gap: var(--wd-s3);
  padding: 9px 14px;
  border-bottom: 1px solid var(--wd-border);
  font-size: 12.5px;
  line-height: 1.55;

  &:last-child {
    border-bottom: none;
  }

  dt {
    flex: 0 0 92px;
    color: var(--wd-text-3);
  }

  dd {
    flex: 1;
    min-width: 0;
    margin: 0;
    color: var(--wd-text-1);
    word-break: break-all;
  }
}

.audit-detail__wrap {
  white-space: pre-wrap;
  word-break: break-word;
}

.audit-detail__row dd.is-error {
  color: var(--wd-danger);
}

.audit-detail__json {
  margin: 0;
  max-height: 320px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-family: var(--wd-font-mono);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
  overflow: auto;
}

.audit-detail__placeholder {
  margin: 0;
  padding: 12px 14px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  color: var(--wd-text-3);
  font-size: 12.5px;
}
</style>
