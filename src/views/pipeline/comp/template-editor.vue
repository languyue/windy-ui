<template>
  <el-drawer
    :visible="visible"
    :title="isEdit ? '编辑流水线模版' : '新建流水线模版'"
    :size="drawerSize"
    :wrapper-closable="false"
    :close-on-press-escape="false"
    :before-close="handleBeforeClose"
    @close="onDrawerClose"
  >
    <div v-loading="loading" class="editor-wrap">
      <!-- 顶部工具栏：模版信息与保存操作 -->
      <div class="editor-toolbar">
        <div class="toolbar-field">
          <span class="field-label">模版名称<i class="required">*</i></span>
          <el-input
            v-model="form.templateName"
            size="mini"
            :disabled="form.builtIn == 1"
            placeholder="如：标准预发发布"
            class="name-input"
          ></el-input>
        </div>
        <div class="toolbar-field">
          <span class="field-label">适用阶段</span>
          <el-select v-model="form.stage" size="mini" class="stage-select">
            <el-option
              v-for="item in stageOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            ></el-option>
          </el-select>
        </div>
        <div class="toolbar-field flex-field">
          <span class="field-label">模版说明</span>
          <el-input
            v-model="form.description"
            size="mini"
            placeholder="选填"
          ></el-input>
        </div>
        <div class="toolbar-stats">
          <el-tag v-if="form.builtIn == 1" size="mini" type="warning"
            >内置模版</el-tag
          >
          <span class="stat-item"><b>{{ stages.length }}</b>阶段</span>
          <span class="stat-dot"></span>
          <span class="stat-item"><b>{{ totalSteps }}</b>步骤</span>
        </div>
        <div class="toolbar-actions">
          <el-button
            size="mini"
            icon="el-icon-full-screen"
            :title="fullscreen ? '退出全屏' : '全屏编排'"
            @click="toggleFullscreen"
            >{{ fullscreen ? '退出全屏' : '全屏' }}</el-button
          >
          <el-button size="mini" @click="close">取 消</el-button>
          <el-button type="primary" size="mini" :loading="saving" @click="save"
            >保 存</el-button
          >
        </div>
      </div>

      <div class="editor-hint">
        <i class="el-icon-info"></i>
        <span
          >阶段从左到右串行执行，阶段内步骤从上到下执行；拖拽卡片可调整顺序，点击步骤配置参数与断言。保存后已复制的流水线不受影响（快照语义）。</span
        >
      </div>
      <div v-if="isStageTemplate" class="editor-hint is-warning">
        <i class="el-icon-warning-outline"></i>
        <span
          >预发 / 生产阶段由平台统一部署制品，不允许添加构建（BUILD）与制品上传（ARTIFACT）步骤。</span
        >
      </div>

      <div class="canvas-host">
        <pipeline-canvas
          ref="canvas"
          :stages="stages"
          :active-node-id="activeNodeId"
          @add-stage="addStage"
          @remove-stage="removeStage"
          @add-step="openLibrary"
          @edit-step="editStep"
          @remove-step="removeStep"
        />
      </div>
    </div>

    <node-library-drawer
      :visible.sync="libraryVisible"
      :stage-name="libraryStageName"
      :node-types="filteredNodeTypes"
      :executor-groups="filteredExecutorGroups"
      :added-action-ids="libraryAddedActionIds"
      :loading="catalogLoading"
      @pick="onPickAction"
    />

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
import templateApi from '../../../http/PipelineTemplate'
import PipelineCanvas from './pipeline-canvas.vue'
import NodeLibraryDrawer from './node-library-drawer.vue'
import NodeConfigDrawer from './node-config-drawer.vue'
import {
  STAGE_OPTIONS,
  newStage,
  newEditorNode,
  stageListToEditor,
  editorToStageList,
  stageConfigId,
  collectParamWarnings,
  stageSnapshot,
} from '../../../lib/pipeline-schema'
import {
  createNodeCatalog,
  enrichEditorStages,
} from '../../../lib/pipeline-catalog'

export default {
  name: 'TemplateEditor',
  components: { PipelineCanvas, NodeLibraryDrawer, NodeConfigDrawer },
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
      default: 'dev',
    },
  },
  data() {
    return {
      loading: false,
      saving: false,
      fullscreen: false,
      // 打开编辑器时的数据快照，用于关闭前判断是否有未保存改动
      snapshot: '',
      stageOptions: STAGE_OPTIONS,
      form: {
        templateId: '',
        templateName: '',
        stage: 'dev',
        description: '',
        builtIn: 0,
      },
      stages: [],
      // 节点目录（类型 + 执行器），用于添加步骤抽屉与节点回填
      nodeTypes: [],
      executorGroups: {},
      catalogLoading: false,
      libraryVisible: false,
      libraryStageIndex: -1,
      nodeDrawerVisible: false,
      editingStageIndex: -1,
      editingNodeIndex: -1,
      editingNode: null,
    }
  },
  computed: {
    drawerSize() {
      return this.fullscreen ? '100%' : '92%'
    },
    isEdit() {
      return !!this.form.templateId
    },
    totalSteps() {
      return this.stages.reduce((total, stage) => {
        return total + stage.nodes.length
      }, 0)
    },
    activeNodeId() {
      return this.nodeDrawerVisible && this.editingNode
        ? this.editingNode.nodeId
        : ''
    },
    currentLibraryStage() {
      if (this.libraryStageIndex < 0) {
        return null
      }
      return this.stages[this.libraryStageIndex] || null
    },
    libraryStageName() {
      let stage = this.currentLibraryStage
      return stage ? stage.stageName || '未命名阶段' : ''
    },
    libraryAddedActionIds() {
      let stage = this.currentLibraryStage
      return stage ? stage.nodes.map((e) => e.actionId) : []
    },
    isStageTemplate() {
      return this.form.stage === 'staging' || this.form.stage === 'prod'
    },
    // 预发 / 生产阶段禁止 BUILD/ARTIFACT：节点库中直接隐藏构建与制品上传步骤，已存在的保存时再拦截
    filteredExecutorGroups() {
      if (!this.isStageTemplate || !this.executorGroups) {
        return this.executorGroups
      }
      let result = {}
      Object.keys(this.executorGroups).forEach((nodeId) => {
        let list = this.executorGroups[nodeId] || []
        result[nodeId] = list.filter(
          (action) => !this.isBuildOrArtifactAction(action)
        )
      })
      return result
    },
    filteredNodeTypes() {
      if (!this.isStageTemplate) {
        return this.nodeTypes
      }
      return this.nodeTypes.filter((type) => {
        let list = this.filteredExecutorGroups[type.nodeId] || []
        return list.length > 0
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
        stage: this.defaultStage || 'dev',
        description: '',
        builtIn: 0,
      }
      this.stages = []
      this.nodeTypes = []
      this.executorGroups = {}
      this.catalogLoading = false
      this.libraryVisible = false
      this.libraryStageIndex = -1
      this.nodeDrawerVisible = false
      this.editingStageIndex = -1
      this.editingNodeIndex = -1
      this.editingNode = null
      this.fullscreen = false
      this.snapshot = ''
      this.catalog = createNodeCatalog()
      this.catalogReady = this.loadCatalog()
      if (this.templateId) {
        this.loadTemplate()
      } else {
        this.snapshot = this.buildSnapshot()
      }
    },
    loadCatalog() {
      this.catalogLoading = true
      return this.catalog
        .loadAllExecutors()
        .then(() => {
          this.nodeTypes = this.catalog.typeList.slice()
          this.executorGroups = Object.assign({}, this.catalog.groups)
        })
        .finally(() => {
          this.catalogLoading = false
        })
    },
    loadTemplate() {
      this.loading = true
      Promise.all([
        templateApi.getTemplate(this.form.templateId),
        this.catalogReady,
      ])
        .then((res) => {
          let data = res[0].data || {}
          this.form = {
            templateId: data.templateId,
            templateName: data.templateName,
            stage: data.stage || 'dev',
            description: data.description || '',
            builtIn: data.builtIn || 0,
          }
          // 节点类型未持久化，按 actionId 从目录反查回填
          this.stages = enrichEditorStages(
            stageListToEditor(data.stageList),
            this.catalog
          )
          this.snapshot = this.buildSnapshot()
        })
        .catch(() => {})
        .finally(() => {
          this.loading = false
        })
    },
    addStage(index) {
      let stage = newStage()
      stage.stageName = `阶段 ${this.stages.length + 1}`
      this.stages.splice(index, 0, stage)
      this.$nextTick(() => {
        let canvas = this.$refs.canvas
        if (canvas && canvas.startEditStageName) {
          canvas.startEditStageName(stage)
        }
      })
    },
    removeStage(index) {
      let stage = this.stages[index]
      if (!stage) {
        return
      }
      let doRemove = () => {
        this.stages.splice(index, 1)
      }
      if (!stage.nodes.length) {
        doRemove()
        return
      }
      this.$confirm(
        `确认删除阶段【${stage.stageName || '未命名阶段'}】及其中的 ${
          stage.nodes.length
        } 个步骤？`,
        '提示',
        { type: 'warning' }
      )
        .then(doRemove)
        .catch(() => {})
    },
    openLibrary(stageIndex) {
      let stage = this.stages[stageIndex]
      if (!stage) {
        return
      }
      this.libraryStageIndex = stageIndex
      this.libraryVisible = true
    },
    onPickAction(action, configId) {
      let stage = this.currentLibraryStage
      if (!stage) {
        return
      }
      stage.nodes.push(newEditorNode(action, configId))
    },
    editStep(stageIndex, nodeIndex) {
      let stage = this.stages[stageIndex]
      if (!stage) {
        return
      }
      let node = stage.nodes[nodeIndex]
      if (!node) {
        return
      }
      this.editingStageIndex = stageIndex
      this.editingNodeIndex = nodeIndex
      this.editingNode = node
      this.nodeDrawerVisible = true
    },
    removeStep(stageIndex, nodeIndex) {
      let stage = this.stages[stageIndex]
      if (!stage) {
        return
      }
      let node = stage.nodes[nodeIndex]
      if (!node) {
        return
      }
      this.$confirm(`确认移除步骤【${node.actionName}】？`, '提示', {
        type: 'warning',
      })
        .then(() => {
          let target = this.stages[stageIndex]
          if (target) {
            target.nodes.splice(nodeIndex, 1)
          }
        })
        .catch(() => {})
    },
    onNodeSave(node) {
      let stage = this.stages[this.editingStageIndex]
      if (!stage || this.editingNodeIndex < 0) {
        return
      }
      this.$set(stage.nodes, this.editingNodeIndex, node)
      this.editingNode = node
    },
    isBuildOrArtifactAction(action) {
      let type = String((action && action.executeType) || '').toUpperCase()
      return type === 'BUILD' || type === 'ARTIFACT'
    },
    hasBuildOrArtifactNode() {
      return this.stages.some((stage) =>
        (stage.nodes || []).some((node) => this.isBuildOrArtifactAction(node))
      )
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
        if (!stage.nodes.length) {
          this.$message.warning(`阶段【${stage.stageName}】下还没有步骤`)
          return false
        }
      }
      if (this.isStageTemplate && this.hasBuildOrArtifactNode()) {
        this.$message.error(
          '预发 / 生产阶段不允许包含构建（BUILD）或制品上传（ARTIFACT）步骤，请移除后再保存'
        )
        return false
      }
      return true
    },
    save() {
      if (!this.validateForm()) {
        return
      }
      let warnings = collectParamWarnings(this.stages)
      if (warnings.length) {
        this.$confirm(
          `有 ${warnings.length} 处必填参数或断言为空（复制到服务后需补齐），仍要保存吗？`,
          '提示',
          { type: 'warning' }
        )
          .then(() => {
            this.submit()
          })
          .catch(() => {})
        return
      }
      this.submit()
    },
    submit() {
      this.saving = true
      let stages = this.stages.map((stage) => {
        return {
          stageId: stage.stageId,
          stageName: stage.stageName,
          configId: stageConfigId(stage),
          nodes: stage.nodes,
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
          this.snapshot = this.buildSnapshot()
          this.$emit('saved')
          this.close()
        })
        .catch(() => {})
        .finally(() => {
          this.saving = false
        })
    },
    toggleFullscreen() {
      this.fullscreen = !this.fullscreen
    },
    buildSnapshot() {
      return JSON.stringify(this.form) + '|' + stageSnapshot(this.stages)
    },
    isDirty() {
      if (!this.snapshot) {
        return false
      }
      return this.snapshot !== this.buildSnapshot()
    },
    // el-drawer 右上角关闭、ESC、遮罩关闭统一走这里（ESC/遮罩已禁用）
    handleBeforeClose(done) {
      this.confirmClose(done)
    },
    onDrawerClose() {
      this.$emit('update:visible', false)
    },
    confirmClose(action) {
      if (!this.isDirty()) {
        action()
        return
      }
      this.$confirm(
        '当前编排有未保存的改动，关闭后改动将丢失，确认关闭吗？',
        '未保存提示',
        {
          type: 'warning',
          confirmButtonText: '放弃修改并关闭',
          cancelButtonText: '继续编辑',
        }
      )
        .then(() => {
          action()
        })
        .catch(() => {})
    },
    close() {
      this.confirmClose(() => {
        this.$emit('update:visible', false)
      })
    },
  },
}
</script>
<style scoped>
/* 抽屉 body 自身不滚动，滚动交给画布 */
::v-deep .el-drawer__body {
  overflow: hidden;
}
.editor-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 12px 16px 16px;
  box-sizing: border-box;
  overflow: hidden;
}
.editor-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  padding: 10px 14px;
  background: var(--wd-surface-2);
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
}
.toolbar-field {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.field-label {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--wd-text-2);
  white-space: nowrap;
}
.required {
  margin-left: 2px;
  font-style: normal;
  color: var(--wd-danger);
}
.name-input {
  width: 220px;
}
.stage-select {
  width: 104px;
}
.flex-field {
  flex: 1;
  min-width: 160px;
}
.flex-field .el-input {
  flex: 1;
  min-width: 0;
}
.toolbar-stats {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.stat-item {
  font-size: 12px;
  color: var(--wd-text-3);
  white-space: nowrap;
}
.stat-item b {
  margin-right: 3px;
  font-family: var(--wd-font-mono);
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.stat-dot {
  width: 1px;
  height: 14px;
  background: var(--wd-border-strong);
}
.toolbar-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.toolbar-actions ::v-deep .el-button + .el-button {
  margin-left: 0;
}
.editor-hint {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 0 2px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.editor-hint i {
  margin-top: 2px;
  color: var(--wd-brand-cyan);
}
.editor-hint.is-warning {
  color: var(--wd-warning);
}
.editor-hint.is-warning i {
  color: var(--wd-warning);
}
.canvas-host {
  flex: 1;
  min-height: 0;
  margin-top: 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background-color: var(--wd-surface-2);
  background-image: radial-gradient(var(--wd-grid-line) 1px, transparent 1px);
  background-size: 16px 16px;
  overflow: hidden;
}
</style>
