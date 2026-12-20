<template>
  <div class="content">
    <el-tabs v-model="activeTab" class="wd-tabs" @tab-click="onTabClick">
      <!-- 流水线节点 -->
      <el-tab-pane name="node">
        <span slot="label"><i class="el-icon-coin"></i> 流水线节点</span>
        <div class="panel-card">
          <div class="panel-card__toolbar">
            <div class="panel-card__heading">
              <span class="panel-card__title">节点列表</span>
              <span class="panel-card__count">共 {{ nodeTotalSize }} 个</span>
            </div>
            <div class="spacer"></div>
            <el-input
              v-model="queryNodeName"
              size="mini"
              clearable
              prefix-icon="el-icon-search"
              placeholder="请输入节点名称"
              class="toolbar-input"
              @keyup.enter.native="startQueryNode"
              @clear="startQueryNode"
            ></el-input>
            <el-button size="mini" @click="startQueryNode">查询</el-button>
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              @click="createNode"
              >新增节点</el-button
            >
          </div>

          <el-table
            ref="nodeTable"
            v-loading="nodeLoading"
            :data="nodeList"
            :height="$tableHeight"
            size="mini"
            style="width: 100%"
            empty-text="暂无节点，点击右上角「新增节点」创建"
          >
            <el-table-column label="节点名称" min-width="200">
              <template slot-scope="scope">
                <div class="node-cell">
                  <span class="cell-icon"><i class="el-icon-coin"></i></span>
                  <span class="node-cell__name" :title="scope.row.nodeName">{{
                    scope.row.nodeName
                  }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="描述" min-width="280">
              <template slot-scope="scope">
                <span :class="{ 'cell-sub': !scope.row.description }">{{
                  scope.row.description || '暂无描述'
                }}</span>
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="170">
              <template slot-scope="scope">
                <span class="cell-sub">{{
                  scope.row.createTime | dateFormat
                }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120" fixed="right">
              <template slot-scope="scope">
                <el-button
                  type="text"
                  size="mini"
                  @click="editNode(scope.row)"
                  >编辑</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  class="danger-btn"
                  @click="removeNode(scope.row)"
                  >删除</el-button
                >
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination">
            <el-pagination
              hide-on-single-page
              layout="prev, pager, next"
              :current-page="currentNodePage"
              :total="nodeTotalSize"
              @current-change="changeNodePage"
            ></el-pagination>
          </div>
        </div>
      </el-tab-pane>

      <!-- 执行 Action -->
      <el-tab-pane name="execute">
        <span slot="label"><i class="el-icon-cpu"></i> 执行 Action</span>
        <div class="panel-card">
          <div class="panel-card__toolbar">
            <div class="panel-card__heading">
              <span class="panel-card__title">Action 列表</span>
              <span class="panel-card__count">共 {{ totalSize }} 条</span>
            </div>
            <div class="spacer"></div>
            <el-input
              v-model="queryName"
              size="mini"
              clearable
              prefix-icon="el-icon-search"
              placeholder="请输入 Action 名称"
              class="toolbar-input"
              @keyup.enter.native="startQuery"
              @clear="startQuery"
            ></el-input>
            <el-button size="mini" @click="startQuery">查询</el-button>
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              @click="createTemplet"
              >新增 Action</el-button
            >
          </div>

          <el-table
            ref="actionTable"
            v-loading="actionLoading"
            :data="actionList"
            :height="$tableHeight"
            size="mini"
            style="width: 100%"
            empty-text="暂无 Action，点击右上角「新增 Action」创建"
          >
            <el-table-column label="Action 名称" min-width="200">
              <template slot-scope="scope">
                <div class="node-cell">
                  <span
                    class="cell-icon"
                    :class="'tone-' + toneOf(scope.row.executeType)"
                  >
                    <i :class="iconOf(scope.row.executeType)"></i>
                  </span>
                  <span
                    class="node-cell__name"
                    :title="scope.row.actionName"
                    >{{ scope.row.actionName }}</span
                  >
                </div>
              </template>
            </el-table-column>
            <el-table-column label="类型" width="130">
              <template slot-scope="scope">
                <span
                  class="type-tag"
                  :class="'tone-' + toneOf(scope.row.executeType)"
                  >{{ typeLabel(scope.row.executeType) }}</span
                >
              </template>
            </el-table-column>
            <el-table-column label="描述" min-width="220">
              <template slot-scope="scope">
                <span :class="{ 'cell-sub': !scope.row.description }">{{
                  scope.row.description || '暂无描述'
                }}</span>
              </template>
            </el-table-column>
            <el-table-column label="更新时间" width="170">
              <template slot-scope="scope">
                <span class="cell-sub">{{
                  scope.row.updateTime | dateFormat
                }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120" fixed="right">
              <template slot-scope="scope">
                <el-button
                  type="text"
                  size="mini"
                  @click="editAction(scope.row)"
                  >编辑</el-button
                >
                <el-button
                  v-if="scope.row.executeType == 'HTTP'"
                  type="text"
                  size="mini"
                  class="danger-btn"
                  @click="removeAction(scope.row)"
                  >删除</el-button
                >
              </template>
            </el-table-column>
          </el-table>

          <div class="pagination">
            <el-pagination
              hide-on-single-page
              layout="prev, pager, next"
              :current-page="currentPage"
              :total="totalSize"
              @current-change="changePage"
            ></el-pagination>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 节点弹框开始 -->
    <el-dialog
      :title="nodeTitle"
      :visible.sync="showCreateNode"
      width="520px"
      top="12vh"
      :close-on-click-modal="false"
      :before-close="closeNodeDialog"
    >
      <el-form
        :model="nodeForm"
        ref="nodeForm"
        :rules="nodeRule"
        size="small"
        label-width="96px"
      >
        <el-form-item label="节点名称" prop="nodeName">
          <el-input
            placeholder="请输入节点名称"
            maxlength="50"
            v-model="nodeForm.nodeName"
          />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="请输入节点描述"
            maxlength="200"
            v-model="nodeForm.description"
          />
        </el-form-item>
        <el-form-item label="关联 Action" prop="executors">
          <el-select
            v-model="nodeForm.executors"
            style="width: 100%"
            multiple
            filterable
            clearable
            placeholder="请选择关联的 Action"
          >
            <el-option
              v-for="item in executeList"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            >
            </el-option>
          </el-select>
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button @click="closeNodeDialog" size="mini">取 消</el-button>
        <el-button type="primary" @click="addNode('nodeForm')" size="mini"
          >确 定</el-button
        >
      </span>
    </el-dialog>
    <!-- 节点弹框结束 -->

    <!-- Action弹框开始 -->
    <el-dialog
      :title="title"
      :visible.sync="showCreateExecuter"
      :before-close="closeDialog"
      width="80%"
      top="6vh"
      custom-class="pipe-action-dialog"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
    >
      <el-form
        :model="actionForm"
        ref="actionForm"
        :rules="actionRule"
        size="small"
        label-width="150px"
      >
        <el-form-item label="Action名称" prop="actionName">
          <el-input
            placeholder="请输入Action名称"
            v-model="actionForm.actionName"
          />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="请输入Action描述"
            v-model="actionForm.description"
          />
        </el-form-item>
        <el-form-item label="执行类型" prop="executeType">
          <el-radio-group v-model="executeType" @change="chooseExecuteType">
            <el-radio label="HTTP" :disabled="isEditAction">默认</el-radio>
            <el-radio label="BUILD" disabled>构建</el-radio>
            <el-radio label="ARTIFACT" disabled>制品上传</el-radio>
            <el-radio label="WAIT" disabled>等待</el-radio>
            <el-radio label="DEPLOY" disabled>部署</el-radio>
            <el-radio label="TEST" disabled>用例测试</el-radio>
            <el-radio label="APPROVAL" disabled>人工卡点</el-radio>
            <el-radio label="MERGE" disabled>合并master</el-radio>
          </el-radio-group>
        </el-form-item>
        <HttpAct
          v-if="executeType == 'HTTP'"
          :form="actionForm"
          @notifyParam="notifyParam"
        />
        <ApprovalAct
          v-if="executeType == 'APPROVAL'"
          :form="actionForm"
          @notifyParam="notifyParam"
        />
        <BuildAct
          v-if="executeType == 'BUILD'"
          :form="actionForm"
          @notifyParam="notifyParam"
        />
        <DeployAct
          v-if="executeType == 'DEPLOY'"
          :form="actionForm"
          @notifyParam="notifyParam"
        />
        <FeatureAct
          v-if="executeType == 'TEST'"
          :form="actionForm"
          @notifyParam="notifyParam"
        />
        <WaitAct
          v-if="executeType == 'WAIT'"
          :form="actionForm"
          @notifyParam="notifyParam"
        />
        <MergeAct
          v-if="executeType == 'MERGE'"
          :form="actionForm"
          @notifyParam="notifyParam"
        />
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button @click="closeDialog" size="mini">取 消</el-button>
        <el-button type="primary" @click="addAction('actionForm')" size="mini"
          >确 定</el-button
        >
      </span>
    </el-dialog>
    <!-- Action弹框结束 -->
  </div>
</template>
<script>
import ActionApi from '../../http/PipelineAction'
import NodeApi from '../../http/NodeBind'
import HttpAct from './comp/http-action.vue'
import ApprovalAct from './comp/approval-action.vue'
import BuildAct from './comp/build-action.vue'
import DeployAct from './comp/deploy-action.vue'
import FeatureAct from './comp/feature-action.vue'
import WaitAct from './comp/wait-action.vue'
import MergeAct from './comp/merge-action.vue'

// Action 类型展示元信息：与节点抽屉的步骤图标保持一致
const EXECUTE_TYPE_META = {
  HTTP: { label: 'HTTP 默认', icon: 'el-icon-connection', tone: 'purple' },
  BUILD: { label: '构建', icon: 'el-icon-s-operation', tone: 'brand' },
  ARTIFACT: { label: '制品上传', icon: 'el-icon-upload', tone: 'cyan' },
  WAIT: { label: '等待', icon: 'el-icon-timer', tone: 'warning' },
  DEPLOY: { label: '部署', icon: 'el-icon-upload2', tone: 'success' },
  TEST: { label: '用例测试', icon: 'el-icon-s-claim', tone: 'cyan' },
  APPROVAL: { label: '人工卡点', icon: 'el-icon-user', tone: 'info' },
  MERGE: { label: '合并 master', icon: 'el-icon-share', tone: 'brand' },
}

const FALLBACK_TYPE = {
  label: '未知类型',
  icon: 'el-icon-s-grid',
  tone: 'default',
}

export default {
  name: 'PipelineActionManage',
  components: {
    HttpAct,
    ApprovalAct,
    BuildAct,
    DeployAct,
    FeatureAct,
    WaitAct,
    MergeAct,
  },
  data() {
    return {
      queryName: '',
      actionList: [],
      actionLoading: false,
      showCreateExecuter: false,
      actionForm: {},
      currentPage: 1,
      totalSize: 0,
      title: '创建Action',
      isEditAction: false,

      //----节点参数配置-----
      activeTab: 'node',
      nodeList: [],
      nodeLoading: false,
      showCreateNode: false,
      nodeTitle: '创建节点',
      executeList: [],
      nodeForm: {},
      selectActions: [],
      currentNodePage: 1,
      nodeTotalSize: 0,
      queryNodeName: '',
      isEditNode: false,
      executeType: 'HTTP',
      configList: [],
      compareList: [],
      nodeRule: {
        nodeName: [
          { required: true, message: '请输入节点名称', trigger: 'blur' },
        ],
        executors: [
          { required: true, message: '请选择Action', trigger: 'change' },
        ],
      },
      actionRule: {
        actionName: [
          { required: true, message: '请输入Action名称', trigger: 'blur' },
        ],
        executeType: [
          { required: true, message: '请选择执行类型', trigger: 'blur' },
        ],
      },
    }
  },
  methods: {
    executeMeta(executeType) {
      return (
        EXECUTE_TYPE_META[String(executeType || '').toUpperCase()] ||
        FALLBACK_TYPE
      )
    },
    typeLabel(executeType) {
      return this.executeMeta(executeType).label
    },
    iconOf(executeType) {
      return this.executeMeta(executeType).icon
    },
    toneOf(executeType) {
      return this.executeMeta(executeType).tone
    },
    onTabClick() {
      this.$nextTick(() => {
        let table =
          this.activeTab == 'execute'
            ? this.$refs.actionTable
            : this.$refs.nodeTable
        if (table && table.doLayout) {
          table.doLayout()
        }
      })
    },
    chooseExecuteType() {
      this.configList = []
      this.compareList = []
    },
    startQueryNode() {
      this.currentNodePage = 1
      this.getNodes()
    },
    editNode(row) {
      this.isEditNode = true
      this.nodeTitle = '编辑节点'
      this.showCreateNode = true
      this.nodeForm = Object.assign({}, row, { executors: [] })
      this.getAllActions()
      NodeApi.getNodeActions(row.nodeId).then((res) => {
        let actions = res.data || []
        this.nodeForm.executors = actions.map((e) => e.actionId)
      })
      this.clearNodeValidate()
    },
    clearNodeValidate() {
      this.$nextTick(() => {
        if (this.$refs.nodeForm) {
          this.$refs.nodeForm.clearValidate()
        }
      })
    },
    notifyParam(notifyData) {
      this.configList = notifyData.paramList
      this.compareList = notifyData.compareList
    },
    closeNodeDialog() {
      this.isEditNode = false
      this.showCreateNode = false
      this.nodeForm = { executors: [] }
      this.selectActions = []
    },
    removeNode(row) {
      this.$confirm(`确认删除节点【${row.nodeName}】？`, '删除节点', {
        type: 'warning',
      })
        .then(() => {
          NodeApi.deleteNode(row.nodeId).then((res) => {
            if (res.data) {
              this.$notify.success('删除节点成功')
              this.getNodes()
            } else {
              this.$notify.error('删除节点失败')
            }
          })
        })
        .catch(() => {})
    },
    changeNodePage(page) {
      this.currentNodePage = page
      this.getNodes()
    },
    createNode() {
      this.nodeTitle = '创建节点'
      this.showCreateNode = true
      this.nodeForm = { executors: [] }
      this.getAllActions()
      this.clearNodeValidate()
    },
    addNode(nodeForm) {
      this.$refs[nodeForm].validate((valid) => {
        if (!valid) {
          return false
        }

        if (this.isEditNode) {
          NodeApi.updateNode(this.nodeForm).then((res) => {
            if (res.data) {
              this.$notify.success('修改节点成功')
              this.getNodes()
              this.closeNodeDialog()
            } else {
              this.$notify.error('修改节点失败')
            }
          })
          return
        }
        NodeApi.createNode(this.nodeForm).then((res) => {
          if (res.data) {
            this.$notify.success('添加节点成功')
            this.getNodes()
            this.closeNodeDialog()
          } else {
            this.$notify.error('添加节点失败')
          }
        })
      })
    },
    getNodes() {
      this.nodeLoading = true
      NodeApi.getNodePage(this.currentNodePage, 10, this.queryNodeName)
        .then((res) => {
          this.nodeTotalSize = res.total || 0
          this.nodeList = res.data || []
        })
        .catch(() => {
          this.nodeList = []
          this.nodeTotalSize = 0
        })
        .finally(() => {
          this.nodeLoading = false
        })
    },
    //-----节点方法结束------
    startQuery() {
      this.currentPage = 1
      this.getActions()
    },
    changePage(page) {
      this.currentPage = page
      this.getActions()
    },
    createTemplet() {
      this.showCreateExecuter = true
      this.title = '创建Action'
      this.actionForm = { executeType: 'HTTP' }
      this.executeType = 'HTTP'
      this.clearActionValidate()
    },
    editAction(row) {
      this.isEditAction = true
      this.title = '编辑Action'
      this.showCreateExecuter = true
      this.actionForm = Object.assign({}, row)
      this.executeType = row.executeType
      this.clearActionValidate()
    },
    clearActionValidate() {
      this.$nextTick(() => {
        if (this.$refs.actionForm) {
          this.$refs.actionForm.clearValidate()
        }
      })
    },
    removeAction(row) {
      this.$confirm(`确认删除Action【${row.actionName}】？`, '删除Action', {
        type: 'warning',
      })
        .then(() => {
          ActionApi.deleteAction(row.actionId).then((res) => {
            if (res.data) {
              this.$notify.success('删除Action成功')
              this.getActions()
            } else {
              this.$notify.error('删除Action失败')
            }
          })
        })
        .catch(() => {})
    },
    closeDialog() {
      this.showCreateExecuter = false
      this.configList = []
      this.compareList = []
      this.actionForm = {}
      this.isEditAction = false
      this.executeType = 'HTTP'
    },
    addAction(actionForm) {
      this.$refs[actionForm].validate((valid) => {
        if (!valid) {
          return false
        }
        let data = this.actionForm
        data.paramList = []
        this.configList.forEach((e) => {
          if (this.executeType == 'TEST') {
            e.type = 'select'
          }

          if (e.description && e.name) {
            data.paramList.push(e)
          }
        })
        data.compareResults = []
        this.compareList.forEach((e) => {
          if (e.value && e.compareKey) {
            data.compareResults.push(e)
          }
        })
        data.executeType = this.executeType
        if (this.isEditAction) {
          ActionApi.updateAction(data).then((res) => {
            if (res.data) {
              this.$notify.success('修改Action成功')
              this.closeDialog()
              this.getActions()
            } else {
              this.$notify.error('修改Action失败')
            }
          })
          return
        }

        ActionApi.createAction(data).then((res) => {
          if (res.data) {
            this.$notify.success('创建Action成功')
            this.closeDialog()
            this.getActions()
          } else {
            this.$notify.error('创建Action失败')
          }
        })
      })
    },
    getActions() {
      this.actionLoading = true
      ActionApi.getActionPage(this.currentPage, 10, this.queryName)
        .then((res) => {
          this.totalSize = res.total || 0
          this.actionList = res.data || []
        })
        .catch(() => {
          this.actionList = []
          this.totalSize = 0
        })
        .finally(() => {
          this.actionLoading = false
        })
    },
    getAllActions() {
      ActionApi.getActionPage(1, 100, '')
        .then((res) => {
          this.executeList = []
          let list = res.data || []
          list.forEach((e) => {
            this.executeList.push({ label: e.actionName, value: e.actionId })
          })
        })
        .catch(() => {
          this.executeList = []
        })
    },
  },
  created() {
    this.getActions()
    this.getNodes()
  },
}
</script>
<style scoped>
.content {
  padding: 12px;
}

/* 顶部页签：与制品库 / 流水线模版页保持一致 */
.wd-tabs ::v-deep .el-tabs__header {
  margin-bottom: 12px;
}
.wd-tabs ::v-deep .el-tabs__item {
  height: 40px;
  line-height: 40px;
  font-size: 13.5px;

  i {
    margin-right: 5px;
    font-size: 14px;
  }
}

/* 列表卡片 */
.panel-card {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.panel-card__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
}
.panel-card__heading {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.panel-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.panel-card__count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.toolbar-input {
  width: 220px;
}
.spacer {
  flex: 1;
}
/* 表头加深一档，与内容区分开 */
.panel-card ::v-deep .el-table th.el-table__cell {
  background: var(--wd-surface-3);
}
/* 固定列表头补丁块与表头同色，避免右上角露出浅一档的色块 */
.panel-card ::v-deep .el-table__fixed-right-patch {
  background: var(--wd-surface-3);
}
/* 卡片底色是 surface，固定列（操作列）同步用 surface，否则会露出页面底色 */
.panel-card ::v-deep .el-table__fixed-body-wrapper .el-table__body td.el-table__cell,
.panel-card ::v-deep .el-table__fixed-right .el-table__fixed-body-wrapper .el-table__body td.el-table__cell {
  background-color: var(--wd-surface);
}
.pagination {
  padding: 8px 16px 12px;
  text-align: right;
}

/* 表格单元 */
.node-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.node-cell__name {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cell-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: var(--wd-radius-xs);
  font-size: 13px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.cell-sub {
  font-size: 11px;
  color: var(--wd-text-3);
}
.type-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 10px;
  font-size: 11px;
  line-height: 20px;
  white-space: nowrap;
}
.danger-btn {
  color: var(--wd-danger);

  &:hover,
  &:focus {
    color: var(--wd-danger);
    opacity: 0.75;
  }
}

/* Action 类型配色：与节点抽屉的步骤色调一致 */
.tone-brand {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.tone-success {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}
.tone-cyan {
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
}
.tone-purple {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.tone-warning {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}
.tone-info {
  color: var(--wd-info);
  background: var(--wd-info-soft);
}
.tone-default {
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
}

/* Action 编辑弹窗：内容较多，限制宽度并内部滚动，小屏不溢出 */
::v-deep .pipe-action-dialog {
  max-width: 880px;
}
::v-deep .pipe-action-dialog .el-dialog__body {
  max-height: 68vh;
  overflow-y: auto;
}
</style>
