<template>
  <div class="space-switcher">
    <header class="space-switcher__head">
      <span class="space-switcher__title">
        <span>空间管理</span>
        <span v-if="tableData.length" class="space-switcher__count">{{
          tableData.length
        }}</span>
      </span>
      <span class="space-switcher__hint">
        切换空间后，需求、缺陷与迭代将展示所选空间的数据
      </span>
    </header>

    <div v-if="showSearch" class="space-switcher__search">
      <el-input
        v-model="keyword"
        size="small"
        prefix-icon="el-icon-search"
        clearable
        placeholder="搜索空间名称或描述"
      />
    </div>

    <div v-loading="loading" class="space-switcher__body">
      <ul v-if="filteredSpaces.length" class="space-list">
        <li
          v-for="item in filteredSpaces"
          :key="item.spaceId"
          class="space-item"
          :class="{
            'is-current': isCurrent(item),
            'is-switchable': !isCurrent(item),
          }"
          :tabindex="isCurrent(item) ? -1 : 0"
          @click="switchSpace(item)"
          @keydown.enter.self="switchSpace(item)"
        >
          <span class="space-item__avatar">{{ initialOf(item) }}</span>
          <span class="space-item__main">
            <span class="space-item__name-row">
              <span class="space-item__name" :title="spaceNameOf(item)">{{
                spaceNameOf(item)
              }}</span>
              <span v-if="isCurrent(item)" class="space-item__current">
                <i class="el-icon-check"></i>
                <span>当前空间</span>
              </span>
            </span>
            <span class="space-item__desc" :title="item.description || ''">{{
              item.description || '暂无描述'
            }}</span>
            <span v-if="item.createTime" class="space-item__meta"
              >创建于 {{ item.createTime | dayFormat }}</span
            >
            <span
              v-if="!isCurrent(item) || item.admin"
              class="space-item__actions"
            >
              <button
                v-if="!isCurrent(item)"
                type="button"
                class="space-item__btn is-primary"
                @click.stop="switchSpace(item)"
              >
                <span>切换到此空间</span>
                <i class="el-icon-right"></i>
              </button>
              <button
                v-if="item.admin"
                type="button"
                class="space-item__btn"
                @click.stop="startEdit(item)"
              >
                <i class="el-icon-edit-outline"></i>
                <span>编辑</span>
              </button>
              <button
                v-if="item.admin && !isCurrent(item)"
                type="button"
                class="space-item__btn is-danger"
                @click.stop="startDelete(item)"
              >
                <i class="el-icon-delete"></i>
                <span>删除</span>
              </button>
            </span>
          </span>
        </li>
      </ul>
      <div v-else class="space-empty">
        <i class="el-icon-folder-opened"></i>
        <p v-if="keyword">没有找到匹配“{{ keyword }}”的空间</p>
        <p v-else>还没有空间，点击下方“新建空间”创建第一个空间</p>
      </div>
    </div>

    <footer class="space-switcher__foot">
      <button type="button" class="space-switcher__create" @click="showSpace">
        <i class="el-icon-plus"></i>
        <span>新建空间</span>
      </button>
    </footer>

    <el-dialog
      :visible.sync="showSpaceDialog"
      width="480px"
      custom-class="space-form-dialog"
      :append-to-body="true"
      :close-on-click-modal="false"
      @closed="resetForm"
    >
      <template slot="title">
        <div class="space-form-dialog__head">
          <span class="space-form-dialog__title">{{ spaceTitle }}</span>
          <span class="space-form-dialog__desc">{{
            edit
              ? '修改空间名称和描述，保存后所有成员都会看到最新信息'
              : '创建一个新的工作空间，用于组织需求、缺陷与迭代'
          }}</span>
        </div>
      </template>
      <el-form
        ref="spaceForm"
        :model="spaceForm"
        :rules="SpaceRules"
        label-position="top"
        size="medium"
        @submit.native.prevent="submitForm"
      >
        <el-form-item label="空间名称" prop="spaceName">
          <el-input
            v-model="spaceForm.spaceName"
            placeholder="请输入空间名称，例如：支付平台"
            clearable
          />
        </el-form-item>
        <el-form-item label="空间描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 4, maxRows: 8 }"
            v-model="spaceForm.description"
            placeholder="简单说明空间的用途或包含的业务，方便成员快速识别"
          />
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button size="small" @click="handleClose">取 消</el-button>
        <el-button
          type="primary"
          size="small"
          :loading="saving"
          @click="submitForm"
          >{{ edit ? '保存修改' : '创建空间' }}</el-button
        >
      </span>
    </el-dialog>
  </div>
</template>
<script>
import spaceApi from '../../http/Space'
export default {
  props: {
    space: String,
  },
  data() {
    return {
      tableData: [],
      loading: false,
      keyword: '',
      showSpaceDialog: false,
      saving: false,
      spaceForm: { spaceName: '', description: '' },
      spaceTitle: '',
      edit: false,
      SpaceRules: {
        spaceName: [
          { required: true, message: '请输入空间名称', trigger: 'blur' },
          { min: 2, message: '空间名称最少2个字符', trigger: 'blur' },
        ],
        description: [
          { required: true, message: '请输入空间描述', trigger: 'change' },
        ],
      },
    }
  },
  computed: {
    // 空间较多时才展示搜索框，常规数量保持面板干净
    showSearch() {
      return this.tableData.length > 6
    },
    filteredSpaces() {
      const kw = this.keyword.trim().toLowerCase()
      if (!kw) return this.tableData
      return this.tableData.filter((item) => {
        const name = (item.spaceName || '').toLowerCase()
        const desc = (item.description || '').toLowerCase()
        return name.indexOf(kw) >= 0 || desc.indexOf(kw) >= 0
      })
    },
  },
  methods: {
    isCurrent(row) {
      return !!row && String(row.spaceId) === String(this.space)
    },
    spaceNameOf(row) {
      return row.spaceName || '未命名空间'
    },
    initialOf(row) {
      return this.spaceNameOf(row).charAt(0).toUpperCase()
    },
    switchSpace(row) {
      if (!row || this.isCurrent(row)) return
      this.$emit('switchSpace', row)
    },
    clearValidate() {
      this.$nextTick(() => {
        const form = this.$refs.spaceForm
        if (form) form.clearValidate()
      })
    },
    showSpace() {
      this.$emit('close')
      this.spaceTitle = '创建空间'
      this.edit = false
      this.spaceForm = { spaceName: '', description: '' }
      this.showSpaceDialog = true
      this.clearValidate()
    },
    startEdit(row) {
      this.$emit('close')
      this.spaceTitle = '编辑空间'
      this.edit = true
      // 拷贝一份，避免输入过程中直接改到列表数据
      this.spaceForm = { ...row }
      this.showSpaceDialog = true
      this.clearValidate()
    },
    startDelete(row) {
      this.$emit('close')
      this.$confirm(
        '删除空间会清除空间下所有需求、缺陷与迭代，且不可恢复，确认删除？',
        '删除空间',
        {
          confirmButtonText: '确认删除',
          cancelButtonText: '取 消',
          type: 'warning',
        }
      )
        .then(() => {
          spaceApi.deleteSpace(row.spaceId).then((res) => {
            if (res.data) {
              this.$notify.success('删除空间成功')
              this.getSpaceList()
              this.$emit('changed')
            } else {
              this.$notify.error('删除空间失败')
            }
          })
        })
        .catch(() => {})
    },
    handleClose() {
      this.showSpaceDialog = false
    },
    resetForm() {
      this.spaceForm = { spaceName: '', description: '' }
      this.edit = false
      this.saving = false
      this.clearValidate()
    },
    submitForm() {
      const form = this.$refs.spaceForm
      if (!form) return
      form.validate((valid) => {
        if (!valid) return
        const isEdit = this.edit
        this.saving = true
        const request = isEdit
          ? spaceApi.updateSpace(this.spaceForm.spaceId, this.spaceForm)
          : spaceApi.createSpace({
              spaceName: this.spaceForm.spaceName,
              description: this.spaceForm.description,
            })
        request
          .then((res) => {
            if (res.data) {
              this.$notify.success(isEdit ? '修改空间成功' : '创建空间成功')
              this.handleClose()
              this.getSpaceList()
              this.$emit('changed')
            } else {
              this.$notify.error(isEdit ? '修改空间失败' : '创建空间失败')
            }
          })
          .catch(() => {})
          .finally(() => {
            this.saving = false
          })
      })
    },
    getSpaceList() {
      this.loading = true
      spaceApi
        .getSpaceList()
        .then((res) => {
          this.tableData = res.data || []
        })
        .catch(() => {
          this.tableData = []
        })
        .finally(() => {
          this.loading = false
        })
    },
  },
  created() {
    this.getSpaceList()
  },
}
</script>
<style lang="less" scoped>
.space-switcher {
  display: flex;
  flex-direction: column;
  font-size: 13px;
  line-height: 1.5;
  color: var(--wd-text-2);
}

/* ------------------------------------------------------------- 头部 */
.space-switcher__head {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid var(--wd-border);
}

.space-switcher__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.space-switcher__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 11px;
  font-weight: 500;
}

.space-switcher__hint {
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------- 搜索 */
.space-switcher__search {
  padding: 10px 12px 0;

  ::v-deep .el-input__inner {
    border-radius: var(--wd-radius-sm);
    font-size: 12.5px;
  }
}

/* ------------------------------------------------------------- 列表 */
.space-switcher__body {
  position: relative;
  min-height: 132px;
  max-height: 420px;
  padding: 10px;
  overflow-y: auto;
}

.space-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.space-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: 12px;
  background: var(--wd-overlay);
  outline: none;
  cursor: default;
  transition: background 0.16s ease, border-color 0.16s ease,
    box-shadow 0.16s ease;

  &.is-switchable {
    cursor: pointer;
  }

  &.is-switchable:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
  }

  &.is-switchable:focus-visible {
    box-shadow: 0 0 0 2px var(--wd-brand-ring);
  }

  &.is-current {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
  }
}

.space-item__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  box-shadow: 0 6px 14px -8px var(--wd-brand-glow);
}

.space-item__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.space-item__name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.space-item__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--wd-text-1);
  transition: color 0.16s ease;
}

.space-item.is-switchable:hover .space-item__name {
  color: var(--wd-brand-hover);
}

.space-item__current {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--wd-surface);
  box-shadow: inset 0 0 0 1px var(--wd-brand-ring);
  color: var(--wd-brand-hover);
  font-size: 10.5px;
  font-weight: 500;

  i {
    font-size: 10px;
  }
}

.space-item__desc {
  margin-top: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-2);
}

.space-item__meta {
  font-size: 11px;
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------- 行内操作 */
.space-item__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.space-item__btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  i {
    font-size: 11px;
  }

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
  }

  &.is-primary {
    border-color: var(--wd-brand-ring);
    background: var(--wd-surface);
    color: var(--wd-brand-hover);
    font-weight: 500;

    &:hover {
      border-color: var(--wd-brand);
      background: var(--wd-brand-soft);
      color: var(--wd-brand-hover);
    }
  }

  &.is-danger:hover {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }
}

/* ------------------------------------------------------------- 空态 */
.space-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 26px 16px;
  text-align: center;
  font-size: 12.5px;
  color: var(--wd-text-3);

  i {
    font-size: 24px;
    opacity: 0.7;
  }

  p {
    margin: 0;
  }
}

/* ------------------------------------------------------------- 底部新建入口 */
.space-switcher__foot {
  padding: 10px 12px 12px;
  border-top: 1px solid var(--wd-border);
}

.space-switcher__create {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 34px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: 10px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  i {
    font-size: 12px;
  }

  &:hover {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}
</style>

<style lang="less">
/* 创建 / 编辑空间弹窗 append-to-body 挂在 body 下，scoped 样式作用不到 */
.space-form-dialog {
  .el-dialog__header {
    padding: 18px 20px 12px;
    border-bottom: 1px solid var(--wd-border);
  }

  .el-dialog__body {
    padding: 16px 20px 8px;
  }

  .el-form-item {
    margin-bottom: 18px;
  }

  .el-form-item:last-child {
    margin-bottom: 4px;
  }

  .el-form-item__label {
    padding-bottom: 6px;
    font-weight: 500;
    line-height: 1.4;
  }

  .el-dialog__footer {
    padding: 6px 20px 16px;
  }
}

.space-form-dialog__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 24px;
}

.space-form-dialog__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.space-form-dialog__desc {
  font-size: 12px;
  line-height: 1.55;
  color: var(--wd-text-3);
}
</style>
