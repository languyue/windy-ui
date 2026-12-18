<template>
  <div class="ftp-tool">
    <FeatureFor
      v-if="executePoint.executeType == 2"
      :data="executePoint"
      :isEdit="isEdit"
      :case="caseId"
      @refreshData="refreshValue"
    />

    <FeatureIf
      v-else-if="executePoint.executeType == 3"
      :data="executePoint"
      :isEdit="isEdit"
      :case="caseId"
      @refreshData="refreshValue"
    />

    <div v-else-if="executePoint.executeType == 6" class="ftp-tool__script">
      <div class="ftp-tool__script-bar">
        <el-checkbox
          size="mini"
          :disabled="!isEdit"
          @change="selectCheck"
          v-model="coverGlobal"
        >
          覆盖全局变量
        </el-checkbox>
        <span class="ftp-tool__script-tip">
          <i class="el-icon-info"></i>
          支持 JavaScript（ES5）脚本
        </span>
      </div>
      <div class="ftp-tool__editor">
        <codeeditor
          :codes="executePoint.service"
          @change="dataChange"
          language="javascript"
          :readonly="!isEdit"
        />
      </div>
    </div>

    <FeatureAsync
      v-else-if="executePoint.executeType == 7"
      :data="executePoint"
      :isEdit="isEdit"
      :case="caseId"
      @refreshData="refreshValue"
    />
  </div>
</template>

<script>
import FeatureFor from './feature-for-editor.vue'
import FeatureIf from './feature-if-editor.vue'
import FeatureAsync from './feature-async-editor.vue'
import codeeditor from '@/components/CodeEditor.vue'

export default {
  name: 'FeatureToolPanel',
  props: {
    data: {
      type: Object,
      required: true,
    },
    isEdit: Boolean,
    case: String,
  },
  components: {
    FeatureFor,
    FeatureIf,
    FeatureAsync,
    codeeditor,
  },
  watch: {
    data(val) {
      this.executePoint = val
      this.syncScriptConfig()
    },
  },
  data() {
    return {
      executePoint: {},
      writeType: '',
      coverGlobal: false,
      caseId: '',
    }
  },
  methods: {
    syncScriptConfig() {
      if (
        this.executePoint &&
        this.executePoint.executeType == 6 &&
        this.executePoint.method
      ) {
        try {
          const config = JSON.parse(this.executePoint.method)
          this.coverGlobal = !!(config && config.global)
        } catch (e) {
          this.coverGlobal = false
        }
      }
    },
    selectCheck() {
      this.$set(
        this.executePoint,
        'method',
        JSON.stringify({ global: this.coverGlobal })
      )
      this.$emit('refreshData', {
        data: this.executePoint,
      })
    },
    dataChange(info) {
      this.$set(this.executePoint, 'service', info)
      this.$set(
        this.executePoint,
        'method',
        JSON.stringify({ global: this.coverGlobal })
      )
      this.$emit('refreshData', {
        data: this.executePoint,
      })
    },
    refreshValue(update) {
      this.$emit('refreshData', update)
    },
  },
  created() {
    this.caseId = this.case
    this.executePoint = this.data
    this.syncScriptConfig()
  },
}
</script>

<style lang="less" scoped>
.ftp-tool {
  min-width: 0;
}

.ftp-tool__script {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.ftp-tool__script-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 5px 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.ftp-tool__script-bar ::v-deep .el-checkbox__label {
  padding-left: 5px;
  font-size: 12px;
  color: var(--wd-text-2);
}

.ftp-tool__script-tip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--wd-text-3);
  font-size: 11px;

  i {
    font-size: 11px;
  }
}

.ftp-tool__editor {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}

.ftp-tool__editor ::v-deep .CodeMirror {
  height: 220px;
  border: none;
  background: var(--wd-surface);
  color: var(--wd-text-1);
  font-family: var(--wd-font-mono);
  font-size: 12px;
  line-height: 1.55;
}

.ftp-tool__editor ::v-deep .CodeMirror-gutters {
  background: var(--wd-surface);
  border-right: 1px solid var(--wd-border);
}

.ftp-tool__editor ::v-deep .CodeMirror-linenumber {
  color: var(--wd-text-3);
}

.ftp-tool__editor ::v-deep .CodeMirror-cursor {
  border-left-color: var(--wd-text-1);
}

.ftp-tool__editor ::v-deep .CodeMirror-activeline-background {
  background: var(--wd-overlay);
}
</style>
