<template>
  <div class="fgc">
    <div class="fgc__intro">
      <i class="el-icon-info"></i>
      <span>
        本说明按「参数、断言与变量」「流程控制组件」「比较运算符」三个目录介绍用例节点的配置方式与执行逻辑，点击目录标题可折叠或展开。
      </span>
    </div>

    <!-- 目录一：参数、断言与变量 -->
    <section class="fgc__dir">
      <button
        type="button"
        class="fgc__dir-head"
        :aria-expanded="openDirs.usage ? 'true' : 'false'"
        @click="toggleDir('usage')"
      >
        <span class="fgc__sec-icon is-brand">
          <i class="el-icon-edit-outline"></i>
        </span>
        <span class="fgc__dir-text">
          <span class="fgc__sec-title">参数、断言与变量</span>
          <span class="fgc__sec-sub">
            节点「参数」「断言」「变量」三个配置页签的填写规则
          </span>
        </span>
        <i
          class="fgc__dir-arrow el-icon-caret-right"
          :class="{ 'is-open': openDirs.usage }"
        ></i>
      </button>

      <div v-show="openDirs.usage" class="fgc__dir-body">
        <div class="fgc__cards">
          <article
            v-for="item in usages"
            :key="item.badge"
            class="fgc__card"
            :class="'is-' + item.tone"
          >
            <div class="fgc__card-head">
              <span class="fgc__card-badge">{{ item.badge }}</span>
              <span class="fgc__card-name">{{ item.name }}</span>
              <span class="fgc__card-summary">{{ item.summary }}</span>
            </div>
            <ul class="fgc__card-list">
              <li v-for="(line, i) in item.lines" :key="i">
                <span class="fgc__dot"></span>
                <span class="fgc__line">
                  <span
                    v-for="(seg, j) in line"
                    :key="j"
                    :class="{ 'fgc__inline-code': seg.c }"
                  >{{ seg.c || seg.t }}</span>
                </span>
              </li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <!-- 目录二：流程控制组件 -->
    <section class="fgc__dir">
      <button
        type="button"
        class="fgc__dir-head"
        :aria-expanded="openDirs.flow ? 'true' : 'false'"
        @click="toggleDir('flow')"
      >
        <span class="fgc__sec-icon is-cyan">
          <i class="el-icon-set-up"></i>
        </span>
        <span class="fgc__dir-text">
          <span class="fgc__sec-title">流程控制组件</span>
          <span class="fgc__sec-sub">
            IF、FOR、异步线程的分支内不支持再嵌套 IF、FOR、异步线程
          </span>
        </span>
        <i
          class="fgc__dir-arrow el-icon-caret-right"
          :class="{ 'is-open': openDirs.flow }"
        ></i>
      </button>

      <div v-show="openDirs.flow" class="fgc__dir-body">
        <div class="fgc__cards">
        <article
          v-for="item in controls"
          :key="item.badge"
          class="fgc__card"
          :class="'is-' + item.tone"
        >
          <div class="fgc__card-head">
            <span class="fgc__card-badge">{{ item.badge }}</span>
            <span class="fgc__card-name">{{ item.name }}</span>
            <span class="fgc__card-summary">{{ item.summary }}</span>
          </div>
          <ul class="fgc__card-list">
            <li v-for="(line, i) in item.lines" :key="i">
              <span class="fgc__dot"></span>
              <span class="fgc__line">
                <span
                  v-for="(seg, j) in line"
                  :key="j"
                  :class="{ 'fgc__inline-code': seg.c }"
                >{{ seg.c || seg.t }}</span>
              </span>
            </li>
          </ul>
        </article>
      </div>

      <div class="fgc__part-head">
        <span class="fgc__sec-icon is-cyan">
          <i class="el-icon-tickets"></i>
        </span>
        <div class="fgc__sec-text">
          <div class="fgc__sec-title">JS 脚本</div>
          <div class="fgc__sec-sub">
            从「流程与脚本」分组拖入「JS 脚本」，支持 JavaScript（ES5）脚本
          </div>
        </div>
      </div>

      <div class="fgc__rules">
        <div class="fgc__rule">
          <span class="fgc__rule-k">执行方式</span>
          <span class="fgc__rule-v">
            脚本内容会被包装成函数执行，并注入上下文对象 <code>context</code>，其中包含测试集「全局变量」中配置的环境变量，以及前面步骤写入上下文的变量。
          </span>
        </div>
        <div class="fgc__rule">
          <span class="fgc__rule-k">获取变量</span>
          <span class="fgc__rule-v">
            通过 <code>context.变量名</code> 读取环境变量；变量名含 <code>-</code> 等特殊字符时改用
            <code>context['变量名']</code>。
          </span>
        </div>
        <div class="fgc__rule">
          <span class="fgc__rule-k">输出变量</span>
          <span class="fgc__rule-v">
            脚本必须 <code>return</code> 一个对象，对象的每个字段都会写入当前用例上下文：后续步骤可用
            <code>${变量名}</code> 引用，后面的脚本可用 <code>context.变量名</code> 读取。
          </span>
        </div>
        <div class="fgc__rule">
          <span class="fgc__rule-k">覆盖全局</span>
          <span class="fgc__rule-v">
            勾选「覆盖全局变量」后，返回字段会同时写回测试集的全局上下文：同测试集后续用例可直接使用；在全局变量中声明过的参数会被回收，下一轮执行也使用本次输出的值。
          </span>
        </div>
      </div>

      <div class="fgc__code-card">
        <div class="fgc__code-head">
          <span class="fgc__code-name">获取环境变量</span>
          <span class="fgc__code-tip">context 即当前上下文中的所有变量</span>
        </div>
        <pre class="fgc__code"><code>var domain = context.domain;
var token = context['access-token'];
var url = domain + '/api?token=' + token;</code></pre>
      </div>

      <div class="fgc__code-card">
        <div class="fgc__code-head">
          <span class="fgc__code-name">输出环境变量</span>
          <span class="fgc__code-tip">return 对象的每个字段都会写入上下文</span>
        </div>
        <pre class="fgc__code"><code>var domain = context.domain;

return {
  loginUrl: domain + '/login',
  tokenExpire: 3600
};</code></pre>
      </div>

      <div class="fgc__note">
        <i class="el-icon-warning-outline"></i>
        <span>
          脚本为空、未写 <code>return</code>、返回的不是对象，或返回对象中包含 <code>null</code>
          值时，该步骤会判定失败；返回值同时会作为该步骤的响应体展示在执行记录中。
        </span>
      </div>
      </div>
    </section>

    <!-- 目录三：比较运算符 -->
    <section class="fgc__dir">
      <button
        type="button"
        class="fgc__dir-head"
        :aria-expanded="openDirs.operator ? 'true' : 'false'"
        @click="toggleDir('operator')"
      >
        <span class="fgc__sec-icon is-info">
          <i class="el-icon-s-operation"></i>
        </span>
        <span class="fgc__dir-text">
          <span class="fgc__sec-title">比较运算符</span>
          <span class="fgc__sec-sub">
            断言与「条件」组件的运算符下拉框与下表一一对应
          </span>
        </span>
        <i
          class="fgc__dir-arrow el-icon-caret-right"
          :class="{ 'is-open': openDirs.operator }"
        ></i>
      </button>

      <div v-show="openDirs.operator" class="fgc__dir-body">
        <div class="fgc__rules">
          <div class="fgc__rule">
            <span class="fgc__rule-k">比较参数</span>
            <span class="fgc__rule-v">
              断言中填写响应字段路径，如 <code>data.code</code>、<code>list[0].id</code>；<code>$code</code>
              表示 HTTP 状态码，<code>$body.data.id</code> 取响应体字段。IF 条件中填写上下文变量，如
              <code>${status}</code>。
            </span>
          </div>
          <div class="fgc__rule">
            <span class="fgc__rule-k">期望值</span>
            <span class="fgc__rule-v">
              支持 <code>${变量名}</code>，执行时替换为上下文变量的实际值。
            </span>
          </div>
          <div class="fgc__rule">
            <span class="fgc__rule-k">数值比较</span>
            <span class="fgc__rule-v">
              等于、大于、大于等于、小于、小于等于先按整数比较，整数解析失败时按小数比较；期望值请填写纯数字。
            </span>
          </div>
          <div class="fgc__rule">
            <span class="fgc__rule-k">数组匹配</span>
            <span class="fgc__rule-v">
              「数组内容匹配」与「数组内容不存在」可在属性 Key 中指定数组项字段（如
              <code>id</code>、<code>user.name</code>），不填则直接比较数组项本身，对象数组建议填写。
            </span>
          </div>
        </div>

        <div class="fgc__ops">
          <div class="fgc__ops-head">
            <span class="fgc__ops-name">运算符</span>
            <span class="fgc__ops-desc">说明</span>
          </div>
          <div
            v-for="op in operators"
            :key="op.value"
            class="fgc__ops-row"
          >
            <div class="fgc__ops-name">
              <span class="fgc__op-label">{{ op.label }}</span>
              <code class="fgc__op-code">{{ op.value }}</code>
            </div>
            <div class="fgc__ops-desc">{{ op.desc }}</div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
export default {
  name: 'FeatureGuideContent',
  data() {
    return {
      openDirs: {
        usage: true,
        flow: true,
        operator: true,
      },
      usages: [
        {
          badge: '参数',
          name: '节点参数',
          tone: 'brand',
          summary: '执行节点前按模版定义填写入参',
          lines: [
            [
              {
                t: '在节点的「参数」页签中按模版预定义参数逐项填写；执行该节点前先把参数值中的变量占位替换为实际值，再调用服务，HTTP 请求的地址与请求头同样支持变量替换。',
              },
            ],
            [
              { t: '参数值支持 ' },
              { c: '${变量名}' },
              { t: ' 引用当前用例上下文（测试集全局变量或前序步骤写入的变量）；输入 ' },
              { c: '$' },
              { t: ' 开头的值可联想当前测试集的全局变量，选中候选项自动填入 ' },
              { c: '${变量名}' },
              { t: '。' },
            ],
            [
              { t: '随机占位符 ' },
              { c: '$RandomString(6)' },
              { t: '、' },
              { c: '$RandomInteger(1,10)' },
              { t: ' 每次执行时重新生成随机字符串或随机整数，可在输入 ' },
              { c: '$' },
              { t: ' 的联想候选中选择。' },
            ],
            [
              {
                t: 'Integer / Float / Double / Boolean 类型使用数值或开关控件，勾选「使用变量」可切换为文本表达式输入，值中包含 ',
              },
              { c: '$' },
              { t: ' 时会自动切换。' },
            ],
            [
              {
                t: '数组（Array）按元素逐项添加，对象数组按字段编辑；对象（Object）按预定义字段填写，未预定义字段时直接填写 JSON；键值对（Map）逐行填写键、值与值类型。',
              },
            ],
          ],
        },
        {
          badge: '断言',
          name: '响应断言',
          tone: 'info',
          summary: '校验节点响应，不成立则步骤失败',
          lines: [
            [
              {
                t: '在节点的「断言」页签中添加断言，校验该步骤执行后的响应结果。',
              },
            ],
            [
              { t: '响应参数填写从响应结果取值的 OGNL 路径，如 ' },
              { c: 'data.code' },
              { t: '、' },
              { c: 'list[0].id' },
              { t: '；' },
              { c: '$code' },
              { t: ' 表示 HTTP 状态码，' },
              { c: '$body' },
              { t: ' 表示整个响应体，' },
              { c: '$body.data.id' },
              { t: ' 与 ' },
              { c: 'data.id' },
              { t: ' 等价。' },
            ],
            [
              { t: '运算符与期望值规则见「比较运算符」目录；期望值支持 ' },
              { c: '${变量名}' },
              { t: '，执行时替换为实际值；「值不为空」无需填写期望值。' },
            ],
            [
              {
                t: '可添加多条断言，执行时逐条校验，全部成立才判定该步骤成功，任一断言不成立时该步骤判定失败。',
              },
            ],
            [
              {
                t: '期望值较长或为 JSON 时，可点击输入框右侧的放大镜图标全屏编辑。',
              },
            ],
          ],
        },
        {
          badge: '变量',
          name: '上下文变量',
          tone: 'purple',
          summary: '执行后从响应提取值写入上下文',
          lines: [
            [
              { t: '变量用于从节点响应中提取值并写入上下文：变量名填自定义名称（如 ' },
              { c: 'token' },
              { t: '），变量值填 OGNL 表达式，从该节点的响应结果中取值，如 ' },
              { c: 'data.token' },
              { t: '、' },
              { c: '$body.data.token' },
              { t: '；节点执行完成后写入当前用例上下文，后续步骤可通过 ' },
              { c: '${token}' },
              { t: ' 引用。' },
            ],
            [
              {
                t: '不勾选「全局变量」只在当前用例内生效；勾选「全局变量」后，执行结束时会写回测试集全局上下文（仅回收在顶部「全局变量」中声明过的同名参数），同测试集后续用例及下一轮执行使用最新值。',
              },
            ],
            [
              {
                t: '全局变量在编排页顶部「全局变量」中配置（参数名、参数类型、参数值、描述），供整个测试集共用，执行前自动注入每个用例上下文；输入 ',
              },
              { c: '$' },
              { t: ' 联想的候选项即来自这里。' },
            ],
            [
              {
                t: '节点卡片上的变量徽标显示该节点定义的变量数量，悬浮可查看变量列表。',
              },
            ],
          ],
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
          desc: '比较值为数组，数组中任意一项与期望值一致即成立；可填属性 Key 指定比较数组项的哪个字段。',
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
      controls: [
        {
          badge: 'IF',
          name: '条件',
          tone: 'warning',
          summary: '满足条件才执行分支内步骤',
          lines: [
            [{ t: '条件成立时，依次执行分支内的步骤。' }],
            [
              {
                t: '条件不成立时，跳过分支内步骤，继续执行后续执行点，不会中断用例。',
              },
            ],
            [
              {
                t: '结构化条件：填写比较参数、运算符与期望值。比较参数写上下文变量，如 ',
              },
              { c: '${status}' },
              { t: '；期望值写法一致，执行时替换为实际值；运算符规则与下方「比较运算符」一致。' },
            ],
            [
              { t: '输入框中输入 ' },
              { c: '$' },
              { t: ' 可动态联想当前测试集的全局变量，点击候选项自动填入；全局变量在顶部「全局变量」中配置。' },
            ],
            [
              { t: '自定义条件：勾选「自定义条件」后填写 OGNL 表达式，如 ' },
              { c: '${status} == 1' },
              { t: '，结果为 true 时条件成立。' },
            ],
          ],
        },
        {
          badge: 'FOR',
          name: '循环',
          tone: 'purple',
          summary: '按指定次数重复执行分支内步骤',
          lines: [
            [{ t: '在「循环次数」中填写 N，分支内的步骤从头到尾完整执行 N 次。' }],
            [
              { t: '每次循环注入下标变量 ' },
              { c: '$index' },
              { t: '（从 0 开始），在请求参数、请求头、期望值中通过 ' },
              { c: '${$index}' },
              { t: ' 引用当前循环序号。' },
            ],
            [{ t: '上一轮循环的全部步骤执行完成后，才会开始下一轮循环。' }],
          ],
        },
        {
          badge: 'WAIT',
          name: '等待执行',
          tone: 'info',
          summary: '阻塞当前用例指定时长',
          lines: [
            [
              { t: '从「流程与脚本」分组拖入「等待执行」，在参数 ' },
              { c: 'timeout' },
              { t: '（等待时间，单位秒）中填写等待时长。' },
            ],
            [
              {
                t: '执行到该组件时用例会阻塞等待，时间结束后自动继续下一个执行点，执行结果固定为成功。',
              },
            ],
            [
              {
                t: '适用于两个动作之间需要间隔的场景，如服务部署后等待服务启动完成再执行功能测试。',
              },
            ],
          ],
        },
        {
          badge: 'ASYNC',
          name: '异步线程',
          tone: 'brand',
          summary: '分支在异步线程执行，不阻塞主流程',
          lines: [
            [
              {
                t: '执行到异步线程组件时，分支内步骤提交到独立线程执行，当前节点立即返回「运行中」，主流程继续往下执行。',
              },
            ],
            [
              { t: '可设置「异步运行最长时间」（秒，最小 5 秒），该值记录在异步执行点的请求信息 ' },
              { c: 'timeout' },
              { t: ' 中。' },
            ],
            [
              {
                t: '异步分支执行完成后，会自动把分支内各步骤的结果与状态回写到执行日志。',
              },
            ],
            [
              {
                t: '主流程在下一个执行点开始前会等待异步分支结束（最长 5 分钟），保证后续步骤能用到异步结果。',
              },
            ],
            [
              {
                t: '异步分支内的步骤失败不会中断主流程，失败信息记录在异步分支的执行结果中。',
              },
            ],
          ],
        },
      ],
    }
  },
  methods: {
    toggleDir(key) {
      this.$set(this.openDirs, key, !this.openDirs[key])
    },
  },
}
</script>

<style lang="less" scoped>
.fgc {
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--wd-text-2);
  font-size: 12.5px;
  line-height: 1.7;
}

.fgc code {
  padding: 1px 5px;
  border: 1px solid var(--wd-border);
  border-radius: 4px;
  background: var(--wd-surface-3);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  white-space: nowrap;
}

code.fgc__op-code {
  padding: 0 4px;
  font-size: 10.5px;
  line-height: 1.5;
}

.fgc__intro {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-text-1);
  font-size: 12px;
  line-height: 1.65;

  i {
    flex: none;
    margin-top: 2px;
    color: var(--wd-brand-hover);
    font-size: 14px;
  }
}

.fgc__dir {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fgc__dir-head {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface);

    .fgc__dir-arrow {
      color: var(--wd-text-2);
    }
  }

  &:focus {
    outline: none;
    border-color: var(--wd-brand-ring);
  }
}

.fgc__dir-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.fgc__dir-arrow {
  flex: none;
  color: var(--wd-text-3);
  font-size: 12px;
  transition: transform 0.16s ease, color 0.16s ease;

  &.is-open {
    color: var(--wd-brand-hover);
    transform: rotate(90deg);
  }
}

.fgc__dir-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fgc__part-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
  padding-top: 12px;
  border-top: 1px dashed var(--wd-border);
}

.fgc__sec-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 30px;
  height: 30px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-size: 15px;

  &.is-brand {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-info {
    border-color: var(--wd-info-border);
    background: var(--wd-info-soft);
    color: var(--wd-info);
  }

  &.is-cyan {
    border-color: var(--wd-brand-cyan-ring);
    background: var(--wd-brand-cyan-soft);
    color: var(--wd-brand-cyan);
  }
}

.fgc__sec-title {
  color: var(--wd-text-1);
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.4;
}

.fgc__sec-sub {
  margin-top: 1px;
  color: var(--wd-text-3);
  font-size: 11.5px;
  line-height: 1.5;
}

.fgc__rules {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.fgc__rule {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.fgc__rule-k {
  flex: none;
  width: 56px;
  padding-top: 1px;
  color: var(--wd-text-1);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.65;
}

.fgc__rule-v {
  flex: 1;
  min-width: 0;
  color: var(--wd-text-2);
  font-size: 12px;
  line-height: 1.65;
  word-break: break-word;
}

.fgc__ops {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.fgc__ops-head,
.fgc__ops-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 10px;
}

.fgc__ops-head {
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
}

.fgc__ops-row {
  border-bottom: 1px solid var(--wd-border);
  transition: background-color 0.16s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--wd-surface-2);
  }
}

.fgc__ops-name {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  flex: 0 0 112px;
  width: 112px;
  min-width: 0;
}

.fgc__op-label {
  color: var(--wd-text-1);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.45;
}

.fgc__ops-desc {
  flex: 1;
  min-width: 0;
  color: var(--wd-text-2);
  font-size: 12px;
  line-height: 1.6;
  word-break: break-word;
}

.fgc__cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fgc__card {
  --fgc-tone: var(--wd-info);
  --fgc-tone-soft: var(--wd-info-soft);
  --fgc-tone-border: var(--wd-info-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-left: 3px solid var(--fgc-tone);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);

  &.is-warning {
    --fgc-tone: var(--wd-warning);
    --fgc-tone-soft: var(--wd-warning-soft);
    --fgc-tone-border: var(--wd-warning-border);
  }

  &.is-purple {
    --fgc-tone: var(--wd-purple);
    --fgc-tone-soft: var(--wd-purple-soft);
    --fgc-tone-border: var(--wd-purple-border);
  }

  &.is-brand {
    --fgc-tone: var(--wd-brand-hover);
    --fgc-tone-soft: var(--wd-brand-soft);
    --fgc-tone-border: var(--wd-brand-ring);
  }
}

.fgc__card-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.fgc__card-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  height: 20px;
  padding: 0 6px;
  border: 1px solid var(--fgc-tone-border);
  border-radius: var(--wd-radius-xs);
  background: var(--fgc-tone-soft);
  color: var(--fgc-tone);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.4px;
  line-height: 1;
}

.fgc__card-name {
  color: var(--wd-text-1);
  font-size: 13px;
  font-weight: 600;
}

.fgc__card-summary {
  margin-left: auto;
  color: var(--wd-text-3);
  font-size: 11.5px;
  line-height: 1.4;
}

.fgc__card-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: flex-start;
    gap: 7px;
  }
}

.fgc__dot {
  flex: none;
  width: 4px;
  height: 4px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--fgc-tone);
  opacity: 0.85;
}

.fgc__line {
  flex: 1;
  min-width: 0;
  color: var(--wd-text-2);
  font-size: 12px;
  line-height: 1.65;
  word-break: break-word;
}

.fgc__inline-code {
  padding: 0 4px;
  border: 1px solid var(--wd-border);
  border-radius: 4px;
  background: var(--wd-surface-3);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  white-space: nowrap;
}

.fgc__code-card {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.fgc__code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 8px;
  padding: 7px 10px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
}

.fgc__code-name {
  color: var(--wd-text-1);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.fgc__code-tip {
  color: var(--wd-text-3);
  font-size: 11px;
  line-height: 1.4;
}

.fgc__code {
  margin: 0;
  padding: 10px 12px;
  overflow-x: auto;
  background: var(--wd-surface);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  line-height: 1.65;
  white-space: pre;
}

.fgc__code code {
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font-size: inherit;
  white-space: inherit;
}

.fgc__note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11.5px;
  line-height: 1.6;

  i {
    flex: none;
    margin-top: 2px;
    color: var(--wd-warning);
    font-size: 13px;
  }
}
</style>
