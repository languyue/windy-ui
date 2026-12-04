<template>
  <el-drawer
    :visible="visible"
    :title="isEdit ? '编辑流水线模版' : '新建流水线模版'"
    size="92%"
    :wrapper-closable="false"
    @close="close"
  >
    <div v-loading="loading" class="editor-body">
      <div class="meta-card">
        <div class="meta-field name-field">
          <label class="meta-label">模版名称<i class="required">*</i></label>
          <el-input
            v-model="form.templateName"
            :disabled="form.builtIn == 1"
            placeholder="如：标准预发发布"
          ></el-input>
        </div>
        <div class="meta-field stage-field">
          <label class="meta-label">适用阶段</label>
          <el-select v-model="form.stage">
            <el-option
              v-for="item in stageOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            ></el-option>
          </el-select>
        </div>
        <div class="meta-field desc-field">
          <label class="meta-label">模版说明</label>
          <el-input v-model="form.description" placeholder="选填"></el-input>
        </div>
        <div class="meta-stats">
          <el-tag v-if="form.builtIn == 1" size="mini" type="warning"
            >内置模版</el-tag
          >
          <div class="stat">
            <span class="stat-num">{{ stages.length }}</span>
            <span class="stat-label">阶段</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat">
            <span class="stat-num">{{ totalGroups }}</span>
            <span class="stat-label">节点</span>
          </div>
          <div class="stat-divider"></div>
          <div class="stat">
            <span class="stat-num">{{ totalNodes }}</span>
            <span class="stat-label">执行器</span>
          </div>
        </div>
      </div>

      <div class="editor-main">
        <div class="panel stage-panel">
          <div class="panel-header">
            <span class="panel-title">阶段</span>
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              plain
              @click="addStage"
              >新增阶段</el-button
            >
          </div>
          <div class="panel-body">
            <div v-if="!stages.length" class="empty-tip">
              <i class="el-icon-connection empty-icon"></i>
              <p>还没有阶段</p>
              <p class="empty-sub">点击「新增阶段」开始编排</p>
            </div>
            <div
              v-for="(stage, index) in stages"
              :key="stage.stageId"
              class="stage-item"
              :class="{ active: index == currentIndex }"
              @click="selectStage(index)"
            >
              <span class="stage-index">{{ index + 1 }}</span>
              <div class="stage-info">
                <div
                  v-if="editingStageNameIndex != index"
                  class="stage-name"
                  @click.stop="startEditStageName(index)"
                >
                  {{ stage.stageName || '未命名阶段' }}
                  <i class="el-icon-edit stage-edit"></i>
                </div>
                <el-input
                  v-else
                  :ref="'stageNameInput' + index"
                  v-model="stageNameDraft"
                  size="mini"
                  class="stage-name-input"
                  @click.stop
                  @keyup.enter.native="confirmStageName(index)"
                  @keyup.esc.native="cancelStageName"
                  @blur="confirmStageName(index)"
                ></el-input>
                <div class="stage-sub">
                  <span
                    v-for="name in stageTypeNames(stage).slice(0, 2)"
                    :key="name"
                    class="type-chip"
                    >{{ name }}</span
                  >
                  <span
                    v-if="stageTypeNames(stage).length > 2"
                    class="type-chip more"
                    >+{{ stageTypeNames(stage).length - 2 }}</span
                  >
                  <span v-if="!stageTypeNames(stage).length" class="type-empty"
                    >未添加节点</span
                  >
                  <span class="node-count"
                    >{{ stageExecutorCount(stage) }} 个执行器</span
                  >
                </div>
              </div>
              <div class="stage-ops" v-show="editingStageNameIndex != index" @click.stop>
                <i
                  class="el-icon-top op"
                  :class="{ disabled: index == 0 }"
                  @click="moveStage(index, -1)"
                ></i>
                <i
                  class="el-icon-bottom op"
                  :class="{ disabled: index == stages.length - 1 }"
                  @click="moveStage(index, 1)"
                ></i>
                <i class="el-icon-delete op danger" @click="removeStage(index)"></i>
              </div>
            </div>
          </div>
        </div>

        <div class="panel config-panel">
          <div class="panel-header">
            <span class="panel-title">阶段配置</span>
            <el-button
              type="primary"
              size="mini"
              icon="el-icon-plus"
              plain
              :disabled="!currentStage"
              @click="openNodeDialog"
              >添加节点</el-button
            >
          </div>
          <div v-if="!currentStage" class="panel-body panel-empty">
            <div class="empty-tip">
              <i class="el-icon-guide empty-icon"></i>
              <p>请在左侧选择一个阶段</p>
            </div>
          </div>
          <div v-else class="panel-body">
            <div class="panel-tip">
              按节点顺序执行，节点下可编排多个执行器；阶段名称在左侧列表中点击修改
            </div>

            <div
              v-if="!currentStage.groups.length"
              class="empty-tip"
              @click="openNodeDialog"
            >
              <i class="el-icon-circle-plus-outline empty-icon"></i>
              <p>该阶段暂无节点</p>
              <p class="empty-sub">点击「添加节点」选择节点类型后编排执行器</p>
            </div>
            <div v-else class="group-list">
              <div
                v-for="(group, groupIndex) in currentStage.groups"
                :key="group.groupId"
                class="group-card"
              >
                <div class="group-head">
                  <span class="group-badge">节点 {{ groupIndex + 1 }}</span>
                  <div class="group-info">
                    <div class="group-name">
                      {{ nodeTypeName(group.configId) || '未知节点' }}
                    </div>
                    <div class="group-desc">
                      {{ nodeTypeDesc(group.configId) || '节点' }}
                    </div>
                  </div>
                  <span class="group-count"
                    >{{ group.nodes.length }} 个执行器</span
                  >
                  <el-button
                    type="text"
                    size="mini"
                    icon="el-icon-plus"
                    @click="openExecutorDialog(groupIndex)"
                    >添加执行器</el-button
                  >
                  <i
                    class="el-icon-delete op danger"
                    @click="removeGroup(groupIndex)"
                  ></i>
                </div>
                <div
                  v-if="!group.nodes.length"
                  class="empty-inline"
                  @click="openExecutorDialog(groupIndex)"
                >
                  该节点下还没有执行器，点击添加
                </div>
                <div v-else class="executor-tree">
                  <div
                    v-for="(node, nodeIndex) in group.nodes"
                    :key="node.nodeId"
                    class="executor-item"
                    @click="editNode(groupIndex, nodeIndex)"
                  >
                    <span class="executor-index">{{ nodeIndex + 1 }}</span>
                    <div class="executor-info">
                      <div class="executor-name">{{ node.actionName }}</div>
                      <div class="node-summary">{{ nodeSummary(node) }}</div>
                    </div>
                    <el-tag v-if="node.executeType" size="mini" class="exec-type">{{
                      node.executeType
                    }}</el-tag>
                    <div class="executor-ops" @click.stop>
                      <el-button
                        type="text"
                        size="mini"
                        @click="editNode(groupIndex, nodeIndex)"
                        >配置</el-button
                      >
                      <i
                        class="el-icon-top op"
                        :class="{ disabled: nodeIndex == 0 }"
                        @click="moveGroupNode(groupIndex, nodeIndex, -1)"
                      ></i>
                      <i
                        class="el-icon-bottom op"
                        :class="{
                          disabled: nodeIndex == group.nodes.length - 1,
                        }"
                        @click="moveGroupNode(groupIndex, nodeIndex, 1)"
                      ></i>
                      <i
                        class="el-icon-delete op danger"
                        @click="removeGroupNode(groupIndex, nodeIndex)"
                      ></i>
                    </div>
                  </div>
                </div>
              </div>
              <div class="add-group" @click="openNodeDialog">
                <i class="el-icon-plus"></i>
                添加节点
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="editor-footer">
      <span class="footer-tip">保存后已复制的流水线不受影响（快照语义）</span>
      <el-button size="mini" @click="close">取 消</el-button>
      <el-button type="primary" size="mini" :loading="saving" @click="save"
        >保 存</el-button
      >
    </div>

    <el-dialog
      title="添加节点"
      :visible.sync="nodeDialogVisible"
      width="640px"
      append-to-body
    >
      <div class="dialog-tip">
        节点是执行点的类型容器，同一阶段内每种类型最多添加一个节点
      </div>
      <div class="type-grid">
        <div
          v-for="item in nodeOptions"
          :key="item.nodeId"
          class="type-card"
          :class="{
            active: selectedNodeConfigId == item.nodeId,
            disabled: isTypeAdded(item.nodeId),
          }"
          @click="chooseNodeType(item)"
        >
          <div class="type-head">
            <span class="type-name">{{ item.nodeName }}</span>
            <span v-if="isTypeAdded(item.nodeId)" class="type-added">已添加</span>
          </div>
          <div class="type-desc">{{ item.description || '暂无描述' }}</div>
          <div class="type-meta">
            {{ typeExecutorCount(item.nodeId) }} 个执行器
          </div>
        </div>
      </div>
      <div v-if="!nodeOptions.length" class="empty-tip">
        暂无可用的节点类型，请先在「节点管理」中创建
      </div>
      <span slot="footer">
        <el-button size="mini" @click="nodeDialogVisible = false"
          >取 消</el-button
        >
        <el-button
          type="primary"
          size="mini"
          :disabled="!selectedNodeConfigId"
          @click="confirmAddNode"
          >添 加</el-button
        >
      </span>
    </el-dialog>

    <el-dialog
      :title="executorDialogTitle"
      :visible.sync="executorDialogVisible"
      width="680px"
      append-to-body
    >
      <div class="executor-filter">
        <el-input
          v-model="addKeyword"
          clearable
          placeholder="搜索执行器"
          prefix-icon="el-icon-search"
          style="width: 220px"
        ></el-input>
        <span class="summary">{{ availableExecutors.length }} 个可添加</span>
      </div>
      <el-table
        ref="executorTable"
        v-loading="executorLoading"
        :data="availableExecutors"
        size="mini"
        height="360px"
        @selection-change="onExecutorSelect"
      >
        <el-table-column type="selection" width="45"> </el-table-column>
        <el-table-column prop="actionName" label="执行器名称">
        </el-table-column>
        <el-table-column prop="executeType" label="执行方式" width="110">
        </el-table-column>
        <el-table-column label="说明" min-width="140">
          <template slot-scope="scope">
            <span class="summary">{{ scope.row.description || '-' }}</span>
          </template>
        </el-table-column>
      </el-table>
      <div
        v-if="!executorLoading && activeGroup && !availableExecutors.length"
        class="empty-tip"
      >
        该节点下的执行器已全部添加
      </div>
      <span slot="footer">
        <el-button size="mini" @click="executorDialogVisible = false"
          >取 消</el-button
        >
        <el-button
          type="primary"
          size="mini"
          :disabled="!selectedExecutors.length"
          @click="confirmAddExecutors"
          >添 加</el-button
        >
      </span>
    </el-dialog>

    <node-config-drawer
      :visible.sync="nodeDrawerVisible"
      :node="editingNode"
      :service-id="serviceId"
      editable-at="stage"
      @save="onNodeSave"
    />
  </el-drawer>
</template>
<script>
import nodeApi from '../../../http/NodeBind'
import templateApi from '../../../http/PipelineTemplate'
import NodeConfigDrawer from './node-config-drawer.vue'
import {
  STAGE_OPTIONS,
  newStageId,
  newEditorNode,
  newLocalId,
  stageListToEditor,
  editorToStageList,
  validateNode,
  mergeValues,
  toDefinition,
} from '../../../lib/pipeline-schema'

export default {
  name: 'TemplateEditor',
  components: { NodeConfigDrawer },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    // 空表示新建
    templateId: {
      type: String,
      default: '',
    },
    serviceId: {
      type: String,
      default: '',
    },
    // 新建时的默认适用阶段：从哪个页签进入就落到哪个阶段
    defaultStage: {
      type: String,
      default: 'common',
    },
  },
  data() {
    return {
      loading: false,
      saving: false,
      stageOptions: STAGE_OPTIONS,
      form: {
        templateId: '',
        templateName: '',
        stage: 'common',
        description: '',
        builtIn: 0,
      },
      stages: [],
      currentIndex: -1,
      editingStageNameIndex: -1,
      stageNameDraft: '',
      nodeOptions: [],
      // 节点类型 -> 执行器列表缓存，同时用于反查 actionId 所属节点类型
      executorGroups: {},
      actionTypeMap: {},
      nodeOptionsPromise: null,
      executorLoading: false,
      nodeDialogVisible: false,
      selectedNodeConfigId: '',
      executorDialogVisible: false,
      activeGroupIndex: -1,
      addKeyword: '',
      selectedExecutors: [],
      nodeDrawerVisible: false,
      editingGroupIndex: -1,
      editingNodeIndex: -1,
      editingNode: null,
    }
  },
  computed: {
    isEdit() {
      return !!this.form.templateId
    },
    currentStage() {
      if (this.currentIndex < 0) {
        return null
      }
      return this.stages[this.currentIndex] || null
    },
    activeGroup() {
      if (!this.currentStage || this.activeGroupIndex < 0) {
        return null
      }
      return this.currentStage.groups[this.activeGroupIndex] || null
    },
    executorDialogTitle() {
      let name = this.activeGroup ? this.nodeTypeName(this.activeGroup.configId) : ''
      return name ? `添加执行器 · ${name}` : '添加执行器'
    },
    totalGroups() {
      return this.stages.reduce((total, stage) => {
        return total + stage.groups.length
      }, 0)
    },
    totalNodes() {
      return this.stages.reduce((total, stage) => {
        return total + this.stageExecutorCount(stage)
      }, 0)
    },
    availableExecutors() {
      let group = this.activeGroup
      if (!group) {
        return []
      }
      let list = this.executorGroups[group.configId] || []
      let used = group.nodes.map((e) => e.actionId)
      let keyword = (this.addKeyword || '').trim().toLowerCase()
      return list.filter((action) => {
        if (used.includes(action.actionId)) {
          return false
        }
        if (!keyword) {
          return true
        }
        return (
          (action.actionName || '').toLowerCase().includes(keyword) ||
          (action.executeType || '').toLowerCase().includes(keyword)
        )
      })
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.init()
      }
    },
  },
  methods: {
    init() {
      this.form = {
        templateId: this.templateId || '',
        templateName: '',
        stage: this.defaultStage || 'common',
        description: '',
        builtIn: 0,
      }
      this.stages = []
      this.currentIndex = -1
      this.editingStageNameIndex = -1
      this.stageNameDraft = ''
      this.nodeOptions = []
      this.nodeOptionsPromise = null
      this.executorGroups = {}
      this.actionTypeMap = {}
      this.nodeDialogVisible = false
      this.selectedNodeConfigId = ''
      this.executorDialogVisible = false
      this.activeGroupIndex = -1
      this.addKeyword = ''
      this.selectedExecutors = []
      this.loadNodeOptions()
      if (this.templateId) {
        this.loadTemplate()
      }
    },
    loadNodeOptions() {
      if (this.nodeOptionsPromise) {
        return this.nodeOptionsPromise
      }
      this.nodeOptionsPromise = nodeApi.getAllNodes().then((res) => {
        this.nodeOptions = res.data || []
        return this.nodeOptions
      })
      return this.nodeOptionsPromise
    },
    loadTemplate() {
      this.loading = true
      templateApi
        .getTemplate(this.form.templateId)
        .then((res) => {
          let data = res.data || {}
          this.form = {
            templateId: data.templateId,
            templateName: data.templateName,
            stage: data.stage || 'common',
            description: data.description || '',
            builtIn: data.builtIn || 0,
          }
          // 节点类型未持久化到执行器行上，需预载全部类型的执行器后按 actionId 反查
          return this.loadNodeOptions()
            .then(() => {
              return Promise.all(
                this.nodeOptions.map((node) => this.loadExecutorGroup(node.nodeId))
              )
            })
            .then(() => {
              this.stages = this.groupStages(stageListToEditor(data.stageList))
              if (this.stages.length) {
                this.selectStage(0)
              }
            })
        })
        .finally(() => {
          this.loading = false
        })
    },
    loadExecutorGroup(configId) {
      if (!configId) {
        return Promise.resolve([])
      }
      if (this.executorGroups[configId]) {
        return Promise.resolve(this.executorGroups[configId])
      }
      this.executorLoading = true
      return nodeApi
        .getNodeActions(configId)
        .then((res) => {
          let list = res.data || []
          this.$set(this.executorGroups, configId, list)
          list.forEach((action) => {
            this.actionTypeMap[action.actionId] = action.nodeId || configId
          })
          return list
        })
        .finally(() => {
          this.executorLoading = false
        })
    },
    /**
     * 平铺的执行器 → 按节点类型分组：同一阶段内每种节点类型归为一个节点，
     * 节点内执行器保持后端返回的相对顺序
     */
    groupStages(flatStages) {
      return (flatStages || []).map((stage) => {
        let groups = []
        let groupMap = {}
        stage.nodes.forEach((node) => {
          node.configId =
            node.configId || this.actionTypeMap[node.actionId] || stage.configId || ''
          let action = this.findAction(node.configId, node.actionId)
          if (action) {
            node.executeType = node.executeType || action.executeType
            if (!node.definition) {
              node.definition = toDefinition(action)
            }
          }
          let key = node.configId || 'UNKNOWN'
          let group = groupMap[key]
          if (!group) {
            group = { groupId: newLocalId('NG'), configId: node.configId, nodes: [] }
            groupMap[key] = group
            groups.push(group)
          }
          group.nodes.push(node)
        })
        return {
          stageId: stage.stageId,
          stageName: stage.stageName,
          configId: stage.configId,
          groups: groups,
        }
      })
    },
    findAction(configId, actionId) {
      let list = this.executorGroups[configId] || []
      return list.find((e) => e.actionId == actionId)
    },
    nodeTypeName(configId) {
      let item = this.nodeOptions.find((e) => e.nodeId == configId)
      return item ? item.nodeName : ''
    },
    nodeTypeDesc(configId) {
      let item = this.nodeOptions.find((e) => e.nodeId == configId)
      return item ? item.description : ''
    },
    typeExecutorCount(configId) {
      let list = this.executorGroups[configId]
      return list ? list.length : 0
    },
    isTypeAdded(configId) {
      if (!this.currentStage) {
        return false
      }
      return this.currentStage.groups.some((e) => e.configId == configId)
    },
    stageTypeNames(stage) {
      let names = []
      stage.groups.forEach((group) => {
        let name = this.nodeTypeName(group.configId)
        if (name && !names.includes(name)) {
          names.push(name)
        }
      })
      return names
    },
    stageExecutorCount(stage) {
      return stage.groups.reduce((total, group) => {
        return total + group.nodes.length
      }, 0)
    },
    selectStage(index) {
      this.currentIndex = index
    },
    addStage() {
      this.stages.push({
        stageId: newStageId(),
        stageName: '',
        // 兼容字段：阶段内只有一种节点类型时写回，供旧页面展示
        configId: '',
        groups: [],
      })
      let index = this.stages.length - 1
      this.selectStage(index)
      // 新增阶段直接在左侧列表里命名
      this.startEditStageName(index)
    },
    startEditStageName(index) {
      this.editingStageNameIndex = index
      this.stageNameDraft = this.stages[index].stageName || ''
      this.$nextTick(() => {
        let input = this.$refs['stageNameInput' + index]
        if (input && input.focus) {
          input.focus()
        }
      })
    },
    confirmStageName(index) {
      if (this.editingStageNameIndex != index) {
        return
      }
      this.stages[index].stageName = (this.stageNameDraft || '').trim()
      this.editingStageNameIndex = -1
    },
    cancelStageName() {
      this.editingStageNameIndex = -1
    },
    removeStage(index) {
      let stage = this.stages[index]
      this.$confirm(`确认删除阶段【${stage.stageName || '未命名阶段'}】?`, '提示', {
        type: 'warning',
      }).then(() => {
        this.stages.splice(index, 1)
        this.editingStageNameIndex = -1
        if (this.currentIndex >= this.stages.length) {
          this.currentIndex = this.stages.length - 1
        }
      })
    },
    moveStage(index, delta) {
      let target = index + delta
      if (target < 0 || target >= this.stages.length) {
        return
      }
      let list = this.stages.splice(index, 1)
      this.stages.splice(target, 0, list[0])
      this.currentIndex = target
      this.editingStageNameIndex = -1
    },
    openNodeDialog() {
      if (!this.currentStage) {
        this.$message.warning('请先选择阶段')
        return
      }
      this.selectedNodeConfigId = ''
      this.nodeDialogVisible = true
      this.nodeOptions.forEach((node) => this.loadExecutorGroup(node.nodeId))
    },
    chooseNodeType(item) {
      if (this.isTypeAdded(item.nodeId)) {
        this.$message.warning(`节点类型【${item.nodeName}】已添加`)
        return
      }
      this.selectedNodeConfigId = item.nodeId
    },
    confirmAddNode() {
      if (!this.selectedNodeConfigId || !this.currentStage) {
        return
      }
      this.currentStage.groups.push({
        groupId: newLocalId('NG'),
        configId: this.selectedNodeConfigId,
        nodes: [],
      })
      this.nodeDialogVisible = false
      // 添加节点后直接进入该节点的执行器编排
      this.openExecutorDialog(this.currentStage.groups.length - 1)
    },
    removeGroup(groupIndex) {
      let group = this.currentStage.groups[groupIndex]
      let name = this.nodeTypeName(group.configId) || '节点'
      this.$confirm(`确认删除节点【${name}】及其下的执行器?`, '提示', {
        type: 'warning',
      }).then(() => {
        this.currentStage.groups.splice(groupIndex, 1)
        if (this.activeGroupIndex == groupIndex) {
          this.activeGroupIndex = -1
        }
      })
    },
    openExecutorDialog(groupIndex) {
      if (!this.currentStage) {
        return
      }
      let group = this.currentStage.groups[groupIndex]
      if (!group) {
        return
      }
      this.activeGroupIndex = groupIndex
      this.selectedExecutors = []
      this.addKeyword = ''
      this.loadExecutorGroup(group.configId)
      this.executorDialogVisible = true
    },
    onExecutorSelect(rows) {
      this.selectedExecutors = rows
    },
    confirmAddExecutors() {
      let group = this.activeGroup
      if (!group) {
        return
      }
      this.selectedExecutors.forEach((action) => {
        group.nodes.push(newEditorNode(action, group.configId))
      })
      this.executorDialogVisible = false
    },
    moveGroupNode(groupIndex, nodeIndex, delta) {
      let nodes = this.currentStage.groups[groupIndex].nodes
      let target = nodeIndex + delta
      if (target < 0 || target >= nodes.length) {
        return
      }
      let list = nodes.splice(nodeIndex, 1)
      nodes.splice(target, 0, list[0])
    },
    removeGroupNode(groupIndex, nodeIndex) {
      let node = this.currentStage.groups[groupIndex].nodes[nodeIndex]
      this.$confirm(`确认删除执行器【${node.actionName}】?`, '提示', {
        type: 'warning',
      }).then(() => {
        this.currentStage.groups[groupIndex].nodes.splice(nodeIndex, 1)
      })
    },
    editNode(groupIndex, nodeIndex) {
      this.editingGroupIndex = groupIndex
      this.editingNodeIndex = nodeIndex
      this.editingNode = this.currentStage.groups[groupIndex].nodes[nodeIndex]
      this.nodeDrawerVisible = true
    },
    onNodeSave(node) {
      if (this.editingGroupIndex < 0 || this.editingNodeIndex < 0) {
        return
      }
      let nodes = this.currentStage.groups[this.editingGroupIndex].nodes
      this.$set(nodes, this.editingNodeIndex, node)
    },
    nodeSummary(node) {
      if (!node.definition) {
        return '点击配置查看参数'
      }
      let values = mergeValues(node.definition, node.bindings)
      let parts = []
      node.definition.inputs.forEach((item) => {
        let value = values.inputs[item.key]
        if (value !== null && value !== undefined && value !== '') {
          parts.push(`${item.label}=${value}`)
        }
      })
      node.definition.assertions.forEach((item) => {
        let value = values.assertions[item.key]
        if (value !== null && value !== undefined && value !== '') {
          parts.push(`${item.label}${this.operatorText(item.operator)}${value}`)
        }
      })
      if (!parts.length) {
        return '未配置参数'
      }
      return parts.slice(0, 3).join(' · ')
    },
    operatorText(operator) {
      switch (operator) {
        case 'ne':
          return '≠'
        case 'gt':
          return '>'
        case 'gte':
          return '≥'
        case 'lt':
          return '<'
        case 'lte':
          return '≤'
      }
      return '='
    },
    validateForm() {
      if (!this.form.templateName) {
        this.$message.warning('请输入模版名称')
        return false
      }
      if (!this.stages.length) {
        this.$message.warning('请至少添加一个阶段')
        return false
      }
      for (let i = 0; i < this.stages.length; i++) {
        let stage = this.stages[i]
        if (!stage.stageName) {
          this.$message.warning(`第 ${i + 1} 个阶段缺少阶段名称`)
          return false
        }
        if (!this.stageExecutorCount(stage)) {
          this.$message.warning(`阶段【${stage.stageName}】下还没有执行器`)
          return false
        }
      }
      return true
    },
    collectParamWarnings() {
      let warnings = []
      this.stages.forEach((stage) => {
        stage.groups.forEach((group) => {
          group.nodes.forEach((node) => {
            if (node.definition) {
              warnings = warnings.concat(validateNode(node))
            }
          })
        })
      })
      return warnings
    },
    // 阶段内只有一种节点类型时写回 configId（旧页面展示用），混合类型时留空
    stageConfigId(stage) {
      let types = stage.groups.map((group) => group.configId).filter((e) => !!e)
      let unique = []
      types.forEach((type) => {
        if (!unique.includes(type)) {
          unique.push(type)
        }
      })
      return unique.length === 1 ? unique[0] : ''
    },
    save() {
      if (!this.validateForm()) {
        return
      }
      let warnings = this.collectParamWarnings()
      if (warnings.length) {
        this.$confirm(
          `有 ${warnings.length} 处必填参数或断言为空（复制到服务后需补齐），仍要保存吗？`,
          '提示',
          { type: 'warning' }
        ).then(() => {
          this.submit()
        })
        return
      }
      this.submit()
    },
    submit() {
      this.saving = true
      let stages = this.stages.map((stage) => {
        let nodes = []
        stage.groups.forEach((group) => {
          group.nodes.forEach((node) => nodes.push(node))
        })
        return {
          stageId: stage.stageId,
          stageName: stage.stageName,
          configId: this.stageConfigId(stage),
          nodes: nodes,
        }
      })
      let payload = {
        templateId: this.form.templateId || undefined,
        templateName: this.form.templateName,
        stage: this.form.stage,
        description: this.form.description,
        stageList: editorToStageList(stages),
      }
      let request = this.form.templateId
        ? templateApi.updateTemplate(payload)
        : templateApi.createTemplate(payload)
      request
        .then(() => {
          this.$notify.success(this.form.templateId ? '保存成功' : '创建成功')
          this.$emit('saved')
          this.close()
        })
        .finally(() => {
          this.saving = false
        })
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.editor-body {
  padding: 0 16px 70px 16px;
  height: 100%;
  box-sizing: border-box;
  overflow: auto;
}
.meta-card {
  display: flex;
  align-items: flex-end;
  gap: var(--wd-s4);
  margin-top: var(--wd-s3);
  padding: var(--wd-s3) var(--wd-s4);
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
}
.meta-field {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s1);
}
.name-field {
  width: 260px;
}
.stage-field {
  width: 132px;
}
.desc-field {
  flex: 1;
  min-width: 200px;
}
.meta-label {
  font-size: 12px;
  color: var(--wd-text-2);
}
.required {
  color: var(--wd-danger);
  font-style: normal;
  margin-left: 2px;
}
.meta-stats {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  padding-bottom: 2px;
}
.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.1;
}
.stat-num {
  font-family: var(--wd-font-mono);
  font-size: 20px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.stat-label {
  font-size: 11px;
  color: var(--wd-text-3);
  margin-top: 2px;
}
.stat-divider {
  width: 1px;
  height: 26px;
  background: var(--wd-border);
}
.editor-main {
  display: flex;
  gap: var(--wd-s3);
  margin-top: var(--wd-s3);
}
.panel {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 250px);
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  overflow: hidden;
}
.stage-panel {
  width: 300px;
  flex-shrink: 0;
}
.config-panel {
  flex: 1;
  min-width: 0;
}
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--wd-s2) var(--wd-s3);
  border-bottom: 1px solid var(--wd-border);
}
.panel-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.panel-body {
  flex: 1;
  overflow: auto;
  padding: var(--wd-s2);
}
.panel-empty {
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-tip {
  padding: var(--wd-s5);
  text-align: center;
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
}
.empty-icon {
  font-size: 26px;
  color: var(--wd-text-3);
  margin-bottom: var(--wd-s2);
}
.empty-tip p {
  margin: 4px 0;
}
.empty-sub {
  color: var(--wd-text-3);
  opacity: 0.8;
}
.stage-item {
  display: flex;
  align-items: center;
  padding: var(--wd-s2);
  margin-bottom: var(--wd-s1);
  border-radius: var(--wd-radius-sm);
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.stage-item:hover {
  background: var(--wd-overlay-hover);
}
.stage-item.active {
  background: var(--wd-brand-soft);
  border-color: var(--wd-brand-ring);
}
.stage-index,
.executor-index {
  width: 22px;
  height: 22px;
  line-height: 22px;
  text-align: center;
  border-radius: 50%;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-family: var(--wd-font-mono);
  font-size: 12px;
  flex-shrink: 0;
}
.stage-item.active .stage-index {
  background: var(--wd-brand);
  color: var(--wd-nav-active-text);
}
.stage-info {
  flex: 1;
  margin-left: var(--wd-s2);
  overflow: hidden;
}
.stage-name {
  display: flex;
  align-items: center;
  gap: var(--wd-s1);
  font-size: 13px;
  color: var(--wd-text-1);
}
.stage-edit {
  font-size: 12px;
  color: var(--wd-text-3);
  opacity: 0;
  transition: opacity 0.15s ease;
}
.stage-item:hover .stage-edit {
  opacity: 1;
}
.stage-name-input {
  width: 100%;
}
.stage-sub,
.node-summary {
  display: flex;
  align-items: center;
  gap: var(--wd-s1);
  font-size: 11px;
  color: var(--wd-text-3);
  margin-top: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.node-count {
  margin-left: auto;
  flex-shrink: 0;
}
.type-chip {
  display: inline-block;
  padding: 0 8px;
  line-height: 18px;
  border-radius: 999px;
  font-size: 11px;
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
  border: 1px solid var(--wd-brand-cyan-ring);
  flex-shrink: 0;
}
.type-chip.more {
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
  border-color: var(--wd-border-strong);
}
.type-empty {
  color: var(--wd-text-3);
}
.stage-ops {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.stage-ops .op {
  margin-left: var(--wd-s2);
}
.op {
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.15s ease;
}
.op:hover {
  color: var(--wd-brand-hover);
}
.op.danger:hover {
  color: var(--wd-danger);
}
.op.disabled {
  color: var(--wd-border-strong);
  cursor: not-allowed;
}
.panel-tip {
  padding: 0 var(--wd-s1) var(--wd-s2);
  border-bottom: 1px dashed var(--wd-border);
  margin-bottom: var(--wd-s2);
  font-size: 12px;
  color: var(--wd-text-3);
}
.group-list {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s2);
}
.group-card {
  position: relative;
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-left: 3px solid var(--wd-brand);
  border-radius: var(--wd-radius-sm);
  overflow: hidden;
}
.group-head {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  padding: var(--wd-s2) var(--wd-s3);
  background: var(--wd-surface-3);
  border-bottom: 1px solid var(--wd-border);
}
.group-badge {
  flex-shrink: 0;
  padding: 0 8px;
  line-height: 20px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  border: 1px solid var(--wd-brand-ring);
  color: var(--wd-brand-hover);
  font-size: 11px;
  font-family: var(--wd-font-mono);
}
.group-info {
  flex: 1;
  min-width: 0;
}
.group-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.group-desc {
  font-size: 11px;
  color: var(--wd-text-3);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.group-count {
  font-size: 11px;
  color: var(--wd-text-3);
  flex-shrink: 0;
}
.group-head .el-button--text {
  color: var(--wd-brand-cyan);
}
.empty-inline {
  padding: var(--wd-s3);
  text-align: center;
  font-size: 12px;
  color: var(--wd-text-3);
  cursor: pointer;
}
.empty-inline:hover {
  color: var(--wd-brand-hover);
}
.executor-tree {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s1);
  margin: var(--wd-s2) var(--wd-s3) var(--wd-s3) var(--wd-s5);
  padding-left: var(--wd-s3);
  border-left: 1px dashed var(--wd-border-strong);
}
.executor-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  padding: var(--wd-s2) var(--wd-s3);
  background: var(--wd-surface);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.executor-item::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--wd-s3) - 1px);
  top: 50%;
  width: var(--wd-s3);
  border-top: 1px dashed var(--wd-border-strong);
}
.executor-item:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-3);
}
.executor-index {
  width: 18px;
  height: 18px;
  line-height: 18px;
  font-size: 10px;
}
.executor-info {
  flex: 1;
  min-width: 0;
}
.executor-name {
  font-size: 12px;
  color: var(--wd-text-1);
}
.exec-type {
  flex-shrink: 0;
}
.executor-ops {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.executor-ops .op {
  margin-left: var(--wd-s2);
}
.add-group {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--wd-s1);
  padding: var(--wd-s2);
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
}
.add-group:hover {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand-ring);
}
.dialog-tip {
  font-size: 12px;
  color: var(--wd-text-3);
  margin-bottom: var(--wd-s3);
}
.type-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--wd-s2);
  max-height: 420px;
  overflow: auto;
}
.type-card {
  padding: var(--wd-s3);
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.type-card:hover {
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-3);
}
.type-card.active {
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
}
.type-card.disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.type-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.type-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.type-added {
  font-size: 11px;
  color: var(--wd-text-3);
  border: 1px solid var(--wd-border-strong);
  border-radius: 999px;
  padding: 0 8px;
  line-height: 16px;
}
.type-desc {
  font-size: 12px;
  color: var(--wd-text-3);
  margin-top: var(--wd-s1);
  min-height: 18px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.type-meta {
  font-size: 11px;
  color: var(--wd-brand-cyan);
  margin-top: var(--wd-s2);
}
.editor-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 2;
  padding: 10px 20px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface);
  text-align: right;
}
.footer-tip {
  float: left;
  font-size: 12px;
  color: var(--wd-text-3);
  line-height: 30px;
}
.summary {
  font-size: 12px;
  color: var(--wd-text-3);
}
.executor-filter {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  margin-bottom: var(--wd-s2);
}
</style>
