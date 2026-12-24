<template>
  <div class="amg">
    <!-- 运行机制图 -->
    <div class="amg-flow">
      <div class="amg-steps">
        <div class="amg-node">
          <span class="amg-no">1</span>
          <div class="amg-node__title">参数合并与变量替换</div>
          <div class="amg-node__sub">
            Action 默认值 → 节点 bindings → 运行级参数；
            统一使用 <code>${key}</code> 占位，变量名重名时保存前校验报错
          </div>
        </div>
        <i class="amg-arrow el-icon-right"></i>
        <div class="amg-node">
          <span class="amg-no">2</span>
          <div class="amg-node__title">组装主请求 · 鉴权注入</div>
          <div class="amg-node__sub">
            按 method / url / headers / body 组装；鉴权由服务端注入，凭据脱敏
          </div>
        </div>
        <i class="amg-arrow el-icon-right"></i>
        <div class="amg-node">
          <span class="amg-no">3</span>
          <div class="amg-node__title">脚本钩子（可选）</div>
          <div class="amg-node__sub">
            <code>return { request }</code> 覆盖请求；<code>return { data }</code>
            直接出结果
          </div>
        </div>
        <i class="amg-arrow el-icon-right"></i>
        <div class="amg-node is-brand">
          <span class="amg-no">4</span>
          <div class="amg-node__title">发送主请求</div>
          <div class="amg-node__sub">
            POST / PUT / PATCH 自动在 Body 附带 <code>recordId</code>
          </div>
        </div>
      </div>

      <div class="amg-split">
        <i class="el-icon-bottom"></i>
      </div>

      <div class="amg-branches">
        <div class="amg-branch" :class="{ 'is-dim': pollEnabled }">
          <div class="amg-branch__head">
            <i class="el-icon-warning-outline"></i>
            未配置状态查询地址
            <span v-if="!pollEnabled" class="amg-current">当前配置</span>
          </div>
          <div class="amg-node">
            <div class="amg-node__title">响应即节点输出</div>
            <div class="amg-node__sub">
              先按需从响应提取变量，再进入终态断言：全部通过 SUCCESS，任一失败 FAIL；HTTP 非 2xx 直接 FAIL
            </div>
          </div>
        </div>

        <div class="amg-branch" :class="{ 'is-dim': !pollEnabled }">
          <div class="amg-branch__head">
            <i class="el-icon-refresh"></i>
            已配置状态查询地址
            <span v-if="pollEnabled" class="amg-current">当前配置</span>
          </div>
          <div class="amg-node is-info">
            <span class="amg-no">5</span>
            <div class="amg-node__title">轮询状态查询</div>
            <div class="amg-node__sub">
              主请求响应先提取变量（如 <code>${taskId}</code>）注入查询请求；按间隔轮询（默认每 5 秒），持续轮询条件：
              <code>{{ pollCondition }}</code>
            </div>
          </div>
          <div class="amg-loop">
            <div class="amg-loop__row">
              <span class="amg-loop__tag is-run">条件成立</span>
              <span>节点保持 <code>RUNNING</code>，继续轮询</span>
              <i class="el-icon-refresh-left"></i>
            </div>
            <div class="amg-loop__row">
              <span class="amg-loop__tag is-end">条件不成立</span>
              <span>结束轮询，进入终态断言</span>
            </div>
            <div class="amg-loop__row">
              <span class="amg-loop__tag is-timeout">超时</span>
              <span>节点判定 <code>TIMEOUT</code></span>
            </div>
          </div>
          <div class="amg-node is-ok">
            <span class="amg-no">6</span>
            <div class="amg-node__title">终态断言</div>
            <div class="amg-node__sub">
              按节点输出逐条校验 CompareParameter：全部通过 SUCCESS，任一失败 FAIL
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 参数配置设计 -->
    <div class="amg-rules">
      <div class="amg-rule">
        <span class="amg-rule__k">节点可配</span>
        <span class="amg-rule__v">
          只有「编排参数」（<code>definition.inputs</code>）和「结果断言」（<code>definition.assertions</code>）会出现在流水线节点的「参数」「断言」页签，节点覆盖值保存在
          <code>bindings.inputs</code> / <code>bindings.assertions</code>
        </span>
      </div>
      <div class="amg-rule">
        <span class="amg-rule__k">Action 固定</span>
        <span class="amg-rule__v">
          请求方法 / 地址 / Header / Body / 鉴权、状态查询与轮询条件、执行脚本属于
          <code>definition.request</code>，随 Action 定义生效，不作为节点参数
        </span>
      </div>
      <div class="amg-rule">
        <span class="amg-rule__k">参数合并</span>
        <span class="amg-rule__v">
          合并顺序为 Action 默认值 → 节点 bindings → 运行级参数；显式清空存
          <code>null</code>，不再回退默认值
        </span>
      </div>
      <div class="amg-rule">
        <span class="amg-rule__k">响应提取（规划）</span>
        <span class="amg-rule__v">
          主请求响应返回后按 OGNL 提取变量写入上下文，状态查询地址 / Header / Body 用
          <code>${变量名}</code> 引用；查询终态响应也可提取给下游，当前后端尚未实现
        </span>
      </div>
      <div class="amg-rule">
        <span class="amg-rule__k">轮询判定</span>
        <span class="amg-rule__v">
          轮询条件（<code>loopExpression</code>）是 CompareParameter：条件成立 → 保持
          <code>RUNNING</code> 继续轮询；条件不成立 → 结束轮询并进入终态断言；超时判定
          <code>TIMEOUT</code>
        </span>
      </div>
      <div class="amg-rule">
        <span class="amg-rule__k">终态断言</span>
        <span class="amg-rule__v">
          断言（<code>compareConfig</code>）是 CompareParameter 列表：按节点输出逐条校验，全部通过
          <code>SUCCESS</code>，任一失败 <code>FAIL</code>
        </span>
      </div>
      <div class="amg-rule">
        <span class="amg-rule__k">脚本钩子</span>
        <span class="amg-rule__v">
          注入 <code>ctx.params</code> / <code>ctx.request</code> /
          <code>ctx.context</code>；<code>return { request }</code> 覆盖请求字段，
          <code>return { data }</code> 不发起 HTTP 直接作为节点输出
        </span>
      </div>
    </div>

    <div class="amg-foot">
      <span class="amg-foot__hint">
        <i class="el-icon-info"></i>
        断言与轮询的操作符、类型均与用例节点对齐，来自后端 CompareType / CompareParameter
      </span>
      <el-button size="mini" icon="el-icon-reading" @click="guideVisible = true"
        >查看详细说明与运算符</el-button
      >
    </div>

    <!-- 详细说明 -->
    <el-dialog
      title="Action 运行机制与参数配置说明"
      :visible.sync="guideVisible"
      width="780px"
      append-to-body
    >
      <div class="amg-guide">
        <div class="amg-sec-title">
          <i class="el-icon-s-operation"></i> 调用机制
        </div>
        <div class="amg-guide-steps">
          <div v-for="(item, idx) in guideSteps" :key="idx" class="amg-guide-step">
            <span class="amg-guide-no">{{ idx + 1 }}</span>
            <div class="amg-guide-step__body">
              <div class="amg-guide-step__title">{{ item.title }}</div>
              <ul class="amg-guide-step__lines">
                <li v-for="(line, i) in item.lines" :key="i">
                  <span
                    v-for="(seg, j) in line"
                    :key="j"
                    :class="{ 'amg-inline-code': seg.c }"
                    >{{ seg.c || seg.t }}</span
                  >
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div class="amg-sec-title">
          <i class="el-icon-tickets"></i> 参数配置设计（Action 定义 → 流水线节点）
        </div>
        <div class="amg-scope-table">
          <div class="amg-scope-row amg-scope-head">
            <span>配置项</span>
            <span>保存位置</span>
            <span>节点可配</span>
            <span>说明</span>
          </div>
          <div
            v-for="row in configScopes"
            :key="row.name"
            class="amg-scope-row"
          >
            <span class="amg-scope-name">{{ row.name }}</span>
            <code class="amg-scope-loc">{{ row.location }}</code>
            <span
              class="amg-scope-edit"
              :class="{ 'is-yes': row.editable !== '固定' && row.editable !== '自动' }"
              >{{ row.editable }}</span
            >
            <span class="amg-scope-desc">{{ row.desc }}</span>
          </div>
        </div>

        <div class="amg-sec-title">
          <i class="el-icon-s-operation"></i> 比较运算符（与用例节点一致）
        </div>
        <div class="amg-ops">
          <div class="amg-ops-row amg-ops-head">
            <span class="amg-ops-name">运算符</span>
            <span class="amg-ops-desc">说明</span>
          </div>
          <div v-for="op in operators" :key="op.value" class="amg-ops-row">
            <div class="amg-ops-name">
              <span class="amg-op-label">{{ op.label }}</span>
              <code class="amg-op-code">{{ op.value }}</code>
            </div>
            <div class="amg-ops-desc">{{ op.desc }}</div>
          </div>
        </div>

        <div class="amg-sec-title">
          <i class="el-icon-magic-stick"></i> 脚本上下文与返回值
        </div>
        <pre class="amg-code-block"><code>// ctx.params   合并后的入参（默认值 + 节点覆盖 + 运行级参数）
// ctx.request  组装后的请求 { method, url, headers, body, bodyType }
// ctx.context  运行上下文 { recordId, historyId, nodeId, stageId, branch, pipelineId }

ctx.request.headers['X-Sign'] = sign(ctx.request);
return ctx; // 沿用修改后的请求发送

// return { request: { headers: ctx.request.headers } }; // 仅覆盖部分字段
// return { data: { state: 'SUCCESS' } }; // 不发起 HTTP，直接作为节点输出并进入断言</code></pre>
      </div>
    </el-dialog>
  </div>
</template>

<script>
export default {
  name: 'ActionMechanism',
  props: {
    pollEnabled: {
      type: Boolean,
      default: false,
    },
    pollCondition: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      guideVisible: false,
      guideSteps: [
        {
          title: '参数合并与变量替换',
          lines: [
            [
              {
                t: '合并顺序：Action 默认值 → 节点 bindings → 运行级参数；bindings 只保存节点显式覆盖的键，显式清空存 null。',
              },
            ],
            [
              { t: 'URL、Header、Body 统一使用 ' },
              { c: '${key}' },
              {
                t: ' 占位：命中当前调用环境变量时由服务端替换为环境值（敏感变量掩码，不落日志），否则替换为合并后的编排参数值；',
              },
              { c: '${orderId}' },
              { t: '、' },
              { c: '${baseUrl}' },
              { t: ' 均按此规则解析。环境变量、编排参数、响应提取同名时保存前校验报错。' },
            ],
          ],
        },
        {
          title: '组装主请求与鉴权',
          lines: [
            [
              {
                t: '按请求配置组装 method / url / headers / body；Bearer / API Key / Basic / OAuth2 / AK-SK 由服务端注入对应 Header 或签名，凭据只保存变量引用。',
              },
            ],
            [
              { t: 'POST / PUT / PATCH 请求体会自动附带本次运行的 ' },
              { c: 'recordId' },
              { t: '，方便第三方系统关联回调。' },
            ],
          ],
        },
        {
          title: '脚本钩子（可选）',
          lines: [
            [
              { t: '注入 ' },
              { c: 'ctx.params' },
              { t: '（合并后的入参）、' },
              { c: 'ctx.request' },
              { t: '（组装后的请求）、' },
              { c: 'ctx.context' },
              {
                t: '（recordId / historyId / nodeId / stageId / branch / pipelineId）。',
              },
            ],
            [
              { t: '修改后 ' },
              { c: 'return ctx' },
              { t: ' 沿用修改后的请求；' },
              { c: 'return { request: {...} }' },
              { t: ' 只覆盖返回的字段；' },
              { c: 'return { data: {...} }' },
              { t: ' 不发起 HTTP，直接把 data 作为节点输出并进入断言。' },
            ],
          ],
        },
        {
          title: '状态查询与轮询',
          lines: [
            [
              {
                t: '未配置状态查询地址：主请求响应按需提取变量后直接作为节点输出。配置了状态查询地址：主请求只负责触发，先从主请求响应提取变量（如 taskId）注入查询请求，再由服务端轮询线程按间隔查询（默认每 5 秒，可在高级配置中调整）。',
              },
            ],
            [
              { t: '轮询条件 ' },
              { c: 'loopExpression' },
              {
                t: ' 是 CompareParameter：条件成立 → 节点保持 RUNNING 继续轮询；条件不成立 → 结束轮询，进入终态断言。',
              },
            ],
            [
              {
                t: '节点运行时长超过超时时间（默认 1 小时，可在高级配置中调整；支持固定间隔或指数退避）判定 ',
              },
              { c: 'TIMEOUT' },
              { t: '。' },
            ],
          ],
        },
        {
          title: '终态断言与结果',
          lines: [
            [
              {
                t: '断言 compareConfig 是 CompareParameter 列表：对节点输出逐条按 compareKey 取值，用 operator 与 value 比较；全部通过判定 SUCCESS，任一失败判定 FAIL。',
              },
            ],
            [
              {
                t: '主请求或状态查询返回非 2xx、响应无法解析为 JSON 时直接判定 FAIL；断言失败明细会写入节点执行消息。',
              },
            ],
          ],
        },
        {
          title: '节点参数配置',
          lines: [
            [
              {
                t: 'Action 创建后只有「编排参数（inputs）」与「结果断言（assertions）」进入流水线节点：「参数」页签按 inputs 渲染并允许覆盖默认值，「断言」页签按 assertions 渲染并允许覆盖期望值（showCompare=false 为固定校验，不可修改）。',
              },
            ],
            [
              {
                t: '请求配置、状态查询与轮询条件、鉴权、环境引用、执行脚本属于 Action 定义（definition.request），不作为节点参数；节点覆盖值保存在 bindings.inputs / bindings.assertions。',
              },
            ],
            [
              {
                t: '响应提取（规划）：对齐用例节点「变量」的 OGNL 取值规则，从主请求响应或查询响应提取值写入上下文供下游引用，当前流水线后端尚未支持。',
              },
            ],
          ],
        },
      ],
      configScopes: [
        {
          name: '入参 inputs[]',
          location: 'definition.inputs',
          editable: '可覆盖',
          desc: '节点「参数」页签渲染：key / label / valueType / required / defaultValue / editableAt；覆盖值存 bindings.inputs',
        },
        {
          name: '断言 assertions[]',
          location: 'definition.assertions',
          editable: '可覆盖期望值',
          desc: '节点「断言」页签渲染：key / label / operator / valueType / defaultValue / showCompare；覆盖值存 bindings.assertions',
        },
        {
          name: '请求配置',
          location: 'definition.request',
          editable: '固定',
          desc: 'method / url / bodyType / headers；URL 与 Body 支持 ${key} 入参占位',
        },
        {
          name: '状态查询与轮询',
          location: 'definition.request.queryUrl / poll',
          editable: '固定',
          desc: '轮询条件与终态断言均为 CompareParameter，操作符来自 CompareType',
        },
        {
          name: '鉴权与环境',
          location: 'definition.request.auth',
          editable: '固定',
          desc: '凭据以 ${KEY} 引用调用环境变量，服务端解密注入，界面与日志掩码；与编排参数/响应提取重名时保存校验报错',
        },
        {
          name: '执行脚本',
          location: 'definition.request.script',
          editable: '固定',
          desc: '复杂签名 / 加解密 / 改写请求，或直接返回 data',
        },
        {
          name: 'recordId',
          location: '运行期自动注入',
          editable: '自动',
          desc: 'POST / PUT / PATCH 请求体自动附带本次运行记录 Id',
        },
      ],
      operators: [
        {
          label: '等值比对',
          value: 'equal',
          desc: '比较值转成字符串后与期望值完全相等，例如 "200" 与 200 视为相等。',
        },
        {
          label: '值不相同',
          value: 'not_equal',
          desc: '比较值转成字符串后与期望值不相等。',
        },
        {
          label: '值不为空',
          value: 'not_null',
          desc: '比较值不为 null 且转成字符串后不是空白字符，无需填写期望值。',
        },
        {
          label: '数组内容匹配',
          value: 'array_item_match',
          desc: '比较值为数组，数组中任意一项与期望值一致即成立；可在期望值用 {属性Key} 前缀指定比较数组项的哪个字段。',
        },
        {
          label: '数组内容不存在',
          value: 'none_item_match',
          desc: '与「数组内容匹配」相反：数组中没有任何一项与期望值一致时成立。',
        },
        {
          label: '枚举匹配(逗号隔开)',
          value: 'enum_match',
          desc: '期望值用英文逗号分隔多个候选值（不要加空格），如 success,ok；比较值等于其中之一即成立。',
        },
        {
          label: 'json对象比对',
          value: 'json_equal',
          desc: '比较值为 JSON 对象，按期望 JSON 给出的字段逐层比对，全部一致即成立；响应中多出的字段不影响结果。',
        },
        {
          label: 'json数组比对',
          value: 'json_list_equal',
          desc: '比较值为 JSON 数组，按顺序与期望数组逐项比对；期望数组长度不能大于实际数组，多出的元素不参与比对。',
        },
        {
          label: '等于',
          value: '=',
          desc: '按数值比较，比较值等于期望值。',
        },
        {
          label: '大于',
          value: '>',
          desc: '按数值比较，比较值大于期望值。',
        },
        {
          label: '大于等于',
          value: '>=',
          desc: '按数值比较，比较值大于或等于期望值。',
        },
        {
          label: '小于',
          value: '<',
          desc: '按数值比较，比较值小于期望值。',
        },
        {
          label: '小于等于',
          value: '<=',
          desc: '按数值比较，比较值小于或等于期望值。',
        },
      ],
    }
  },
}
</script>

<style lang="less" scoped>
.amg {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* 机制图 */
.amg-flow {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.amg-steps {
  display: flex;
  align-items: stretch;
  gap: 6px;
}

.amg-node {
  flex: 1;
  min-width: 0;
  position: relative;
  padding: 8px 10px 8px 26px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);

  &.is-brand {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
  }

  &.is-info {
    border-color: var(--wd-info-border);
    background: var(--wd-info-soft);
  }

  &.is-ok {
    border-color: var(--wd-success-border, var(--wd-border));
    background: var(--wd-success-soft, var(--wd-surface));
  }
}

.amg-no {
  position: absolute;
  top: 9px;
  left: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-family: var(--wd-font-mono);
  font-size: 9.5px;
  font-weight: 700;
}

.amg-node__title {
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.amg-node__sub {
  margin-top: 3px;
  font-size: 10.5px;
  line-height: 1.55;
  color: var(--wd-text-3);
  word-break: break-word;
}

.amg-node__sub code,
.amg-loop code,
.amg-rule code {
  padding: 0 4px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-family: var(--wd-font-mono);
  font-size: 10px;
}

.amg-arrow {
  flex: none;
  align-self: center;
  color: var(--wd-text-3);
  font-size: 12px;
}

.amg-split {
  display: flex;
  justify-content: center;
  color: var(--wd-text-3);
  font-size: 12px;
  line-height: 1;
}

.amg-branches {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
  gap: 10px;
  align-items: start;
}

.amg-branch {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 8px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  transition: opacity 0.16s ease;

  &.is-dim {
    opacity: 0.55;
  }
}

.amg-branch__head {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: var(--wd-text-2);
}

.amg-current {
  margin-left: auto;
  padding: 0 5px;
  border-radius: 3px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 9.5px;
  font-weight: 500;
  line-height: 16px;
}

.amg-loop {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}

.amg-loop__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--wd-text-2);
}

.amg-loop__tag {
  flex: none;
  padding: 0 5px;
  border-radius: 3px;
  font-size: 9.5px;
  line-height: 16px;

  &.is-run {
    background: var(--wd-info-soft);
    color: var(--wd-info);
  }

  &.is-end {
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-timeout {
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }
}

/* 规则列表 */
.amg-rules {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.amg-rule {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.amg-rule__k {
  flex: none;
  width: 64px;
  padding-top: 1px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.65;
  color: var(--wd-text-1);
}

.amg-rule__v {
  flex: 1;
  min-width: 0;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--wd-text-2);
  word-break: break-word;
}

.amg-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.amg-foot__hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  color: var(--wd-text-3);
}

.amg-foot__hint i {
  color: var(--wd-brand-cyan);
}

/* 详细说明弹窗 */
.amg-guide {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 64vh;
  overflow-y: auto;
  padding-right: 4px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--wd-text-2);
}

.amg-sec-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--wd-border);
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.amg-sec-title:first-child {
  margin-top: 0;
}

.amg-sec-title i {
  color: var(--wd-brand-hover);
}

.amg-guide-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.amg-guide-step {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
}

.amg-guide-no {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 600;
}

.amg-guide-step__body {
  flex: 1;
  min-width: 0;
}

.amg-guide-step__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.amg-guide-step__lines {
  margin: 4px 0 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.amg-guide-step__lines li {
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--wd-text-2);
}

.amg-inline-code {
  padding: 0 4px;
  border: 1px solid var(--wd-border);
  border-radius: 3px;
  background: var(--wd-surface-3);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  white-space: nowrap;
}

.amg-scope-table {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.amg-scope-row {
  display: grid;
  grid-template-columns: 110px 150px 82px minmax(0, 1fr);
  gap: 8px;
  align-items: start;
  padding: 7px 9px;
  border-bottom: 1px solid var(--wd-border);
  font-size: 11.5px;
  line-height: 1.55;

  &:last-child {
    border-bottom: none;
  }
}

.amg-scope-head {
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 10.5px;
  font-weight: 600;
}

.amg-scope-name {
  font-weight: 600;
  color: var(--wd-text-1);
}

.amg-scope-loc {
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-brand-cyan);
  word-break: break-all;
}

.amg-scope-edit {
  font-size: 11px;
  color: var(--wd-text-3);

  &.is-yes {
    color: var(--wd-success);
    font-weight: 600;
  }
}

.amg-scope-desc {
  color: var(--wd-text-2);
}

.amg-ops {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.amg-ops-head,
.amg-ops-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 7px 9px;
}

.amg-ops-head {
  background: var(--wd-surface-2);
  border-bottom: 1px solid var(--wd-border);
  color: var(--wd-text-3);
  font-size: 10.5px;
  font-weight: 600;
}

.amg-ops-row {
  border-bottom: 1px solid var(--wd-border);

  &:last-child {
    border-bottom: none;
  }
}

.amg-ops-name {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  flex: 0 0 118px;
  min-width: 0;
}

.amg-op-label {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.amg-op-code {
  padding: 0 4px;
  border-radius: 3px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-family: var(--wd-font-mono);
  font-size: 10px;
}

.amg-ops-desc {
  flex: 1;
  min-width: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--wd-text-2);
}

.amg-code-block {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  overflow-x: auto;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  line-height: 1.65;
  color: var(--wd-text-1);
  white-space: pre;
}

@media (max-width: 1180px) {
  .amg-steps {
    flex-wrap: wrap;
  }

  .amg-steps .amg-arrow {
    display: none;
  }

  .amg-node {
    flex: 1 1 200px;
  }

  .amg-branches {
    grid-template-columns: minmax(0, 1fr);
  }

  .amg-scope-row {
    grid-template-columns: 100px 120px 70px minmax(0, 1fr);
  }
}

@media (max-width: 760px) {
  .amg-scope-head {
    display: none;
  }

  .amg-scope-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
}
</style>
