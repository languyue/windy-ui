<template>
  <el-drawer
    :visible="visible"
    :title="title"
    size="640px"
    append-to-body
    :wrapper-closable="false"
    @close="close"
  >
    <div v-loading="loading" class="drawer-body">
      <div class="node-header">
        <div class="node-title-row">
          <span class="node-name">{{ form.actionName }}</span>
          <el-tag v-if="form.executeType" size="mini" type="info">{{
            form.executeType
          }}</el-tag>
        </div>
        <div class="action-id">ID {{ form.actionId }}</div>
      </div>

      <div class="exec-row">
        <div class="exec-info">
          <div class="exec-title">并行执行</div>
          <div class="exec-desc">
            开启后流水线启动时立即下发本节点，不等待前序节点完成；关闭时需等待前序所有节点完成。
          </div>
        </div>
        <el-switch v-model="form.parallel"></el-switch>
      </div>

      <el-alert
        v-if="isPrNode"
        class="pr-tip"
        type="info"
        :closable="false"
        show-icon
        :title="prNodeTip"
      ></el-alert>

      <el-tabs v-model="activeTab">
        <el-tab-pane label="参数" name="inputs">
          <param-schema-form
            :inputs="definition.inputs"
            :value="form.bindings.inputs"
            :editable-at="editableAt"
            :service-id="serviceId"
            :stage="stage"
            @input="onInputsChange"
          />
        </el-tab-pane>
        <el-tab-pane label="断言" name="assertions">
          <assertion-table
            :assertions="definition.assertions"
            :value="form.bindings.assertions"
            :editable-at="editableAt"
            @input="onAssertionsChange"
          />
        </el-tab-pane>
        <el-tab-pane
          v-if="form.executeType == 'HTTP' && definition.request"
          label="请求配置"
          name="request"
        >
          <el-form label-width="110px" size="mini" class="request-form">
            <el-form-item label="请求方式">
              <el-select
                v-model="definition.request.method"
                style="width: 160px"
              >
                <el-option
                  v-for="item in methods"
                  :key="item"
                  :label="item"
                  :value="item"
                ></el-option>
              </el-select>
            </el-form-item>
            <el-form-item label="请求地址">
              <el-input
                v-model="definition.request.url"
                placeholder="支持 ${ctx.branch} 这类变量"
              ></el-input>
            </el-form-item>
            <el-form-item label="请求体类型">
              <el-select
                v-model="definition.request.bodyType"
                style="width: 100%"
              >
                <el-option
                  v-for="item in bodyTypes"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                ></el-option>
              </el-select>
            </el-form-item>
            <el-form-item label="轮询状态">
              <el-switch
                :value="!!definition.request.poll"
                @change="togglePoll"
              ></el-switch>
              <span class="poll-tip">关闭时只请求一次</span>
            </el-form-item>
            <template v-if="definition.request.poll">
              <el-form-item label="查询地址">
                <el-input
                  v-model="definition.request.queryUrl"
                  placeholder="执行状态查询地址"
                ></el-input>
              </el-form-item>
              <el-form-item label="结果字段">
                <el-input
                  v-model="definition.request.poll.key"
                  placeholder="如 status"
                ></el-input>
              </el-form-item>
              <el-form-item label="判定方式">
                <el-select
                  v-model="definition.request.poll.operator"
                  style="width: 160px"
                >
                  <el-option
                    v-for="item in operators"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  ></el-option>
                </el-select>
              </el-form-item>
              <el-form-item label="期望值">
                <el-input
                  v-model="definition.request.poll.expected"
                  placeholder="如 SUCCESS"
                ></el-input>
              </el-form-item>
              <el-form-item label="轮询间隔">
                <el-input-number
                  v-model="definition.request.poll.intervalMs"
                  :min="1000"
                  :step="1000"
                  :controls="false"
                  size="mini"
                  style="width: 140px"
                ></el-input-number>
                <span class="unit">毫秒</span>
              </el-form-item>
              <el-form-item label="超时时间">
                <el-input-number
                  v-model="definition.request.poll.timeoutMs"
                  :min="1000"
                  :step="60000"
                  :controls="false"
                  size="mini"
                  style="width: 140px"
                ></el-input-number>
                <span class="unit">毫秒</span>
              </el-form-item>
            </template>
          </el-form>
        </el-tab-pane>
      </el-tabs>
    </div>
    <div class="drawer-footer">
      <el-button size="mini" @click="close">取 消</el-button>
      <el-button type="primary" size="mini" @click="save">确 定</el-button>
    </div>
  </el-drawer>
</template>
<script>
import actionApi from '../../../http/PipelineAction'
import ParamSchemaForm from './param-schema-form.vue'
import AssertionTable from './assertion-table.vue'
import {
  toDefinition,
  emptyBindings,
  BODY_TYPES,
  OPERATORS,
} from '../../../lib/pipeline-schema'

export default {
  name: 'NodeConfigDrawer',
  components: { ParamSchemaForm, AssertionTable },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    // 编辑器节点：{ nodeId, actionId, actionName, executeType, definition, bindings }
    node: {
      type: Object,
      default: () => null,
    },
    serviceId: {
      type: String,
      default: '',
    },
    editableAt: {
      type: String,
      default: 'stage',
    },
    // 流水线阶段（dev/pr/staging/prod），用于按阶段过滤部署环境
    stage: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      loading: false,
      activeTab: 'inputs',
      form: {
        nodeId: '',
        actionId: '',
        actionName: '',
        executeType: '',
        parallel: false,
        definition: toDefinition(null),
        bindings: emptyBindings(),
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
      bodyTypes: BODY_TYPES,
      operators: OPERATORS,
    }
  },
  computed: {
    title() {
      return this.node ? `配置节点 · ${this.node.actionName}` : '配置节点'
    },
    definition() {
      return this.form.definition
    },
    isPrNode() {
      let type = String(this.form.executeType || '').toUpperCase()
      return type == 'PR_REVIEW' || type == 'PR_MERGE'
    },
    prNodeTip() {
      if (String(this.form.executeType || '').toUpperCase() == 'PR_MERGE') {
        return 'PR合并节点在 CR 审核通过且前序节点完成后，自动调用 Git 平台合并 PR，无需配置参数。'
      }
      return 'PR审核节点状态与 Git 平台 CR 状态同步，无需配置参数；流水线启动时会主动查询一次，之后由 Git webhook 同步，也可在工作台点击「同步状态」刷新。'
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
      if (!this.node) {
        return
      }
      this.activeTab = 'inputs'
      this.form = Object.assign({}, this.node, {
        parallel: !!this.node.parallel,
        definition: this.node.definition
          ? JSON.parse(JSON.stringify(this.node.definition))
          : null,
        bindings: this.node.bindings
          ? JSON.parse(JSON.stringify(this.node.bindings))
          : emptyBindings(),
      })
      if (!this.form.bindings.inputs) {
        this.form.bindings.inputs = {}
      }
      if (!this.form.bindings.assertions) {
        this.form.bindings.assertions = {}
      }
      if (!this.form.definition) {
        this.loadDefinition()
      } else {
        this.ensureRequest()
      }
    },
    // 已有模版里的节点只有 actionId，definition 需要按需拉一次
    loadDefinition() {
      this.loading = true
      actionApi
        .getAction(this.form.actionId)
        .then((res) => {
          let action = res.data || {}
          this.form.definition = toDefinition(action)
          // 模版里只存了 actionId，回填展示需要的字段
          this.form.executeType = action.executeType || this.form.executeType
          this.form.actionName = action.actionName || this.form.actionName
          this.ensureRequest()
        })
        .catch(() => {
          this.form.definition = toDefinition(null)
        })
        .finally(() => {
          this.loading = false
        })
    },
    ensureRequest() {
      if (this.form.executeType != 'HTTP') {
        return
      }
      if (!this.form.definition.request) {
        this.$set(this.form.definition, 'request', {
          method: 'POST',
          url: '',
          bodyType: 'json',
          queryUrl: '',
          poll: null,
          headers: [],
        })
      }
    },
    togglePoll(value) {
      if (value) {
        this.$set(this.form.definition.request, 'poll', {
          key: 'status',
          operator: 'eq',
          expected: 'SUCCESS',
          intervalMs: 5000,
          timeoutMs: 600000,
        })
      } else {
        this.$set(this.form.definition.request, 'poll', null)
      }
    },
    onInputsChange(value) {
      this.$set(this.form.bindings, 'inputs', value)
    },
    onAssertionsChange(value) {
      this.$set(this.form.bindings, 'assertions', value)
    },
    save() {
      this.$emit('save', JSON.parse(JSON.stringify(this.form)))
      this.close()
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.drawer-body {
  padding: 0 20px 76px 20px;
  height: 100%;
  box-sizing: border-box;
  overflow: auto;
}
.node-header {
  padding: 4px 0 12px;
  border-bottom: 1px dashed var(--wd-border);
  margin-bottom: 2px;
}
.node-title-row {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
}
.node-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.action-id {
  margin-top: 4px;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
  word-break: break-all;
}
.exec-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.exec-info {
  flex: 1;
  min-width: 0;
}
.exec-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.exec-desc {
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.pr-tip {
  margin-top: 10px;
}
.request-form {
  padding-top: var(--wd-s2);
}
.poll-tip {
  margin-left: 10px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.unit {
  margin-left: 8px;
  font-size: 12px;
  color: var(--wd-text-3);
}
.drawer-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 2;
  padding: 10px 20px;
  border-top: 1px solid var(--wd-border);
  text-align: right;
  background: var(--wd-surface);
}
</style>
