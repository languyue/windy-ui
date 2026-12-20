<template>
  <div class="history-panel">
    <div class="history-bar">
      <span class="history-bar__count">共 {{ historyData.length }} 条记录</span>
      <div class="history-bar__actions">
        <template v-if="selectedRows.length">
          <span class="history-bar__selected"
            >已选 {{ selectedRows.length }} 条</span
          >
          <el-button
            type="danger"
            plain
            size="mini"
            icon="el-icon-delete"
            :loading="batchDeleting"
            @click="batchDeleteHistory"
            >批量删除</el-button
          >
        </template>
        <el-button size="mini" icon="el-icon-refresh" @click="refreshRecords"
          >刷新</el-button
        >
        <el-button
          v-if="feature"
          type="primary"
          size="mini"
          icon="el-icon-video-play"
          @click="startDebug"
          >调试</el-button
        >
      </div>
    </div>
    <el-table
      ref="historyTable"
      :data="historyData"
      size="mini"
      style="width: 100%"
      :height="$tableHeight"
      @selection-change="handleSelectionChange"
    >
      <el-table-column type="selection" width="48"></el-table-column>
      <el-table-column prop="featureName" label="用例" min-width="160">
        <template slot-scope="scope">
          <textview :text="scope.row.featureName" :len="15" />
        </template>
      </el-table-column>
      <el-table-column prop="historyId" label="执行 ID" min-width="220">
        <template slot-scope="scope">
          <span class="text-mono">{{ scope.row.historyId }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="createTime" label="执行时间" width="180">
        <template slot-scope="scope">
          {{ scope.row.createTime | dateFormat }}
        </template>
      </el-table-column>
      <el-table-column prop="executeStatus" label="结果" width="100">
        <template slot-scope="scope">
          <el-tag v-if="scope.row.executeStatus == 1" type="success"
            >成功</el-tag
          >
          <el-tag v-if="scope.row.executeStatus == 3" type="danger"
            >超时</el-tag
          >
          <el-tag v-if="scope.row.executeStatus == 4" type="primary"
            >执行中</el-tag
          >
          <el-tag v-if="scope.row.executeStatus == 2" type="danger"
            >失败</el-tag
          >
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120">
        <template slot-scope="scope">
          <el-button type="text" size="mini" @click="showRecord(scope.row)"
            >查看</el-button
          >
          <el-button
            type="text"
            size="mini"
            class="danger-link"
            @click="deleteHistory(scope.row)"
            >删除</el-button
          >
        </template>
      </el-table-column>
      <template slot="empty">
        <div class="history-empty">
          <i class="el-icon-time"></i>
          <p>暂无执行记录</p>
        </div>
      </template>
    </el-table>
    <el-drawer
      class="log-detail-drawer"
      :visible.sync="showDrawer"
      :with-header="false"
      :append-to-body="true"
      :destroy-on-close="true"
      size="58%"
      @close="closeDetail"
    >
      <div class="ld">
        <div class="ld__head">
          <div class="ld__head-main">
            <span class="ld__eyebrow">执行日志详情</span>
            <div class="ld__title-row">
              <span class="ld__title" :title="detailTitle">{{
                detailTitle
              }}</span>
              <span
                v-if="recordStatusInfo"
                class="ld__status"
                :class="recordStatusInfo.cls"
              >
                <i :class="recordStatusInfo.icon"></i>
                {{ recordStatusInfo.label }}
              </span>
            </div>
            <div class="ld__meta">
              <span class="ld__meta-item">
                <i class="el-icon-key"></i>
                <span class="ld__meta-code" :title="selectHistoryId">{{
                  selectHistoryId || '-'
                }}</span>
              </span>
              <span v-if="currentRecord.createTime" class="ld__meta-item">
                <i class="el-icon-time"></i>
                <span>{{ currentRecord.createTime | dateFormat }}</span>
              </span>
            </div>
          </div>
          <div class="ld__head-actions">
            <button
              type="button"
              class="ld__icon-btn"
              :class="{ 'is-loading': recordsLoading }"
              title="刷新日志"
              :disabled="recordsLoading"
              @click="refreshHistory"
            >
              <i class="el-icon-refresh"></i>
            </button>
            <button
              type="button"
              class="ld__icon-btn"
              title="关闭"
              @click="showDrawer = false"
            >
              <i class="el-icon-close"></i>
            </button>
          </div>
        </div>

        <div class="ld__stages" role="tablist">
          <button
            v-for="stage in stages"
            :key="stage.name"
            type="button"
            role="tab"
            class="ld__stage"
            :class="{ 'is-active': activeName === stage.name }"
            @click="activeName = stage.name"
          >
            <i :class="stage.icon"></i>
            <span class="ld__stage-label">{{ stage.label }}</span>
            <span class="ld__stage-count">{{ stage.list.length }}</span>
            <span
              v-if="stage.error > 0"
              class="ld__stage-error"
              :title="
                '共 ' + stage.list.length + ' 个执行点，' + stage.error + ' 个异常'
              "
            >
              <i class="el-icon-warning"></i>
              <span>{{ stage.error }} 个异常</span>
            </span>
          </button>
          <span class="ld__stages-spacer"></span>
        </div>

        <div class="ld__body">
          <div v-if="recordsLoading" class="ld__state">
            <i class="el-icon-loading ld__state-icon"></i>
            <span>正在加载执行日志…</span>
          </div>
          <div v-else-if="recordsError" class="ld__state">
            <i class="el-icon-warning-outline ld__state-icon"></i>
            <span>日志加载失败，请重试</span>
            <el-button size="mini" plain @click="refreshHistory"
              >重新加载</el-button
            >
          </div>
          <template v-else>
            <div
              v-for="stage in stages"
              v-show="activeName === stage.name"
              :key="stage.name"
              class="ld__pane"
            >
              <PanelList :list="stage.list" />
            </div>
          </template>
        </div>
      </div>
    </el-drawer>
  </div>
</template>
<script>
import featureApi from '../../http/Feature'
import taskApi from '../../http/Task'
import PanelList from '../../components/panel-list.vue'
import textview from '../../components/text-view.vue'

const STAGES = [
  { name: 'preset', label: '预置', icon: 'el-icon-s-tools' },
  { name: 'execute', label: '执行', icon: 'el-icon-video-play' },
  { name: 'clean', label: '清理', icon: 'el-icon-delete' },
]

export default {
  name: 'FeatureHistory',
  components: {
    PanelList,
    textview,
  },
  props: {
    feature: String,
    task: String,
  },
  watch: {
    feature: {
      handler(val) {
        this.featureId = val || ''
        this.resetSelection()
        if (this.featureId) {
          this.getFeatureHistory(this.featureId)
        } else {
          this.historyData = []
        }
      },
      immediate: true,
    },
    task: {
      handler(val) {
        this.taskId = val || ''
        this.resetSelection()
        if (this.taskId) {
          this.getTaskHistories(this.taskId)
        } else {
          this.historyData = []
        }
      },
      immediate: true,
    },
  },
  data() {
    return {
      historyData: [],
      resultList: [],
      featureId: '',
      taskId: '',
      showDrawer: false,
      activeName: 'preset',
      presetList: [],
      executeList: [],
      cleanList: [],
      presetError: 0,
      executeError: 0,
      cleanError: 0,
      selectHistoryId: '',
      currentRecord: {},
      recordsLoading: false,
      recordsError: false,
      detailSeq: 0,
      selectedRows: [],
      batchDeleting: false,
    }
  },
  computed: {
    detailTitle() {
      return this.currentRecord.featureName || '执行日志'
    },
    recordStatusInfo() {
      const status = Number(this.currentRecord.executeStatus)
      if (status === 1) {
        return {
          label: '执行成功',
          cls: 'is-success',
          icon: 'el-icon-circle-check',
        }
      }
      if (status === 2) {
        return {
          label: '执行失败',
          cls: 'is-danger',
          icon: 'el-icon-circle-close',
        }
      }
      if (status === 3) {
        return {
          label: '执行超时',
          cls: 'is-warning',
          icon: 'el-icon-time',
        }
      }
      if (status === 4) {
        return {
          label: '执行中',
          cls: 'is-primary',
          icon: 'el-icon-loading',
        }
      }
      return null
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
          error: errors[item.name] || 0,
        })
      )
    },
  },
  methods: {
    getTaskHistories(recordId) {
      if (!recordId) {
        this.historyData = []
        return
      }
      taskApi.getTaskHistories(recordId).then((res) => {
        this.historyData = Array.isArray(res.data) ? res.data : []
        this.resetSelection()
      })
    },
    startDebug() {
      if (!this.featureId) {
        return
      }
      featureApi.startFeature(this.featureId).then((res) => {
        if (res.data) {
          this.$notify.success('开始执行，请查看运行日志')
          this.refreshRecords()
        } else {
          this.$notify.error('执行失败')
        }
      })
    },
    refreshRecords() {
      if (this.taskId) {
        this.getTaskHistories(this.taskId)
        return
      }
      this.getFeatureHistory(this.featureId)
    },
    filterRecord() {
      const preset = []
      const execute = []
      const clean = []
      let presetError = 0
      let executeError = 0
      let cleanError = 0
      this.resultList.forEach((item) => {
        if (!item) {
          return
        }
        const stage = Number(item.testStage)
        if (stage === 1) {
          preset.push(item)
          if (Number(item.status) !== 1) {
            presetError++
          }
        } else if (stage === 2) {
          execute.push(item)
          if (Number(item.status) !== 1) {
            executeError++
          }
        } else if (stage === 3) {
          clean.push(item)
          if (Number(item.status) !== 1) {
            cleanError++
          }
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
    refreshHistory() {
      this.getExecuteRecords(this.selectHistoryId)
    },
    getFeatureHistory(featureId) {
      if (!featureId) {
        this.historyData = []
        return
      }
      this.historyData = []
      featureApi.getFeatureHistory(featureId).then((res) => {
        this.historyData = Array.isArray(res.data) ? res.data : []
        this.resetSelection()
      })
    },
    getExecuteRecords(historyId) {
      const seq = ++this.detailSeq
      if (!historyId) {
        this.resetDetailData()
        return
      }
      this.recordsLoading = true
      this.recordsError = false
      this.resetDetailData()
      featureApi
        .getExecuteRecords(historyId)
        .then((res) => {
          if (seq !== this.detailSeq) {
            return
          }
          this.resultList = Array.isArray(res.data) ? res.data : []
          this.filterRecord()
        })
        .catch(() => {
          if (seq !== this.detailSeq) {
            return
          }
          this.recordsError = true
        })
        .then(() => {
          if (seq !== this.detailSeq) {
            return
          }
          this.recordsLoading = false
        })
    },
    resetDetailData() {
      this.resultList = []
      this.presetList = []
      this.executeList = []
      this.cleanList = []
      this.presetError = 0
      this.executeError = 0
      this.cleanError = 0
    },
    closeDetail() {
      this.detailSeq++
      this.resetDetailData()
      this.activeName = 'preset'
      this.selectHistoryId = ''
      this.currentRecord = {}
      this.recordsLoading = false
      this.recordsError = false
    },
    showRecord(row) {
      if (!row) {
        return
      }
      this.currentRecord = Object.assign({}, row)
      this.selectHistoryId = row.historyId || ''
      this.activeName = 'preset'
      this.showDrawer = true
      this.getExecuteRecords(this.selectHistoryId)
    },
    handleSelectionChange(rows) {
      this.selectedRows = Array.isArray(rows) ? rows : []
    },
    resetSelection() {
      this.selectedRows = []
      if (this.$refs.historyTable) {
        this.$refs.historyTable.clearSelection()
      }
    },
    batchDeleteHistory() {
      if (!this.selectedRows.length || this.batchDeleting) {
        return
      }
      const historyIds = this.selectedRows
        .map((item) => item && item.historyId)
        .filter((historyId) => !!historyId)
      if (!historyIds.length) {
        return
      }
      this.$confirm(
        `确认删除选中的 ${historyIds.length} 条执行历史记录？删除后不可恢复。`,
        '批量删除',
        {
          confirmButtonText: '确认删除',
          cancelButtonText: '取消',
          type: 'warning',
        }
      )
        .then(() => {
          this.batchDeleting = true
          return featureApi
            .batchDeleteHistory(historyIds)
            .then(() => {
              this.$notify.success(
                `已删除 ${historyIds.length} 条执行历史记录`
              )
              this.resetSelection()
              this.refreshRecords()
            })
            .finally(() => {
              this.batchDeleting = false
            })
        })
        .catch(() => {})
    },
    deleteHistory(row) {
      if (!row) {
        return
      }
      featureApi.deleteHistory(row.historyId).then(() => {
        this.refreshRecords()
      })
    },
  },
}
</script>
<style lang="less" scoped>
.history-panel {
  min-width: 0;
}
.history-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.history-bar__count {
  font-size: 12px;
  color: var(--wd-text-3);
}
.history-bar__selected {
  font-size: 12px;
  color: var(--wd-text-2);
}
.history-bar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.history-bar__actions .el-button + .el-button {
  margin-left: 0;
}
.danger-link {
  color: var(--wd-danger) !important;
}
.danger-link:hover {
  color: var(--wd-danger-solid) !important;
}
.history-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 34px 0;
  color: var(--wd-text-3);
  font-size: 12.5px;
}
.history-empty i {
  font-size: 28px;
  opacity: 0.6;
}
.history-empty p {
  margin: 0;
}

/* 日志详情抽屉 */
.log-detail-drawer {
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

@media (max-width: 900px) {
  .log-detail-drawer ::v-deep .el-drawer {
    width: 100% !important;
  }
}

.ld {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--wd-surface);
  color: var(--wd-text-1);
}

.ld__head {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 14px 14px 20px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}

.ld__head-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ld__eyebrow {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--wd-text-3);
}

.ld__title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.ld__title {
  min-width: 0;
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ld__status {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 11px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;

  i {
    font-size: 12px;
  }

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
}

.ld__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.ld__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;

  i {
    font-size: 12px;
    color: var(--wd-text-3);
  }
}

.ld__meta-code {
  max-width: 320px;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  color: var(--wd-text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ld__head-actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ld__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-sm);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;

  &:hover:not(:disabled) {
    border-color: var(--wd-border);
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
  }

  &:disabled {
    cursor: default;
    opacity: 0.7;
  }

  &.is-loading i {
    animation: ld-spin 0.9s linear infinite;
  }
}

@keyframes ld-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.ld__stages {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
  overflow-x: auto;
}

.ld__stages-spacer {
  flex: 1 1 auto;
}

.ld__stage {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px 0 12px;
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

    .ld__stage-count {
      background: var(--wd-brand);
      color: #fff;
    }
  }
}

.ld__stage-label {
  line-height: 1;
}

.ld__stage-count {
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
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.ld__stage-error {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 18px;
  margin-left: 2px;
  padding: 0 6px;
  border: 1px solid var(--wd-danger-border);
  border-radius: 9px;
  background: var(--wd-danger-soft);
  color: var(--wd-danger);
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;

  i {
    font-size: 11px;
    line-height: 1;
  }
}

.ld__body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px 20px 24px;
  overflow-y: auto;
  background: var(--wd-bg);
}

.ld__pane {
  min-width: 0;
}

.ld__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 72px 0 40px;
  color: var(--wd-text-3);
  font-size: 13px;
}

.ld__state-icon {
  font-size: 30px;
  opacity: 0.7;
}
</style>
