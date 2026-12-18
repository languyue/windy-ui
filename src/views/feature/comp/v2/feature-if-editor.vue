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

      <div class="fie__cond">
        <el-input
          v-if="compareItem.showCustom"
          class="fie__custom-input"
          size="mini"
          :disabled="!isEdit"
          v-model="condition"
          placeholder="请输入 ongl 表达式"
          @input="notifyCustom"
          @pointerdown.stop.native
        />
        <template v-else>
          <el-input
            class="fie__key"
            size="mini"
            :disabled="!isEdit"
            v-model="compareItem.compareKey"
            @input="notifyCompare"
            @pointerdown.stop.native
            placeholder="请输入比较参数"
          />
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
          <el-input
            v-if="compareItem.operator != 'not_null'"
            class="fie__expect"
            size="mini"
            :disabled="!isEdit"
            @input="notifyCompare"
            @pointerdown.stop.native
            v-model="compareItem.expectValue"
            placeholder="请输入期望值"
          />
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
    }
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
      if (compareItem.propertyKey) {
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
      // 使用正则匹配方括号中的内容
      const regex = /\{(.*?)\}(.*)/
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
      let splitResult = this.parseCompare(this.compareItem.expectValue)
      if (splitResult) {
        this.compareItem.propertyKey = splitResult.propertyKey
        this.compareItem.expectValue = splitResult.expectValue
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
