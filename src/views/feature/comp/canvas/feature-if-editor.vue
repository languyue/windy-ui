<template>
  <div
    class="fie"
    @contextmenu.stop.prevent="onNodeContextmenu"
    @keydown="onNodeKeydown"
  >
    <div class="fie__panel">
      <div class="fie__top">
        <span class="fie__badge">IF</span>
        <span class="fie__hint">满足条件时执行分支内步骤</span>
        <el-checkbox
          v-model="compareItem.showCustom"
          class="fie__custom-toggle"
          :disabled="!isEdit"
          @change="onShowCustomChange"
        >
          自定义条件
        </el-checkbox>
      </div>

      <div class="fie__usage" :title="usageTip">
        <template v-if="compareItem.showCustom">
          <span class="fie__usage-item">
            <span class="fie__usage-label">OGNL 表达式</span>
            <code>${status} == 1</code>
          </span>
        </template>
        <template v-else>
          <span class="fie__usage-item">
            <span class="fie__usage-label">比较参数</span>
            <code>${变量名}</code>
          </span>
          <span class="fie__usage-item">
            <span class="fie__usage-label">期望值</span>
            <code>${变量名}</code>
          </span>
        </template>
        <span class="fie__usage-item">
          <span class="fie__usage-label">全局变量</span>
          <code>$</code>
          <span>联想</span>
        </span>
      </div>

      <div class="fie__cond">
        <el-autocomplete
          v-if="compareItem.showCustom"
          class="fie__custom-input"
          size="mini"
          :disabled="!isEdit"
          v-model="condition"
          placeholder="请输入 OGNL 表达式，如 ${status} == 1"
          :fetch-suggestions="fetchCustomVariables"
          @input="notifyCustom"
          @select="onCustomVariableSelect"
          @pointerdown.stop.native
        >
          <template slot-scope="{ item }">
            <div class="fie__var-option">
              <span class="fie__var-option-name">{{ item.value }}</span>
              <span class="fie__var-option-tag">全局变量</span>
            </div>
          </template>
        </el-autocomplete>
        <template v-else>
          <el-autocomplete
            class="fie__key"
            size="mini"
            :disabled="!isEdit"
            v-model="compareItem.compareKey"
            placeholder="上下文变量，如 ${status}"
            :fetch-suggestions="fetchKeyVariables"
            @input="notifyCompare"
            @select="onKeyVariableSelect"
            @pointerdown.stop.native
          >
            <template slot-scope="{ item }">
              <div class="fie__var-option">
                <span class="fie__var-option-name">{{ item.value }}</span>
                <span class="fie__var-option-tag">全局变量</span>
              </div>
            </template>
          </el-autocomplete>
          <el-select
            class="fie__op"
            size="mini"
            :disabled="!isEdit"
            v-model="compareItem.operator"
            placeholder="选择运算符"
            @change="selectOperator"
          >
            <el-option
              v-for="(item, index) in operatorList"
              :key="index"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-input
            v-if="isArrayMatch(compareItem.operator)"
            class="fie__prop"
            size="mini"
            :disabled="!isEdit"
            @input="notifyCompare"
            @pointerdown.stop.native
            v-model="compareItem.propertyKey"
            placeholder="比较的属性Key"
          />
          <el-autocomplete
            v-if="compareItem.operator != 'not_null'"
            class="fie__expect"
            size="mini"
            :disabled="!isEdit"
            v-model="compareItem.expectValue"
            placeholder="期望值，支持 ${变量}"
            :fetch-suggestions="fetchExpectVariables"
            @input="notifyCompare"
            @select="onExpectVariableSelect"
            @pointerdown.stop.native
          >
            <template slot-scope="{ item }">
              <div class="fie__var-option">
                <span class="fie__var-option-name">{{ item.value }}</span>
                <span class="fie__var-option-tag">全局变量</span>
              </div>
            </template>
          </el-autocomplete>
        </template>
      </div>
    </div>

    <div class="fie__branch">
      <span class="fie__brace">{</span>
      <div class="fie__drop">
        <div
          v-if="isEdit && !points.length"
          class="fie__drop-hint"
        >
          <i class="el-icon-plus"></i>
          <span>拖拽组件到条件分支内</span>
        </div>
        <draggable
          class="fie__list"
          v-model="points"
          :animation="120"
          :group="{ name: 'api', pull: false, put: true }"
          :disabled="!isEdit"
          handle=".fcn__drag"
          ghost-class="fcn-ghost"
          @add="addPoint"
        >
          <feature-child-node
            v-for="(executePoint, index) in points"
            :key="executePoint.randomId || index"
            :data="executePoint"
            :isEdit="isEdit"
            :case="caseId"
            @refresh="refreshValue"
            @remove="deleteExecutePoint(index)"
          />
        </draggable>
      </div>
      <span class="fie__brace">}</span>
    </div>
  </div>
</template>

<script>
import draggable from 'vuedraggable'
import featureApi from '../../../../http/Feature'
import FeatureChildNode from './feature-child-node.vue'
import NodePasteMixin from './node-paste-mixin'

export default {
  name: 'FeatureIfEditor',
  mixins: [NodePasteMixin],
  props: {
    data: {
      type: Object,
      required: true,
    },
    isEdit: Boolean,
    case: String,
  },
  components: {
    draggable,
    FeatureChildNode,
  },
  data() {
    return {
      executeData: {},
      points: [],
      condition: '',
      // 运算符值必须原样使用后端返回的 operator，前端不得改写
      operatorList: [],
      compareItem: {
        showCustom: false,
        compareKey: undefined,
        operator: undefined,
        propertyKey: undefined,
        expectValue: undefined,
      },
      caseId: '',
      pendingVarToken: null,
    }
  },
  computed: {
    usageTip() {
      if (this.compareItem.showCustom) {
        return '自定义条件使用 OGNL 表达式，如 ${status} == 1，结果为 true 时执行分支；输入 $ 可联想当前测试集的全局变量'
      }
      return '比较参数与期望值统一使用 ${变量名}：比较参数如 ${status}（读取全局变量或前序步骤写入的变量），期望值执行时替换为实际值；输入 $ 可联想当前测试集的全局变量'
    },
  },
  watch: {
    case(val) {
      this.caseId = val
    },
  },
  methods: {
    getPasteList() {
      return this.points
    },
    getGlobalVariableNames() {
      const caseId = this.caseId || this.case
      const contextMap =
        (this.$store && this.$store.state && this.$store.state.caseContext) ||
        {}
      const list = contextMap[caseId]
      if (!Array.isArray(list)) {
        return []
      }
      return list.filter(
        (name) => typeof name === 'string' && name.trim() !== ''
      )
    },
    getVariableToken(value) {
      if (!value) {
        return { start: 0, end: 0, query: '' }
      }
      // 统一使用 ${变量} 格式，同时兼容输入中未闭合的 ${变量 与旧格式 $变量
      const regex = /\$(\{?)([^${}\s]*)$/
      const match = regex.exec(value)
      if (!match) {
        return null
      }
      return {
        start: match.index,
        end: value.length,
        query: match[2] || '',
      }
    },
    buildVariableSuggestions(field, queryString, cb) {
      const value = typeof queryString === 'string' ? queryString : ''
      const globalNames = this.getGlobalVariableNames()
      const isExactVariable =
        !!value &&
        globalNames.some(
          (name) =>
            '${' + name + '}' === value || '$' + name === value
        )
      // 已完整选中某个变量时再次聚焦，展示全部变量以便直接切换
      const token = isExactVariable
        ? { start: 0, end: value.length, query: '' }
        : this.getVariableToken(value)
      if (!token) {
        if (this.pendingVarToken && this.pendingVarToken.field === field) {
          this.pendingVarToken = null
        }
        cb([])
        return
      }
      const keyword = token.query.toLowerCase()
      const names = globalNames.filter((name) => {
        if (!keyword) {
          return true
        }
        return name.toLowerCase().indexOf(keyword) !== -1
      })
      this.pendingVarToken = {
        field: field,
        value: value,
        token: token,
      }
      cb(names.map((name) => ({ value: '${' + name + '}' })))
    },
    fetchKeyVariables(queryString, cb) {
      this.buildVariableSuggestions('compareKey', queryString, cb)
    },
    fetchExpectVariables(queryString, cb) {
      this.buildVariableSuggestions('expectValue', queryString, cb)
    },
    fetchCustomVariables(queryString, cb) {
      this.buildVariableSuggestions('custom', queryString, cb)
    },
    applyVariableSelection(field, item, done) {
      const pending = this.pendingVarToken
      if (!pending || pending.field !== field || !item) {
        return
      }
      const source = pending.value || ''
      const inserted = item.value || ''
      const nextValue =
        source.slice(0, pending.token.start) +
        inserted +
        source.slice(pending.token.end)
      this.pendingVarToken = null
      if (field === 'custom') {
        this.condition = nextValue
      } else if (field === 'compareKey') {
        this.compareItem.compareKey = nextValue
      } else if (field === 'expectValue') {
        this.compareItem.expectValue = nextValue
      }
      if (done) {
        done()
      }
    },
    onKeyVariableSelect(item) {
      this.applyVariableSelection('compareKey', item, () =>
        this.notifyCompare()
      )
    },
    onExpectVariableSelect(item) {
      this.applyVariableSelection('expectValue', item, () =>
        this.notifyCompare()
      )
    },
    onCustomVariableSelect(item) {
      this.applyVariableSelection('custom', item, () =>
        this.notifyCustom()
      )
    },
    isArrayMatch(operator) {
      return operator == 'array_item_match' || operator == 'none_item_match'
    },
    notifyCompare() {
      let compareItem = JSON.parse(JSON.stringify(this.compareItem)) || {}

      let condition = {
        compareKey: compareItem.compareKey,
        operator: compareItem.operator,
        expectValue: compareItem.expectValue,
      }
      if (this.isArrayMatch(compareItem.operator) && compareItem.propertyKey) {
        condition.expectValue = `{${compareItem.propertyKey}}${compareItem.expectValue ||
          ''}`
      }
      this.$set(this.executeData, 'service', JSON.stringify(condition))
      this.notifyData()
    },
    notifyCustom() {
      // 自定义条件走 method（OGNL），清空 service 避免后端优先执行结构化比较
      this.$set(this.executeData, 'service', '')
      this.notifyData()
    },
    onShowCustomChange(showCustom) {
      if (showCustom) {
        this.$set(this.executeData, 'service', '')
        this.notifyData()
      } else {
        this.notifyCompare()
      }
    },
    parseCompare(input) {
      if (!input) {
        return null
      }
      let result = {}
      // 仅匹配开头的 {属性Key} 前缀，避免把 ${变量名} 误解析为属性Key
      const regex = /^\{([^}]*)\}([\s\S]*)/
      const match = input.match(regex)
      if (!match) {
        return null
      }
      result.propertyKey = match[1]
      result.expectValue = match[2]
      return result
    },
    selectOperator() {
      this.notifyCompare()
    },
    addPoint(e) {
      let index = e.newIndex
      let currentElement = this.points[index]
      if (!currentElement) {
        return
      }
      if (
        currentElement.executeType == 2 ||
        currentElement.executeType == 3 ||
        currentElement.executeType == 7
      ) {
        this.$notify.warning('不支持嵌套if、for、异步组件')
        this.points.splice(index, 1)
        this.notifyData()
        return
      }
      if (!this.points[index].randomId) {
        this.$set(this.points[index], 'randomId', this.$utils.randomString(20))
        this.$set(this.points[index], 'writeType', '1')
        this.$set(this.points[index], 'sortOrder', e.newIndex)
      }

      this.notifyData()
    },
    notifyData() {
      this.refreshValue()
    },
    refreshValue(update) {
      let array = []
      this.points.forEach((e) => {
        if (update && e.randomId == update.data.randomId) {
          e = update.data
        }

        let point = {
          executorUnit: {
            method: e.method,
            name: e.name,
            description: e.description,
            service: e.service,
            params: e.params,
            invokeType: e.invokeType,
            headers: e.headers,
            relatedId: e.relatedId,
          },
          featureId: e.featureId || this.executeData.featureId,
          pointId: e.pointId,
          templateId: e.templateId,
          description: e.description,
          randomId: e.randomId,
          compareDefine: e.compareDefine,
          variableDefine: e.variableDefine,
          executeType: e.executeType,
        }
        array.push(point)
      })

      let data = JSON.parse(JSON.stringify(this.executeData))
      data.method = this.condition
      data.executePoints = JSON.parse(JSON.stringify(array))
      this.$emit('refreshData', {
        data: data,
      })
    },
    deleteExecutePoint(index) {
      this.points.splice(index, 1)
      this.refreshValue()
    },
    getOperators() {
      this.operatorList = []
      featureApi
        .getExecuteOperators()
        .then((res) => {
          const list = (res && res.data) || []
          list.forEach((e) => {
            this.operatorList.push({
              label: e.description,
              value: e.operator,
            })
          })
        })
        .catch(() => {})
    },
  },
  created() {
    this.caseId = this.case
    this.executeData = this.data

    this.points = []
    if (this.data.executePoints) {
      this.data.executePoints.forEach((point) => {
        let executorUnit = point.executorUnit || {}
        let item = {
          method: executorUnit.method,
          name: executorUnit.name,
          description: point.description,
          service: executorUnit.service,
          params: executorUnit.params,
          invokeType: executorUnit.invokeType,
          headers: executorUnit.headers,
          relatedId: executorUnit.relatedId,
          featureId: point.featureId,
          pointId: point.pointId,
          templateId: point.templateId,
          writeType: '1',
          executeType: point.executeType,
          compareDefine: point.compareDefine,
          variableDefine: point.variableDefine,
          randomId: this.$utils.randomString(20),
        }
        this.points.push(item)
      })
    }

    if (this.data.method) {
      this.condition = this.data.method
    }

    if (this.data.service) {
      try {
        const parsed = JSON.parse(this.data.service)
        if (parsed && typeof parsed === 'object') {
          Object.assign(this.compareItem, parsed)
          this.compareItem.showCustom = false
        }
      } catch (e) {
        // 条件内容不是合法 JSON 时保持空条件
      }
      if (this.isArrayMatch(this.compareItem.operator)) {
        let splitResult = this.parseCompare(this.compareItem.expectValue)
        if (splitResult) {
          this.compareItem.propertyKey = splitResult.propertyKey
          this.compareItem.expectValue = splitResult.expectValue
        }
      }
    } else if (this.data.method) {
      // service 为空且 method 有值时视为自定义条件
      this.compareItem.showCustom = true
    }
    this.getOperators()
  },
}
</script>

<style lang="less" scoped>
.fie {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.fie ::v-deep .el-input__inner {
  height: 28px;
  line-height: 28px;
  font-size: 12px;
}

.fie ::v-deep .el-input__icon {
  line-height: 28px;
}

.fie__panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--wd-warning-border);
  border-left: 3px solid var(--wd-warning);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.fie__top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.fie__badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
}

.fie__hint {
  color: var(--wd-text-3);
  font-size: 11.5px;
}

.fie__usage {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 5px 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11px;
  line-height: 1.5;
}

.fie__usage-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.fie__usage-label {
  color: var(--wd-text-3);
}

.fie__usage code {
  padding: 1px 5px;
  border: 1px solid var(--wd-border);
  border-radius: 4px;
  background: var(--wd-surface);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  line-height: 1.5;
  white-space: nowrap;
}

.fie__var-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.fie__var-option-name {
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 12px;
}

.fie__var-option-tag {
  flex: none;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 10px;
  line-height: 16px;
}

.fie__custom-toggle {
  margin-left: auto;
}

.fie__custom-toggle ::v-deep .el-checkbox__label {
  padding-left: 5px;
  font-size: 12px;
  color: var(--wd-text-2);
}

.fie__cond {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.fie__key {
  flex: 1.1 1 140px;
  min-width: 120px;
}

.fie__op {
  flex: 0 0 128px;
  width: 128px;
}

.fie__prop {
  flex: 0 0 120px;
  width: 120px;
}

.fie__expect {
  flex: 1.2 1 150px;
  min-width: 120px;
}

.fie__custom-input {
  flex: 1;
  min-width: 200px;
}

.fie__branch {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.fie__brace {
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  padding-left: 2px;
}

.fie__drop {
  position: relative;
  padding-left: 8px;
  border-left: 2px dashed var(--wd-border-strong);
  margin-left: 4px;
}

.fie__drop-hint {
  position: absolute;
  inset: 0 0 0 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  color: var(--wd-text-3);
  font-size: 11.5px;
  pointer-events: none;

  i {
    font-size: 11px;
  }
}

.fie__list {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 56px;
}
</style>
