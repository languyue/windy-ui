import pipelineApi from '../http/Pipeline'
import actionApi from '../http/PipelineAction'
import { toDefinition } from './pipeline-schema'

/**
 * 读取流水线编排并展开为可配置的节点列表（附带执行器 definition）。
 * 返回节点结构：{ stageId, stageName, nodeId, nodeName, actionId, executeType, definition, bindings }
 */
export function loadPipelineNodes(pipelineId) {
  return pipelineApi.queryPipeline(pipelineId).then((res) => {
    let stageList = (res.data && res.data.stageList) || []
    let flat = []
    stageList.forEach((item) => {
      let stageNodes = item.nodes || []
      stageNodes.forEach((node) => {
        flat.push({
          stageId: item.stageId,
          stageName: item.stageName,
          nodeId: node.nodeId,
          nodeName: node.nodeName,
          actionId:
            (node.configDetail && node.configDetail.actionId) ||
            node.actionId,
          executeType: node.executeType || '',
          bindings: { inputs: {}, assertions: {} },
        })
      })
    })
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
            return { actionId: actionId, action: detail.data || {} }
          })
          .catch(() => {
            return { actionId: actionId, action: {} }
          })
      })
    ).then((details) => {
      let definitionMap = {}
      details.forEach((item) => {
        definitionMap[item.actionId] = toDefinition(item.action)
      })
      flat.forEach((node) => {
        node.definition = definitionMap[node.actionId] || toDefinition(null)
        if (!node.executeType) {
          let detail = details.find((e) => e.actionId == node.actionId)
          node.executeType =
            (detail && detail.action && detail.action.executeType) || ''
        }
      })
      return flat
    })
  })
}

/**
 * 把服务绑定的 nodeParams 覆盖值合并到节点 bindings 上（整存整取）
 */
export function applyNodeParams(nodes, nodeParams) {
  let params = nodeParams || []
  ;(nodes || []).forEach((node) => {
    params.forEach((param) => {
      if (param.nodeId && param.nodeId != node.nodeId) {
        return
      }
      if (param.nodeId == null && param.stageId != node.stageId) {
        return
      }
      let scope = param.scope == 'assertions' ? 'assertions' : 'inputs'
      node.bindings[scope][param.key] = param.value
    })
  })
  return nodes
}

/**
 * 节点 bindings → 服务绑定 nodeParams 扁平数组（整存整取）
 */
export function buildNodeParams(pipelineId, nodes) {
  let params = []
  ;(nodes || []).forEach((node) => {
    Object.keys(node.bindings.inputs || {}).forEach((key) => {
      params.push({
        pipelineId: pipelineId,
        stageId: node.stageId,
        nodeId: node.nodeId,
        scope: 'inputs',
        key: key,
        value: node.bindings.inputs[key],
      })
    })
    Object.keys(node.bindings.assertions || {}).forEach((key) => {
      params.push({
        pipelineId: pipelineId,
        stageId: node.stageId,
        nodeId: node.nodeId,
        scope: 'assertions',
        key: key,
        value: node.bindings.assertions[key],
      })
    })
  })
  return params
}

export default {
  loadPipelineNodes,
  applyNodeParams,
  buildNodeParams,
}
