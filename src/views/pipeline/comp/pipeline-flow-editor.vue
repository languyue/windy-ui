<template>
  <el-drawer
    :visible="visible"
    title="编排流水线"
    :size="drawerSize"
    append-to-body
    :wrapper-closable="false"
    :close-on-press-escape="false"
    :before-close="handleBeforeClose"
    @close="onDrawerClose"
  >
    <div v-loading="loading" class="editor-wrap">
      <!-- 顶部工具栏：流水线基础信息与保存操作 -->
      <div class="editor-toolbar">
        <div class="toolbar-field flex-field">
          <span class="field-label">流水线名称<i class="required">*</i></span>
          <el-input
            v-model="form.pipelineName"
            size="mini"
            placeholder="请输入流水线名称"
          ></el-input>
        </div>
        <div class="toolbar-field">
          <span class="field-label">流水线类型</span>
          <el-select
            v-model="form.pipelineType"
            size="mini"
            class="type-select"
            @change="onPipelineTypeChange"
          >
            <el-option
              v-for="item in pipelineTypes"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            ></el-option>
          </el-select>
        </div>
        <div v-if="isSchedule" class="toolbar-field">
          <span class="field-label">每日定时<i class="required">*</i></span>
          <el-time-picker
            v-model="form.scheduleTime"
            size="mini"
            class="time-picker"
            :picker-options="{
              start: '00:00',
              step: '01:00',
              end: '24:00',
            }"
            value-format="H"
            placeholder="选择时间点"
          ></el-time-picker>
        </div>
        <div class="toolbar-field">
          <span class="field-label">执行方式</span>
          <el-select
            v-model="form.executeType"
            size="mini"
            class="type-select"
          >
            <el-option
              v-for="item in executeTypes"
              :key="item.value"
              :label="item.label"
              :value="item.value"
              :disabled="executeDisabled(item.value)"
            ></el-option>
          </el-select>
        </div>
        <div class="toolbar-stats">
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
          >阶段从左到右串行执行，阶段内步骤从上到下执行；勾选「并行执行」的步骤在流水线启动时立即下发，不等待前序节点。拖拽卡片可调整顺序，点击步骤配置参数与断言。</span
        >
      </div>
      <div v-if="pipelineStage == 'pr'" class="editor-hint is-warning">
        <i class="el-icon-warning-outline"></i>
        <span
          >PR发布流水线必须同时包含「PR审核」与「合并PR」节点；PR审核状态与 Git 平台 CR 同步，合并PR在 CR 通过后自动执行。</span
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
      :node-types="nodeTypes"
      :executor-groups="executorGroups"
      :added-action-ids="libraryAddedActionIds"
      :loading="catalogLoading"
      :allow-artifact="pipelineStage == 'pr'"
      @pick="onPickAction"
    />

    <node-config-drawer
      :visible.sync="nodeDrawerVisible"
      :node="editingNode"
      :service-id="serviceId"
      :stage="pipelineStage"
      editable-at="all"
      @save="onNodeSave"
    />
  </el-drawer>
</template>
<script>
import pipelineApi from '../../../http/Pipeline'
import PipelineCanvas from './pipeline-canvas.vue'
import NodeLibraryDrawer from './node-library-drawer.vue'
import NodeConfigDrawer from './node-config-drawer.vue'
import {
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
  name: 'PipelineFlowEditor',
  components: { PipelineCanvas, NodeLibraryDrawer, NodeConfigDrawer },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    pipelineId: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      loading: false,
      saving: false,
      fullscreen: false,
      // 流水线所属阶段：pr 阶段保存前需校验 PR审核 / 合并PR 节点同时存在
      pipelineStage: '',
      // 打开编辑器时的数据快照，用于关闭前判断是否有未保存改动
      snapshot: '',
      pipelineTypes: [
        { value: 1, label: '发布流水线' },
        { value: 2, label: '定时流水线' },
        { value: 3, label: '自定义流水线' },
        // 后端从模版复制出的开发/阶段流水线类型为 STAGE(4)
        { value: 4, label: '阶段流水线' },
      ],
      executeTypes: [
        { value: 1, label: '手动执行' },
        { value: 2, label: '代码提交' },
        { value: 3, label: '定时执行' },
      ],
      form: {
        pipelineId: '',
        pipelineName: '',
        pipelineType: 1,
        executeType: 1,
        scheduleTime: '',
      },
      stages: [],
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
    isSchedule() {
      return this.form.pipelineType == 2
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
        pipelineId: this.pipelineId || '',
        pipelineName: '',
        pipelineType: 1,
        executeType: 1,
        scheduleTime: '',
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
      this.pipelineStage = ''
      this.snapshot = ''
      this.catalog = createNodeCatalog()
      this.catalogReady = this.loadCatalog()
      if (this.pipelineId) {
        this.loadPipeline()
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
    loadPipeline() {
      this.loading = true
      Promise.all([
        pipelineApi.queryPipeline(this.form.pipelineId || this.pipelineId),
        this.catalogReady,
      ])
        .then((res) => {
          let data = res[0].data || {}
          this.pipelineStage = data.stage || ''
          this.form = {
            pipelineId: data.pipelineId || this.pipelineId,
            pipelineName: data.pipelineName || '',
            pipelineType: Number(data.pipelineType) || 1,
            executeType: Number(data.executeType) || 1,
            // 解析 cron 表达式 0 0 2 * * ? 中的小时
            scheduleTime: this.parseScheduleTime(data.pipelineConfig),
          }
          this.stages = enrichEditorStages(
            stageListToEditor(data.stageList),
            this.catalog
          )
          this.normalizeExecuteType()
          this.snapshot = this.buildSnapshot()
        })
        .catch(() => {})
        .finally(() => {
          this.loading = false
        })
    },
    parseScheduleTime(pipelineConfig) {
      let schedule = pipelineConfig && pipelineConfig.schedule
      if (!schedule) {
        return ''
      }
      let parts = String(schedule).split(' ')
      let hour = parts.length > 2 ? Number(parts[2]) : NaN
      if (isNaN(hour)) {
        return ''
      }
      return String(hour)
    },
    // 执行方式与流水线类型联动：发布只能手动、定时只能定时、自定义可手动/代码提交
    onPipelineTypeChange(type) {
      if (type == 1) {
        this.form.executeType = 1
      } else if (type == 2) {
        this.form.executeType = 3
      } else if (this.form.executeType == 3) {
        this.form.executeType = 1
      }
    },
    normalizeExecuteType() {
      let type = this.form.pipelineType
      if (type == 1 && this.form.executeType != 1) {
        this.form.executeType = 1
      }
      if (type == 2 && this.form.executeType != 3) {
        this.form.executeType = 3
      }
      if (type != 1 && type != 2 && this.form.executeType == 3) {
        this.form.executeType = 1
      }
    },
    executeDisabled(value) {
      let type = this.form.pipelineType
      if (value == 1) {
        return type == 2
      }
      if (value == 2) {
        return type == 2 || type == 1
      }
      if (value == 3) {
        return type != 2 || type == 1
      }
      return false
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
    validateForm() {
      if (!this.form.pipelineName) {
        this.$message.warning('请输入流水线名称')
        return false
      }
      if (!this.form.pipelineType) {
        this.$message.warning('请选择流水线类型')
        return false
      }
      if (this.form.pipelineType == 2 && !this.form.scheduleTime) {
        this.$message.warning('请选择每日定时执行时间点')
        return false
      }
      if (!this.form.executeType) {
        this.$message.warning('请选择执行方式')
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
      let types = []
      this.stages.forEach((stage) => {
        let nodes = stage.nodes || []
        nodes.forEach((node) => {
          types.push(String(node.executeType || '').toUpperCase())
        })
      })
      if (this.pipelineStage == 'pr') {
        if (types.indexOf('PR_REVIEW') < 0 || types.indexOf('PR_MERGE') < 0) {
          this.$message.warning(
            'PR发布流水线必须同时包含「PR审核」与「合并PR」节点'
          )
          return false
        }
      } else if (types.indexOf('ARTIFACT') > -1) {
        this.$message.warning(
          '制品上传节点仅允许在PR发布流水线中使用，请先移除制品上传步骤'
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
          `有 ${warnings.length} 处必填参数或断言为空，仍要保存吗？`,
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
        pipelineId: this.form.pipelineId || this.pipelineId,
        pipelineName: this.form.pipelineName,
        pipelineType: this.form.pipelineType,
        executeType: this.form.executeType,
        stageList: editorToStageList(stages),
      }
      if (this.form.pipelineType == 2) {
        payload.pipelineConfig = {
          schedule: `0 0 ${this.form.scheduleTime} * * ?`,
        }
      }
      pipelineApi
        .updatePipeline(this.serviceId, payload.pipelineId, payload)
        .then(() => {
          this.$notify.success('保存成功')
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
.flex-field {
  flex: 1;
  min-width: 180px;
}
.flex-field .el-input {
  flex: 1;
  min-width: 0;
}
.type-select {
  width: 128px;
}
.time-picker {
  width: 132px;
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
