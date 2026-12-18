<template>
  <div class="fgp">
    <!-- 侧边抽屉：非模态，打开时仍可操作页面；内容区为自定义头部 + 滚动体 -->
    <el-drawer
      class="feature-guide-drawer"
      :visible="visible && !floating"
      :with-header="false"
      :modal="false"
      :wrapper-closable="false"
      :close-on-press-escape="false"
      :append-to-body="true"
      size="460px"
    >
      <div class="fgp-panel fgp-panel--drawer">
        <div class="fgp-panel__head">
          <div class="fgp-panel__title">
            <i class="el-icon-reading"></i>
            <span class="fgp-panel__name">用例编排说明</span>
          </div>
          <div class="fgp-panel__actions">
            <button
              type="button"
              class="fgp-icon-btn"
              title="切换为可拖拽浮窗"
              @click="toFloating"
            >
              <i class="el-icon-rank"></i>
            </button>
            <button
              type="button"
              class="fgp-icon-btn"
              title="关闭"
              @click="close"
            >
              <i class="el-icon-close"></i>
            </button>
          </div>
        </div>
        <div class="fgp-panel__body">
          <feature-guide-content />
        </div>
        <div class="fgp-panel__foot">
          <i class="el-icon-rank"></i>
          <span>点击右上角拖拽图标，可将说明变为浮窗拖到组件旁对照填写</span>
        </div>
      </div>
    </el-drawer>

    <!-- 可拖拽浮窗：固定在视口内，按住标题栏拖动 -->
    <transition name="fgp-float">
      <div
        v-if="visible && floating"
        ref="floatPanel"
        class="fgp-float"
        :class="{ 'is-dragging': dragging }"
        :style="floatStyle"
      >
        <div class="fgp-panel fgp-panel--float">
          <div class="fgp-panel__head" @mousedown="startDrag">
            <div class="fgp-panel__title">
              <i class="el-icon-rank fgp-panel__grip"></i>
              <span class="fgp-panel__name">用例编排说明</span>
              <span class="fgp-panel__drag-tip">按住标题栏拖动</span>
            </div>
            <div class="fgp-panel__actions">
              <button
                type="button"
                class="fgp-icon-btn"
                title="还原为侧边抽屉"
                @mousedown.stop
                @click="toDrawer"
              >
                <i class="el-icon-document"></i>
              </button>
              <button
                type="button"
                class="fgp-icon-btn"
                title="关闭"
                @mousedown.stop
                @click="close"
              >
                <i class="el-icon-close"></i>
              </button>
            </div>
          </div>
          <div class="fgp-panel__body">
            <feature-guide-content />
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script>
import { PopupManager } from 'element-ui/lib/utils/popup'
import FeatureGuideContent from './feature-guide-content.vue'

const MIN_MARGIN = 8
const DEFAULT_TOP = 72
const DEFAULT_RIGHT = 24

export default {
  name: 'FeatureGuidePanel',
  components: {
    FeatureGuideContent,
  },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      floating: false,
      dragging: false,
      position: {
        left: null,
        top: null,
      },
      dragState: null,
      floatZIndex: 2500,
    }
  },
  computed: {
    floatStyle() {
      const style = {
        zIndex: this.floatZIndex,
      }
      if (this.position.left != null) {
        style.left = this.position.left + 'px'
      } else {
        style.right = DEFAULT_RIGHT + 'px'
      }
      style.top =
        (this.position.top != null ? this.position.top : DEFAULT_TOP) + 'px'
      return style
    },
  },
  watch: {
    visible(val) {
      if (!val) {
        this.resetDrag()
        this.floating = false
      }
    },
  },
  mounted() {
    window.addEventListener('resize', this.handleResize)
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.handleResize)
    this.resetDrag()
  },
  methods: {
    toFloating() {
      this.floatZIndex = PopupManager.nextZIndex()
      this.floating = true
      this.$nextTick(() => {
        const el = this.$refs.floatPanel
        if (!el) {
          return
        }
        const rect = el.getBoundingClientRect()
        this.position = this.clampPosition(rect.left, rect.top, el)
      })
    },
    toDrawer() {
      this.resetDrag()
      this.floating = false
    },
    close() {
      this.resetDrag()
      this.floating = false
      this.$emit('update:visible', false)
    },
    startDrag(event) {
      if (event.button !== 0) {
        return
      }
      const target = event.target
      if (
        target &&
        typeof target.closest === 'function' &&
        target.closest('.fgp-icon-btn')
      ) {
        return
      }
      const el = this.$refs.floatPanel
      if (!el) {
        return
      }
      const rect = el.getBoundingClientRect()
      this.dragState = {
        startX: event.clientX,
        startY: event.clientY,
        originLeft: rect.left,
        originTop: rect.top,
      }
      this.dragging = true
      document.addEventListener('mousemove', this.onDragMove)
      document.addEventListener('mouseup', this.resetDrag)
      event.preventDefault()
    },
    onDragMove(event) {
      if (!this.dragging || !this.dragState) {
        return
      }
      const el = this.$refs.floatPanel
      const left =
        this.dragState.originLeft + (event.clientX - this.dragState.startX)
      const top =
        this.dragState.originTop + (event.clientY - this.dragState.startY)
      this.position = this.clampPosition(left, top, el)
    },
    resetDrag() {
      this.dragging = false
      this.dragState = null
      document.removeEventListener('mousemove', this.onDragMove)
      document.removeEventListener('mouseup', this.resetDrag)
    },
    handleResize() {
      if (!this.floating) {
        return
      }
      const el = this.$refs.floatPanel
      if (!el) {
        return
      }
      const rect = el.getBoundingClientRect()
      this.position = this.clampPosition(rect.left, rect.top, el)
    },
    clampPosition(left, top, el) {
      const vw = window.innerWidth || 1024
      const vh = window.innerHeight || 768
      const width = el ? el.offsetWidth : 420
      const height = el ? el.offsetHeight : 570
      const usableHeight = Math.min(height, vh - MIN_MARGIN * 2)
      const maxLeft = Math.max(MIN_MARGIN, vw - width - MIN_MARGIN)
      const maxTop = Math.max(MIN_MARGIN, vh - usableHeight - MIN_MARGIN)
      return {
        left: Math.round(Math.min(Math.max(left, MIN_MARGIN), maxLeft)),
        top: Math.round(Math.min(Math.max(top, MIN_MARGIN), maxTop)),
      }
    },
  },
}
</script>

<style lang="less" scoped>
/* 面板根节点不参与画布 flex 布局，避免撑出额外间距 */
.fgp {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
}

/* 非模态抽屉：抽屉根节点挂到 body，需要放开抽屉外的点击穿透 */
.feature-guide-drawer {
  pointer-events: none;

  ::v-deep .el-drawer__container {
    pointer-events: none;
  }

  ::v-deep .el-drawer {
    pointer-events: auto;
    max-width: 100vw;
    background: var(--wd-surface);
    border-left: 1px solid var(--wd-border-strong);
    box-shadow: var(--wd-shadow-pop);
  }

  ::v-deep .el-drawer__body {
    display: flex;
    padding: 0;
    overflow: hidden;
  }
}

.fgp-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--wd-surface);
  color: var(--wd-text-1);
}

.fgp-panel--drawer {
  flex: 1;
  height: 100%;
}

.fgp-panel--float {
  width: 100%;
  height: 100%;
}

.fgp-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
  gap: 10px;
  height: 50px;
  padding: 0 10px 0 16px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-surface);
}

.fgp-panel__title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--wd-text-1);
  font-size: 14px;
  font-weight: 600;

  > i {
    flex: none;
    color: var(--wd-brand-hover);
    font-size: 16px;
  }
}

.fgp-panel__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fgp-panel__drag-tip {
  flex: none;
  padding: 2px 6px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: 4px;
  color: var(--wd-text-3);
  font-size: 10.5px;
  font-weight: 400;
  line-height: 1.2;
  white-space: nowrap;
}

.fgp-panel__actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 4px;
}

.fgp-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 14px;
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease,
    border-color 0.16s ease;

  &:hover {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &:focus {
    outline: none;
    border-color: var(--wd-brand-ring);
  }

  &:active {
    background: var(--wd-surface-3);
  }
}

.fgp-panel__body {
  flex: 1;
  min-height: 0;
  padding: 14px 16px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.fgp-panel__foot {
  display: flex;
  align-items: center;
  flex: none;
  gap: 6px;
  padding: 9px 16px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 11.5px;
  line-height: 1.5;

  i {
    flex: none;
    color: var(--wd-brand-hover);
    font-size: 12px;
  }
}

.fgp-float {
  position: fixed;
  width: 420px;
  height: 570px;
  max-width: calc(100vw - 16px);
  max-height: calc(100vh - 16px);
  border: 1px solid var(--wd-border-strong);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow-pop);
  overflow: hidden;
}

.fgp-float .fgp-panel__head {
  cursor: grab;
  user-select: none;
}

.fgp-float.is-dragging {
  .fgp-panel__head {
    cursor: grabbing;
  }

  .fgp-panel__body {
    pointer-events: none;
    user-select: none;
  }
}

.fgp-float-enter-active,
.fgp-float-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.fgp-float-enter,
.fgp-float-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 520px) {
  .fgp-float {
    width: calc(100vw - 16px);
    height: calc(100vh - 16px);
  }
}
</style>
