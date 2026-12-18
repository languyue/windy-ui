<template>
  <div class="fae">
    <div v-if="hasVisibleRows" class="fae__table">
      <div class="fae__head">
        <span class="fae__col-key">响应参数</span>
        <span class="fae__col-op">运算符</span>
        <span v-if="hasPropertyColumn" class="fae__col-prop">属性 Key</span>
        <span class="fae__col-value">期望值</span>
        <span v-if="isEdit" class="fae__col-btn"></span>
      </div>
      <div
        v-for="(item, num) in compareData"
        v-show="isRowVisible(item)"
        :key="num"
        class="fae__row"
      >
        <el-input
          class="fae__key"
          size="mini"
          :disabled="!isEdit"
          v-model="item.compareKey"
          placeholder="响应参数，如 data.code"
          @input="notifyData"
          @pointerdown.stop.native
        />
        <el-select
          class="fae__op"
          size="mini"
          :disabled="!isEdit"
          v-model="item.operator"
          placeholder="选择运算符"
          @change="selectOperator"
        >
          <el-option
            v-for="op in operatorList"
            :key="op.value"
            :label="op.label"
            :value="op.value"
          />
        </el-select>
        <el-input
          v-if="isArrayMatch(item.operator)"
          class="fae__prop"
          size="mini"
          :disabled="!isEdit"
          v-model="item.propertyKey"
          placeholder="比较的属性Key"
          @input="notifyData"
          @pointerdown.stop.native
        />
        <div v-if="item.operator != 'not_null'" class="fae__value-wrap">
          <el-input
            class="fae__value"
            size="mini"
            :disabled="!isEdit"
            v-model="item.expectValue"
            placeholder="请输入期望值"
            @input="notifyData"
            @pointerdown.stop.native
          >
            <template slot="suffix">
              <i
                class="el-icon-full-screen fae__expand"
                title="全屏编辑"
                @click="diaplayString(item)"
              ></i>
            </template>
          </el-input>
        </div>
        <div v-else class="fae__no-value">无需期望值</div>
        <div v-if="isEdit" class="fae__btn-wrap">
          <button
            type="button"
            class="fae__remove"
            title="删除断言"
            @click="deleteValueItem(compareData, num)"
          >
            <i class="el-icon-delete"></i>
          </button>
        </div>
      </div>
    </div>
    <div v-else class="fae__empty">
      <i class="el-icon-circle-check"></i>
      <span>暂未添加断言，添加后可自动校验响应结果</span>
    </div>

    <button v-if="isEdit" type="button" class="fae__add" @click="addItem">
      <i class="el-icon-plus"></i>
      <span>添加断言</span>
    </button>

    <el-dialog
      title="数据编辑"
      :visible.sync="showDetail"
      :append-to-body="true"
      width="60%"
      @close="closeEditor"
    >
      <codeeditor
        ref="editer"
        :codes="jsonStr"
        :readonly="!isEdit"
        @change="changeEditValue"
      ></codeeditor>
      <div slot="footer" class="fae__dialog-footer">
        <el-button size="small" @click="showDetail = false">关闭</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import featureApi from '../../../../http/Feature'
import codeeditor from '@/components/CodeEditor.vue'

export default {
  props: {
    data: Array,
    point: String,
    isEdit: Boolean,
  },
  components: {
    codeeditor,
  },
  data() {
    return {
      showDetail: false,
      operator: '',
      operatorList: [],
      compareData: [],
      pointId: '',
      jsonStr: '',
      chooseItem: null,
    }
  },
  computed: {
    hasVisibleRows() {
      return (this.compareData || []).some((item) => this.isRowVisible(item))
    },
    hasPropertyColumn() {
      return (this.compareData || []).some((item) =>
        this.isArrayMatch(item && item.operator)
      )
    },
  },
  methods: {
    isArrayMatch(operator) {
      return operator == 'array_item_match' || operator == 'none_item_match'
    },
    isRowVisible(item) {
      if (this.isEdit) {
        return true
      }
      if (!item) {
        return false
      }
      return !!(
        item.compareKey ||
        item.operator ||
        item.expectValue ||
        item.propertyKey
      )
    },
    normalizeItem(item) {
      if (!item) {
        return
      }
      const fields = ['compareKey', 'operator', 'propertyKey', 'expectValue']
      fields.forEach((key) => {
        if (!Object.prototype.hasOwnProperty.call(item, key)) {
          this.$set(item, key, undefined)
        }
      })
    },
    selectOperator() {
      this.notifyData()
    },
    changeEditValue() {
      if (!this.chooseItem || !this.$refs.editer) {
        return
      }
      this.chooseItem.expectValue = this.$refs.editer.getValue()
      this.notifyData()
    },
    closeEditor() {
      if (this.chooseItem && this.$refs.editer) {
        this.chooseItem.expectValue = this.$refs.editer.getValue()
      }
    },
    diaplayString(item) {
      this.chooseItem = item
      this.showDetail = true
      const value = item.expectValue
      if (value === null || value === undefined) {
        this.jsonStr = ''
      } else {
        this.jsonStr = typeof value === 'string' ? value : String(value)
      }
    },
    deleteValueItem(array, index) {
      array.splice(index, 1)
      if (array.length == 0) {
        const emptyItem = {}
        array.push(emptyItem)
        this.normalizeItem(emptyItem)
      }
      this.notifyData()
    },
    notifyData() {
      let array = JSON.parse(JSON.stringify(this.compareData))
      array.forEach((item) => {
        if (
          item.propertyKey &&
          this.isArrayMatch(item.operator)
        ) {
          item.expectValue =
            '{' +
            item.propertyKey +
            '}' +
            (item.expectValue ? item.expectValue : '')
        }
      })

      this.$emit('refreshCompare', {
        data: array,
        pointId: this.pointId,
      })
    },
    addItem() {
      const item = {}
      this.compareData.push(item)
      this.normalizeItem(item)
      this.notifyData()
    },
    getOperators() {
      this.operatorList = []
      featureApi.getExecuteOperators().then((res) => {
        const list = (res && res.data) || []
        list.forEach((e) => {
          this.operatorList.push({
            label: e.description,
            value: e.operator,
          })
        })
      })
    },
    isEmptyArray(array) {
      if (array == null || array == undefined || array.length == 0) {
        return true
      }
      return false
    },
    parseString(str) {
      const regex = /\{(.*?)\}(.*)/
      const match = str.match(regex)

      if (match) {
        const identifier = match[1]
        const content = match[2]
        return { identifier, content }
      } else {
        return { identifier: '', content: str }
      }
    },
  },
  created() {
    this.pointId = this.point
    this.compareData = this.data

    if (this.isEmptyArray(this.compareData)) {
      const emptyItem = {}
      this.normalizeItem(emptyItem)
      this.compareData = [emptyItem]
    } else {
      this.compareData.forEach((e) => {
        this.normalizeItem(e)
        if (e.expectValue && this.isArrayMatch(e.operator)) {
          let item = this.parseString(e.expectValue)
          this.$set(e, 'propertyKey', item.identifier)
          this.$set(e, 'expectValue', item.content)
        }
      })
    }

    this.selectOperator()
    this.getOperators()
  },
}
</script>

<style lang="less" scoped>
.fae {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.fae ::v-deep .el-input__inner {
  height: 28px;
  line-height: 28px;
  font-size: 12px;
}

.fae ::v-deep .el-input__icon {
  line-height: 28px;
}

.fae__table {
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.fae__head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  background: var(--wd-surface-2);
  border-bottom: 1px solid var(--wd-border);
  color: var(--wd-text-3);
  font-size: 11px;
  line-height: 1.4;
}

.fae__col-key,
.fae__key {
  flex: 1.1 1 0;
  min-width: 0;
}

.fae__col-op,
.fae__op {
  flex: 0 0 118px;
  width: 118px;
}

.fae__col-prop,
.fae__prop {
  flex: 0 0 92px;
  width: 92px;
}

.fae__col-value,
.fae__value-wrap,
.fae__no-value {
  flex: 1.4 1 0;
  min-width: 0;
}

.fae__col-btn,
.fae__btn-wrap {
  flex: 0 0 26px;
  width: 26px;
}

.fae__row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border: none;
  border-bottom: 1px solid var(--wd-border);
  border-radius: 0;
  background: transparent;
  transition: background-color 0.16s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--wd-surface-2);
  }
}

.fae__value-wrap {
  position: relative;
}

.fae__expand {
  margin-right: 2px;
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
  }
}

.fae__no-value {
  color: var(--wd-text-3);
  font-size: 11.5px;
}

.fae__remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }
}

.fae__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 14px 12px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-sm);
  color: var(--wd-text-3);
  font-size: 12px;

  i {
    font-size: 18px;
    opacity: 0.7;
  }
}

.fae__add {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }
}

.fae__dialog-footer {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 1300px) {
  .fae__head {
    display: none;
  }

  .fae__row {
    flex-wrap: wrap;
  }

  .fae__col-key,
  .fae__key {
    flex: 1 1 100%;
    width: 100%;
  }

  .fae__col-op,
  .fae__op {
    flex: 1 1 120px;
    width: auto;
  }

  .fae__col-prop,
  .fae__prop {
    flex: 1 1 96px;
    width: auto;
  }

  .fae__col-value,
  .fae__value-wrap,
  .fae__no-value {
    flex: 1 1 150px;
    width: auto;
  }
}
</style>
