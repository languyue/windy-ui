<template>
  <div class="content">
    <!-- 顶部服务条：制品按服务归属 -->
    <div class="top-bar">
      <span class="top-bar__label">服务</span>
      <el-select
        v-model="serviceId"
        size="mini"
        filterable
        placeholder="选择服务"
        style="width: 240px"
        @change="onServiceChange"
      >
        <el-option
          v-for="item in services"
          :key="item.serviceId"
          :label="item.serviceName"
          :value="item.serviceId"
        ></el-option>
      </el-select>
      <span class="top-bar__divider"></span>
      <el-button plain size="mini" icon="el-icon-refresh" @click="loadArtifacts"
        >刷新</el-button
      >
      <div class="spacer"></div>
      <span class="top-bar__badge">
        <i class="el-icon-box"></i>
        制品库
      </span>
    </div>

    <!-- 制品列表：一次构建一份不可变制品，按版本 / 类型 / 状态筛选 -->
    <div class="artifact-card">
      <div class="artifact-card__head">
        <span class="artifact-card__title">制品列表</span>
        <span class="artifact-card__count">共 {{ total }} 条</span>
        <div class="spacer"></div>
        <el-input
          v-model="filter.version"
          size="mini"
          clearable
          placeholder="版本过滤"
          style="width: 160px"
          @keyup.enter.native="startQuery"
          @clear="startQuery"
        ></el-input>
        <el-select
          v-model="filter.type"
          size="mini"
          clearable
          placeholder="制品类型"
          style="width: 120px"
          @change="startQuery"
        >
          <el-option
            v-for="item in typeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          ></el-option>
        </el-select>
        <el-select
          v-model="filter.status"
          size="mini"
          clearable
          placeholder="状态"
          style="width: 110px"
          @change="startQuery"
        >
          <el-option
            v-for="item in statusOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          ></el-option>
        </el-select>
      </div>

      <el-table
        v-loading="loading"
        :data="artifactList"
        :height="$tableHeight"
        size="mini"
        style="width: 100%"
        empty-text="暂无制品"
      >
        <el-table-column label="版本" min-width="150">
          <template slot-scope="scope">
            <div class="cell-main mono">{{ scope.row.version || '-' }}</div>
            <div class="cell-sub">{{ typeLabel(scope.row.type) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="提交" min-width="170">
          <template slot-scope="scope">
            <div class="cell-main">{{ shortCommit(scope.row.commitId) }}</div>
            <div class="cell-sub">
              {{ scope.row.commitUser || '-' }}
              <span v-if="scope.row.commitMessage" class="commit-msg">
                · {{ scope.row.commitMessage }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="来源分支" min-width="160">
          <template slot-scope="scope">
            <div class="cell-main">{{ scope.row.branch || '-' }}</div>
            <div class="cell-sub">{{ pipelineText(scope.row) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="关联需求/变更" min-width="170">
          <template slot-scope="scope">
            <template v-if="scope.row.changeName || scope.row.relationName">
              <div class="cell-main" :title="scope.row.changeName || ''">
                {{ scope.row.changeName || '-' }}
              </div>
              <div class="cell-sub" :title="relationText(scope.row)">
                {{ relationText(scope.row) }}
              </div>
            </template>
            <span v-else class="cell-sub">-</span>
          </template>
        </el-table-column>
        <el-table-column label="大小" width="90">
          <template slot-scope="scope">
            <span class="cell-sub">{{ sizeText(scope.row.size) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="校验和" width="140">
          <template slot-scope="scope">
            <span class="cell-sub mono" :title="scope.row.digest || ''">{{
              digestText(scope.row.digest)
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template slot-scope="scope">
            <el-tag
              :type="statusMeta(scope.row.status).tagType"
              size="mini"
              >{{ statusMeta(scope.row.status).label }}</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="160">
          <template slot-scope="scope">
            <span class="cell-sub">
              {{ scope.row.createTime | dateFormat }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template slot-scope="scope">
            <el-button type="text" size="mini" @click="showDetail(scope.row)"
              >详情</el-button
            >
            <el-dropdown
              v-if="canUseForPublish(scope.row)"
              class="publish-dropdown"
              trigger="click"
              @command="(stage) => goPublish(scope.row, stage)"
            >
              <el-button type="text" size="mini" class="publish-btn"
                >用于发布<i class="el-icon-arrow-down el-icon--right"></i
              ></el-button>
              <el-dropdown-menu slot="dropdown">
                <el-dropdown-item command="staging"
                  >发布到预发环境</el-dropdown-item
                >
                <el-dropdown-item command="prod"
                  >发布到生产环境</el-dropdown-item
                >
              </el-dropdown-menu>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination
          hide-on-single-page
          :page-size="pageSize"
          :current-page="currentPage"
          :total="total"
          layout="prev, pager, next"
          @current-change="pageChange"
        >
        </el-pagination>
      </div>
    </div>

    <!-- 制品详情 -->
    <el-drawer title="制品详情" :visible.sync="detailVisible" size="60%">
      <div v-loading="detailLoading" class="detail-body">
        <div class="detail-head">
          <span class="detail-version">{{ detail.version || '-' }}</span>
          <el-tag size="mini" type="info">{{ typeLabel(detail.type) }}</el-tag>
          <el-tag size="mini" :type="statusMeta(detail.status).tagType">{{
            statusMeta(detail.status).label
          }}</el-tag>
          <span class="detail-id">{{ detail.artifactId }}</span>
        </div>

        <div class="section-title">制品信息</div>
        <el-descriptions :column="2" border size="mini">
          <el-descriptions-item label="制品版本">{{
            detail.version || '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="制品类型">{{
            typeLabel(detail.type)
          }}</el-descriptions-item>
          <el-descriptions-item label="文件大小">{{
            sizeText(detail.size)
          }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{
            detail.createTime | dateFormat
          }}</el-descriptions-item>
          <el-descriptions-item label="校验和" :span="2">
            <span class="mono break">{{ detail.digest || '-' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="仓库地址" :span="2">
            <span class="mono break">{{ detail.repoUrl || '-' }}</span>
          </el-descriptions-item>
          <el-descriptions-item v-if="detail.filePath" label="存储路径" :span="2">
            <span class="mono break">{{ detail.filePath }}</span>
          </el-descriptions-item>
          <el-descriptions-item v-if="detail.imageName" label="镜像" :span="2">
            <span class="mono break">{{ detail.imageName }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <div class="section-title">来源构建</div>
        <el-descriptions :column="2" border size="mini">
          <el-descriptions-item label="来源流水线">{{
            detail.pipelineName || detail.pipelineId || '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="执行记录">{{
            detail.historyId || '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="来源分支">{{
            detail.branch || '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="提交">{{
            shortCommit(detail.commitId)
          }}</el-descriptions-item>
          <el-descriptions-item label="提交人">{{
            detail.commitUser || '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="提交说明">{{
            detail.commitMessage || '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="关联变更">{{
            detail.changeName || '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="关联需求/缺陷">{{
            detail.relationName || '-'
          }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-title">部署记录</div>
        <el-table
          v-if="deployments.length"
          :data="deployments"
          size="mini"
          style="width: 100%"
        >
          <el-table-column label="环境" width="110">
            <template slot-scope="scope">
              <el-tag size="mini" :type="stageTagType(scope.row.stage)">{{
                stageText(scope.row.stage)
              }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template slot-scope="scope">
              <el-tag
                size="mini"
                :type="deployStatusText(scope.row.status).tagType"
                >{{ deployStatusText(scope.row.status).label }}</el-tag
              >
            </template>
          </el-table-column>
          <el-table-column label="部署时间" min-width="160">
            <template slot-scope="scope">
              <span class="cell-sub">{{
                scope.row.deployTime | dateFormat
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作人" width="120">
            <template slot-scope="scope">
              <span class="cell-sub">{{ scope.row.operator || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="执行记录" min-width="150">
            <template slot-scope="scope">
              <span class="cell-sub">{{ scope.row.historyId || '-' }}</span>
            </template>
          </el-table-column>
        </el-table>
        <div v-else class="empty-tip">暂无部署记录</div>
      </div>
    </el-drawer>
  </div>
</template>
<script>
import serviceApi from '../../http/Service'
import artifactApi from '../../http/PipelineArtifact'
import { stageLabel } from '../../lib/pipeline-schema'
import {
  ARTIFACT_TYPE_OPTIONS,
  ARTIFACT_STATUS_OPTIONS,
  artifactTypeLabel,
  artifactStatusMeta,
  deployStatusMeta as getDeployStatusMeta,
  shortDigest,
  formatArtifactSize,
  relationTypeLabel,
} from '../../lib/artifact'

export default {
  name: 'PipelineArtifact',
  data() {
    return {
      services: [],
      serviceId: '',
      typeOptions: ARTIFACT_TYPE_OPTIONS,
      statusOptions: ARTIFACT_STATUS_OPTIONS,
      filter: { version: '', type: '', status: '' },
      artifactList: [],
      total: 0,
      currentPage: 1,
      pageSize: 10,
      loading: false,
      listSeq: 0,
      detailVisible: false,
      detailLoading: false,
      detail: {},
    }
  },
  computed: {
    deployments() {
      return (this.detail && this.detail.deployments) || []
    },
    // 制品库与工作台共用 m10005 权限码，具备该权限的用户才展示「用于发布」
    canExecutePipeline() {
      let list =
        (this.$store && this.$store.state && this.$store.state.rbacList) || []
      return list.indexOf('m10005') > -1
    },
  },
  methods: {
    getServices() {
      serviceApi.getServices().then((res) => {
        this.services = res.data || []
        if (!this.serviceId && this.services.length) {
          this.serviceId =
            this.$store.state.serviceId || this.services[0].serviceId
        }
        this.loadArtifacts()
      })
    },
    onServiceChange() {
      this.$store.commit('UPDATE_SERVICE_ID', this.serviceId)
      this.startQuery()
    },
    startQuery() {
      this.currentPage = 1
      this.loadArtifacts()
    },
    pageChange(page) {
      this.currentPage = page
      this.loadArtifacts()
    },
    loadArtifacts() {
      // 切服务 / 筛选快速变化时丢弃过期响应，避免旧数据覆盖当前列表
      this.listSeq++
      let seq = this.listSeq
      if (!this.serviceId) {
        this.artifactList = []
        this.total = 0
        this.loading = false
        return
      }
      this.loading = true
      artifactApi
        .getArtifacts(this.serviceId, {
          page: this.currentPage,
          size: this.pageSize,
          version: this.filter.version,
          type: this.filter.type,
          status: this.filter.status,
        })
        .then((res) => {
          if (seq !== this.listSeq) {
            return
          }
          let data = res.data || {}
          // 兼容后端返回分页对象或直接返回数组
          if (Array.isArray(data)) {
            this.artifactList = data
            this.total = data.length
          } else {
            this.artifactList = data.data || []
            this.total = data.total || 0
          }
        })
        .catch(() => {
          if (seq !== this.listSeq) {
            return
          }
          this.artifactList = []
          this.total = 0
        })
        .finally(() => {
          if (seq === this.listSeq) {
            this.loading = false
          }
        })
    },
    showDetail(row) {
      this.detail = Object.assign({}, row, { deployments: [] })
      this.detailVisible = true
      if (!row || !row.artifactId) {
        return
      }
      this.detailLoading = true
      artifactApi
        .getArtifactDetail(row.artifactId)
        .then((res) => {
          let data = res.data || {}
          this.detail = Object.assign({}, row, data, {
            deployments: data.deployments || [],
          })
        })
        .catch(() => {})
        .finally(() => {
          this.detailLoading = false
        })
    },
    canUseForPublish(row) {
      return (
        !!row &&
        row.status == 1 &&
        this.canExecutePipeline &&
        !!this.serviceId &&
        (!row.serviceId || row.serviceId == this.serviceId)
      )
    },
    // 跳转工作台对应阶段，并通过 query 预选当前制品
    goPublish(row, stage) {
      if (!row || !row.artifactId || !stage) {
        return
      }
      if (this.serviceId) {
        this.$store.commit('UPDATE_SERVICE_ID', this.serviceId)
      }
      this.$router
        .push({
          path: `/pipeline/workbench/${stage}`,
          query: { artifactId: row.artifactId },
        })
        .catch(() => {})
    },
    typeLabel(type) {
      return artifactTypeLabel(type)
    },
    statusMeta(status) {
      return artifactStatusMeta(status)
    },
    deployStatusText(status) {
      return getDeployStatusMeta(status)
    },
    digestText(digest) {
      return shortDigest(digest)
    },
    sizeText(size) {
      return formatArtifactSize(size)
    },
    shortCommit(commitId) {
      if (!commitId) {
        return '-'
      }
      return String(commitId).substring(0, 8)
    },
    pipelineText(row) {
      if (row.pipelineName) {
        return row.pipelineName
      }
      return row.pipelineId || ''
    },
    // 变更快照的关联对象：relationType 1需求 2缺陷 3工作项
    relationText(row) {
      if (!row || !row.relationName) {
        return '-'
      }
      return `${relationTypeLabel(row.relationType)} · ${row.relationName}`
    },
    stageText(stage) {
      return stageLabel(stage)
    },
    stageTagType(stage) {
      switch (stage) {
        case 'dev':
          return 'primary'
        case 'staging':
          return 'warning'
        case 'prod':
          return 'danger'
      }
      return 'info'
    },
  },
  created() {
    this.serviceId = this.$store.state.serviceId || ''
    this.getServices()
  },
}
</script>
<style scoped>
.content {
  padding: 12px;
}
/* 顶部服务条，与发布工作台保持一致 */
.top-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.top-bar__label {
  font-size: 12px;
  color: var(--wd-text-3);
}
.top-bar__divider {
  width: 1px;
  height: 18px;
  margin: 0 2px;
  background: var(--wd-border);
}
.top-bar__badge {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  font-size: 12px;
  color: var(--wd-brand-hover);
  border: 1px solid var(--wd-brand-ring);
  border-radius: 11px;
  background: var(--wd-brand-soft);
}
.artifact-card {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.artifact-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
}
.artifact-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.artifact-card__count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.artifact-card ::v-deep .el-table th.el-table__cell {
  background: var(--wd-surface-3);
}
/* 固定列表头补丁块与表头同色，避免右上角露出浅一档的色块 */
.artifact-card ::v-deep .el-table__fixed-right-patch {
  background: var(--wd-surface-3);
}
/* 卡片底色是 surface，固定列（操作列）同步用 surface，否则会露出页面底色 */
.artifact-card ::v-deep .el-table__fixed-body-wrapper .el-table__body td.el-table__cell,
.artifact-card ::v-deep .el-table__fixed-right .el-table__fixed-body-wrapper .el-table__body td.el-table__cell {
  background-color: var(--wd-surface);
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
.commit-msg {
  display: inline-block;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
.pagination {
  padding: 8px 16px 12px;
  text-align: right;
}
.detail-body {
  padding: 0 20px 20px 20px;
}
.detail-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.detail-version {
  font-family: var(--wd-font-mono);
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.detail-id {
  margin-left: auto;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-3);
}
.section-title {
  margin: 18px 0 8px 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.break {
  word-break: break-all;
}
.empty-tip {
  padding: 12px 0;
  color: var(--wd-text-3);
  font-size: 12px;
}
.publish-dropdown {
  margin-left: 10px;
}
.publish-btn {
  padding: 0;
}
</style>
