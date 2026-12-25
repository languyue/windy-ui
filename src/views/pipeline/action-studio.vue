<template>
  <div class="studio">
    <!-- 顶栏 -->
    <header class="studio-top">
      <div class="top-left">
        <button class="back-btn" title="返回" @click="goBack">
          <i class="el-icon-back"></i>
        </button>
        <div class="top-title">
          <div class="top-title-text">
            {{ actionId ? '编辑 Action' : '新建 Action' }}
            <span class="type-chip">HTTP</span>
            <span v-if="actionId" class="draft-chip">{{ actionId }}</span>
          </div>
          <div class="top-sub">
            一次定义、多套调用参数复用；调用环境是第三方接口的变量与凭据集合，与部署环境无关
          </div>
        </div>
      </div>
      <div class="top-right">
        <span class="env-label">调用环境</span>
        <el-select
          v-model="form.envId"
          size="mini"
          class="env-select"
          placeholder="请选择调用环境"
          no-data-text="暂无调用环境，请先在下方新建"
        >
          <el-option
            v-for="env in environments"
            :key="env.envId"
            :label="env.envName"
            :value="env.envId"
          >
            <span class="env-opt">
              <i
                class="env-dot"
                :class="isEnvAvailable(env) ? 'is-ok' : 'is-warn'"
              ></i>
              {{ env.envName }}
            </span>
          </el-option>
        </el-select>
        <el-button
          size="mini"
          icon="el-icon-s-operation"
          @click="mechanismVisible = true"
          >运行机制</el-button
        >
        <el-button
          size="mini"
          icon="el-icon-connection"
          :loading="testing"
          @click="runConnectionTest"
          >连接测试</el-button
        >
        <el-button size="mini" @click="goBack">取消</el-button>
        <el-button size="mini" type="primary" :loading="saving" @click="openSavePreview">保存 Action</el-button>
      </div>
    </header>

    <div class="studio-body">
      <!-- 左侧锚点导航 -->
      <nav class="studio-nav">
        <div
          v-for="item in sections"
          :key="item.id"
          class="nav-item"
          :class="{ 'is-active': activeSection === item.id }"
          @click="scrollTo(item.id)"
        >
          <i :class="item.icon"></i>
          <span>{{ item.label }}</span>
        </div>
        <div class="nav-tree">
          <div class="nav-tree__title">环境变量</div>
          <div
            v-for="v in envVars"
            :key="v.variableId || v.key"
            class="nav-var"
            @click="copyVarRef(v)"
          >
            <span class="nav-var__key">{{ v.key }}</span>
            <i v-if="v.secret" class="el-icon-lock"></i>
          </div>
          <div class="nav-tree__hint">点击复制 ${KEY} 引用</div>
        </div>
      </nav>

      <!-- 主内容区 -->
      <main class="studio-main">
        <!-- 基础信息 -->
        <section id="sec-basic" class="cfg-card accent-brand">
          <header class="card-head">
            <div class="head-main">
              <span class="head-icon"><i class="el-icon-s-order"></i></span>
              <div>
                <div class="card-title">基础信息</div>
                <div class="card-desc">Action 名称与用途描述，供编排时识别</div>
              </div>
            </div>
          </header>
          <div class="card-body">
            <div class="grid-two">
              <div class="field">
                <label class="field-label">Action 名称<i class="req">*</i></label>
                <el-input
                  v-model="form.actionName"
                  size="mini"
                  maxlength="50"
                ></el-input>
              </div>
              <div class="field">
                <label class="field-label">执行类型</label>
                <div class="static-value">
                  <span class="type-chip">HTTP</span>
                  <span class="muted">调用 HTTP / HTTPS 接口，支持轮询与断言</span>
                </div>
              </div>
            </div>
            <div class="field field-full">
              <label class="field-label">描述</label>
              <el-input
                v-model="form.description"
                size="mini"
                placeholder="说明该 Action 的业务用途、对接的系统与注意事项"
                maxlength="200"
              ></el-input>
            </div>
          </div>
        </section>

        <!-- 环境与凭据 -->
        <section id="sec-env" class="cfg-card accent-cyan">
          <header class="card-head">
            <div class="head-main">
              <span class="head-icon"><i class="el-icon-cloudy"></i></span>
              <div>
                <div class="card-title">环境与凭据</div>
                <div class="card-desc">
                  调用环境是第三方接口的一组参数（基准地址 / 变量 / 凭据），切换环境即切换整套参数
                </div>
              </div>
            </div>
            <div class="head-actions">
              <el-button size="mini" icon="el-icon-plus" @click="openNewEnv"
                >新建环境</el-button
              >
              <el-button size="mini" icon="el-icon-key" @click="openEnvCredential"
                >查看凭据</el-button
              >
              <el-button size="mini" icon="el-icon-view" @click="maskVisible = true"
                >脱敏说明</el-button
              >
              <span class="chip chip-cyan"
                ><i class="el-icon-lock"></i> 凭据不落定义</span
              >
            </div>
          </header>
          <div class="card-body">
            <div class="env-meta">
              <div class="env-meta__item">
                <span class="meta-label">基准地址</span>
                <code class="meta-value">{{ currentEnv.baseUrl || '—' }}</code>
              </div>
              <div class="env-meta__item">
                <span class="meta-label">变量与凭据</span>
                <span class="meta-value"
                  >{{ envVars.length }} 个（敏感 {{ secretCount }} 个）</span
                >
              </div>
              <div class="env-meta__item">
                <span class="meta-label">环境状态</span>
                <span class="meta-value">
                  <i
                    class="env-dot"
                    :class="isEnvAvailable(currentEnv) ? 'is-ok' : 'is-warn'"
                  ></i>
                  {{ envStatusText(currentEnv) }}
                </span>
              </div>
            </div>

            <div class="sub-row">
              <span class="sub-title">环境变量</span>
              <span class="sub-count">{{ envVars.length }} 个</span>
              <span class="sub-hint"
                >在 URL / Header / 鉴权字段中输入
                <code>${KEY}</code> 引用；敏感变量运行时解密，界面与日志始终掩码</span
              >
              <el-button
                type="text"
                size="mini"
                icon="el-icon-plus"
                class="sub-action"
                @click="openAddVar"
                >新增变量</el-button
              >
            </div>
            <div class="var-grid">
              <div v-for="v in envVars" :key="v.variableId || v.key" class="var-card">
                <div class="var-card__head">
                  <code class="var-key">{{ v.key }}</code>
                  <span class="var-card__tools">
                    <span v-if="v.secret" class="secret-chip"
                      ><i class="el-icon-lock"></i> Secret</span
                    >
                    <i
                      class="el-icon-delete var-del"
                      title="删除变量"
                      @click="removeVar(v)"
                    ></i>
                  </span>
                </div>
                <div class="var-card__value" :class="{ 'is-secret': v.secret }">
                  {{ v.secret ? v.mask || '******' : v.value || '—' }}
                </div>
                <div class="var-card__foot">
                  <span class="var-desc">{{ v.desc || v.description || '' }}</span>
                  <el-button type="text" size="mini" @click="copyVarRef(v)"
                    >复制引用</el-button
                  >
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 触发器 -->
        <section id="sec-request" class="cfg-card accent-brand">
          <header class="card-head">
            <div class="head-main">
              <span class="head-icon"><i class="el-icon-connection"></i></span>
              <div>
                <div class="card-title">触发器</div>
                <div class="card-desc">
                  按鉴权方式自动注入凭据，再按 Path / Query / Header / Body 位置组装请求，并从响应中提取上下文变量
                </div>
              </div>
            </div>
            <div class="head-actions">
              <span class="chip">Action 固定</span>
            </div>
          </header>
          <div class="card-body">
            <div class="request-line">
              <el-select v-model="form.method" size="mini" class="method-select">
                <el-option
                  v-for="m in HTTP_METHODS"
                  :key="m"
                  :label="m"
                  :value="m"
                ></el-option>
              </el-select>
              <el-input
                v-model="form.url"
                size="mini"
                class="url-input"
                placeholder="${baseUrl}/v2/orders/${orderId}"
              >
                <template slot="prepend">URL</template>
              </el-input>
            </div>
            <div class="hint-line">
              Path 参数用 <code>${参数名}</code> 占位并自动识别；所有变量统一使用
              <code>${变量名}</code>（环境变量如 <code>${baseUrl}</code> / <code>${API_TOKEN}</code>），
              与编排参数或响应提取重名时保存前校验报错
            </div>
            <div v-if="urlSingleBraceWarning" class="hint-line is-warn">
              <i class="el-icon-warning-outline"></i>
              检测到疑似变量占位符 <code>{{ urlSingleBraceWarning }}</code>：变量引用需写成
              <code>${变量名}</code>（当前写法不会被替换）。保存不受影响，但连接测试会直接报错。
            </div>
            <div v-if="pathChips.length" class="chip-row">
              <span class="chip-label">已识别</span>
              <span
                v-for="p in pathChips"
                :key="p.name"
                class="ref-chip"
                >${{ '{' }}{{ p.name }}{{ '}' }}</span
              >
              <span class="chip-label">（Path 参数）</span>
            </div>

            <!-- 鉴权方式 -->
            <div class="block">
              <div class="sub-row">
                <span class="sub-title">鉴权方式</span>
                <span class="sub-hint"
                  >选择后由服务端自动注入，无需手工拼装 Header</span
                >
              </div>
              <div class="auth-types">
                <button
                  v-for="item in AUTH_TYPES"
                  :key="item.value"
                  type="button"
                  class="auth-type"
                  :class="{ 'is-active': form.authType === item.value }"
                  @click="form.authType = item.value"
                >
                  <i :class="item.icon"></i>
                  <span>{{ item.label }}</span>
                </button>
              </div>

              <div v-if="form.authType === 'bearer'" class="auth-panel">
                <div class="auth-fields">
                  <div class="field">
                    <label class="field-label">Token 引用</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.tokenRef"
                        size="mini"
                        placeholder="${API_TOKEN}"
                      ></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('auth.tokenRef', $event)" />
                    </div>
                  </div>
                </div>
                <div class="auth-preview">
                  将自动附加请求头
                  <code>Authorization: Bearer {{ resolveRef(form.auth.tokenRef) }}</code>
                </div>
              </div>

              <div v-if="form.authType === 'apiKey'" class="auth-panel">
                <div class="auth-fields auth-grid-apikey">
                  <div class="field">
                    <label class="field-label">位置</label>
                    <el-radio-group v-model="form.auth.apiKeyIn" size="mini">
                      <el-radio-button label="header">Header</el-radio-button>
                      <el-radio-button label="query">Query</el-radio-button>
                    </el-radio-group>
                  </div>
                  <div class="field">
                    <label class="field-label">名称（Key）</label>
                    <el-input
                      v-model="form.auth.apiKeyName"
                      size="mini"
                      placeholder="X-API-Key"
                    ></el-input>
                  </div>
                  <div class="field">
                    <label class="field-label">值引用（Value）</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.apiKeyValue"
                        size="mini"
                        placeholder="${API_KEY}"
                      ></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('auth.apiKeyValue', $event)" />
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="form.authType === 'basic'" class="auth-panel">
                <div class="auth-fields grid-two">
                  <div class="field">
                    <label class="field-label">用户名</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.username"
                        size="mini"
                        placeholder="如 ${BASIC_USER} 或 admin"
                      ></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('auth.username', $event)" />
                    </div>
                  </div>
                  <div class="field">
                    <label class="field-label">密码引用</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.passwordRef"
                        size="mini"
                        placeholder="${BASIC_PASSWORD}"
                      ></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('auth.passwordRef', $event)" />
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="form.authType === 'oauth2'" class="auth-panel">
                <div class="auth-fields grid-two">
                  <div class="field">
                    <label class="field-label">Token 地址</label>
                    <el-input
                      v-model="form.auth.oauthTokenUrl"
                      size="mini"
                      placeholder="${baseUrl}/oauth/token"
                    ></el-input>
                  </div>
                  <div class="field">
                    <label class="field-label">Scope</label>
                    <el-input
                      v-model="form.auth.oauthScope"
                      size="mini"
                      placeholder="order.write"
                    ></el-input>
                  </div>
                  <div class="field">
                    <label class="field-label">Client ID</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.oauthClientId"
                        size="mini"
                        placeholder="${OAUTH_CLIENT_ID}"
                      ></el-input>
                      <var-picker :vars="envVars"
                        @pick="applyVar('auth.oauthClientId', $event)"
                      />
                    </div>
                  </div>
                  <div class="field">
                    <label class="field-label">Client Secret 引用</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.oauthClientSecret"
                        size="mini"
                        placeholder="${OAUTH_CLIENT_SECRET}"
                      ></el-input>
                      <var-picker :vars="envVars"
                        @pick="applyVar('auth.oauthClientSecret', $event)"
                      />
                    </div>
                  </div>
                </div>
                <div class="auth-preview">
                  运行时自动以 client_credentials 换取 Token 并缓存，过期前自动刷新，不展示明文
                </div>
              </div>

              <div v-if="form.authType === 'aksk'" class="auth-panel">
                <div class="auth-fields grid-two">
                  <div class="field">
                    <label class="field-label">AccessKey 引用</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.akRef"
                        size="mini"
                        placeholder="${ACCESS_KEY_ID}"
                      ></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('auth.akRef', $event)" />
                    </div>
                  </div>
                  <div class="field">
                    <label class="field-label">SecretKey 引用</label>
                    <div class="input-with-var">
                      <el-input
                        v-model="form.auth.skRef"
                        size="mini"
                        placeholder="${SIGN_SK}"
                      ></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('auth.skRef', $event)" />
                    </div>
                  </div>
                  <div class="field">
                    <label class="field-label">签名算法</label>
                    <el-select v-model="form.auth.signAlgorithm" size="mini">
                      <el-option label="HMAC-SHA256" value="HMAC-SHA256" />
                      <el-option label="HMAC-SHA1" value="HMAC-SHA1" />
                      <el-option label="HMAC-SHA384" value="HMAC-SHA384" />
                      <el-option label="HMAC-SHA512" value="HMAC-SHA512" />
                      <el-option label="HMAC-MD5" value="HMAC-MD5" />
                    </el-select>
                  </div>
                </div>
                <div class="auth-preview">
                  服务端按所选算法对请求签名后附加认证头，密钥全程不落日志
                </div>
              </div>

              <div v-if="form.authType === 'none'" class="auth-panel is-muted">
                未启用鉴权：仅适用于内网免鉴权的接口
              </div>
            </div>

            <!-- 参数位置 Tabs -->
            <div class="block">
              <div class="tabs-row">
                <button
                  v-for="tab in PARAM_TABS"
                  :key="tab.value"
                  type="button"
                  class="tab-btn"
                  :class="{ 'is-active': activeParamTab === tab.value }"
                  @click="activeParamTab = tab.value"
                >
                  {{ tab.label }}
                  <span class="tab-count">{{ tabCount(tab.value) }}</span>
                </button>
              </div>

              <!-- Path -->
              <div v-if="activeParamTab === 'path'">
                <div class="kv-table">
                  <div class="kv-row kv-head path-cols">
                    <span>参数名</span>
                    <span>示例值</span>
                    <span>说明</span>
                    <span></span>
                  </div>
                  <div
                    v-for="(row, index) in form.pathParams"
                    :key="'p' + index"
                    class="kv-row path-cols"
                  >
                    <el-input v-model="row.name" size="mini" placeholder="orderId"></el-input>
                    <el-input v-model="row.value" size="mini" placeholder="示例值或 ${XXX}"></el-input>
                    <el-input v-model="row.desc" size="mini" placeholder="参数说明"></el-input>
                    <el-button
                      type="text"
                      size="mini"
                      icon="el-icon-delete"
                      class="del-btn"
                      @click="form.pathParams.splice(index, 1)"
                    ></el-button>
                  </div>
                  <div v-if="!form.pathParams.length" class="kv-empty">
                    暂无 Path 参数，在 URL 中使用 <code>${orderId}</code> 自动识别
                  </div>
                </div>
                <el-button type="text" size="mini" icon="el-icon-plus" @click="form.pathParams.push({ name: '', value: '', desc: '' })">新增 Path 参数</el-button>
              </div>

              <!-- Query -->
              <div v-if="activeParamTab === 'query'">
                <div class="kv-table">
                  <div class="kv-row kv-head query-cols">
                    <span>参数名</span>
                    <span>值 / 引用</span>
                    <span>说明</span>
                    <span>启用</span>
                    <span></span>
                  </div>
                  <div
                    v-for="(row, index) in form.query"
                    :key="'q' + index"
                    class="kv-row query-cols"
                  >
                    <el-input v-model="row.name" size="mini" placeholder="dryRun"></el-input>
                    <div class="input-with-var">
                      <el-input v-model="row.value" size="mini" placeholder="值或 ${XXX}"></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('query.' + index + '.value', $event)" />
                    </div>
                    <el-input v-model="row.desc" size="mini" placeholder="参数说明"></el-input>
                    <el-switch v-model="row.enabled"></el-switch>
                    <el-button
                      type="text"
                      size="mini"
                      icon="el-icon-delete"
                      class="del-btn"
                      @click="form.query.splice(index, 1)"
                    ></el-button>
                  </div>
                  <div v-if="!form.query.length" class="kv-empty">暂无 Query 参数</div>
                </div>
                <el-button type="text" size="mini" icon="el-icon-plus" @click="form.query.push({ name: '', value: '', desc: '', enabled: true })">新增 Query 参数</el-button>
              </div>

              <!-- Headers -->
              <div v-if="activeParamTab === 'headers'">
                <div class="kv-table">
                  <div class="kv-row kv-head header-cols">
                    <span>Header 名称</span>
                    <span>值 / 引用</span>
                    <span>说明</span>
                    <span>启用</span>
                    <span></span>
                  </div>
                  <div
                    v-for="(row, index) in form.headers"
                    :key="'h' + index"
                    class="kv-row header-cols"
                  >
                    <el-input v-model="row.name" size="mini" placeholder="X-Tenant"></el-input>
                    <div class="input-with-var">
                      <el-input v-model="row.value" size="mini" placeholder="值或 ${XXX}"></el-input>
                      <var-picker :vars="envVars" @pick="applyVar('headers.' + index + '.value', $event)" />
                    </div>
                    <el-input v-model="row.desc" size="mini" placeholder="说明"></el-input>
                    <el-switch v-model="row.enabled"></el-switch>
                    <el-button
                      type="text"
                      size="mini"
                      icon="el-icon-delete"
                      class="del-btn"
                      @click="form.headers.splice(index, 1)"
                    ></el-button>
                  </div>
                </div>
                <el-button type="text" size="mini" icon="el-icon-plus" @click="form.headers.push({ name: '', value: '', desc: '', enabled: true })">新增 Header</el-button>
                <div class="hint-line">
                  鉴权产生的 Header（如 <code>Authorization</code>）由服务端自动注入，无需在此重复填写
                </div>
              </div>

              <!-- Body -->
              <div v-if="activeParamTab === 'body'">
                <div class="body-type-row">
                  <span class="chip-label">请求体类型</span>
                  <el-radio-group v-model="form.bodyType" size="mini">
                    <el-radio-button
                      v-for="item in BODY_TYPES"
                      :key="item.value"
                      :label="item.value"
                      >{{ item.label }}</el-radio-button
                    >
                  </el-radio-group>
                  <span v-if="bodyIgnored" class="warn-tip">
                    <i class="el-icon-warning-outline"></i> 当前方法不发送 Body
                  </span>
                </div>
                <div v-if="form.bodyType === 'json' || form.bodyType === 'raw'" class="editor-box">
                  <CodeEditor
                    :key="form.bodyType"
                    :codes="form.bodyType === 'json' ? form.bodyJson : form.bodyRaw"
                    :language="form.bodyType === 'json' ? 'application/json' : 'text/plain'"
                    @change="onBodyChange"
                  />
                </div>
                <div v-if="form.bodyType === 'form-data' || form.bodyType === 'x-www-form-urlencoded'" class="kv-table">
                  <div class="kv-row kv-head form-cols">
                    <span>字段名</span>
                    <span>类型</span>
                    <span>值</span>
                    <span>说明</span>
                    <span></span>
                  </div>
                  <div
                    v-for="(row, index) in form.formFields"
                    :key="'f' + index"
                    class="kv-row form-cols"
                  >
                    <el-input v-model="row.name" size="mini" placeholder="file"></el-input>
                    <el-select v-model="row.type" size="mini">
                      <el-option label="文本" value="text" />
                      <el-option label="文件" value="file" />
                    </el-select>
                    <el-input v-model="row.value" size="mini" placeholder="文件：order.json / 文本：值"></el-input>
                    <el-input v-model="row.desc" size="mini" placeholder="说明"></el-input>
                    <el-button
                      type="text"
                      size="mini"
                      icon="el-icon-delete"
                      class="del-btn"
                      @click="form.formFields.splice(index, 1)"
                    ></el-button>
                  </div>
                </div>
                <el-button
                  v-if="form.bodyType === 'form-data' || form.bodyType === 'x-www-form-urlencoded'"
                  type="text"
                  size="mini"
                  icon="el-icon-plus"
                  @click="form.formFields.push({ name: '', type: 'text', value: '', desc: '' })"
                  >新增字段</el-button
                >
              </div>
            </div>

            <!-- 响应提取 -->
            <div class="block">
              <div class="sub-row">
                <span class="sub-title">响应提取</span>
                <span class="sub-count">{{ form.extracts.length }} 条</span>
                <span class="sub-hint"
                  >从 JSON 响应按字段路径（如 <code>data.taskId</code> / <code>data.items[0].id</code>）提取；<code>触发器响应</code> 在触发器返回后立即提取，可注入状态查询的地址 / Header / Body；<code>查询响应</code> 在轮询结束后提取写入上下文给下游</span
                >
              </div>
              <div class="kv-table">
                <div class="kv-row kv-head extract-cols">
                  <span>变量名</span>
                  <span>响应字段路径</span>
                  <span>来源</span>
                  <span>说明</span>
                  <span></span>
                </div>
                <div
                  v-for="(row, index) in form.extracts"
                  :key="'e' + index"
                  class="kv-row extract-cols"
                >
                  <el-input v-model="row.name" size="mini" placeholder="taskId"></el-input>
                  <el-input v-model="row.path" size="mini" placeholder="data.taskId"></el-input>
                  <el-select v-model="row.source" size="mini">
                    <el-option label="触发器响应" value="trigger" />
                    <el-option label="查询响应" value="poll" />
                  </el-select>
                  <el-input v-model="row.desc" size="mini" placeholder="说明"></el-input>
                  <el-button
                    type="text"
                    size="mini"
                    icon="el-icon-delete"
                    class="del-btn"
                    @click="form.extracts.splice(index, 1)"
                  ></el-button>
                </div>
              </div>
              <el-button
                type="text"
                size="mini"
                icon="el-icon-plus"
                @click="form.extracts.push({ name: '', path: '', source: 'trigger', desc: '' })"
                >新增提取规则</el-button
              >
              <div class="hint-line">
                运行时顺序：触发器响应 → 提取「触发器响应」变量 → 查询请求用 <code>${taskId}</code> 引用（同时解析环境变量）→ 轮询结束后提取「查询响应」变量写入流水线上下文 → 断言与下游引用
              </div>
            </div>
          </div>
        </section>

        <!-- 状态查询与轮询 -->
        <section id="sec-poll" class="cfg-card accent-info">
          <header class="card-head">
            <div class="head-main">
              <span class="head-icon"><i class="el-icon-refresh"></i></span>
              <div>
                <div class="card-title">
                  状态查询与轮询
                  <span class="chip">选填</span>
                </div>
                <div class="card-desc">
                  异步接口可配置查询地址：持续轮询条件成立期间保持运行中，条件不成立后进入终态判定
                </div>
              </div>
            </div>
            <el-switch v-model="form.pollEnabled"></el-switch>
          </header>
          <div v-if="form.pollEnabled" class="card-body">
            <div class="request-line">
              <el-select v-model="form.poll.method" size="mini" class="method-select">
                <el-option
                  v-for="m in HTTP_METHODS"
                  :key="m"
                  :label="m"
                  :value="m"
                ></el-option>
              </el-select>
              <el-input
                v-model="form.poll.url"
                size="mini"
                class="url-input"
                placeholder="${baseUrl}/v2/tasks/${taskId}/status"
              >
                <template slot="prepend">查询地址</template>
              </el-input>
            </div>
            <div v-if="pollUrlSingleBraceWarning" class="hint-line is-warn">
              <i class="el-icon-warning-outline"></i>
              检测到疑似变量占位符 <code>{{ pollUrlSingleBraceWarning }}</code>：变量引用需写成
              <code>${变量名}</code>（当前写法不会被替换）。保存不受影响，但连接测试会直接报错。
            </div>
            <div class="switch-line">
              <el-switch v-model="form.poll.reuseAuth"></el-switch>
              <span>查询请求复用触发器鉴权与请求头（环境变量自动替换）</span>
            </div>
            <div class="sub-row">
              <span class="sub-title">轮询判定</span>
              <span class="sub-hint">与后端 CompareParameter 字段一致：compareKey / valueType / operator / value</span>
            </div>
            <div class="poll-grid">
              <div class="field">
                <label class="field-label">结果字段（compareKey）</label>
                <el-input v-model="form.poll.compareKey" size="mini" placeholder="如 state"></el-input>
              </div>
              <div class="field">
                <label class="field-label">类型</label>
                <el-select v-model="form.poll.valueType" size="mini">
                  <el-option
                    v-for="t in ASSERT_VALUE_TYPES"
                    :key="t.value"
                    :label="t.label"
                    :value="t.value"
                  ></el-option>
                </el-select>
              </div>
              <div class="field">
                <label class="field-label">操作符</label>
                <el-select v-model="form.poll.operator" size="mini">
                  <el-option
                    v-for="op in ASSERT_OPERATORS"
                    :key="op.value"
                    :label="op.label"
                    :value="op.value"
                  ></el-option>
                </el-select>
              </div>
              <div class="field">
                <label class="field-label">期望值</label>
                <el-input
                  v-model="form.poll.value"
                  size="mini"
                  placeholder="RUNNING"
                  :disabled="!needExpectValue(form.poll.operator)"
                ></el-input>
              </div>
            </div>
            <div class="switch-line poll-ready-line">
              <el-switch v-model="form.poll.waitForReady"></el-switch>
              <span
                >等待数据就绪（查询响应 2xx 但结果字段不存在或为 null 时视为未就绪，继续轮询直到取到值或超时）</span
              >
            </div>
            <div class="switch-line poll-adv-line">
              <el-switch v-model="form.poll.advanced"></el-switch>
              <span>高级配置（间隔 / 超时 / 退避策略）</span>
              <span v-if="!form.poll.advanced" class="adv-default"
                >默认：每 5 秒轮询一次，超时 1 小时，固定间隔</span
              >
            </div>
            <div v-if="form.poll.advanced" class="poll-grid poll-grid-adv">
              <div class="field">
                <label class="field-label">间隔（秒）</label>
                <el-input-number
                  v-model="form.poll.intervalSec"
                  size="mini"
                  :min="1"
                  :controls="false"
                ></el-input-number>
              </div>
              <div class="field">
                <label class="field-label">超时（秒）</label>
                <el-input-number
                  v-model="form.poll.timeoutSec"
                  size="mini"
                  :min="10"
                  :step="60"
                  :controls="false"
                ></el-input-number>
              </div>
              <div class="field">
                <label class="field-label">退避策略</label>
                <el-select v-model="form.poll.backoff" size="mini">
                  <el-option label="固定间隔" value="fixed" />
                  <el-option label="指数退避" value="exponential" />
                </el-select>
              </div>
            </div>
            <div class="hint-line">
              条件命中（成立）时节点保持运行中（RUNNING）继续轮询；未命中时结束轮询，再按 HTTP 状态与下方断言判定终态；超时判定 TIMEOUT
            </div>
          </div>
        </section>

        <!-- 结果断言 -->
        <section id="sec-response" class="cfg-card accent-purple">
          <header class="card-head">
            <div class="head-main">
              <span class="head-icon"><i class="el-icon-finished"></i></span>
              <div>
                <div class="card-title">结果断言</div>
                <div class="card-desc">
                  对齐用例节点的「断言」：按字段逐条校验响应结果，全部通过才判定成功
                </div>
              </div>
            </div>
            <div class="head-actions">
              <span class="chip">断言期望值节点可覆盖</span>
            </div>
          </header>
          <div class="card-body">
            <div class="sub-row">
              <span class="sub-title">断言规则</span>
              <span class="sub-count">{{ form.assertions.length }} 条</span>
              <span class="sub-hint"
                >与后端 <code>CompareParameter</code> 一致：compareKey / description / valueType / operator / value，全部通过才判定成功</span
              >
            </div>
            <div class="kv-table">
              <div class="kv-row kv-head assert-cols">
                <span>字段 Key（compareKey）</span>
                <span>说明</span>
                <span>类型</span>
                <span>操作符</span>
                <span>期望值</span>
                <span></span>
              </div>
              <div
                v-for="(row, index) in form.assertions"
                :key="'a' + index"
                class="kv-row assert-cols"
              >
                <el-input v-model="row.compareKey" size="mini" placeholder="如 status"></el-input>
                <el-input v-model="row.description" size="mini" placeholder="断言说明"></el-input>
                <el-select v-model="row.valueType" size="mini">
                  <el-option
                    v-for="t in ASSERT_VALUE_TYPES"
                    :key="t.value"
                    :label="t.label"
                    :value="t.value"
                  ></el-option>
                </el-select>
                <el-select v-model="row.operator" size="mini">
                  <el-option
                    v-for="op in ASSERT_OPERATORS"
                    :key="op.value"
                    :label="op.label"
                    :value="op.value"
                  ></el-option>
                </el-select>
                <el-input
                  v-model="row.value"
                  size="mini"
                  placeholder="期望值"
                  :disabled="!needExpectValue(row.operator)"
                ></el-input>
                <el-button
                  type="text"
                  size="mini"
                  icon="el-icon-delete"
                  class="del-btn"
                  @click="form.assertions.splice(index, 1)"
                ></el-button>
              </div>
            </div>
            <el-button
              type="text"
              size="mini"
              icon="el-icon-plus"
              @click="
                form.assertions.push({
                  compareKey: '',
                  description: '',
                  valueType: 'String',
                  operator: 'equal',
                  value: '',
                  showCompare: true,
                })
              "
              >新增断言</el-button
            >
          </div>
        </section>

        <!-- 执行脚本 -->
        <section id="sec-script" class="cfg-card accent-neutral">
          <header class="card-head">
            <div class="head-main">
              <span class="head-icon"><i class="el-icon-magic-stick"></i></span>
              <div>
                <div class="card-title">
                  执行脚本
                  <span class="chip">仅复杂场景</span>
                </div>
                <div class="card-desc">
                  动态签名、加解密、按条件改写请求时启用；普通请求仅用上方 UI 配置
                </div>
              </div>
            </div>
            <div class="head-actions">
              <span class="chip">Action 固定</span>
              <el-switch v-model="form.scriptEnabled"></el-switch>
            </div>
          </header>
          <div v-if="form.scriptEnabled" class="card-body">
            <div class="contract-grid">
              <div class="contract-item">
                <code>ctx.params</code>
                <span>合并后的入参（Action 默认值 + 节点覆盖）</span>
              </div>
              <div class="contract-item">
                <code>ctx.request</code>
                <span>组装出的 method / url / headers / body</span>
              </div>
              <div class="contract-item">
                <code>ctx.context</code>
                <span>recordId / historyId / nodeId / stageId / branch / pipelineId</span>
              </div>
            </div>
            <div class="editor-box script-box">
              <CodeEditor
                :key="'script'"
                :codes="form.script"
                language="application/javascript"
                @change="onScriptChange"
              />
            </div>
          </div>
        </section>
      </main>

      <!-- 右侧摘要 -->
      <aside class="studio-aside">
        <div class="summary-card">
          <div class="summary-head">
            <span class="summary-title">执行流程预览</span>
            <span class="chip chip-cyan"><i class="el-icon-lock"></i> 已脱敏</span>
          </div>

          <!-- 1. 触发器 -->
          <div class="flow-step">
            <div class="flow-step__head">
              <span class="step-no">1</span>
              <span class="step-name">触发器</span>
              <span v-if="form.scriptEnabled" class="step-chip">脚本 · trigger</span>
            </div>
            <div class="preview-line">
              <span class="method-chip">{{ form.method }}</span>
              <span class="preview-url" :title="previewUrl">{{ previewUrl }}</span>
            </div>
            <div class="preview-section-title">Headers</div>
            <div class="preview-code">
              <div v-for="h in previewHeaders" :key="h.name" class="preview-h-line">
                <span class="h-name">{{ h.name }}:</span> <span class="h-val">{{ h.value }}</span>
              </div>
              <div v-if="!previewHeaders.length" class="preview-empty">（无附加请求头）</div>
            </div>
            <div v-if="!bodyIgnored" class="preview-section-title">Body{{ bodyLabel }}</div>
            <pre v-if="!bodyIgnored" class="preview-code preview-body">{{ previewBody }}</pre>
            <div class="preview-section-title">响应提取</div>
            <div v-if="form.extracts.length" class="flow-list">
              <div
                v-for="(item, idx) in form.extracts"
                :key="'pte' + idx"
                class="flow-item"
              >
                <code class="flow-var">${{ '{' }}{{ item.name || '未命名' }}{{ '}' }}</code>
                <span class="flow-arrow">←</span>
                <code class="flow-path">{{ item.path || '未配置响应参数' }}</code>
                <span class="flow-src"
                  >{{ item.source === 'poll' ? '来自查询响应' : '来自触发器响应' }}</span
                >
              </div>
            </div>
            <div v-else class="flow-empty">未配置响应提取</div>
            <div v-if="form.extracts.length" class="flow-meta">
              <i class="el-icon-info"></i>
              提取值可在状态查询地址 / Header / Body 中用 <code>${变量名}</code> 引用
            </div>
            <div v-if="!form.pollEnabled" class="flow-meta">
              <i class="el-icon-info"></i>
              {{
                hasTriggerExtracts
                  ? '未开启轮询：触发器响应先提取变量，再进入断言校验'
                  : '未开启轮询：触发器响应直接进入断言校验'
              }}
            </div>
          </div>

          <!-- 状态查询 -->
          <div v-if="form.pollEnabled" class="flow-step">
            <div class="flow-step__head">
              <span class="step-no">2</span>
              <span class="step-name">状态查询</span>
              <span class="step-chip">{{ form.poll.reuseAuth ? '复用触发器鉴权与请求头' : '不复用鉴权' }}</span>
            </div>
            <pre class="preview-code preview-body curl-code">{{ pollCurl }}</pre>
            <div class="flow-cond">
              <span class="flow-cond-label">持续轮询条件</span>
              <code class="flow-cond-expr">{{ pollCondition }}</code>
              <span class="flow-cond-note">命中保持 RUNNING，未命中结束轮询</span>
            </div>
            <div v-if="form.poll.waitForReady" class="flow-meta">
              <i class="el-icon-info"></i>
              已开启等待数据就绪：判定字段不存在或为 null 时继续轮询，直到取到值或超时
            </div>
            <div class="flow-meta">
              <i class="el-icon-timer"></i>
              每 {{ pollIntervalLabel }} 轮询一次 · 超时 {{ pollTimeoutLabel }} 判定 TIMEOUT
            </div>
          </div>

          <!-- 结果断言 -->
          <div class="flow-step">
            <div class="flow-step__head">
              <span class="step-no">{{ form.pollEnabled ? 3 : 2 }}</span>
              <span class="step-name">结果断言</span>
              <span class="step-chip">断言全部通过即成功</span>
            </div>
            <div v-if="form.assertions.length" class="flow-list">
              <div v-for="(item, idx) in form.assertions" :key="'pa' + idx" class="flow-item">
                <code class="flow-path">{{ item.compareKey || '未配置字段 Key' }}</code>
                <span class="flow-op">{{ item.operator }}</span>
                <code v-if="needExpectValue(item.operator)" class="flow-expect">{{ item.value }}</code>
                <span v-if="item.description" class="flow-desc">{{ item.description }}</span>
              </div>
            </div>
            <div v-else class="flow-empty">未配置断言</div>
          </div>

          <div class="preview-foot">
            <i class="el-icon-cpu"></i>
            由服务端按「{{ currentEnv.envName || '未选择调用环境' }}」的参数组装请求并按步骤依次执行，浏览器不直连目标接口
          </div>
        </div>

        <div class="summary-card">
          <div class="summary-head">
            <span class="summary-title">配置检查</span>
            <span class="summary-score">{{ checkScore }}/{{ checkList.length }}</span>
          </div>
          <div v-for="c in checkList" :key="c.label" class="check-row">
            <i
              :class="c.ok ? 'el-icon-circle-check is-ok' : 'el-icon-warning-outline is-warn'"
            ></i>
            <span :class="{ 'is-warn-text': !c.ok }">{{ c.label }}</span>
          </div>
        </div>

        <div v-if="testResult" class="summary-card test-card">
          <div class="summary-head">
            <span class="summary-title">连接测试结果</span>
            <span v-if="isTestPassed" class="chip chip-ok"><i class="el-icon-circle-check"></i> 通过</span>
            <span v-else class="chip chip-warn"><i class="el-icon-warning-outline"></i> 失败</span>
          </div>
          <div class="test-meta">
            <span>HTTP {{ testStatusText }}</span>
            <span>耗时 {{ testDurationText }} ms</span>
            <span>{{ testResult.at || '—' }}</span>
          </div>
          <div class="preview-section-title">调用环境</div>
          <div class="preview-code">
            {{ currentEnv.envName || '未选择调用环境' }} · {{ currentEnv.baseUrl || '—' }}
          </div>
          <template v-if="testResult.error">
            <div class="preview-section-title">失败原因</div>
            <pre class="preview-code preview-body">{{ testResult.error }}</pre>
          </template>
          <template v-if="testResult.response">
            <div class="preview-section-title">响应示例</div>
            <pre class="preview-code preview-body">{{ testResult.response }}</pre>
          </template>
          <template v-if="testSteps.length">
            <div class="preview-section-title">测试过程</div>
            <div class="test-steps">
              <div
                v-for="(step, idx) in testSteps"
                :key="idx"
                class="test-step-line"
              >
                <i
                  :class="
                    step.success === false
                      ? 'el-icon-circle-close is-bad'
                      : 'el-icon-circle-check is-ok'
                  "
                ></i>
                <span class="test-step-line__name">{{ step.name }}</span>
                <span
                  v-if="step.durationMs !== null && step.durationMs !== undefined"
                  class="test-step-line__ms"
                  >{{ step.durationMs }} ms</span
                >
              </div>
            </div>
          </template>
          <div class="test-card__actions">
            <el-button
              type="text"
              size="mini"
              icon="el-icon-view"
              @click="showTestDetail"
              >查看完整过程与请求响应</el-button
            >
          </div>
        </div>
      </aside>
    </div>

    <!-- 运行机制抽屉 -->
    <el-drawer
      :visible.sync="mechanismVisible"
      size="820px"
      :wrapper-closable="true"
      :append-to-body="true"
      title="Action 运行机制"
    >
      <div class="mechanism-drawer__body">
        <action-mechanism
          :poll-enabled="form.pollEnabled"
          :poll-condition="pollCondition"
        />
      </div>
    </el-drawer>

    <!-- 查看环境凭据 -->
    <el-drawer
      :visible.sync="envCredentialVisible"
      size="640px"
      :wrapper-closable="true"
      :append-to-body="true"
      title="调用环境凭据"
    >
      <div class="env-drawer__body">
        <template v-if="environments.length">
          <div class="env-drawer__bar">
            <span class="env-drawer__label">查看环境</span>
            <el-select
              v-model="envCredentialEnvId"
              size="mini"
              class="env-drawer__select"
              placeholder="请选择调用环境"
            >
              <el-option
                v-for="env in environments"
                :key="env.envId"
                :label="env.envName"
                :value="env.envId"
              >
                <span class="env-opt">
                  <i
                    class="env-dot"
                    :class="isEnvAvailable(env) ? 'is-ok' : 'is-warn'"
                  ></i>
                  {{ env.envName }}
                </span>
              </el-option>
            </el-select>
            <span class="env-drawer__hint">
              <i class="el-icon-lock"></i> 敏感凭据仅展示掩码
            </span>
          </div>

          <div v-if="credentialEnv.envId" class="env-drawer__meta">
            <div class="env-meta__item">
              <span class="meta-label">环境名称</span>
              <span class="meta-value">{{ credentialEnv.envName || '—' }}</span>
            </div>
            <div class="env-meta__item">
              <span class="meta-label">基准地址</span>
              <code class="meta-value">{{ credentialEnv.baseUrl || '—' }}</code>
            </div>
            <div class="env-meta__item">
              <span class="meta-label">环境状态</span>
              <span class="meta-value">
                <i
                  class="env-dot"
                  :class="isEnvAvailable(credentialEnv) ? 'is-ok' : 'is-warn'"
                ></i>
                {{ envStatusText(credentialEnv) }}
              </span>
            </div>
            <div class="env-meta__item">
              <span class="meta-label">变量与凭据</span>
              <span class="meta-value"
                >{{ credentialVars.length }} 个（敏感
                {{ credentialSecretCount }} 个）</span
              >
            </div>
          </div>

          <div class="sub-row">
            <span class="sub-title">变量与凭据</span>
            <span class="sub-count">{{ credentialVars.length }} 个</span>
            <span class="sub-hint"
              >在 URL / Header / 鉴权字段中输入
              <code>${KEY}</code> 引用；点击卡片右上角可编辑凭据</span
            >
          </div>
          <div v-if="credentialVars.length" class="var-grid">
            <div
              v-for="v in credentialVars"
              :key="v.variableId || v.key"
              class="var-card"
            >
              <div class="var-card__head">
                <code class="var-key">{{ v.key }}</code>
                <span class="var-card__tools">
                  <span v-if="v.secret" class="secret-chip"
                    ><i class="el-icon-lock"></i> Secret</span
                  >
                  <i
                    class="el-icon-edit var-edit"
                    title="编辑变量"
                    @click="openEditVar(v)"
                  ></i>
                </span>
              </div>
              <div class="var-card__value" :class="{ 'is-secret': v.secret }">
                {{ v.secret ? v.mask || '******' : v.value || '—' }}
              </div>
              <div class="var-card__foot">
                <span class="var-desc">{{ v.desc || v.description || '' }}</span>
                <el-button type="text" size="mini" @click="copyVarRef(v)"
                  >复制引用</el-button
                >
              </div>
            </div>
          </div>
          <div v-else class="env-drawer__empty">
            <i class="el-icon-key"></i>
            <span>该环境暂未配置变量与凭据</span>
          </div>

          <div class="dialog-hint env-drawer__note">
            <i class="el-icon-info"></i>
            <span
              >凭据不落 Action 定义：敏感变量服务端加密存储、接口只回传掩码，Action
              内仅保存 <code>${KEY}</code> 引用</span
            >
            <el-button type="text" size="mini" @click="maskVisible = true"
              >查看脱敏说明</el-button
            >
          </div>
        </template>
        <div v-else class="env-drawer__empty is-block">
          <i class="el-icon-cloudy"></i>
          <span>暂无调用环境</span>
          <el-button
            size="mini"
            type="primary"
            icon="el-icon-plus"
            @click="openNewEnvFromDrawer"
            >新建环境</el-button
          >
        </div>
      </div>
    </el-drawer>

    <!-- 新建调用环境 -->
    <el-dialog
      title="新建调用环境"
      :visible.sync="envDialogVisible"
      width="460px"
      append-to-body
    >
      <el-form
        :model="envForm"
        label-width="88px"
        size="mini"
        @submit.native.prevent
      >
        <el-form-item label="环境名称" required>
          <el-input
            v-model="envForm.envName"
            placeholder="如：客户 B · 预发"
          ></el-input>
        </el-form-item>
        <el-form-item label="基准地址" required>
          <el-input
            v-model="envForm.baseUrl"
            placeholder="https://api.example.com"
          ></el-input>
        </el-form-item>
        <el-form-item label="说明">
          <el-input
            v-model="envForm.remark"
            placeholder="该环境的用途说明"
          ></el-input>
        </el-form-item>
      </el-form>
      <div class="dialog-hint">
        创建后可在环境卡片中动态添加变量与敏感凭据，Action 内只保存
        <code>${KEY}</code> 引用；与 Windy 部署环境无关
      </div>
      <span slot="footer">
        <el-button size="mini" @click="envDialogVisible = false">取消</el-button>
        <el-button size="mini" type="primary" :loading="envSaving" @click="confirmNewEnv">创建</el-button>
      </span>
    </el-dialog>

    <!-- 新增环境变量 -->
    <el-dialog
      title="新增环境变量"
      :visible.sync="varDialogVisible"
      width="460px"
      append-to-body
    >
      <el-form
        :model="varForm"
        label-width="88px"
        size="mini"
        @submit.native.prevent
      >
        <el-form-item label="变量名" required>
          <el-input
            v-model="varForm.key"
            placeholder="如 API_TOKEN（字母开头，仅含字母、数字、下划线）"
          ></el-input>
        </el-form-item>
        <el-form-item label="变量值" required>
          <el-input
            v-model="varForm.value"
            :show-password="varForm.secret"
            placeholder="普通值或凭据明文"
          ></el-input>
        </el-form-item>
        <el-form-item label="敏感凭据">
          <el-switch v-model="varForm.secret"></el-switch>
          <span class="dialog-inline-hint"
            >开启后加密存储，界面与日志始终掩码展示</span
          >
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="varForm.desc" placeholder="用途说明"></el-input>
        </el-form-item>
      </el-form>
      <span slot="footer">
        <el-button size="mini" @click="varDialogVisible = false">取消</el-button>
        <el-button size="mini" type="primary" :loading="varSaving" @click="confirmAddVar">添加</el-button>
      </span>
    </el-dialog>

    <!-- 编辑环境变量 -->
    <el-dialog
      title="编辑环境变量"
      :visible.sync="editVarVisible"
      width="460px"
      append-to-body
    >
      <el-form
        :model="editVarForm"
        label-width="88px"
        size="mini"
        @submit.native.prevent
      >
        <el-form-item label="变量名" required>
          <el-input
            v-model="editVarForm.key"
            placeholder="如 API_TOKEN（字母开头，仅含字母、数字、下划线）"
          ></el-input>
        </el-form-item>
        <el-form-item label="变量值">
          <el-input
            v-model="editVarForm.value"
            :show-password="editVarForm.secret"
            :placeholder="editVarValuePlaceholder"
          ></el-input>
        </el-form-item>
        <el-form-item label="敏感凭据">
          <el-switch v-model="editVarForm.secret"></el-switch>
          <span class="dialog-inline-hint"
            >开启后加密存储，界面与日志始终掩码展示</span
          >
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="editVarForm.desc" placeholder="用途说明"></el-input>
        </el-form-item>
      </el-form>
      <div v-if="editVarTarget && editVarTarget.secret" class="dialog-hint">
        当前为敏感凭据，明文不回传前端；留空表示保留原值，只有输入新值才会覆盖
      </div>
      <span slot="footer">
        <el-button size="mini" @click="editVarVisible = false">取消</el-button>
        <el-button
          size="mini"
          type="primary"
          :loading="editVarSaving"
          @click="confirmEditVar"
          >保存</el-button
        >
      </span>
    </el-dialog>

    <!-- 脱敏说明 -->
    <el-dialog
      title="环境变量脱敏机制"
      :visible.sync="maskVisible"
      width="580px"
      append-to-body
    >
      <div class="mask-guide">
        <div class="mask-step">
          <span class="mask-step__no">1</span>
          <div class="mask-step__body">
            <div class="mask-step__title">加密存储（仅 Secret 变量）</div>
            <div class="mask-step__desc">
              标记为 Secret 的变量提交后由服务端用
              <code>SecretCipher</code> 加密落库：<code>AES/GCM/NoPadding</code>，每次随机
              12 字节 IV，密钥取环境变量 <code>WINDY_SECRET_KEY</code> 的 SHA-256
              摘要（16 字节）；库中只存 <code>Base64(IV + 密文)</code>，不存明文。
            </div>
          </div>
        </div>
        <div class="mask-step">
          <span class="mask-step__no">2</span>
          <div class="mask-step__body">
            <div class="mask-step__title">接口只回传掩码</div>
            <div class="mask-step__desc">
              列表 / 详情接口对敏感变量固定返回
              <code>******</code>（SECRET_MASK），明文永不回传前端；页面只拿到
              敏感标记与掩码，因此界面统一展示为 <code>******</code>。
            </div>
          </div>
        </div>
        <div class="mask-step">
          <span class="mask-step__no">3</span>
          <div class="mask-step__body">
            <div class="mask-step__title">更新不回写掩码</div>
            <div class="mask-step__desc">
              编辑敏感变量时提交 <code>******</code> 或留空，后端识别为保留原值（先解密旧值，
              再按新的 Secret 开关重新加密）；只有输入新值才会覆盖，避免掩码把真值冲掉。
            </div>
          </div>
        </div>
        <div class="mask-step">
          <span class="mask-step__no">4</span>
          <div class="mask-step__body">
            <div class="mask-step__title">运行时服务端解密注入</div>
            <div class="mask-step__desc">
              执行时服务端按当前环境解析
              <code>${KEY}</code>，敏感变量只在服务端内存解密并注入请求 Header /
              Body；Action 定义只保存 <code>${KEY}</code>
              引用，界面预览、执行日志与审计记录统一掩码。
            </div>
          </div>
        </div>
      </div>
      <span slot="footer">
        <el-button size="mini" type="primary" @click="maskVisible = false"
          >知道了</el-button
        >
      </span>
    </el-dialog>

    <!-- 保存前预览 -->
    <el-dialog
      title="保存前预览"
      :visible.sync="savePreviewVisible"
      width="780px"
      append-to-body
    >
      <div class="save-preview">
        <div v-if="variableConflicts.length" class="save-preview__error">
          <i class="el-icon-warning-outline"></i>
          <div class="save-preview__error-body">
            <div class="save-preview__error-title">变量重名校验未通过，无法保存</div>
            <div
              v-for="item in variableConflicts"
              :key="'vc-' + item.name"
              class="save-preview__error-item"
            >
              变量 <code>${{ '{' }}{{ item.name }}{{ '}' }}</code> 同时存在于
              {{ item.sourceText }}，扁平变量表会互相覆盖，请重命名其中一处。
            </div>
          </div>
        </div>
        <div class="save-preview__section">
          <div class="save-preview__title">
            <i class="el-icon-s-order"></i>
            Action 信息
          </div>
          <div class="save-preview__info">
            <div class="info-item">
              <span class="info-label">Action 名称</span>
              <span class="info-value">{{ form.actionName || '未填写' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">执行类型</span>
              <span class="info-value"><span class="type-chip">HTTP</span></span>
            </div>
            <div class="info-item">
              <span class="info-label">调用环境</span>
              <span class="info-value">
                {{ currentEnv.envName || '未选择调用环境' }} <code>{{ form.envId }}</code>
              </span>
            </div>
            <div class="info-item">
              <span class="info-label">鉴权方式</span>
              <span class="info-value">{{ authTypeLabel }}</span>
            </div>
            <div class="info-item is-full">
              <span class="info-label">请求地址</span>
              <span class="info-value">
                <code class="info-code">{{ form.method }} {{ previewUrl }}</code>
              </span>
            </div>
            <div class="info-item is-full">
              <span class="info-label">描述</span>
              <span class="info-value">{{ form.description || '—' }}</span>
            </div>
            <div class="info-item is-full">
              <span class="info-label">执行摘要</span>
              <span class="info-value">
                {{ form.pollEnabled ? '启用状态查询（' + pollCondition + '）' : '单次请求' }}
                · 响应提取 {{ form.extracts.length }} 条 · 结果断言 {{ form.assertions.length }} 条
                · {{ saveTestSummary }}
              </span>
            </div>
          </div>
        </div>

        <div class="save-preview__section">
          <div class="save-preview__title">
            <i class="el-icon-tickets"></i>
            编排参数
            <span class="save-preview__count"
              >{{ form.inputs.length }} 个 · 自动识别 {{ autoInputCount }} 个</span
            >
          </div>
          <div class="save-preview__desc">
            下面参数会出现在流水线节点的「参数」页签，节点可覆盖，未覆盖时回退 Action 默认值；触发器、响应提取、断言与脚本属于 Action 固定配置。
          </div>
          <div class="kv-table">
            <div class="kv-row kv-head preview-input-cols">
              <span>参数 Key / 显示名</span>
              <span>类型</span>
              <span>默认值</span>
              <span>必填</span>
              <span>节点可覆盖</span>
              <span>来源</span>
            </div>
            <div
              v-for="(row, index) in form.inputs"
              :key="'pv' + index"
              class="kv-row preview-input-cols"
            >
              <span class="preview-input__name">
                <code>{{ row.key || '未命名' }}</code>
                <span class="preview-input__label">{{ row.label || '—' }}</span>
              </span>
              <span>{{ inputTypeLabel(row.valueType) }}</span>
              <span class="preview-input__default">{{ inputDefaultText(row) }}</span>
              <span :class="row.required ? 'is-yes' : 'is-no'">
                {{ row.required ? '是' : '否' }}
              </span>
              <span :class="row.editable ? 'is-yes' : 'is-no'">
                {{ row.editable ? '可覆盖' : '只读' }}
              </span>
              <span class="preview-input__source">
                <span
                  class="origin-tag"
                  :class="row.origin === 'auto' ? 'is-auto' : 'is-manual'"
                  >{{ row.origin === 'auto' ? '自动' : '手动' }}</span
                >
                <span class="preview-input__source-text">{{
                  row.origin === 'auto' ? row.sourceText || '触发器' : '手动补充'
                }}</span>
              </span>
            </div>
            <div v-if="!form.inputs.length" class="kv-empty">暂无编排参数</div>
          </div>
          <div class="save-preview__hint">
            运行时按「Action 默认值 → 流水线节点 bindings → 运行级参数」合并；调用环境（envId）也是编排参数，节点可切换整套环境。
          </div>
        </div>

        <div class="save-preview__note">
          <i class="el-icon-lock"></i>
          保存后 Action 定义只记录环境变量引用（如 ${API_TOKEN}）与编排参数，不包含具体凭据值。
        </div>
      </div>
      <span slot="footer">
        <el-button size="mini" @click="savePreviewVisible = false">返回修改</el-button>
        <el-button size="mini" type="primary" :loading="saving" @click="confirmSave">确认保存</el-button>
      </span>
    </el-dialog>

    <ActionTestDialog
      :visible.sync="testDialogVisible"
      :action-name="testDialogConfig ? testDialogConfig.actionName : ''"
      :env-name="testDialogConfig ? testDialogConfig.envName : ''"
      :config="testDialogConfig"
      :environments="environments"
      :auto-run="testDialogAutoRun"
      :initial-result="testDialogInitialResult"
      @start="onTestStart"
      @finished="onTestFinished"
      @env-change="onTestEnvChange"
    />
  </div>
</template>

<script>
import CodeEditor from '../../components/CodeEditor.vue'
import VarPicker from './comp/var-picker.vue'
import ActionMechanism from './comp/action-mechanism.vue'
import ActionTestDialog from './comp/action-test-dialog.vue'
import ActionApi from '../../http/PipelineAction'

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

const BODY_TYPES = [
  { value: 'json', label: 'JSON' },
  { value: 'form-data', label: 'form-data' },
  { value: 'x-www-form-urlencoded', label: 'x-www-form-urlencoded' },
  { value: 'raw', label: 'Raw' },
  { value: 'none', label: '无' },
]

const AUTH_TYPES = [
  { value: 'none', label: '无鉴权', icon: 'el-icon-unlock' },
  { value: 'bearer', label: 'Bearer Token', icon: 'el-icon-key' },
  { value: 'apiKey', label: 'API Key', icon: 'el-icon-postcard' },
  { value: 'basic', label: 'Basic Auth', icon: 'el-icon-user' },
  { value: 'oauth2', label: 'OAuth2', icon: 'el-icon-refresh-right' },
  { value: 'aksk', label: 'AK/SK 签名', icon: 'el-icon-stamp' },
]

// 表单鉴权类型与后端 ActionDefinition 约定互转（后端 apiKey 统一为小写 apikey）
function toDefinitionAuthType(type) {
  const value = String(type || 'none').trim().toLowerCase()
  return value === 'api_key' ? 'apikey' : value
}

function toFormAuthType(type) {
  const value = String(type || 'none').trim().toLowerCase()
  return value === 'apikey' ? 'apiKey' : value
}

// 结果断言类型与操作符：与后端 CompareParameter / CompareType 保持一致
const ASSERT_VALUE_TYPES = [
  { value: 'String', label: '字符串' },
  { value: 'Integer', label: '数字' },
  { value: 'Boolean', label: '布尔' },
]

const ASSERT_OPERATORS = [
  { value: 'equal', label: '等于（等值比对）' },
  { value: 'not_equal', label: '不等于（值不相同）' },
  { value: 'not_null', label: '不为空（无需期望值）' },
  { value: 'array_item_match', label: '数组内容匹配' },
  { value: 'none_item_match', label: '数组内容不存在' },
  { value: 'enum_match', label: '枚举匹配（逗号隔开）' },
  { value: 'json_equal', label: 'JSON 对象比对' },
  { value: 'json_list_equal', label: 'JSON 数组比对' },
  { value: '=', label: '等于（数字）' },
  { value: '>', label: '大于' },
  { value: '>=', label: '大于等于' },
  { value: '<', label: '小于' },
  { value: '<=', label: '小于等于' },
]

// 编排参数类型：与 pipeline-param-model-contract.md 的 InputDef 一致
const INPUT_VALUE_TYPES = [
  { value: 'string', label: '文本' },
  { value: 'integer', label: '整数' },
  { value: 'boolean', label: '布尔' },
  { value: 'enum', label: '枚举' },
  { value: 'task', label: '用例任务' },
  { value: 'env', label: '环境' },
]

const PARAM_TABS = [
  { value: 'path', label: 'Path 参数' },
  { value: 'query', label: 'Query 参数' },
  { value: 'headers', label: 'Headers' },
  { value: 'body', label: 'Body' },
]

function createForm() {
  return {
    actionName: '',
    description: '',
    executeType: 'HTTP',
    envId: '',
    method: 'POST',
    url: '',
    authType: 'none',
    auth: {
      tokenRef: '',
      apiKeyIn: 'header',
      apiKeyName: '',
      apiKeyValue: '',
      username: '',
      passwordRef: '',
      oauthTokenUrl: '',
      oauthClientId: '',
      oauthClientSecret: '',
      oauthScope: '',
      akRef: '',
      skRef: '',
      signAlgorithm: 'HMAC-SHA256',
    },
    pathParams: [],
    query: [],
    headers: [],
    bodyType: 'json',
    bodyJson: '',
    bodyRaw: '',
    formFields: [],
    inputs: [],
    pollEnabled: false,
    poll: {
      method: 'GET',
      url: '',
      reuseAuth: true,
      compareKey: '',
      valueType: 'String',
      operator: 'equal',
      value: '',
      waitForReady: false,
      intervalSec: 5,
      timeoutSec: 3600,
      backoff: 'fixed',
      advanced: false,
    },
    extracts: [],
    assertions: [],
    scriptEnabled: false,
    script: '',
  }
}

export default {
  name: 'ActionStudio',
  components: { CodeEditor, VarPicker, ActionMechanism, ActionTestDialog },
  data() {
    return {
      HTTP_METHODS,
      BODY_TYPES,
      AUTH_TYPES,
      ASSERT_VALUE_TYPES,
      ASSERT_OPERATORS,
      INPUT_VALUE_TYPES,
      PARAM_TABS,
      environments: [],
      form: createForm(),
      // 初始化完成时的表单快照，用于判断是否存在未保存编辑
      formSnapshot: '',
      initializing: true,
      actionId: '',
      activeParamTab: 'headers',
      activeSection: 'sec-basic',
      testing: false,
      testResult: null,
      testDialogVisible: false,
      testDialogConfig: null,
      testDialogAutoRun: false,
      testDialogInitialResult: null,
      saving: false,
      envSaving: false,
      varSaving: false,
      mechanismVisible: false,
      maskVisible: false,
      savePreviewVisible: false,
      envCredentialVisible: false,
      envCredentialEnvId: '',
      envDialogVisible: false,
      envForm: { envName: '', baseUrl: '', remark: '' },
      varDialogVisible: false,
      varForm: { key: '', value: '', secret: false, desc: '' },
      editVarVisible: false,
      editVarSaving: false,
      editVarEnvId: '',
      editVarTarget: null,
      editVarForm: { key: '', value: '', secret: false, desc: '' },
      sections: [
        { id: 'sec-basic', label: '基础信息', icon: 'el-icon-s-order' },
        { id: 'sec-env', label: '环境与凭据', icon: 'el-icon-cloudy' },
        { id: 'sec-request', label: '触发器', icon: 'el-icon-connection' },
        { id: 'sec-poll', label: '查询与轮询', icon: 'el-icon-refresh' },
        { id: 'sec-response', label: '结果断言', icon: 'el-icon-finished' },
        { id: 'sec-script', label: '执行脚本', icon: 'el-icon-magic-stick' },
      ],
    }
  },
  computed: {
    autoInputCount() {
      return (this.form.inputs || []).filter((row) => row.origin === 'auto' && row.key).length
    },
    authTypeLabel() {
      const item = AUTH_TYPES.find((t) => t.value === this.form.authType)
      return item ? item.label : this.form.authType
    },
    isTestPassed() {
      const result = this.testResult
      if (!result || result.success === false) {
        return false
      }
      return result.status >= 200 && result.status < 300
    },
    saveTestSummary() {
      const result = this.testResult
      if (!result) {
        return '未进行连接测试'
      }
      if (this.isTestPassed) {
        return (
          '连接测试通过（HTTP ' + this.testStatusText + '，' + this.testDurationText + ' ms）'
        )
      }
      return '最近一次连接测试未通过'
    },
    urlSingleBraceWarning() {
      return this.singleBracePlaceholders(this.form.url)
    },
    pollUrlSingleBraceWarning() {
      return this.singleBracePlaceholders(this.form.poll && this.form.poll.url)
    },
    testStatusText() {
      const result = this.testResult
      return result && result.status !== null && result.status !== undefined
        ? result.status
        : '—'
    },
    testSteps() {
      const result = this.testResult
      return (result && Array.isArray(result.steps) && result.steps) || []
    },
    testDurationText() {
      const result = this.testResult
      return result && result.durationMs !== null && result.durationMs !== undefined
        ? result.durationMs
        : '—'
    },
    currentEnv() {
      return (
        this.environments.find((e) => e.envId === this.form.envId) ||
        this.environments[0] ||
        {}
      )
    },
    envVars() {
      return (this.currentEnv && this.currentEnv.variables) || []
    },
    secretCount() {
      return this.envVars.filter((v) => v.secret).length
    },
    credentialEnv() {
      return (
        this.environments.find((env) => env.envId === this.envCredentialEnvId) ||
        this.environments.find((env) => env.envId === this.form.envId) ||
        this.environments[0] ||
        {}
      )
    },
    credentialVars() {
      return (this.credentialEnv && this.credentialEnv.variables) || []
    },
    credentialSecretCount() {
      return this.credentialVars.filter((v) => v.secret).length
    },
    editVarValuePlaceholder() {
      if (this.editVarForm.secret && this.editVarTarget && this.editVarTarget.secret) {
        return '敏感凭据已掩码，留空表示保留原值'
      }
      return '普通值或凭据明文'
    },
    variableConflicts() {
      const groups = {}
      const add = (name, source) => {
        const key = (name || '').trim()
        if (!key) return
        if (!groups[key]) groups[key] = []
        groups[key].push(source)
      }
      const envList = this.envVars || []
      envList.forEach((v) => add(v.key, '调用环境变量'))
      const inputList = this.form.inputs || []
      inputList.forEach((row) => add(row.key, '编排参数'))
      const extractList = this.form.extracts || []
      extractList.forEach((row) => add(row.name, '响应提取'))
      return Object.keys(groups)
        .filter((key) => groups[key].length > 1)
        .map((key) => {
          const entries = groups[key]
          const unique = []
          entries.forEach((source) => {
            if (unique.indexOf(source) === -1) unique.push(source)
          })
          const repeated = entries.length > unique.length ? '（同来源重复）' : ''
          return {
            name: key,
            sources: unique,
            sourceText: unique.join(' + ') + repeated,
          }
        })
    },
    bodyIgnored() {
      return !['POST', 'PUT', 'PATCH'].includes(this.form.method) || this.form.bodyType === 'none'
    },
    bodyLabel() {
      const map = {
        json: '（JSON）',
        'form-data': '（form-data）',
        'x-www-form-urlencoded': '（x-www-form-urlencoded）',
        raw: '（Raw）',
      }
      return map[this.form.bodyType] || ''
    },
    pathChips() {
      const names = []
      const envKeys = this.envVars.map((v) => v.key)
      const regex = /\$\{([^{}]+)\}/g
      let match = regex.exec(this.form.url || '')
      while (match) {
        const name = match[1]
        if (envKeys.indexOf(name) === -1 && !names.includes(name)) {
          names.push(name)
        }
        match = regex.exec(this.form.url || '')
      }
      return names.map((name) => ({ name }))
    },
    previewUrl() {
      let text = this.resolveText(this.form.url || '')
      if (this.form.authType === 'apiKey' && this.form.auth.apiKeyIn === 'query') {
        const kv =
          this.form.auth.apiKeyName + '=' + this.resolveRef(this.form.auth.apiKeyValue)
        text += (text.indexOf('?') >= 0 ? '&' : '?') + kv
      }
      const query = (this.form.query || [])
        .filter((q) => q.enabled && q.name)
        .map((q) => q.name + '=' + this.resolveText(q.value))
      if (query.length) {
        text += (text.indexOf('?') >= 0 ? '&' : '?') + query.join('&')
      }
      return text
    },
    previewAuthHeaders() {
      const list = []
      if (this.form.authType === 'bearer') {
        list.push({
          name: 'Authorization',
          value: 'Bearer ' + this.resolveRef(this.form.auth.tokenRef),
        })
      } else if (this.form.authType === 'apiKey' && this.form.auth.apiKeyIn === 'header') {
        list.push({
          name: this.form.auth.apiKeyName,
          value: this.resolveRef(this.form.auth.apiKeyValue),
        })
      } else if (this.form.authType === 'basic') {
        list.push({
          name: 'Authorization',
          value:
            'Basic ••••••••（' +
            this.resolveRef(this.form.auth.username) +
            ' : secret）',
        })
      } else if (this.form.authType === 'oauth2') {
        list.push({ name: 'Authorization', value: 'Bearer ••••••••（自动换取并缓存）' })
      } else if (this.form.authType === 'aksk') {
        list.push({
          name: 'Authorization',
          value:
            this.form.auth.signAlgorithm +
            ' Credential=' +
            this.resolveRef(this.form.auth.akRef) +
            ', Signature=••••••••',
        })
      }
      return list
    },
    previewHeaders() {
      const list = this.previewAuthHeaders.slice()
      ;(this.form.headers || [])
        .filter((h) => h.enabled && h.name)
        .forEach((h) => list.push({ name: h.name, value: this.resolveText(h.value) }))
      return list
    },
    previewPollUrl() {
      return this.resolveText(this.form.poll.url || '')
    },
    pollCondition() {
      const poll = this.form.poll || {}
      const key = poll.compareKey || '未配置结果字段'
      const operator = poll.operator || 'equal'
      if (!this.needExpectValue(operator)) {
        return key + ' ' + operator
      }
      const value = poll.value === '' || poll.value === undefined ? '?' : poll.value
      return key + ' ' + operator + ' ' + value
    },
    previewPollHeaders() {
      return this.form.poll.reuseAuth ? this.previewHeaders : []
    },
    pollCurl() {
      const lines = [
        'curl -X ' + (this.form.poll.method || 'GET') + " '" + (this.previewPollUrl || '') + "'",
      ]
      ;(this.previewPollHeaders || []).forEach((h) => {
        lines.push("  -H '" + h.name + ': ' + h.value + "'")
      })
      return lines.join(' \\\n')
    },
    triggerExtracts() {
      return (this.form.extracts || []).filter((item) => item.source !== 'poll')
    },
    hasTriggerExtracts() {
      return this.triggerExtracts.length > 0
    },
    pollIntervalLabel() {
      const sec = this.form.poll.advanced ? this.form.poll.intervalSec : 5
      return (sec || 5) + ' 秒'
    },
    pollTimeoutLabel() {
      const sec = this.form.poll.advanced ? this.form.poll.timeoutSec : 3600
      return this.formatDuration(sec || 3600)
    },
    previewBody() {
      if (this.form.bodyType === 'json') {
        return this.resolveText(this.form.bodyJson)
      }
      if (this.form.bodyType === 'raw') {
        return this.resolveText(this.form.bodyRaw)
      }
      if (this.form.bodyType === 'form-data' || this.form.bodyType === 'x-www-form-urlencoded') {
        return this.form.formFields
          .filter((f) => f.name)
          .map((f) => f.name + '=' + (f.type === 'file' ? '[文件] ' + f.value : f.value))
          .join('&')
      }
      return ''
    },
    secretRefOk() {
      const auth = this.form.auth || {}
      const isRef = (v) => {
        if (typeof v !== 'string') return false
        const match = /^\$\{([A-Za-z][A-Za-z0-9_]*)\}$/.exec(v.trim())
        if (!match) return false
        const item = this.envVars.find((e) => e.key === match[1])
        return !!item
      }
      if (this.form.authType === 'bearer') {
        return isRef(auth.tokenRef)
      }
      if (this.form.authType === 'apiKey') {
        return isRef(auth.apiKeyValue)
      }
      if (this.form.authType === 'basic') {
        return isRef(auth.passwordRef)
      }
      if (this.form.authType === 'oauth2') {
        return isRef(auth.oauthClientSecret)
      }
      if (this.form.authType === 'aksk') {
        return isRef(auth.skRef)
      }
      return true
    },
    checkList() {
      return [
        { label: '已绑定调用环境', ok: !!this.form.envId },
        { label: '请求地址已填写', ok: !!(this.form.url && this.form.url.trim()) },
        {
          label: '敏感值均使用变量引用',
          ok: this.secretRefOk,
        },
        { label: '鉴权方式已声明', ok: this.form.authType !== 'none' },
        { label: '已配置响应断言', ok: this.form.assertions.length > 0 },
        { label: '变量名无重名冲突', ok: this.variableConflicts.length === 0 },
      ]
    },
    checkScore() {
      return this.checkList.filter((c) => c.ok).length
    },
  },
  methods: {
    goBack() {
      if (!this.$router) {
        return
      }
      // 本页唯一入口是节点列表页，返回/取消固定回节点页，不依赖 history.back()：
      // 新标签页登录回跳后历史只有当前一条（/login 被 replace），旧标签页也可能残留重复记录，
      // 依赖 history 长度或 back() 会出现点击后静默无反应
      this.$router.replace('/pipe/action')
    },
    snapshotForm() {
      this.formSnapshot = JSON.stringify(this.form)
    },
    hasUnsavedChanges() {
      if (this.initializing || !this.formSnapshot) {
        return false
      }
      return JSON.stringify(this.form) !== this.formSnapshot
    },
    handleBeforeUnload(event) {
      if (!this.hasUnsavedChanges()) {
        return
      }
      event.preventDefault()
      event.returnValue = '当前 Action 配置尚未保存，确定要刷新或离开吗？'
      return event.returnValue
    },
    envStatusText(env) {
      if (!env || !env.envId) {
        return '未选择'
      }
      const status = String(env.status || '').toUpperCase()
      if (status === 'AVAILABLE' || env.status === '可用') {
        return '可用'
      }
      if (status === 'PENDING' || env.status === '待检测') {
        return '待检测'
      }
      return env.status || '待检测'
    },
    isEnvAvailable(env) {
      return this.envStatusText(env) === '可用'
    },
    clearTestResult() {
      this.testResult = null
    },
    markConfigChanged() {
      this.clearTestResult()
      this.syncInputs(false)
    },
    singleBracePlaceholders(text) {
      if (!text) {
        return ''
      }
      // 先剔除合法的 ${var}，再找漏写 $ 的 {var}
      const rest = String(text).replace(/\$\{[A-Za-z_][A-Za-z0-9_.]*\}/g, '')
      const matches = rest.match(/\{[A-Za-z_][A-Za-z0-9_.]*\}/g) || []
      const unique = []
      matches.forEach((item) => {
        if (unique.indexOf(item) === -1) {
          unique.push(item)
        }
      })
      return unique.join(', ')
    },
    pickEnvId(preferred) {
      const target = (preferred || '').trim()
      if (target && this.environments.some((env) => env.envId === target)) {
        return target
      }
      const available = this.environments.find((env) => this.isEnvAvailable(env))
      if (available) {
        return available.envId
      }
      return this.environments.length ? this.environments[0].envId : ''
    },
    openSavePreview() {
      if (!(this.form.actionName || '').trim()) {
        if (this.$message) {
          this.$message.warning('请填写 Action 名称')
        }
        return
      }
      if (!(this.form.envId || '').trim()) {
        if (this.$message) {
          this.$message.warning('请先选择或新建调用环境')
        }
        return
      }
      this.syncInputs(false)
      if (this.variableConflicts.length && this.$message) {
        this.$message.error(
          '存在重名变量：' + this.variableConflicts.map((item) => item.name).join('、')
        )
      }
      this.savePreviewVisible = true
    },
    confirmSave() {
      if (this.saving) {
        return
      }
      if (this.variableConflicts.length) {
        if (this.$message) {
          this.$message.error(
            '变量重名，无法保存，请先处理：' +
              this.variableConflicts.map((item) => item.name).join('、')
          )
        }
        return
      }
      const actionName = (this.form.actionName || '').trim()
      if (!actionName) {
        if (this.$message) {
          this.$message.warning('请填写 Action 名称')
        }
        return
      }
      if (!(this.form.envId || '').trim()) {
        if (this.$message) {
          this.$message.warning('请先选择或新建调用环境')
        }
        return
      }
      this.syncInputs(false)
      if (this.variableConflicts.length) {
        if (this.$message) {
          this.$message.error(
            '变量重名，无法保存，请先处理：' +
              this.variableConflicts.map((item) => item.name).join('、')
          )
        }
        return
      }
      const payload = {
        actionName,
        description: (this.form.description || '').trim(),
        executeType: 'HTTP',
        definitionVersion: 2,
        definition: this.buildDefinition(),
      }
      const isUpdate = !!this.actionId
      if (isUpdate) {
        payload.actionId = this.actionId
      }
      this.saving = true
      const request = isUpdate
        ? ActionApi.updateAction(payload)
        : ActionApi.createAction(payload)
      request
        .then((res) => {
          const data = res ? res.data : null
          if (isUpdate) {
            if (data === false) {
              if (this.$message) {
                this.$message.error('Action 保存失败')
              }
              return
            }
            this.savePreviewVisible = false
            this.snapshotForm()
            if (this.$message) {
              this.$message.success('Action 已保存')
            }
            return
          }
          if (!data) {
            if (this.$message) {
              this.$message.error('Action 创建失败')
            }
            return
          }
          this.actionId = data
          this.savePreviewVisible = false
          this.snapshotForm()
          if (this.$message) {
            this.$message.success('Action 已创建：' + data)
          }
        })
        .catch(() => {})
        .finally(() => {
          this.saving = false
        })
    },
    scrollTo(id) {
      this.activeSection = id
      const el = document.getElementById(id)
      if (el && el.scrollIntoView) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    },
    copyVarRef(v) {
      const text = '${' + v.key + '}'
      const notify = () => {
        if (this.$message) {
          this.$message.success('已复制 ' + text)
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(notify).catch(() => {})
        return
      }
      if (this.$message) {
        this.$message.info(text)
      }
    },
    applyVar(path, key) {
      const text = '${' + key + '}'
      const parts = path.split('.')
      let target = this.form
      for (let i = 0; i < parts.length - 1; i++) {
        target = target[parts[i]]
      }
      this.$set(target, parts[parts.length - 1], text)
    },
    loadEnvironments(preferEnvId) {
      const preferred = preferEnvId || this.form.envId
      return ActionApi.getActionEnvs()
        .then((res) => {
          const list = (res && res.data) || []
          this.environments = list.map((env) => {
            const variables = (env.variables || []).map((item) =>
              Object.assign({}, item, {
                desc: item.desc || item.description || '',
              })
            )
            return Object.assign({}, env, { variables })
          })
          const exists = this.environments.some((env) => env.envId === preferred)
          if (preferred && exists) {
            if (this.form.envId !== preferred) {
              this.form.envId = preferred
            }
          } else if (!this.environments.some((env) => env.envId === this.form.envId)) {
            // 新建 Action 时不自动选中调用环境，由用户显式选择
            this.form.envId = ''
          }
          this.syncInputs(false)
          return this.environments
        })
        .catch(() => [])
    },
    loadAction(actionId) {
      return ActionApi.getAction(actionId)
        .then((res) => {
          const detail = (res && res.data) || {}
          this.actionId = detail.actionId || actionId
          if (detail.definition) {
            this.applyDefinitionToForm(detail.definition, detail)
          } else {
            this.applyLegacyToForm(detail)
          }
          this.syncInputs(false)
        })
        .catch(() => {})
    },
    applyDefinitionToForm(definition, detail) {
      const def = definition || {}
      const base = createForm()
      const request = def.request || {}
      const auth = request.auth || {}
      const poll = request.poll || {}
      const envId = this.pickEnvId(def.envId)
      const form = Object.assign({}, base, {
        actionName: (detail && detail.actionName) || base.actionName,
        description: (detail && detail.description) || '',
        executeType: (detail && detail.executeType) || 'HTTP',
        envId,
        method: String(request.method || base.method)
          .trim()
          .toUpperCase(),
        url: request.url || '',
        authType: toFormAuthType(request.authType || 'none'),
        auth: {
          tokenRef: auth.tokenRef || '',
          apiKeyIn: auth.apiKeyIn || 'header',
          apiKeyName: auth.apiKeyName || '',
          apiKeyValue: auth.apiKeyValue || '',
          username: auth.username || '',
          passwordRef: auth.passwordRef || '',
          oauthTokenUrl: auth.oauthTokenUrl || '',
          oauthClientId: auth.oauthClientId || '',
          oauthClientSecret: auth.oauthClientSecret || '',
          oauthScope: auth.oauthScope || '',
          akRef: auth.akRef || '',
          skRef: auth.skRef || '',
          signAlgorithm: auth.signAlgorithm || 'HMAC-SHA256',
        },
        pathParams: (request.pathParams || []).map((row) => ({
          name: row.name || '',
          value: row.value === undefined || row.value === null ? '' : String(row.value),
          desc: row.desc || '',
        })),
        query: (request.query || []).map((row) => ({
          name: row.name || '',
          value: row.value === undefined || row.value === null ? '' : String(row.value),
          desc: row.desc || '',
          enabled: row.enabled !== false,
        })),
        headers: (request.headers || []).map((row) => ({
          name: row.name || '',
          value: row.value === undefined || row.value === null ? '' : String(row.value),
          desc: row.desc || '',
          enabled: row.enabled !== false,
        })),
        bodyType: String(request.bodyType || 'json')
          .trim()
          .toLowerCase(),
        bodyJson:
          request.bodyJson === undefined || request.bodyJson === null
            ? ''
            : String(request.bodyJson),
        bodyRaw:
          request.bodyRaw === undefined || request.bodyRaw === null
            ? ''
            : String(request.bodyRaw),
        formFields: (request.formFields || []).map((row) => ({
          name: row.name || '',
          type: row.type || 'text',
          value: row.value === undefined || row.value === null ? '' : String(row.value),
          desc: row.desc || '',
        })),
        inputs: (def.inputs || []).map((row) => {
          const key = row.key || ''
          return Object.assign({}, row, {
            key,
            label: row.label || key,
            valueType: row.valueType || 'string',
            required: !!row.required,
            defaultValue: row.valueType === 'env' ? envId : row.defaultValue,
            editable: row.editable !== false,
            origin: key === 'envId' ? 'auto' : row.origin || 'manual',
            sources: row.sources || [],
            sourceText: row.sourceText || (row.sources || []).join(' / '),
          })
        }),
        pollEnabled: !!poll.enabled,
        poll: {
          method: String(poll.method || base.poll.method || 'GET')
            .trim()
            .toUpperCase(),
          url: poll.url || '',
          reuseAuth: poll.reuseAuth !== false,
          compareKey: poll.compareKey || '',
          valueType: poll.valueType || 'String',
          operator: poll.operator || 'equal',
          value: poll.value === undefined || poll.value === null ? '' : String(poll.value),
          waitForReady: !!poll.waitForReady,
          intervalSec: poll.intervalSec || 5,
          timeoutSec: poll.timeoutSec || 3600,
          backoff: poll.backoff || 'fixed',
          advanced: !!poll.advanced,
        },
        extracts: (def.extracts || []).map((row) => ({
          name: row.name || '',
          path: row.path || '',
          source: row.source === 'poll' ? 'poll' : 'trigger',
          desc: row.desc || '',
          sample: row.sample === undefined || row.sample === null ? '' : String(row.sample),
        })),
        assertions: (def.assertions || []).map((row) => ({
          compareKey: row.compareKey || '',
          description: row.description || '',
          valueType: row.valueType || 'String',
          operator: row.operator || 'equal',
          value: row.value === undefined || row.value === null ? '' : String(row.value),
          showCompare: row.showCompare !== false,
        })),
        scriptEnabled: !!def.scriptEnabled,
        script:
          def.script === undefined || def.script === null ? base.script : String(def.script),
      })
      this.testResult = null
      this.form = form
    },
    applyLegacyToForm(detail) {
      const source = detail || {}
      const base = createForm()
      const paramList = (source.paramList || []).filter((item) => item && item.name)
      const pathParams = []
      const query = []
      const headers = []
      const bodyParams = []
      paramList.forEach((item) => {
        const name = String(item.name || '').trim()
        if (!name) {
          return
        }
        const value = item.value === undefined || item.value === null ? '' : String(item.value)
        const desc = item.description || ''
        const position = String(item.position || 'Body').toLowerCase()
        if (position === 'path') {
          pathParams.push({ name, value, desc })
        } else if (position === 'query') {
          query.push({ name, value, desc, enabled: true })
        } else if (position === 'header') {
          headers.push({ name, value, desc, enabled: true })
        } else {
          bodyParams.push({ name, value, desc })
        }
      })
      const legacyHeaders = source.headers || {}
      Object.keys(legacyHeaders).forEach((key) => {
        if (!key || headers.some((row) => row.name.toLowerCase() === key.toLowerCase())) {
          return
        }
        const value = legacyHeaders[key]
        headers.push({
          name: key,
          value: value === undefined || value === null ? '' : String(value),
          desc: '请求头',
          enabled: true,
        })
      })
      const queryConfig = source.queryConfig || {}
      const queryUrl = source.queryUrl || ''
      const loop = source.loopExpression || {}
      const bodyType = String(source.bodyType || 'json')
        .trim()
        .toLowerCase()
      let bodyJson = ''
      let bodyRaw = ''
      let formFields = []
      if (bodyType === 'json' && bodyParams.length) {
        const body = {}
        bodyParams.forEach((item) => {
          body[item.name] = item.value
        })
        bodyJson = JSON.stringify(body, null, 2)
      } else if (bodyType === 'raw' && bodyParams.length) {
        bodyRaw = bodyParams.map((item) => item.name + '=' + item.value).join('&')
      } else if (bodyType === 'form-data' || bodyType === 'x-www-form-urlencoded') {
        formFields = bodyParams.map((item) => ({
          name: item.name,
          type: 'text',
          value: item.value,
          desc: item.desc,
        }))
      }
      const envId = this.pickEnvId('')
      const form = Object.assign({}, base, {
        actionName: source.actionName || base.actionName,
        description: source.description || '',
        executeType: source.executeType || 'HTTP',
        envId,
        method: String(source.method || 'POST')
          .trim()
          .toUpperCase(),
        url: source.actionUrl || '',
        authType: 'none',
        pathParams,
        query,
        headers,
        bodyType,
        bodyJson,
        bodyRaw,
        formFields,
        inputs: [],
        pollEnabled: !!queryUrl,
        poll: {
          method: String(queryConfig.method || 'GET')
            .trim()
            .toUpperCase(),
          url: queryUrl,
          reuseAuth: true,
          compareKey: loop.compareKey || '',
          valueType: loop.valueType || 'String',
          operator: loop.operator || 'equal',
          value: loop.value === undefined || loop.value === null ? '' : String(loop.value),
          waitForReady: false,
          intervalSec: 5,
          timeoutSec: 3600,
          backoff: 'fixed',
          advanced: false,
        },
        extracts: [],
        assertions: (source.compareResults || []).map((row) => ({
          compareKey: row.compareKey || '',
          description: row.description || '',
          valueType: row.valueType || 'String',
          operator: row.operator || 'equal',
          value: row.value === undefined || row.value === null ? '' : String(row.value),
          showCompare: row.showCompare !== false,
        })),
        scriptEnabled: !!(source.script && String(source.script).trim()),
        script: source.script || '',
      })
      this.testResult = null
      this.form = form
      this.syncInputs(false)
      const autoKeys = {}
      this.form.inputs.forEach((row) => {
        autoKeys[row.key] = true
      })
      const manual = []
      paramList.forEach((item) => {
        const key = String(item.name || '').trim()
        if (
          !key ||
          key === 'envId' ||
          autoKeys[key] ||
          !/^[A-Za-z][A-Za-z0-9_]*$/.test(key) ||
          manual.some((row) => row.key === key)
        ) {
          return
        }
        const value = item.value === undefined || item.value === null ? '' : String(item.value)
        manual.push({
          key,
          label: item.description || key,
          valueType: this.inferInputType(value),
          defaultValue: value,
          required: false,
          editable: true,
          origin: 'manual',
          sources: ['历史参数'],
          sourceText: '历史参数',
        })
      })
      if (manual.length) {
        this.form.inputs = this.form.inputs.concat(manual)
      }
    },
    buildDefinition() {
      const form = this.form
      const auth = form.auth || {}
      const poll = form.poll || {}
      const envId = (form.envId || '').trim()
      const cleanText = (value) => (value === undefined || value === null ? '' : String(value))
      const buildKeyValues = (rows, withEnabled) => {
        const result = []
        ;(rows || []).forEach((row) => {
          if (!row) {
            return
          }
          const name = cleanText(row.name).trim()
          const value = cleanText(row.value)
          const desc = cleanText(row.desc)
          if (!name && !value) {
            return
          }
          const item = { name, value, desc }
          if (withEnabled) {
            item.enabled = row.enabled !== false
          }
          result.push(item)
        })
        return result
      }
      const formFields = []
      ;(form.formFields || []).forEach((row) => {
        if (!row) {
          return
        }
        const name = cleanText(row.name).trim()
        const value = cleanText(row.value)
        if (!name && !value) {
          return
        }
        formFields.push({
          name,
          type: row.type || 'text',
          value,
          desc: cleanText(row.desc),
        })
      })
      const inputs = []
      ;(form.inputs || []).forEach((row) => {
        if (!row) {
          return
        }
        const key = cleanText(row.key).trim()
        if (!key) {
          return
        }
        const valueType = row.valueType || 'string'
        const input = {
          key,
          label: cleanText(row.label) || key,
          valueType,
          required: !!row.required,
          defaultValue:
            valueType === 'env'
              ? envId
              : row.defaultValue === undefined
              ? null
              : row.defaultValue,
          editable: row.editable !== false,
          origin: row.origin || 'auto',
          sources: row.sources || [],
          sourceText: cleanText(row.sourceText) || (row.sources || []).join(' / '),
        }
        ;['editableAt', 'optionsSource', 'options', 'validation', 'placeholder', 'description'].forEach(
          (field) => {
            if (row[field] !== undefined) {
              input[field] = row[field]
            }
          }
        )
        inputs.push(input)
      })
      const extracts = []
      ;(form.extracts || []).forEach((row) => {
        if (!row) {
          return
        }
        const name = cleanText(row.name).trim()
        const path = cleanText(row.path).trim()
        if (!name && !path) {
          return
        }
        extracts.push({
          name,
          path,
          source: row.source === 'poll' ? 'poll' : 'trigger',
          desc: cleanText(row.desc),
          sample: cleanText(row.sample),
        })
      })
      const assertions = []
      ;(form.assertions || []).forEach((row) => {
        if (!row) {
          return
        }
        const compareKey = cleanText(row.compareKey).trim()
        if (!compareKey) {
          return
        }
        assertions.push({
          compareKey,
          description: cleanText(row.description),
          valueType: row.valueType || 'String',
          operator: row.operator || 'equal',
          value: cleanText(row.value),
          showCompare: row.showCompare !== false,
        })
      })
      return {
        envId,
        request: {
          method: cleanText(form.method || 'GET')
            .trim()
            .toUpperCase(),
          url: cleanText(form.url).trim(),
          authType: toDefinitionAuthType(form.authType),
          auth: {
            tokenRef: cleanText(auth.tokenRef),
            apiKeyIn: auth.apiKeyIn || 'header',
            apiKeyName: cleanText(auth.apiKeyName),
            apiKeyValue: cleanText(auth.apiKeyValue),
            username: cleanText(auth.username),
            passwordRef: cleanText(auth.passwordRef),
            oauthTokenUrl: cleanText(auth.oauthTokenUrl),
            oauthClientId: cleanText(auth.oauthClientId),
            oauthClientSecret: cleanText(auth.oauthClientSecret),
            oauthScope: cleanText(auth.oauthScope),
            akRef: cleanText(auth.akRef),
            skRef: cleanText(auth.skRef),
            signAlgorithm: cleanText(auth.signAlgorithm) || 'HMAC-SHA256',
          },
          pathParams: buildKeyValues(form.pathParams, false),
          query: buildKeyValues(form.query, true),
          headers: buildKeyValues(form.headers, true),
          bodyType: form.bodyType || 'json',
          bodyJson: cleanText(form.bodyJson),
          bodyRaw: cleanText(form.bodyRaw),
          formFields,
          poll: {
            enabled: !!form.pollEnabled,
            method: cleanText(poll.method || 'GET')
              .trim()
              .toUpperCase(),
            url: cleanText(poll.url).trim(),
            reuseAuth: poll.reuseAuth !== false,
            compareKey: cleanText(poll.compareKey).trim(),
            valueType: poll.valueType || 'String',
            operator: poll.operator || 'equal',
            value: cleanText(poll.value),
            waitForReady: !!poll.waitForReady,
            intervalSec: Number(poll.intervalSec) || 5,
            timeoutSec: Number(poll.timeoutSec) || 3600,
            backoff: poll.backoff || 'fixed',
            advanced: !!poll.advanced,
          },
        },
        inputs,
        extracts,
        assertions,
        scriptEnabled: !!form.scriptEnabled,
        script: cleanText(form.script),
      }
    },
    resolveRef(text) {
      if (!text) {
        return ''
      }
      return String(text).replace(/\$\{([A-Za-z][A-Za-z0-9_]*)\}/g, (whole, key) => {
        const item = this.envVars.find((e) => e.key === key)
        if (!item) {
          return whole
        }
        return item.secret ? item.mask || '******' : item.value
      })
    },
    resolveText(text) {
      if (!text) {
        return ''
      }
      let result = this.resolveRef(text)
      ;(this.form.pathParams || []).forEach((p) => {
        if (p.name) {
          const value = this.resolveRef(p.value || '')
          result = result.split('${' + p.name + '}').join(value)
        }
      })
      ;(this.form.inputs || []).forEach((row) => {
        if (row.key && row.valueType !== 'env') {
          const value = row.defaultValue
          if (value !== undefined && value !== null && value !== '') {
            result = result.split('${' + row.key + '}').join(String(value))
          }
        }
      })
      ;(this.form.extracts || []).forEach((e) => {
        if (e.name && e.sample !== undefined && e.sample !== '') {
          result = result.split('${' + e.name + '}').join(String(e.sample))
        }
      })
      return result
    },
    needExpectValue(operator) {
      return operator !== 'not_null'
    },
    inputTypeLabel(valueType) {
      const item = INPUT_VALUE_TYPES.find((t) => t.value === valueType)
      return item ? item.label : valueType || '—'
    },
    inputDefaultText(row) {
      if (row.valueType === 'env') {
        const env = this.environments.find((e) => e.envId === this.form.envId)
        return env ? env.envName : this.form.envId || '—'
      }
      const value = row.defaultValue
      if (value === undefined || value === null || value === '') {
        return '—'
      }
      return String(value)
    },
    inferInputType(value) {
      const text = value === undefined || value === null ? '' : String(value).trim()
      if (text === 'true' || text === 'false') {
        return 'boolean'
      }
      if (/^-?\d+$/.test(text)) {
        return 'integer'
      }
      return 'string'
    },
    collectAutoInputs() {
      const map = {}
      const add = (key, patch) => {
        if (!key || !/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) {
          return
        }
        const prev = map[key] || {}
        const next = Object.assign(
          {
            key,
            label: key,
            valueType: 'string',
            defaultValue: '',
            required: false,
            editable: true,
            origin: 'auto',
            sources: [],
          },
          prev,
          patch || {}
        )
        next.required = Boolean(prev.required || (patch && patch.required))
        const sources = (prev.sources || []).slice()
        const incomingSources = (patch && patch.sources) || []
        incomingSources.forEach((source) => {
          if (source && sources.indexOf(source) === -1) {
            sources.push(source)
          }
        })
        next.sources = sources
        map[key] = next
      }
      add('envId', {
        label: '调用环境',
        valueType: 'env',
        defaultValue: this.form.envId,
        required: true,
        sources: ['调用环境'],
      })
      ;(this.form.pathParams || []).forEach((p) => {
        if (!p.name) {
          return
        }
        add(p.name, {
          label: p.desc || p.name,
          defaultValue: p.value || '',
          valueType: this.inferInputType(p.value),
          required: true,
          sources: ['Path 参数'],
        })
      })
      const envKeys = this.envVars.map((v) => v.key)
      const scan = (text, required, source) => {
        if (!text) {
          return
        }
        const regex = /\$\{([^{}]+)\}/g
        let match = regex.exec(text)
        while (match) {
          const name = match[1]
          const isReserved =
            name.indexOf('env.') === 0 ||
            name.indexOf('ctx.') === 0 ||
            name.indexOf('run.') === 0 ||
            name.indexOf('resp.') === 0
          if (name && !isReserved && envKeys.indexOf(name) === -1) {
            add(name, { required: !!required, sources: source ? [source] : [] })
          }
          match = regex.exec(text)
        }
      }
      scan(this.form.url, true, 'URL 占位符')
      ;(this.form.query || [])
        .filter((q) => q.enabled && q.name)
        .forEach((q) => {
          add(q.name, {
            label: q.desc || q.name,
            defaultValue: q.value || '',
            valueType: this.inferInputType(q.value),
            required: false,
            sources: ['Query 参数'],
          })
        })
      ;(this.form.headers || [])
        .filter((h) => h.enabled)
        .forEach((h) => scan(h.value, false, 'Header'))
      if (this.form.bodyType === 'json') {
        scan(this.form.bodyJson, false, 'Body JSON')
      } else if (this.form.bodyType === 'raw') {
        scan(this.form.bodyRaw, false, 'Body Raw')
      } else if (
        this.form.bodyType === 'form-data' ||
        this.form.bodyType === 'x-www-form-urlencoded'
      ) {
        (this.form.formFields || []).forEach((f) => scan(f.value, true, 'Form 字段'))
      }
      return Object.keys(map).map((key) => {
        const row = map[key]
        row.sourceText = (row.sources || []).join(' / ')
        return row
      })
    },
    syncInputs(notify) {
      const prevList = this.form.inputs || []
      const manual = prevList.filter((row) => row.origin === 'manual')
      const prevAuto = {}
      prevList.forEach((row) => {
        if (row.origin === 'auto' && row.key) {
          prevAuto[row.key] = row
        }
      })
      const auto = this.collectAutoInputs().map((row) => {
        const prev = prevAuto[row.key]
        if (!prev) {
          return row
        }
        return Object.assign({}, row, {
          label: prev.label || row.label,
          valueType: prev.valueType || row.valueType,
          required: prev.required,
          editable: prev.editable,
        })
      })
      this.form.inputs = auto.concat(manual)
      if (notify && this.$message) {
        this.$message.success('已按当前配置重新识别编排参数')
      }
    },
    formatDuration(sec) {
      const value = Number(sec) || 0
      if (value >= 3600 && value % 3600 === 0) {
        return value / 3600 + ' 小时'
      }
      if (value >= 60 && value % 60 === 0) {
        return value / 60 + ' 分钟'
      }
      return value + ' 秒'
    },
    tabCount(tab) {
      if (tab === 'path') {
        return this.form.pathParams.length
      }
      if (tab === 'query') {
        return this.form.query.length
      }
      if (tab === 'headers') {
        return this.form.headers.length
      }
      return this.bodyIgnored ? 0 : 1
    },
    onBodyChange(value) {
      if (this.form.bodyType === 'json') {
        this.form.bodyJson = value
      } else {
        this.form.bodyRaw = value
      }
    },
    onScriptChange(value) {
      this.form.script = value
    },
    openNewEnv() {
      this.envForm = { envName: '', baseUrl: '', remark: '' }
      this.envDialogVisible = true
    },
    openEnvCredential() {
      this.envCredentialEnvId =
        this.form.envId ||
        (this.environments[0] && this.environments[0].envId) ||
        ''
      this.envCredentialVisible = true
    },
    openNewEnvFromDrawer() {
      this.envCredentialVisible = false
      this.openNewEnv()
    },
    confirmNewEnv() {
      if (this.envSaving) {
        return
      }
      const name = (this.envForm.envName || '').trim()
      const baseUrl = (this.envForm.baseUrl || '').trim()
      if (!name || !baseUrl) {
        if (this.$message) {
          this.$message.warning('请填写环境名称与基准地址')
        }
        return
      }
      this.envSaving = true
      ActionApi.createActionEnv({
        envName: name,
        baseUrl,
        remark: (this.envForm.remark || '').trim(),
      })
        .then((res) => {
          const envId = res && res.data
          if (!envId) {
            if (this.$message) {
              this.$message.error('调用环境创建失败')
            }
            return
          }
          this.envDialogVisible = false
          return this.loadEnvironments(envId).then(() => {
            this.form.envId = envId
            if (this.$message) {
              this.$message.success('调用环境已创建')
            }
          })
        })
        .catch(() => {})
        .finally(() => {
          this.envSaving = false
        })
    },
    openAddVar() {
      if (!(this.form.envId || '').trim()) {
        if (this.$message) {
          this.$message.warning('请先选择或新建调用环境')
        }
        return
      }
      this.varForm = { key: '', value: '', secret: false, desc: '' }
      this.varDialogVisible = true
    },
    confirmAddVar() {
      if (this.varSaving) {
        return
      }
      const envId = (this.form.envId || '').trim()
      if (!envId) {
        if (this.$message) {
          this.$message.warning('请先选择或新建调用环境')
        }
        return
      }
      const key = (this.varForm.key || '').trim()
      const value = this.varForm.value
      if (!key || !value) {
        if (this.$message) {
          this.$message.warning('请填写变量名与变量值')
        }
        return
      }
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) {
        if (this.$message) {
          this.$message.warning('变量名需以字母开头，仅含字母、数字、下划线')
        }
        return
      }
      if (this.envVars.some((v) => v.key === key)) {
        if (this.$message) {
          this.$message.warning('当前环境已存在同名变量')
        }
        return
      }
      this.varSaving = true
      ActionApi.createActionEnvVar(envId, {
        key,
        value,
        secret: !!this.varForm.secret,
        desc: (this.varForm.desc || '').trim(),
      })
        .then((res) => {
          if (!res || !res.data) {
            if (this.$message) {
              this.$message.error('变量添加失败')
            }
            return
          }
          this.varDialogVisible = false
          this.clearTestResult()
          return this.loadEnvironments(envId).then(() => {
            if (this.$message) {
              this.$message.success('变量已添加')
            }
          })
        })
        .catch(() => {})
        .finally(() => {
          this.varSaving = false
        })
    },
    openEditVar(v) {
      const envId = (this.credentialEnv && this.credentialEnv.envId) || ''
      if (!envId || !v || !v.variableId) {
        if (this.$message) {
          this.$message.warning('当前变量缺少可编辑信息')
        }
        return
      }
      this.editVarEnvId = envId
      this.editVarTarget = v
      this.editVarForm = {
        key: v.key || '',
        value: v.secret ? '' : v.value || '',
        secret: !!v.secret,
        desc: v.desc || v.description || '',
      }
      this.editVarVisible = true
    },
    confirmEditVar() {
      if (this.editVarSaving) {
        return
      }
      const envId = this.editVarEnvId
      const target = this.editVarTarget
      if (!envId || !target || !target.variableId) {
        return
      }
      const key = (this.editVarForm.key || '').trim()
      if (!key) {
        if (this.$message) {
          this.$message.warning('请填写变量名')
        }
        return
      }
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) {
        if (this.$message) {
          this.$message.warning('变量名需以字母开头，仅含字母、数字、下划线')
        }
        return
      }
      const env = this.environments.find((item) => item.envId === envId)
      const vars = (env && env.variables) || []
      if (vars.some((item) => item.variableId !== target.variableId && item.key === key)) {
        if (this.$message) {
          this.$message.warning('当前环境已存在同名变量')
        }
        return
      }
      const value =
        this.editVarForm.value === undefined || this.editVarForm.value === null
          ? ''
          : this.editVarForm.value
      if (!target.secret && this.editVarForm.secret && !value) {
        if (this.$message) {
          this.$message.warning('请填写敏感凭据值')
        }
        return
      }
      this.editVarSaving = true
      ActionApi.updateActionEnvVar(envId, target.variableId, {
        key,
        value,
        secret: !!this.editVarForm.secret,
        desc: (this.editVarForm.desc || '').trim(),
      })
        .then((res) => {
          if (!res || res.data === false) {
            if (this.$message) {
              this.$message.error('变量更新失败')
            }
            return
          }
          this.editVarVisible = false
          if (envId === (this.form.envId || '').trim()) {
            this.clearTestResult()
          }
          return this.loadEnvironments().then(() => {
            if (this.$message) {
              this.$message.success('变量已更新')
            }
          })
        })
        .catch(() => {})
        .finally(() => {
          this.editVarSaving = false
        })
    },
    removeVar(v) {
      const envId = (this.form.envId || '').trim()
      if (!envId || !v || !v.variableId) {
        return
      }
      const doDelete = () => {
        ActionApi.deleteActionEnvVar(envId, v.variableId)
          .then((res) => {
            if (!res || res.data === false) {
              if (this.$message) {
                this.$message.error('变量删除失败')
              }
              return
            }
            this.clearTestResult()
            return this.loadEnvironments(envId).then(() => {
              if (this.$message) {
                this.$message.success('变量已删除')
              }
            })
          })
          .catch(() => {})
      }
      if (this.$confirm) {
        this.$confirm('确认删除变量【' + v.key + '】？', '删除变量', {
          type: 'warning',
          confirmButtonText: '删除',
          cancelButtonText: '取消',
        })
          .then(doDelete)
          .catch(() => {})
        return
      }
      doDelete()
    },
    runConnectionTest() {
      if (this.testing) {
        return
      }
      const envId = (this.form.envId || '').trim()
      if (!envId) {
        if (this.$message) {
          this.$message.warning('请先选择或新建调用环境')
        }
        return
      }
      if (!(this.form.url || '').trim()) {
        if (this.$message) {
          this.$message.warning('请填写请求地址')
        }
        return
      }
      this.syncInputs(false)
      const definition = this.buildDefinition()
      this.testDialogInitialResult = null
      this.testDialogAutoRun = true
      this.testDialogConfig = {
        actionName: this.form.actionName || '未命名 Action',
        envName: (this.currentEnv && this.currentEnv.envName) || '',
        envId,
        definition,
      }
      this.testDialogVisible = true
    },
    showTestDetail() {
      if (!this.testResult) {
        return
      }
      this.syncInputs(false)
      this.testDialogInitialResult = this.testResult
      this.testDialogAutoRun = false
      this.testDialogConfig = {
        actionName: this.form.actionName || '未命名 Action',
        envName: (this.currentEnv && this.currentEnv.envName) || '',
        envId: (this.form.envId || '').trim(),
        definition: this.buildDefinition(),
      }
      this.testDialogVisible = true
    },
    onTestStart() {
      this.testing = true
    },
    onTestFinished(result) {
      this.testing = false
      this.testResult = result || null
      if (!result) {
        return
      }
      if (result.success === false) {
        if (this.$message) {
          this.$message.warning(result.error || '连接测试未通过')
        }
      } else if (this.$message) {
        this.$message.success('连接测试通过（HTTP ' + result.status + '）')
      }
      this.loadEnvironments()
    },
    onTestEnvChange(envId) {
      if (!envId) {
        return
      }
      if (this.form.envId !== envId) {
        this.form.envId = envId
      }
      this.testResult = null
    },
  },
  watch: {
    'form.url'() {
      this.markConfigChanged()
    },
    'form.envId'() {
      this.markConfigChanged()
    },
    'form.method'() {
      this.markConfigChanged()
    },
    'form.authType'() {
      this.markConfigChanged()
    },
    'form.pollEnabled'() {
      this.markConfigChanged()
    },
    'form.pathParams': {
      handler() {
        this.markConfigChanged()
      },
      deep: true,
    },
    'form.query': {
      handler() {
        this.markConfigChanged()
      },
      deep: true,
    },
    'form.headers': {
      handler() {
        this.markConfigChanged()
      },
      deep: true,
    },
    'form.formFields': {
      handler() {
        this.markConfigChanged()
      },
      deep: true,
    },
    'form.bodyType'() {
      this.markConfigChanged()
    },
    'form.bodyJson'() {
      this.markConfigChanged()
    },
    'form.bodyRaw'() {
      this.markConfigChanged()
    },
    'form.auth': {
      handler() {
        this.clearTestResult()
      },
      deep: true,
    },
    'form.poll': {
      handler() {
        this.clearTestResult()
      },
      deep: true,
    },
    'form.scriptEnabled'() {
      this.clearTestResult()
    },
    'form.script'() {
      this.clearTestResult()
    },
  },
  beforeRouteLeave(to, from, next) {
    if (!this.hasUnsavedChanges()) {
      next()
      return
    }
    this.$confirm(
      '当前 Action 配置尚未保存，离开后修改将丢失，确认离开？',
      '提示',
      {
        confirmButtonText: '离开页面',
        cancelButtonText: '继续编辑',
        type: 'warning',
        // hash 路由下 router.back() 会先改变地址栏 hash，
        // MessageBox 默认 closeOnHashChange 为 true，会监听 hashchange 自动关闭弹框
        closeOnHashChange: false,
      }
    )
      .then(() => {
        next()
      })
      .catch(() => {
        next(false)
      })
  },
  mounted() {
    window.addEventListener('beforeunload', this.handleBeforeUnload)
  },
  beforeDestroy() {
    window.removeEventListener('beforeunload', this.handleBeforeUnload)
  },
  created() {
    this.syncInputs(false)
    this.snapshotForm()
    const query = (this.$route && this.$route.query) || {}
    this.loadEnvironments(query.envId)
      .then(() => {
        if (query.actionId) {
          return this.loadAction(query.actionId)
        }
        return null
      })
      .finally(() => {
        this.$nextTick(() => {
          this.snapshotForm()
          this.initializing = false
        })
      })
  },
}
</script>

<style scoped>
.studio {
  min-height: 100%;
  padding-bottom: 48px;
}
.studio-top {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-topbar-bg);
  backdrop-filter: blur(12px);
}
.top-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.back-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  cursor: pointer;
}
.back-btn:hover {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand);
}
.top-title-text {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.top-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.type-chip {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.draft-chip {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 10.5px;
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}
.top-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.env-label {
  font-size: 12px;
  color: var(--wd-text-3);
}
.env-select {
  width: 210px;
}
.env-opt {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.env-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--wd-text-3);
}
.env-dot.is-ok {
  background: var(--wd-success);
}
.env-dot.is-warn {
  background: var(--wd-warning);
}

.studio-body {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr) 320px;
  gap: 20px;
  align-items: start;
  max-width: 1560px;
  margin: 0 auto;
  padding: 20px 24px 0;
}

/* 左侧导航 */
.studio-nav {
  position: sticky;
  top: 76px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--wd-radius-xs);
  font-size: 12.5px;
  color: var(--wd-text-2);
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}
.nav-item:hover {
  color: var(--wd-text-1);
  background: var(--wd-overlay-hover);
}
.nav-item.is-active {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.nav-tree {
  margin-top: 14px;
  padding: 10px 10px 8px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
}
.nav-tree__title {
  margin-bottom: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--wd-text-3);
}
.nav-var {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 3px 0;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-2);
  cursor: pointer;
}
.nav-var:hover {
  color: var(--wd-brand-hover);
}
.nav-var i {
  font-size: 10px;
  color: var(--wd-warning);
}
.nav-tree__hint {
  margin-top: 6px;
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

/* 主内容卡片 */
.studio-main {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}
.cfg-card {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface-2);
  overflow: hidden;
}
.cfg-card.accent-brand {
  border-top: 3px solid var(--wd-brand);
}
.cfg-card.accent-cyan {
  border-top: 3px solid var(--wd-brand-cyan);
}
.cfg-card.accent-info {
  border-top: 3px solid var(--wd-info);
}
.cfg-card.accent-purple {
  border-top: 3px solid var(--wd-purple);
}
.cfg-card.accent-neutral {
  border-top: 3px solid var(--wd-border-strong);
}
.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}
.head-main {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.head-icon {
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
.accent-cyan .head-icon {
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
}
.accent-info .head-icon {
  color: var(--wd-info);
  background: var(--wd-info-soft);
}
.accent-purple .head-icon {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.card-desc {
  margin-top: 2px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.card-body {
  padding: 14px 16px 16px;
}

/* 通用零件 */
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 18px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 10.5px;
  font-weight: 500;
  color: var(--wd-text-3);
  background: var(--wd-surface-3);
  white-space: nowrap;
}
.chip-cyan {
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
}
.chip-ok {
  color: var(--wd-success);
  background: var(--wd-success-soft);
}
.chip-warn {
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}
.grid-two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 12px;
  min-width: 0;
}
.field-label {
  font-size: 12px;
  color: var(--wd-text-2);
}
.req {
  margin-left: 3px;
  color: var(--wd-danger);
  font-style: normal;
}
.static-value {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 28px;
  font-size: 12px;
  color: var(--wd-text-2);
}
.muted {
  color: var(--wd-text-3);
  font-size: 11px;
}
.sub-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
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
.sub-hint {
  margin-left: auto;
  font-size: 11px;
  color: var(--wd-text-3);
}
.sub-action {
  flex: none;
  padding: 0;
}
.hint-line {
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.hint-line.is-warn {
  color: var(--wd-warning-solid);
}
.hint-line.is-warn code {
  color: var(--wd-warning-solid);
  background: var(--wd-warning-soft);
}
.hint-line code,
.sub-hint code,
.nav-tree__hint code {
  padding: 1px 4px;
  border-radius: 3px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
}

/* 环境卡片 */
.env-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.env-meta__item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
  min-width: 0;
}
.meta-label {
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.meta-value {
  overflow: hidden;
  font-size: 11.5px;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta-value code,
code.meta-value {
  font-family: var(--wd-font-mono);
  font-size: 11px;
}
.var-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.var-card {
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.var-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.var-card__tools {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.var-del {
  font-size: 11px;
  color: var(--wd-text-3);
  cursor: pointer;
}
.var-del:hover {
  color: var(--wd-danger);
}
.var-edit {
  font-size: 11px;
  color: var(--wd-text-3);
  cursor: pointer;
}
.var-edit:hover {
  color: var(--wd-brand-hover);
}
.var-key {
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.secret-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 17px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 10px;
  color: var(--wd-warning);
  background: var(--wd-warning-soft);
}
.var-card__value {
  margin: 4px 0 2px;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.var-card__value.is-secret {
  letter-spacing: 1px;
  color: var(--wd-text-3);
}
.var-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.var-desc {
  font-size: 10.5px;
  color: var(--wd-text-3);
}

/* 环境凭据查看抽屉 */
.env-drawer__body {
  padding: 4px 20px 24px;
}
.env-drawer__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.env-drawer__label {
  flex: none;
  font-size: 11px;
  color: var(--wd-text-3);
}
.env-drawer__select {
  width: 220px;
}
.env-drawer__hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  font-size: 11px;
  color: var(--wd-text-3);
}
.env-drawer__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.env-drawer__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 26px 0;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.env-drawer__empty.is-block {
  flex-direction: column;
  gap: 10px;
  padding: 40px 0;
}
.env-drawer__empty > i {
  font-size: 18px;
  color: var(--wd-text-3);
}
.env-drawer__note {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 14px;
}
.env-drawer__note .el-button {
  padding: 0;
}

/* 请求行 */
.request-line {
  display: flex;
  gap: 8px;
}
.method-select {
  flex: none;
  width: 100px;
}
.url-input {
  flex: 1;
  min-width: 0;
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
.chip-label {
  font-size: 11px;
  color: var(--wd-text-3);
}
.ref-chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
}
.block {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--wd-border);
}

/* 鉴权方式 */
.auth-types {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.auth-type {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
  color: var(--wd-text-2);
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;
}
.auth-type:hover {
  color: var(--wd-text-1);
  border-color: var(--wd-border-strong);
}
.auth-type.is-active {
  color: var(--wd-brand-hover);
  border-color: var(--wd-brand);
  background: var(--wd-brand-soft);
}
.auth-panel {
  margin-top: 10px;
  padding: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.auth-panel.is-muted {
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.auth-grid-apikey {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) minmax(0, 1.3fr);
  gap: 0 16px;
}
.auth-preview {
  margin-top: 4px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.auth-preview code {
  margin-left: 4px;
  padding: 1px 5px;
  border-radius: 3px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
}
.input-with-var {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.input-with-var .el-input {
  flex: 1;
  min-width: 0;
}

/* 参数 Tabs 与表格 */
.tabs-row {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 10px;
  padding: 3px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  width: fit-content;
}
.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 12px;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 12px;
  cursor: pointer;
}
.tab-btn:hover {
  color: var(--wd-text-1);
}
.tab-btn.is-active {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  font-weight: 600;
}
.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  font-size: 10px;
  color: var(--wd-text-3);
  background: var(--wd-surface-3);
}
.kv-table {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow-x: auto;
}
.kv-row {
  display: grid;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--wd-border);
}
.kv-row:last-child {
  border-bottom: none;
}
.kv-head {
  padding: 7px 8px;
  font-size: 11px;
  color: var(--wd-text-3);
  background: var(--wd-surface-3);
}
.path-cols {
  grid-template-columns: minmax(110px, 1fr) minmax(140px, 1.2fr) minmax(120px, 1.2fr) 32px;
  min-width: 460px;
}
.query-cols {
  grid-template-columns: minmax(110px, 1fr) minmax(150px, 1.3fr) minmax(120px, 1.1fr) 48px 32px;
  min-width: 520px;
}
.header-cols {
  grid-template-columns: minmax(120px, 1fr) minmax(160px, 1.3fr) minmax(120px, 1fr) 48px 32px;
  min-width: 540px;
}
.form-cols {
  grid-template-columns: minmax(100px, 1fr) 90px minmax(150px, 1.2fr) minmax(110px, 1fr) 32px;
  min-width: 520px;
}
.extract-cols {
  grid-template-columns: minmax(100px, 0.9fr) minmax(150px, 1.3fr) 110px minmax(110px, 1fr) 32px;
  min-width: 540px;
}
.origin-tag {
  display: inline-flex;
  align-items: center;
  height: 15px;
  padding: 0 4px;
  border-radius: 3px;
  font-size: 10px;
  line-height: 1;
}
.origin-tag.is-auto {
  color: var(--wd-brand-cyan);
  background: var(--wd-brand-cyan-soft);
}
.origin-tag.is-manual {
  color: var(--wd-text-3);
  background: var(--wd-surface-3);
}
.assert-cols {
  grid-template-columns: minmax(110px, 1fr) minmax(130px, 1.2fr) 88px 168px minmax(100px, 0.9fr) 32px;
  min-width: 680px;
}
.kv-empty {
  padding: 14px;
  font-size: 11.5px;
  color: var(--wd-text-3);
  text-align: center;
}
.kv-empty code {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-2);
}
.del-btn {
  padding: 0;
  color: var(--wd-danger);
}
.del-btn:hover {
  opacity: 0.75;
}
.body-type-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.warn-tip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--wd-warning);
}
.editor-box {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.editor-box ::v-deep .CodeMirror {
  height: 180px;
  font-size: 12px;
}
.script-box ::v-deep .CodeMirror {
  height: 220px;
}
.switch-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 11.5px;
  color: var(--wd-text-2);
}
.poll-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px 16px;
}
.poll-grid-adv {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 6px;
  padding: 10px 12px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
}
.poll-adv-line {
  margin-top: 12px;
}
.adv-default {
  margin-left: 4px;
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.contract-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 10px;
}
.contract-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}
.contract-item code {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--wd-brand-hover);
}
.contract-item span {
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

/* 右侧摘要 */
.studio-aside {
  position: sticky;
  top: 76px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.summary-card {
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}
.summary-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.summary-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.summary-score {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-brand-hover);
}
.preview-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
}
.method-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.preview-url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.preview-section-title {
  margin: 8px 0 4px;
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.preview-code {
  padding: 8px 9px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-all;
}
.preview-h-line {
  word-break: break-all;
}
.h-name {
  color: var(--wd-text-1);
}
.h-val {
  color: var(--wd-brand-cyan);
}
.preview-empty {
  color: var(--wd-text-3);
}
.preview-body {
  margin: 0;
  max-height: 170px;
  overflow: auto;
}
.flow-step + .flow-step {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--wd-border);
}
.flow-step__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}
.step-no {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
}
.step-name {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.step-chip {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 5px;
  border: 1px solid var(--wd-border);
  border-radius: 3px;
  background: var(--wd-surface-2);
  font-size: 9.5px;
  color: var(--wd-text-3);
  white-space: nowrap;
}
.flow-cond {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin: 2px 0 4px;
}
.flow-cond-label {
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.flow-cond-expr {
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--wd-info-soft);
  color: var(--wd-info);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
}
.flow-cond-note {
  font-size: 10px;
  color: var(--wd-text-3);
}
.curl-code {
  font-size: 10px;
  line-height: 1.55;
  color: var(--wd-text-1);
  white-space: pre;
  word-break: normal;
}
.flow-meta {
  margin-top: 4px;
  font-size: 10px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.flow-meta i {
  margin-right: 3px;
}
.flow-meta code {
  padding: 0 3px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 9.5px;
  color: var(--wd-text-2);
}
.mechanism-drawer__body {
  padding: 4px 20px 24px;
}
.flow-sub-title {
  margin: 6px 0 4px;
  font-size: 10px;
  color: var(--wd-text-3);
}
.flow-sub-title:first-of-type {
  margin-top: 0;
}
.flow-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.flow-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 5px;
  padding: 4px 6px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-size: 10px;
  line-height: 1.5;
}
.flow-item code {
  font-family: var(--wd-font-mono);
  font-size: 10px;
}
.flow-var {
  color: var(--wd-brand-hover);
}
.flow-arrow {
  color: var(--wd-text-3);
}
.flow-path {
  color: var(--wd-text-1);
}
.flow-op {
  color: var(--wd-info);
  font-family: var(--wd-font-mono);
}
.flow-expect {
  color: var(--wd-success);
}
.flow-src {
  margin-left: auto;
  color: var(--wd-text-3);
}
.flow-desc {
  width: 100%;
  font-size: 10px;
  color: var(--wd-text-3);
}
.flow-empty {
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.preview-foot {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin-top: 10px;
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}
.preview-foot i {
  margin-top: 1px;
  color: var(--wd-brand-cyan);
}
.check-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 0;
  font-size: 11.5px;
  color: var(--wd-text-2);
}
.check-row i.is-ok {
  color: var(--wd-success);
}
.check-row i.is-warn {
  color: var(--wd-warning);
}
.is-warn-text {
  color: var(--wd-warning);
}
.test-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 11px;
  color: var(--wd-text-2);
}
.test-steps {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.test-step-line {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--wd-text-2);
}
.test-step-line i.is-ok {
  color: var(--wd-success);
}
.test-step-line i.is-bad {
  color: var(--wd-danger);
}
.test-step-line__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.test-step-line__ms {
  flex: none;
  font-family: var(--wd-font-mono);
  font-size: 10px;
  color: var(--wd-text-3);
}
.test-card__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed var(--wd-border);
}
.dialog-hint {
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.dialog-hint code {
  padding: 1px 4px;
  border-radius: 3px;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-2);
  background: var(--wd-surface-3);
}
.dialog-inline-hint {
  margin-left: 10px;
  font-size: 11px;
  color: var(--wd-text-3);
}
.save-preview {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 4px;
}
.save-preview__error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 14px;
  padding: 9px 11px;
  border: 1px solid var(--wd-danger-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-danger-soft);
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--wd-danger);
}
.save-preview__error > i {
  margin-top: 2px;
  font-size: 13px;
}
.save-preview__error-title {
  font-weight: 600;
}
.save-preview__error-item {
  margin-top: 2px;
  color: var(--wd-text-2);
}
.save-preview__error-item code {
  padding: 1px 4px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-danger);
}
.save-preview__section + .save-preview__section {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--wd-border);
}
.save-preview__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.save-preview__title > i {
  color: var(--wd-brand-hover);
}
.save-preview__count {
  margin-left: auto;
  font-size: 11px;
  font-weight: 400;
  color: var(--wd-text-3);
}
.save-preview__desc {
  margin-bottom: 8px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.save-preview__info {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.save-preview__info .info-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.save-preview__info .info-item.is-full {
  grid-column: 1 / -1;
}
.save-preview__info .info-label {
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.save-preview__info .info-value {
  font-size: 12px;
  line-height: 1.55;
  color: var(--wd-text-1);
  word-break: break-word;
}
.save-preview__info .info-value code {
  padding: 1px 4px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-2);
}
.save-preview__info .info-code {
  display: inline-block;
  font-size: 11px;
  line-height: 1.55;
  word-break: break-all;
}
.preview-input-cols {
  grid-template-columns: minmax(140px, 1.2fr) 60px minmax(110px, 1fr) 44px 70px minmax(120px, 1.05fr);
  min-width: 620px;
  align-items: start;
  font-size: 12px;
  line-height: 1.55;
}
.preview-input-cols.kv-head {
  font-size: 11px;
}
.preview-input__name {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.preview-input__name code {
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  color: var(--wd-text-1);
  word-break: break-all;
}
.preview-input__label {
  font-size: 10.5px;
  color: var(--wd-text-3);
}
.preview-input__default {
  word-break: break-all;
}
.preview-input__source {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  min-width: 0;
}
.preview-input__source-text {
  font-size: 10.5px;
  line-height: 1.45;
  color: var(--wd-text-3);
}
.preview-input-cols .is-yes {
  color: var(--wd-brand-hover);
}
.preview-input-cols .is-no {
  color: var(--wd-text-3);
}
.save-preview__hint {
  margin-top: 8px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.save-preview__note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 14px;
  padding: 8px 10px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-brand-cyan-soft);
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-2);
}
.save-preview__note i {
  margin-top: 2px;
  color: var(--wd-brand-cyan);
}
.mask-guide {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mask-step {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.mask-step__no {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
}
.mask-step__title {
  margin-bottom: 3px;
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.mask-step__desc {
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--wd-text-2);
}
.mask-step__desc code {
  padding: 1px 4px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-1);
}

/* 响应式：中屏收起右栏到主内容下方，小屏改为单栏 */
@media (max-width: 1360px) {
  .studio-body {
    grid-template-columns: 170px minmax(0, 1fr);
  }
  .studio-aside {
    position: static;
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    align-items: start;
    gap: 14px;
  }
}
@media (max-width: 1080px) {
  .studio-body {
    grid-template-columns: minmax(0, 1fr);
    padding: 16px 16px 0;
  }
  .studio-nav {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
  }
  .nav-tree {
    display: none;
  }
  .studio-top {
    flex-wrap: wrap;
    padding: 10px 16px;
  }
  .top-right {
    flex-wrap: wrap;
  }
  .env-select {
    width: 180px;
  }
}
@media (max-width: 760px) {
  .auth-grid-apikey {
    grid-template-columns: minmax(0, 1fr);
  }
  .poll-grid,
  .poll-grid-adv {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
