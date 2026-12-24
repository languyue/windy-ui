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
              @click="goCreateAction"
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
            <el-table-column label="请求配置" min-width="240">
              <template slot-scope="scope">
                <div v-if="scope.row.executeType == 'HTTP'" class="http-cell">
                  <span class="method-chip">{{ methodOf(scope.row) }}</span>
                  <span class="http-cell__url" :title="summaryUrl(scope.row)">{{
                    summaryUrl(scope.row)
                  }}</span>
                  <span v-if="hasScript(scope.row)" class="js-chip">JS</span>
                </div>
                <span v-else class="cell-sub">—</span>
              </template>
            </el-table-column>
            <el-table-column label="描述" min-width="160">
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
            <el-table-column label="操作" width="170" fixed="right">
              <template slot-scope="scope">
                <el-button
                  v-if="scope.row.executeType == 'HTTP'"
                  type="text"
                  size="mini"
                  @click="testActionRow(scope.row)"
                  >测试</el-button
                >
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
      width="780px"
      top="8vh"
      custom-class="pipe-node-dialog"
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
          <action-picker
            ref="actionPicker"
            v-model="nodeForm.executors"
            :actions="pickerActions"
            :loading="actionOptionsLoading"
          />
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
      :visible.sync="showCreateExecuter"
      :before-close="closeDialog"
      width="92%"
      top="5vh"
      custom-class="pipe-action-dialog"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
    >
      <div slot="title" class="action-dialog-title">
        <span
          class="action-dialog-title__icon"
          :class="'tone-' + toneOf(executeType)"
        >
          <i :class="iconOf(executeType)"></i>
        </span>
        <div class="action-dialog-title__main">
          <div class="action-dialog-title__text">{{ title }}</div>
          <div class="action-dialog-title__sub">
            配置节点执行方式、请求参数、结果断言与可选执行脚本
          </div>
        </div>
      </div>
      <el-form
        :model="actionForm"
        ref="actionForm"
        :rules="actionRule"
        size="small"
        label-width="100px"
        class="action-form"
      >
        <section class="action-basic-card">
          <div class="action-basic-grid">
            <el-form-item label="Action 名称" prop="actionName">
              <el-input
                placeholder="请输入 Action 名称"
                maxlength="50"
                v-model="actionForm.actionName"
              />
            </el-form-item>
            <el-form-item label="执行类型" prop="executeType">
              <el-select
                v-model="executeType"
                disabled
                class="execute-type-select"
              >
                <el-option label="HTTP 默认" value="HTTP" />
              </el-select>
            </el-form-item>
          </div>
          <el-form-item label="描述" prop="description">
            <el-input
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 3 }"
              placeholder="描述该节点的用途，便于在编排时识别"
              maxlength="200"
              v-model="actionForm.description"
            />
          </el-form-item>
        </section>
        <HttpAct
          v-if="executeType == 'HTTP'"
          ref="httpAct"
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
      <div slot="footer" class="action-dialog-footer">
        <div class="action-dialog-footer__left">
          <template v-if="executeType == 'HTTP'">
            <el-button
              size="mini"
              icon="el-icon-video-play"
              @click="testCurrentAction"
              >Action 测试</el-button
            >
            <span class="action-dialog-footer__hint"
              >在浏览器内按当前配置直接测试，不经过流水线</span
            >
          </template>
        </div>
        <div class="action-dialog-footer__right">
          <el-button @click="closeDialog" size="mini">取 消</el-button>
          <el-button
            type="primary"
            @click="addAction('actionForm')"
            size="mini"
            >确 定</el-button
          >
        </div>
      </div>
    </el-dialog>
    <!-- Action弹框结束 -->

    <ActionTestDialog
      :visible.sync="showTestDialog"
      :action-name="testActionName"
      :config="testConfig"
      :environments="testEnvironments"
    />
  </div>
</template>
<script>
import ActionApi from '../../http/PipelineAction'
import NodeApi from '../../http/NodeBind'
import HttpAct from './comp/http-action.vue'
import ActionTestDialog from './comp/action-test-dialog.vue'
import ActionPicker from './comp/action-picker.vue'
import ApprovalAct from './comp/approval-action.vue'
import BuildAct from './comp/build-action.vue'
import DeployAct from './comp/deploy-action.vue'
import FeatureAct from './comp/feature-action.vue'
import WaitAct from './comp/wait-action.vue'
import MergeAct from './comp/merge-action.vue'
import { isNotBlank, normalizeMethod } from '../../lib/action-test'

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
  PR_REVIEW: { label: 'PR审核', icon: 'el-icon-s-check', tone: 'purple' },
  PR_MERGE: { label: '合并PR', icon: 'el-icon-finished', tone: 'success' },
}

const FALLBACK_TYPE = {
  label: '未知类型',
  icon: 'el-icon-s-grid',
  tone: 'default',
}

function emptyActionForm() {
  return {
    actionName: '',
    description: '',
    executeType: 'HTTP',
    method: 'POST',
    actionUrl: '',
    bodyType: 'json',
    paramList: [],
    compareResults: [],
    queryUrl: '',
    queryConfig: null,
    loopExpression: null,
    script: '',
    headers: {},
  }
}

export default {
  name: 'PipelineActionManage',
  components: {
    HttpAct,
    ActionTestDialog,
    ActionPicker,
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
      title: '创建 Action',
      isEditAction: false,
      httpSnapshot: null,
      showTestDialog: false,
      testActionName: '',
      testConfig: null,
      testEnvironments: [],

      //----节点参数配置-----
      activeTab: 'node',
      nodeList: [],
      nodeLoading: false,
      showCreateNode: false,
      nodeTitle: '创建节点',
      actionOptions: [],
      actionOptionsLoading: false,
      nodeLinkedActions: [],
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
  computed: {
    // 编辑老节点时，已关联的 Action 可能不在分页列表里，合并后保证展示信息完整
    pickerActions() {
      let list = (this.actionOptions || []).slice()
      let ids = {}
      list.forEach((e) => {
        ids[String(e.actionId)] = true
      })
      ;(this.nodeLinkedActions || []).forEach((e) => {
        if (e && e.actionId !== undefined && !ids[String(e.actionId)]) {
          list.push(e)
          ids[String(e.actionId)] = true
        }
      })
      return list
    },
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
      this.syncTabQuery()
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
    // 将当前页签同步到地址栏，从 Action Studio 返回时可回到同一个页签
    syncTabQuery() {
      if (!this.$route || this.$route.name !== 'PipeAction') {
        return
      }
      const current = this.$route.query && this.$route.query.tab
      if (current === this.activeTab) {
        return
      }
      this.$router
        .replace({
          name: 'PipeAction',
          query: Object.assign({}, this.$route.query, {
            tab: this.activeTab,
          }),
        })
        .catch(() => {})
    },
    methodOf(row) {
      return normalizeMethod(row && row.method)
    },
    hasScript(row) {
      return isNotBlank(row && row.script)
    },
    summaryUrl(row) {
      if (!row) {
        return ''
      }
      if (isNotBlank(row.actionUrl)) {
        return row.actionUrl
      }
      if (isNotBlank(row.script)) {
        return '由脚本提供请求'
      }
      if (isNotBlank(row.queryUrl)) {
        return row.queryUrl
      }
      return '未配置请求地址'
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
      this.nodeLinkedActions = []
      this.getAllActions()
      NodeApi.getNodeActions(row.nodeId).then((res) => {
        let actions = res.data || []
        this.nodeLinkedActions = actions
        this.nodeForm.executors = actions.map((e) => e.actionId)
      })
      this.clearNodeValidate()
      this.resetPickerFilter()
    },
    resetPickerFilter() {
      this.$nextTick(() => {
        if (this.$refs.actionPicker) {
          this.$refs.actionPicker.resetFilter()
        }
      })
    },
    clearNodeValidate() {
      this.$nextTick(() => {
        if (this.$refs.nodeForm) {
          this.$refs.nodeForm.clearValidate()
        }
      })
    },
    notifyParam(notifyData) {
      if (!notifyData) {
        return
      }
      if (this.executeType == 'HTTP') {
        this.httpSnapshot = notifyData
        this.configList = notifyData.paramList || []
        this.compareList = notifyData.compareResults || []
        return
      }
      this.configList = notifyData.paramList || []
      this.compareList = notifyData.compareList || []
    },
    closeNodeDialog() {
      this.isEditNode = false
      this.showCreateNode = false
      this.nodeForm = { nodeName: '', description: '', executors: [] }
      this.nodeLinkedActions = []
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
      this.nodeForm = { nodeName: '', description: '', executors: [] }
      this.nodeLinkedActions = []
      this.getAllActions()
      this.clearNodeValidate()
      this.resetPickerFilter()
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
    // 新增 Action 走独立的 Action Studio 路由页，不在弹框内配置
    goCreateAction() {
      this.$router.push({ name: 'ActionStudio' })
    },
    editAction(row) {
      // HTTP Action 的编辑与新增共用 Action Studio 页面，同标签页跳转
      if (row && row.executeType == 'HTTP') {
        this.$router.push({
          name: 'ActionStudio',
          query: { actionId: row.actionId },
        })
        return
      }
      this.isEditAction = true
      this.title = '编辑 Action'
      ActionApi.getAction(row.actionId)
        .then((res) => {
          const detail = Object.assign({}, row, res.data || {})
          this.actionForm = Object.assign(emptyActionForm(), detail, {
            method: detail.method || 'POST',
            actionUrl: detail.actionUrl || '',
            bodyType: detail.bodyType || 'json',
            paramList: detail.paramList || [],
            compareResults: detail.compareResults || [],
            queryUrl: detail.queryUrl || '',
            queryConfig: detail.queryConfig || null,
            loopExpression: detail.loopExpression || null,
            script: detail.script || '',
            headers: detail.headers || {},
          })
          this.executeType = detail.executeType || 'HTTP'
          this.httpSnapshot = null
          this.showCreateExecuter = true
          this.clearActionValidate()
        })
        .catch(() => {
          this.$notify.error('获取 Action 详情失败')
        })
    },
    testActionRow(row) {
      const detailTask = ActionApi.getAction(row.actionId)
      const envTask = ActionApi.getActionEnvs().catch(() => null)
      Promise.all([detailTask, envTask])
        .then(([res, envRes]) => {
          const detail = Object.assign({}, row, res.data || {})
          const envId =
            (detail.definition && detail.definition.envId) || detail.envId || ''
          const envList =
            (envRes && Array.isArray(envRes.data) && envRes.data) || []
          const env = envList.find((item) => item && item.envId === envId)
          this.testEnvironments = envList
            .filter((item) => item && item.envId)
            .map((item) => ({
              envId: item.envId,
              envName: item.envName || item.envId,
              baseUrl: item.baseUrl || '',
            }))
          const config = Object.assign({}, detail, {
            envId,
            envName: env ? env.envName : '',
          })
          this.openTestDialog(detail.actionName || row.actionName, config)
        })
        .catch(() => {
          this.$notify.error('获取 Action 详情失败')
        })
    },
    testCurrentAction() {
      const snapshot = this.$refs.httpAct
        ? this.$refs.httpAct.buildActionSnapshot()
        : this.httpSnapshot || {}
      const config = Object.assign({}, snapshot, {
        headers: (this.actionForm && this.actionForm.headers) || {},
      })
      this.testEnvironments = []
      this.openTestDialog(this.actionForm && this.actionForm.actionName, config)
    },
    openTestDialog(actionName, config) {
      this.testActionName = actionName || '未命名 Action'
      this.testConfig = config || {}
      this.showTestDialog = true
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
      this.httpSnapshot = null
      this.actionForm = emptyActionForm()
      this.isEditAction = false
      this.executeType = 'HTTP'
    },
    addAction(actionForm) {
      this.$refs[actionForm].validate((valid) => {
        if (!valid) {
          return false
        }
        const data = Object.assign({}, this.actionForm)
        data.executeType = this.executeType
        if (this.executeType == 'HTTP') {
          const snapshot = this.$refs.httpAct
            ? this.$refs.httpAct.buildActionSnapshot()
            : this.httpSnapshot || {}
          Object.assign(data, snapshot || {})
          data.headers = data.headers || {}
          if (!isNotBlank(data.actionUrl) && !isNotBlank(data.script)) {
            this.$message.warning('请填写请求地址，或编写执行脚本')
            return false
          }
        } else {
          const paramList = []
          ;(this.configList || []).forEach((e) => {
            if (!e || !isNotBlank(e.name)) {
              return
            }
            if (this.executeType == 'TEST') {
              e.type = 'select'
            }
            paramList.push(e)
          })
          data.paramList = paramList
          const compareResults = []
          ;(this.compareList || []).forEach((e) => {
            if (e && isNotBlank(e.compareKey) && isNotBlank(e.value)) {
              compareResults.push(e)
            }
          })
          data.compareResults = compareResults
        }
        if (this.isEditAction) {
          ActionApi.updateAction(data).then((res) => {
            if (res.data) {
              this.$notify.success('修改 Action 成功')
              this.closeDialog()
              this.getActions()
            } else {
              this.$notify.error('修改 Action 失败')
            }
          })
          return
        }

        ActionApi.createAction(data).then((res) => {
          if (res.data) {
            this.$notify.success('创建 Action 成功')
            this.closeDialog()
            this.getActions()
          } else {
            this.$notify.error('创建 Action 失败')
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
      this.actionOptionsLoading = true
      const size = 100
      const loaded = []
      const loadPage = (page) => {
        return ActionApi.getActionPage(page, size, '').then((res) => {
          let list = res.data || []
          list.forEach((e) => {
            loaded.push(e)
          })
          let total = res.total || 0
          if (list.length && loaded.length < total) {
            return loadPage(page + 1)
          }
          return loaded
        })
      }
      loadPage(1)
        .then((list) => {
          this.actionOptions = list
        })
        .catch(() => {
          this.actionOptions = []
        })
        .finally(() => {
          this.actionOptionsLoading = false
        })
    },
  },
  created() {
    const tab = this.$route && this.$route.query && this.$route.query.tab
    if (tab === 'execute' || tab === 'node') {
      this.activeTab = tab
    }
    this.getActions()
    this.getNodes()
    this.$nextTick(() => {
      const table =
        this.activeTab == 'execute' ? this.$refs.actionTable : this.$refs.nodeTable
      if (table && table.doLayout) {
        table.doLayout()
      }
    })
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

/* HTTP 配置摘要 */
.http-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.method-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.3px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.http-cell__url {
  min-width: 0;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.js-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}

/* Action 弹窗标题与底部 */
.action-dialog-title {
  display: flex;
  align-items: center;
  gap: 10px;
}
.action-dialog-title__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  font-size: 15px;
}
.action-dialog-title__main {
  min-width: 0;
}
.action-dialog-title__text {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
  line-height: 1.3;
}
.action-dialog-title__sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.action-basic-card {
  padding: 14px 16px 2px;
  margin-bottom: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.action-basic-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr);
  gap: 0 18px;
}
.action-form ::v-deep .el-form-item {
  margin-bottom: 12px;
}
.execute-type-select {
  width: 100%;
}
.action-dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.action-dialog-footer__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.action-dialog-footer__hint {
  overflow: hidden;
  font-size: 11px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.action-dialog-footer__right {
  flex: none;
  display: flex;
  align-items: center;
}

/* 节点弹窗：Action 选择区较高，限制宽度并内部滚动，小屏不溢出 */
::v-deep .pipe-node-dialog {
  max-width: 92vw;
  border-radius: var(--wd-radius);
  overflow: hidden;
}
::v-deep .pipe-node-dialog .el-dialog__header {
  padding: 14px 20px;
  border-bottom: 1px solid var(--wd-border);
}
::v-deep .pipe-node-dialog .el-dialog__body {
  max-height: 72vh;
  padding: 16px 20px 8px;
  overflow-y: auto;
}
::v-deep .pipe-node-dialog .el-dialog__footer {
  padding: 12px 20px;
  border-top: 1px solid var(--wd-border);
}

/* Action 编辑弹窗：内容较多，限制宽度并内部滚动，小屏不溢出 */
::v-deep .pipe-action-dialog {
  max-width: 920px;
  border-radius: var(--wd-radius);
  overflow: hidden;
}
::v-deep .pipe-action-dialog .el-dialog__header {
  padding: 14px 20px;
  border-bottom: 1px solid var(--wd-border);
}
::v-deep .pipe-action-dialog .el-dialog__body {
  max-height: 70vh;
  padding: 16px 20px;
  overflow-y: auto;
  background: var(--wd-bg);
}
::v-deep .pipe-action-dialog .el-dialog__footer {
  padding: 12px 20px;
  border-top: 1px solid var(--wd-border);
}
</style>
