<template>
  <el-dialog
    :visible="visible"
    width="960px"
    top="6vh"
    custom-class="action-test-dialog"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div slot="title" class="test-dialog-title">
      <span class="title-icon"><i class="el-icon-video-play"></i></span>
      <div class="title-main">
        <div class="title-text">Action 测试</div>
        <div class="title-sub">
          {{ actionName || '未命名 Action' }} ·
          {{
            serverMode
              ? '服务端执行，使用调用环境变量真实发起请求'
              : '纯前端执行，不经过流水线'
          }}
        </div>
      </div>
    </div>

    <div class="test-body">
      <el-alert
        v-if="serverMode"
        class="cors-alert"
        type="info"
        :closable="false"
        show-icon
        title="测试由 Windy 服务端加载调用环境变量并真实发起请求；若配置了状态查询轮询，会按持续轮询条件判断是否继续查询：命中保持 RUNNING 继续轮询，未命中结束轮询（开启等待数据就绪时，判定字段缺失或为 null 也继续轮询），超过超时时间判定超时，并展示查询请求与响应，敏感凭据在结果中统一脱敏。"
      ></el-alert>
      <el-alert
        v-else
        class="cors-alert"
        type="info"
        :closable="false"
        show-icon
        title="测试在浏览器内按当前配置与脚本直接发起请求；如果目标接口未放行跨域（CORS），浏览器会拦截请求并提示 Network Error，这属于浏览器限制而非 Action 配置错误。"
      ></el-alert>

      <div class="summary-card">
        <span class="method-badge">{{ summaryMode }}</span>
        <span class="summary-url" :title="summaryUrl">{{ summaryUrl }}</span>
        <span v-if="serverMode && serverEnvText" class="env-badge">{{ serverEnvText }}</span>
        <span v-if="hasScript" class="script-badge">JS 脚本</span>
      </div>

      <div v-if="serverMode" class="section">
        <div class="section-head">
          <span class="section-title">测试信息</span>
          <span class="section-desc">以下为本次测试使用的环境与配置快照</span>
        </div>
        <div class="server-info">
          <div class="server-info__row">
            <span class="server-info__label">调用环境</span>
            <div class="server-info__value">
              <el-select
                v-if="environmentOptions.length"
                v-model="selectedEnvId"
                size="mini"
                class="env-select-inline"
                placeholder="请选择调用环境"
                :disabled="loading"
                @change="onEnvChange"
              >
                <el-option
                  v-for="env in environmentOptions"
                  :key="env.envId"
                  :label="env.envName || env.envId"
                  :value="env.envId"
                >
                  <span class="env-option-name">{{ env.envName || env.envId }}</span>
                  <span v-if="env.baseUrl" class="env-option-url">{{ env.baseUrl }}</span>
                </el-option>
              </el-select>
              <span v-else>{{ serverEnvText || '—' }}</span>
              <div v-if="activeEnv && activeEnv.baseUrl" class="env-base-url">
                {{ activeEnv.baseUrl }}
              </div>
            </div>
          </div>
          <div class="server-info__row">
            <span class="server-info__label">鉴权方式</span>
            <span class="server-info__value">{{ serverAuthType }}</span>
          </div>
          <div class="server-info__row">
            <span class="server-info__label">状态查询</span>
            <div class="server-info__value">
              <div v-if="serverPollEnabled" class="poll-summary">
                <div class="poll-summary__line">
                  <span class="method-badge">{{ pollMethod }}</span>
                  <span class="poll-url" :title="pollUrl">{{ pollUrl }}</span>
                </div>
                <div class="poll-summary__meta">
                  <span>持续轮询条件：<code>{{ pollConditionText }}</code></span>
                  <span>复用鉴权：{{ pollReuseAuth ? '是' : '否' }}</span>
                  <span>等待数据就绪：{{ pollWaitForReady ? '是' : '否' }}</span>
                  <span>
                    间隔 {{ pollIntervalSec }}s · 超时 {{ pollTimeoutSec }}s ·
                    {{ pollBackoffLabel }}
                  </span>
                </div>
                <div class="poll-summary__hint">
                  触发请求通过后，测试会按持续轮询条件循环查询：条件命中（成立）继续保持 RUNNING 并等待下一次查询，未命中时结束轮询，超过超时时间则判定轮询超时
                </div>
                <div v-if="pollWaitForReady" class="poll-summary__hint">
                  已开启等待数据就绪：查询响应为 2xx 但判定字段缺失或为 null 时视为未就绪，继续轮询直到取到值或超时
                </div>
              </div>
              <span v-else>未配置状态查询轮询</span>
            </div>
          </div>
          <div v-if="serverInputs.length" class="server-info__row">
            <span class="server-info__label">编排参数</span>
            <span class="server-info__value server-info__params">
              <code v-for="item in serverInputs" :key="item.key"
                >{{ item.key }}={{ inputDefault(item) }}</code
              >
            </span>
          </div>
        </div>
      </div>

      <div v-else class="section">
        <div class="section-head">
          <span class="section-title">测试入参</span>
          <span class="section-desc"
            >按参数类型解析后注入 ctx.params，与编排节点绑定后的最终值一致</span
          >
        </div>
        <div v-if="formConfig.paramList.length" class="param-grid">
          <div
            v-for="item in formConfig.paramList"
            :key="item.name"
            class="param-item"
          >
            <div class="param-label">
              <span class="param-name">{{ item.name }}</span>
              <span class="type-tag">{{ item.type }}</span>
              <span class="pos-tag">{{ item.position }}</span>
            </div>
            <el-input
              v-model="inputValues[item.name]"
              size="mini"
              :placeholder="item.description || '请输入测试值'"
              @keyup.enter.native="runTest"
            />
            <div v-if="item.description" class="param-desc">
              {{ item.description }}
            </div>
          </div>
        </div>
        <div v-else class="empty-text">
          当前 Action 未声明参数；脚本可通过 ctx.context 获取运行上下文
        </div>
      </div>

      <div v-if="loading || result" class="section result-section">
        <div v-if="loading" class="running-box">
          <i class="el-icon-loading"></i>
          <span>{{ serverMode ? '正在由服务端执行 Action 测试…' : '正在执行 Action 测试…' }}</span>
        </div>
        <template v-else>
          <div class="result-banner" :class="isPassed ? 'is-pass' : 'is-fail'">
            <span class="banner-icon">
              <i
                :class="
                  isPassed ? 'el-icon-circle-check' : 'el-icon-circle-close'
                "
              ></i>
            </span>
            <div class="banner-main">
              <div class="banner-title">
                {{ isPassed ? '测试通过' : '测试失败' }}
              </div>
              <div class="banner-meta">
                <span>耗时 {{ resultDuration }} ms</span>
                <span v-if="resultMode === 'local' && result.direct"
                  >脚本直接返回 data，未发起 HTTP 请求</span
                >
                <span v-else-if="displayResponse"
                  >HTTP {{ displayResponse.status }}{{
                    displayResponse.statusText
                      ? ' ' + displayResponse.statusText
                      : ''
                  }}</span
                >
                <span v-if="result.at">{{ result.at }}</span>
                <span v-if="result.error" class="banner-error">{{
                  result.error
                }}</span>
              </div>
            </div>
          </div>

          <el-tabs v-model="activeResultTab" class="result-tabs">
            <el-tab-pane name="process">
              <template slot="label">
                <span class="result-tab-label">
                  {{ processTabLabel }}
                  <span v-if="processTabCount" class="result-tab-count">{{
                    processTabCount
                  }}</span>
                </span>
              </template>
              <template v-if="resultMode === 'server'">
                <div v-if="steps.length" class="io-block process-block">
                  <div class="io-head">
                    <span class="io-title">执行步骤</span>
                    <span class="io-count">共 {{ processStepTotal }} 步</span>
                  </div>
                  <div class="step-list">
                    <div
                      v-for="view in stepViews"
                      :key="'step-' + view.index"
                      class="step-item"
                      :class="[
                        view.step.success === false ? 'is-fail' : 'is-pass',
                        { 'is-foldable': view.extract },
                      ]"
                    >
                      <span class="step-dot">
                        <i
                          :class="
                            view.step.success === false
                              ? 'el-icon-close'
                              : 'el-icon-check'
                          "
                        ></i>
                      </span>
                      <div class="step-main">
                        <div
                          class="step-head"
                          :class="{ 'is-toggle': view.extract }"
                          @click="onStepHeadClick(view)"
                        >
                          <span class="step-name">{{ view.step.name }}</span>
                          <span class="step-head-right">
                            <span
                              v-if="
                                view.step.durationMs !== null &&
                                view.step.durationMs !== undefined
                              "
                              class="step-duration"
                              >{{ view.step.durationMs }} ms</span
                            >
                            <span v-if="view.extract" class="step-fold-toggle">
                              <i
                                class="step-fold-arrow"
                                :class="
                                  isExtractExpanded(view.index)
                                    ? 'el-icon-arrow-up'
                                    : 'el-icon-arrow-down'
                                "
                              ></i>
                              {{ extractFoldLabel(view) }}
                            </span>
                          </span>
                        </div>
                        <div v-if="view.step.detail" class="step-detail">
                          {{ view.step.detail }}
                        </div>
                        <div
                          v-if="view.extract && isExtractExpanded(view.index)"
                          class="step-fold-body"
                        >
                          <div class="fold-note">
                            <i class="el-icon-info"></i>
                            <span v-if="view.extractInfo.hasResponse">
                              按「响应提取」配置逐条解析提取对象与值：统一从{{ view.extractInfo.responseMeta }}解析；路径规则与后端一致（如
                              <code>data.taskId</code>、
                              <code>data.items[0].id</code>），仅非 null
                              值会写入上下文变量，响应中敏感凭据已脱敏。
                            </span>
                            <span v-else>
                              未获取到触发器响应，无法推算提取结果
                            </span>
                          </div>
                          <template v-if="view.extractInfo.items.length">
                            <div
                              v-for="(item, i) in view.extractInfo.items"
                              :key="i"
                              class="extract-item"
                              :class="item.found ? 'is-found' : 'is-miss'"
                            >
                              <div class="extract-line">
                                <span class="extract-name">{{ item.name }}</span>
                                <span class="extract-arrow">←</span>
                                <code class="extract-path">{{ item.path }}</code>
                                <span
                                  class="extract-state"
                                  :class="item.found ? 'is-ok' : 'is-miss'"
                                >
                                  <i
                                    :class="
                                      item.found
                                        ? 'el-icon-check'
                                        : 'el-icon-close'
                                    "
                                  ></i>
                                  {{ item.found ? '已提取' : '未提取到' }}
                                </span>
                              </div>
                              <div class="extract-value">
                                <span class="extract-value__label">提取值</span>
                                <code
                                  v-if="item.found"
                                  class="extract-value__text"
                                  >{{ item.valueText }}</code
                                >
                                <span
                                  v-else-if="!view.extractInfo.hasResponse"
                                  class="extract-value__empty"
                                >
                                  未获取到触发器响应，无法推算提取值
                                </span>
                                <span
                                  v-else-if="!view.extractInfo.sourceParsed"
                                  class="extract-value__empty"
                                >
                                  触发器响应不是合法 JSON
                                  对象（可能已截断），无法按路径解析
                                </span>
                                <span v-else class="extract-value__empty">
                                  路径不存在或值为 null，未写入上下文变量
                                </span>
                              </div>
                              <div v-if="item.desc" class="extract-desc">
                                {{ item.desc }}
                              </div>
                            </div>
                          </template>
                          <div v-else class="fold-empty">
                            未配置响应提取规则，无法展示提取对象与值
                          </div>
                          <div
                            v-if="view.extractInfo.responses.length"
                            class="fold-resp"
                          >
                            <div
                              v-for="(resp, r) in view.extractInfo.responses"
                              :key="r"
                              class="fold-resp__item"
                            >
                              <div class="fold-resp__head">
                                <span class="fold-resp__title"
                                  >{{ resp.label }}完整响应</span
                                >
                                <span
                                  class="status-chip"
                                  :class="resp.ok ? 'is-ok' : 'is-bad'"
                                >
                                  HTTP {{ resp.status }} {{ resp.statusText }}
                                </span>
                                <el-button
                                  type="text"
                                  size="mini"
                                  class="io-copy"
                                  @click="copyText(resp.copyText)"
                                  >复制</el-button
                                >
                              </div>
                              <pre class="code-block fold-resp__body">{{
                                resp.bodyText
                              }}</pre>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      v-if="hasAssertStep"
                      class="step-item step-assert"
                      :class="assertStepClass"
                    >
                      <span class="step-dot">
                        <i :class="assertStepIcon"></i>
                      </span>
                      <div class="step-main">
                        <div
                          class="step-head is-toggle"
                          @click="assertionsExpanded = !assertionsExpanded"
                        >
                          <span class="step-name">结果断言</span>
                          <span class="step-head-right">
                            <span class="assert-chip" :class="assertChipClass">{{
                              assertChipText
                            }}</span>
                            <span class="step-fold-toggle">
                              <i
                                class="step-fold-arrow"
                                :class="
                                  assertionsExpanded
                                    ? 'el-icon-arrow-up'
                                    : 'el-icon-arrow-down'
                                "
                              ></i>
                              {{ assertionsExpanded ? '收起判断逻辑' : '展开判断逻辑' }}
                            </span>
                          </span>
                        </div>
                        <div class="step-detail">{{ assertSummaryDetail }}</div>
                        <div v-if="assertionsExpanded" class="step-fold-body">
                          <div class="fold-note">
                            <i class="el-icon-info"></i>
                            <span v-if="assertResponseInfo.hasResponse">
                              按「结果断言」配置对{{ assertResponseInfo.meta }}推算判断结果；连接测试以接口响应状态与轮询终态判定通过，运行时需全部断言满足才判定节点成功。
                            </span>
                            <span v-else>
                              本次测试未返回响应数据，无法按断言规则推算判断结果；运行时需全部断言满足才判定节点成功。
                            </span>
                          </div>
                          <template v-if="assertionViews.length">
                            <div
                              v-for="(item, i) in assertionViews"
                              :key="i"
                              class="assert-mini"
                              :class="
                                item.passed === null
                                  ? 'is-neutral'
                                  : item.passed
                                  ? 'is-pass'
                                  : 'is-fail'
                              "
                            >
                              <div class="assert-mini__head">
                                <span class="assert-mini__icon">
                                  <i
                                    :class="
                                      item.passed === null
                                        ? 'el-icon-minus'
                                        : item.passed
                                        ? 'el-icon-check'
                                        : 'el-icon-close'
                                    "
                                  ></i>
                                </span>
                                <span class="assert-mini__key">{{ item.key }}</span>
                                <span
                                  v-if="item.description"
                                  class="assert-mini__desc"
                                  >{{ item.description }}</span
                                >
                                <span class="assert-mini__op">{{
                                  item.operatorLabel
                                }}</span>
                              </div>
                              <div class="assert-mini__logic">
                                <span class="assert-mini__label">判断逻辑</span>
                                <span>{{ item.logic }}</span>
                              </div>
                              <div class="assert-mini__values">
                                <span
                                  >实际值：<code>{{ item.actualText }}</code></span
                                >
                                <span v-if="item.showExpected"
                                  >期望值：<code>{{ item.expected }}</code></span
                                >
                                <span class="assert-mini__verdict">{{
                                  item.verdictText
                                }}</span>
                              </div>
                              <div
                                v-if="item.passed === false && item.message"
                                class="assert-mini__msg"
                              >
                                {{ item.message }}
                              </div>
                            </div>
                          </template>
                          <div v-else class="fold-empty">
                            未配置结果断言，连接测试仅校验 HTTP 状态与轮询终态
                          </div>
                          <div
                            v-if="assertResponseInfo.hasResponse"
                            class="fold-resp"
                          >
                            <div class="fold-resp__item">
                              <div class="fold-resp__head">
                                <span class="fold-resp__title"
                                  >{{ assertResponseInfo.label }}完整响应</span
                                >
                                <span
                                  class="status-chip"
                                  :class="
                                    assertResponseInfo.ok ? 'is-ok' : 'is-bad'
                                  "
                                >
                                  HTTP {{ assertResponseInfo.status }}
                                  {{ assertResponseInfo.statusText }}
                                </span>
                                <el-button
                                  type="text"
                                  size="mini"
                                  class="io-copy"
                                  @click="copyText(assertResponseInfo.copyText)"
                                  >复制</el-button
                                >
                              </div>
                              <pre class="code-block fold-resp__body">{{
                                assertResponseInfo.bodyText
                              }}</pre>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div v-else class="empty-text process-empty">暂无过程步骤</div>
              </template>
              <template v-else>
                <div v-if="result.direct && result.output" class="io-block">
                  <div class="io-head">
                    <span class="io-title">节点输出 data</span>
                    <el-button
                      type="text"
                      size="mini"
                      class="io-copy"
                      @click="copyText(pretty(result.output))"
                      >复制</el-button
                    >
                  </div>
                  <pre class="code-block">{{ pretty(result.output) }}</pre>
                </div>

                <div class="assert-block">
                  <div class="io-head">
                    <span class="io-title">结果断言</span>
                    <span class="io-count">{{ assertions.length }} 条</span>
                  </div>
                  <div v-if="assertions.length" class="assert-list">
                    <div
                      v-for="(item, index) in assertions"
                      :key="index"
                      class="assert-item"
                      :class="item.passed ? 'is-pass' : 'is-fail'"
                    >
                      <span class="assert-icon">
                        <i
                          :class="
                            item.passed ? 'el-icon-check' : 'el-icon-close'
                          "
                        ></i>
                      </span>
                      <div class="assert-main">
                        <div class="assert-line">
                          <span class="assert-key">{{ item.key }}</span>
                          <span v-if="item.description" class="assert-desc">{{
                            item.description
                          }}</span>
                          <span class="assert-op">{{ item.operatorLabel }}</span>
                        </div>
                        <div class="assert-values">
                          <span
                            >期望：<code>{{ item.expected }}</code></span
                          >
                          <span
                            >实际：<code>{{ displayValue(item.actual) }}</code></span
                          >
                        </div>
                        <div class="assert-logic">
                          <span class="assert-logic__label">判断逻辑</span>
                          <span
                            >{{ assertionLogicText(item.operator, item.expected) }}
                            →
                            {{
                              item.passed
                                ? '满足条件，判定通过'
                                : '不满足条件，判定失败'
                            }}</span
                          >
                        </div>
                        <div
                          v-if="!item.passed && item.message"
                          class="assert-msg"
                        >
                          {{ item.message }}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div v-else class="empty-text">
                    未配置结果断言，仅验证请求与响应是否成功
                  </div>
                </div>
              </template>
            </el-tab-pane>

            <el-tab-pane name="detail">
              <template slot="label">
                <span class="result-tab-label">{{ detailTabLabel }}</span>
              </template>

              <div v-if="requestInfo" class="io-block">
            <div class="io-head">
              <span class="io-title">{{ resultMode === 'server' ? '触发请求' : '请求' }}</span>
              <span class="method-badge">{{ requestInfo.method }}</span>
              <span class="io-url" :title="requestInfo.url">{{
                requestInfo.url
              }}</span>
              <el-button
                type="text"
                size="mini"
                class="io-copy"
                @click="copyText(requestCopyText)"
                >复制</el-button
              >
            </div>
            <template v-if="hasHeaders(requestInfo.headers)">
              <div class="io-sub-title">
                Headers<span v-if="resultMode === 'server'" class="io-mask-hint"
                  >（敏感凭据已脱敏为 ******）</span
                >
              </div>
              <pre class="code-block">{{
                headersText(requestInfo.headers)
              }}</pre>
            </template>
            <template v-if="requestBodyText">
              <div class="io-sub-title">
                Body{{
                  resultMode === 'local'
                    ? '（已附带 recordId，与真实运行一致）'
                    : requestBodyTypeLabel
                }}
              </div>
              <pre class="code-block">{{ requestBodyText }}</pre>
            </template>
            <div
              v-if="!hasHeaders(requestInfo.headers) && !requestBodyText"
              class="empty-text"
            >
              本次请求未附带 Headers 与 Body
            </div>
          </div>

          <div v-if="displayResponse" class="io-block">
            <div class="io-head">
              <span class="io-title">{{ resultMode === 'server' ? '触发响应' : '响应' }}</span>
              <span
                class="status-chip"
                :class="displayResponse.ok ? 'is-ok' : 'is-bad'"
                >{{ displayResponse.status }}
                {{ displayResponse.statusText }}</span
              >
              <el-button
                type="text"
                size="mini"
                class="io-copy"
                @click="copyText(responseCopyText)"
                >复制</el-button
              >
            </div>
            <template v-if="hasHeaders(displayResponse.headers)">
              <div class="io-sub-title">
                Headers<span v-if="resultMode === 'server'" class="io-mask-hint"
                  >（敏感凭据已脱敏为 ******）</span
                >
              </div>
              <pre class="code-block">{{
                headersText(displayResponse.headers)
              }}</pre>
            </template>
            <div class="io-sub-title">Body</div>
            <pre class="code-block">{{ responseBodyText }}</pre>
          </div>

          <div
            v-if="
              !requestInfo &&
              !displayResponse &&
              !(resultMode === 'server' && serverPollEnabled)
            "
            class="empty-text detail-empty"
          >
            {{
              resultMode === 'local' && result.direct
                ? '脚本直接返回 data，未发起 HTTP 请求'
                : '本次测试未记录请求与响应'
            }}
          </div>

          <template v-if="resultMode === 'server' && serverPollEnabled">
            <div v-if="pollTestInfo" class="io-block poll-block">
              <div class="io-head">
                <span class="io-title">{{ pollRequestTitle }}</span>
                <template v-if="pollRequestInfo">
                  <span class="method-badge">{{ pollRequestInfo.method }}</span>
                  <span class="io-url" :title="pollRequestInfo.url">{{ pollRequestInfo.url }}</span>
                  <el-button
                    type="text"
                    size="mini"
                    class="io-copy"
                    @click="copyText(pollRequestCopyText)"
                    >复制</el-button
                  >
                </template>
              </div>
              <template v-if="pollRequestInfo">
                <template v-if="hasHeaders(pollRequestInfo.headers)">
                  <div class="io-sub-title">
                    Headers<span class="io-mask-hint">（敏感凭据已脱敏为 ******）</span>
                  </div>
                  <pre class="code-block">{{ headersText(pollRequestInfo.headers) }}</pre>
                </template>
                <template v-if="pollRequestBodyText">
                  <div class="io-sub-title">Body{{ pollRequestBodyTypeLabel }}</div>
                  <pre class="code-block">{{ pollRequestBodyText }}</pre>
                </template>
                <div
                  v-if="!hasHeaders(pollRequestInfo.headers) && !pollRequestBodyText"
                  class="empty-text"
                >
                  本次状态查询未附带 Headers 与 Body
                </div>
              </template>
              <div v-if="pollTestInfo.error && !pollTestInfo.responseDetail" class="poll-error">
                {{ pollTestInfo.error }}
              </div>
            </div>
            <div v-if="pollResponseDisplay" class="io-block poll-block">
              <div class="io-head">
                <span class="io-title">{{ pollResponseTitle }}</span>
                <span
                  class="status-chip"
                  :class="pollResponseDisplay.ok ? 'is-ok' : 'is-bad'"
                  >{{ pollResponseDisplay.status }} {{ pollResponseDisplay.statusText }}</span
                >
                <el-button
                  type="text"
                  size="mini"
                  class="io-copy"
                  @click="copyText(pollResponseCopyText)"
                  >复制</el-button
                >
              </div>
              <template v-if="hasHeaders(pollResponseDisplay.headers)">
                <div class="io-sub-title">
                  Headers<span class="io-mask-hint">（敏感凭据已脱敏为 ******）</span>
                </div>
                <pre class="code-block">{{ headersText(pollResponseDisplay.headers) }}</pre>
              </template>
              <div class="io-sub-title">Body</div>
              <pre class="code-block">{{ pollResponseBodyText }}</pre>
              <div class="poll-condition">
                <span>持续轮询条件：<code>{{ pollResultConditionText }}</code></span>
                <span>本次查询值：<code>{{ pollActualValueText }}</code></span>
                <span v-if="pollDataNotReady">数据就绪：<code>未就绪</code></span>
                <span v-if="pollAttempts">轮询次数：<code>{{ pollAttempts }}</code></span>
                <span v-if="pollDecisionLabel" class="poll-decision" :class="pollDecisionClass">
                  轮询判定：<code>{{ pollDecisionLabel }}</code>
                </span>
              </div>
              <div v-if="pollTestInfo.error" class="poll-error">{{ pollTestInfo.error }}</div>
            </div>
            <div v-if="!pollTestInfo" class="io-block poll-block poll-skipped">
              <div class="io-head">
                <span class="io-title">状态查询（轮询）</span>
              </div>
              <div class="empty-text">触发请求未通过，本次未执行状态查询</div>
            </div>
          </template>

            </el-tab-pane>
          </el-tabs>
        </template>
      </div>
      <div v-else class="result-placeholder">
        <i class="el-icon-magic-stick"></i>
        <span v-if="serverMode"
          >点击右下角「执行测试」，由服务端加载调用环境并真实发起请求（含已配置的状态查询轮询），查看测试过程与完整请求响应</span
        >
        <span v-else>点击右下角「执行测试」，查看请求、响应与断言校验结果</span>
      </div>
    </div>

    <div slot="footer" class="test-footer">
      <span class="footer-hint">
        <span v-if="serverMode"
          >由服务端加载调用环境变量并真实发起请求；若配置了状态查询轮询，会按持续轮询条件循环查询（命中继续、未命中结束，开启等待数据就绪时字段缺失或为 null 也继续轮询）直到结束或超时，敏感凭据在结果中统一脱敏</span
        >
        <span v-else-if="formConfig.queryUrl"
          >已配置状态查询（{{ queryMethod }}）：真实运行会按查询配置轮询地址，本次测试仅校验触发请求与当前响应</span
        >
        <span v-else
          >测试仅发起一次触发请求（或直接执行脚本）并按响应 JSON 校验断言</span
        >
      </span>
      <div class="footer-actions">
        <el-button size="small" @click="handleClose">关 闭</el-button>
        <el-button
          type="primary"
          size="small"
          icon="el-icon-video-play"
          :loading="loading"
          @click="runTest"
          >{{ result ? '重新测试' : '执行测试' }}</el-button
        >
      </div>
    </div>
  </el-dialog>
</template>

<script>
import {
  normalizeHttpConfig,
  runActionTest,
  isNotBlank,
  evaluateAssertions,
  assertionOperatorLabel,
  extractJsonPath,
} from '../../../lib/action-test'
import ActionApi from '../../../http/PipelineAction'

const AUTH_TYPE_LABELS = {
  none: '无鉴权',
  bearer: 'Bearer Token',
  apikey: 'API Key',
  basic: 'Basic Auth',
  oauth2: 'OAuth2',
  aksk: 'AK/SK 签名',
}

const BODY_TYPE_LABELS = {
  json: 'JSON',
  'form-data': 'form-data',
  'x-www-form-urlencoded': 'form-urlencoded',
  raw: 'Raw',
  none: '无',
}

function emptyServerResult(message) {
  return {
    success: false,
    status: null,
    durationMs: 0,
    at: '',
    response: '',
    error: message || '测试失败',
    request: null,
    responseDetail: null,
    steps: [],
    poll: null,
  }
}

/**
 * 与后端 ActionTestService.parseResponseMap 保持一致：
 * 空响应返回空对象，非 JSON 对象时包装为 { raw: body }
 */
function parseResponseMap(body) {
  if (body === null || body === undefined) {
    return {}
  }
  if (typeof body === 'string') {
    const text = body.trim()
    if (!text) {
      return {}
    }
    try {
      const parsed = JSON.parse(text)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : { raw: body }
    } catch (e) {
      return { raw: body }
    }
  }
  if (typeof body === 'object' && !Array.isArray(body)) {
    return body
  }
  return { raw: body }
}

function isJsonObjectBody(body) {
  if (body === null || body === undefined) {
    return false
  }
  if (typeof body === 'object') {
    return !Array.isArray(body)
  }
  const text = String(body).trim()
  if (!text) {
    return false
  }
  try {
    const parsed = JSON.parse(text)
    return !!parsed && typeof parsed === 'object' && !Array.isArray(parsed)
  } catch (e) {
    return false
  }
}

export default {
  name: 'ActionTestDialog',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    actionName: {
      type: String,
      default: '',
    },
    config: {
      type: Object,
      default: null,
    },
    envName: {
      type: String,
      default: '',
    },
    environments: {
      type: Array,
      default: () => [],
    },
    autoRun: {
      type: Boolean,
      default: false,
    },
    initialResult: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      formConfig: normalizeHttpConfig(null),
      inputValues: {},
      selectedEnvId: '',
      resultMode: 'local',
      loading: false,
      result: null,
      activeResultTab: 'process',
      expandedExtractSteps: [],
      assertionsExpanded: false,
    }
  },
  computed: {
    definition() {
      return (this.config && this.config.definition) || null
    },
    requestDef() {
      return (this.definition && this.definition.request) || null
    },
    serverMode() {
      return !!(this.requestDef && typeof this.requestDef === 'object')
    },
    configEnvId() {
      if (this.config && this.config.envId) {
        return this.config.envId
      }
      return (this.definition && this.definition.envId) || ''
    },
    environmentOptions() {
      return (this.environments || []).filter((env) => env && env.envId)
    },
    serverEnvId() {
      return this.selectedEnvId || this.configEnvId
    },
    activeEnv() {
      const id = this.serverEnvId
      if (!id) {
        return null
      }
      return this.environmentOptions.find((env) => env.envId === id) || null
    },
    serverEnvName() {
      if (this.activeEnv && this.activeEnv.envName) {
        return this.activeEnv.envName
      }
      return this.envName || (this.config && this.config.envName) || ''
    },
    serverEnvText() {
      const name = this.serverEnvName
      const id = this.serverEnvId
      if (name && id) {
        return name + ' · ' + id
      }
      return name || id || '—'
    },
    serverAuthType() {
      const raw = (this.requestDef && this.requestDef.authType) || 'none'
      const key = String(raw)
        .trim()
        .toLowerCase()
      return AUTH_TYPE_LABELS[key] || raw
    },
    pollConfig() {
      return (this.requestDef && this.requestDef.poll) || null
    },
    serverPollEnabled() {
      return !!(this.pollConfig && this.pollConfig.enabled)
    },
    pollMethod() {
      const method = (this.pollConfig && this.pollConfig.method) || 'GET'
      return String(method)
        .trim()
        .toUpperCase()
    },
    pollUrl() {
      return (this.pollConfig && this.pollConfig.url) || '未配置状态查询地址'
    },
    pollCompareKey() {
      return (this.pollConfig && this.pollConfig.compareKey) || ''
    },
    pollOperator() {
      return (this.pollConfig && this.pollConfig.operator) || ''
    },
    pollExpectedValue() {
      const value = this.pollConfig && this.pollConfig.value
      if (value === null || value === undefined || value === '') {
        return '—'
      }
      return String(value)
    },
    pollConditionText() {
      const key = this.pollCompareKey || '—'
      const op = this.pollOperator || '—'
      const value = this.pollExpectedValue
      const type = (this.pollConfig && this.pollConfig.valueType) || ''
      return type
        ? key + ' ' + op + ' ' + value + '（' + type + '）'
        : key + ' ' + op + ' ' + value
    },
    pollReuseAuth() {
      return !this.pollConfig || this.pollConfig.reuseAuth !== false
    },
    pollAdvanced() {
      return !!(this.pollConfig && this.pollConfig.advanced)
    },
    pollIntervalSec() {
      const value = this.pollConfig && this.pollConfig.intervalSec
      return this.pollAdvanced && value > 0 ? value : 5
    },
    pollTimeoutSec() {
      const value = this.pollConfig && this.pollConfig.timeoutSec
      return this.pollAdvanced && value > 0 ? value : 3600
    },
    pollBackoff() {
      if (!this.pollAdvanced) {
        return 'fixed'
      }
      const value = (this.pollConfig && this.pollConfig.backoff) || 'fixed'
      return String(value)
        .trim()
        .toLowerCase() === 'exponential'
        ? 'exponential'
        : 'fixed'
    },
    pollBackoffLabel() {
      return this.pollBackoff === 'exponential' ? '指数退避' : '固定间隔'
    },
    pollWaitForReady() {
      return !!(this.pollConfig && this.pollConfig.waitForReady)
    },
    pollDataNotReady() {
      const info = this.pollTestInfo
      return !!(
        info &&
        info.waitForReady &&
        (info.actualValue === null || info.actualValue === undefined)
      )
    },
    pollTestInfo() {
      return (this.result && this.result.poll) || null
    },
    pollAttempts() {
      const info = this.pollTestInfo
      return info && Number(info.attempts) > 0 ? Number(info.attempts) : 0
    },
    pollDecision() {
      return (this.pollTestInfo && this.pollTestInfo.decision) || ''
    },
    pollDecisionLabel() {
      const labels = {
        CONTINUE: '继续轮询',
        STOP: '结束轮询',
        TIMEOUT: '轮询超时',
      }
      if (this.pollDataNotReady && this.pollDecision === 'CONTINUE') {
        return '继续轮询（等待数据就绪）'
      }
      if (this.pollDataNotReady && this.pollDecision === 'TIMEOUT') {
        return '轮询超时（数据未就绪）'
      }
      return labels[this.pollDecision] || ''
    },
    pollDecisionClass() {
      return this.pollDecision ? 'is-' + this.pollDecision.toLowerCase() : ''
    },
    pollRequestTitle() {
      return this.pollAttempts > 1
        ? '状态查询请求（最后一次轮询）'
        : '状态查询请求（轮询）'
    },
    pollResponseTitle() {
      return this.pollAttempts > 1
        ? '状态查询响应（最后一次轮询）'
        : '状态查询响应（轮询）'
    },
    pollRequestInfo() {
      return (this.pollTestInfo && this.pollTestInfo.request) || null
    },
    pollRequestBodyTypeLabel() {
      const type = this.pollRequestInfo && this.pollRequestInfo.bodyType
      return type ? '（' + (BODY_TYPE_LABELS[type] || type) + '）' : ''
    },
    pollRequestBodyText() {
      return this.requestBodyTextOf(this.pollRequestInfo)
    },
    pollRequestCopyText() {
      return this.requestCopyTextOf(this.pollRequestInfo)
    },
    pollResponseDisplay() {
      const info = this.pollTestInfo
      if (!info || !info.responseDetail) {
        return null
      }
      return this.responseDisplayFrom(info.responseDetail)
    },
    pollResponseBodyText() {
      return this.responseBodyTextOf(this.pollResponseDisplay)
    },
    pollResponseCopyText() {
      return this.responseCopyTextOf(this.pollResponseDisplay)
    },
    pollResultConditionText() {
      const info = this.pollTestInfo
      if (!info) {
        return ''
      }
      const key = info.compareKey || '—'
      const op = info.operator || '—'
      const expected =
        info.expectedValue === null ||
        info.expectedValue === undefined ||
        info.expectedValue === ''
          ? '—'
          : info.expectedValue
      return key + ' ' + op + ' ' + expected
    },
    pollActualValueText() {
      const info = this.pollTestInfo
      if (!info || info.actualValue === null || info.actualValue === undefined) {
        return '未提取到'
      }
      return this.displayValue(info.actualValue)
    },
    serverInputs() {
      const inputs = (this.definition && this.definition.inputs) || []
      return inputs.filter((item) => item && item.key)
    },
    hasScript() {
      if (this.serverMode) {
        return (
          !!this.definition.scriptEnabled && isNotBlank(this.definition.script)
        )
      }
      return isNotBlank(this.formConfig.script)
    },
    summaryMode() {
      if (this.serverMode) {
        return this.requestDef.method || 'HTTP'
      }
      if (this.hasScript && !isNotBlank(this.formConfig.actionUrl)) {
        return 'SCRIPT'
      }
      return this.formConfig.method
    },
    summaryUrl() {
      if (this.serverMode) {
        return this.requestDef.url || '未配置请求地址'
      }
      if (isNotBlank(this.formConfig.actionUrl)) {
        return this.formConfig.actionUrl
      }
      return this.hasScript
        ? '由脚本提供 request，或直接返回 data'
        : '未配置请求地址'
    },
    queryMethod() {
      return (
        (this.formConfig.queryConfig && this.formConfig.queryConfig.method) ||
        'GET'
      )
    },
    isPassed() {
      const result = this.result
      if (!result) {
        return false
      }
      if (this.resultMode === 'server') {
        if (result.success === true) {
          return true
        }
        if (result.success === false) {
          return false
        }
        return this.is2xx(result.status)
      }
      return !!result.ok
    },
    resultDuration() {
      const result = this.result
      if (
        result &&
        result.durationMs !== null &&
        result.durationMs !== undefined
      ) {
        return result.durationMs
      }
      return 0
    },
    steps() {
      const result = this.result
      return (result && Array.isArray(result.steps) && result.steps) || []
    },
    extractRules() {
      const list = (this.definition && this.definition.extracts) || []
      return list
        .filter((item) => item && isNotBlank(item.name) && isNotBlank(item.path))
        .map((item) => ({
          name: String(item.name).trim(),
          path: String(item.path).trim(),
          source: item.source === 'poll' ? 'poll' : 'trigger',
          desc: item.desc || '',
        }))
    },
    stepViews() {
      return this.steps.map((step, index) => {
        const extract = this.isExtractStep(step)
        return {
          step,
          index,
          extract,
          extractInfo: extract ? this.buildExtractStepInfo() : null,
        }
      })
    },
    hasAssertStep() {
      return this.resultMode === 'server' && this.steps.length > 0
    },
    processStepTotal() {
      return this.steps.length + (this.hasAssertStep ? 1 : 0)
    },
    assertionRules() {
      const list = (this.definition && this.definition.assertions) || []
      return list
        .filter((item) => item && isNotBlank(item.compareKey))
        .map((item) => ({
          compareKey: String(item.compareKey).trim(),
          description: item.description || '',
          valueType: item.valueType || 'String',
          operator: item.operator || 'equal',
          value:
            item.value === undefined || item.value === null
              ? ''
              : String(item.value),
          showCompare: item.showCompare !== false,
        }))
    },
    assertResponseInfo() {
      const pollResponse = this.pollResponseDisplay
      const response = pollResponse || this.displayResponse
      if (!response) {
        return {
          hasResponse: false,
          source: '',
          label: '测试响应',
          meta: '测试响应（无响应数据）',
          map: null,
          status: null,
          statusText: '',
          ok: false,
          bodyText: '',
          copyText: '',
        }
      }
      const source = pollResponse ? 'poll' : 'trigger'
      const label = source === 'poll' ? '查询响应（最后一次轮询）' : '触发器响应'
      const statusText = response.statusText ? ' ' + response.statusText : ''
      return {
        hasResponse: true,
        source,
        label,
        meta: label + '（HTTP ' + response.status + statusText + '）',
        map: parseResponseMap(response.body),
        status: response.status,
        statusText: response.statusText || '',
        ok: response.ok,
        bodyText: this.responseBodyTextOf(response),
        copyText: this.responseCopyTextOf(response),
      }
    },
    assertionViews() {
      const rules = this.assertionRules
      if (!rules.length) {
        return []
      }
      const info = this.assertResponseInfo
      if (!info.hasResponse) {
        return rules.map((rule) => {
          const operator = String(rule.operator || 'equal')
            .trim()
            .toLowerCase()
          return {
            key: rule.compareKey,
            description: rule.description,
            operator,
            operatorLabel: assertionOperatorLabel(
              rule.operator,
              rule.valueType
            ),
            expected: rule.value,
            showExpected: operator !== 'not_null',
            actualText: '无响应数据',
            logic: this.assertionLogicText(operator, rule.value),
            passed: null,
            verdictText: '无响应数据，无法推算判定结果',
            message: '',
          }
        })
      }
      return evaluateAssertions(rules, info.map || {}).map((item) => ({
        key: item.key,
        description: item.description,
        operator: item.operator,
        operatorLabel: item.operatorLabel,
        expected: item.expected,
        showExpected: item.operator !== 'not_null',
        actualText: this.displayValue(item.actual),
        logic: this.assertionLogicText(item.operator, item.expected),
        passed: item.passed,
        verdictText: item.passed ? '满足条件，判定通过' : '不满足条件，判定失败',
        message: item.message || '',
      }))
    },
    assertFailedCount() {
      return this.assertionViews.filter((item) => item.passed === false).length
    },
    assertChipText() {
      if (!this.assertionRules.length) {
        return '未配置断言'
      }
      if (!this.assertResponseInfo.hasResponse) {
        return '无响应数据'
      }
      if (this.assertFailedCount === 0) {
        return '全部通过 · 判定成功'
      }
      return this.assertFailedCount + ' 条未通过 · 判定失败'
    },
    assertChipClass() {
      if (!this.assertionRules.length || !this.assertResponseInfo.hasResponse) {
        return 'is-neutral'
      }
      return this.assertFailedCount === 0 ? 'is-pass' : 'is-fail'
    },
    assertStepClass() {
      return this.assertChipClass
    },
    assertStepIcon() {
      const chipClass = this.assertChipClass
      if (chipClass === 'is-pass') {
        return 'el-icon-check'
      }
      if (chipClass === 'is-fail') {
        return 'el-icon-close'
      }
      return 'el-icon-minus'
    },
    assertSummaryDetail() {
      if (!this.assertionRules.length) {
        return '未配置结果断言：连接测试仅校验 HTTP 状态与轮询终态'
      }
      if (!this.assertResponseInfo.hasResponse) {
        return '本次测试未返回响应数据，无法按断言规则推算判断结果'
      }
      const total = this.assertionRules.length
      if (this.assertFailedCount === 0) {
        return `共 ${total} 条断言，全部满足条件；运行时全部断言通过才判定节点成功`
      }
      return `共 ${total} 条断言，${this.assertFailedCount} 条不满足条件；运行时全部断言通过才判定节点成功`
    },
    processTabLabel() {
      return this.resultMode === 'server' ? '测试过程' : '结果与断言'
    },
    processTabCount() {
      return this.resultMode === 'server'
        ? this.processStepTotal
        : this.assertions.length
    },
    detailTabLabel() {
      return '请求与响应'
    },
    assertions() {
      const result = this.result
      return (
        (result && Array.isArray(result.assertions) && result.assertions) || []
      )
    },
    requestInfo() {
      return (this.result && this.result.request) || null
    },
    requestBodyTypeLabel() {
      const type = this.requestInfo && this.requestInfo.bodyType
      if (!type) {
        return ''
      }
      return '（' + (BODY_TYPE_LABELS[type] || type) + '）'
    },
    requestBodyText() {
      return this.requestBodyTextOf(this.requestInfo)
    },
    requestCopyText() {
      return this.requestCopyTextOf(this.requestInfo)
    },
    displayResponse() {
      const result = this.result
      if (!result) {
        return null
      }
      if (this.resultMode === 'server') {
        if (result.responseDetail) {
          return this.responseDisplayFrom(result.responseDetail)
        }
        if (result.status !== null && result.status !== undefined) {
          return this.responseDisplayFrom({
            status: result.status,
            statusText: '',
            headers: {},
            body: result.response || '',
          })
        }
        return null
      }
      const response = result.response
      if (!response) {
        return null
      }
      return {
        status: response.status,
        statusText: response.statusText || '',
        ok: !!response.ok,
        headers: response.headers || {},
        body: response.rawText || '',
      }
    },
    responseBodyText() {
      return this.responseBodyTextOf(this.displayResponse)
    },
    responseCopyText() {
      return this.responseCopyTextOf(this.displayResponse)
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.init()
      }
    },
    config() {
      if (this.visible) {
        this.init()
      }
    },
    initialResult() {
      if (this.visible) {
        this.init()
      }
    },
  },
  methods: {
    init() {
      this.loading = false
      this.activeResultTab = 'process'
      this.expandedExtractSteps = []
      this.assertionsExpanded = false
      if (this.serverMode) {
        this.resultMode = 'server'
        this.formConfig = normalizeHttpConfig(null)
        this.inputValues = {}
        this.selectedEnvId = this.configEnvId || ''
        if (this.initialResult) {
          this.result = Object.assign(emptyServerResult(''), this.initialResult)
          return
        }
        this.result = null
        if (this.autoRun) {
          this.$nextTick(() => {
            this.runTest()
          })
        }
        return
      }
      this.resultMode = 'local'
      this.formConfig = normalizeHttpConfig(this.config)
      const values = {}
      this.formConfig.paramList.forEach((item) => {
        values[item.name] = item.value
      })
      this.inputValues = values
      this.result = null
      if (this.autoRun) {
        this.$nextTick(() => {
          this.runTest()
        })
      }
    },
    onEnvChange(envId) {
      this.result = null
      this.activeResultTab = 'process'
      this.expandedExtractSteps = []
      this.assertionsExpanded = false
      this.$emit('env-change', envId)
    },
    inputDefault(item) {
      if (!item) {
        return '—'
      }
      if (item.valueType === 'env') {
        return this.serverEnvId || item.defaultValue || '—'
      }
      const value = item.defaultValue
      if (value === null || value === undefined || value === '') {
        return '—'
      }
      if (typeof value === 'object') {
        try {
          return JSON.stringify(value)
        } catch (e) {
          return String(value)
        }
      }
      return String(value)
    },
    is2xx(status) {
      return typeof status === 'number' && status >= 200 && status < 300
    },
    isExtractStep(step) {
      const name = (step && step.name) || ''
      return name.includes('响应提取') || name.includes('提取变量')
    },
    buildExtractStepInfo() {
      const response = this.displayResponse
      let responseMeta = '触发器响应（无响应数据）'
      let responseMap = null
      let sourceParsed = false
      if (response) {
        const statusText = response.statusText ? ' ' + response.statusText : ''
        responseMeta =
          '触发器响应（HTTP ' + response.status + statusText + '）'
        responseMap = parseResponseMap(response.body)
        sourceParsed = isJsonObjectBody(response.body)
      }
      const items = this.extractRules.map((rule) => {
        const value = responseMap
          ? extractJsonPath(responseMap, rule.path)
          : null
        const found = value !== null && value !== undefined
        return {
          name: rule.name,
          path: rule.path,
          desc: rule.desc,
          found,
          valueText: found ? this.displayValue(value) : '',
        }
      })
      const responses = response
        ? [this.buildFoldResponse('trigger', '触发器响应', response)]
        : []
      return {
        items,
        responses,
        hasResponse: !!response,
        sourceParsed,
        responseMeta,
      }
    },
    buildFoldResponse(source, label, response) {
      return {
        source,
        label,
        status: response.status,
        statusText: response.statusText || '',
        ok: response.ok,
        bodyText: this.responseBodyTextOf(response),
        copyText: this.responseCopyTextOf(response),
      }
    },
    isExtractExpanded(index) {
      return this.expandedExtractSteps.indexOf(index) >= 0
    },
    toggleExtractStep(index) {
      const pos = this.expandedExtractSteps.indexOf(index)
      if (pos >= 0) {
        this.expandedExtractSteps.splice(pos, 1)
        return
      }
      this.expandedExtractSteps.push(index)
    },
    extractFoldLabel(view) {
      if (this.isExtractExpanded(view.index)) {
        return '收起提取明细'
      }
      const count =
        view.extractInfo && view.extractInfo.items
          ? view.extractInfo.items.length
          : 0
      return count ? `展开提取明细（${count} 条）` : '展开提取明细'
    },
    onStepHeadClick(view) {
      if (view && view.extract) {
        this.toggleExtractStep(view.index)
      }
    },
    assertionLogicText(operator, expected) {
      const op = String(operator || '')
        .trim()
        .toLowerCase()
      switch (op) {
        case 'equal':
          return '响应字段值等于「' + expected + '」'
        case 'not_equal':
          return '响应字段值不等于「' + expected + '」'
        case 'not_null':
          return '响应字段值不为空（非 null 且非空白字符串）'
        case '=':
          return '响应字段值按数字比较等于 ' + expected
        case '>':
          return '响应字段值按数字比较大于 ' + expected
        case '>=':
          return '响应字段值按数字比较大于等于 ' + expected
        case '<':
          return '响应字段值按数字比较小于 ' + expected
        case '<=':
          return '响应字段值按数字比较小于等于 ' + expected
        case 'enum_match':
          return '响应字段值属于枚举「' + expected + '」中的任一项（逗号分隔）'
        case 'array_item_match':
          return (
            '响应字段为数组，且存在元素匹配「' +
            expected +
            '」（{属性}值 形式按元素属性比对）'
          )
        case 'none_item_match':
          return '响应字段为数组，且不存在匹配「' + expected + '」的元素'
        case 'json_equal':
          return '响应字段为 JSON 对象，且包含期望 JSON 的全部字段值'
        case 'json_list_equal':
          return '响应字段为 JSON 数组，且前 N 项依次包含期望 JSON 数组的字段值'
        default:
          return '按操作符「' + operator + '」判定'
      }
    },
    handleClose() {
      if (this.loading) {
        return
      }
      this.$emit('update:visible', false)
    },
    errorText(error) {
      if (!error) {
        return '测试失败'
      }
      const pickMessage = (data) => {
        if (!data) {
          return ''
        }
        if (typeof data === 'string') {
          try {
            const parsed = JSON.parse(data)
            return (
              (parsed && (parsed.message || parsed.msg || parsed.error)) || ''
            )
          } catch (e) {
            return data
          }
        }
        if (typeof data === 'object') {
          return data.message || data.msg || data.error || ''
        }
        return ''
      }
      const fromResponse = pickMessage(error.response && error.response.data)
      if (fromResponse) {
        return fromResponse
      }
      const fromData = pickMessage(error.data)
      if (fromData) {
        return fromData
      }
      return error.message || String(error)
    },
    runTest() {
      if (this.loading) {
        return
      }
      this.activeResultTab = 'process'
      this.expandedExtractSteps = []
      this.assertionsExpanded = false
      if (this.serverMode) {
        this.runServerTest()
        return
      }
      this.resultMode = 'local'
      this.loading = true
      this.result = null
      this.$emit('start')
      runActionTest(this.formConfig, this.inputValues)
        .then((res) => {
          this.result = res
        })
        .catch((e) => {
          this.result = {
            ok: false,
            error: (e && e.message) || String(e),
            direct: false,
            request: null,
            response: null,
            output: null,
            assertions: [],
            durationMs: 0,
          }
        })
        .finally(() => {
          this.loading = false
          this.$emit('finished', this.result)
        })
    },
    runServerTest() {
      this.resultMode = 'server'
      if (!this.serverEnvId) {
        this.result = emptyServerResult('请选择调用环境')
        this.$emit('finished', this.result)
        return
      }
      this.loading = true
      this.result = null
      this.$emit('start')
      ActionApi.testAction({
        envId: this.serverEnvId,
        definition: this.buildTestDefinition(),
      })
        .then((res) => {
          const data = res && res.data
          if (data && typeof data === 'object') {
            this.result = data
          } else {
            this.result = emptyServerResult('服务端未返回测试结果')
          }
        })
        .catch((e) => {
          this.result = emptyServerResult(this.errorText(e))
        })
        .finally(() => {
          this.loading = false
          this.$emit('finished', this.result)
        })
    },
    buildTestDefinition() {
      const envId = this.serverEnvId
      const source = this.definition || {}
      const definition = Object.assign({}, source, { envId })
      if (Array.isArray(source.inputs)) {
        definition.inputs = source.inputs.map((item) => {
          if (item && item.key === 'envId' && item.valueType === 'env') {
            return Object.assign({}, item, { defaultValue: envId })
          }
          return item
        })
      }
      return definition
    },
    requestBodyTextOf(info) {
      if (!info) {
        return ''
      }
      if (this.resultMode === 'server') {
        if (isNotBlank(info.rawBody)) {
          return info.rawBody
        }
        const body = info.body
        if (body === null || body === undefined) {
          return ''
        }
        if (typeof body === 'string') {
          return this.pretty(body)
        }
        if (typeof body === 'object') {
          if (!Object.keys(body).length) {
            const method = String(info.method || '').toUpperCase()
            const bodyType = String(info.bodyType || '').toLowerCase()
            return (
              (method === 'POST' || method === 'PUT' || method === 'PATCH') &&
              bodyType !== 'none' &&
              bodyType !== 'raw' &&
              bodyType !== 'form-data' &&
              bodyType !== 'x-www-form-urlencoded'
            )
              ? '{}'
              : ''
          }
          return this.pretty(body)
        }
        return String(body)
      }
      const body = info.body
      if (!body || !Object.keys(body).length) {
        return ''
      }
      return this.pretty(body)
    },
    requestCopyTextOf(info) {
      if (!info) {
        return ''
      }
      const lines = [(info.method || '') + ' ' + (info.url || '')]
      if (this.hasHeaders(info.headers)) {
        lines.push('', this.headersText(info.headers))
      }
      const bodyText = this.requestBodyTextOf(info)
      if (bodyText) {
        lines.push('', bodyText)
      }
      return lines.join('\n')
    },
    responseDisplayFrom(detail) {
      if (!detail) {
        return null
      }
      return {
        status: detail.status,
        statusText: detail.statusText || '',
        ok: this.is2xx(detail.status),
        headers: detail.headers || {},
        body: detail.body || '',
      }
    },
    responseBodyTextOf(response) {
      if (!response) {
        return ''
      }
      const body = response.body
      if (body === null || body === undefined || body === '') {
        return '(empty)'
      }
      if (typeof body !== 'string') {
        return this.pretty(body)
      }
      const trimmed = body.trim()
      if (trimmed && (trimmed[0] === '{' || trimmed[0] === '[')) {
        try {
          return JSON.stringify(JSON.parse(body), null, 2)
        } catch (e) {
          return body
        }
      }
      return body
    },
    responseCopyTextOf(response) {
      if (!response) {
        return ''
      }
      const lines = [
        'HTTP ' +
          response.status +
          (response.statusText ? ' ' + response.statusText : ''),
      ]
      if (this.hasHeaders(response.headers)) {
        lines.push('', this.headersText(response.headers))
      }
      lines.push('', this.responseBodyTextOf(response))
      return lines.join('\n')
    },
    pretty(value) {
      if (value === undefined) {
        return ''
      }
      if (typeof value === 'string') {
        try {
          return JSON.stringify(JSON.parse(value), null, 2)
        } catch (e) {
          return value
        }
      }
      try {
        return JSON.stringify(value, null, 2)
      } catch (e) {
        return String(value)
      }
    },
    headersText(headers) {
      const source = headers || {}
      return Object.keys(source)
        .sort()
        .map((key) => key + ': ' + source[key])
        .join('\n')
    },
    hasHeaders(headers) {
      return !!headers && Object.keys(headers).length > 0
    },
    displayValue(value) {
      if (value === null || value === undefined) {
        return 'null'
      }
      if (typeof value === 'object') {
        try {
          return JSON.stringify(value)
        } catch (e) {
          return String(value)
        }
      }
      return String(value)
    },
    copyText(text) {
      if (!text) {
        return
      }
      const notify = () => {
        if (this.$message) {
          this.$message.success('已复制')
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(notify).catch(() => {})
        return
      }
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        notify()
      } catch (e) {
        // ignore
      }
      document.body.removeChild(textarea)
    },
  },
}
</script>

<style scoped>
.test-dialog-title {
  display: flex;
  align-items: center;
  gap: 10px;
}
.title-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  font-size: 15px;
}
.title-text {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
  line-height: 1.3;
}
.title-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.test-body {
  max-height: 70vh;
  overflow-y: auto;
  padding-right: 4px;
}
.cors-alert {
  margin-bottom: 12px;
}
.summary-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.summary-url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.method-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.3px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.script-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.section {
  padding: 12px;
  margin-bottom: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}
.section-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
}
.section-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.section-desc {
  font-size: 11px;
  color: var(--wd-text-3);
}
.param-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}
.param-label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 5px;
}
.param-name {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-1);
}
.type-tag,
.pos-tag {
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 10px;
  line-height: 17px;
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
}
.param-desc {
  margin-top: 4px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.empty-text {
  padding: 8px 0;
  font-size: 12px;
  color: var(--wd-text-3);
}
.result-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 22px 12px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  font-size: 12px;
  color: var(--wd-text-3);
}
.running-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px 0;
  font-size: 12.5px;
  color: var(--wd-text-2);
}
.result-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border-radius: var(--wd-radius-sm);
  border: 1px solid transparent;
}
.result-banner.is-pass {
  color: var(--wd-success);
  background: var(--wd-success-soft);
  border-color: var(--wd-success-border);
}
.result-banner.is-fail {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
  border-color: var(--wd-danger-border);
}
.banner-icon {
  font-size: 18px;
  line-height: 1.2;
}
.banner-main {
  flex: 1;
  min-width: 0;
}
.banner-title {
  font-size: 13px;
  font-weight: 600;
}
.banner-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 3px;
  font-size: 11px;
  color: var(--wd-text-2);
}
.banner-error {
  color: var(--wd-danger);
  word-break: break-all;
}
.result-tabs {
  margin-top: 2px;
}
.result-tabs ::v-deep .el-tabs__header {
  margin-bottom: 12px;
}
.result-tabs ::v-deep .el-tabs__item {
  height: 34px;
  line-height: 34px;
  font-size: 12.5px;
  font-weight: 500;
}
.result-tab-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.result-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 10px;
  font-weight: 500;
  line-height: 1;
}
.result-tabs ::v-deep .el-tabs__item.is-active .result-tab-count {
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}
.result-tabs ::v-deep .el-tab-pane > .io-block:last-child,
.result-tabs ::v-deep .el-tab-pane > .assert-block:last-child {
  margin-bottom: 0;
}
.process-block {
  margin-bottom: 0;
}
.detail-empty {
  padding: 12px 0;
}
.io-block {
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.io-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.io-title {
  flex: none;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.io-url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.io-copy {
  flex: none;
  margin-left: auto;
  padding: 0;
}
.io-count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.io-sub-title {
  margin: 8px 0 4px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.code-block {
  margin: 4px 0 0;
  padding: 8px 10px;
  max-height: 220px;
  overflow: auto;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--wd-text-1);
  white-space: pre-wrap;
  word-break: break-all;
}
.status-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 19px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 10.5px;
  font-weight: 600;
}
.status-chip.is-ok {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}
.status-chip.is-bad {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}
.assert-block {
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.assert-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
.assert-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-left-width: 3px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.assert-item.is-pass {
  border-left-color: var(--wd-success);
}
.assert-item.is-fail {
  border-left-color: var(--wd-danger);
}
.assert-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  margin-top: 1px;
  border-radius: 50%;
  font-size: 10px;
  color: #fff;
}
.assert-item.is-pass .assert-icon {
  background: var(--wd-success-solid);
}
.assert-item.is-fail .assert-icon {
  background: var(--wd-danger-solid);
}
.assert-main {
  flex: 1;
  min-width: 0;
}
.assert-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.assert-key {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.assert-desc {
  font-size: 11px;
  color: var(--wd-text-3);
}
.assert-op {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 10.5px;
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
}
.assert-values {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--wd-text-2);
}
.assert-values code {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-1);
}
.assert-msg {
  margin-top: 4px;
  font-size: 11px;
  color: var(--wd-danger);
}
.test-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: left;
}
.footer-hint {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.footer-actions {
  flex: none;
  display: flex;
  gap: 8px;
}
.env-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  max-width: 240px;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--wd-brand-cyan);
  background: var(--wd-info-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.server-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.server-info__row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 11.5px;
  line-height: 1.6;
}
.server-info__label {
  flex: none;
  width: 64px;
  color: var(--wd-text-3);
}
.server-info__value {
  flex: 1;
  min-width: 0;
  color: var(--wd-text-2);
  word-break: break-all;
}
.server-info__params {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
}
.server-info__params code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-1);
}
.io-mask-hint {
  margin-left: 2px;
  color: var(--wd-text-3);
  font-weight: 400;
}
.env-select-inline {
  width: 280px;
  max-width: 100%;
}
.env-base-url {
  margin-top: 2px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-3);
  word-break: break-all;
}
.env-option-name {
  font-size: 12px;
  color: var(--wd-text-1);
}
.env-option-url {
  margin-left: 8px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.poll-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.poll-summary__line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.poll-url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.poll-summary__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 11px;
  color: var(--wd-text-2);
}
.poll-summary__meta code {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-1);
}
.poll-summary__hint {
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.poll-block {
  border-left: 3px solid var(--wd-brand-cyan);
}
.poll-condition {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed var(--wd-border);
  font-size: 11px;
  color: var(--wd-text-2);
}
.poll-condition code {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-1);
}
.poll-decision.is-stop code {
  color: var(--wd-success);
}
.poll-decision.is-continue code {
  color: var(--wd-brand-cyan);
}
.poll-decision.is-timeout code {
  color: var(--wd-danger);
}
.poll-error {
  margin-top: 8px;
  padding: 6px 8px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-danger-soft);
  color: var(--wd-danger);
  font-size: 11px;
  line-height: 1.5;
  word-break: break-all;
}
.poll-skipped .empty-text {
  padding: 4px 0 0;
}
.step-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
.step-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 9px;
  border: 1px solid var(--wd-border);
  border-left-width: 3px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.step-item.is-pass {
  border-left-color: var(--wd-success);
}
.step-item.is-fail {
  border-left-color: var(--wd-danger);
}
.step-dot {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  margin-top: 1px;
  border-radius: 50%;
  font-size: 10px;
  color: #fff;
}
.step-item.is-pass .step-dot {
  background: var(--wd-success-solid);
}
.step-item.is-fail .step-dot {
  background: var(--wd-danger-solid);
}
.step-main {
  flex: 1;
  min-width: 0;
}
.step-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.step-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.step-duration {
  flex: none;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.step-detail {
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.55;
  color: var(--wd-text-2);
  word-break: break-all;
}
.step-head-right {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.step-head.is-toggle {
  cursor: pointer;
  user-select: none;
}
.step-head.is-toggle:hover .step-name {
  color: var(--wd-brand-hover);
}
.step-fold-toggle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 20px;
  padding: 0 7px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 999px;
  background: var(--wd-brand-soft);
  font-size: 10.5px;
  color: var(--wd-brand-hover);
  white-space: nowrap;
  transition: background 0.15s, border-color 0.15s;
}
.step-head.is-toggle:hover .step-fold-toggle {
  border-color: var(--wd-brand-hover);
}
.step-fold-arrow {
  font-size: 11px;
  font-weight: 700;
}
.step-fold-body {
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
}
.fold-note {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  font-size: 11px;
  line-height: 1.55;
  color: var(--wd-text-2);
}
.fold-note > i {
  flex: none;
  margin-top: 2px;
  color: var(--wd-brand-hover);
}
.fold-note code {
  padding: 0 3px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-1);
}
.fold-empty {
  padding-top: 4px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.extract-item {
  margin-top: 6px;
  padding: 6px 8px;
  border: 1px solid var(--wd-border);
  border-left-width: 2px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.extract-item.is-found {
  border-left-color: var(--wd-success);
}
.extract-item.is-miss {
  border-left-color: var(--wd-warning);
}
.extract-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.extract-name {
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.extract-arrow {
  font-size: 11px;
  color: var(--wd-text-3);
}
.extract-path {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--wd-brand-soft);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-brand-hover);
  word-break: break-all;
}
.extract-state {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.5px;
  white-space: nowrap;
}
.extract-state.is-ok {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}
.extract-state.is-miss {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}
.extract-value {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--wd-text-2);
}
.extract-value__label {
  flex: none;
  color: var(--wd-text-3);
}
.extract-value__text {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--wd-surface-2);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-1);
  white-space: pre-wrap;
  word-break: break-all;
}
.extract-value__empty {
  color: var(--wd-text-3);
}
.extract-desc {
  margin-top: 3px;
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.fold-resp {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--wd-border);
}
.fold-resp__item + .fold-resp__item {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--wd-border);
}
.fold-resp__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.fold-resp__title {
  font-size: 11px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.fold-resp__body {
  max-height: 280px;
}
.step-item.is-neutral {
  border-left-color: var(--wd-info);
}
.step-item.is-neutral .step-dot {
  background: var(--wd-info);
}
.assert-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 19px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}
.assert-chip.is-pass {
  color: var(--wd-success);
  background: var(--wd-success-soft);
  border-color: var(--wd-success-border);
}
.assert-chip.is-fail {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
  border-color: var(--wd-danger-border);
}
.assert-chip.is-neutral {
  color: var(--wd-info);
  background: var(--wd-info-soft);
  border-color: var(--wd-info-border);
}
.assert-mini {
  margin-top: 6px;
  padding: 7px 9px;
  border: 1px solid var(--wd-border);
  border-left-width: 2px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.assert-mini.is-pass {
  border-left-color: var(--wd-success);
}
.assert-mini.is-fail {
  border-left-color: var(--wd-danger);
}
.assert-mini.is-neutral {
  border-left-color: var(--wd-info);
}
.assert-mini__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.assert-mini__icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  font-size: 9px;
  color: #fff;
  background: var(--wd-info);
}
.assert-mini.is-pass .assert-mini__icon {
  background: var(--wd-success-solid);
}
.assert-mini.is-fail .assert-mini__icon {
  background: var(--wd-danger-solid);
}
.assert-mini__key {
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.assert-mini__desc {
  font-size: 11px;
  color: var(--wd-text-3);
}
.assert-mini__op {
  display: inline-flex;
  align-items: center;
  height: 17px;
  margin-left: auto;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--wd-surface-3);
  font-size: 10.5px;
  color: var(--wd-text-2);
}
.assert-mini__logic {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.55;
  color: var(--wd-text-2);
}
.assert-mini__label {
  flex: none;
  color: var(--wd-text-3);
}
.assert-mini__values {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin-top: 3px;
  font-size: 11px;
  color: var(--wd-text-2);
}
.assert-mini__values code {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-1);
  word-break: break-all;
}
.assert-mini__verdict {
  font-weight: 600;
}
.assert-mini.is-pass .assert-mini__verdict {
  color: var(--wd-success);
}
.assert-mini.is-fail .assert-mini__verdict {
  color: var(--wd-danger);
}
.assert-mini.is-neutral .assert-mini__verdict {
  color: var(--wd-info);
}
.assert-mini__msg {
  margin-top: 4px;
  font-size: 11px;
  color: var(--wd-danger);
}
.assert-logic {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.55;
  color: var(--wd-text-2);
}
.assert-logic__label {
  flex: none;
  color: var(--wd-text-3);
}
::v-deep .action-test-dialog {
  max-width: 94vw;
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow-pop);
  overflow: hidden;
}
::v-deep .action-test-dialog .el-dialog__header {
  padding: 14px 18px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}
::v-deep .action-test-dialog .el-dialog__headerbtn {
  top: 16px;
  right: 16px;
}
::v-deep .action-test-dialog .el-dialog__body {
  padding: 14px 18px;
  background: var(--wd-bg);
}
::v-deep .action-test-dialog .el-dialog__footer {
  padding: 10px 18px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface);
}
</style>
