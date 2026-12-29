/*
 * 纯前端 Action 节点测试引擎。
 * 与后端 RequestContextBuilder + HttpScriptExecutor + HttpTrigger + Compare 语义保持一致，
 * 用于在 Action 管理页验证请求组装、脚本执行与结果断言。
 */
import axios from 'axios'

export const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]

export const BODY_TYPES = [
  { value: 'json', label: 'JSON' },
  { value: 'form-data', label: 'form-data' },
  { value: 'x-www-form-urlencoded', label: 'x-www-form-urlencoded' },
]

export const PARAM_POSITIONS = [
  { value: 'Body', label: 'Body' },
  { value: 'Query', label: 'Query' },
  { value: 'Path', label: 'Path' },
  { value: 'Header', label: 'Header' },
]

export const PARAM_TYPES = [
  { value: 'String', label: '字符串 String' },
  { value: 'Integer', label: '整数 Integer' },
  { value: 'Boolean', label: '布尔 Boolean' },
  { value: 'Double', label: '小数 Double' },
  { value: 'Map', label: '对象 Map' },
  { value: 'Array', label: '数组 Array' },
]

export const ASSERT_VALUE_TYPES = [
  { value: 'String', label: '字符串' },
  { value: 'Integer', label: '数字' },
  { value: 'Boolean', label: '布尔' },
]

export const ASSERT_OPERATORS = [
  { value: 'equal', label: '等于（字符串/值）' },
  { value: 'not_equal', label: '不等于（字符串/值）' },
  { value: '=', label: '等于（数字）' },
  { value: '>', label: '大于' },
  { value: '>=', label: '大于等于' },
  { value: '<', label: '小于' },
  { value: '<=', label: '小于等于' },
  { value: 'not_null', label: '不为空' },
]

const BODY_METHODS = ['POST', 'PUT', 'PATCH']

export function isNotBlank(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function hasOwn(obj, key) {
  return !!obj && Object.prototype.hasOwnProperty.call(obj, key)
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function normalizeMethod(method) {
  return isNotBlank(method)
    ? String(method).trim().toUpperCase()
    : 'POST'
}

function normalizeHeaders(headers) {
  const result = {}
  if (!headers) {
    return result
  }
  if (Array.isArray(headers)) {
    headers.forEach((item) => {
      let key = item && (item.key || item.name)
      if (isNotBlank(key) && item.value !== undefined && item.value !== null) {
        result[String(key)] = String(item.value)
      }
    })
    return result
  }
  if (typeof headers === 'object') {
    Object.keys(headers).forEach((key) => {
      if (isNotBlank(key) && headers[key] !== undefined && headers[key] !== null) {
        result[key] = String(headers[key])
      }
    })
  }
  return result
}

function normalizeParamList(list, defaultPosition) {
  return (list || [])
    .filter((item) => item && isNotBlank(item.name))
    .map((item) => {
      return {
        name: String(item.name).trim(),
        description: item.description || '',
        position: item.position || defaultPosition,
        type: item.type || 'String',
        value:
          item.value === undefined || item.value === null
            ? ''
            : String(item.value),
      }
    })
}

export function normalizeHttpConfig(config) {
  const source = config || {}
  const paramList = normalizeParamList(source.paramList, 'Body')
  const querySource = source.queryConfig || {}
  const queryParamList = normalizeParamList(querySource.paramList, 'Query')
  const compareResults = (source.compareResults || source.compareList || [])
    .filter((item) => item && isNotBlank(item.compareKey))
    .map((item) => {
      return {
        compareKey: String(item.compareKey).trim(),
        description: item.description || '',
        valueType: item.valueType || 'String',
        operator: item.operator || 'equal',
        value:
          item.value === undefined || item.value === null
            ? ''
            : String(item.value),
        showCompare: item.showCompare === undefined ? true : !!item.showCompare,
      }
    })
  let loopExpression = source.loopExpression || source.loopQuery || null
  if (loopExpression && !isNotBlank(loopExpression.compareKey)) {
    loopExpression = null
  }
  return {
    method: normalizeMethod(source.method),
    actionUrl: source.actionUrl || '',
    bodyType: source.bodyType || 'json',
    headers: normalizeHeaders(source.headers),
    paramList,
    compareResults,
    queryUrl: source.queryUrl || '',
    queryConfig: source.queryUrl
      ? {
          method: isNotBlank(querySource.method)
            ? String(querySource.method).trim().toUpperCase()
            : 'GET',
          bodyType: querySource.bodyType || 'json',
          paramList: queryParamList,
        }
      : null,
    loopExpression: loopExpression
      ? {
          compareKey: loopExpression.compareKey || '',
          description: loopExpression.description || '',
          valueType: loopExpression.valueType || 'String',
          operator: loopExpression.operator || 'equal',
          value:
            loopExpression.value === undefined || loopExpression.value === null
              ? ''
              : String(loopExpression.value),
        }
      : null,
    script: source.script || '',
  }
}

/**
 * 对应后端 ParamValueCaster：按参数声明类型还原字符串，解析失败保留原始文本
 */
export function castParamValue(value, type) {
  if (value === undefined || value === null || !type) {
    return value
  }
  if (typeof value !== 'string') {
    if ((type === 'Integer' || type === 'Long') && typeof value === 'number') {
      return Math.trunc(value)
    }
    if ((type === 'Double' || type === 'Float') && typeof value === 'number') {
      return value
    }
    return value
  }
  if (type === 'String' || type === 'Object') {
    return value
  }
  if (type === 'Boolean') {
    return value.toLowerCase() === 'true'
  }
  if (type === 'Integer' || type === 'Long') {
    const text = value.trim()
    if (!/^[+-]?\d+$/.test(text)) {
      return value
    }
    const num = Number(text)
    return Number.isFinite(num) ? num : value
  }
  if (type === 'Double' || type === 'Float') {
    const text = value.trim()
    if (text === '' || isNaN(Number(text))) {
      return value
    }
    return Number(text)
  }
  if (type === 'Map' || type === 'Array') {
    const text = value.trim()
    if (!text) {
      return value
    }
    try {
      const parsed = JSON.parse(text)
      if (type === 'Map' && isPlainObject(parsed)) {
        return parsed
      }
      if (type === 'Array' && Array.isArray(parsed)) {
        return parsed
      }
      return value
    } catch (e) {
      return value
    }
  }
  return value
}

export function resolveParams(config, inputValues) {
  const values = inputValues || {}
  const params = {}
  ;(config.paramList || []).forEach((param) => {
    const raw = hasOwn(values, param.name) ? values[param.name] : param.value
    params[param.name] = castParamValue(raw, param.type)
  })
  return params
}

function encodeQueryPart(value) {
  if (value === null || value === undefined) {
    return ''
  }
  // 与 Java URLEncoder 保持一致：空格编码成 +
  return encodeURIComponent(String(value)).replace(/%20/g, '+')
}

function appendQuery(url, queryLine) {
  const baseUrl = url || ''
  if (!queryLine) {
    return baseUrl
  }
  if (!baseUrl.includes('?')) {
    return baseUrl + '?' + queryLine
  }
  if (baseUrl.endsWith('?') || baseUrl.endsWith('&')) {
    return baseUrl + queryLine
  }
  return baseUrl + '&' + queryLine
}

/**
 * 对应后端 RequestContextBuilder.buildHttpContext 的纯 UI 组装逻辑
 */
export function assembleRequest(config, params) {
  const method = normalizeMethod(config.method)
  const headers = Object.assign({}, config.headers || {})
  const body = {}
  const paramList = config.paramList || []
  let url = config.actionUrl || ''

  paramList
    .filter((param) => param.position === 'Header')
    .forEach((param) => {
      const value = params[param.name]
      if (value !== null && value !== undefined) {
        headers[param.name] = String(value)
      }
    })

  paramList
    .filter((param) => param.position === 'Path')
    .forEach((param) => {
      const value = params[param.name]
      const text = value === null || value === undefined ? '' : String(value)
      url = url.split('${' + param.name + '}').join(text)
    })

  const queryParts = []
  paramList
    .filter((param) => param.position === 'Query')
    .forEach((param) => {
      const value = params[param.name]
      const text = value === null || value === undefined ? '' : String(value)
      queryParts.push(
        encodeQueryPart(param.name) + '=' + encodeQueryPart(text)
      )
    })
  url = appendQuery(url, queryParts.join('&'))

  paramList
    .filter((param) => param.position === 'Body')
    .forEach((param) => {
      body[param.name] =
        params[param.name] === undefined ? null : params[param.name]
    })

  return {
    method,
    url,
    headers,
    body,
    bodyType: config.bodyType || 'json',
  }
}

function validateRequestMap(request) {
  if (request === null || request === undefined) {
    return null
  }
  if (!isPlainObject(request)) {
    throw new Error('脚本返回的 request 必须是 JSON 对象')
  }
  return request
}

function interpretEnvelope(envelope) {
  if (!envelope || typeof envelope !== 'object') {
    throw new Error('脚本返回值无法解析')
  }
  const result = envelope.result
  if (result === undefined || result === null) {
    return { kind: 'request', request: validateRequestMap(envelope.request) }
  }
  if (!isPlainObject(result)) {
    throw new Error('脚本返回值必须是 JSON 对象')
  }
  if (
    hasOwn(result, 'request') &&
    result.request !== null &&
    result.request !== undefined
  ) {
    return { kind: 'request', request: validateRequestMap(result.request) }
  }
  if (hasOwn(result, 'data')) {
    if (!isPlainObject(result.data)) {
      throw new Error('脚本返回的 data 必须是 JSON 对象')
    }
    return { kind: 'data', data: result.data }
  }
  return { kind: 'data', data: result }
}

/**
 * 对应后端 HttpScriptExecutor.execute 的返回语义
 */
export function executeScript(script, ctx) {
  if (!isNotBlank(script)) {
    return { kind: 'request', request: null }
  }
  let ctxCopy
  try {
    ctxCopy = JSON.parse(JSON.stringify(ctx))
  } catch (e) {
    throw new Error('脚本上下文序列化失败: ' + (e.message || e))
  }
  let result
  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function('ctx', script)
    result = fn(ctxCopy)
  } catch (e) {
    throw new Error('脚本执行失败: ' + (e && e.message ? e.message : e))
  }
  let envelope
  try {
    const resultValue = result === undefined ? null : result
    envelope = JSON.parse(
      JSON.stringify({ result: resultValue, request: ctxCopy.request })
    )
  } catch (e) {
    throw new Error('脚本返回值无法序列化: ' + (e && e.message ? e.message : e))
  }
  return interpretEnvelope(envelope)
}

/**
 * 对应后端 HttpTrigger 对脚本返回 request 的覆盖规则：存在的字段才覆盖
 */
export function applyScriptRequest(base, override) {
  if (!override) {
    return base
  }
  const next = Object.assign({}, base, {
    headers: Object.assign({}, base.headers || {}),
    body: Object.assign({}, base.body || {}),
  })
  if (hasOwn(override, 'method') && override.method != null) {
    next.method = normalizeMethod(String(override.method))
  }
  if (hasOwn(override, 'url') && override.url != null) {
    next.url = String(override.url).trim()
  }
  if (hasOwn(override, 'bodyType') && override.bodyType != null) {
    const bodyType = String(override.bodyType).trim()
    next.bodyType = bodyType || base.bodyType || 'json'
  }
  if (hasOwn(override, 'headers') && override.headers !== undefined) {
    if (override.headers === null) {
      next.headers = {}
    } else if (!isPlainObject(override.headers)) {
      throw new Error('脚本返回的 request.headers 必须是对象')
    } else {
      const headers = {}
      Object.keys(override.headers).forEach((key) => {
        const value = override.headers[key]
        if (!isNotBlank(key) || value === null || value === undefined) {
          return
        }
        headers[key] = String(value)
      })
      next.headers = headers
    }
  }
  if (hasOwn(override, 'body') && override.body !== undefined) {
    const value = override.body
    if (value === null) {
      next.body = {}
    } else if (isPlainObject(value)) {
      next.body = Object.assign({}, value)
    } else if (typeof value === 'string') {
      if (!value.trim()) {
        next.body = {}
      } else {
        try {
          const parsed = JSON.parse(value)
          if (!isPlainObject(parsed)) {
            throw new Error('not object')
          }
          next.body = parsed
        } catch (e) {
          throw new Error('脚本返回的 request.body 不是合法 JSON 对象')
        }
      }
    } else {
      throw new Error('脚本返回的 request.body 必须是对象')
    }
  }
  return next
}

/**
 * 响应字段路径提取：对应后端 ResponseValueExtractor，
 * 支持 a.b.c / a[0].b / a.0.b 与 $ 前缀
 */
export function extractJsonPath(source, path) {
  if (
    source === null ||
    source === undefined ||
    path === null ||
    path === undefined
  ) {
    return null
  }
  let normalized = String(path).trim()
  if (!normalized) {
    return null
  }
  if (normalized.charAt(0) === '$') {
    normalized = normalized.slice(1)
  }
  normalized = normalized.replace(/\[/g, '.').replace(/\]/g, '')
  while (normalized.charAt(0) === '.') {
    normalized = normalized.slice(1)
  }
  if (!normalized) {
    return source
  }
  let current = source
  const segments = normalized.split('.')
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]
    if (!segment) {
      continue
    }
    if (current === null || current === undefined) {
      return null
    }
    if (Array.isArray(current)) {
      if (!/^-?\d+$/.test(segment)) {
        return null
      }
      const index = Number(segment)
      current = index >= 0 && index < current.length ? current[index] : null
      continue
    }
    if (typeof current === 'object') {
      current = hasOwn(current, segment) ? current[segment] : null
      continue
    }
    return null
  }
  return current
}

function isNumericValueType(valueType) {
  const type = String(valueType || '')
    .trim()
    .toLowerCase()
  return ['integer', 'int', 'long', 'number', 'float', 'double'].includes(
    type
  )
}

function normalizeAssertOperator(operator, valueType) {
  const value = String(operator || 'equal')
    .trim()
    .toLowerCase()
  if (value === 'eq' || value === '==') {
    return isNumericValueType(valueType) ? '=' : 'equal'
  }
  if (value === 'equals') {
    return 'equal'
  }
  if (
    value === 'ne' ||
    value === '!=' ||
    value === '<>' ||
    value === 'not_same' ||
    value === 'notequal'
  ) {
    return 'not_equal'
  }
  if (value === 'gt') {
    return '>'
  }
  if (value === 'gte') {
    return '>='
  }
  if (value === 'lt') {
    return '<'
  }
  if (value === 'lte') {
    return '<='
  }
  return value
}

function parseNumberValue(value) {
  if (value === null || value === undefined) {
    return null
  }
  const text = String(value).trim()
  if (text === '' || text.toLowerCase() === 'null') {
    return null
  }
  const num = Number(text)
  return isNaN(num) ? null : num
}

function parseArrayValue(value) {
  if (Array.isArray(value)) {
    return value
  }
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) {
        return parsed
      }
    } catch (e) {
      return null
    }
  }
  return null
}

function normalizeOgnlPath(prop) {
  const text = String(prop || '').trim()
  if (!text) {
    return ''
  }
  return text.replace(/\[\s*['"]([^'"]+)['"]\s*\]/g, '.$1').replace(/^\.+/, '')
}

function parseArrayExpect(value) {
  const text = String(value === null || value === undefined ? '' : value)
  const match = /\{(.*?)\}(.*)/.exec(text)
  if (!match) {
    return { propertyKey: '', expectValue: text }
  }
  return { propertyKey: match[1], expectValue: match[2] }
}

function arrayItemMatches(item, entry) {
  const key = normalizeOgnlPath(entry.propertyKey)
  if (!key) {
    return String(item) === entry.expectValue
  }
  return String(extractJsonPath(item, key)) === entry.expectValue
}

function parseJsonLoose(value) {
  if (value !== null && typeof value === 'object') {
    return value
  }
  const text = String(value === null || value === undefined ? '' : value).trim()
  if (!text) {
    return null
  }
  try {
    return JSON.parse(text)
  } catch (e) {
    return null
  }
}

function flattenJsonLeaves(value, prefix, result) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const path = prefix ? prefix + '.' + index : String(index)
      if (item !== null && typeof item === 'object') {
        flattenJsonLeaves(item, path, result)
      } else {
        result[path] = item
      }
    })
    return
  }
  if (value !== null && typeof value === 'object') {
    Object.keys(value).forEach((key) => {
      const path = prefix ? prefix + '.' + key : key
      const child = value[key]
      if (child !== null && typeof child === 'object') {
        flattenJsonLeaves(child, path, result)
      } else {
        result[path] = child
      }
    })
    return
  }
  result[prefix] = value
}

function compareJsonSubset(actual, expected) {
  if (
    actual === null ||
    actual === undefined ||
    typeof actual !== 'object' ||
    Array.isArray(actual) ||
    expected === null ||
    expected === undefined ||
    typeof expected !== 'object' ||
    Array.isArray(expected)
  ) {
    return false
  }
  const actualLeaves = {}
  const expectLeaves = {}
  flattenJsonLeaves(actual, '', actualLeaves)
  flattenJsonLeaves(expected, '', expectLeaves)
  return Object.keys(expectLeaves).every(
    (key) => hasOwn(actualLeaves, key) && actualLeaves[key] === expectLeaves[key]
  )
}

function compareValues(actual, expected, operator) {
  if (operator === 'equal') {
    const ok = String(actual) === expected
    return {
      passed: ok,
      message: ok
        ? ''
        : `响应值 ${String(actual)} 与期望值 ${expected} 不相等`,
    }
  }
  if (operator === 'not_equal') {
    const ok = String(actual) !== expected
    return {
      passed: ok,
      message: ok
        ? ''
        : `响应值 ${String(actual)} 与期望值 ${expected} 相同`,
    }
  }
  if (operator === 'not_null') {
    const ok =
      actual !== null &&
      actual !== undefined &&
      String(actual).trim() !== ''
    return { passed: ok, message: ok ? '' : '响应值为空' }
  }
  if (operator === '=') {
    const actualText = String(actual).trim()
    const expectText = String(expected).trim()
    let ok = false
    let valid = false
    if (/^[+-]?\d+$/.test(actualText) && /^[+-]?\d+$/.test(expectText)) {
      ok = Number(actualText) === Number(expectText)
      valid = true
    } else {
      const a = parseNumberValue(actual)
      const e = parseNumberValue(expected)
      if (a === null || e === null) {
        valid = false
      } else {
        ok = a === e
        valid = true
      }
    }
    return {
      passed: valid && ok,
      message: valid && ok ? '' : `期望值 ${expected}，实际值 ${String(actual)}`,
    }
  }
  if (['>', '>=', '<', '<='].includes(operator)) {
    const a = parseNumberValue(actual)
    if (a === null) {
      return { passed: false, message: '响应值不是数字' }
    }
    const e = parseNumberValue(expected)
    if (e === null) {
      return { passed: false, message: '期望值不是数字' }
    }
    let ok = false
    if (operator === '>') {
      ok = a > e
    } else if (operator === '>=') {
      ok = a >= e
    } else if (operator === '<') {
      ok = a < e
    } else {
      ok = a <= e
    }
    return {
      passed: ok,
      message: ok ? '' : `响应值 ${a} 不满足 ${operator} ${e}`,
    }
  }
  if (operator === 'enum_match') {
    if (String(expected).trim() === '') {
      return { passed: false, message: '期望值不能为空' }
    }
    const ok = String(expected).split(',').includes(String(actual))
    return {
      passed: ok,
      message: ok
        ? ''
        : `响应值 ${String(actual)} 不在枚举值 [${expected}] 中`,
    }
  }
  if (operator === 'array_item_match' || operator === 'none_item_match') {
    const list = parseArrayValue(actual)
    if (!list || !list.length) {
      // 与后端 ArrayMatchCompare / NoneMatchCompare 保持一致：
      // 数组为空或无法解析时，array_item_match 失败，none_item_match 通过
      if (operator === 'array_item_match') {
        return {
          passed: false,
          message: list ? '响应数组为空' : '响应值不是数组',
        }
      }
      return { passed: true, message: '' }
    }
    const entry = parseArrayExpect(expected)
    const matched = list.some((item) => arrayItemMatches(item, entry))
    if (operator === 'array_item_match') {
      return {
        passed: matched,
        message: matched ? '' : `响应数组中未找到匹配项 ${expected}`,
      }
    }
    return {
      passed: !matched,
      message: matched ? `响应数组中存在匹配项 ${expected}` : '',
    }
  }
  if (operator === 'json_equal') {
    const actualJson = parseJsonLoose(actual)
    const expectJson = parseJsonLoose(expected)
    if (!compareJsonSubset(actualJson, expectJson)) {
      return { passed: false, message: '响应 JSON 与期望 JSON 不一致' }
    }
    return { passed: true, message: '' }
  }
  if (operator === 'json_list_equal') {
    const actualList = parseJsonLoose(actual)
    const expectList = parseJsonLoose(expected)
    if (!Array.isArray(actualList) || !Array.isArray(expectList)) {
      return { passed: false, message: '响应值或期望值不是合法 JSON 数组' }
    }
    if (expectList.length > actualList.length) {
      return { passed: false, message: '响应 JSON 数组长度小于期望数组' }
    }
    for (let i = 0; i < expectList.length; i++) {
      const expectItem = expectList[i]
      const actualItem = actualList[i]
      const isObjectItem =
        expectItem !== null &&
        typeof expectItem === 'object' &&
        !Array.isArray(expectItem)
      const matched = isObjectItem
        ? compareJsonSubset(actualItem, expectItem)
        : String(actualItem) === String(expectItem)
      if (!matched) {
        return {
          passed: false,
          message: `响应 JSON 数组第 ${i + 1} 项与期望不一致`,
        }
      }
    }
    return { passed: true, message: '' }
  }
  return { passed: false, message: `不支持的操作符 [${operator}]` }
}

const EXTRA_ASSERT_OPERATOR_LABELS = {
  array_item_match: '数组内容匹配',
  none_item_match: '数组内容不存在',
  enum_match: '枚举匹配（逗号分隔）',
  json_equal: 'JSON 对象比对',
  json_list_equal: 'JSON 数组比对',
}

export function assertionOperatorLabel(operator, valueType) {
  const normalized = normalizeAssertOperator(operator, valueType)
  const item = ASSERT_OPERATORS.find((e) => e.value === normalized)
  if (item) {
    return item.label
  }
  return EXTRA_ASSERT_OPERATOR_LABELS[normalized] || normalized
}

export function evaluateAssertions(assertions, data) {
  const input = isPlainObject(data) ? data : {}
  return (assertions || []).map((assertion) => {
    const key = assertion.compareKey
    let actual = extractJsonPath(input, key)
    if ((actual === null || actual === undefined) && hasOwn(input, key)) {
      actual = input[key]
    }
    const expected =
      assertion.value === undefined || assertion.value === null
        ? ''
        : String(assertion.value)
    const operator = normalizeAssertOperator(
      assertion.operator,
      assertion.valueType
    )
    const compared = compareValues(actual, expected, operator)
    return {
      key,
      description: assertion.description || '',
      operator,
      operatorLabel: assertionOperatorLabel(operator),
      expected,
      actual,
      passed: compared.passed,
      message: compared.message || '',
    }
  })
}

function parseResponseData(data) {
  if (data === null || data === undefined) {
    return {}
  }
  if (typeof data === 'string') {
    const text = data.trim()
    if (!text) {
      return {}
    }
    try {
      const parsed = JSON.parse(text)
      return isPlainObject(parsed) ? parsed : { raw: data }
    } catch (e) {
      return { raw: data }
    }
  }
  if (isPlainObject(data)) {
    return data
  }
  return { raw: data }
}

function buildFinalRequest(request, recordId) {
  const method = normalizeMethod(request.method)
  const body = {}
  if (BODY_METHODS.includes(method)) {
    Object.assign(body, request.body || {})
    // 与后端保持一致：请求体附带本次运行记录 Id
    body.recordId = recordId
  }
  return {
    method,
    url: request.url,
    headers: Object.assign({}, request.headers || {}),
    body,
    bodyType: request.bodyType || 'json',
  }
}

function hasContentType(headers) {
  return Object.keys(headers || {}).some(
    (key) => key.toLowerCase() === 'content-type'
  )
}

function deleteContentType(headers) {
  Object.keys(headers || {}).forEach((key) => {
    if (key.toLowerCase() === 'content-type') {
      delete headers[key]
    }
  })
}

async function sendHttp(request, options) {
  const headers = Object.assign({}, request.headers || {})
  const body = request.body || {}
  const method = normalizeMethod(request.method)
  let data
  if (BODY_METHODS.includes(method)) {
    if (request.bodyType === 'form-data') {
      const form = new FormData()
      Object.keys(body).forEach((key) => {
        const value = body[key]
        form.append(key, value === null || value === undefined ? '' : String(value))
      })
      data = form
      // 交给浏览器生成带 boundary 的 Content-Type
      deleteContentType(headers)
    } else if (request.bodyType === 'x-www-form-urlencoded') {
      const search = new URLSearchParams()
      Object.keys(body).forEach((key) => {
        const value = body[key]
        search.append(
          key,
          value === null || value === undefined ? '' : String(value)
        )
      })
      data = search.toString()
      if (!hasContentType(headers)) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8'
      }
    } else {
      data = body
      if (!hasContentType(headers)) {
        headers['Content-Type'] = 'application/json;charset=utf-8'
      }
    }
  }
  const response = await axios.request({
    method,
    url: request.url,
    headers,
    data,
    timeout: (options && options.timeout) || 15000,
    validateStatus: () => true,
    transformResponse: [(value) => value],
  })
  return {
    ok: response.status >= 200 && response.status < 300,
    status: response.status,
    statusText: response.statusText || '',
    headers: Object.assign({}, response.headers || {}),
    rawText:
      response.data === null || response.data === undefined
        ? ''
        : typeof response.data === 'string'
          ? response.data
          : JSON.stringify(response.data, null, 2),
  }
}

/**
 * 执行一次纯前端节点测试，返回结构化结果用于页面展示
 */
export async function runActionTest(configInput, inputValues, options) {
  const startedAt = Date.now()
  const config = normalizeHttpConfig(configInput)
  const params = resolveParams(config, inputValues || {})
  const recordId =
    (options && options.recordId) || 'TEST-' + Date.now().toString(36).toUpperCase()
  const context = {
    recordId,
    historyId: (options && options.historyId) || '',
    nodeId: (options && options.nodeId) || '',
    stageId: (options && options.stageId) || '',
    branch: (options && options.branch) || '',
    pipelineId: (options && options.pipelineId) || '',
  }
  let request = assembleRequest(config, params)
  let scriptMode = false
  let directData = null

  try {
    if (isNotBlank(config.script)) {
      scriptMode = true
      const ctx = {
        params,
        request: JSON.parse(JSON.stringify(request)),
        context,
      }
      const outcome = executeScript(config.script, ctx)
      if (outcome.kind === 'data') {
        directData = outcome.data
      } else if (outcome.request) {
        request = applyScriptRequest(request, outcome.request)
      }
    }

    if (directData !== null) {
      const assertions = evaluateAssertions(config.compareResults, directData)
      return {
        ok: assertions.every((item) => item.passed),
        error: null,
        direct: true,
        scriptMode,
        request: null,
        response: null,
        output: directData,
        assertions,
        context,
        params,
        durationMs: Date.now() - startedAt,
      }
    }

    if (!isNotBlank(request.url)) {
      throw new Error('HTTP 请求地址不能为空')
    }
    const unresolved = request.url.match(/\$\{[^}]+\}/)
    if (unresolved) {
      throw new Error('请求地址存在未替换的变量占位符: ' + unresolved[0])
    }

    const finalRequest = buildFinalRequest(request, recordId)
    const response = await sendHttp(finalRequest, options)
    if (!response.ok) {
      const snippet = response.rawText ? response.rawText.slice(0, 300) : ''
      return {
        ok: false,
        error:
          `HTTP ${response.status}${response.statusText ? ' ' + response.statusText : ''}` +
          (snippet ? ': ' + snippet : ''),
        direct: false,
        scriptMode,
        request: finalRequest,
        response,
        output: null,
        assertions: [],
        context,
        params,
        durationMs: Date.now() - startedAt,
      }
    }
    const output = parseResponseData(response.rawText)
    const assertions = evaluateAssertions(config.compareResults, output)
    return {
      ok: assertions.every((item) => item.passed),
      error: null,
      direct: false,
      scriptMode,
      request: finalRequest,
      response,
      output,
      assertions,
      context,
      params,
      durationMs: Date.now() - startedAt,
    }
  } catch (e) {
    let message = e && e.message ? e.message : String(e)
    if (e && e.isAxiosError && !e.response) {
      message += '（浏览器直连可能被 CORS 拦截，请确认目标接口允许跨域）'
    }
    return {
      ok: false,
      error: message,
      direct: false,
      scriptMode,
      request: null,
      response: null,
      output: null,
      assertions: [],
      context,
      params,
      durationMs: Date.now() - startedAt,
    }
  }
}
