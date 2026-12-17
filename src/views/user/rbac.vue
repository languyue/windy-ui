<template>
  <div class="page access-page">
    <page-header
      title="用户角色管理"
      description="管理组织架构、成员账号与角色资源权限，控制平台菜单和接口的访问范围"
    />

    <nav class="access-switch">
      <button
        v-for="tab in tabs"
        :key="tab.name"
        type="button"
        class="access-switch__item"
        :class="{ 'is-active': activeTab === tab.name }"
        @click="activeTab = tab.name"
      >
        <i :class="tab.icon"></i>
        <span class="access-switch__label">{{ tab.label }}</span>
        <span class="access-switch__desc">{{ tab.desc }}</span>
      </button>
    </nav>

    <div class="access-body">
      <group v-if="activeTab === 'group'" />
      <role v-else-if="activeTab === 'role'" />
      <resource v-else />
    </div>
  </div>
</template>
<script>
import pageHeader from '../../components/page-header.vue'
import group from './group.vue'
import role from './role.vue'
import resource from './resource.vue'
export default {
  components: {
    pageHeader,
    group,
    resource,
    role,
  },
  data() {
    return {
      activeTab: 'group',
      tabs: [
        {
          name: 'group',
          label: '组织管理',
          desc: '组织架构与成员',
          icon: 'el-icon-office-building',
        },
        {
          name: 'role',
          label: '角色管理',
          desc: '角色与资源授权',
          icon: 'el-icon-s-check',
        },
        {
          name: 'resource',
          label: '资源管理',
          desc: '菜单与接口资源',
          icon: 'el-icon-menu',
        },
      ],
    }
  },
}
</script>
<style lang="less" scoped>
.access-page {
  width: 100%;
}

/* 顶部模块切换：分段胶囊，替代原先固定高度的左侧选项卡 */
.access-switch {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  align-self: flex-start;
  gap: 4px;
  max-width: 100%;
  padding: 4px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.access-switch__item {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;

  i {
    font-size: 15px;
    color: var(--wd-text-3);
    transition: color 0.16s ease;
  }

  &:hover {
    color: var(--wd-text-1);
    background: var(--wd-overlay-hover);

    i {
      color: var(--wd-text-2);
    }
  }

  &.is-active {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);

    i {
      color: var(--wd-brand-hover);
    }

    .access-switch__desc {
      color: var(--wd-brand-hover);
      opacity: 0.75;
    }
  }
}

.access-switch__desc {
  padding-left: 8px;
  border-left: 1px solid var(--wd-border);
  font-size: 12px;
  font-weight: 400;
  color: var(--wd-text-3);
}

.access-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

@media (max-width: 960px) {
  .access-switch__desc {
    display: none;
  }
}
</style>
<style lang="less">
/* ---------------------------------------------------------------- 用户角色管理
   组织 / 角色 / 资源三个子页共用的零件样式，统一视觉语汇，
   颜色一律取自设计令牌，保证明暗主题一致。 */

/* 面板卡片 */
.access-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.access-panel__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-shrink: 0;
  gap: var(--wd-s4);
  padding: var(--wd-s4) var(--wd-s5);
  border-bottom: 1px solid var(--wd-border);
}

.access-panel__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.access-panel__sub {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.access-panel__body {
  flex: 1;
  min-height: 0;
}

/* 面板内表格：加描边与圆角，与卡片边界融合 */
.access-table {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}

.el-table.access-table::before {
  display: none;
}

/* 表格内的实体单元格：头像 / 图标 + 名称 + ID */
.access-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.access-cell__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  user-select: none;
}

.access-cell__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 14px;
}

.access-cell__main {
  min-width: 0;
  line-height: 1.35;
}

.access-cell__name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.access-cell__id {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

/* 表格 / 面板空状态 */
.access-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: var(--wd-s6) var(--wd-s5);
  line-height: 1.5;
}

.access-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 8px;
  border-radius: 50%;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 22px;
}

.access-empty__title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-2);
}

.access-empty__desc {
  margin: 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 表格操作列的删除按钮：悬浮变红 */
.el-button--text.access-danger-btn {
  color: var(--wd-brand-hover);
}

.el-button--text.access-danger-btn:hover,
.el-button--text.access-danger-btn:focus {
  color: var(--wd-danger);
}

/* 统一弹窗：标题栏与底部操作条加分隔线，正文留白更紧凑 */
.access-dialog {
  .el-dialog__header {
    padding: 18px 20px 14px;
    border-bottom: 1px solid var(--wd-border);
  }

  .el-dialog__body {
    padding: 16px 20px 8px;
  }

  .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--wd-border);
  }

  .el-form-item:last-child {
    margin-bottom: 0;
  }
}

.access-dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.access-dialog-footer .el-button + .el-button {
  margin-left: 0;
}

.access-dialog-footer__left {
  margin-right: auto;
  margin-left: 0 !important;
  padding: 0;
}

/* 绑定弹窗顶部：被授权对象信息卡 */
.access-target {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.access-target__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  text-transform: uppercase;

  &.is-org {
    border-radius: 10px;
  }
}

.access-target__main {
  flex: 1;
  min-width: 0;
  line-height: 1.4;
}

.access-target__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.access-target__id {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.access-target__tag {
  flex-shrink: 0;
  height: 20px;
  padding: 0 8px;
  border: 1px solid var(--wd-brand-ring);
  border-radius: 10px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  line-height: 18px;
}

/* 绑定弹窗里的选择区 */
.access-section {
  margin-top: 16px;
}

.access-section__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.access-section__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.access-section__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
}

.access-section__hint {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--wd-text-3);
}

/* 弹窗内可多选的列表（角色 / 资源共用） */
.access-pick {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 280px;
  padding-right: 4px;
  overflow-y: auto;
}

.access-pick__item.el-checkbox {
  display: flex;
  align-items: center;
  width: 100%;
  height: auto;
  margin: 0;
  padding: 9px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-overlay);
  line-height: 1.4;
  transition: border-color 0.16s ease, background 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
  }

  &.is-checked {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }

  .el-checkbox__input {
    flex-shrink: 0;
  }

  .el-checkbox__label {
    flex: 1;
    min-width: 0;
    padding-left: 10px;
    white-space: normal;
  }
}

.access-pick__body {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.access-pick__name {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.access-pick__desc {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-3);
}

.access-pick__empty {
  padding: 20px 0;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);
}
</style>
