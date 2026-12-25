/*
 * 新流水线编排（模版管理 / 执行工作台）的 Action 定义适配层。
 * 目标结构见 docs/pipeline-param-model-contract.md：
 *   definition = { request, inputs[], assertions[] }
 *
 * 后端 definitionVersion=2 时直接使用 definition；=1 时把旧的
 * paramList / compareResults / actionUrl 适配成同一结构，
 * 保证新页面在参数模型改造前后都能运行。旧页面不引用本文件。
 */

export const OPERATORS = [
  { value: 'eq', label: '等于' },
  { value: 'ne', label: '不等于' },
  { value: 'gt', label: '大于' },
  { value: 'gte', label: '大于等于' },
  { value: 'lt', label: '小于' },
  { value: 'lte', label: '小于等于' },
]

export const INPUT_VALUE_TYPES = [
  { value: 'string', label: '文本' },
  { value: 'integer', label: '整数' },
  { value: 'boolean', label: '布尔' },
  { value: 'enum', label: '枚举' },
  { value: 'task', label: '用例任务' },
  { value: 'env', label: '环境' },
]

export const BODY_TYPES = [
  { value: 'json', label: 'JSON' },
  { value: 'form-data', label: 'form-data' },
  { value: 'x-www-form-urlencoded', label: 'x-www-form-urlencoded' },
]

const OPERATOR_ALIAS = {
  equal: 'eq',
  equals: 'eq',
  '=': 'eq',
  '==': 'eq',
  '!=': 'ne',
  '<>': 'ne',
  not_equal: 'ne',
  not_same: 'ne',
  '>': 'gt',
  '>=': 'gte',
  '<': 'lt',
  '<=': 'lte',
}

export function normalizeOperator(operator) {
  if (operator === undefined || operator === null || operator === '') {
    return 'eq'
  }
  let key = String(operator).trim().toLowerCase()
  return OPERATOR_ALIAS[key] || key
}

// 后端 CompareFactory 只识别旧 CompareType 的操作符，写回 compareInfo 时需要映射；
// eq 按值类型区分：数字用 "="，文本/布尔用 equal
const LEGACY_OPERATOR = {
  ne: 'not_equal',
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
}

export function toLegacyOperator(operator, valueType) {
  let value = normalizeOperator(operator)
  if (value == 'eq') {
    return normalizeValueType(valueType) == 'integer' ? '=' : 'equal'
  }
  return LEGACY_OPERATOR[value] || operator
}

export function operatorLabel(operator) {
  let value = normalizeOperator(operator)
  let item = OPERATORS.find((e) => e.value == value)
  return item ? item.label : value
}

export function normalizeValueType(type, sample) {
  switch (String(type || '').toLowerCase()) {
    case 'integer':
    case 'int':
    case 'number':
    case 'float':
    case 'double':
      return 'integer'
    case 'boolean':
    case 'bool':
      return 'boolean'
    case 'select':
    case 'enum':
      return 'enum'
    case 'task':
      return 'task'
    case 'env':
      return 'env'
    case 'string':
    case 'text':
      return 'string'
  }
  // 老数据里 waitTime 这类参数没有 type，只能按默认值推断
  if (typeof sample == 'number') {
    return 'integer'
  }
  if (typeof sample == 'boolean') {
    return 'boolean'
  }
  return 'string'
}

export function valueTypeLabel(type) {
  let item = INPUT_VALUE_TYPES.find((e) => e.value == type)
  return item ? item.label : type
}

function emptyDefinition() {
  return { request: null, inputs: [], assertions: [] }
}

function normalizeDefinition(definition) {
  let def = JSON.parse(JSON.stringify(definition || {}))
  def.inputs = (def.inputs || []).map((e) => {
    return Object.assign({}, e, {
      key: e.key,
      label: e.label || e.key,
      valueType: normalizeValueType(e.valueType, e.defaultValue),
      required: e.required === undefined ? false : !!e.required,
      editableAt: e.editableAt || ['stage'],
      optionsSource: e.optionsSource || (e.valueType == 'enum' ? 'custom' : ''),
      options: e.options || [],
    })
  })
  def.assertions = (def.assertions || []).map((e) => {
    return Object.assign({}, e, {
      key: e.key,
      label: e.label || e.key,
      operator: normalizeOperator(e.operator),
      valueType: normalizeValueType(e.valueType, e.defaultValue),
      showCompare: e.showCompare === undefined ? true : !!e.showCompare,
      editableAt: e.editableAt || ['stage'],
      required: e.required === undefined ? true : !!e.required,
    })
  })
  def.request = def.request || null
  return def
}

// 旧数据里环境 / 任务参数统一存成 type=select，没有独立类型标记，按参数名还原语义
const LEGACY_SELECT_TYPE_BY_KEY = {
  envId: 'env',
  taskId: 'task',
}

// 旧结构 → 目标结构。迁移完成后由后端删除旧字段，这里只做兜底
function legacyDefinition(action) {
  let def = emptyDefinition()

  def.inputs = (action.paramList || []).map((e) => {
    let valueType = normalizeValueType(e.type, e.value)
    if (valueType == 'enum' && LEGACY_SELECT_TYPE_BY_KEY[e.name]) {
      valueType = LEGACY_SELECT_TYPE_BY_KEY[e.name]
    }
    let input = {
      key: e.name,
      label: e.description || e.name,
      valueType: valueType,
      required: false,
      defaultValue: e.value === undefined ? null : e.value,
      editableAt: ['stage'],
    }
    if (valueType == 'enum') {
      input.optionsSource = 'custom'
      input.options = []
    }
    if (valueType == 'task') {
      input.optionsSource = 'task'
      input.required = true
    }
    if (valueType == 'env') {
      input.optionsSource = 'env'
      input.required = true
    }
    return input
  })

  def.assertions = (action.compareResults || []).map((e) => {
    return {
      key: e.compareKey,
      label: e.description || e.compareKey,
      operator: normalizeOperator(e.operator),
      valueType: normalizeValueType(e.valueType, e.value),
      defaultValue: e.value === undefined ? null : e.value,
      required: true,
      showCompare: e.showCompare === undefined ? true : !!e.showCompare,
      editableAt: ['stage'],
      validation: {},
    }
  })

  if (action.actionUrl || action.queryUrl || action.script) {
    def.request = {
      method: action.method || 'POST',
      url: action.actionUrl || '',
      bodyType: action.bodyType || 'json',
      queryUrl: action.queryUrl || '',
      queryConfig: action.queryConfig || null,
      poll: action.poll || null,
      headers: action.headers || [],
      script: action.script || '',
    }
  }

  return def
}

/**
 * Action 对象（详情或执行器列表元素）→ definition
 */
export function toDefinition(action) {
  if (!action) {
    return emptyDefinition()
  }
  if (action.definition) {
    return normalizeDefinition(action.definition)
  }
  return legacyDefinition(action)
}

/**
 * definition + bindings → 旧结构，用于兼容未升级的写接口
 */
export function toLegacyConfig(definition, bindings) {
  let values = mergeValues(definition, bindings || {})
  let paramList = {}
  definition.inputs.forEach((e) => {
    paramList[e.key] = values.inputs[e.key]
  })
  let compareInfo = definition.assertions.map((e) => {
    return {
      compareKey: e.key,
      description: e.label,
      operator: toLegacyOperator(e.operator, e.valueType),
      valueType: e.valueType,
      value: values.assertions[e.key],
      showCompare: e.showCompare,
    }
  })
  return {
    paramList: paramList,
    compareInfo: compareInfo,
    actionUrl: definition.request ? definition.request.url : '',
    queryUrl: definition.request ? definition.request.queryUrl : '',
    bodyType: definition.request ? definition.request.bodyType : 'json',
  }
}

export function hasOwn(obj, key) {
  return !!obj && Object.prototype.hasOwnProperty.call(obj, key)
}

/**
 * 合并顺序：defaultValue → bindings
 * key 不存在 = 未设置（回落默认值）；key 存在且为 null = 显式清空
 */
export function mergeValues(definition, bindings) {
  let inputs = {}
  let assertions = {}
  let inputBindings = (bindings && bindings.inputs) || {}
  let assertionBindings = (bindings && bindings.assertions) || {}

  ;(definition.inputs || []).forEach((e) => {
    inputs[e.key] = hasOwn(inputBindings, e.key)
      ? inputBindings[e.key]
      : e.defaultValue
  })
  ;(definition.assertions || []).forEach((e) => {
    assertions[e.key] = hasOwn(assertionBindings, e.key)
      ? assertionBindings[e.key]
      : e.defaultValue
  })
  return { inputs: inputs, assertions: assertions }
}

export function emptyBindings() {
  return { inputs: {}, assertions: {} }
}

// 后端可能返回 { inputs: null } 这类空结构，统一成可安全读写的对象
export function normalizeBindings(bindings) {
  let data = bindings || {}
  return {
    inputs: data.inputs || {},
    assertions: data.assertions || {},
  }
}

/**
 * 覆盖值：只有用户显式设置过的键才进 bindings
 */
export function setBinding(bindings, scope, key, value) {
  if (!bindings[scope]) {
    bindings[scope] = {}
  }
  bindings[scope][key] = value
}

export function clearBinding(bindings, scope, key) {
  if (bindings[scope] && hasOwn(bindings[scope], key)) {
    delete bindings[scope][key]
  }
}

function isEmptyValue(value) {
  return value === undefined || value === null || value === ''
}

/**
 * 收集节点必填参数 / 断言缺失项，返回结构化结果供运行前预检定位：
 * { stageId, nodeId, nodeName, scope, key, label, message }
 */
export function missingFields(node) {
  if (!node) {
    return []
  }
  let missing = []
  let definition = node.definition || emptyDefinition()
  let values = mergeValues(definition, node.bindings || {})
  let nodeName = node.actionName || node.nodeName || '未命名节点'
  let base = {
    stageId: node.stageId || '',
    nodeId: node.nodeId || '',
    nodeName: nodeName,
  }

  definition.inputs.forEach((e) => {
    if (!e.required) {
      return
    }
    if (isEmptyValue(values.inputs[e.key])) {
      missing.push(
        Object.assign({}, base, {
          scope: 'inputs',
          key: e.key,
          label: e.label || e.key,
          message: `节点【${nodeName}】缺少必填参数【${e.label}】`,
        })
      )
    }
  })

  definition.assertions.forEach((e) => {
    if (!e.required) {
      return
    }
    if (isEmptyValue(values.assertions[e.key])) {
      missing.push(
        Object.assign({}, base, {
          scope: 'assertions',
          key: e.key,
          label: e.label || e.key,
          message: `节点【${nodeName}】缺少断言【${e.label}】的期望值`,
        })
      )
    }
  })

  return missing
}

/**
 * 节点参数校验，返回全部问题由调用方决定是否阻断：
 * 编排保存只提示（允许带缺失保存），运行前必须阻断
 */
export function validateNode(node) {
  return missingFields(node).map((item) => item.message)
}

let idSeed = 0

export function newLocalId(prefix) {
  idSeed++
  return (
    (prefix || 'TMP') +
    '-' +
    Date.now().toString(36) +
    idSeed.toString(36) +
    Math.random().toString(36).slice(2, 6)
  )
}

export function newStageId() {
  return newLocalId('ST')
}

export function newStage() {
  return {
    stageId: newStageId(),
    stageName: '',
    // 兼容字段：阶段内节点同属一种节点类型时写回，供旧页面展示；混合类型时为空
    configId: '',
    nodes: [],
  }
}

export function newEditorNode(action, configId) {
  return {
    nodeId: newLocalId('EN'),
    actionId: action.actionId,
    actionName: action.actionName,
    // 节点类型（node_config.nodeId）下沉到执行器维度，允许同阶段混合类型
    configId: configId || action.nodeId || '',
    executeType: action.executeType,
    // 并行节点在流水线启动时立即下发，不等待前序节点
    parallel: false,
    definition: toDefinition(action),
    bindings: emptyBindings(),
  }
}

/**
 * 后端 stageList → 编辑器 stages
 * backend: [{stageId, stageName, configId, nodes:[{nodeId, nodeName, configDetail, bindings}]}]
 */
export function stageListToEditor(stageList) {
  return (stageList || []).map((stage) => {
    return {
      stageId: stage.stageId || newStageId(),
      stageName: stage.stageName,
      configId: stage.configId,
      nodes: (stage.nodes || []).map((node) => {
        let detail = node.configDetail || {}
        return {
          nodeId: node.nodeId || newLocalId('EN'),
          actionId: detail.actionId,
          actionName: node.nodeName,
          // 类型不入库，由编辑器加载执行器后按 actionId 反查回填，失败时用阶段 configId 兜底
          configId: '',
          executeType: node.executeType || '',
          parallel: !!node.parallel,
          // definition 需要按 actionId 再查一次，这里先留空
          definition: null,
          // 保留原始 configDetail：用户没打开过配置时原样写回，避免旧数据丢失
          legacy: detail,
          bindings: node.bindings
            ? normalizeBindings(node.bindings)
            : bindingsFromLegacy(detail),
        }
      }),
    }
  })
}

// 旧数据没有 bindings，用 configDetail.paramList / compareInfo 还原覆盖值
export function bindingsFromLegacy(detail) {
  let bindings = emptyBindings()
  let paramList = detail.paramList || {}
  if (paramList && !Array.isArray(paramList)) {
    Object.keys(paramList).forEach((key) => {
      bindings.inputs[key] = paramList[key]
    })
  }
  let compareInfo = detail.compareInfo || []
  compareInfo.forEach((e) => {
    if (e && e.compareKey) {
      bindings.assertions[e.compareKey] = e.value
    }
  })
  return bindings
}

/**
 * 编辑器 stages → 后端 stageList
 * 同时写 bindings 与旧结构：新后端只读 bindings，旧后端只读 configDetail，
 * 两种实现都能正确保存
 */
export function editorToStageList(stages) {
  return (stages || []).map((stage, stageIndex) => {
    return {
      stageId: stage.stageId,
      stageName: stage.stageName,
      configId: stage.configId,
      type: stageIndex,
      nodes: (stage.nodes || []).map((node) => {
        let configDetail = node.legacy
        if (node.definition) {
          let legacy = toLegacyConfig(node.definition, node.bindings)
          configDetail = {
            actionId: node.actionId,
            paramList: legacy.paramList,
            compareInfo: legacy.compareInfo,
          }
        }
        if (!configDetail) {
          configDetail = { actionId: node.actionId }
        }
        return {
          nodeId: node.nodeId,
          nodeName: node.actionName,
          type: stageIndex,
          stageId: stage.stageId,
          parallel: !!node.parallel,
          configDetail: configDetail,
          bindings: normalizeBindings(node.bindings),
        }
      }),
    }
  })
}

/**
 * 阶段内只有一种节点类型时写回 configId（旧页面展示用），混合类型时留空
 */
export function stageConfigId(stage) {
  let types = ((stage && stage.nodes) || [])
    .map((node) => node.configId)
    .filter((e) => !!e)
  let unique = []
  types.forEach((type) => {
    if (!unique.includes(type)) {
      unique.push(type)
    }
  })
  return unique.length === 1 ? unique[0] : ''
}

/**
 * 收集全部节点的必填参数/断言缺失信息
 */
export function collectParamWarnings(stages) {
  let warnings = []
  ;(stages || []).forEach((stage) => {
    let nodes = (stage && stage.nodes) || []
    nodes.forEach((node) => {
      if (node.definition) {
        let target = node.stageId
          ? node
          : Object.assign({}, node, { stageId: stage.stageId })
        warnings = warnings.concat(validateNode(target))
      }
    })
  })
  return warnings
}

/**
 * 编排阶段快照，用于判断编辑器是否存在未保存的改动
 */
export function stageSnapshot(stages) {
  return JSON.stringify(
    (stages || []).map((stage) => {
      return {
        stageId: stage.stageId,
        stageName: stage.stageName,
        nodes: (stage.nodes || []).map((node) => {
          return {
            nodeId: node.nodeId,
            actionId: node.actionId,
            actionName: node.actionName,
            configId: node.configId,
            executeType: node.executeType,
            parallel: !!node.parallel,
            definition: node.definition || null,
            bindings: normalizeBindings(node.bindings),
          }
        }),
      }
    })
  )
}

export const STAGE_OPTIONS = [
  { value: 'dev', label: '开发' },
  { value: 'pr', label: 'PR发布' },
  { value: 'staging', label: '预发' },
  { value: 'prod', label: '生产' },
]

export function stageLabel(stage) {
  let item = STAGE_OPTIONS.find((e) => e.value == stage)
  return item ? item.label : stage
}

// 流水线阶段 → 可选部署环境级别（EnvVO.envLevel：1开发 2测试 3预发 4生产 9自定义）
// PR发布属于开发环境内子阶段；存量未声明阶段的流水线按开发环境处理
const STAGE_ENV_LEVELS = {
  dev: [1, 2, 9],
  pr: [1, 2, 9],
  staging: [3],
  prod: [4],
}

export function envLevelsForStage(stage) {
  let key = String(stage || '').trim().toLowerCase() || 'dev'
  return STAGE_ENV_LEVELS[key] || null
}
