import pipelineApi from '../http/Pipeline'
import actionApi from '../http/PipelineAction'
import {
  toDefinition,
  normalizeBindings,
  bindingsFromLegacy,
  toLegacyConfig,
} from './pipeline-schema'

/**
 * 流水线详情 stageList → 扁平节点列表（附带节点自身的 bindings）
 * 节点结构：{ stageId, stageName, nodeId, nodeName, actionId, executeType, definition, bindings }
 */
function flatNodesFromDetail(detail) {
  let stageList = (detail && detail.stageList) || []
  let flat = []
  stageList.forEach((item) => {
    let stageNodes = item.nodes || []
    stageNodes.forEach((node) => {
      let configDetail = node.configDetail || {}
      flat.push({
        stageId: item.stageId,
        stageName: item.stageName,
        nodeId: node.nodeId,
        nodeName: node.nodeName,
        actionId: configDetail.actionId || node.actionId,
        executeType: node.executeType || '',
        parallel: !!node.parallel,
        definition: null,
        bindings: node.bindings
          ? normalizeBindings(node.bindings)
          : bindingsFromLegacy(configDetail),
      })
    })
  })
  return flat
}

function loadActionDefinitions(flat) {
  let actionIds = []
  flat.forEach((node) => {
    if (node.actionId && !actionIds.includes(node.actionId)) {
      actionIds.push(node.actionId)
    }
  })
  return Promise.all(
    actionIds.map((actionId) => {
      return actionApi
        .getAction(actionId)
        .then((detail) => {
          return { actionId: actionId, action: (detail && detail.data) || {} }
        })
        .catch(() => {
          return { actionId: actionId, action: {} }
        })
    })
  ).then((details) => {
    let definitionMap = {}
    let actionMap = {}
    details.forEach((item) => {
      definitionMap[item.actionId] = toDefinition(item.action)
      actionMap[item.actionId] = item.action || {}
    })
    flat.forEach((node) => {
      node.definition = definitionMap[node.actionId] || toDefinition(null)
      if (!node.executeType) {
        node.executeType = (actionMap[node.actionId] || {}).executeType || ''
      }
    })
    return flat
  })
}

/**
 * 读取流水线详情与可配置节点列表（供运行前参数预检、保存节点参数使用）
 * 返回 { detail, nodes }
 */
export function loadPipelineDetailNodes(pipelineId) {
  return pipelineApi.queryPipeline(pipelineId).then((res) => {
    let detail = (res && res.data) || {}
    let flat = flatNodesFromDetail(detail)
    return loadActionDefinitions(flat).then((nodes) => {
      return { detail: detail, nodes: nodes }
    })
  })
}

/**
 * 读取流水线编排并展开为可配置的节点列表（附带执行器 definition）
 */
export function loadPipelineNodes(pipelineId) {
  return loadPipelineDetailNodes(pipelineId).then((res) => res.nodes)
}

/**
 * 把节点最新的 bindings 写回流水线 stageList（同时同步旧 configDetail 字段）
 */
export function buildStageListWithBindings(stageList, nodes) {
  let nodeMap = {}
  ;(nodes || []).forEach((node) => {
    if (node && node.nodeId) {
      nodeMap[node.nodeId] = node
    }
  })
  return (stageList || []).map((stage) => {
    return Object.assign({}, stage, {
      nodes: (stage.nodes || []).map((node) => {
        let updated = nodeMap[node.nodeId]
        if (!updated) {
          return node
        }
        let bindings = normalizeBindings(updated.bindings)
        let configDetail = Object.assign({}, node.configDetail || {})
        if (updated.definition) {
          let legacy = toLegacyConfig(updated.definition, bindings)
          configDetail = Object.assign(configDetail, {
            actionId: updated.actionId || configDetail.actionId,
            paramList: legacy.paramList,
            compareInfo: legacy.compareInfo,
          })
        } else if (updated.actionId && !configDetail.actionId) {
          configDetail.actionId = updated.actionId
        }
        return Object.assign({}, node, {
          nodeName: updated.nodeName || node.nodeName,
          parallel:
            updated.parallel === undefined
              ? !!node.parallel
              : !!updated.parallel,
          configDetail: configDetail,
          bindings: bindings,
        })
      }),
    })
  })
}

/**
 * 保存运行前就地补齐的节点参数：把 nodes 的 bindings 写回流水线
 */
export function savePipelineNodeBindings(serviceId, detail, nodes) {
  let pipelineId = (detail && detail.pipelineId) || ''
  let payload = {
    pipelineId: pipelineId,
    pipelineName: detail.pipelineName,
    pipelineType: detail.pipelineType,
    executeType: detail.executeType,
    stageList: buildStageListWithBindings(detail.stageList, nodes),
  }
  if (detail.pipelineConfig) {
    payload.pipelineConfig = detail.pipelineConfig
  }
  return pipelineApi.updatePipeline(serviceId, pipelineId, payload)
}
