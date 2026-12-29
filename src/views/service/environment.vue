<template>
  <div class="page env-page">
    <page-header
      title="环境管理"
      description="统一环境由管理员维护连接配置；项目环境继承关联统一环境的连接，隔离 namespace / 目录 / 注册视图，供开发联调使用"
    >
      <template #actions>
        <el-button size="small" icon="el-icon-refresh" @click="refreshAll"
          >刷新</el-button
        >
        <el-button
          type="primary"
          size="small"
          icon="el-icon-plus"
          @click="openCreate"
          >{{
            activeTab === 'project' ? '新增项目环境' : '新增统一环境'
          }}</el-button
        >
      </template>
    </page-header>

    <data-card flush>
      <div class="card-bar">
        <div class="tab-group">
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeTab === 'unified' }"
            @click="switchTab('unified')"
          >
            <i class="el-icon-cloudy"></i>
            <span>统一环境</span>
            <span v-if="counts.unified !== null" class="tab-count">{{
              counts.unified
            }}</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeTab === 'project' }"
            @click="switchTab('project')"
          >
            <i class="el-icon-box"></i>
            <span>项目环境</span>
            <span v-if="counts.project !== null" class="tab-count">{{
              counts.project
            }}</span>
          </button>
        </div>
        <div class="spacer"></div>
        <el-switch
          v-if="activeTab === 'project'"
          v-model="includeArchived"
          active-text="显示已归档"
          class="archive-switch"
          @change="searchNow"
        ></el-switch>
        <el-input
          v-model="queryName"
          class="env-search"
          size="small"
          clearable
          prefix-icon="el-icon-search"
          :placeholder="
            activeTab === 'project'
              ? '搜索项目环境昵称 / 编码'
              : '搜索统一环境名称 / 编码'
          "
          @input="onSearchInput"
          @keyup.enter.native="searchNow"
          @clear="searchNow"
        ></el-input>
      </div>

      <!-- ------------------------------------------------ 统一环境列表 -->
      <el-table
        v-if="activeTab === 'unified'"
        v-loading="loading"
        :data="list"
        size="small"
        class="env-table"
        empty-text="暂无统一环境，点击右上角「新增统一环境」创建"
      >
        <el-table-column label="环境名称" min-width="190">
          <template slot-scope="{ row }">
            <div class="cell-title" :title="row.envName">
              {{ row.envName }}
            </div>
            <div class="cell-sub text-mono">{{ row.envCode }}</div>
          </template>
        </el-table-column>
        <el-table-column label="级别" width="82">
          <template slot-scope="{ row }">
            <el-tag size="mini" type="info" effect="plain">{{
              envLevelLabel(row.envLevel)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="部署类型" width="108">
          <template slot-scope="{ row }">
            <span class="type-cell">
              <i
                :class="row.envType == 2 ? 'el-icon-cloudy' : 'el-icon-cpu'"
              ></i>
              {{ envTypeLabel(row.envType) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="连接信息" min-width="220">
          <template slot-scope="{ row }">
            <div class="cell-mono" :title="connSummary(row)">
              {{ connSummary(row) }}
            </div>
            <div class="cell-sub" :title="registrySummary(row)">
              {{ registrySummary(row) }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="健康状态" width="128">
          <template slot-scope="{ row }">
            <el-tag
              size="mini"
              effect="plain"
              :type="healthTagType(row.healthStatus)"
              >{{ healthLabel(row.healthStatus) }}</el-tag
            >
            <div
              v-if="row.lastCheckAt"
              class="cell-sub"
              :title="row.lastCheckMsg || ''"
            >
              {{ row.lastCheckAt }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="88">
          <template slot-scope="{ row }">
            <el-tag size="mini" :type="envStatusTagType(row.envStatus)">{{
              envStatusLabel(row.envStatus)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="212" align="right" fixed="right">
          <template slot-scope="{ row }">
            <el-button
              type="text"
              size="mini"
              :disabled="!!busyId"
              @click="openUnifiedEdit(row)"
              >编辑</el-button
            >
            <el-button
              type="text"
              size="mini"
              :loading="isBusy(row, 'check')"
              :disabled="!!busyId && !isBusy(row, 'check')"
              @click="checkHealth(row)"
              >检测</el-button
            >
            <el-button
              v-if="row.envStatus == 2 || row.envStatus == 3"
              type="text"
              size="mini"
              :loading="isBusy(row, 'status')"
              :disabled="!!busyId && !isBusy(row, 'status')"
              @click="toggleStatus(row)"
              >{{ row.envStatus == 2 ? '停用' : '启用' }}</el-button
            >
            <el-button
              type="text"
              size="mini"
              class="danger-link"
              :disabled="!!busyId"
              @click="removeEnv(row)"
              >删除</el-button
            >
          </template>
        </el-table-column>
      </el-table>

      <!-- ------------------------------------------------ 项目环境列表 -->
      <el-table
        v-else
        v-loading="loading"
        :data="list"
        size="small"
        class="env-table"
        :empty-text="
          includeArchived
            ? '暂无项目环境'
            : '暂无项目环境，点击右上角「新增项目环境」创建'
        "
      >
        <el-table-column label="项目环境" min-width="180">
          <template slot-scope="{ row }">
            <div
              class="cell-title cell-link"
              :title="row.envName"
              @click="openDetail(row)"
            >
              {{ row.envName }}
            </div>
            <div class="cell-sub text-mono">{{ row.envCode }}</div>
          </template>
        </el-table-column>
        <el-table-column label="关联统一环境" min-width="150">
          <template slot-scope="{ row }">
            <template v-if="row.baselineEnvName">
              <div class="cell-title">{{ row.baselineEnvName }}</div>
              <div v-if="row.baselineEnvCode" class="cell-sub text-mono">
                {{ row.baselineEnvCode }}
              </div>
            </template>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="部署类型" width="100">
          <template slot-scope="{ row }">
            <span v-if="row.envType" class="type-cell">{{
              envTypeLabel(row.envType)
            }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="路由模式" min-width="140">
          <template slot-scope="{ row }">
            <el-tag
              size="mini"
              effect="plain"
              :type="row.fallbackMode == 0 ? 'info' : ''"
              >{{ fallbackModeLabel(row.fallbackMode) }}</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="到期时间" width="164">
          <template slot-scope="{ row }">
            <div class="cell-mono">{{ row.expireAt || '—' }}</div>
            <div
              v-if="expireHint(row)"
              class="expire-hint"
              :class="expireHint(row).cls"
            >
              {{ expireHint(row).text }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="负责人" width="130">
          <template slot-scope="{ row }">
            <div class="cell-title">
              {{ row.ownerName || row.ownerId || '—' }}
            </div>
            <div v-if="row.memberCount" class="cell-sub">
              共 {{ row.memberCount }} 人
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="88">
          <template slot-scope="{ row }">
            <el-tag size="mini" :type="envStatusTagType(row.envStatus)">{{
              envStatusLabel(row.envStatus)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="264" align="right" fixed="right">
          <template slot-scope="{ row }">
            <el-button type="text" size="mini" @click="openDetail(row)"
              >详情</el-button
            >
            <el-button
              v-if="canEditProject(row)"
              type="text"
              size="mini"
              :disabled="!!busyId"
              @click="openProjectEdit(row)"
              >编辑</el-button
            >
            <el-button
              v-if="canRenewProject(row)"
              type="text"
              size="mini"
              :disabled="!!busyId"
              @click="openRenew(row)"
              >续期</el-button
            >
            <el-button
              v-if="row.envStatus == 4"
              type="text"
              size="mini"
              :loading="isBusy(row, 'retry')"
              :disabled="!!busyId && !isBusy(row, 'retry')"
              @click="retryProvision(row)"
              >重试</el-button
            >
            <el-button
              v-if="row.envStatus == 2 || row.envStatus == 3"
              type="text"
              size="mini"
              :loading="isBusy(row, 'status')"
              :disabled="!!busyId && !isBusy(row, 'status')"
              @click="toggleStatus(row)"
              >{{ row.envStatus == 2 ? '停用' : '启用' }}</el-button
            >
            <el-button
              v-if="row.envStatus != 5 && row.envStatus != 1"
              type="text"
              size="mini"
              :loading="isBusy(row, 'archive')"
              :disabled="!!busyId && !isBusy(row, 'archive')"
              @click="archiveEnv(row)"
              >归档</el-button
            >
            <el-button
              v-if="row.envStatus == 5"
              type="text"
              size="mini"
              class="danger-link"
              :disabled="!!busyId"
              @click="removeEnv(row)"
              >删除</el-button
            >
          </template>
        </el-table-column>
      </el-table>

      <div v-if="total > 0" class="pager">
        <el-pagination
          hide-on-single-page
          layout="total, prev, pager, next"
          :total="total"
          :page-size="size"
          :current-page="page"
          @current-change="pageChange"
        ></el-pagination>
      </div>
    </data-card>

    <unified-env-drawer
      :visible.sync="unifiedDrawerVisible"
      :env-data="editingUnified"
      @saved="onListChanged"
    ></unified-env-drawer>
    <project-env-drawer
      :visible.sync="projectDrawerVisible"
      :env-data="editingProject"
      @saved="onListChanged"
    ></project-env-drawer>
    <env-detail-drawer
      :visible.sync="detailVisible"
      :env-id="detailEnvId"
      @edit="onDetailEdit"
      @renew="onDetailRenew"
      @changed="loadList"
    ></env-detail-drawer>
    <env-renew-dialog
      :visible.sync="renewVisible"
      :env="renewEnv"
      @saved="onListChanged"
    ></env-renew-dialog>
  </div>
</template>

<script>
import envApi from '../../http/Environment'
import pageHeader from '../../components/page-header.vue'
import dataCard from '../../components/data-card.vue'
import unifiedEnvDrawer from './comp/env/unified-env-drawer.vue'
import projectEnvDrawer from './comp/env/project-env-drawer.vue'
import envDetailDrawer from './comp/env/env-detail-drawer.vue'
import envRenewDialog from './comp/env/env-renew-dialog.vue'
import {
  ENV_CATEGORY,
  ENV_STATUS,
  envStatusLabel,
  envStatusTagType,
  healthLabel,
  healthTagType,
  envLevelLabel,
  envTypeLabel,
  fallbackModeLabel,
  registryTypeLabel,
  daysLeft,
} from './comp/env/env-constants'

export default {
  name: 'EnvironmentPage',
  components: {
    pageHeader,
    dataCard,
    unifiedEnvDrawer,
    projectEnvDrawer,
    envDetailDrawer,
    envRenewDialog,
  },
  data() {
    return {
      activeTab: 'unified',
      queryName: '',
      includeArchived: false,
      page: 1,
      size: 10,
      total: 0,
      loading: false,
      list: [],
      counts: { unified: null, project: null },
      loadSeq: 0,
      searchTimer: null,
      busyId: '',
      busyAction: '',
      unifiedDrawerVisible: false,
      editingUnified: null,
      projectDrawerVisible: false,
      editingProject: null,
      detailVisible: false,
      detailEnvId: '',
      renewVisible: false,
      renewEnv: null,
    }
  },
  created() {
    this.loadList()
  },
  beforeDestroy() {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer)
      this.searchTimer = null
    }
  },
  methods: {
    envStatusLabel(status) {
      return envStatusLabel(status)
    },
    envStatusTagType(status) {
      return envStatusTagType(status)
    },
    healthLabel(status) {
      return healthLabel(status)
    },
    healthTagType(status) {
      return healthTagType(status)
    },
    envLevelLabel(level) {
      return envLevelLabel(level)
    },
    envTypeLabel(type) {
      return envTypeLabel(type)
    },
    fallbackModeLabel(mode) {
      return fallbackModeLabel(mode)
    },
    registryTypeLabel(type) {
      return registryTypeLabel(type)
    },
    paramsOf(row) {
      let params = row ? row.envParams : null
      if (typeof params === 'string') {
        try {
          params = JSON.parse(params)
        } catch (e) {
          params = {}
        }
      }
      return params || {}
    },
    connSummary(row) {
      const params = this.paramsOf(row)
      if (row.envType == 2) {
        return params.apiService || '—'
      }
      if (!params.sshIp) {
        return '—'
      }
      const user = params.user ? params.user + '@' : ''
      const port = params.sshPort ? ':' + params.sshPort : ''
      return user + params.sshIp + port
    },
    registrySummary(row) {
      const list = (row && row.registryList) || []
      if (!list.length) {
        return '未配置注册中心'
      }
      return (
        '注册中心 ' +
        list
          .map((item) => registryTypeLabel(item && item.type))
          .join(' / ')
      )
    },
    expireHint(row) {
      if (!row || row.envStatus == ENV_STATUS.ARCHIVED) {
        return null
      }
      const days = daysLeft(row.expireAt)
      if (days === null) {
        return null
      }
      if (days < 0) {
        return { text: '已过期', cls: 'is-danger' }
      }
      if (days === 0) {
        return { text: '今天到期', cls: 'is-danger' }
      }
      if (days <= 3) {
        return { text: '剩 ' + days + ' 天', cls: 'is-warning' }
      }
      return { text: '剩 ' + days + ' 天', cls: 'is-muted' }
    },
    canEditProject(row) {
      if (!row) {
        return false
      }
      if (
        row.envStatus != ENV_STATUS.ACTIVE &&
        row.envStatus != ENV_STATUS.DISABLED &&
        row.envStatus != ENV_STATUS.CREATE_FAILED
      ) {
        return false
      }
      return row.canManage !== false
    },
    canRenewProject(row) {
      if (!row) {
        return false
      }
      if (
        row.envStatus != ENV_STATUS.ACTIVE &&
        row.envStatus != ENV_STATUS.DISABLED
      ) {
        return false
      }
      return row.canRenew !== false
    },
    loadList() {
      const category =
        this.activeTab === 'project'
          ? ENV_CATEGORY.PROJECT
          : ENV_CATEGORY.UNIFIED
      const seq = ++this.loadSeq
      this.loading = true
      envApi
        .getEnvs(
          category,
          this.page,
          this.size,
          this.queryName.trim(),
          this.activeTab === 'project' && this.includeArchived
        )
        .then((res) => {
          if (seq !== this.loadSeq) {
            return
          }
          const body = res && res.data
          let rows = []
          let total = 0
          if (Array.isArray(body)) {
            rows = body
            total = body.length
          } else if (body && typeof body === 'object') {
            rows = body.data || body.list || body.records || []
            total = body.total
          }
          if (!Array.isArray(rows)) {
            rows = []
          }
          if (total === undefined || total === null) {
            total = rows.length
          }
          this.list = rows
          this.total = Number(total) || 0
          this.counts[this.activeTab] = this.total
        })
        .catch(() => {
          // 失败提示由全局拦截器统一处理
        })
        .finally(() => {
          if (seq === this.loadSeq) {
            this.loading = false
          }
        })
    },
    refreshAll() {
      this.loadList()
    },
    switchTab(tab) {
      if (this.activeTab === tab) {
        return
      }
      this.activeTab = tab
      this.page = 1
      this.queryName = ''
      this.list = []
      this.total = 0
      if (tab === 'project') {
        this.includeArchived = false
      }
      this.loadList()
    },
    onSearchInput() {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer)
      }
      this.searchTimer = setTimeout(() => {
        this.searchTimer = null
        this.searchNow()
      }, 300)
    },
    searchNow() {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer)
        this.searchTimer = null
      }
      this.page = 1
      this.loadList()
    },
    pageChange(page) {
      this.page = page
      this.loadList()
    },
    setBusy(row, action) {
      this.busyId = action ? row.envId : ''
      this.busyAction = action || ''
    },
    isBusy(row, action) {
      return this.busyId == row.envId && this.busyAction == action
    },
    openCreate() {
      if (this.activeTab === 'project') {
        this.editingProject = null
        this.projectDrawerVisible = true
      } else {
        this.editingUnified = null
        this.unifiedDrawerVisible = true
      }
    },
    openUnifiedEdit(row) {
      if (this.busyId) {
        return
      }
      this.setBusy(row, 'load')
      envApi
        .getEnvDetail(row.envId)
        .then((res) => {
          this.editingUnified = (res && res.data) || row
          this.unifiedDrawerVisible = true
        })
        .catch(() => {})
        .finally(() => {
          this.setBusy(row, '')
        })
    },
    openProjectEdit(row) {
      if (this.busyId) {
        return
      }
      this.setBusy(row, 'load')
      envApi
        .getEnvDetail(row.envId)
        .then((res) => {
          this.editingProject = (res && res.data) || row
          this.projectDrawerVisible = true
        })
        .catch(() => {})
        .finally(() => {
          this.setBusy(row, '')
        })
    },
    openDetail(row) {
      this.detailEnvId = row.envId
      this.detailVisible = true
    },
    onDetailEdit(env) {
      if (!env) {
        return
      }
      this.detailVisible = false
      this.editingProject = env
      this.projectDrawerVisible = true
    },
    onDetailRenew(env) {
      if (!env) {
        return
      }
      this.detailVisible = false
      this.openRenew(env)
    },
    openRenew(row) {
      this.renewEnv = row
      this.renewVisible = true
    },
    onListChanged() {
      this.loadList()
    },
    toggleStatus(row) {
      if (this.busyId) {
        return
      }
      if (row.envStatus == ENV_STATUS.ACTIVE) {
        this.$confirm(
          `确认停用环境【${row.envName}】？停用后该环境不可用于流水线部署。`,
          '停用环境',
          {
            confirmButtonText: '确认停用',
            cancelButtonText: '取消',
            type: 'warning',
          }
        )
          .then(() => {
            this.doUpdateStatus(row, ENV_STATUS.DISABLED)
          })
          .catch(() => {})
      } else if (row.envStatus == ENV_STATUS.DISABLED) {
        this.doUpdateStatus(row, ENV_STATUS.ACTIVE)
      }
    },
    doUpdateStatus(row, targetStatus) {
      this.setBusy(row, 'status')
      envApi
        .updateEnvStatus(row.envId, targetStatus)
        .then((res) => {
          if (res && res.data === false) {
            this.$notify.warning(
              targetStatus == ENV_STATUS.ACTIVE
                ? '启用环境失败'
                : '停用环境失败'
            )
            return
          }
          this.$notify.success(
            targetStatus == ENV_STATUS.ACTIVE ? '环境已启用' : '环境已停用'
          )
          this.loadList()
        })
        .catch(() => {})
        .finally(() => {
          this.setBusy(row, '')
        })
    },
    checkHealth(row) {
      if (this.busyId) {
        return
      }
      this.setBusy(row, 'check')
      envApi
        .checkHealth(row.envId)
        .then((res) => {
          const data = res && res.data
          let healthy = true
          let message = ''
          if (data && typeof data === 'object') {
            healthy = data.healthy !== false
            message = data.message || ''
          } else if (data === false) {
            healthy = false
          }
          if (healthy) {
            this.$notify.success(message || '环境检测通过')
          } else {
            this.$notify.warning(message || '环境检测未通过')
          }
          this.loadList()
        })
        .catch(() => {})
        .finally(() => {
          this.setBusy(row, '')
        })
    },
    retryProvision(row) {
      if (this.busyId) {
        return
      }
      this.setBusy(row, 'retry')
      envApi
        .retryProvision(row.envId)
        .then((res) => {
          if (res && res.data === false) {
            this.$notify.warning('重试请求未被受理')
            return
          }
          this.$notify.success('已提交重试，正在重新准备环境资源')
          this.loadList()
        })
        .catch(() => {})
        .finally(() => {
          this.setBusy(row, '')
        })
    },
    archiveEnv(row) {
      if (this.busyId) {
        return
      }
      this.$confirm(
        `确认归档项目环境【${row.envName}】？归档后将立即回收 K8s namespace、SSH 目录与进程、注册视图，环境不可恢复（部署记录保留）。`,
        '归档项目环境',
        {
          confirmButtonText: '确认归档',
          cancelButtonText: '取消',
          type: 'warning',
        }
      )
        .then(() => {
          this.setBusy(row, 'archive')
          envApi
            .archiveEnv(row.envId)
            .then((res) => {
              if (res && res.data === false) {
                this.$notify.warning('归档请求未被受理')
                return
              }
              this.$notify.success('项目环境已归档')
              this.loadList()
              if (this.detailVisible && this.detailEnvId == row.envId) {
                this.detailVisible = false
              }
            })
            .catch(() => {})
            .finally(() => {
              this.setBusy(row, '')
            })
        })
        .catch(() => {})
    },
    removeEnv(row) {
      if (this.busyId) {
        return
      }
      const label = this.activeTab === 'project' ? '已归档项目环境' : '统一环境'
      this.$confirm(`确认删除${label}【${row.envName}】？删除后不可恢复。`, '删除环境', {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        type: 'warning',
      })
        .then(() => {
          this.setBusy(row, 'delete')
          envApi
            .deleteEnv(row.envId)
            .then((res) => {
              if (res && res.data === false) {
                this.$notify.warning('删除环境失败')
                return
              }
              this.$notify.success('环境已删除')
              if (this.list.length === 1 && this.page > 1) {
                this.page -= 1
              }
              this.loadList()
            })
            .catch(() => {})
            .finally(() => {
              this.setBusy(row, '')
            })
        })
        .catch(() => {})
    },
  },
}
</script>

<style lang="less" scoped>
.card-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--wd-border);
}

.spacer {
  flex: 1;
}

.tab-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 12px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.16s ease, background 0.16s ease;

  i {
    font-size: 13px;
  }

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

.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 11px;
}

.tab-btn.is-active .tab-count {
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}

.archive-switch ::v-deep .el-switch__label {
  font-size: 12.5px;
  color: var(--wd-text-2);
}

.archive-switch ::v-deep .el-switch__label.is-active {
  color: var(--wd-brand-hover);
}

.env-search {
  width: 240px;
}

.cell-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-link {
  cursor: pointer;

  &:hover {
    color: var(--wd-brand-hover);
  }
}

.cell-sub {
  margin-top: 1px;
  font-size: 11px;
  color: var(--wd-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-mono {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.type-cell {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--wd-text-2);

  i {
    font-size: 13px;
  }
}

.expire-hint {
  margin-top: 1px;
  font-size: 11px;

  &.is-danger {
    color: var(--wd-danger);
    font-weight: 500;
  }

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-muted {
    color: var(--wd-text-3);
  }
}

.danger-link {
  color: var(--wd-danger) !important;
}
</style>
