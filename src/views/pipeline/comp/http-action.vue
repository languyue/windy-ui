<template>
  <div class="http-config">
    <!-- 请求配置 -->
    <section class="config-section section-request">
      <header class="section-head">
        <div class="section-title-wrap">
          <span class="section-icon"><i class="el-icon-connection"></i></span>
          <div>
            <div class="section-title">请求配置</div>
            <div class="section-desc">
              先按 UI 配置与参数位置组装请求；仅复杂请求才需要脚本在其之上增强或直接产出结果
            </div>
          </div>
        </div>
        <span v-if="hasScript" class="mode-chip">
          <i class="el-icon-magic-stick"></i> 已启用脚本
        </span>
      </header>

      <div class="request-line">
        <el-select
          v-model="local.method"
          size="small"
          class="method-select"
          placeholder="请求方式"
        >
          <el-option
            v-for="method in HTTP_METHODS"
            :key="method"
            :label="method"
            :value="method"
          ></el-option>
        </el-select>
        <el-input
          v-model="local.actionUrl"
          size="small"
          class="url-input"
          placeholder="https://api.example.com/orders/${orderId}"
          @blur="syncActionUrlParams"
          @keyup.enter.native="syncActionUrlParams"
          @paste.native="onActionUrlPaste"
        >
          <template slot="prepend">URL</template>
        </el-input>
      </div>
      <div class="field-hint">
        Path 参数用 <code>${参数名}</code> 占位并自动识别为 Path 参数，URL 中 <code>?</code> 后的查询参数自动识别为 Query 参数；Query / Header / Body
        参数按参数位置自动组装，默认按 POST 请求设计
        <el-button
          v-if="hasActionUrlParams"
          type="text"
          size="mini"
          class="url-parse-btn"
          @click="syncActionUrlParams"
          >立即识别 URL 参数</el-button
        >
      </div>

      <div class="inline-field">
        <span class="field-label">请求体类型</span>
        <el-radio-group v-model="local.bodyType" size="mini">
          <el-radio-button
            v-for="item in BODY_TYPES"
            :key="item.value"
            :label="item.value"
            >{{ item.label }}</el-radio-button
          >
        </el-radio-group>
        <span v-if="bodyIgnored" class="inline-hint">
          <i class="el-icon-warning-outline"></i> 当前方法不发送 Body
        </span>
      </div>

      <div class="sub-title-row">
        <span class="sub-title">请求参数</span>
        <span class="sub-count">{{ paramNames.length }} 个</span>
        <el-button
          type="text"
          size="mini"
          icon="el-icon-plus"
          class="link-btn"
          @click="addParam"
          >新增参数</el-button
        >
      </div>
      <div class="table-wrap">
        <div class="table-row table-head param-cols">
          <span>参数名</span>
          <span>描述</span>
          <span>位置</span>
          <span>类型</span>
          <span>默认值</span>
          <span></span>
        </div>
        <div
          v-for="(item, index) in local.paramList"
          :key="index"
          class="table-row param-cols"
        >
          <el-input
            v-model="item.name"
            size="mini"
            placeholder="如 orderId"
          />
          <el-input
            v-model="item.description"
            size="mini"
            placeholder="参数说明"
          />
          <el-select v-model="item.position" size="mini" placeholder="位置">
            <el-option
              v-for="pos in PARAM_POSITIONS"
              :key="pos.value"
              :label="pos.label"
              :value="pos.value"
            ></el-option>
          </el-select>
          <el-select v-model="item.type" size="mini" placeholder="类型">
            <el-option
              v-for="type in PARAM_TYPES"
              :key="type.value"
              :label="type.value"
              :value="type.value"
            ></el-option>
          </el-select>
          <el-input v-model="item.value" size="mini" placeholder="默认值" />
          <el-button
            type="text"
            size="mini"
            icon="el-icon-delete"
            class="row-del"
            title="删除参数"
            @click="removeParam(index)"
          ></el-button>
        </div>
        <div v-if="!local.paramList.length" class="table-empty">
          暂无参数。新增后可在编排节点覆盖默认值，脚本通过
          <code>ctx.params.参数名</code> 读取
        </div>
      </div>
      <div v-if="pathParamHints.length" class="inline-warn">
        <i class="el-icon-warning-outline"></i>
        Path 参数 {{ pathParamHints.join('、') }} 未在请求地址中以
        ${参数名} 形式出现
      </div>

      <div class="script-block" :class="{ 'is-collapsed': !scriptExpanded }">
        <div
          class="sub-title-row script-head script-head--toggle"
          role="button"
          tabindex="0"
          :aria-expanded="scriptExpanded ? 'true' : 'false'"
          @click="toggleScriptPanel"
          @keydown.enter.prevent="toggleScriptPanel"
          @keydown.space.prevent="toggleScriptPanel"
        >
          <i
            class="script-caret"
            :class="scriptExpanded ? 'el-icon-arrow-down' : 'el-icon-arrow-right'"
          ></i>
          <span class="sub-title">执行脚本（可选）</span>
          <span class="runtime-chip">服务端 Nashorn · ES5</span>
          <span class="optional-chip">仅复杂请求需要</span>
          <span v-if="!hasScript" class="optional-chip">默认示例 · 编辑后生效</span>
          <div v-if="hasScript" class="script-actions" @click.stop>
            <el-button
              type="text"
              size="mini"
              class="link-btn"
              @click="clearScript"
              >清空脚本</el-button
            >
          </div>
        </div>
        <template v-if="scriptExpanded">
          <div class="field-hint script-desc">
            只有复杂请求才需要启用脚本（如动态签名鉴权、加解密、按条件改写请求或响应等），普通请求直接用上方
            UI 配置即可。下方为默认示例（不生效），只有编辑后脚本才启用：可基于
            ctx.params 修改请求或直接产出 data，仍走下方断言校验；清空脚本回到纯
            UI 配置模式
          </div>
          <div class="contract-grid">
            <div class="contract-item">
              <code>ctx.params</code>
              <span>按参数声明类型解析后的全部入参（默认值 + 编排节点绑定值）</span>
            </div>
            <div class="contract-item">
              <code>ctx.request</code>
              <span
                >UI 配置组装出的请求：method / url / headers / body /
                bodyType</span
              >
            </div>
            <div class="contract-item">
              <code>ctx.context</code>
              <span
                >运行上下文：recordId / historyId / nodeId / stageId / branch /
                pipelineId</span
              >
            </div>
          </div>
          <div class="return-rules">
            <div>
              <code>return ctx</code> 或
              <code>return { request: { ... } }</code>
              <span>发送修改后的 HTTP 请求，响应进入断言</span>
            </div>
            <div>
              <code>return { data: { ... } }</code> 或直接返回对象
              <span>不发送 HTTP，直接作为节点输出进入断言</span>
            </div>
          </div>
          <div v-if="paramNames.length" class="param-chips">
            <span class="chips-label">可用入参</span>
            <span
              v-for="name in paramNames"
              :key="name"
              class="param-chip"
              title="点击复制引用"
              @click="copyParamRef(name)"
              >ctx.params.{{ name }}</span
            >
          </div>
          <div class="script-editor">
            <CodeEditor
              :key="editorKey"
              :codes="editorCodes"
              language="application/javascript"
              @change="onScriptChange"
            />
          </div>
        </template>
      </div>
    </section>

    <!-- 状态查询与轮询 -->
    <section class="config-section section-query">
      <header class="section-head">
        <div class="section-title-wrap">
          <span class="section-icon"><i class="el-icon-refresh"></i></span>
          <div>
            <div class="section-title">
              状态查询与轮询 <span class="optional-chip">选填</span>
            </div>
            <div class="section-desc">
              不填查询地址表示单次请求，触发响应即节点输出；填写后触发完成会按配置轮询查询该地址
            </div>
          </div>
        </div>
      </header>
      <div class="request-line">
        <el-select
          v-model="local.queryMethod"
          size="small"
          class="method-select"
          placeholder="请求方式"
        >
          <el-option
            v-for="method in HTTP_METHODS"
            :key="method"
            :label="method"
            :value="method"
          ></el-option>
        </el-select>
        <el-input
          v-model="local.queryUrl"
          size="small"
          class="url-input"
          placeholder="留空表示单次请求；填写状态查询地址"
          @blur="syncQueryUrlParams"
          @keyup.enter.native="syncQueryUrlParams"
          @paste.native="onQueryUrlPaste"
        />
      </div>
      <div v-if="!hasQueryUrl" class="field-hint query-inactive-hint">
        <i class="el-icon-info"></i>
        未填写查询地址：触发请求成功后直接读取响应 JSON 作为节点输出并执行断言；下方查询配置在填写查询地址后生效
      </div>
      <div class="inline-field">
        <span class="field-label">请求体类型</span>
        <el-radio-group v-model="local.queryBodyType" size="mini">
          <el-radio-button
            v-for="item in BODY_TYPES"
            :key="item.value"
            :label="item.value"
            >{{ item.label }}</el-radio-button
          >
        </el-radio-group>
        <span v-if="queryBodyIgnored" class="inline-hint">
          <i class="el-icon-warning-outline"></i> 当前方法不发送 Body
        </span>
      </div>
        <div class="sub-title-row">
          <span class="sub-title">查询参数</span>
          <span class="sub-count">{{ queryParamNames.length }} 个</span>
          <el-button
            type="text"
            size="mini"
            icon="el-icon-plus"
            class="link-btn"
            @click="addQueryParam"
            >新增参数</el-button
          >
        </div>
        <div class="table-wrap">
          <div class="table-row table-head param-cols">
            <span>参数名</span>
            <span>描述</span>
            <span>位置</span>
            <span>类型</span>
            <span>默认值</span>
            <span></span>
          </div>
          <div
            v-for="row in queryParamRows"
            :key="'param-' + row.index"
            class="table-row param-cols"
          >
            <el-input
              v-model="row.item.name"
              size="mini"
              placeholder="如 taskId"
            />
            <el-input
              v-model="row.item.description"
              size="mini"
              placeholder="参数说明"
            />
            <el-select
              v-model="row.item.position"
              size="mini"
              placeholder="位置"
            >
              <el-option
                v-for="pos in QUERY_PARAM_POSITIONS"
                :key="pos.value"
                :label="pos.label"
                :value="pos.value"
              ></el-option>
            </el-select>
            <el-select v-model="row.item.type" size="mini" placeholder="类型">
              <el-option
                v-for="type in PARAM_TYPES"
                :key="type.value"
                :label="type.value"
                :value="type.value"
              ></el-option>
            </el-select>
            <el-input
              v-model="row.item.value"
              size="mini"
              placeholder="默认值"
            />
            <el-button
              type="text"
              size="mini"
              icon="el-icon-delete"
              class="row-del"
              title="删除参数"
              @click="removeQueryParam(row.index)"
            ></el-button>
          </div>
          <div v-if="!queryParamRows.length" class="table-empty">
            暂无查询参数（Query / Path / Body）。Path 参数用
            <code>${参数名}</code> 占位，查询地址中 <code>?</code>
            后的参数会自动识别
          </div>
        </div>
        <div v-if="queryPathParamHints.length" class="inline-warn">
          <i class="el-icon-warning-outline"></i>
          Path 参数 {{ queryPathParamHints.join('、') }} 未在查询地址中以
          ${参数名} 形式出现
        </div>
        <div class="field-hint">
          Path 参数用 <code>${参数名}</code> 占位并自动识别为 Path 参数，查询地址中
          <code>?</code> 后的查询参数自动识别为 Query 参数；Query / Path / Body
          参数按参数位置自动组装状态查询请求
        </div>

        <div class="sub-title-row">
          <span class="sub-title">查询请求头 Header</span>
          <span class="optional-chip">私有 API 鉴权</span>
          <span class="sub-count">{{ queryHeaderParams.length }} 个</span>
          <div class="header-actions">
            <el-dropdown trigger="click" @command="addQueryHeader">
              <span class="preset-trigger"
                >常用 Header <i class="el-icon-arrow-down"></i
              ></span>
              <el-dropdown-menu slot="dropdown">
                <el-dropdown-item
                  :command="{
                    name: 'Authorization',
                    description: 'Bearer Token 鉴权',
                    value: 'Bearer ',
                  }"
                  >Authorization: Bearer Token</el-dropdown-item
                >
                <el-dropdown-item
                  :command="{
                    name: 'X-API-Key',
                    description: 'API Key 鉴权',
                    value: '',
                  }"
                  >X-API-Key</el-dropdown-item
                >
                <el-dropdown-item
                  :command="{
                    name: 'Content-Type',
                    description: '请求体类型',
                    value: 'application/json',
                  }"
                  >Content-Type: application/json</el-dropdown-item
                >
              </el-dropdown-menu>
            </el-dropdown>
            <el-button
              type="text"
              size="mini"
              icon="el-icon-plus"
              class="link-btn"
              @click="addQueryHeader()"
              >新增请求头</el-button
            >
          </div>
        </div>
        <div class="table-wrap">
          <div class="table-row table-head header-cols">
            <span>Header 名称</span>
            <span>描述</span>
            <span>默认值</span>
            <span></span>
          </div>
          <div
            v-for="row in queryHeaderParams"
            :key="'header-' + row.index"
            class="table-row header-cols"
          >
            <el-input
              v-model="row.item.name"
              size="mini"
              placeholder="如 Authorization"
            />
            <el-input
              v-model="row.item.description"
              size="mini"
              placeholder="Header 说明"
            />
            <el-input
              v-model="row.item.value"
              size="mini"
              placeholder="如 Bearer xxx"
            />
            <el-button
              type="text"
              size="mini"
              icon="el-icon-delete"
              class="row-del"
              title="删除请求头"
              @click="removeQueryParam(row.index)"
            ></el-button>
          </div>
          <div v-if="!queryHeaderParams.length" class="table-empty">
            未配置查询请求头。私有 API 鉴权可添加
            <code>Authorization</code> 或 <code>X-API-Key</code>，随每次轮询查询发送
          </div>
        </div>
        <div class="field-hint">
          查询请求头取此处默认值（静态），每次轮询查询都会携带；主请求中位置为
          Header 的参数也会作为基础请求头带入，此处同名 Header 会覆盖主请求的值
        </div>
        <div class="sub-title-row">
          <span class="sub-title">持续轮询条件（可选）</span>
          <el-tooltip placement="top">
            <div slot="content">
              查询结果满足该条件时节点保持运行中，每 5
              秒重新查询；不满足时结束轮询，再按 HTTP 状态与下方断言判定终态。<br />
              默认超时时间 1 小时。
            </div>
            <i class="el-icon-question tip-icon" />
          </el-tooltip>
          <el-button
            v-if="hasLoopCondition"
            type="text"
            size="mini"
            class="link-btn"
            @click="clearLoopCondition"
            >清空条件</el-button
          >
        </div>
        <div class="loop-row">
          <el-input
            v-model="local.loopQuery.compareKey"
            size="mini"
            placeholder="比较 Key"
          />
          <el-select
            v-model="local.loopQuery.valueType"
            size="mini"
            placeholder="类型"
          >
            <el-option
              v-for="type in ASSERT_VALUE_TYPES"
              :key="type.value"
              :label="type.label"
              :value="type.value"
            ></el-option>
          </el-select>
          <el-select
            v-model="local.loopQuery.operator"
            size="mini"
            placeholder="操作符"
          >
            <el-option
              v-for="op in ASSERT_OPERATORS"
              :key="op.value"
              :label="op.label"
              :value="op.value"
            ></el-option>
          </el-select>
          <el-input
            v-model="local.loopQuery.value"
            size="mini"
            placeholder="期望值"
          />
        </div>
        <div class="field-hint">
          条件满足时保持运行中继续轮询；不满足时结束轮询，HTTP 成功且断言通过则节点成功
        </div>

      <!-- 结果断言 -->
      <div class="assert-block">
        <div class="sub-title-row assert-head">
          <span class="sub-title">结果断言</span>
          <span class="optional-chip">选填</span>
          <el-button
            type="text"
            size="mini"
            icon="el-icon-plus"
            class="link-btn"
            @click="addAssertion"
            >新增断言</el-button
          >
        </div>
        <div class="field-hint assert-desc">
          节点终态前按输出 JSON 字段逐条校验，全部通过才判定成功
        </div>
        <div class="table-wrap">
          <div class="table-row table-head assert-cols">
            <span>字段 Key</span>
            <span>描述</span>
            <span>类型</span>
            <span>操作符</span>
            <span>期望值</span>
            <span></span>
          </div>
          <div
            v-for="(item, index) in local.compareResults"
            :key="index"
            class="table-row assert-cols"
          >
            <el-input
              v-model="item.compareKey"
              size="mini"
              placeholder="如 status"
            />
            <el-input
              v-model="item.description"
              size="mini"
              placeholder="断言说明"
            />
            <el-select v-model="item.valueType" size="mini" placeholder="类型">
              <el-option
                v-for="type in ASSERT_VALUE_TYPES"
                :key="type.value"
                :label="type.label"
                :value="type.value"
              ></el-option>
            </el-select>
            <el-select v-model="item.operator" size="mini" placeholder="操作符">
              <el-option
                v-for="op in ASSERT_OPERATORS"
                :key="op.value"
                :label="op.label"
                :value="op.value"
              ></el-option>
            </el-select>
            <el-input v-model="item.value" size="mini" placeholder="期望值" />
            <el-button
              type="text"
              size="mini"
              icon="el-icon-delete"
              class="row-del"
              title="删除断言"
              @click="removeAssertion(index)"
            ></el-button>
          </div>
          <div v-if="!local.compareResults.length" class="table-empty">
            暂未配置断言；例如字段 <code>status</code> 等于
            <code>SUCCESS</code>，或状态码字段 <code>&gt;=</code>
            <code>200</code>
          </div>
        </div>
      </div>
    </section>

  </div>
</template>

<script>
import CodeEditor from '../../../components/CodeEditor.vue'
import {
  HTTP_METHODS,
  BODY_TYPES,
  PARAM_POSITIONS,
  PARAM_TYPES,
  ASSERT_VALUE_TYPES,
  ASSERT_OPERATORS,
  isNotBlank,
  normalizeMethod,
} from '../../../lib/action-test'

const SCRIPT_DEMO = `// 默认示例：不做任何处理，原样沿用 UI 配置组装出的请求（编辑后才会生效）
// ctx.params: 已按 Action 参数声明解析的入参（默认值 + 编排节点绑定值）
// ctx.request: 由 UI 配置和参数位置组装出的请求 { method, url, headers, body, bodyType }
// ctx.context: 运行上下文 { recordId, historyId, nodeId, stageId, branch, pipelineId }
//
// 用法 1：修改 ctx.request 后返回，接口按修改后的请求发送
// ctx.request.headers['X-Sign'] = 'xxx';
// return ctx;
//
// 用法 2：只覆盖请求的部分字段，其余沿用 UI 配置
// return { request: { method: 'POST', url: ctx.request.url, headers: ctx.request.headers, body: ctx.request.body } };
//
// 用法 3：不发起 HTTP，直接返回节点输出（仍会执行下方断言）
// return { data: { status: 'SUCCESS' } };
return ctx;
`

function decodeQueryComponent(value) {
  const text = String(
    value === undefined || value === null ? '' : value
  ).replace(/\+/g, ' ')
  try {
    return decodeURIComponent(text)
  } catch (e) {
    return text
  }
}

function hasQueryString(url) {
  const rawUrl = String(url || '')
  const hashIndex = rawUrl.indexOf('#')
  const beforeHash = hashIndex >= 0 ? rawUrl.slice(0, hashIndex) : rawUrl
  const queryIndex = beforeHash.indexOf('?')
  return queryIndex >= 0 && queryIndex < beforeHash.length - 1
}

function extractPathParamNames(url) {
  const rawUrl = String(url || '')
  const hashIndex = rawUrl.indexOf('#')
  const beforeHash = hashIndex >= 0 ? rawUrl.slice(0, hashIndex) : rawUrl
  const names = []
  const regex = /\$\{([^{}]+)\}/g
  let match = regex.exec(beforeHash)
  while (match) {
    const name = String(match[1] || '').trim()
    if (name && !names.includes(name)) {
      names.push(name)
    }
    match = regex.exec(beforeHash)
  }
  return names
}

function hasExtractableUrlParams(url) {
  return hasQueryString(url) || extractPathParamNames(url).length > 0
}

// 状态查询的请求头在下方独立表格配置，查询参数表格不再展示 Header 位置
const QUERY_PARAM_POSITIONS = PARAM_POSITIONS.filter(
  (pos) => pos.value !== 'Header'
)

export default {
  name: 'HttpActionConfig',
  components: { CodeEditor },
  props: {
    form: {
      type: Object,
      default: () => ({}),
    },
  },
  data() {
    return {
      HTTP_METHODS,
      BODY_TYPES,
      PARAM_POSITIONS,
      QUERY_PARAM_POSITIONS,
      PARAM_TYPES,
      ASSERT_VALUE_TYPES,
      ASSERT_OPERATORS,
      ready: false,
      editorKey: 0,
      // 仅当用户编辑过编辑器内容后 script 才生效；未编辑时编辑器只展示 SCRIPT_DEMO
      scriptEdited: false,
      // 执行脚本区域默认折叠，按需展开查看说明与示例
      scriptExpanded: false,
      actionUrlTimer: null,
      queryUrlTimer: null,
      local: {
        method: 'POST',
        actionUrl: '',
        bodyType: 'json',
        paramList: [],
        compareResults: [],
        queryMethod: 'GET',
        queryUrl: '',
        queryBodyType: 'json',
        queryParamList: [],
        loopQuery: {
          compareKey: '',
          description: '',
          valueType: 'String',
          operator: 'equal',
          value: '',
        },
        script: '',
      },
    }
  },
  computed: {
    hasScript() {
      return isNotBlank(this.local.script)
    },
    editorCodes() {
      if (this.hasScript || this.scriptEdited) {
        return this.local.script
      }
      return SCRIPT_DEMO
    },
    hasQueryUrl() {
      return isNotBlank(this.local.queryUrl)
    },
    hasActionUrlParams() {
      return hasExtractableUrlParams(this.local.actionUrl)
    },
    hasLoopCondition() {
      return (
        isNotBlank(this.local.loopQuery.compareKey) ||
        isNotBlank(this.local.loopQuery.value)
      )
    },
    bodyIgnored() {
      return !['POST', 'PUT', 'PATCH'].includes(this.local.method)
    },
    queryBodyIgnored() {
      return !['POST', 'PUT', 'PATCH'].includes(this.local.queryMethod)
    },
    queryParamNames() {
      return this.local.queryParamList
        .filter((item) => item.position !== 'Header' && isNotBlank(item.name))
        .map((item) => String(item.name).trim())
    },
    queryParamRows() {
      return this.local.queryParamList
        .map((item, index) => ({ item, index }))
        .filter((row) => row.item.position !== 'Header')
    },
    queryHeaderParams() {
      return this.local.queryParamList
        .map((item, index) => ({ item, index }))
        .filter((row) => row.item.position === 'Header')
    },
    queryPathParamHints() {
      const url = this.local.queryUrl || ''
      return this.local.queryParamList
        .filter(
          (item) =>
            item.position === 'Path' &&
            isNotBlank(item.name) &&
            !url.includes('${' + String(item.name).trim() + '}')
        )
        .map((item) => String(item.name).trim())
    },
    paramNames() {
      return this.local.paramList
        .filter((item) => isNotBlank(item.name))
        .map((item) => String(item.name).trim())
    },
    pathParamHints() {
      const url = this.local.actionUrl || ''
      return this.local.paramList
        .filter(
          (item) =>
            item.position === 'Path' &&
            isNotBlank(item.name) &&
            !url.includes('${' + String(item.name).trim() + '}')
        )
        .map((item) => String(item.name).trim())
    },
  },
  watch: {
    form: {
      immediate: true,
      handler(val) {
        this.initFromForm(val)
      },
    },
    local: {
      deep: true,
      handler() {
        if (this.ready) {
          this.emitSnapshot()
        }
      },
    },
    'local.actionUrl'() {
      if (!this.ready || !hasExtractableUrlParams(this.local.actionUrl)) {
        return
      }
      if (this.actionUrlTimer) {
        clearTimeout(this.actionUrlTimer)
      }
      this.actionUrlTimer = setTimeout(() => {
        this.actionUrlTimer = null
        if (hasExtractableUrlParams(this.local.actionUrl)) {
          this.syncActionUrlParams()
        }
      }, 400)
    },
    'local.queryUrl'() {
      if (!this.ready || !hasExtractableUrlParams(this.local.queryUrl)) {
        return
      }
      if (this.queryUrlTimer) {
        clearTimeout(this.queryUrlTimer)
      }
      this.queryUrlTimer = setTimeout(() => {
        this.queryUrlTimer = null
        if (hasExtractableUrlParams(this.local.queryUrl)) {
          this.syncQueryUrlParams()
        }
      }, 400)
    },
  },
  beforeDestroy() {
    if (this.actionUrlTimer) {
      clearTimeout(this.actionUrlTimer)
    }
    if (this.queryUrlTimer) {
      clearTimeout(this.queryUrlTimer)
    }
  },
  methods: {
    initFromForm(form) {
      const source = form || {}
      const paramList = (source.paramList || []).map((item) => {
        return {
          name: item.name || '',
          description: item.description || '',
          position: item.position || 'Body',
          type: item.type || 'String',
          value:
            item.value === undefined || item.value === null
              ? ''
              : String(item.value),
        }
      })
      const compareResults = (source.compareResults || []).map((item) => {
        return {
          compareKey: item.compareKey || '',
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
      const queryConfig = source.queryConfig || {}
      const queryParamList = (queryConfig.paramList || []).map((item) => {
        return {
          name: item.name || '',
          description: item.description || '',
          position: item.position || 'Query',
          type: item.type || 'String',
          value:
            item.value === undefined || item.value === null
              ? ''
              : String(item.value),
        }
      })
      const loop = source.loopExpression || {}
      this.ready = false
      this.editorKey += 1
      this.scriptEdited = isNotBlank(source.script)
      this.scriptExpanded = false
      this.local = {
        method: normalizeMethod(source.method || 'POST'),
        actionUrl: source.actionUrl || '',
        bodyType: source.bodyType || 'json',
        paramList,
        compareResults,
        queryMethod: isNotBlank(queryConfig.method)
          ? String(queryConfig.method).trim().toUpperCase()
          : 'GET',
        queryUrl: source.queryUrl || '',
        queryBodyType: queryConfig.bodyType || 'json',
        queryParamList,
        loopQuery: {
          compareKey: loop.compareKey || '',
          description: loop.description || '',
          valueType: loop.valueType || 'String',
          operator: loop.operator || 'equal',
          value:
            loop.value === undefined || loop.value === null
              ? ''
              : String(loop.value),
        },
        script: source.script || '',
      }
      this.syncPathParamsToParams(this.local.actionUrl, this.local.paramList)
      this.syncPathParamsToParams(
        this.local.queryUrl,
        this.local.queryParamList
      )
      this.$emit('notifyParam', this.buildActionSnapshot())
      this.$nextTick(() => {
        this.ready = true
      })
    },
    buildActionSnapshot() {
      const local = this.local
      const paramList = local.paramList
        .filter((item) => isNotBlank(item.name))
        .map((item) => {
          return {
            name: String(item.name).trim(),
            description: item.description || '',
            position: item.position || 'Body',
            type: item.type || 'String',
            value:
              item.value === undefined || item.value === null
                ? ''
                : String(item.value),
          }
        })
      const compareResults = local.compareResults
        .filter(
          (item) =>
            isNotBlank(item.compareKey) &&
            (item.operator === 'not_null' || isNotBlank(item.value))
        )
        .map((item) => {
          return {
            compareKey: String(item.compareKey).trim(),
            description: item.description || '',
            valueType: item.valueType || 'String',
            operator: item.operator || 'equal',
            value: String(item.value),
            showCompare:
              item.showCompare === undefined ? true : !!item.showCompare,
          }
        })
      const queryParamList = local.queryParamList
        .filter((item) => isNotBlank(item.name))
        .map((item) => {
          return {
            name: String(item.name).trim(),
            description: item.description || '',
            position: item.position || 'Query',
            type: item.type || 'String',
            value:
              item.value === undefined || item.value === null
                ? ''
                : String(item.value),
          }
        })
      const queryUrl = (local.queryUrl || '').trim()
      const queryConfig = queryUrl
        ? {
            method: String(local.queryMethod || 'GET')
              .trim()
              .toUpperCase(),
            bodyType: local.queryBodyType || 'json',
            paramList: queryParamList,
          }
        : null
      const loopQuery = local.loopQuery || {}
      const loopExpression =
        isNotBlank(loopQuery.compareKey) &&
        (loopQuery.operator === 'not_null' || isNotBlank(loopQuery.value))
          ? {
              compareKey: String(loopQuery.compareKey).trim(),
              description: loopQuery.description || '',
              valueType: loopQuery.valueType || 'String',
              operator: loopQuery.operator || 'equal',
              value: String(loopQuery.value),
            }
          : null
      return {
        method: normalizeMethod(local.method),
        actionUrl: (local.actionUrl || '').trim(),
        bodyType: local.bodyType || 'json',
        paramList,
        compareResults,
        queryUrl,
        queryConfig,
        loopExpression: queryUrl ? loopExpression : null,
        script: local.script || '',
      }
    },
    emitSnapshot() {
      this.$emit('notifyParam', this.buildActionSnapshot())
    },
    addParam() {
      this.local.paramList.push({
        name: '',
        description: '',
        position: this.bodyIgnored ? 'Query' : 'Body',
        type: 'String',
        value: '',
      })
    },
    removeParam(index) {
      this.local.paramList.splice(index, 1)
    },
    addQueryParam() {
      this.local.queryParamList.push({
        name: '',
        description: '',
        position: this.queryBodyIgnored ? 'Query' : 'Body',
        type: 'String',
        value: '',
      })
    },
    addQueryHeader(preset) {
      const template =
        preset && typeof preset === 'object' && preset.name ? preset : {}
      this.local.queryParamList.push({
        name: template.name || '',
        description: template.description || '',
        position: 'Header',
        type: 'String',
        value: template.value || '',
      })
    },
    removeQueryParam(index) {
      this.local.queryParamList.splice(index, 1)
    },
    addAssertion() {
      this.local.compareResults.push({
        compareKey: '',
        description: '',
        valueType: 'String',
        operator: 'equal',
        value: '',
        showCompare: true,
      })
    },
    removeAssertion(index) {
      this.local.compareResults.splice(index, 1)
    },
    clearLoopCondition() {
      this.local.loopQuery = {
        compareKey: '',
        description: '',
        valueType: 'String',
        operator: 'equal',
        value: '',
      }
    },
    toggleScriptPanel() {
      this.scriptExpanded = !this.scriptExpanded
    },
    /**
     * 解析 URL 中 ? 后的查询参数，按名去重后落入参数列表（位置 Query），
     * 并从 URL 中移除已识别的部分，避免后端组装时重复拼接
     */
    syncQueryParamsToParams(url, paramList) {
      const rawUrl = String(url || '').trim()
      const hashIndex = rawUrl.indexOf('#')
      const hashPart = hashIndex >= 0 ? rawUrl.slice(hashIndex) : ''
      const beforeHash = hashIndex >= 0 ? rawUrl.slice(0, hashIndex) : rawUrl
      const queryIndex = beforeHash.indexOf('?')
      if (queryIndex < 0) {
        return rawUrl
      }
      const baseUrl = beforeHash.slice(0, queryIndex)
      const queryLine = beforeHash.slice(queryIndex + 1)
      if (!queryLine) {
        return baseUrl + hashPart
      }
      const list = paramList || []
      const remaining = []
      queryLine.split('&').forEach((pair) => {
        if (!pair) {
          return
        }
        const eqIndex = pair.indexOf('=')
        const key = decodeQueryComponent(
          eqIndex >= 0 ? pair.slice(0, eqIndex) : pair
        ).trim()
        const value = decodeQueryComponent(
          eqIndex >= 0 ? pair.slice(eqIndex + 1) : ''
        )
        if (!key) {
          remaining.push(pair)
          return
        }
        const existing = list.find(
          (item) => String(item.name || '').trim() === key
        )
        if (existing) {
          if (existing.position !== 'Query') {
            remaining.push(pair)
            return
          }
          if (!isNotBlank(existing.value)) {
            existing.value = value
            return
          }
          if (String(existing.value) === value) {
            return
          }
          remaining.push(pair)
          return
        }
        list.push({
          name: key,
          description: '',
          position: 'Query',
          type: 'String',
          value,
        })
      })
      const queryPart = remaining.length ? '?' + remaining.join('&') : ''
      return baseUrl + queryPart + hashPart
    },
    syncPathParamsToParams(url, paramList) {
      const names = extractPathParamNames(url)
      if (!names.length) {
        return
      }
      const list = paramList || []
      names.forEach((name) => {
        const existing = list.find(
          (item) => String(item.name || '').trim() === name
        )
        if (existing) {
          return
        }
        list.push({
          name,
          description: '',
          position: 'Path',
          type: 'String',
          value: '',
        })
      })
    },
    syncActionUrlParams() {
      const nextUrl = this.syncQueryParamsToParams(
        this.local.actionUrl,
        this.local.paramList
      )
      if (nextUrl !== this.local.actionUrl) {
        this.local.actionUrl = nextUrl
      }
      this.syncPathParamsToParams(nextUrl, this.local.paramList)
    },
    syncQueryUrlParams() {
      const nextUrl = this.syncQueryParamsToParams(
        this.local.queryUrl,
        this.local.queryParamList
      )
      if (nextUrl !== this.local.queryUrl) {
        this.local.queryUrl = nextUrl
      }
      this.syncPathParamsToParams(nextUrl, this.local.queryParamList)
    },
    onActionUrlPaste() {
      // 粘贴事件早于 v-model 回写，等一个事件循环再解析
      setTimeout(() => {
        this.syncActionUrlParams()
      }, 0)
    },
    onQueryUrlPaste() {
      setTimeout(() => {
        this.syncQueryUrlParams()
      }, 0)
    },
    onScriptChange(value) {
      if (!this.scriptEdited) {
        // 编辑器初始/清空后回显的是默认示例，非用户编辑不生效
        if (String(value || '').trim() === SCRIPT_DEMO.trim()) {
          return
        }
        this.scriptEdited = true
      }
      if (this.local.script !== value) {
        this.local.script = value
      }
    },
    clearScript() {
      this.local.script = ''
      this.scriptEdited = false
    },
    copyParamRef(name) {
      const text = 'ctx.params.' + name
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(() => {
            if (this.$message) {
              this.$message.success('已复制 ' + text)
            }
          })
          .catch(() => {})
      }
    },
  },
}
</script>

<style scoped>
.http-config {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.config-section {
  padding: 0 16px 16px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface-2);
}
.section-request {
  border-top: 3px solid var(--wd-brand);
}
.section-query {
  border-top: 3px solid var(--wd-info);
}
.assert-block {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--wd-border);
}
.assert-head {
  margin-top: 0;
}
.assert-desc {
  margin: 0 0 10px;
}
.section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin: 0 -16px 14px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
  border-radius: calc(var(--wd-radius) - 1px) calc(var(--wd-radius) - 1px) 0 0;
  background: var(--wd-surface);
}
.section-title-wrap {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}
.section-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.section-query .section-icon {
  color: var(--wd-info);
  background: var(--wd-info-soft);
}
.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
  line-height: 1.4;
}
.section-desc {
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.mode-chip,
.optional-chip,
.runtime-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 10.5px;
  font-weight: 500;
  white-space: nowrap;
}
.mode-chip {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.optional-chip {
  height: 18px;
  color: var(--wd-text-3);
  background: var(--wd-surface-3);
}
.runtime-chip {
  color: var(--wd-info);
  background: var(--wd-info-soft);
}
.request-line {
  display: flex;
  gap: 8px;
}
.method-select {
  flex: none;
  width: 108px;
}
.url-input {
  flex: 1;
  min-width: 0;
}
.field-hint {
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.query-inactive-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
.query-inactive-hint i {
  flex: none;
  color: var(--wd-info);
}
.url-parse-btn {
  margin-left: 6px;
  padding: 0;
  font-size: 11px;
}
.field-hint code,
.table-empty code,
.contract-item code,
.return-rules code,
.param-chip {
  font-family: var(--wd-font-mono);
}
.field-hint code,
.table-empty code {
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 10.5px;
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
}
.inline-field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.field-label {
  flex: none;
  width: 72px;
  font-size: 12px;
  color: var(--wd-text-2);
}
.inline-hint {
  font-size: 11px;
  color: var(--wd-warning);
}
.sub-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 14px 0 8px;
}
.sub-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.sub-count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.link-btn {
  padding: 0;
  margin-left: auto;
}
.tip-icon {
  font-size: 12px;
  color: var(--wd-text-3);
  cursor: pointer;
}
.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}
.table-row {
  display: grid;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--wd-border);
}
.table-row:last-child {
  border-bottom: none;
}
.table-head {
  padding: 7px 8px;
  font-size: 11px;
  color: var(--wd-text-3);
  background: var(--wd-surface-3);
}
.param-cols {
  grid-template-columns: minmax(110px, 1fr) minmax(120px, 1.2fr) 88px 106px minmax(
      110px,
      1fr
    ) 32px;
  min-width: 610px;
}
.header-cols {
  grid-template-columns: minmax(140px, 1fr) minmax(140px, 1.2fr) minmax(
      150px,
      1.3fr
    ) 32px;
  min-width: 500px;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}
.header-actions .link-btn {
  margin-left: 0;
}
.preset-trigger {
  font-size: 12px;
  color: var(--wd-brand-hover);
  cursor: pointer;
  white-space: nowrap;
}
.preset-trigger:hover {
  opacity: 0.8;
}
.assert-cols {
  grid-template-columns: minmax(100px, 1fr) minmax(110px, 1.1fr) 88px minmax(
      132px,
      1.25fr
    ) minmax(100px, 0.9fr) 32px;
  min-width: 620px;
}
.row-del {
  padding: 0;
  color: var(--wd-danger);
}
.row-del:hover,
.row-del:focus {
  color: var(--wd-danger);
  opacity: 0.75;
}
.table-empty {
  padding: 14px 10px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--wd-text-3);
  text-align: center;
}
.inline-warn {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 11px;
  color: var(--wd-warning);
}
.loop-row {
  display: grid;
  grid-template-columns: minmax(110px, 1fr) 92px minmax(130px, 1.1fr) minmax(
      100px,
      1fr
    );
  gap: 6px;
}
.contract-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.contract-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.contract-item code {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--wd-brand-hover);
}
.contract-item span {
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.return-rules {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 10px;
  padding: 9px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.return-rules > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.return-rules code {
  font-size: 11px;
  color: var(--wd-text-1);
  background: var(--wd-surface-3);
  padding: 1px 4px;
  border-radius: 3px;
}
.param-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
}
.chips-label {
  font-size: 11px;
  color: var(--wd-text-3);
}
.param-chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 10.5px;
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
  cursor: pointer;
}
.param-chip:hover {
  opacity: 0.8;
}
.script-block {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--wd-border);
}
.script-head {
  margin-top: 0;
}
.script-head--toggle {
  flex-wrap: wrap;
  cursor: pointer;
  user-select: none;
}
.script-head--toggle:hover .sub-title {
  color: var(--wd-brand-hover);
}
.script-head--toggle:focus-visible {
  outline: 1px solid var(--wd-brand);
  outline-offset: 2px;
  border-radius: var(--wd-radius-xs);
}
.script-caret {
  flex: none;
  font-size: 11px;
  color: var(--wd-text-3);
}
.script-block.is-collapsed .script-head {
  margin-bottom: 0;
}
.script-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
.script-actions .link-btn {
  margin-left: 0;
}
.script-desc {
  margin-top: 0;
  margin-bottom: 10px;
}
.script-editor {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}
.script-editor ::v-deep .CodeMirror {
  height: 230px;
  font-size: 12px;
}
</style>
