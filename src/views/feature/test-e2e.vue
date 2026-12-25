<template>
  <div class="page e2e-page">
    <page-header
      title="端到端测试"
      description="管理端到端场景测试集，验证跨服务的完整业务链路"
    >
      <template #actions>
        <el-button icon="el-icon-refresh" @click="refreshAll">刷新</el-button>
        <el-button
          type="primary"
          icon="el-icon-plus"
          @click="startCreate"
          >新增端到端测试</el-button
        >
      </template>
    </page-header>

    <!-- 与服务测试集的区别说明 -->
    <div class="diff-card">
      <div class="diff-card__head">
        <span class="diff-card__badge">
          <i class="el-icon-guide"></i>
        </span>
        <div class="diff-card__titles">
          <div class="diff-card__title">端到端测试集与服务测试集的区别</div>
          <div class="diff-card__sub">
            服务测试集围绕单个应用做功能验证；端到端测试集跨应用编排，按业务流程验证完整链路
          </div>
        </div>
      </div>
      <div class="diff-table">
        <div class="diff-row is-head">
          <span class="diff-cell is-dim">对比维度</span>
          <span class="diff-cell">服务测试集</span>
          <span class="diff-cell is-e2e">端到端测试集</span>
        </div>
        <div class="diff-row">
          <span class="diff-cell is-dim">覆盖范围</span>
          <span class="diff-cell">仅限当前应用</span>
          <span class="diff-cell is-e2e"
            >无应用限制，可按业务流程覆盖 Windy 域内所有应用</span
          >
        </div>
        <div class="diff-row">
          <span class="diff-cell is-dim">可引用模版</span>
          <span class="diff-cell">默认只能引用当前服务的模版</span>
          <span class="diff-cell is-e2e"
            >可获取 Windy 域内所有应用的模版</span
          >
        </div>
        <div class="diff-row">
          <span class="diff-cell is-dim">验证目标</span>
          <span class="diff-cell">只保证当前服务的功能</span>
          <span class="diff-cell is-e2e">保证端到端的业务流程</span>
        </div>
      </div>
    </div>

    <data-card flush class="e2e-card">
      <template #header>
        <span class="card-title">端到端测试集</span>
        <span class="card-count">共 {{ totalSize }} 个</span>
      </template>
      <template #actions>
        <span class="card-badge">
          <i class="el-icon-guide"></i>
          端到端场景
        </span>
      </template>

      <el-table
        v-loading="listLoading"
        :data="featureData"
        :height="$tableHeight"
        size="mini"
        style="width: 100%"
      >
        <el-table-column label="测试名称" min-width="220">
          <template slot-scope="scope">
            <div class="case-cell">
              <span class="case-badge">
                <i class="el-icon-guide"></i>
              </span>
              <div class="case-cell__main">
                <a
                  class="case-name"
                  :title="scope.row.testCaseName || ''"
                  @click="startEdit(scope.row)"
                  >{{ scope.row.testCaseName || '-' }}</a
                >
                <div class="cell-sub">端到端测试集</div>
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
            <i class="el-icon-guide"></i>
            <p class="table-empty__title">还没有端到端测试集</p>
            <p class="table-empty__desc">
              创建测试集后，可编排跨服务的端到端验证链路
            </p>
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              @click="startCreate"
              >新增端到端测试</el-button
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

    <!-- 创建端到端测试 -->
    <el-dialog
      title="新建端到端测试"
      class="e2e-dialog"
      :visible.sync="showDialog"
      width="520px"
      append-to-body
      :close-on-click-modal="false"
      @close="closeDialog"
    >
      <el-form
        :model="caseForm"
        ref="caseForm"
        :rules="rule"
        label-position="top"
        size="small"
        @submit.native.prevent
      >
        <el-form-item label="测试名称" prop="testCaseName">
          <el-input
            v-model="caseForm.testCaseName"
            maxlength="60"
            show-word-limit
            placeholder="请输入端到端测试名称"
            @keyup.enter.native="submit('caseForm')"
          ></el-input>
        </el-form-item>
        <el-form-item label="测试描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 4, maxRows: 8 }"
            maxlength="200"
            show-word-limit
            v-model="caseForm.description"
            placeholder="描述端到端链路覆盖的业务场景与验证目标"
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
      class="e2e-dialog copy-dialog"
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
import testCaseApi from '../../http/TestCase'
import featureApi from '../../http/Feature'

export default {
  name: 'TestE2EManage',
  components: { PageHeader, DataCard },
  data() {
    return {
      featureData: [],
      currentPage: 1,
      totalSize: 0,
      listLoading: false,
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
          { required: true, message: '请输入端到端测试名称', trigger: 'blur' },
        ],
        description: [
          { required: true, message: '请输入详细描述', trigger: 'blur' },
        ],
      },
    }
  },
  computed: {
    treeNodeCount() {
      return this.countAllNodes(this.treeData)
    },
  },
  methods: {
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
            this.getTestCaseList(this.currentPage)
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
        this.caseForm.caseType = 2
        this.submitting = true
        testCaseApi
          .createTestCase(this.caseForm)
          .then((res) => {
            this.closeDialog()
            if (res.data) {
              this.$notify.success('添加测试集成功')
              this.getTestCaseList(1)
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
    refreshAll() {
      this.getTestCaseList(this.currentPage)
    },
    pageChange(page) {
      this.getTestCaseList(page)
    },
    getTestCaseList(page) {
      this.listLoading = true
      testCaseApi
        .getE2EPage(page, 10)
        .then((res) => {
          const data = res.data || {}
          this.currentPage = page
          this.totalSize = data.total || 0
          this.featureData = data.data || []
        })
        .finally(() => {
          this.listLoading = false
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
        })
      }).catch(() => {})
    },
  },
  created() {
    this.getTestCaseList(1)
  },
}
</script>

<style lang="less" scoped>
/* ------------------------------------------------------ 与服务测试集区别说明 */
.diff-card {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
  overflow: hidden;
}

.diff-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--wd-border);
  background: linear-gradient(90deg, var(--wd-brand-soft), transparent 72%);
}

.diff-card__badge {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 16px;
}

.diff-card__titles {
  min-width: 0;
}

.diff-card__title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.diff-card__sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.diff-table {
  display: flex;
  flex-direction: column;
}

.diff-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) minmax(0, 1.35fr);
  gap: 0 16px;
  padding: 8px 18px;
  font-size: 12.5px;
  line-height: 1.55;

  & + .diff-row {
    border-top: 1px dashed var(--wd-border);
  }

  &.is-head {
    padding: 6px 18px;
    background: var(--wd-surface-2);
    font-size: 11.5px;
    font-weight: 600;
  }
}

.diff-cell {
  min-width: 0;
  color: var(--wd-text-2);

  &.is-dim {
    color: var(--wd-text-3);
  }
}

.diff-row.is-head .diff-cell.is-e2e {
  color: var(--wd-brand-hover);
}

.diff-row:not(.is-head) .diff-cell.is-e2e {
  color: var(--wd-text-1);
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.card-count {
  font-size: 12px;
  color: var(--wd-text-3);
}

.card-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 11px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 12px;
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
  background: var(--wd-purple-soft);
  color: var(--wd-purple);
  font-size: 14px;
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
.e2e-dialog {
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
