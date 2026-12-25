<template>
  <div
    class="fae"
    @contextmenu.stop.prevent="onNodeContextmenu"
    @keydown="onNodeKeydown"
  >
    <div class="fae__panel">
      <div class="fae__top">
        <span class="fae__badge">ASYNC</span>
        <span class="fae__hint">分支内步骤异步执行，不阻塞主流程</span>
        <div class="fae__count">
          <span class="fae__count-label">异步运行最长时间</span>
          <el-input-number
            v-model="condition"
            size="mini"
            class="fae__count-input"
            :disabled="!isEdit"
            :min="5"
            controls-position="right"
            @input="notifyData"
            @pointerdown.stop.native
          />
          <span class="fae__count-unit">秒</span>
        </div>
      </div>
    </div>

    <div class="fae__branch">
      <span class="fae__brace">{</span>
      <div class="fae__drop">
        <div v-if="isEdit && !points.length" class="fae__drop-hint">
          <i class="el-icon-plus"></i>
          <span>拖拽组件到异步分支内</span>
        </div>
        <draggable
          class="fae__list"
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
      <span class="fae__brace">}</span>
    </div>
  </div>
</template>

<script>
import draggable from 'vuedraggable'
import FeatureChildNode from './feature-child-node.vue'
import NodePasteMixin from './node-paste-mixin'

export default {
  name: 'FeatureAsyncEditor',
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
  },
  created() {
    this.caseId = this.case
    this.executeData = this.data
    if (this.data.method) {
      this.condition = this.data.method
    }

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

.fae__panel {
  padding: 8px 10px;
  border: 1px solid var(--wd-info-border);
  border-left: 3px solid var(--wd-info);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.fae__top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.fae__badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--wd-info-soft);
  color: var(--wd-info);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
}

.fae__hint {
  color: var(--wd-text-3);
  font-size: 11.5px;
}

.fae__count {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.fae__count-label {
  color: var(--wd-text-2);
  font-size: 12px;
  font-weight: 500;
}

.fae__count-input {
  width: 96px;
}

.fae__count-unit {
  color: var(--wd-text-3);
  font-size: 11.5px;
}

.fae__branch {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.fae__brace {
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  padding-left: 2px;
}

.fae__drop {
  position: relative;
  padding-left: 8px;
  border-left: 2px dashed var(--wd-border-strong);
  margin-left: 4px;
}

.fae__drop-hint {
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

.fae__list {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 56px;
}
</style>
