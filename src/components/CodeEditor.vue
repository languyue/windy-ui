<template>
  <div class="edit-content">
    <codemirror
      ref="codemirror"
      v-model="content"
      :options="options"
    ></codemirror>
  </div>
</template>

<script>
import { codemirror } from 'vue-codemirror'
import '../lib/cm-setting'
export default {
  components: {
    codemirror,
  },
  props: {
    // 编辑器中呈现的内容
    codes: {
      type: String,
    },
    language: {
      type: String,
      default: 'application/json',
    },
    readonly: {
      type: Boolean,
      default: function () {
        return false
      },
    },
  },
  watch: {
    codes: {
      immediate: true,
      handler(val) {
        let next = val || ''
        if (next !== this.content) {
          this.content = next
        }
      },
    },
    content: {
      handler(n) {
        this.$emit('change', n)
      },
    },
    readonly: {
      handler(val) {
        this.$set(this.options, 'readOnly', val)
        this.refreshEditor()
      },
    },
  },
  data() {
    return {
      content: '',
      options: {
        line: true,
        theme: 'default', // 主题样式由下方 CSS 按主题令牌接管
        tabSize: 4, // 制表符的宽度
        readOnly: this.readonly, // 只读
        lineNumbers: true, // 是否显示行号
        styleActiveLine: true, // 高亮选中行
        mode: this.language,
      },
    }
  },
  methods: {
    getValue() {
      return this.content
    },
    refreshEditor() {
      this.$nextTick(() => {
        if (this.$refs.codemirror) {
          this.$refs.codemirror.codemirror.focus()
          this.$refs.codemirror.codemirror.refresh()
        }
      })
    },
  },
}
</script>
<style lang="less" scoped>
.edit-content {
  position: relative;
  background: var(--wd-surface-2);

  ::v-deep .CodeMirror {
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
    font-family: var(--wd-font-mono);
    font-size: 12.5px;
    line-height: 1.65;
    text-shadow: none;
  }

  ::v-deep .CodeMirror-gutters {
    border-right: 1px solid var(--wd-border);
    background: var(--wd-surface-2);
  }

  ::v-deep .CodeMirror-linenumber {
    color: var(--wd-text-3);
    font-size: 11.5px;
  }

  ::v-deep .CodeMirror-cursor {
    border-left-color: var(--wd-text-1);
  }

  ::v-deep .CodeMirror-selected,
  ::v-deep .CodeMirror-focused .CodeMirror-selected {
    background: var(--wd-selection);
  }

  ::v-deep .CodeMirror-line::selection,
  ::v-deep .CodeMirror-line > span::selection,
  ::v-deep .CodeMirror-line > span > span::selection {
    background: var(--wd-selection);
  }

  ::v-deep .CodeMirror-activeline-background {
    background: var(--wd-overlay);
  }

  ::v-deep .CodeMirror-matchingbracket {
    color: var(--wd-brand-hover) !important;
    text-decoration: underline;
  }

  /* 语法高亮：跟随主题令牌，亮色/暗色主题下保持一致的可读性 */
  ::v-deep .CodeMirror .cm-keyword {
    color: var(--wd-brand-hover);
  }

  ::v-deep .CodeMirror .cm-atom,
  ::v-deep .CodeMirror .cm-number {
    color: var(--wd-warning);
  }

  ::v-deep .CodeMirror .cm-def,
  ::v-deep .CodeMirror .cm-variable {
    color: var(--wd-text-1);
  }

  ::v-deep .CodeMirror .cm-variable-2,
  ::v-deep .CodeMirror .cm-variable-3,
  ::v-deep .CodeMirror .cm-type,
  ::v-deep .CodeMirror .cm-property {
    color: var(--wd-brand-cyan);
  }

  ::v-deep .CodeMirror .cm-operator,
  ::v-deep .CodeMirror .cm-bracket {
    color: var(--wd-text-2);
  }

  ::v-deep .CodeMirror .cm-string,
  ::v-deep .CodeMirror .cm-string-2 {
    color: var(--wd-success);
  }

  ::v-deep .CodeMirror .cm-comment {
    color: var(--wd-text-3);
    font-style: italic;
  }

  ::v-deep .CodeMirror .cm-builtin {
    color: var(--wd-purple);
  }

  ::v-deep .CodeMirror .cm-meta,
  ::v-deep .CodeMirror .cm-qualifier {
    color: var(--wd-text-3);
  }

  ::v-deep .CodeMirror .cm-error {
    color: var(--wd-danger);
  }
}
</style>
