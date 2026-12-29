<template>
  <div class="var-panel">
    <div class="var-toolbar">
      <div class="var-toolbar__hint">
        变量在部署时注入应用运行环境（K8s Pod env / SSH 启动脚本 export），并可在部署参数中用
        <span class="text-mono">${env.KEY}</span> 引用；修改变量后需重新部署生效
      </div>
      <el-button
        v-if="editable"
        type="primary"
        plain
        size="mini"
        icon="el-icon-plus"
        @click="openCreate"
        >新增变量</el-button
      >
    </div>

    <el-table
      v-loading="loading"
      :data="variables"
      size="mini"
      class="var-table"
      :empty-text="loading ? '加载中...' : '还没有环境变量'"
    >
      <el-table-column label="变量名" min-width="180">
        <template slot-scope="{ row }">
          <span class="text-mono var-key">{{ row.varKey }}</span>
          <el-tag
            v-if="row.source == 2"
            size="mini"
            type="info"
            class="var-source"
            >继承</el-tag
          >
          <el-tag
            v-else-if="row.source == 3"
            size="mini"
            type="warning"
            class="var-source"
            >覆盖</el-tag
          >
        </template>
      </el-table-column>
      <el-table-column label="变量值" min-width="180">
        <template slot-scope="{ row }">
          <span v-if="row.isSecret" class="text-muted">••••••</span>
          <span v-else class="var-value">{{ row.varValue }}</span>
        </template>
      </el-table-column>
      <el-table-column label="说明" min-width="140">
        <template slot-scope="{ row }">
          <span class="var-desc">{{ row.description || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="editable" label="操作" width="110" align="right">
        <template slot-scope="{ row }">
          <template v-if="canEditRow(row)">
            <el-button type="text" size="mini" @click="openEdit(row)"
              >编辑</el-button
            >
            <el-button
              type="text"
              size="mini"
              class="danger-text"
              @click="remove(row)"
              >删除</el-button
            >
          </template>
          <span v-else class="text-muted">—</span>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog
      :title="form.variableId ? '编辑环境变量' : '新增环境变量'"
      :visible.sync="dialogVisible"
      width="460px"
      append-to-body
      :close-on-click-modal="false"
      @close="resetForm"
    >
      <el-form
        ref="form"
        :model="form"
        :rules="rules"
        label-position="top"
        size="small"
        @submit.native.prevent
      >
        <el-form-item label="变量名" prop="varKey">
          <el-input
            v-model="form.varKey"
            :disabled="!!form.variableId"
            maxlength="64"
            placeholder="大写字母、数字、下划线，如 LOG_LEVEL"
          />
          <p class="field-hint">
            不允许数字开头，禁止使用 WINDY_ 保留前缀
          </p>
        </el-form-item>
        <el-form-item label="变量值" prop="varValue">
          <el-input
            v-model="form.varValue"
            :show-password="form.isSecret"
            :placeholder="valuePlaceholder"
          />
        </el-form-item>
        <el-form-item label="敏感信息">
          <el-switch v-model="form.isSecret" />
          <span class="field-hint field-hint--inline"
            >开启后变量值加密存储，列表与日志中脱敏展示</span
          >
        </el-form-item>
        <el-form-item label="说明">
          <el-input
            v-model="form.description"
            maxlength="100"
            placeholder="可选，变量用途说明"
          />
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-foot">
        <el-button size="small" @click="dialogVisible = false"
          >取消</el-button
        >
        <el-button
          type="primary"
          size="small"
          :loading="saving"
          @click="submit"
          >保存</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>

<script>
import envApi from '../../../../http/Environment'

export default {
  name: 'EnvVariablePanel',
  props: {
    envId: {
      type: String,
      default: '',
    },
    editable: {
      type: Boolean,
      default: true,
    },
    /** 面板处于激活状态（详情抽屉打开且当前 Tab 选中）时才加载数据 */
    active: {
      type: Boolean,
      default: true,
    },
  },
  data() {
    const validateKey = (rule, value, callback) => {
      if (!value) {
        callback(new Error('请输入变量名'))
        return
      }
      if (!/^[A-Z][A-Z0-9_]*$/.test(value)) {
        callback(new Error('变量名需以大写字母开头，仅含大写字母、数字、下划线'))
        return
      }
      if (value.indexOf('WINDY_') === 0) {
        callback(new Error('WINDY_ 为系统保留前缀，请更换变量名'))
        return
      }
      const duplicated = this.variables.some(
        (item) =>
          item.varKey === value &&
          item.variableId !== this.form.variableId &&
          item.source != 2
      )
      if (duplicated) {
        callback(new Error('当前环境已存在同名变量'))
        return
      }
      callback()
    }
    const validateValue = (rule, value, callback) => {
      if (
        this.form.variableId &&
        this.form.isSecret &&
        this.maskedFlag &&
        (value === '' || value === null || value === undefined)
      ) {
        callback()
        return
      }
      if (value === '' || value === null || value === undefined) {
        callback(new Error('请输入变量值'))
        return
      }
      callback()
    }
    return {
      loading: false,
      saving: false,
      variables: [],
      dialogVisible: false,
      maskedFlag: false,
      form: {
        variableId: '',
        varKey: '',
        varValue: '',
        isSecret: false,
        description: '',
      },
      rules: {
        varKey: [{ validator: validateKey, trigger: 'blur' }],
        varValue: [{ validator: validateValue, trigger: 'blur' }],
      },
    }
  },
  computed: {
    valuePlaceholder() {
      if (this.form.variableId && this.form.isSecret && this.maskedFlag) {
        return '已配置，留空表示不修改'
      }
      return '请输入变量值'
    },
  },
  watch: {
    envId: {
      immediate: true,
      handler(value) {
        if (value && this.active) {
          this.load()
        } else if (!value) {
          this.variables = []
        }
      },
    },
    active(value) {
      if (value && this.envId) {
        this.load()
      }
    },
  },
  methods: {
    load() {
      if (!this.envId) {
        return
      }
      this.loading = true
      envApi
        .getVariables(this.envId)
        .then((res) => {
          const list = (res && res.data) || []
          this.variables = Array.isArray(list) ? list : []
        })
        .catch(() => {
          this.variables = []
        })
        .finally(() => {
          this.loading = false
        })
    },
    canEditRow(row) {
      if (!this.editable || row.source == 2) {
        return false
      }
      if (row.editable === false) {
        return false
      }
      return true
    },
    openCreate() {
      this.maskedFlag = false
      this.form = {
        variableId: '',
        varKey: '',
        varValue: '',
        isSecret: false,
        description: '',
      }
      this.dialogVisible = true
      this.$nextTick(() => {
        if (this.$refs.form) {
          this.$refs.form.clearValidate()
        }
      })
    },
    openEdit(row) {
      this.maskedFlag = !!row.isSecret
      this.form = {
        variableId: row.variableId,
        varKey: row.varKey,
        varValue: row.isSecret ? '' : row.varValue || '',
        isSecret: !!row.isSecret,
        description: row.description || '',
      }
      this.dialogVisible = true
      this.$nextTick(() => {
        if (this.$refs.form) {
          this.$refs.form.clearValidate()
        }
      })
    },
    resetForm() {
      this.maskedFlag = false
      this.form = {
        variableId: '',
        varKey: '',
        varValue: '',
        isSecret: false,
        description: '',
      }
      if (this.$refs.form) {
        this.$refs.form.clearValidate()
      }
    },
    submit() {
      this.$refs.form.validate((valid) => {
        if (!valid || this.saving) {
          return
        }
        const isEdit = !!this.form.variableId
        const payload = {
          varKey: this.form.varKey,
          varValue: this.form.varValue,
          isSecret: this.form.isSecret,
          description: this.form.description,
        }
        this.saving = true
        const request = isEdit
          ? envApi.updateVariable(this.envId, this.form.variableId, payload)
          : envApi.createVariable(this.envId, payload)
        request
          .then((res) => {
            if (res && res.data !== false) {
              this.$notify.success(isEdit ? '变量已更新' : '变量已新增')
              this.dialogVisible = false
              this.load()
              this.$emit('changed')
            } else {
              this.$notify.error('保存变量失败')
            }
          })
          .catch(() => {})
          .finally(() => {
            this.saving = false
          })
      })
    },
    remove(row) {
      this.$confirm(
        `确认删除环境变量【${row.varKey}】？删除后需重新部署应用才能生效。`,
        '提示',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning',
        }
      )
        .then(() => {
          envApi
            .deleteVariable(this.envId, row.variableId)
            .then((res) => {
              if (res && res.data !== false) {
                this.$notify.success('变量已删除')
                this.load()
                this.$emit('changed')
              } else {
                this.$notify.error('删除变量失败')
              }
            })
            .catch(() => {})
        })
        .catch(() => {})
    },
  },
}
</script>

<style lang="less" scoped>
.var-panel {
  padding: 4px 0 8px;
}

.var-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.var-toolbar__hint {
  flex: 1;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.var-table {
  width: 100%;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
}

.var-key {
  font-size: 12.5px;
  color: var(--wd-text-1);
}

.var-source {
  margin-left: 6px;
}

.var-value {
  font-size: 12.5px;
  color: var(--wd-text-2);
  word-break: break-all;
}

.var-desc {
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.danger-text {
  color: var(--wd-danger);
}

.field-hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.field-hint--inline {
  margin: 0 0 0 10px;
}

.dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
