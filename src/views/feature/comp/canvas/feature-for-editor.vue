<template>
  <div
    class="ffe"
    @contextmenu.stop.prevent="onNodeContextmenu"
    @keydown="onNodeKeydown"
  >
    <div class="ffe__panel">
      <div class="ffe__top">
        <span class="ffe__badge">FOR</span>
        <span class="ffe__hint">循环执行分支内步骤</span>
        <div class="ffe__count">
          <span class="ffe__count-label">循环次数</span>
          <el-input-number
            v-model="condition"
            size="mini"
            class="ffe__count-input"
            :min="1"
            :disabled="!isEdit"
            controls-position="right"
            @input="notifyData"
            @pointerdown.stop.native
          />
          <span class="ffe__count-unit">次</span>
        </div>
      </div>
    </div>

    <div class="ffe__branch">
      <span class="ffe__brace">{</span>
      <div class="ffe__drop">
        <div
          v-if="isEdit && !forFeatures.length"
          class="ffe__drop-hint"
        >
          <i class="el-icon-plus"></i>
          <span>拖拽组件到循环体内</span>
        </div>
        <draggable
          class="ffe__list"
          v-model="forFeatures"
          :animation="120"
          :group="{ name: 'api', pull: false, put: true }"
          :disabled="!isEdit"
          handle=".fcn__drag"
          ghost-class="fcn-ghost"
          @add="addFeature"
        >
          <feature-child-node
            v-for="(executePoint, index) in forFeatures"
            :key="executePoint.randomId || index"
            :data="executePoint"
            :isEdit="isEdit"
            :case="caseId"
            @refresh="refreshValue"
            @remove="deleteExecutePoint(index)"
          />
        </draggable>
      </div>
      <span class="ffe__brace">}</span>
    </div>
  </div>
</template>

<script>
import draggable from 'vuedraggable'
import FeatureChildNode from './feature-child-node.vue'
import NodePasteMixin from './node-paste-mixin'

export default {
  name: 'FeatureForEditor',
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
      forData: {},
      forFeatures: [],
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
      return this.forFeatures
    },
    addFeature(e) {
      let index = e.newIndex
      let currentElement = this.forFeatures[index]
      if (!currentElement) {
        return
      }
      if (
        currentElement.executeType == 2 ||
        currentElement.executeType == 3 ||
        currentElement.executeType == 7
      ) {
        this.$notify.warning('不支持嵌套if、for、异步组件')
        this.forFeatures.splice(index, 1)
        this.notifyData()
        return
      }
      if (!this.forFeatures[index].randomId) {
        this.$set(
          this.forFeatures[index],
          'randomId',
          this.$utils.randomString(20)
        )
        this.$set(this.forFeatures[index], 'writeType', '1')
        this.$set(this.forFeatures[index], 'sortOrder', e.newIndex)
      }
      this.notifyData()
    },
    notifyData() {
      this.refreshValue()
    },
    refreshValue(update) {
      let points = []
      this.forFeatures.forEach((e) => {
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
          featureId: e.featureId || this.forData.featureId,
          pointId: e.pointId,
          templateId: e.templateId,
          description: e.description,
          randomId: e.randomId,
          compareDefine: e.compareDefine,
          variableDefine: e.variableDefine,
          executeType: e.executeType,
        }
        points.push(point)
      })

      let data = JSON.parse(JSON.stringify(this.forData))
      data.method = this.condition
      data.executePoints = JSON.parse(JSON.stringify(points))
      this.$emit('refreshData', {
        data: data,
      })
    },
    deleteExecutePoint(index) {
      this.forFeatures.splice(index, 1)
      this.refreshValue()
    },
  },
  created() {
    this.caseId = this.case
    this.forData = this.data
    const loopCount = Number(this.data.method)
    if (this.data.method && !isNaN(loopCount) && loopCount > 0) {
      this.condition = loopCount
    } else {
      this.condition = 1
      this.$nextTick(() => {
        this.notifyData()
      })
    }

    this.forFeatures = []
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
        this.forFeatures.push(item)
      })
    }
  },
}
</script>

<style lang="less" scoped>
.ffe {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.ffe ::v-deep .el-input__inner {
  height: 28px;
  line-height: 28px;
  font-size: 12px;
}

.ffe__panel {
  padding: 8px 10px;
  border: 1px solid var(--wd-purple-border);
  border-left: 3px solid var(--wd-purple);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.ffe__top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ffe__badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--wd-purple-soft);
  color: var(--wd-purple);
  font-family: var(--wd-font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
}

.ffe__hint {
  color: var(--wd-text-3);
  font-size: 11.5px;
}

.ffe__count {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ffe__count-label {
  color: var(--wd-text-2);
  font-size: 12px;
  font-weight: 500;
}

.ffe__count-input {
  width: 96px;
}

.ffe__count-unit {
  color: var(--wd-text-3);
  font-size: 11.5px;
}

.ffe__branch {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ffe__brace {
  color: var(--wd-text-3);
  font-family: var(--wd-font-mono);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  padding-left: 2px;
}

.ffe__drop {
  position: relative;
  padding-left: 8px;
  border-left: 2px dashed var(--wd-border-strong);
  margin-left: 4px;
}

.ffe__drop-hint {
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

.ffe__list {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 56px;
}
</style>
