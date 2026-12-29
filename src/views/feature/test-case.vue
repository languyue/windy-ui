<template>
  <div class="page case-page">
    <page-header
      title="功能测试集"
      description="按服务管理测试集，跟踪接口覆盖率与用例沉淀情况"
    >
      <template #actions>
        <el-select
          v-model="service"
          class="header-service"
          size="small"
          filterable
          placeholder="选择服务"
          :disabled="!serviceList.length"
          @change="selectService"
        >
          <el-option
            v-for="item in serviceList"
            :key="item.serviceId"
            :label="item.serviceName"
            :value="item.serviceId"
          ></el-option>
        </el-select>
        <el-button icon="el-icon-refresh" @click="refreshAll">刷新</el-button>
        <el-button
          type="primary"
          icon="el-icon-plus"
          :disabled="!service"
          @click="startCreate"
          >新增测试集</el-button
        >
      </template>
    </page-header>

    <!-- 服务统计 -->
    <div v-loading="statsLoading" class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-icon is-brand">
            <i class="el-icon-connection"></i>
          </span>
          <span class="kpi-label">服务 API 总数</span>
        </div>
        <div class="kpi-value">{{ formatNumber(statics.apiCount) }}</div>
        <div class="kpi-hint">当前服务已登记的接口数量</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-icon" :class="coverageTone">
            <i class="el-icon-pie-chart"></i>
          </span>
          <span class="kpi-label">用例覆盖率</span>
          <el-tooltip placement="top" effect="dark">
            <div slot="content" class="coverage-tip">
              <div class="coverage-tip__line">
                覆盖率 = 测试集用例模版中使用的 API 数 / 服务 API 总数 × 100
              </div>
              <div class="coverage-tip__line">
                统计范围：本服务全部测试集的用例节点（含 IF、FOR 分支内的模版）；接口按「请求方法 + 路径」匹配，路径变量统一按通配处理
              </div>
              <div class="coverage-tip__line is-warn">
                覆盖率由后台定时任务每日 00:00 统计并保存，当天新增或调整测试集后不会立即变化，次日自动更新
              </div>
            </div>
            <i class="el-icon-info kpi-info"></i>
          </el-tooltip>
        </div>
        <div class="kpi-value" :class="coverageTone">{{ coverageText }}</div>
        <div class="kpi-progress">
          <span :class="coverageTone" :style="{ width: coverageWidth }"></span>
        </div>
        <div class="kpi-hint kpi-hint--tight">
          每日 00:00 定时统计，非实时
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-icon is-warning">
            <i class="el-icon-warning-outline"></i>
          </span>
          <span class="kpi-label">未覆盖接口</span>
          <el-popover
            v-model="uncoverVisible"
            placement="bottom-start"
            width="420"
            trigger="click"
          >
            <div class="uncover-panel">
              <div class="uncover-panel__head">
                <span class="uncover-panel__title">未覆盖 API</span>
                <span class="uncover-panel__count">{{
                  statics.uncoverSize || 0
                }}</span>
              </div>
              <p class="uncover-panel__tip">
                实时统计：服务 API 中尚未被本服务任何测试集模版引用（按请求方法 + 路径匹配）的接口，点击可跳转查看；覆盖率百分比由后台任务每日 00:00 刷新，可能与列表短暂不一致。
              </p>
              <div v-if="uncoveredList.length" class="uncover-list">
                <div
                  v-for="api in uncoveredList"
                  :key="api.apiId"
                  class="uncover-item"
                  @click="clickApiRow(api)"
                >
                  <span
                    class="method-chip"
                    :class="'is-' + methodTone(api.method)"
                    >{{ (api.method || 'API').toUpperCase() }}</span
                  >
                  <div class="uncover-item__main">
                    <div class="uncover-item__name">
                      {{ api.apiName || '-' }}
                    </div>
                    <div class="uncover-item__path text-mono">
                      {{ api.resource || '-' }}
                    </div>
                  </div>
                  <i class="el-icon-top-right uncover-item__go"></i>
                </div>
              </div>
              <div v-else class="uncover-empty">
                <i class="el-icon-circle-check"></i>
                <span>全部接口均已覆盖</span>
              </div>
            </div>
            <button slot="reference" type="button" class="kpi-link">
              查看未覆盖 <i class="el-icon-arrow-right"></i>
            </button>
          </el-popover>
        </div>
        <div class="kpi-value is-warning">
          {{ formatNumber(statics.uncoverSize) }}
        </div>
        <div class="kpi-hint">实时统计，定位尚未被模版引用的接口</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-card__top">
          <span class="kpi-icon is-purple">
            <i class="el-icon-document-checked"></i>
          </span>
          <span class="kpi-label">用例总数</span>
        </div>
        <div class="kpi-value">{{ formatNumber(statics.featureCount) }}</div>
        <div class="kpi-hint">实时统计，当前服务下已沉淀的用例条数（不含目录）</div>
      </div>
    </div>

    <!-- 测试集列表 -->
    <data-card flush class="case-card">
      <template #header>
        <span class="card-title">测试集列表</span>
        <span class="card-count">共 {{ totalSize }} 个</span>
      </template>
      <template #actions>
        <span v-if="serviceName" class="card-service">
          <i class="el-icon-office-building"></i>
          {{ serviceName }}
        </span>
      </template>

      <el-table
        v-loading="listLoading"
        :data="featureData"
        :height="$tableHeight"
        size="mini"
        style="width: 100%"
      >
        <el-table-column label="测试集名称" min-width="220">
          <template slot-scope="scope">
            <div class="case-cell">
              <span class="case-badge">{{ initialOf(scope.row.testCaseName) }}</span>
              <div class="case-cell__main">
                <a
                  class="case-name"
                  :title="scope.row.testCaseName"
                  @click="startEdit(scope.row)"
                  >{{ scope.row.testCaseName }}</a
                >
                <div class="cell-sub">接口功能测试集</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="描述" min-width="260">
          <template slot-scope="scope">
            <span class="cell-desc" :title="scope.row.description || ''">{{
              scope.row.description || '-'
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="最近编辑时间" width="180">
          <template slot-scope="scope">
            <span class="cell-sub">{{
              scope.row.updateTime | dateFormat
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template slot-scope="scope">
            <el-button type="text" size="mini" @click="startEdit(scope.row)"
              >编辑</el-button
            >
            <el-button type="text" size="mini" @click="startCopy(scope.row)"
              >复制</el-button
            >
            <el-button
              type="text"
              size="mini"
              class="danger-link"
              @click="startDelete(scope.row)"
              >删除</el-button
            >
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="table-empty">
            <i class="el-icon-folder-opened"></i>
            <p class="table-empty__title">还没有测试集</p>
            <p class="table-empty__desc">
              创建测试集后，可在用例编辑页编排接口用例与执行步骤
            </p>
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              :disabled="!service"
              @click="startCreate"
              >新增测试集</el-button
            >
          </div>
        </template>
      </el-table>
      <div class="pager">
        <el-pagination
          hide-on-single-page
          :page-size="10"
          :current-page="currentPage"
          :total="totalSize"
          layout="total, prev, pager, next"
          @current-change="pageChange"
        ></el-pagination>
      </div>
    </data-card>

    <!-- 创建测试集 -->
    <el-dialog
      title="新建测试集"
      class="case-dialog"
      :visible.sync="showDialog"
      width="520px"
      append-to-body
      :close-on-click-modal="false"
      @close="closeDialog"
    >
      <div class="dialog-context">
        <span class="dialog-context__label">所属服务</span>
        <span class="dialog-context__value">
          <i class="el-icon-office-building"></i>
          {{ serviceName || '-' }}
        </span>
      </div>
      <el-form
        :model="caseForm"
        ref="caseForm"
        :rules="rule"
        label-position="top"
        size="small"
        @submit.native.prevent
      >
        <el-form-item label="测试集名称" prop="testCaseName">
          <el-input
            v-model="caseForm.testCaseName"
            maxlength="60"
            show-word-limit
            placeholder="例如：订单核心链路回归"
            @keyup.enter.native="submit('caseForm')"
          ></el-input>
        </el-form-item>
        <el-form-item label="测试集描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 6 }"
            maxlength="200"
            show-word-limit
            v-model="caseForm.description"
            placeholder="说明测试集覆盖的业务场景与目标"
          ></el-input>
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button @click="closeDialog">取消</el-button>
        <el-button
          type="primary"
          :loading="submitting"
          @click="submit('caseForm')"
          >创建测试集</el-button
        >
      </div>
    </el-dialog>

    <!-- 复制测试集 -->
    <el-dialog
      title="复制测试集"
      class="case-dialog copy-dialog"
      :visible.sync="showCopyDialog"
      width="900px"
      append-to-body
      :close-on-click-modal="false"
      @close="cancellCopy"
    >
      <div class="copy-source">
        <span class="copy-source__label">源测试集</span>
        <span class="copy-source__name">{{ copyCase.testCaseName }}</span>
      </div>

      <div class="copy-filter">
        <el-input
          v-model="filterTag"
          size="small"
          clearable
          placeholder="输入用例标签过滤待复制的用例（最多 5 个）"
          @keyup.enter.native="confimFilter"
        >
          <i slot="prefix" class="el-input__icon el-icon-price-tag"></i>
        </el-input>
        <el-button
          type="primary"
          plain
          size="small"
          icon="el-icon-funnel"
          @click="confimFilter"
          >添加过滤</el-button
        >
      </div>
      <div v-if="filterTagList.length" class="copy-tags">
        <span class="copy-tags__label">已选标签</span>
        <el-tag
          v-for="tag in filterTagList"
          :key="tag"
          type="success"
          size="small"
          closable
          :disable-transitions="true"
          @close="handleClose(tag)"
        >
          {{ tag }}
        </el-tag>
      </div>

      <div class="copy-body">
        <section class="copy-panel">
          <div class="copy-panel__head">
            <div class="copy-panel__title">
              用例树
              <span class="copy-panel__count">{{ treeNodeCount }} 项</span>
            </div>
            <el-checkbox
              :indeterminate="isIndeterminate"
              v-model="checkAll"
              @change="handleCheckAllChange"
              >全选</el-checkbox
            >
          </div>
          <div class="copy-panel__body copy-tree-body">
            <el-tree
              v-if="treeData && treeData.length"
              ref="tree"
              :data="treeData"
              show-checkbox
              default-expand-all
              highlight-current
              node-key="featureId"
              :props="{ children: 'children', label: 'featureName' }"
              @node-click="treeNodeClick"
              @check="handleCheckChange"
            ></el-tree>
            <div v-else class="copy-empty">
              <i class="el-icon-folder-opened"></i>
              <span>没有匹配的用例</span>
            </div>
          </div>
        </section>

        <section class="copy-panel">
          <div class="copy-panel__head">
            <div class="copy-panel__title">用例详情</div>
          </div>
          <div class="copy-panel__body copy-detail-body">
            <template v-if="featureForm && featureForm.featureName">
              <div class="copy-detail__name">{{ featureForm.featureName }}</div>
              <div class="copy-detail__rows">
                <div class="copy-detail__row">
                  <span class="copy-detail__label">最近修改</span>
                  <span class="copy-detail__value">{{
                    featureForm.updateTime | dateFormat
                  }}</span>
                </div>
                <div class="copy-detail__row">
                  <span class="copy-detail__label">标签</span>
                  <span class="copy-detail__value">
                    <template
                      v-if="featureForm.tags && featureForm.tags.length"
                    >
                      <el-tag
                        v-for="tag in featureForm.tags"
                        :key="tag"
                        class="tag-item"
                        size="mini"
                        >{{ tag }}</el-tag
                      >
                    </template>
                    <span v-else class="muted">暂无标签</span>
                  </span>
                </div>
                <div v-if="featureForm.description" class="copy-detail__row">
                  <span class="copy-detail__label">描述</span>
                  <span class="copy-detail__value">{{
                    featureForm.description
                  }}</span>
                </div>
              </div>
            </template>
            <div v-else class="copy-empty">
              <i class="el-icon-document"></i>
              <span>点击左侧用例查看详情</span>
            </div>
          </div>
        </section>
      </div>

      <div slot="footer" class="copy-footer">
        <span class="copy-footer__count">
          已选 <b>{{ checkedCount }}</b> 条用例
        </span>
        <div class="copy-footer__actions">
          <el-button @click="cancellCopy">取消</el-button>
          <el-button
            type="primary"
            :loading="copying"
            @click="confirmCopy"
            >确定复制</el-button
          >
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import PageHeader from '../../components/page-header.vue'
import DataCard from '../../components/data-card.vue'
import serviceApi from '../../http/Service'
import testCaseApi from '../../http/TestCase'
import featureApi from '../../http/Feature'

export default {
  name: 'TestCaseManage',
  components: { PageHeader, DataCard },
  data() {
    return {
      service: '',
      serviceList: [],
      serviceName: '',
      featureData: [],
      currentPage: 1,
      totalSize: 0,
      listLoading: false,
      statsLoading: false,
      statics: {
        apiCount: 0,
        apiCoverage: 0,
        uncoverSize: 0,
        featureCount: 0,
        notCoveredApi: [],
      },
      uncoverVisible: false,
      showDialog: false,
      submitting: false,
      caseForm: {},
      showCopyDialog: false,
      copying: false,
      checkAll: false,
      isIndeterminate: false,
      checkedCount: 0,
      copyCase: {},
      filterTag: '',
      filterTagList: [],
      treeData: [],
      featureForm: {},
      rule: {
        testCaseName: [
          { required: true, message: '请输入测试集名称', trigger: 'blur' },
        ],
        description: [
          { required: true, message: '请输入详细描述', trigger: 'blur' },
        ],
        serviceId: [
          { required: true, message: '请选择关联的服务', trigger: 'select' },
        ],
      },
    }
  },
  computed: {
    uncoveredList() {
      return (this.statics && this.statics.notCoveredApi) || []
    },
    coverageValue() {
      return Number(this.statics.apiCoverage || 0)
    },
    coverageText() {
      return `${Math.round(this.coverageValue)}%`
    },
    coverageWidth() {
      const value = Math.min(100, Math.max(0, this.coverageValue))
      return `${value}%`
    },
    coverageTone() {
      if (this.coverageValue >= 90) {
        return 'is-success'
      }
      if (this.coverageValue >= 60) {
        return 'is-warning'
      }
      return 'is-danger'
    },
    treeNodeCount() {
      return this.countAllNodes(this.treeData)
    },
  },
  methods: {
    initialOf(name) {
      return name ? String(name).trim().charAt(0).toUpperCase() : 'T'
    },
    formatNumber(value) {
      return Number(value || 0).toLocaleString()
    },
    methodTone(method) {
      const m = String(method || '').toLowerCase()
      if (m === 'get') return 'get'
      if (m === 'post') return 'post'
      if (m === 'put' || m === 'patch') return 'put'
      if (m === 'delete') return 'delete'
      return 'other'
    },
    countAllNodes(nodes) {
      if (!nodes || !nodes.length) {
        return 0
      }
      return nodes.reduce(
        (total, node) =>
          total + 1 + this.countAllNodes(node.children || []),
        0
      )
    },
    clickApiRow(row) {
      const url = `${window.location.origin}/#/service/resource?apiId=${row.apiId}&serviceId=${row.serviceId}`
      window.open(url, '_blank')
      this.uncoverVisible = false
    },
    treeNodeClick(data) {
      if (!data || !data.featureId) {
        return
      }
      featureApi.getFeatureDetail(data.featureId).then((res) => {
        this.featureForm = res.data || {}
      })
    },
    resetCopyState() {
      this.filterTagList = []
      this.filterTag = ''
      this.copyCase = {}
      this.checkAll = false
      this.isIndeterminate = false
      this.checkedCount = 0
      this.featureForm = {}
      this.treeData = []
    },
    cancellCopy() {
      this.showCopyDialog = false
      this.resetCopyState()
    },
    confirmCopy() {
      const tree = this.$refs.tree
      const array = tree ? tree.getCheckedKeys() : []
      if (!array || array.length === 0) {
        this.$message.warning('请选择需要复制的用例')
        return
      }
      const data = {
        testCaseId: this.copyCase.testCaseId,
        featureIds: array,
      }
      this.copying = true
      featureApi
        .copyCaseFeature(data)
        .then((res) => {
          if (res.data) {
            this.$notify.success('复制成功！')
            this.selectService()
            this.cancellCopy()
            return
          }
          this.$notify.error('复制失败！')
        })
        .finally(() => {
          this.copying = false
        })
    },
    handleClose(tag) {
      this.filterTagList.splice(this.filterTagList.indexOf(tag), 1)
      this.refreshTag()
    },
    confimFilter() {
      const tag = (this.filterTag || '').trim()
      if (!tag) {
        return
      }
      if (this.filterTagList.length >= 5) {
        this.$message.warning('过滤数超过上限')
        return
      }
      if (this.filterTagList.indexOf(tag) !== -1) {
        this.$message.warning('该标签已添加')
        return
      }
      this.filterTagList.push(tag)
      this.filterTag = ''
      this.refreshTag()
    },
    resetTreeCheck() {
      this.checkAll = false
      this.isIndeterminate = false
      this.checkedCount = 0
      this.$nextTick(() => {
        if (this.$refs.tree) {
          this.$refs.tree.setCheckedNodes([])
        }
      })
    },
    refreshTag() {
      if (!this.copyCase || !this.copyCase.testCaseId) {
        return
      }
      if (this.filterTagList.length === 0) {
        featureApi.getFeatureTree(this.copyCase.testCaseId).then((res) => {
          this.treeData = res.data || []
          this.resetTreeCheck()
        })
        return
      }
      const item = {
        tags: this.filterTagList,
        testCaseId: this.copyCase.testCaseId,
      }
      featureApi.filterFeatureByTag(item).then((res) => {
        this.treeData = res.data || []
        this.resetTreeCheck()
      })
    },
    handleCheckChange() {
      const tree = this.$refs.tree
      if (!tree) {
        return
      }
      const keys = tree.getCheckedKeys()
      this.checkedCount = keys.length
      const total = this.treeNodeCount
      if (keys.length === 0) {
        this.checkAll = false
        this.isIndeterminate = false
        return
      }
      if (total > 0 && keys.length >= total) {
        this.checkAll = true
        this.isIndeterminate = false
        return
      }
      this.checkAll = false
      this.isIndeterminate = true
    },
    handleCheckAllChange(val) {
      const tree = this.$refs.tree
      if (!tree) {
        return
      }
      if (val) {
        tree.setCheckedNodes(this.treeData)
        this.isIndeterminate = false
        this.checkedCount = this.countAllNodes(this.treeData)
      } else {
        tree.setCheckedNodes([])
        this.isIndeterminate = false
        this.checkedCount = 0
      }
    },
    startCopy(row) {
      this.resetCopyState()
      this.copyCase = row
      this.showCopyDialog = true
      featureApi.getFeatureTree(row.testCaseId).then((res) => {
        this.treeData = res.data || []
      })
    },
    closeDialog() {
      this.showDialog = false
      this.caseForm = {}
    },
    submit(caseForm) {
      this.$refs[caseForm].validate((valid) => {
        if (!valid) {
          return false
        }
        this.caseForm.serviceId = this.service
        this.submitting = true
        testCaseApi
          .createTestCase(this.caseForm)
          .then((res) => {
            this.closeDialog()
            if (res.data) {
              this.$notify.success('添加测试集成功')
              this.getTestCaseList(1)
              this.getServiceStatic()
              return
            }
            this.$notify.error('添加测试集失败')
          })
          .finally(() => {
            this.submitting = false
          })
      })
    },
    startCreate() {
      this.caseForm = { testCaseName: '', description: '' }
      this.showDialog = true
      this.$nextTick(() => {
        if (this.$refs.caseForm) this.$refs.caseForm.clearValidate()
      })
    },
    getServices() {
      this.serviceList = []
      serviceApi.getServices().then((res) => {
        this.serviceList = res.data || []
        const exists = this.serviceList.some(
          (item) => item.serviceId === this.service
        )
        if (!this.service && this.serviceList.length) {
          this.service = this.serviceList[0].serviceId
        } else if (!exists && this.serviceList.length) {
          this.service = this.serviceList[0].serviceId
        }
        if (this.service) {
          this.selectService()
        }
      })
    },
    selectService() {
      this.$store.commit('UPDATE_SERVICE_ID', this.service)
      const hit = this.serviceList.find(
        (item) => item.serviceId === this.service
      )
      this.serviceName = hit ? hit.serviceName : ''
      this.getTestCaseList(1)
      this.getServiceStatic()
    },
    refreshAll() {
      if (!this.service) {
        return
      }
      this.getTestCaseList(this.currentPage)
      this.getServiceStatic()
    },
    pageChange(page) {
      this.getTestCaseList(page)
    },
    getTestCaseList(page) {
      if (!this.service) {
        this.featureData = []
        this.totalSize = 0
        return
      }
      const reqService = this.service
      this.listLoading = true
      testCaseApi
        .getTestCaseList(this.service, page, 10)
        .then((res) => {
          if (reqService !== this.service) {
            return
          }
          const data = res.data || {}
          this.currentPage = page
          this.totalSize = data.total || 0
          this.featureData = data.data || []
        })
        .finally(() => {
          if (reqService === this.service) {
            this.listLoading = false
          }
        })
    },
    startEdit(row) {
      this.$router.push({
        path: '/feature',
        query: {
          caseId: row.testCaseId,
        },
      })
    },
    startDelete(row) {
      this.$confirm('测试集删除后用例都会删除，确认删除?', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      }).then(() => {
        testCaseApi.deleteTestCase(row.testCaseId).then(() => {
          this.$notify.success('删除测试集成功')
          const nextPage =
            this.featureData.length === 1 && this.currentPage > 1
              ? this.currentPage - 1
              : this.currentPage
          this.getTestCaseList(nextPage)
          this.getServiceStatic()
        })
      }).catch(() => {})
    },
    getServiceStatic() {
      if (!this.service) {
        return
      }
      const reqService = this.service
      this.statsLoading = true
      serviceApi
        .getServiceStatics(this.service)
        .then((res) => {
          if (reqService !== this.service) {
            return
          }
          const data = res.data || {}
          const notCoveredApi = data.notCoveredApi || []
          this.statics = {
            apiCount: data.apiCount || 0,
            apiCoverage: data.apiCoverage || 0,
            featureCount: data.featureCount || 0,
            notCoveredApi,
            uncoverSize: notCoveredApi.length,
          }
        })
        .finally(() => {
          if (reqService === this.service) {
            this.statsLoading = false
          }
        })
    },
  },
  created() {
    this.service = this.$store.state.serviceId
    this.getServices()
  },
}
</script>

<style lang="less" scoped>
.header-service {
  width: 220px;
}

/* ------------------------------------------------------------ 统计指标卡 */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1180px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 118px;
  padding: 16px 18px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
  transition: border-color 0.18s ease;
}

.kpi-card:hover {
  border-color: var(--wd-border-strong);
}

.kpi-card__top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kpi-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--wd-radius-sm);
  font-size: 14px;
  flex-shrink: 0;
}

.kpi-icon.is-brand {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}

.kpi-icon.is-success {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}

.kpi-icon.is-warning {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}

.kpi-icon.is-danger {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}

.kpi-icon.is-purple {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}

.kpi-label {
  font-size: 12.5px;
  color: var(--wd-text-2);
}

.kpi-info {
  margin-left: auto;
  font-size: 13px;
  color: var(--wd-text-3);
  cursor: help;
}

.coverage-tip {
  max-width: 320px;
  font-size: 12px;
  line-height: 1.65;
}

.coverage-tip__line + .coverage-tip__line {
  margin-top: 4px;
}

.coverage-tip__line.is-warn {
  color: var(--wd-warning);
}

.kpi-value {
  font-size: 28px;
  line-height: 1.1;
  font-weight: 600;
  color: var(--wd-text-1);
  letter-spacing: 0.2px;
}

.kpi-value.is-success {
  color: var(--wd-success);
}

.kpi-value.is-warning {
  color: var(--wd-warning);
}

.kpi-value.is-danger {
  color: var(--wd-danger);
}

.kpi-hint {
  margin-top: auto;
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.kpi-hint--tight {
  margin-top: 0;
  line-height: 1.4;
}

.kpi-progress {
  height: 5px;
  margin-top: auto;
  border-radius: 3px;
  background: var(--wd-surface-3);
  overflow: hidden;
}

.kpi-progress > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  transition: width 0.4s ease;
}

.kpi-progress > span.is-success {
  background: var(--wd-success);
}

.kpi-progress > span.is-warning {
  background: var(--wd-warning);
}

.kpi-progress > span.is-danger {
  background: var(--wd-danger);
}

.kpi-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--wd-brand-hover);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    color: var(--wd-brand);
  }

  i {
    font-size: 11px;
  }
}

/* ---------------------------------------------------------- 未覆盖接口弹层 */
.uncover-panel {
  margin: -4px -2px;
}

.uncover-panel__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.uncover-panel__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.uncover-panel__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-size: 11px;
}

.uncover-panel__tip {
  margin: 6px 0 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

.uncover-list {
  max-height: 280px;
  margin-top: 10px;
  overflow-y: auto;
}

.uncover-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: var(--wd-radius-xs);
  cursor: pointer;
  transition: background 0.16s ease;
}

.uncover-item:hover {
  background: var(--wd-overlay-hover);
}

.uncover-item__main {
  flex: 1;
  min-width: 0;
}

.uncover-item__name {
  font-size: 12.5px;
  color: var(--wd-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.uncover-item__path {
  font-size: 11px;
  color: var(--wd-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.uncover-item__go {
  font-size: 12px;
  color: var(--wd-text-3);
}

.uncover-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 0 20px;
  font-size: 12.5px;
  color: var(--wd-text-3);

  i {
    font-size: 28px;
    color: var(--wd-success);
  }
}

/* HTTP 方法徽标 */
.method-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 44px;
  height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.method-chip.is-get {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}

.method-chip.is-post {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}

.method-chip.is-put {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}

.method-chip.is-delete {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}

.method-chip.is-other {
  color: var(--wd-info);
  background: var(--wd-info-soft);
}

/* ---------------------------------------------------------------- 列表卡片 */
.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.card-count {
  font-size: 12px;
  color: var(--wd-text-3);
}

.card-service {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.case-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.case-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 13px;
  font-weight: 600;
}

.case-cell__main {
  min-width: 0;
}

.case-name {
  display: block;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.case-name:hover {
  color: var(--wd-brand-hover);
}

.cell-sub {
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

.danger-link {
  color: var(--wd-danger) !important;
}

.danger-link:hover {
  color: var(--wd-danger-solid) !important;
}

.table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 36px 0 30px;

  i {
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
.case-dialog {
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
  }

  ::v-deep .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--wd-border);
  }
}

.dialog-context {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 8px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-size: 12px;
}

.dialog-context__label {
  color: var(--wd-text-3);
}

.dialog-context__value {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--wd-text-1);
  font-weight: 500;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

/* -------------------------------------------------------------- 复制弹窗 */
.copy-source {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.copy-source__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.copy-source__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.copy-filter {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.copy-filter > .el-input {
  flex: 1;
}

.copy-filter ::v-deep .el-button + .el-button {
  margin-left: 0;
}

.copy-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.copy-tags__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.copy-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
  margin-top: 14px;
}

.copy-panel {
  display: flex;
  flex-direction: column;
  height: 340px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  overflow: hidden;
}

.copy-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 42px;
  padding: 0 12px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
  flex-shrink: 0;
}

.copy-panel__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.copy-panel__count {
  font-size: 11px;
  font-weight: 400;
  color: var(--wd-text-3);
}

.copy-panel__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px;
}

.copy-tree-body {
  padding: 6px;
}

.copy-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  min-height: 120px;
  font-size: 12px;
  color: var(--wd-text-3);

  i {
    font-size: 26px;
    opacity: 0.7;
  }
}

.copy-detail-body {
  padding: 16px;
}

.copy-detail__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.copy-detail__rows {
  margin-top: 12px;
}

.copy-detail__row {
  display: flex;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px dashed var(--wd-border);
  font-size: 12px;
}

.copy-detail__row:last-child {
  border-bottom: none;
}

.copy-detail__label {
  width: 64px;
  flex-shrink: 0;
  color: var(--wd-text-3);
}

.copy-detail__value {
  flex: 1;
  min-width: 0;
  color: var(--wd-text-2);
  word-break: break-word;
}

.tag-item {
  margin: 0 6px 4px 0;
}

.muted {
  color: var(--wd-text-3);
}

.copy-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.copy-footer__count {
  font-size: 12px;
  color: var(--wd-text-3);

  b {
    color: var(--wd-brand-hover);
    font-weight: 600;
  }
}

.copy-footer__actions {
  display: flex;
  gap: 8px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}
</style>
