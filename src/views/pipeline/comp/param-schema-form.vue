<template>
  <div class="schema-form">
    <div v-if="!inputs.length" class="empty-tip">该执行器没有可配置参数</div>
    <div v-for="item in inputs" :key="item.key" class="form-row">
      <div class="row-label">
        <span class="label-text">
          {{ item.label }}
          <span v-if="item.required" class="required">*</span>
        </span>
        <el-tooltip
          v-if="item.description"
          effect="dark"
          :content="item.description"
          placement="top"
        >
          <i class="el-icon-question hint-icon"></i>
        </el-tooltip>
        <div class="key-text">{{ item.key }}</div>
      </div>
      <div class="row-control">
        <el-select
          v-if="isSelect(item)"
          :value="displayValue(item)"
          :disabled="!editable(item)"
          size="mini"
          filterable
          clearable
          :placeholder="placeholder(item)"
          style="width: 100%"
          @change="onChange(item, $event)"
        >
          <el-option
            v-for="option in optionsOf(item)"
            :key="option.value"
            :label="option.label"
            :value="option.value"
            :disabled="!!option.disabled"
          ></el-option>
        </el-select>
        <el-switch
          v-else-if="item.valueType == 'boolean'"
          :value="displayValue(item)"
          :disabled="!editable(item)"
          @change="onChange(item, $event)"
        >
        </el-switch>
        <el-input-number
          v-else-if="item.valueType == 'integer'"
          :value="displayValue(item)"
          :disabled="!editable(item)"
          :controls="false"
          :min="rangeOf(item).min"
          :max="rangeOf(item).max"
          :placeholder="placeholder(item)"
          size="mini"
          style="width: 100%"
          @change="onChange(item, $event)"
        >
        </el-input-number>
        <el-input
          v-else
          :value="displayValue(item)"
          :disabled="!editable(item)"
          size="mini"
          clearable
          :placeholder="placeholder(item)"
          @change="onChange(item, $event)"
        >
        </el-input>
      </div>
      <div class="row-state">
        <el-tag
          v-if="hasOverride(item)"
          size="mini"
          type="warning"
          :closable="editable(item)"
          @close="resetToDefault(item)"
          >已覆盖</el-tag
        >
        <span v-else class="inherit-text">默认值</span>
      </div>
    </div>
  </div>
</template>
<script>
import taskApi from '../../../http/Task'
import envApi from '../../../http/Environment'
import {
  hasOwn,
  normalizeValueType,
  valueTypeLabel,
  clearBinding,
  setBinding,
  envLevelsForStage,
} from '../../../lib/pipeline-schema'

export default {
  name: 'ParamSchemaForm',
  props: {
    // definition.inputs[]
    inputs: {
      type: Array,
      default: () => [],
    },
    // bindings.inputs，只放显式覆盖的键
    value: {
      type: Object,
      default: () => ({}),
    },
    editableAt: {
      type: String,
      default: 'stage',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    // 流水线阶段（dev/pr/staging/prod）：部署环境按阶段过滤可选范围
    stage: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      tasks: [],
      envs: [],
      taskLoaded: false,
      taskLoading: false,
      // 任务列表当前对应的服务上下文，切换服务时需要重新拉取
      taskKey: null,
      taskSeq: 0,
      envLoaded: false,
    }
  },
  computed: {
    needsTask() {
      return this.inputs.some((e) => e.valueType == 'task')
    },
    needsEnv() {
      return this.inputs.some((e) => e.valueType == 'env')
    },
    // 按当前流水线阶段过滤可选环境：开发（含PR）可选开发/测试/自定义，预发/生产仅对应级别
    stageEnvs() {
      let allowed = envLevelsForStage(this.stage)
      if (!allowed) {
        return this.envs
      }
      return this.envs.filter((e) => allowed.indexOf(e.envLevel) > -1)
    },
  },
  watch: {
    inputs() {
      this.loadOptions()
    },
    serviceId() {
      this.loadTasks()
    },
    needsTask(value) {
      if (value) {
        this.loadTasks()
      }
    },
    needsEnv(value) {
      if (value) {
        this.loadEnvs()
      }
    },
  },
  methods: {
    loadOptions() {
      if (this.needsTask) {
        this.loadTasks()
      }
      if (this.needsEnv) {
        this.loadEnvs()
      }
    },
    loadTasks() {
      if (!this.needsTask) {
        return
      }
      let key = this.serviceId || ''
      if (this.taskKey === key && (this.taskLoaded || this.taskLoading)) {
        return
      }
      this.taskKey = key
      this.taskLoading = true
      let seq = ++this.taskSeq
      // 有服务上下文时取该服务全部任务，无服务上下文（如模版编排）时取当前用户的任务
      let serviceRequest = this.serviceId
        ? taskApi
            .getAllTaskList(this.serviceId)
            .then((res) => (res && Array.isArray(res.data) ? res.data : []))
            .catch(() => null)
        : Promise.resolve([])
      let userRequest = taskApi
        .getTaskList(1, 1000, '', '')
        .then((res) => {
          let data = (res && res.data) || []
          return Array.isArray(data) ? data : data.data || []
        })
        .catch(() => null)
      Promise.all([serviceRequest, userRequest]).then(
        ([serviceTasks, userTasks]) => {
          if (seq != this.taskSeq) {
            return
          }
          this.taskLoading = false
          if (serviceTasks === null && userTasks === null) {
            this.taskKey = null
            return
          }
          let list = []
          let seen = {}
          let append = (task) => {
            if (!task || !task.taskId || seen[task.taskId]) {
              return
            }
            seen[task.taskId] = true
            list.push({ value: task.taskId, label: task.taskName || task.taskId })
          }
          ;(serviceTasks || []).forEach(append)
          // E2E 任务的 serviceId 为空，按服务查不到，需要用当前用户任务补齐
          ;(userTasks || []).forEach((task) => {
            if (!this.serviceId || !task.serviceId) {
              append(task)
            }
          })
          this.tasks = list
          this.taskLoaded = true
        }
      )
    },
    loadEnvs() {
      if (this.envLoaded) {
        return
      }
      this.envLoaded = true
      envApi
        .getAllEnvs()
        .then((res) => {
          this.envs = (res.data || [])
            .filter((e) => e && e.envId)
            .map((e) => {
              return {
                value: e.envId,
                label: e.envName || e.envId,
                // 后端未设置级别时按「自定义」处理，与 EnvironmentVO 契约一致
                envLevel: e.envLevel == null ? 9 : Number(e.envLevel),
              }
            })
        })
        .catch(() => {
          this.envLoaded = false
        })
    },
    isSelect(item) {
      let type = normalizeValueType(item.valueType, item.defaultValue)
      return ['enum', 'task', 'env'].includes(type)
    },
    optionsOf(item) {
      if (item.valueType == 'task') {
        return this.tasks
      }
      if (item.valueType == 'env') {
        return this.envOptionsFor(item)
      }
      return item.options || []
    },
    // 已绑定的环境若不属于当前阶段，保留回显并标记禁用，避免静默清空历史配置
    envOptionsFor(item) {
      let options = this.stageEnvs
      let current = this.displayValue(item)
      if (current === null || current === undefined || current === '') {
        return options
      }
      if (options.some((e) => e.value == current)) {
        return options
      }
      let bound = this.envs.find((e) => e.value == current)
      if (!bound) {
        return options
      }
      return options.concat([
        {
          value: bound.value,
          label: `${bound.label}（非当前阶段环境）`,
          disabled: true,
        },
      ])
    },
    hasOverride(item) {
      return hasOwn(this.value, item.key)
    },
    displayValue(item) {
      if (this.hasOverride(item)) {
        return this.value[item.key]
      }
      return item.defaultValue
    },
    placeholder(item) {
      let type = valueTypeLabel(
        normalizeValueType(item.valueType, item.defaultValue)
      )
      if (this.hasOverride(item)) {
        return `请输入${type}`
      }
      if (item.defaultValue === null || item.defaultValue === undefined) {
        return `未设置默认值（${type}）`
      }
      return `默认：${item.defaultValue}`
    },
    rangeOf(item) {
      let validation = item.validation || {}
      return {
        min: validation.min === undefined ? -Infinity : validation.min,
        max: validation.max === undefined ? Infinity : validation.max,
      }
    },
    editable(item) {
      if (this.disabled) {
        return false
      }
      // all：不限 editableAt 声明，全部可编辑（开发环境参数配置）
      if (this.editableAt == 'all') {
        return true
      }
      return (item.editableAt || []).includes(this.editableAt)
    },
    onChange(item, value) {
      let bindings = { inputs: Object.assign({}, this.value) }
      // 空串统一按「显式清空」处理，避免 0 与 '' 混淆
      setBinding(bindings, 'inputs', item.key, value === '' ? null : value)
      this.$emit('input', bindings.inputs)
    },
    resetToDefault(item) {
      let bindings = { inputs: Object.assign({}, this.value) }
      clearBinding(bindings, 'inputs', item.key)
      this.$emit('input', bindings.inputs)
    },
  },
  created() {
    this.loadOptions()
  },
}
</script>
<style scoped>
.schema-form {
  width: 100%;
  padding-top: var(--wd-s2);
}
.empty-tip {
  padding: 12px 0;
  color: var(--wd-text-3);
  font-size: 12px;
}
.form-row {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
  padding: 10px 0;
  border-bottom: 1px solid var(--wd-border);
}
.form-row:last-child {
  border-bottom: none;
}
.row-label {
  width: 168px;
  flex-shrink: 0;
}
.label-text {
  font-size: 13px;
  color: var(--wd-text-1);
}
.required {
  color: var(--wd-danger);
  margin-left: 2px;
}
.key-text {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
  margin-top: 2px;
}
.hint-icon {
  color: var(--wd-text-3);
  cursor: pointer;
  margin-left: 4px;
}
.row-control {
  flex: 1;
  min-width: 0;
}
.row-state {
  width: 56px;
  flex-shrink: 0;
  text-align: right;
}
.inherit-text {
  font-size: 11px;
  color: var(--wd-text-3);
}
</style>
