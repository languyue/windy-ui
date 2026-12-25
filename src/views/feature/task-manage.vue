<template>
  <div class="page task-page">
    <page-header
      title="任务管理"
      description="编排测试任务并追踪每一次执行记录，支持功能测试集与端到端测试集"
    >
      <template #actions>
        <el-button
          plain
          icon="el-icon-refresh"
          :loading="activeName === 'first' ? taskLoading : recordLoading"
          @click="refreshCurrent"
          >刷新</el-button
        >
        <el-button type="primary" icon="el-icon-plus" @click="startCreate"
          >新增任务</el-button
        >
      </template>
    </page-header>

    <data-card flush class="task-card">
      <div class="card-bar">
        <div class="tab-group">
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeName === 'first' }"
            @click="switchTab('first')"
          >
            <i class="el-icon-s-order"></i>
            <span>任务列表</span>
            <span class="tab-count">{{ taskTotal }}</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeName === 'second' }"
            @click="switchTab('second')"
          >
            <i class="el-icon-time"></i>
            <span>执行记录</span>
            <span class="tab-count">{{ recordTotal }}</span>
          </button>
        </div>
        <div class="spacer"></div>
        <template v-if="activeName === 'first'">
          <el-input
            v-model="queryForm.name"
            class="filter-input"
            size="small"
            clearable
            prefix-icon="el-icon-search"
            placeholder="搜索任务名称"
            @input="startQuery"
          ></el-input>
          <el-select
            v-model="serviceId"
            class="filter-select"
            size="small"
            clearable
            filterable
            placeholder="关联服务"
            :disabled="!serviceList.length"
            @change="chooseService"
          >
            <el-option
              v-for="item in serviceList"
              :key="item.serviceId"
              :label="item.serviceName"
              :value="item.serviceId"
            ></el-option>
          </el-select>
        </template>
        <template v-else>
          <template v-if="selectedRecords.length">
            <span class="card-bar__selected"
              >已选 {{ selectedRecords.length }} 条</span
            >
            <el-button
              type="danger"
              plain
              size="mini"
              icon="el-icon-delete"
              :loading="batchDeleting"
              @click="batchDeleteRecords"
              >批量删除</el-button
            >
          </template>
          <span v-else class="card-bar__hint">
            <i class="el-icon-info"></i>
            实时查看最近的执行结果与成功率
          </span>
        </template>
      </div>

      <!-- 任务列表 -->
      <template v-if="activeName === 'first'">
        <el-table
          key="taskTable"
          v-loading="taskLoading"
          :data="taskData"
          :height="$tableHeight"
          size="mini"
          style="width: 100%"
        >
          <el-table-column label="任务" min-width="240">
            <template slot-scope="scope">
              <div class="task-cell">
                <span class="task-badge">
                  <i class="el-icon-s-order"></i>
                </span>
                <div class="task-cell__body">
                  <div
                    class="task-name"
                    :title="scope.row.taskName"
                    @click="editTask(scope.row)"
                  >
                    {{ scope.row.taskName }}
                  </div>
                  <div class="cell-sub">ID {{ scope.row.taskId }}</div>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="描述" min-width="180">
            <template slot-scope="scope">
              <span
                class="cell-desc"
                :class="{ muted: !scope.row.description }"
                :title="scope.row.description"
              >
                {{ scope.row.description || '暂无描述' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="运行状态" width="120">
            <template slot-scope="scope">
              <span
                v-if="scope.row.isRunning"
                class="status-pill is-brand"
              >
                <i class="el-icon-loading"></i>
                运行中
              </span>
              <span v-else class="status-pill is-idle">
                <span class="status-dot"></span>
                空闲
              </span>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="170">
            <template slot-scope="scope">
              <span class="cell-sub">
                {{ scope.row.createTime | dateFormat }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="200">
            <template slot-scope="scope">
              <el-button
                type="text"
                size="mini"
                icon="el-icon-video-play"
                :loading="runningId === scope.row.taskId"
                @click="startRun(scope.row)"
                >执行</el-button
              >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-edit"
                @click="editTask(scope.row)"
                >编辑</el-button
              >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-delete"
                class="danger-link"
                @click="deleteTask(scope.row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
          <template slot="empty">
            <div class="table-empty">
              <i class="el-icon-s-order"></i>
              <p class="table-empty__title">还没有测试任务</p>
              <p class="table-empty__desc">
                创建任务并关联测试集后，即可一键执行并追踪结果
              </p>
              <el-button
                type="primary"
                size="mini"
                icon="el-icon-plus"
                @click="startCreate"
                >新增任务</el-button
              >
            </div>
          </template>
        </el-table>
        <div class="pager">
          <el-pagination
            hide-on-single-page
            :page-size="10"
            :current-page="taskCurrentPage"
            @current-change="taskPageChange"
            layout="total, prev, pager, next"
            :total="taskTotal"
          >
          </el-pagination>
        </div>
      </template>

      <!-- 执行记录 -->
      <template v-else>
        <el-table
          key="recordTable"
          ref="recordTable"
          v-loading="recordLoading"
          :data="recordData"
          :height="$tableHeight"
          size="mini"
          style="width: 100%"
          @selection-change="handleRecordSelectionChange"
        >
          <el-table-column
            type="selection"
            width="48"
            :selectable="isRecordSelectable"
          ></el-table-column>
          <el-table-column label="任务名称" min-width="220">
            <template slot-scope="scope">
              <div class="task-cell">
                <span class="task-badge is-time">
                  <i class="el-icon-time"></i>
                </span>
                <div class="task-cell__body">
                  <div
                    class="task-name"
                    :title="scope.row.taskName"
                    @click="showRecord(scope.row)"
                  >
                    {{ scope.row.taskName }}
                  </div>
                  <div class="cell-sub">记录 #{{ scope.row.recordId }}</div>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="120">
            <template slot-scope="scope">
              <span
                class="status-pill"
                :class="statusTone(scope.row.status)"
              >
                <i
                  v-if="scope.row.status == 4"
                  class="el-icon-loading"
                ></i>
                <span v-else class="status-dot"></span>
                {{ scope.row.statusName || statusText(scope.row.status) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="执行成功率" width="170">
            <template slot-scope="scope">
              <div v-if="hasPercent(scope.row.percent)" class="percent-cell">
                <div class="percent-bar">
                  <span
                    class="percent-fill"
                    :class="percentTone(scope.row.percent)"
                    :style="{ width: percentWidth(scope.row.percent) }"
                  ></span>
                </div>
                <span class="percent-text">{{ scope.row.percent }}%</span>
              </div>
              <span v-else class="muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="执行人" width="140">
            <template slot-scope="scope">
              <div v-if="scope.row.executeUser" class="user-cell">
                <span class="avatar">{{ initialOf(scope.row.executeUser) }}</span>
                <span class="user-name" :title="scope.row.executeUser">
                  {{ scope.row.executeUser }}
                </span>
              </div>
              <span v-else class="muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="执行时间" width="170">
            <template slot-scope="scope">
              <span class="cell-sub">
                {{ scope.row.updateTime | dateFormat }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="200">
            <template slot-scope="scope">
              <el-button
                v-if="scope.row.status == 4"
                type="text"
                size="mini"
                icon="el-icon-video-pause"
                @click="stopRun(scope.row)"
                >停止</el-button
              >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-view"
                @click="showRecord(scope.row)"
                >查看</el-button
              >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-delete"
                class="danger-link"
                @click="deleteTaskRecord(scope.row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
          <template slot="empty">
            <div class="table-empty">
              <i class="el-icon-time"></i>
              <p class="table-empty__title">暂无执行记录</p>
              <p class="table-empty__desc">
                执行任务后，运行状态与结果会显示在这里
              </p>
            </div>
          </template>
        </el-table>
        <div class="pager">
          <el-pagination
            hide-on-single-page
            :page-size="10"
            :current-page="recordCurrentPage"
            @current-change="recordPageChange"
            layout="total, prev, pager, next"
            :total="recordTotal"
          >
          </el-pagination>
        </div>
      </template>
    </data-card>

    <!-- 新增 / 编辑任务 -->
    <el-dialog
      :title="dialogTitle"
      :visible.sync="showDialog"
      class="task-dialog"
      width="780px"
      append-to-body
      :close-on-click-modal="false"
      @close="closeDialog"
    >
      <el-form
        :model="taskForm"
        ref="taskForm"
        :rules="taskRule"
        size="small"
        label-position="top"
        class="task-form"
        @submit.native.prevent
      >
        <div class="section">
          <div class="section-title">基本信息</div>
          <el-form-item label="任务名称" prop="taskName">
            <el-input
              v-model="taskForm.taskName"
              maxlength="60"
              clearable
              placeholder="请输入任务名称"
            ></el-input>
          </el-form-item>
          <el-form-item label="任务描述" prop="description">
            <el-input
              v-model="taskForm.description"
              type="textarea"
              maxlength="200"
              show-word-limit
              :autosize="{ minRows: 2, maxRows: 4 }"
              placeholder="请输入任务描述"
            ></el-input>
          </el-form-item>
        </div>

        <div class="section">
          <div class="section-title">测试集来源</div>
          <div class="type-switch">
            <button
              type="button"
              class="type-btn"
              :class="{ 'is-active': caseType === 1 }"
              :aria-pressed="caseType === 1"
              @click="chooseType(1)"
            >
              <i class="el-icon-document-checked type-btn__icon"></i>
              <span class="type-btn__body">
                <span class="type-btn__title">功能测试集</span>
                <span class="type-btn__desc">按服务维度执行接口功能用例</span>
              </span>
              <i class="el-icon-success type-btn__check"></i>
            </button>
            <button
              type="button"
              class="type-btn"
              :class="{ 'is-active': caseType === 2 }"
              :aria-pressed="caseType === 2"
              @click="chooseType(2)"
            >
              <i class="el-icon-guide type-btn__icon"></i>
              <span class="type-btn__body">
                <span class="type-btn__title">端到端测试集</span>
                <span class="type-btn__desc">执行跨服务的端到端场景用例</span>
              </span>
              <i class="el-icon-success type-btn__check"></i>
            </button>
          </div>
          <div class="form-grid">
            <el-form-item
              v-if="caseType === 1"
              label="所属服务"
              prop="serviceId"
            >
              <el-select
                v-model="taskForm.serviceId"
                filterable
                placeholder="请选择所属服务"
                @change="selectService"
              >
                <el-option
                  v-for="item in serviceList"
                  :key="item.serviceId"
                  :label="item.serviceName"
                  :value="item.serviceId"
                ></el-option>
              </el-select>
            </el-form-item>
            <el-form-item
              :label="caseType === 2 ? '端到端测试集' : '测试集'"
              prop="testCaseId"
              :class="{ 'span-all': caseType !== 1 }"
            >
              <el-select
                v-model="taskForm.testCaseId"
                filterable
                :disabled="caseType === 1 && !taskForm.serviceId"
                :placeholder="
                  caseType === 1 && !taskForm.serviceId
                    ? '请先选择所属服务'
                    : caseType === 2
                    ? '请选择端到端测试集'
                    : '请选择测试集'
                "
                @change="selectTestCase"
              >
                <el-option
                  v-for="item in testCases"
                  :key="item.testCaseId"
                  :label="item.testCaseName"
                  :value="item.testCaseId"
                ></el-option>
              </el-select>
            </el-form-item>
          </div>
        </div>

        <div class="section">
          <div class="config-head">
            <div class="config-head__titles">
              <span class="section-title is-inline">任务配置</span>
              <span class="config-head__hint"
                >JSON 格式，任务执行时注入的全局参数</span
              >
            </div>
            <el-button
              type="primary"
              plain
              size="mini"
              icon="el-icon-refresh"
              :disabled="!taskForm.testCaseId"
              :loading="configLoading"
              @click="refreshConfig"
              >同步测试集配置</el-button
            >
          </div>
          <div class="config-editor">
            <codeeditor
              v-if="showDialog"
              ref="editer"
              :codes="jsonStr"
              :readonly="false"
              @change="dataChange"
            ></codeeditor>
          </div>
        </div>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button @click="closeDialog">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit('taskForm')">
          {{ isEdit ? '保存修改' : '创建任务' }}
        </el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import PageHeader from '../../components/page-header.vue'
import DataCard from '../../components/data-card.vue'
import codeeditor from '../../components/CodeEditor.vue'
import serviceApi from '../../http/Service'
import testCaseApi from '../../http/TestCase'
import taskApi from '../../http/Task'
export default {
  components: { PageHeader, DataCard, codeeditor },
  data() {
    return {
      recordData: [],
      taskData: [],
      queryForm: { name: '' },
      taskForm: {},
      showDialog: false,
      dialogTitle: '新增任务',
      isEdit: false,
      activeName: 'first',
      executeList: [],
      testCases: [],
      jsonStr: '{}',
      taskCurrentPage: 1,
      taskTotal: 0,
      recordCurrentPage: 1,
      recordTotal: 0,
      caseType: 1,
      taskLoading: false,
      recordLoading: false,
      runningId: '',
      selectedRecords: [],
      batchDeleting: false,
      submitting: false,
      configLoading: false,
      taskRule: {
        taskName: [
          { required: true, message: '请输入任务名称', trigger: 'blur' },
        ],
        serviceId: [
          { required: true, message: '请选择关联的服务', trigger: 'change' },
        ],
        testCaseId: [
          { required: true, message: '请选择关联的测试集', trigger: 'change' },
        ],
      },
      serviceList: [],
      serviceId: '',
    }
  },
  methods: {
    /* -------------------------------------------------------------- 列表 */
    getServices() {
      serviceApi.getServices().then((res) => {
        this.serviceList = res.data || []
      })
    },
    chooseService() {
      this.getTasks(1, this.queryForm.name)
    },
    switchTab(name) {
      this.activeName = name
      this.selectTab()
    },
    selectTab() {
      if (this.activeName === 'first') {
        this.getTasks(1, this.queryForm.name)
      }
      if (this.activeName === 'second') {
        this.getTaskRecords(1)
      }
    },
    refreshCurrent() {
      if (this.activeName === 'first') {
        this.getTasks(this.taskCurrentPage, this.queryForm.name)
      } else {
        this.getTaskRecords(this.recordCurrentPage)
      }
    },
    startQuery() {
      this.getTasks(1, this.queryForm.name)
    },
    getTasks(page, name) {
      const keyword = name || ''
      this.taskLoading = true
      taskApi
        .getTaskList(page, 10, keyword, this.serviceId)
        .then((res) => {
          const data = res.data || {}
          this.taskTotal = data.total || 0
          this.taskData = data.data || []
          this.taskCurrentPage = page
        })
        .finally(() => {
          this.taskLoading = false
        })
    },
    getTaskRecords(page) {
      this.recordLoading = true
      taskApi
        .getTaskRecords(page, 10)
        .then((res) => {
          const data = res.data || {}
          this.recordTotal = data.total || 0
          this.recordData = data.data || []
          this.recordCurrentPage = page
          this.resetRecordSelection()
        })
        .finally(() => {
          this.recordLoading = false
        })
    },
    taskPageChange(page) {
      this.getTasks(page, this.queryForm.name)
    },
    recordPageChange(page) {
      this.getTaskRecords(page)
    },
    showRecord(row) {
      this.$router.push({
        path: '/record/detail',
        query: { recordId: row.recordId },
      })
    },
    startRun(row) {
      this.runningId = row.taskId
      taskApi
        .runTask(row.taskId)
        .then((res) => {
          if (res.data) {
            this.$notify.success('执行成功,请查看执行记录')
          } else {
            this.$notify.error('任务执行失败')
          }
          this.getTasks(this.taskCurrentPage, this.queryForm.name)
          this.getTaskRecords(this.recordCurrentPage)
        })
        .finally(() => {
          if (this.runningId === row.taskId) {
            this.runningId = ''
          }
        })
    },
    stopRun(row) {
      taskApi.stopTask(row.recordId).then(() => {
        this.$notify.success('已发送停止指令')
        this.getTasks(this.taskCurrentPage, this.queryForm.name)
        this.getTaskRecords(this.recordCurrentPage)
      })
    },
    deleteTask(row) {
      this.$confirm(`确认删除任务【${row.taskName}】?`, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      })
        .then(() => {
          taskApi.deleteTask(row.taskId).then((res) => {
            if (res.data) {
              this.$notify.success('删除成功')
              const targetPage =
                this.taskData.length === 1 && this.taskCurrentPage > 1
                  ? this.taskCurrentPage - 1
                  : this.taskCurrentPage
              this.getTasks(targetPage, this.queryForm.name)
            } else {
              this.$notify.error('删除失败')
            }
          })
        })
        .catch(() => {})
    },
    deleteTaskRecord(row) {
      this.$confirm('确认删除该执行记录?', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      })
        .then(() => {
          taskApi.deleteTaskRecord(row.recordId).then(() => {
            this.$notify.success('删除成功')
            const targetPage =
              this.recordData.length === 1 && this.recordCurrentPage > 1
                ? this.recordCurrentPage - 1
                : this.recordCurrentPage
            this.getTaskRecords(targetPage)
          })
        })
        .catch(() => {})
    },
    isRecordSelectable(row) {
      // 运行中的任务记录不可勾选删除
      return !!row && Number(row.status) !== 4
    },
    handleRecordSelectionChange(rows) {
      this.selectedRecords = Array.isArray(rows) ? rows : []
    },
    resetRecordSelection() {
      this.selectedRecords = []
      if (this.$refs.recordTable) {
        this.$refs.recordTable.clearSelection()
      }
    },
    batchDeleteRecords() {
      if (!this.selectedRecords.length || this.batchDeleting) {
        return
      }
      const recordIds = this.selectedRecords
        .map((item) => item && item.recordId)
        .filter((recordId) => !!recordId)
      if (!recordIds.length) {
        return
      }
      this.$confirm(
        `确认删除选中的 ${recordIds.length} 条执行记录？删除后不可恢复。`,
        '批量删除',
        {
          confirmButtonText: '确认删除',
          cancelButtonText: '取消',
          type: 'warning',
        }
      )
        .then(() => {
          this.batchDeleting = true
          return taskApi
            .batchDeleteTaskRecords(recordIds)
            .then((res) => {
              if (res && res.data === false) {
                this.$notify.error('批量删除失败')
              } else {
                this.$notify.success(`已删除 ${recordIds.length} 条执行记录`)
              }
              const targetPage =
                this.recordData.length <= recordIds.length &&
                this.recordCurrentPage > 1
                  ? this.recordCurrentPage - 1
                  : this.recordCurrentPage
              this.getTaskRecords(targetPage)
            })
            .finally(() => {
              this.batchDeleting = false
            })
        })
        .catch(() => {})
    },

    /* -------------------------------------------------------------- 弹窗 */
    startCreate() {
      this.isEdit = false
      this.dialogTitle = '新增任务'
      this.caseType = 1
      this.taskForm = {
        taskName: '',
        description: '',
        serviceId: '',
        testCaseId: '',
      }
      this.testCases = []
      this.executeList = []
      this.jsonStr = '{}'
      this.showDialog = true
      this.$nextTick(() => {
        if (this.$refs.taskForm) this.$refs.taskForm.clearValidate()
      })
    },
    editTask(row) {
      const data = JSON.parse(JSON.stringify(row))
      this.isEdit = true
      this.dialogTitle = '编辑任务'
      this.caseType = Number(row.caseType) === 2 ? 2 : 1
      this.taskForm = data
      this.executeList = []
      if (row.machines) {
        try {
          this.executeList = JSON.parse(row.machines)
        } catch (e) {
          this.executeList = []
        }
      }
      try {
        this.jsonStr = row.taskConfig
          ? JSON.stringify(JSON.parse(row.taskConfig), null, 3)
          : '{}'
      } catch (e) {
        this.jsonStr = row.taskConfig || '{}'
      }
      this.showDialog = true
      if (this.caseType === 2) {
        this.loadE2eCases()
      } else if (row.serviceId) {
        this.loadServiceCases(row.serviceId)
      } else {
        this.testCases = []
      }
    },
    closeDialog() {
      this.showDialog = false
      this.taskForm = {}
      this.testCases = []
      this.executeList = []
      this.jsonStr = '{}'
      this.submitting = false
      this.configLoading = false
      if (this.$refs.taskForm) this.$refs.taskForm.clearValidate()
    },
    chooseType(type) {
      if (this.caseType === type) return
      this.caseType = type
      this.taskForm.testCaseId = ''
      this.testCases = []
      this.jsonStr = '{}'
      if (type === 2) {
        this.taskForm.serviceId = ''
        this.loadE2eCases()
      } else if (this.taskForm.serviceId) {
        this.loadServiceCases(this.taskForm.serviceId)
      }
    },
    loadE2eCases() {
      testCaseApi.getE2EList().then((res) => {
        this.testCases = res.data || []
      })
    },
    loadServiceCases(service) {
      if (!service) {
        this.testCases = []
        return
      }
      testCaseApi.getTestCaseList(service, 1, 100).then((res) => {
        this.testCases = (res.data && res.data.data) || []
      })
    },
    selectService(service) {
      this.taskForm.testCaseId = ''
      this.testCases = []
      this.jsonStr = '{}'
      this.loadServiceCases(service)
    },
    refreshConfig() {
      if (!this.taskForm.testCaseId) {
        this.$message.warning('请先选择测试集')
        return
      }
      this.selectTestCase(this.taskForm.testCaseId)
    },
    dataChange(info) {
      this.jsonStr = info
    },
    selectTestCase(testCaseId) {
      if (!testCaseId) {
        this.jsonStr = '{}'
        return
      }
      const array = {}
      this.configLoading = true
      testCaseApi
        .getTestCaseConfigs(testCaseId)
        .then((res) => {
          if (!res.data) return
          res.data.forEach((element) => {
            array[element.paramKey] = this.exchangeType(
              element.paramType,
              element.value
            )
          })
          this.jsonStr = JSON.stringify(array, null, 3)
        })
        .finally(() => {
          this.configLoading = false
        })
    },
    exchangeType(paramType, value) {
      try {
        switch (paramType) {
          case 'String':
          case 'Object':
            return value
          case 'List':
          case 'Array':
          case 'Map':
            return JSON.parse(value)
          case 'Integer':
          case 'Long':
            return parseInt(value, 10)
          case 'Float':
          case 'Double':
            return parseFloat(value)
          case 'Boolean':
            return String(value).trim().toLowerCase() === 'true'
        }
      } catch (e) {
        return value
      }
      return value
    },
    submit(taskForm) {
      this.$refs[taskForm].validate((valid) => {
        if (!valid) {
          return false
        }
        this.submitting = true
        this.taskForm.caseType = this.caseType
        this.taskForm.machines = JSON.stringify(this.executeList)
        this.taskForm.taskConfig = this.jsonStr || '{}'
        const request = this.isEdit
          ? taskApi.updateTask(this.taskForm)
          : taskApi.createTask(this.taskForm)
        request
          .then((res) => {
            if (res.data == 1) {
              this.$notify.success(this.isEdit ? '修改成功' : '添加成功')
            } else {
              this.$message.warning(this.isEdit ? '修改失败' : '添加失败')
            }
            this.getTasks(1, this.queryForm.name)
            this.closeDialog()
          })
          .finally(() => {
            this.submitting = false
          })
      })
    },

    /* -------------------------------------------------------------- 展示辅助 */
    statusText(status) {
      const map = {
        1: '处理成功',
        2: '处理失败',
        3: '处理超时',
        4: '运行中',
        5: '跳过失败',
        6: '停止运行',
      }
      return map[status] || '未知状态'
    },
    statusTone(status) {
      const map = {
        1: 'is-success',
        2: 'is-danger',
        3: 'is-warning',
        4: 'is-brand',
        5: 'is-warning',
        6: 'is-info',
      }
      return map[status] || 'is-info'
    },
    hasPercent(percent) {
      return percent !== null && percent !== undefined && percent !== ''
    },
    percentValue(percent) {
      const num = Number(percent)
      if (isNaN(num)) return 0
      return Math.max(0, Math.min(100, num))
    },
    percentWidth(percent) {
      return this.percentValue(percent) + '%'
    },
    percentTone(percent) {
      const num = this.percentValue(percent)
      if (num >= 90) return 'is-success'
      if (num >= 60) return 'is-warning'
      return 'is-danger'
    },
    initialOf(name) {
      if (!name) return '?'
      return String(name).trim().charAt(0).toUpperCase()
    },
  },
  created() {
    this.getServices()
    this.getTasks(1, '')
    // 预热执行记录，避免顶部「执行记录」计数在首次切换前一直显示 0
    this.getTaskRecords(1)
  },
}
</script>

<style lang="less" scoped>
/* -------------------------------------------------------------- 卡片标签栏 */
.card-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--wd-border);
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

.spacer {
  flex: 1;
}

.filter-input {
  width: 200px;
}

.filter-select {
  width: 180px;
}

.card-bar__selected {
  font-size: 12px;
  color: var(--wd-text-2);
}

.card-bar__hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--wd-text-3);

  i {
    font-size: 13px;
  }
}

/* ---------------------------------------------------------------- 表格单元 */
.task-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.task-badge {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 15px;
}

.task-badge.is-time {
  background: var(--wd-info-soft);
  color: var(--wd-info);
}

.task-cell__body {
  min-width: 0;
}

.task-name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
  }
}

.cell-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--wd-text-3);
}

.cell-desc {
  display: inline-block;
  max-width: 100%;
  font-size: 12px;
  color: var(--wd-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.muted {
  color: var(--wd-text-3);
}

.danger-link {
  color: var(--wd-danger) !important;
}

.danger-link:hover {
  color: var(--wd-danger-solid) !important;
}

/* 状态胶囊 */
.status-pill {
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

  &.is-idle {
    color: var(--wd-text-3);
    background: var(--wd-surface-2);
    border-color: var(--wd-border);
  }
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

/* 成功率进度条 */
.percent-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.percent-bar {
  flex: 1;
  min-width: 48px;
  height: 5px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  overflow: hidden;
}

.percent-fill {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--wd-brand);
  transition: width 0.3s ease;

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

.percent-text {
  flex-shrink: 0;
  min-width: 36px;
  text-align: right;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-1);
}

/* 执行人 */
.user-cell {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  max-width: 100%;
}

.avatar {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  font-weight: 600;
}

.user-name {
  font-size: 12px;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 空态 */
.table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 36px 0 30px;

  > i {
    margin-bottom: 4px;
    font-size: 34px;
    color: var(--wd-text-3);
    opacity: 0.7;
  }
}

.table-empty__title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.table-empty__desc {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------------ 弹窗 */
.task-dialog {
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
    padding: 18px 20px;
    max-height: 72vh;
    overflow-y: auto;
  }

  ::v-deep .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--wd-border);
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

/* 表单 */
.task-form {
  ::v-deep .el-form-item {
    margin-bottom: 14px;
  }

  ::v-deep .el-form-item__label {
    padding-bottom: 6px;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--wd-text-2);
  }
}

.section + .section {
  margin-top: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);

  &::before {
    content: '';
    width: 3px;
    height: 12px;
    border-radius: 2px;
    background: var(--wd-brand);
  }

  &.is-inline {
    margin-bottom: 0;
  }
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 14px;

  .span-all {
    grid-column: 1 / -1;
  }

  ::v-deep .el-select {
    width: 100%;
  }
}

/* 测试集类型切换 */
.type-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 14px;
}

.type-btn {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  color: var(--wd-text-2);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease,
    box-shadow 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-overlay-hover);

    .type-btn__title {
      color: var(--wd-text-1);
    }
  }

  &.is-active {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
    box-shadow: inset 0 0 0 1px var(--wd-brand),
      0 4px 14px -8px var(--wd-brand-glow);

    .type-btn__icon {
      color: var(--wd-brand-hover);
    }

    .type-btn__title {
      color: var(--wd-brand-hover);
    }

    .type-btn__desc {
      color: var(--wd-text-2);
    }

    .type-btn__check {
      opacity: 1;
      transform: scale(1);
    }
  }
}

.type-btn__icon {
  flex-shrink: 0;
  margin-top: 1px;
  font-size: 16px;
  color: var(--wd-text-3);
  transition: color 0.16s ease;
}

.type-btn__check {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 15px;
  color: var(--wd-brand-hover);
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.type-btn__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.type-btn__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-2);
  transition: color 0.16s ease;
}

.type-btn__desc {
  font-size: 11px;
  line-height: 1.4;
  color: var(--wd-text-3);
  transition: color 0.16s ease;
}

/* 任务配置 */
.config-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.config-head__titles {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.config-head__hint {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.config-editor {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  overflow: hidden;

  ::v-deep .edit-content {
    margin: 0;
  }

  ::v-deep .CodeMirror {
    height: 240px;
    border: none;
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
    font-family: var(--wd-font-mono);
    font-size: 12px;
    line-height: 1.6;
  }

  ::v-deep .CodeMirror-gutters {
    background: var(--wd-surface);
    border-right: 1px solid var(--wd-border);
  }

  ::v-deep .CodeMirror-linenumber {
    color: var(--wd-text-3);
  }

  ::v-deep .CodeMirror-cursor {
    border-left-color: var(--wd-text-1);
  }

  ::v-deep .CodeMirror-activeline-background {
    background: var(--wd-overlay);
  }
}
</style>
