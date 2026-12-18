<template>
  <div class="fve">
    <div v-if="hasVisibleRows" class="fve__table">
      <div class="fve__head">
        <span class="fve__col-key">变量名</span>
        <span class="fve__col-value">值</span>
        <span class="fve__col-global">全局变量</span>
        <span v-if="isEdit" class="fve__col-btn"></span>
      </div>
      <div
        v-for="(item, num) in paramList"
        v-show="isRowVisible(item)"
        :key="num"
        class="fve__row"
      >
        <el-input
          class="fve__key"
          size="mini"
          :disabled="!isEdit"
          v-model="item.variableKey"
          placeholder="参数名称，如 token"
          @input="notifyData"
          @pointerdown.stop.native
        />
        <el-input
          class="fve__value"
          size="mini"
          :disabled="!isEdit"
          v-model="item.variableValue"
          placeholder="值，支持 ${变量}"
          @input="notifyData"
          @pointerdown.stop.native
        />
        <div class="fve__global">
          <el-checkbox
            :disabled="!isEdit"
            v-model="item.global"
            @change="notifyData"
          >
            全局变量
          </el-checkbox>
        </div>
        <div v-if="isEdit" class="fve__btn-wrap">
          <button
            type="button"
            class="fve__remove"
            title="删除变量"
            @click="deleteValueItem(paramList, num)"
          >
            <i class="el-icon-delete"></i>
          </button>
        </div>
      </div>
    </div>
    <div v-else class="fve__empty">
      <i class="el-icon-collection-tag"></i>
      <span>暂未定义变量，可在后续参数中通过 ${变量名} 引用</span>
    </div>

    <button v-if="isEdit" type="button" class="fve__add" @click="addItem">
      <i class="el-icon-plus"></i>
      <span>添加变量</span>
    </button>
  </div>
</template>

<script>
export default {
  props: {
    data: Array,
    isEdit: Boolean,
    point: String,
  },
  data() {
    return {
      paramList: [],
      pointId: '',
    }
  },
  computed: {
    hasVisibleRows() {
      return (this.paramList || []).some((item) => this.isRowVisible(item))
    },
  },
  methods: {
    isRowVisible(item) {
      if (this.isEdit) {
        return true
      }
      if (!item) {
        return false
      }
      return !!(item.variableKey || item.variableValue || item.global)
    },
    normalizeItem(item) {
      if (!item) {
        return
      }
      const fields = ['variableKey', 'variableValue', 'global']
      fields.forEach((key) => {
        if (!Object.prototype.hasOwnProperty.call(item, key)) {
          this.$set(item, key, undefined)
        }
      })
    },
    addItem() {
      const item = {}
      this.normalizeItem(item)
      this.paramList.push(item)
      this.notifyData()
    },
    notifyData() {
      this.$emit('refreshVariable', {
        data: this.paramList,
        pointId: this.pointId,
      })
    },
    deleteValueItem(array, index) {
      array.splice(index, 1)
      if (array.length == 0) {
        const emptyItem = {}
        this.normalizeItem(emptyItem)
        array.push(emptyItem)
      }
      this.notifyData()
    },
  },
  created() {
    this.pointId = this.point
    if (this.data) {
      this.paramList = this.data
      this.paramList.forEach((item) => this.normalizeItem(item))
      return
    }
    const item = {}
    this.normalizeItem(item)
    this.paramList.push(item)
  },
}
</script>

<style lang="less" scoped>
.fve {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.fve ::v-deep .el-input__inner {
  height: 28px;
  line-height: 28px;
  font-size: 12px;
}

.fve__table {
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.fve__head {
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

.fve__col-key,
.fve__key {
  flex: 1 1 0;
  min-width: 0;
}

.fve__col-value,
.fve__value {
  flex: 1.3 1 0;
  min-width: 0;
}

.fve__col-global,
.fve__global {
  flex: 0 0 82px;
  width: 82px;
}

.fve__col-btn,
.fve__btn-wrap {
  flex: 0 0 26px;
  width: 26px;
}

.fve__row {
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

.fve__global {
  display: flex;
  align-items: center;
}

.fve__global ::v-deep .el-checkbox__label {
  padding-left: 5px;
  font-size: 12px;
  color: var(--wd-text-2);
}

.fve__remove {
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

.fve__empty {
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

.fve__add {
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

@media (max-width: 760px) {
  .fve__head {
    display: none;
  }

  .fve__row {
    flex-wrap: wrap;
  }

  .fve__col-key,
  .fve__key {
    flex: 1 1 100%;
    width: 100%;
  }

  .fve__col-value,
  .fve__value {
    flex: 1 1 140px;
    width: auto;
  }

  .fve__col-global,
  .fve__global {
    flex: 0 0 auto;
    width: auto;
  }
}
</style>
