/*
 * 编排编辑器的节点目录（节点类型 + 执行器缓存）。
 * 节点类型（configId）不随流水线持久化，编辑器需要先拿到全部类型的执行器，
 * 才能按 actionId 反查节点类型、补齐 definition / executeType。
 */
import nodeApi from '../http/NodeBind'
import { toDefinition } from './pipeline-schema'

export function createNodeCatalog() {
  let typeList = []
  let typesPromise = null
  let groups = {}
  let groupPromises = {}
  let actionTypeMap = {}
  let actionsById = {}

  function loadTypes() {
    if (typesPromise) {
      return typesPromise
    }
    typesPromise = nodeApi
      .getAllNodes()
      .then((res) => {
        typeList = res.data || []
        return typeList
      })
      .catch(() => {
        typeList = []
        return typeList
      })
    return typesPromise
  }

  function loadExecutors(configId) {
    if (!configId) {
      return Promise.resolve([])
    }
    if (groups[configId]) {
      return Promise.resolve(groups[configId])
    }
    if (groupPromises[configId]) {
      return groupPromises[configId]
    }
    groupPromises[configId] = nodeApi
      .getNodeActions(configId)
      .then((res) => {
        let list = res.data || []
        groups[configId] = list
        list.forEach((action) => {
          actionTypeMap[action.actionId] = action.nodeId || configId
          actionsById[action.actionId] = action
        })
        return list
      })
      .catch(() => {
        groups[configId] = []
        return []
      })
      .then((list) => {
        delete groupPromises[configId]
        return list
      })
    return groupPromises[configId]
  }

  function loadAllExecutors() {
    return loadTypes().then((types) => {
      return Promise.all(types.map((type) => loadExecutors(type.nodeId)))
    })
  }

  function typeOf(configId) {
    if (!configId) {
      return null
    }
    return typeList.find((e) => e.nodeId == configId) || null
  }

  function typeName(configId) {
    let item = typeOf(configId)
    return item ? item.nodeName : ''
  }

  // actionId → 节点类型（node_config.nodeId）
  function typeOfAction(actionId) {
    return actionTypeMap[actionId] || ''
  }

  function findAction(configId, actionId) {
    let list = groups[configId] || []
    let action = list.find((e) => e.actionId == actionId)
    if (action) {
      return action
    }
    return actionsById[actionId] || null
  }

  return {
    get typeList() {
      return typeList
    },
    get groups() {
      return groups
    },
    loadTypes,
    loadExecutors,
    loadAllExecutors,
    typeOf,
    typeName,
    typeOfAction,
    findAction,
  }
}

/**
 * 给 stageListToEditor 的输出回填节点类型与 definition：
 * 类型优先取 actionId 反查结果，查不到时用阶段兼容字段 configId 兜底
 */
export function enrichEditorStages(stages, catalog) {
  return (stages || []).map((stage) => {
    return Object.assign({}, stage, {
      nodes: (stage.nodes || []).map((node) => {
        let configId =
          node.configId ||
          catalog.typeOfAction(node.actionId) ||
          stage.configId ||
          ''
        let action = catalog.findAction(configId, node.actionId)
        let next = Object.assign({}, node, { configId: configId })
        if (action) {
          next.executeType = node.executeType || action.executeType
          if (!node.definition) {
            next.definition = toDefinition(action)
          }
          if (!next.actionName) {
            next.actionName = action.actionName
          }
        }
        return next
      }),
    })
  })
}

export default {
  createNodeCatalog,
  enrichEditorStages,
}
