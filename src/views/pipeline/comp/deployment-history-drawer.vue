<template>
  <el-drawer
    :visible="visible"
    size="920px"
    :wrapper-closable="false"
    @close="close"
  >
    <template slot="title">
      <div class="drawer-head">
        <div class="drawer-head__icon"><i class="el-icon-box"></i></div>
        <div class="drawer-head__text">
          <div class="drawer-head__title">部署记录</div>
          <div class="drawer-head__sub">
            {{ serviceName || serviceId || '未选择服务' }} ·
            {{ stageText }}环境历史部署记录，可重新部署或回滚到历史版本
          </div>
        </div>
      </div>
    </template>

    <div class="deploy-body">
      <!-- 当前生效版本：与阶段横幅 /deployments 保持一致 -->
      <div class="deploy-current">
        <span class="deploy-current__label">当前生效版本</span>
        <template v-if="currentArtifactVersion">
          <span class="deploy-current__version mono">{{
            currentArtifactVersion
          }}</span>
          <el-tag
            v-if="currentDeployment && currentDeployment.artifactType"
            size="mini"
            type="info"
            >{{ artifactTypeText(currentDeployment.artifactType) }}</el-tag
          >
          <span
            v-if="
              currentDeployment &&
              currentDeployment.artifactDigest &&
              currentDeployment.artifactDigest !== currentArtifactVersion
            "
            class="deploy-current__digest mono"
            :title="currentDeployment.artifactDigest"
            >{{ digestText(currentDeployment.artifactDigest) }}</span
          >
          <span v-if="currentDeploymentTimeText" class="deploy-current__time">{{
            currentDeploymentTimeText
          }}</span>
        </template>
        <span v-else class="deploy-current__empty">暂无生效版本</span>
        <div class="spacer"></div>
        <span class="deploy-count">共 {{ total }} 条</span>
        <el-button type="text" icon="el-icon-refresh" @click="loadList"
          >刷新</el-button
        >
      </div>

      <div class="deploy-table">
        <el-table
          v-loading="loading"
          :data="list"
          size="mini"
          style="width: 100%"
          empty-text="暂无部署记录"
        >
          <el-table-column label="制品版本" min-width="170">
            <template slot-scope="scope">
              <div class="version-line">
                <span
                  class="cell-main mono version-text"
                  :title="scope.row.artifactVersion || scope.row.artifactId"
                  >{{ scope.row.artifactVersion || '-' }}</span
                >
                <el-tag
                  v-if="isCurrent(scope.row)"
                  size="mini"
                  type="success"
                  class="current-tag"
                  >当前生效</el-tag
                >
              </div>
              <div class="cell-sub">
                {{ artifactTypeText(scope.row.artifactType) }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="校验和" width="128">
            <template slot-scope="scope">
              <span
                class="cell-sub mono"
                :title="scope.row.artifactDigest || ''"
                >{{ digestText(scope.row.artifactDigest) }}</span
              >
            </template>
          </el-table-column>
          <el-table-column label="状态" width="94">
            <template slot-scope="scope">
              <el-tag
                size="mini"
                :type="deployStatus(scope.row.status).tagType"
                >{{ deployStatus(scope.row.status).label }}</el-tag
              >
            </template>
          </el-table-column>
          <el-table-column label="部署时间" width="156">
            <template slot-scope="scope">
              <span class="cell-sub">{{
                scope.row.deployTime | dateFormat
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作人" width="110">
            <template slot-scope="scope">
              <span class="cell-sub">{{ scope.row.operator || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="关联历史" width="110">
            <template slot-scope="scope">
              <el-button
                v-if="scope.row.historyId"
                type="text"
                size="mini"
                :title="scope.row.historyId"
                @click="openHistory(scope.row)"
                >{{ shortId(scope.row.historyId) }}</el-button
              >
              <span v-else class="cell-sub">-</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="212" fixed="right">
            <template slot-scope="scope">
              <div class="row-actions">
                <el-button
                  type="text"
                  size="mini"
                  :disabled="!canRedeploy(scope.row)"
                  @click="askAction('redeploy', scope.row)"
                  >重新部署</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  :disabled="!canRollback(scope.row)"
                  @click="askAction('rollback', scope.row)"
                  >回滚到此版本</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  class="danger-link"
                  :loading="deletingId === scope.row.deploymentId"
                  :disabled="!canDelete(scope.row)"
                  :title="deleteDisabledTip(scope.row)"
                  @click="removeDeployment(scope.row)"
                  >删除</el-button
                >
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="pagination">
        <el-pagination
          hide-on-single-page
          :page-size="size"
          :current-page="page"
          :total="total"
          layout="prev, pager, next"
          @current-change="onPageChange"
        >
        </el-pagination>
      </div>
    </div>

    <!-- 重新部署 / 回滚确认：生产环境需额外勾选确认 -->
    <el-dialog
      :visible.sync="confirmVisible"
      :title="confirmTitle"
      width="480px"
      append-to-body
      :close-on-click-modal="false"
      @close="resetConfirm"
    >
      <div class="confirm-body">
        <p class="confirm-text">
          即将{{ confirmMode === 'rollback' ? '回滚' : '重新部署' }}
          <span class="confirm-stage">{{ stageText }}环境</span> 到制品版本
          <span class="mono confirm-version">{{
            (confirmRow && (confirmRow.artifactVersion || confirmRow.artifactId)) ||
              '-'
          }}</span>
        </p>
        <p class="confirm-sub">{{ confirmDesc }}</p>
        <p
          v-if="confirmRow && confirmRow.artifactDigest"
          class="confirm-sub mono confirm-digest"
        >
          digest: {{ confirmRow.artifactDigest }}
        </p>
        <el-checkbox
          v-if="isProd"
          v-model="confirmChecked"
          class="confirm-check"
          >我已知晓本次操作将直接影响生产环境，确认继续</el-checkbox
        >
      </div>
      <template slot="footer">
        <el-button size="small" @click="confirmVisible = false"
          >取消</el-button
        >
        <el-button
          :type="isProd ? 'danger' : 'primary'"
          size="small"
          :loading="submitting"
          :disabled="isProd && !confirmChecked"
          @click="submitAction"
          >{{
            confirmMode === 'rollback' ? '确认回滚' : '确认重新部署'
          }}</el-button
        >
      </template>
    </el-dialog>
  </el-drawer>
</template>
<script>
import artifactApi from '../../../http/PipelineArtifact'
import executionApi from '../../../http/PipelineExecution'
import { stageLabel } from '../../../lib/pipeline-schema'
import {
  artifactTypeLabel,
  deployStatusMeta,
  shortDigest,
} from '../../../lib/artifact'

export default {
  name: 'DeploymentHistoryDrawer',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
      type: String,
      default: '',
    },
    stage: {
      type: String,
      default: '',
    },
    // 当前阶段生效流水线ID：「重新部署」走 runPipeline 需要
    pipelineId: {
      type: String,
      default: '',
    },
    // 当前阶段生效的部署记录（来自 /deployments），用于标记当前生效版本
    currentDeployment: {
      type: Object,
      default: null,
    },
    // 是否具备流水线执行权限（m10005）
    canExecute: {
      type: Boolean,
      default: true,
    },
  },
  data() {
    return {
      list: [],
      total: 0,
      page: 1,
      size: 10,
      loading: false,
      requestSeq: 0,
      confirmVisible: false,
      confirmMode: 'redeploy',
      confirmRow: {},
      confirmChecked: false,
      submitting: false,
      deletingId: '',
    }
  },
  computed: {
    isProd() {
      return this.stage === 'prod'
    },
    stageText() {
      return stageLabel(this.stage)
    },
    currentArtifactVersion() {
      return (
        (this.currentDeployment && this.currentDeployment.artifactVersion) || ''
      )
    },
    currentDeploymentTimeText() {
      let time = this.currentDeployment && this.currentDeployment.deployTime
      if (!time) {
        return ''
      }
      let date = new Date(time)
      let pad = (value) => String(value).padStart(2, '0')
      return (
        `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
          date.getDate()
        )} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())} 部署`
      )
    },
    confirmTitle() {
      if (this.confirmMode === 'rollback') {
        return `回滚到历史版本 · ${this.stageText}环境`
      }
      return `重新部署 · ${this.stageText}环境`
    },
    confirmDesc() {
      if (this.confirmMode === 'rollback') {
        return '回滚将执行当前阶段系统流水线并切换到该历史制品，成功后此前的生效记录会标记为「已回滚」；失败时仍指向原版本。'
      }
      return '重新部署将使用该历史制品重新执行当前阶段系统流水线，不会改变其他历史记录的状态。'
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.page = 1
        this.loadList()
      } else {
        this.confirmVisible = false
      }
    },
    serviceId() {
      if (this.visible) {
        this.page = 1
        this.loadList()
      }
    },
    stage() {
      if (this.visible) {
        this.page = 1
        this.loadList()
      }
    },
  },
  methods: {
    // 供父组件在触发运行 / 回滚后刷新列表
    reload() {
      if (!this.visible) {
        return
      }
      this.loadList()
    },
    loadList() {
      this.requestSeq++
      let seq = this.requestSeq
      if (!this.serviceId || !this.stage) {
        this.list = []
        this.total = 0
        this.loading = false
        return
      }
      this.loading = true
      artifactApi
        .getDeploymentHistories(this.serviceId, {
          stage: this.stage,
          page: this.page,
          size: this.size,
        })
        .then((res) => {
          if (seq !== this.requestSeq) {
            return
          }
          let data = res.data || {}
          // 兼容后端返回分页对象或直接数组
          if (Array.isArray(data)) {
            this.list = data
            this.total = data.length
          } else {
            this.list = data.data || []
            this.total = data.total || 0
          }
        })
        .catch(() => {
          if (seq !== this.requestSeq) {
            return
          }
          this.list = []
          this.total = 0
        })
        .finally(() => {
          if (seq === this.requestSeq) {
            this.loading = false
          }
        })
    },
    onPageChange(page) {
      this.page = page
      this.loadList()
    },
    isCurrent(row) {
      if (!row || !this.currentDeployment) {
        return false
      }
      if (row.deploymentId && this.currentDeployment.deploymentId) {
        return row.deploymentId === this.currentDeployment.deploymentId
      }
      return (
        !!row.artifactId &&
        row.artifactId === this.currentDeployment.artifactId &&
        row.status == 1
      )
    },
    canRedeploy(row) {
      return (
        !!row &&
        !!row.artifactId &&
        !!this.pipelineId &&
        !!this.serviceId &&
        this.canExecute
      )
    },
    // 回滚：制品存在、具备执行权限、不是当前生效版本，且该记录曾成功部署（已部署 / 已回滚）
    canRollback(row) {
      if (!row || !row.artifactId || !this.serviceId || !this.canExecute) {
        return false
      }
      if (row.status != 1 && row.status != 4) {
        return false
      }
      return !this.isCurrent(row)
    },
    askAction(mode, row) {
      this.confirmMode = mode
      this.confirmRow = Object.assign({}, row)
      this.confirmChecked = false
      this.confirmVisible = true
    },
    resetConfirm() {
      this.confirmChecked = false
      this.submitting = false
    },
    submitAction() {
      let row = this.confirmRow
      if (!row || !row.artifactId) {
        return
      }
      if (this.confirmMode === 'rollback') {
        this.submitRollback(row)
      } else {
        this.submitRedeploy(row)
      }
    },
    submitRedeploy(row) {
      if (!this.pipelineId) {
        this.$message.warning('当前阶段还未配置流水线')
        return
      }
      this.submitting = true
      executionApi
        .runPipeline(this.pipelineId, {
          serviceId: this.serviceId,
          artifactId: row.artifactId,
        })
        .then(() => {
          this.$notify.success('已触发重新部署')
          this.confirmVisible = false
          this.loadList()
          this.$emit('refresh', { mode: 'redeploy', row })
        })
        .catch(() => {})
        .finally(() => {
          this.submitting = false
        })
    },
    submitRollback(row) {
      let payload = { stage: this.stage, artifactId: row.artifactId }
      if (row.deploymentId) {
        payload.deploymentId = row.deploymentId
      }
      this.submitting = true
      executionApi
        .rollbackPipeline(this.serviceId, payload)
        .then(() => {
          this.$notify.success('已触发回滚')
          this.confirmVisible = false
          this.loadList()
          this.$emit('refresh', { mode: 'rollback', row })
        })
        .catch(() => {})
        .finally(() => {
          this.submitting = false
        })
    },
    openHistory(row) {
      if (!row || !row.historyId) {
        return
      }
      this.$emit('open-history', row)
    },
    deployStatus(status) {
      return deployStatusMeta(status)
    },
    artifactTypeText(type) {
      return artifactTypeLabel(type)
    },
    digestText(digest) {
      return shortDigest(digest)
    },
    shortId(id) {
      if (!id) {
        return '-'
      }
      return String(id).substring(0, 8)
    },
    canDelete(row) {
      return (
        !!row &&
        !!row.deploymentId &&
        this.canExecute &&
        !this.isCurrent(row) &&
        !this.deletingId
      )
    },
    deleteDisabledTip(row) {
      if (!this.canExecute) {
        return '没有流水线操作权限'
      }
      if (this.isCurrent(row)) {
        return '当前生效的部署记录不可删除'
      }
      return ''
    },
    removeDeployment(row) {
      if (!this.canDelete(row)) {
        return
      }
      let version = row.artifactVersion || row.artifactId || row.deploymentId
      this.$confirm(
        `确认删除部署记录【${version}】？删除后不可恢复，不影响环境中已部署的版本。`,
        '删除部署记录',
        {
          confirmButtonText: '确认删除',
          cancelButtonText: '取消',
          type: 'warning',
        }
      )
        .then(() => {
          this.deletingId = row.deploymentId
          return artifactApi.deleteDeployment(this.serviceId, row.deploymentId)
        })
        .then(() => {
          this.$notify.success('部署记录已删除')
          // 当前页删空时回退一页，避免停在空页
          if (this.list.length === 1 && this.page > 1) {
            this.page -= 1
          }
          this.loadList()
          this.$emit('changed', row)
        })
        .catch(() => {})
        .finally(() => {
          this.deletingId = ''
        })
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.drawer-head {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.drawer-head__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 10px;
  font-size: 18px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  box-shadow: inset 0 0 0 1px var(--wd-brand-ring);
}
.drawer-head__text {
  flex: 1;
  min-width: 0;
}
.drawer-head__title {
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  color: var(--wd-text-1);
}
.drawer-head__sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.deploy-body {
  padding: 0 20px 24px;
}
.deploy-current {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin-bottom: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface-2);
}
.deploy-current__label {
  font-size: 12px;
  color: var(--wd-text-3);
}
.deploy-current__version {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.deploy-current__digest {
  font-size: 11px;
  color: var(--wd-text-3);
}
.deploy-current__time {
  font-size: 11px;
  color: var(--wd-text-3);
}
.deploy-current__empty {
  font-size: 12px;
  color: var(--wd-text-3);
}
.deploy-count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.deploy-table {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
}
.deploy-table ::v-deep .el-table th.el-table__cell {
  background: var(--wd-surface-2);
}
.deploy-table ::v-deep .el-table__empty-block {
  min-height: 96px;
}
.spacer {
  flex: 1;
}
.cell-main {
  font-size: 12px;
  color: var(--wd-text-1);
}
.cell-sub {
  font-size: 11px;
  color: var(--wd-text-3);
}
.mono {
  font-family: var(--wd-font-mono);
}
.version-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.version-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.current-tag {
  flex: none;
}
.row-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.row-actions ::v-deep .el-button {
  margin-left: 0;
  padding: 0;
}
.danger-link {
  color: var(--wd-danger) !important;
}
.danger-link:hover {
  color: var(--wd-danger-solid) !important;
}
.pagination {
  padding: 10px 0 0;
  text-align: right;
}
.confirm-body {
  line-height: 1.7;
}
.confirm-text {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--wd-text-1);
}
.confirm-stage {
  font-weight: 600;
}
.confirm-version {
  padding: 1px 6px;
  font-size: 12px;
  border-radius: 4px;
  background: var(--wd-surface-2);
}
.confirm-sub {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.confirm-digest {
  word-break: break-all;
}
.confirm-check {
  margin-top: 6px;
}
</style>
