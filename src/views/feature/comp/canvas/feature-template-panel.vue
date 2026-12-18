<template>
  <div class="ftp">
    <div class="ftp__tabs" role="tablist">
      <button
        type="button"
        class="ftp__tab"
        :class="{ 'is-active': writeType == '1' }"
        @click="switchType('1')"
      >
        <i class="el-icon-s-operation"></i>
        <span>参数</span>
        <span v-if="paramCount" class="ftp__tab-count">{{ paramCount }}</span>
      </button>
      <button
        type="button"
        class="ftp__tab"
        :class="{ 'is-active': writeType == '2' }"
        @click="switchType('2')"
      >
        <i class="el-icon-circle-check"></i>
        <span>断言</span>
        <span v-if="assertCount" class="ftp__tab-count">{{ assertCount }}</span>
      </button>
      <button
        type="button"
        class="ftp__tab"
        :class="{ 'is-active': writeType == '3' }"
        @click="switchType('3')"
      >
        <i class="el-icon-collection-tag"></i>
        <span>变量</span>
        <span v-if="variableCount" class="ftp__tab-count">
          {{ variableCount }}
        </span>
      </button>
    </div>

    <div class="ftp__body">
      <div v-if="mountedTabs['1']" v-show="writeType == '1'">
        <div v-if="paramCount" class="ftp__params">
          <div
            v-for="(item, index) in executePoint.params"
            :key="(item.paramKey || '') + '-' + index"
            class="ftp__param-row"
          >
            <div class="ftp__param-key">
              <span class="ftp__param-name" :title="item.paramKey">
                {{ item.paramKey || '-' }}
              </span>
              <span v-if="item.type" class="ftp__param-type">
                {{ item.type }}
              </span>
            </div>
            <div class="ftp__param-value">
              <FeatureParamEditor
                :point="executePoint.pointId"
                :feature="item"
                :case="caseId"
                :isEdit="isEdit"
                @refreshData="refreshValue($event, index)"
              />
            </div>
          </div>
        </div>
        <div v-else class="ftp__empty">
          <i class="el-icon-tickets"></i>
          <span>该节点暂无参数</span>
        </div>
      </div>

      <div v-if="mountedTabs['2']" v-show="writeType == '2'">
        <FeatureAssertEditor
          :isEdit="isEdit"
          :point="executePoint.pointId"
          :data="executePoint.compareDefine"
          @refreshCompare="refreshCompare"
        />
      </div>

      <div v-if="mountedTabs['3']" v-show="writeType == '3'">
        <FeatureVariableEditor
          :isEdit="isEdit"
          :point="executePoint.pointId"
          :data="executePoint.variableDefine"
          @refreshVariable="refreshVariable"
        />
      </div>
    </div>
  </div>
</template>

<script>
import FeatureParamEditor from './feature-param-editor.vue'
import FeatureAssertEditor from './feature-assert-editor.vue'
import FeatureVariableEditor from './feature-variable-editor.vue'

export default {
  props: {
    data: Object,
    isEdit: Boolean,
    type: String,
    case: String,
  },
  components: {
    FeatureParamEditor,
    FeatureAssertEditor,
    FeatureVariableEditor,
  },
  watch: {
    data(val) {
      this.executePoint = val
    },
    type(val) {
      this.writeType = val || '1'
      this.ensureTabMounted(this.writeType)
    },
    case(val) {
      this.caseId = val
    },
  },
  data() {
    return {
      executePoint: {},
      writeType: '1',
      caseId: '',
      mountedTabs: {
        '1': true,
      },
    }
  },
  computed: {
    paramCount() {
      return (this.executePoint.params || []).length
    },
    assertCount() {
      return (this.executePoint.compareDefine || []).filter(
        (item) =>
          item &&
          (item.compareKey || item.operator || item.expectValue || item.propertyKey)
      ).length
    },
    variableCount() {
      return (this.executePoint.variableDefine || []).filter(
        (item) => item && (item.variableKey || item.variableValue)
      ).length
    },
  },
  methods: {
    ensureTabMounted(type) {
      if (!this.mountedTabs[type]) {
        this.$set(this.mountedTabs, type, true)
      }
    },
    switchType(type) {
      this.writeType = type
      this.ensureTabMounted(type)
    },
    refreshValue(update, index) {
      const params = this.executePoint.params || []
      const target = params[index]
      if (target) {
        this.$set(target, 'value', update.item.value)
      } else {
        params.forEach((p) => {
          if (update.item.paramKey == p.paramKey) {
            this.$set(p, 'value', update.item.value)
          }
        })
      }

      this.$emit('refreshData', {
        data: this.executePoint,
      })
    },
    refreshCompare(update) {
      this.$set(this.executePoint, 'compareDefine', update.data)
      this.$emit('refreshData', {
        data: this.executePoint,
      })
    },
    refreshVariable(update) {
      this.$set(this.executePoint, 'variableDefine', update.data)
      this.$emit('refreshData', {
        data: this.executePoint,
      })
    },
  },
  created() {
    this.caseId = this.case
    this.executePoint = this.data
    this.writeType = this.type || '1'
    this.ensureTabMounted(this.writeType)
  },
}
</script>

<style lang="less" scoped>
.ftp {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.ftp__tabs {
  display: inline-flex;
  align-self: flex-start;
  padding: 2px;
  border-radius: 7px;
  background: var(--wd-surface-3);
  gap: 2px;
}

.ftp__tab {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 10px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.16s ease;

  i {
    font-size: 11.5px;
  }

  &:hover {
    color: var(--wd-text-1);
  }

  &.is-active {
    color: var(--wd-brand-hover);
    background: var(--wd-surface);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
  }

  &.is-active .ftp__tab-count {
    color: var(--wd-brand-hover);
    background: var(--wd-brand-soft);
  }
}

.ftp__tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 7px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 9.5px;
  font-weight: 600;
}

.ftp__body {
  min-width: 0;
}

.ftp__params {
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.ftp__param-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 10px;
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

.ftp__param-key {
  flex: 0 0 148px;
  max-width: 148px;
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 6px;
  min-width: 0;
  padding-top: 5px;
}

.ftp__param-name {
  max-width: 104px;
  color: var(--wd-text-1);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ftp__param-type {
  display: inline-flex;
  align-items: center;
  height: 15px;
  padding: 0 4px;
  border-radius: 3px;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 9.5px;
  line-height: 1;
}

.ftp__param-value {
  flex: 1;
  min-width: 0;
}

.ftp__empty {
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

@media (max-width: 760px) {
  .ftp__param-row {
    flex-direction: column;
    gap: 4px;
  }

  .ftp__param-key {
    flex: none;
    max-width: 100%;
    padding-top: 0;
  }

  .ftp__param-name {
    max-width: 100%;
  }
}
</style>
