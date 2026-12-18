<template>
  <div class="page record-page">
    <!-- 页头 -->
    <header class="record-head">
      <div class="record-head__main">
        <button
          type="button"
          class="record-back"
          title="返回任务列表"
          @click="goBack"
        >
          <i class="el-icon-arrow-left"></i>
        </button>
        <div class="record-head__titles">
          <div class="record-head__title-row">
            <h1 class="record-head__title" :title="taskTitle">
              {{ taskTitle }}
            </h1>
            <span
              v-if="recordStatusMeta"
              class="status-pill"
              :class="recordStatusMeta.cls"
            >
              <i :class="recordStatusMeta.icon"></i>
              {{ recordStatusMeta.label }}
            </span>
          </div>
          <div class="record-head__meta">
            <span class="head-meta" :title="'执行记录 ID：' + (recordId || '-')">
              <i class="el-icon-key"></i>
              <span class="head-meta__label">执行记录 ID</span>
              <span class="head-meta__code">{{ recordId || '-' }}</span>
            </span>
            <span v-if="detailExecuteUser" class="head-meta">
              <i class="el-icon-user"></i>
              {{ detailExecuteUser }}
            </span>
            <span v-if="detailTime" class="head-meta">
              <i class="el-icon-time"></i>
              {{ detailTime | dateFormat }}
            </span>
            <span v-if="polling" class="head-meta is-live">
              <i class="el-icon-loading"></i>
              实时刷新中
            </span>
          </div>
        </div>
      </div>
      <div class="record-head__actions">
        <el-button icon="el-icon-refresh" :loading="refreshing" @click="refreshAll"
          >刷新</el-button
        >
        <el-button
          type="primary"
          plain
          icon="el-icon-view"
          @click="showRecordConfig"
          >查看配置</el-button
        >
      </div>
    </header>

    <!-- 执行统计 -->
    <section class="summary-card">
      <div class="summary-ring" :style="ringStyle">
        <div class="summary-ring__inner">
          <span class="summary-ring__value">{{ executePercent }}%</span>
          <span class="summary-ring__label">执行进度</span>
        </div>
      </div>

      <div class="summary-stats">
        <div class="summary-stat">
          <span class="summary-stat__label">用例总数</span>
          <span class="summary-stat__value">{{ totalCount }}</span>
        </div>
        <div class="summary-stat">
          <span class="summary-stat__label">
            <span class="stat-dot is-success"></span>成功
          </span>
          <span class="summary-stat__value is-success">{{ successCount }}</span>
        </div>
        <div class="summary-stat">
          <span class="summary-stat__label">
            <span class="stat-dot is-danger"></span>失败
          </span>
          <span class="summary-stat__value is-danger">{{ errorCount }}</span>
        </div>
      </div>

      <div class="summary-rate">
        <div class="summary-rate__head">
          <span class="summary-rate__label">执行成功率</span>
          <span class="summary-rate__value" :class="rateTone"
            >{{ resultPercent }}%</span
          >
        </div>
        <div class="summary-rate__bar">
          <span :class="rateTone" :style="{ width: resultPercent + '%' }"></span>
        </div>
        <span class="summary-rate__hint">
          已执行 {{ finishedCount }} / {{ totalCount }} 个用例
        </span>
      </div>
    </section>

    <!-- 主体：用例列表 + 执行详情 -->
    <section class="record-body">
      <data-card class="case-panel" flush>
        <template #header>
          <span class="card-title">用例列表</span>
          <span class="card-count">{{ finishedCount }} / {{ totalCount }}</span>
        </template>
        <div class="case-toolbar">
          <el-input
            v-model="filterText"
            size="small"
            clearable
            prefix-icon="el-icon-search"
            placeholder="搜索用例名称"
          ></el-input>
          <div class="filter-tabs">
            <button
              type="button"
              class="filter-tab"
              :class="{ 'is-active': filterStatus === 1 }"
              @click="chooseStatus(1)"
            >
              全部
              <span class="filter-tab__count">{{ totalCount }}</span>
            </button>
            <button
              type="button"
              class="filter-tab"
              :class="{ 'is-active': filterStatus === 2 }"
              @click="chooseStatus(2)"
            >
              失败
              <span class="filter-tab__count is-danger">{{ errorCount }}</span>
            </button>
            <button
              type="button"
              class="filter-tab"
              :class="{ 'is-active': filterStatus === 3 }"
              @click="chooseStatus(3)"
            >
              成功
              <span class="filter-tab__count is-success">{{ successCount }}</span>
            </button>
          </div>
        </div>
        <div v-loading="treeLoading" class="case-tree-wrap">
          <el-tree
            v-if="recordData.length"
            ref="tree"
            class="case-tree"
            node-key="featureId"
            :data="recordData"
            :props="{ children: 'children', label: 'featureName' }"
            :default-expanded-keys="defaultExpandedKeys"
            :current-node-key="selectFeatureId"
            :filter-node-method="filterNode"
            highlight-current
            @node-click="treeNodeClick"
            @node-expand="onNodeExpand"
            @node-collapse="onNodeCollapse"
          >
            <div
              slot-scope="{ node, data }"
              class="tree-node"
              :class="[nodeTone(node, data), { 'is-group': !node.isLeaf }]"
            >
              <i class="tree-node__icon" :class="nodeIcon(node, data)"></i>
              <span class="tree-node__label" :title="node.label">{{
                node.label
              }}</span>
              <span v-if="data.skip" class="tree-node__skip">已禁用</span>
            </div>
          </el-tree>
          <div v-else class="panel-empty">
            <i class="el-icon-folder-opened"></i>
            <span>暂无用例执行数据</span>
          </div>
        </div>
      </data-card>

      <data-card class="detail-panel" flush>
        <template #header>
          <template v-if="!isShowEmpty">
            <span class="detail-title" :title="chooseFeature.featureName">{{
              chooseFeature.featureName || '用例详情'
            }}</span>
            <span
              v-if="chooseStatusMeta"
              class="status-pill"
              :class="chooseStatusMeta.cls"
            >
              <i :class="chooseStatusMeta.icon"></i>
              {{ chooseStatusMeta.label }}
            </span>
          </template>
          <span v-else class="card-title">执行详情</span>
        </template>
        <template #actions>
          <span
            v-if="!isShowEmpty && chooseFeature.historyId"
            class="detail-history"
            :title="'执行历史 ID：' + chooseFeature.historyId"
          >
            <i class="el-icon-key"></i>
            <span class="detail-history__label">执行历史 ID</span>
            <span class="detail-history__code">{{
              chooseFeature.historyId
            }}</span>
          </span>
        </template>

        <div v-if="isShowEmpty" class="detail-empty">
          <span class="detail-empty__icon">
            <i class="el-icon-view"></i>
          </span>
          <p class="detail-empty__title">选择左侧用例查看执行详情</p>
          <p class="detail-empty__desc">
            支持查看该用例在预置、执行、清理三个阶段的请求、响应与断言日志
          </p>
        </div>

        <div v-else class="detail-body">
          <div class="stage-bar">
            <button
              v-for="stage in stages"
              :key="stage.name"
              type="button"
              class="stage-tab"
              :class="{ 'is-active': activeName === stage.name }"
              @click="activeName = stage.name"
            >
              <i :class="stage.icon"></i>
              <span class="stage-tab__label">{{ stage.label }}</span>
              <span class="stage-tab__count">{{ stage.list.length }}</span>
              <span
                v-if="stage.error"
                class="stage-tab__error"
                title="该阶段存在异常执行点"
              >
                <i class="el-icon-warning"></i>
              </span>
            </button>
          </div>
          <div class="detail-log">
            <div v-if="recordsLoading" class="detail-state">
              <i class="el-icon-loading"></i>
              <span>正在加载执行日志…</span>
            </div>
            <div v-else-if="recordsError" class="detail-state">
              <i class="el-icon-warning-outline"></i>
              <span>日志加载失败，请稍后重试</span>
              <el-button size="mini" plain @click="reloadRecords"
                >重新加载</el-button
              >
            </div>
            <PanelList v-else :list="activeStageList" />
          </div>
        </div>
      </data-card>
    </section>

    <!-- 任务执行配置 -->
    <el-dialog
      title="任务执行配置"
      :visible.sync="dialogVisible"
      width="680px"
      append-to-body
      class="config-dialog"
    >
      <p class="config-dialog__hint">
        <i class="el-icon-info"></i>
        任务执行时注入的全局配置参数
      </p>
      <div v-loading="configLoading" class="config-dialog__body">
        <json-viewer
          v-if="!configLoading"
          :value="jsonData"
          :expand-depth="5"
          copyable
          boxed
          sort
        ></json-viewer>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import taskApi from '../../http/Task'
import caseApi from '../../http/TestCase'
import featureApi from '../../http/Feature'
import DataCard from '../../components/data-card.vue'
import PanelList from '../../components/panel-list.vue'
import JsonViewer from 'vue-json-viewer'

const STAGES = [
  { name: 'preset', label: '预置', icon: 'el-icon-s-tools' },
  { name: 'execute', label: '执行', icon: 'el-icon-video-play' },
  { name: 'clean', label: '清理', icon: 'el-icon-delete' },
]

const RECORD_STATUS = {
  1: { label: '处理成功', cls: 'is-success', icon: 'el-icon-circle-check' },
  2: { label: '处理失败', cls: 'is-danger', icon: 'el-icon-circle-close' },
  3: { label: '处理超时', cls: 'is-warning', icon: 'el-icon-time' },
  4: { label: '运行中', cls: 'is-brand', icon: 'el-icon-loading' },
  5: { label: '跳过失败', cls: 'is-warning', icon: 'el-icon-remove-outline' },
  6: { label: '停止运行', cls: 'is-info', icon: 'el-icon-circle-close' },
}

const FEATURE_STATUS = {
  1: { label: '执行成功', cls: 'is-success', icon: 'el-icon-circle-check' },
  2: { label: '执行失败', cls: 'is-danger', icon: 'el-icon-circle-close' },
  3: { label: '执行超时', cls: 'is-warning', icon: 'el-icon-time' },
  4: { label: '执行中', cls: 'is-brand', icon: 'el-icon-loading' },
}

export default {
  name: 'RecordDetail',
  components: {
    DataCard,
    PanelList,
    JsonViewer,
  },
  data() {
    return {
      recordId: '',
      recordDetail: {},
      recordStatus: 0,
      recordData: [],
      filterText: '',
      filterStatus: 1,
      activeName: 'preset',
      resultList: [],
      presetList: [],
      executeList: [],
      cleanList: [],
      presetError: false,
      executeError: false,
      cleanError: false,
      errorList: [],
      expandedKeys: [],
      selectFeatureId: '',
      selectFeatureCache: {},
      isShowEmpty: true,
      successCount: 0,
      errorCount: 0,
      pendingCount: 0,
      caseFeatureTotal: 0,
      recordsLoading: false,
      recordsError: false,
      detailSeq: 0,
      treeLoading: false,
      refreshing: false,
      queryInterval: null,
      dialogVisible: false,
      configLoading: false,
      jsonData: {},
    }
  },
  watch: {
    filterText(val) {
      this.$nextTick(() => {
        if (this.$refs.tree) {
          this.$refs.tree.filter(val)
        }
      })
    },
  },
  computed: {
    taskTitle() {
      return this.recordDetail.taskName || '任务执行详情'
    },
    recordStatusMeta() {
      return RECORD_STATUS[Number(this.recordStatus)] || null
    },
    detailTime() {
      return this.recordDetail.updateTime || this.recordDetail.createTime || ''
    },
    detailExecuteUser() {
      return this.recordDetail.executeUser || ''
    },
    polling() {
      return Number(this.recordStatus) === 4
    },
    finishedCount() {
      return this.successCount + this.errorCount
    },
    totalCount() {
      if (Number(this.recordStatus) === 4) {
        return this.caseFeatureTotal || this.finishedCount
      }
      return this.finishedCount || this.caseFeatureTotal
    },
    resultPercent() {
      if (!this.totalCount) return 0
      return Math.round((this.successCount / this.totalCount) * 100)
    },
    executePercent() {
      if (!this.totalCount) return 0
      return Math.round((this.finishedCount / this.totalCount) * 100)
    },
    rateTone() {
      if (!this.totalCount || Number(this.recordStatus) === 4) return 'is-brand'
      if (this.resultPercent >= 90) return 'is-success'
      if (this.resultPercent >= 60) return 'is-warning'
      return 'is-danger'
    },
    ringStyle() {
      const percent = Math.max(0, Math.min(100, this.executePercent))
      return {
        background: `conic-gradient(var(--wd-brand) ${percent}%, var(--wd-surface-3) 0)`,
      }
    },
    chooseFeature() {
      if (!this.selectFeatureId) return {}
      const hit = this.findFeature(this.recordData, this.selectFeatureId)
      return hit || this.selectFeatureCache
    },
    chooseStatusMeta() {
      const feature = this.chooseFeature || {}
      if (feature.skip) {
        return {
          label: '已禁用',
          cls: 'is-muted',
          icon: 'el-icon-remove-outline',
        }
      }
      return FEATURE_STATUS[Number(feature.executeStatus)] || null
    },
    defaultExpandedKeys() {
      const keys = this.errorList.slice()
      this.expandedKeys.forEach((key) => {
        if (keys.indexOf(key) === -1) {
          keys.push(key)
        }
      })
      return keys
    },
    stages() {
      const lists = {
        preset: this.presetList,
        execute: this.executeList,
        clean: this.cleanList,
      }
      const errors = {
        preset: this.presetError,
        execute: this.executeError,
        clean: this.cleanError,
      }
      return STAGES.map((item) =>
        Object.assign({}, item, {
          list: lists[item.name] || [],
          error: errors[item.name] || false,
        })
      )
    },
    activeStageList() {
      const active = this.stages.filter(
        (item) => item.name === this.activeName
      )[0]
      return active ? active.list : []
    },
  },
  methods: {
    goBack() {
      this.$router.push({ path: '/task' })
    },
    findFeature(list, featureId) {
      if (!Array.isArray(list) || !featureId) return null
      for (let i = 0; i < list.length; i++) {
        const item = list[i]
        if (!item) continue
        if (item.featureId === featureId) return item
        if (item.children && item.children.length) {
          const hit = this.findFeature(item.children, featureId)
          if (hit) return hit
        }
      }
      return null
    },
    statusClass(status) {
      switch (Number(status)) {
        case 1:
          return 'el-icon-circle-check'
        case 2:
          return 'el-icon-circle-close'
        case 3:
          return 'el-icon-warning'
        case 4:
          return 'el-icon-loading'
        default:
          return 'el-icon-remove-outline'
      }
    },
    nodeIcon(node, data) {
      if (node && !node.isLeaf) return 'el-icon-folder-opened'
      return this.statusClass(data && data.executeStatus)
    },
    nodeTone(node, data) {
      if (node && !node.isLeaf) return 'is-group'
      if (!data || data.skip) return 'is-muted'
      return this.featureTone(data.executeStatus)
    },
    featureTone(status) {
      switch (Number(status)) {
        case 1:
          return 'is-success'
        case 2:
          return 'is-danger'
        case 3:
          return 'is-warning'
        case 4:
          return 'is-brand'
        default:
          return 'is-muted'
      }
    },
    onNodeExpand(data) {
      if (!data || !data.featureId) return
      if (this.expandedKeys.indexOf(data.featureId) === -1) {
        this.expandedKeys.push(data.featureId)
      }
    },
    onNodeCollapse(data) {
      if (!data || !data.featureId) return
      const index = this.expandedKeys.indexOf(data.featureId)
      if (index !== -1) {
        this.expandedKeys.splice(index, 1)
      }
    },
    treeNodeClick(data) {
      if (!data || (data.children && data.children.length)) {
        return
      }
      this.selectFeatureId = data.featureId
      this.selectFeatureCache = Object.assign({}, data)
      this.isShowEmpty = false
      this.activeName = 'preset'
      this.loadExecuteRecords(data.historyId)
    },
    reloadRecords() {
      if (this.isShowEmpty) return
      this.loadExecuteRecords(this.chooseFeature.historyId)
    },
    loadExecuteRecords(historyId) {
      const seq = ++this.detailSeq
      this.resetStageData()
      if (!historyId) {
        this.recordsLoading = false
        this.recordsError = false
        return Promise.resolve()
      }
      this.recordsLoading = true
      this.recordsError = false
      return featureApi
        .getExecuteRecords(historyId)
        .then((res) => {
          if (seq !== this.detailSeq) return
          this.resultList = Array.isArray(res.data) ? res.data : []
          this.filterRecord()
        })
        .catch(() => {
          if (seq !== this.detailSeq) return
          this.recordsError = true
        })
        .then(() => {
          if (seq !== this.detailSeq) return
          this.recordsLoading = false
        })
    },
    resetStageData() {
      this.resultList = []
      this.presetList = []
      this.executeList = []
      this.cleanList = []
      this.presetError = false
      this.executeError = false
      this.cleanError = false
    },
    filterRecord() {
      const preset = []
      const execute = []
      const clean = []
      let presetError = false
      let executeError = false
      let cleanError = false
      this.resultList.forEach((item) => {
        if (!item) return
        const stage = Number(item.testStage)
        if (stage === 1) {
          preset.push(item)
          if (Number(item.status) !== 1) presetError = true
        } else if (stage === 2) {
          execute.push(item)
          if (Number(item.status) !== 1) executeError = true
        } else if (stage === 3) {
          clean.push(item)
          if (Number(item.status) !== 1) cleanError = true
        }
      })
      this.presetList = preset
      this.executeList = execute
      this.cleanList = clean
      this.presetError = presetError
      this.executeError = executeError
      this.cleanError = cleanError
      const active = this.stages.filter(
        (item) => item.name === this.activeName
      )[0]
      if (!active || !active.list.length) {
        const first = this.stages.filter((item) => item.list.length > 0)[0]
        this.activeName = first ? first.name : 'preset'
      }
    },
    chooseStatus(status) {
      this.filterStatus = status
      this.$nextTick(() => {
        if (this.$refs.tree) {
          this.$refs.tree.filter(this.filterText)
        }
      })
    },
    filterNode(value, data) {
      const item = data || {}
      if (
        this.filterStatus == 3 &&
        (!item.executeStatus || item.executeStatus != 1)
      ) {
        return false
      }
      if (
        this.filterStatus == 2 &&
        (!item.executeStatus || item.executeStatus != 2)
      ) {
        return false
      }
      if (!value) return true
      return String(item.featureName || '').indexOf(value) !== -1
    },
    getRecordDetail() {
      if (!this.recordId) return Promise.resolve()
      return taskApi
        .getTaskRecordDetail(this.recordId)
        .then((res) => {
          const data = res.data || {}
          this.recordDetail = data
          this.recordStatus = data.status || 0
          if (data.testCaseId) {
            this.getCaseFeatures(data.testCaseId)
          }
          if (Number(data.status) === 4) {
            this.startInterval()
          } else {
            this.stopInterval()
          }
        })
        .catch(() => {})
    },
    syncRecordStatus() {
      if (!this.recordId) return Promise.resolve()
      return taskApi
        .getTaskRecordDetail(this.recordId)
        .then((res) => {
          const data = res.data || {}
          this.recordDetail = Object.assign({}, this.recordDetail, data)
          this.recordStatus = data.status || 0
        })
        .catch(() => {})
    },
    getCaseFeatures(caseId) {
      return caseApi
        .getCaseFeatures(caseId)
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : []
          let count = 0
          list.forEach((item) => {
            if (item && item.featureType == 1) {
              count++
            }
          })
          if (count > 0) {
            this.caseFeatureTotal = count
          }
        })
        .catch(() => {})
    },
    getTaskHistories() {
      if (!this.recordId) return Promise.resolve()
      if (!this.recordData.length) {
        this.treeLoading = true
      }
      return taskApi
        .getTaskHistoryTree(this.recordId)
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : []
          this.successCount = 0
          this.errorCount = 0
          this.pendingCount = 0
          this.errorList = []
          this.displayTreeNode(list)
          this.recordData = list
          this.checkPollingDone()
          this.$nextTick(() => {
            const tree = this.$refs.tree
            if (!tree) return
            if (this.selectFeatureId) {
              tree.setCurrentKey(this.selectFeatureId)
            }
            tree.filter(this.filterText)
          })
        })
        .catch(() => {})
        .then(() => {
          this.treeLoading = false
        })
    },
    displayTreeNode(list) {
      list.forEach((item) => {
        if (!item) return
        const hasChildren = item.children && item.children.length > 0
        if (!hasChildren && !item.skip && !item.executeStatus) {
          this.pendingCount++
        }
        if (item.executeStatus) {
          if (item.executeStatus == 1) {
            this.successCount++
          } else {
            this.errorCount++
            if (item.featureId) {
              this.errorList.push(item.featureId)
            }
          }
        }
        if (hasChildren) {
          this.displayTreeNode(item.children)
        }
      })
    },
    checkPollingDone() {
      if (Number(this.recordStatus) !== 4 || !this.queryInterval) return
      const allDone = this.pendingCount === 0 && this.finishedCount > 0
      const totalReached =
        this.caseFeatureTotal > 0 && this.finishedCount >= this.caseFeatureTotal
      if (allDone || totalReached) {
        this.stopInterval()
        this.syncRecordStatus()
      }
    },
    startInterval() {
      if (this.queryInterval) return
      this.queryInterval = setInterval(() => {
        this.getTaskHistories()
      }, 2000)
    },
    stopInterval() {
      if (this.queryInterval) {
        clearInterval(this.queryInterval)
        this.queryInterval = null
      }
    },
    refreshAll() {
      this.refreshing = true
      const jobs = [this.getRecordDetail(), this.getTaskHistories()]
      if (!this.isShowEmpty && this.chooseFeature.historyId) {
        jobs.push(this.loadExecuteRecords(this.chooseFeature.historyId))
      }
      Promise.all(jobs)
        .catch(() => {})
        .then(() => {
          this.refreshing = false
        })
    },
    showRecordConfig() {
      this.dialogVisible = true
      this.configLoading = true
      taskApi
        .getTaskRecordDetail(this.recordId)
        .then((res) => {
          const raw = res.data ? res.data.taskConfig : ''
          if (!raw) {
            this.jsonData = {}
            return
          }
          try {
            this.jsonData = JSON.parse(raw)
          } catch (e) {
            this.jsonData = raw
          }
        })
        .catch(() => {})
        .then(() => {
          this.configLoading = false
        })
    },
  },
  created() {
    this.recordId = this.$route.query.recordId || ''
    this.getRecordDetail()
    this.getTaskHistories()
  },
  beforeDestroy() {
    this.stopInterval()
  },
}
</script>

<style lang="less" scoped>
/* ------------------------------------------------------------------ 页头 */
.record-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 16px;
}

.record-head__main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.record-back {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  color: var(--wd-text-2);
  font-size: 15px;
  cursor: pointer;
  transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
  }
}

.record-head__titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.record-head__title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-width: 0;
}

.record-head__title {
  margin: 0;
  max-width: 560px;
  overflow: hidden;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.2px;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.record-head__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.head-meta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;

  i {
    font-size: 12px;
  }

  &.is-live {
    color: var(--wd-brand-hover);
  }
}

.head-meta__label {
  color: var(--wd-text-3);
  white-space: nowrap;
}

.head-meta__code {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-2);
}

.record-head__actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

/* 状态胶囊 */
.status-pill {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 11px;
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;

  i {
    font-size: 11px;
  }

  &.is-success {
    color: var(--wd-success);
    background: var(--wd-success-soft);
    border-color: var(--wd-success-border);
  }

  &.is-danger {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
    border-color: var(--wd-danger-border);
  }

  &.is-warning {
    color: var(--wd-warning);
    background: var(--wd-warning-soft);
    border-color: var(--wd-warning-border);
  }

  &.is-brand {
    color: var(--wd-brand-hover);
    background: var(--wd-brand-soft);
    border-color: var(--wd-brand-ring);
  }

  &.is-info {
    color: var(--wd-info);
    background: var(--wd-info-soft);
    border-color: var(--wd-info-border);
  }

  &.is-muted {
    color: var(--wd-text-3);
    background: var(--wd-surface-2);
    border-color: var(--wd-border);
  }
}

/* ---------------------------------------------------------------- 统计概览 */
.summary-card {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px 28px;
  padding: 16px 20px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.summary-ring {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  transition: background 0.4s ease;

  &::before {
    content: '';
    position: absolute;
    top: 7px;
    right: 7px;
    bottom: 7px;
    left: 7px;
    border-radius: 50%;
    background: var(--wd-surface);
  }
}

.summary-ring__inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}

.summary-ring__value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;
}

.summary-ring__label {
  font-size: 10.5px;
  color: var(--wd-text-3);
}

.summary-stats {
  display: flex;
  align-items: stretch;
}

.summary-stat {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 96px;
  padding: 2px 24px;
  border-left: 1px solid var(--wd-border);

  &:first-child {
    padding-left: 0;
    border-left: none;
  }
}

.summary-stat__label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--wd-text-2);
}

.summary-stat__value {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--wd-text-1);
  letter-spacing: 0.2px;
  font-variant-numeric: tabular-nums;

  &.is-success {
    color: var(--wd-success);
  }

  &.is-danger {
    color: var(--wd-danger);
  }
}

.stat-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--wd-text-3);

  &.is-success {
    background: var(--wd-success);
  }

  &.is-danger {
    background: var(--wd-danger);
  }
}

.summary-rate {
  flex: 1;
  min-width: 220px;
  max-width: 360px;
  margin-left: auto;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.summary-rate__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.summary-rate__label {
  font-size: 12px;
  color: var(--wd-text-2);
}

.summary-rate__value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1;
  color: var(--wd-text-1);
  font-variant-numeric: tabular-nums;

  &.is-success {
    color: var(--wd-success);
  }

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-danger {
    color: var(--wd-danger);
  }

  &.is-brand {
    color: var(--wd-brand-hover);
  }
}

.summary-rate__bar {
  height: 6px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  overflow: hidden;

  > span {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--wd-brand);
    transition: width 0.4s ease;

    &.is-success {
      background: var(--wd-success);
    }

    &.is-warning {
      background: var(--wd-warning);
    }

    &.is-danger {
      background: var(--wd-danger);
    }
  }
}

.summary-rate__hint {
  font-size: 11.5px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
}

/* ------------------------------------------------------------------ 主体 */
.record-body {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  gap: 16px;
  align-items: stretch;
}

.case-panel,
.detail-panel {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 316px);
  min-height: 460px;
}

.case-panel ::v-deep .data-card__head,
.detail-panel ::v-deep .data-card__head {
  flex: none;
}

.case-panel ::v-deep .data-card__body,
.detail-panel ::v-deep .data-card__body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.card-count {
  font-size: 12px;
  color: var(--wd-text-3);
  font-variant-numeric: tabular-nums;
}

/* 左侧用例列表 */
.case-toolbar {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--wd-border);
}

.filter-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.filter-tab {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 26px;
  padding: 0 6px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: color 0.16s ease, background 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-overlay-hover);
  }

  &.is-active {
    color: var(--wd-brand-hover);
    background: var(--wd-brand-soft);
    box-shadow: inset 0 0 0 1px var(--wd-brand-ring);
  }
}

.filter-tab__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 10.5px;
  line-height: 1;
  font-variant-numeric: tabular-nums;

  &.is-danger {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }

  &.is-success {
    color: var(--wd-success);
    background: var(--wd-success-soft);
  }
}

.filter-tab.is-active .filter-tab__count {
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);

  &.is-danger {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }

  &.is-success {
    color: var(--wd-success);
    background: var(--wd-success-soft);
  }
}

.case-tree-wrap {
  flex: 1 1 auto;
  min-height: 0;
  padding: 8px;
  overflow-y: auto;
}

.case-tree {
  ::v-deep .el-tree-node__content {
    height: 34px;
    padding-right: 4px;
    border-radius: var(--wd-radius-xs);
    transition: background 0.16s ease;
  }

  ::v-deep .el-tree-node__expand-icon {
    padding: 5px;
    font-size: 12px;
    color: var(--wd-text-3);

    &.is-leaf {
      color: transparent;
    }
  }

  ::v-deep .el-tree-node__content:hover {
    background: var(--wd-surface-2);
  }

  ::v-deep .el-tree-node.is-current > .el-tree-node__content {
    background: var(--wd-brand-soft);
  }
}

.tree-node {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding-right: 8px;
  font-size: 12.5px;
  color: var(--wd-text-1);

  &.is-success .tree-node__icon {
    color: var(--wd-success);
  }

  &.is-danger .tree-node__icon {
    color: var(--wd-danger);
  }

  &.is-danger .tree-node__label {
    color: var(--wd-danger);
  }

  &.is-warning .tree-node__icon {
    color: var(--wd-warning);
  }

  &.is-brand .tree-node__icon {
    color: var(--wd-brand-hover);
  }

  &.is-muted {
    color: var(--wd-text-3);
  }

  &.is-muted .tree-node__icon {
    color: var(--wd-text-3);
  }

  &.is-group {
    color: var(--wd-text-2);
  }

  &.is-group .tree-node__icon {
    color: var(--wd-text-3);
  }
}

.tree-node__icon {
  flex: none;
  font-size: 14px;
  line-height: 1;
  color: var(--wd-text-3);
}

.tree-node__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tree-node__skip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 10px;
  line-height: 1;
}

.panel-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  min-height: 180px;
  color: var(--wd-text-3);
  font-size: 12.5px;

  i {
    font-size: 28px;
    opacity: 0.6;
  }
}

/* 右侧执行详情 */
.detail-title {
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.detail-history {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 11.5px;
  color: var(--wd-text-3);

  i {
    flex: none;
    font-size: 12px;
  }
}

.detail-history__label {
  flex: none;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.detail-history__code {
  max-width: 260px;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  color: var(--wd-text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.detail-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 240px;
  padding: 40px 20px;
  text-align: center;
}

.detail-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-bottom: 4px;
  border: 1px solid var(--wd-border);
  border-radius: 50%;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 24px;
}

.detail-empty__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.detail-empty__desc {
  margin: 0;
  max-width: 340px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.detail-body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.stage-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
  overflow-x: auto;
}

.stage-tab {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.16s ease;

  > i {
    font-size: 13px;
    color: var(--wd-text-3);
  }

  &:hover {
    border-color: var(--wd-border-strong);
    color: var(--wd-text-1);
  }

  &.is-active {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);

    > i {
      color: var(--wd-brand-hover);
    }

    .stage-tab__count {
      background: var(--wd-brand);
      color: #fff;
    }
  }
}

.stage-tab__label {
  line-height: 1;
}

.stage-tab__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.stage-tab__error {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--wd-danger-soft);
  color: var(--wd-danger);

  i {
    font-size: 11px;
    line-height: 1;
  }
}

.detail-log {
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px;
  overflow-y: auto;
  background: var(--wd-bg);
}

.detail-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 220px;
  color: var(--wd-text-3);
  font-size: 12.5px;

  > i {
    font-size: 26px;
    opacity: 0.7;
  }
}

/* ---------------------------------------------------------------- 配置弹窗 */
.config-dialog {
  ::v-deep .el-dialog {
    max-width: calc(100vw - 32px);
  }

  ::v-deep .el-dialog__header {
    padding: 16px 44px 14px 20px;
    border-bottom: 1px solid var(--wd-border);
  }

  ::v-deep .el-dialog__title {
    font-size: 15px;
    font-weight: 600;
  }

  ::v-deep .el-dialog__body {
    padding: 16px 20px 20px;
  }
}

.config-dialog__hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--wd-text-3);

  i {
    font-size: 13px;
  }
}

.config-dialog__body {
  min-height: 120px;
  max-height: 56vh;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-bg);
  overflow: auto;

  ::v-deep .jv-container.boxed {
    border: none !important;
    background: transparent !important;
  }
}

@media (max-width: 1100px) {
  .record-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .case-panel,
  .detail-panel {
    height: auto;
    min-height: 0;
  }

  .case-tree-wrap {
    max-height: 320px;
  }

  .detail-log {
    max-height: 60vh;
  }
}
</style>
