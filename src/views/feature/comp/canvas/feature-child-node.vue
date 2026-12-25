<template>
  <div class="fcn" :class="meta.cls">
    <div class="fcn__head" @dblclick="onHeadDblClick($event)">
      <span v-if="isEdit" class="fcn__drag" title="拖拽排序">
        <i class="el-icon-rank"></i>
      </span>
      <span class="fcn__icon">
        <i :class="meta.icon"></i>
      </span>

      <div v-if="!editing" class="fcn__title">
        <span
          class="fcn__name"
          :title="data.name || '未命名节点'"
          @dblclick.stop="startEdit"
        >
          {{ data.name || '未命名节点' }}
        </span>
        <button
          v-if="isEdit"
          type="button"
          class="fcn__op fcn__title-op"
          title="编辑名称"
          @click.stop="startEdit"
        >
          <i class="el-icon-edit-outline"></i>
        </button>
        <span class="fcn__badge">{{ meta.label }}</span>
      </div>
      <div v-else class="fcn__title fcn__title--edit">
        <el-input
          size="mini"
          v-model="draftName"
          class="fcn__input"
          placeholder="输入节点名称"
          @pointerdown.stop.native
          @keyup.enter.native="saveEdit"
          @keyup.esc.native="cancelEdit"
        />
        <button
          type="button"
          class="fcn__op is-ok"
          title="保存名称"
          @click="saveEdit"
        >
          <i class="el-icon-check"></i>
        </button>
        <button type="button" class="fcn__op" title="取消" @click="cancelEdit">
          <i class="el-icon-close"></i>
        </button>
      </div>

      <div class="fcn__ops">
        <button
          type="button"
          class="fcn__op"
          title="复制节点"
          @click="copyNode"
        >
          <i class="el-icon-document-copy"></i>
        </button>
        <el-popconfirm
          v-if="isEdit"
          title="确认删除该执行点？"
          icon-color="var(--wd-danger)"
          @confirm="$emit('remove')"
        >
          <button
            slot="reference"
            type="button"
            class="fcn__op is-danger"
            title="删除节点"
          >
            <i class="el-icon-delete"></i>
          </button>
        </el-popconfirm>
        <button
          type="button"
          class="fcn__op"
          :title="active ? '收起' : '展开'"
          @click="active = !active"
        >
          <i :class="active ? 'el-icon-arrow-down' : 'el-icon-arrow-right'"></i>
        </button>
      </div>
    </div>

    <div v-show="active" class="fcn__body">
      <feature-template-panel
        :data="data"
        :isEdit="isEdit"
        :type="data.writeType || '1'"
        :case="caseId"
        @refreshData="$emit('refresh', $event)"
      />
    </div>
  </div>
</template>

<script>
import FeatureTemplatePanel from './feature-template-panel.vue'
import { getNodeMeta } from './node-meta'

export default {
  name: 'FeatureChildNode',
  props: {
    data: {
      type: Object,
      required: true,
    },
    isEdit: Boolean,
    case: String,
  },
  components: {
    FeatureTemplatePanel,
  },
  data() {
    return {
      active: true,
      editing: false,
      draftName: '',
      caseId: '',
    }
  },
  computed: {
    meta() {
      return getNodeMeta(this.data.executeType)
    },
  },
  watch: {
    case(val) {
      this.caseId = val
    },
  },
  methods: {
    onHeadDblClick(event) {
      const target = event && event.target
      if (!target || typeof target.closest !== 'function') {
        return
      }
      const interactive = target.closest(
        [
          '.fcn__name',
          '.fcn__title--edit',
          '.fcn__ops',
          '.fcn__drag',
          '.el-input',
          'button',
          'input',
          'textarea',
          'select',
          'a',
        ].join(',')
      )
      if (interactive) {
        return
      }
      this.active = !this.active
    },
    startEdit() {
      if (!this.isEdit) {
        return
      }
      this.draftName = this.data.name || ''
      this.editing = true
    },
    saveEdit() {
      this.data.name = this.draftName
      this.editing = false
      this.$emit('refresh', { data: this.data })
    },
    cancelEdit() {
      this.editing = false
    },
    copyNode() {
      localStorage.setItem('copyItem', JSON.stringify(this.data))
      this.$notify.success(
        `执行点[${this.data.description || this.data.name || ''}]已复制，可在画布右键、按 Ctrl+V 或点击「粘贴」放入画布`
      )
    },
  },
  created() {
    this.caseId = this.case
  },
}
</script>

<style lang="less" scoped>
.fcn {
  --fcn-accent: var(--wd-brand);
  --fcn-soft: var(--wd-brand-soft);

  &.is-purple {
    --fcn-accent: var(--wd-purple);
    --fcn-soft: var(--wd-purple-soft);
  }
  &.is-warning {
    --fcn-accent: var(--wd-warning);
    --fcn-soft: var(--wd-warning-soft);
  }
  &.is-cyan {
    --fcn-accent: var(--wd-brand-cyan);
    --fcn-soft: var(--wd-brand-cyan-soft);
  }
  &.is-info {
    --fcn-accent: var(--wd-info);
    --fcn-soft: var(--wd-info-soft);
  }

  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
  transition: border-color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }
}

.fcn__head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 4px 6px;
  background: var(--wd-surface-2);
  border-bottom: 1px solid var(--wd-border);
}

.fcn__drag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 22px;
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: grab;
  flex: none;

  &:hover {
    color: var(--wd-text-1);
  }

  &:active {
    cursor: grabbing;
  }
}

.fcn__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: var(--wd-radius-xs);
  background: var(--fcn-soft);
  color: var(--fcn-accent);
  font-size: 12px;
}

.fcn__title {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}

.fcn__title--edit {
  gap: 4px;
}

.fcn__name {
  max-width: 100%;
  color: var(--wd-text-1);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fcn__badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 15px;
  padding: 0 5px;
  border-radius: 8px;
  background: var(--fcn-soft);
  color: var(--fcn-accent);
  font-size: 9.5px;
  font-weight: 600;
  line-height: 1;
}

.fcn__input {
  flex: 1;
  min-width: 0;
  max-width: 200px;
}

.fcn__ops {
  display: flex;
  align-items: center;
  gap: 0;
  flex: none;
}

.fcn__op {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-3);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-surface-3);
  }

  &.is-ok {
    color: var(--wd-success);

    &:hover {
      color: var(--wd-success);
      background: var(--wd-success-soft);
    }
  }

  &.is-danger:hover {
    color: var(--wd-danger);
    background: var(--wd-danger-soft);
  }
}

.fcn__title-op {
  width: 18px;
  height: 18px;
  font-size: 11px;
}

.fcn__body {
  padding: 8px;
}
</style>
