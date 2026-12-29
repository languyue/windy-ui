<template>
  <el-dialog
    :visible="visible"
    width="640px"
    append-to-body
    :close-on-click-modal="false"
    @close="close"
  >
    <template slot="title">
      <div class="pr-dialog__title">
        <span class="pr-dialog__dot"></span>
        <span>创建 PR</span>
      </div>
    </template>

    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="pr-dialog__tip"
      title="创建 PR 后会自动触发本服务的 PR 发布流水线"
      description="PR 审核节点与 Git 平台 CR 状态一致：由 webhook 自动同步，CR 达标后「合并PR」节点自动合并 PR（无需在 Windy 手动通过）。"
    ></el-alert>

    <el-form
      ref="prForm"
      :model="form"
      :rules="rules"
      label-width="104px"
      size="mini"
      class="pr-form"
    >
      <el-form-item label="关联代码变更">
        <el-select
          v-model="form.changeId"
          clearable
          filterable
          :loading="changesLoading"
          placeholder="可选：关联本服务已创建的代码变更"
          style="width: 100%"
          @change="onChangeSelect"
        >
          <el-option
            v-for="item in changes"
            :key="item.changeId"
            :label="changeOptionLabel(item)"
            :value="item.changeId"
          ></el-option>
        </el-select>
        <div class="pr-form__hint">
          关联变更后：源分支默认取变更分支，PR 标题默认取变更名称，PR 描述由
          Windy 自动按变更说明与关联需求/缺陷生成。
        </div>
        <div v-if="selectedChange" class="pr-change-card">
          <div class="pr-change-card__line">
            <span class="pr-change-card__name">{{
              selectedChange.changeName || selectedChange.changeId
            }}</span>
            <span class="mono pr-change-card__branch">{{
              selectedChange.changeBranch || '-'
            }}</span>
          </div>
          <div class="pr-change-card__desc">
            {{ selectedChange.changeDesc || '暂无变更描述' }}
          </div>
          <div v-if="selectedChange.relationId" class="pr-change-card__relation">
            <i class="el-icon-connection"></i>
            {{ relationLabel(selectedChange.relationType) }}：{{
              selectedChange.relationName || '-'
            }}（#{{ selectedChange.relationId }}）
          </div>
        </div>
      </el-form-item>

      <el-form-item label="源分支" prop="sourceBranch">
        <el-select
          v-model="form.sourceBranch"
          filterable
          allow-create
          default-first-option
          clearable
          placeholder="选择或输入源分支（PR 分支）"
          style="width: 100%"
        >
          <el-option
            v-for="item in sourceBranchOptions"
            :key="item"
            :label="item"
            :value="item"
          ></el-option>
        </el-select>
      </el-form-item>

      <el-form-item label="目标分支">
        <el-select
          v-model="form.targetBranch"
          filterable
          allow-create
          default-first-option
          clearable
          placeholder="可选：留空使用服务配置的默认主干分支"
          style="width: 100%"
        >
          <el-option
            v-for="item in targetBranchOptions"
            :key="item"
            :label="item"
            :value="item"
          ></el-option>
        </el-select>
      </el-form-item>

      <el-form-item label="PR 标题">
        <el-input
          v-model="form.title"
          maxlength="120"
          clearable
          placeholder="可选：留空默认使用变更名称或源分支名"
        ></el-input>
      </el-form-item>

      <el-form-item label="CR 人数" required>
        <div class="pr-cr-row">
          <el-input-number
            v-model="form.requiredCrCount"
            :min="1"
            :max="5"
            :step="1"
            step-strictly
            size="mini"
          ></el-input-number>
          <span class="pr-form__hint is-inline"
            >需达到该人数的有效 APPROVED（PR 作者不计），且无未解决的修改要求</span
          >
        </div>
      </el-form-item>

      <el-form-item label="合并后动作">
        <div class="pr-option-list">
          <el-checkbox v-model="form.createTag"
            >合并后创建 tag（windy_YYYYMMDDHHMMSS_分支名）</el-checkbox
          >
          <el-checkbox v-model="form.deleteSourceBranch"
            >合并后删除源分支</el-checkbox
          >
        </div>
      </el-form-item>

      <el-form-item label="PR 描述">
        <pre v-if="selectedChange" class="pr-desc-preview">{{
          descriptionPreview
        }}</pre>
        <el-input
          v-else
          v-model="form.description"
          type="textarea"
          :rows="3"
          maxlength="1000"
          show-word-limit
          resize="none"
          placeholder="可选：填写 PR 描述"
        ></el-input>
      </el-form-item>
    </el-form>

    <span slot="footer">
      <el-button size="mini" :disabled="submitting" @click="close"
        >取 消</el-button
      >
      <el-button
        type="primary"
        size="mini"
        :loading="submitting"
        @click="submit"
        >创建 PR 并触发流水线</el-button
      >
    </span>
  </el-dialog>
</template>
<script>
import changeApi from '../../../http/CodeChange'
import serviceApi from '../../../http/Service'
import prApi from '../../../http/PipelinePr'

const RELATION_LABELS = {
  1: '需求',
  2: '缺陷',
  3: '工作项',
}

function blankText(value) {
  return !value || !String(value).trim()
}

export default {
  name: 'PrCreateDialog',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      submitting: false,
      changesLoading: false,
      branchesLoading: false,
      changes: [],
      branches: [],
      changesSeq: 0,
      branchesSeq: 0,
      form: {
        changeId: '',
        sourceBranch: '',
        targetBranch: '',
        title: '',
        description: '',
        requiredCrCount: 1,
        createTag: false,
        deleteSourceBranch: false,
      },
      rules: {
        sourceBranch: [
          { validator: this.validateSourceBranch, trigger: ['change', 'blur'] },
        ],
      },
    }
  },
  computed: {
    selectedChange() {
      if (!this.form.changeId) {
        return null
      }
      return (
        this.changes.find((item) => item.changeId == this.form.changeId) || null
      )
    },
    sourceBranchOptions() {
      return this.withCurrentBranch(this.branches, this.form.sourceBranch)
    },
    targetBranchOptions() {
      return this.withCurrentBranch(this.branches, this.form.targetBranch)
    },
    descriptionPreview() {
      const change = this.selectedChange
      if (!change) {
        return ''
      }
      let lines = ['## 变更说明']
      lines.push(blankText(change.changeDesc) ? '-' : change.changeDesc)
      lines.push('')
      lines.push('## 关联需求/缺陷')
      if (blankText(change.relationId)) {
        lines.push('- 无')
      } else {
        lines.push(
          `- ${this.relationLabel(change.relationType)}：${
            change.relationName || '-'
          }（#${change.relationId}）`
        )
      }
      return lines.join('\n')
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.init()
      }
    },
  },
  methods: {
    init() {
      this.submitting = false
      this.form = {
        changeId: '',
        sourceBranch: '',
        targetBranch: '',
        title: '',
        description: '',
        requiredCrCount: 1,
        createTag: false,
        deleteSourceBranch: false,
      }
      this.changes = []
      this.branches = []
      this.loadChanges()
      this.loadBranches()
      this.$nextTick(() => {
        if (this.$refs.prForm) {
          this.$refs.prForm.clearValidate()
        }
      })
    },
    loadChanges() {
      this.changesSeq += 1
      let seq = this.changesSeq
      if (!this.serviceId) {
        this.changes = []
        this.changesLoading = false
        return
      }
      this.changesLoading = true
      changeApi
        .codeChangeList(this.serviceId, 1, 100)
        .then((res) => {
          if (seq !== this.changesSeq) {
            return
          }
          let data = (res && res.data) || {}
          if (Array.isArray(data)) {
            this.changes = data
          } else {
            this.changes = data.data || []
          }
        })
        .catch(() => {
          if (seq !== this.changesSeq) {
            return
          }
          this.changes = []
        })
        .finally(() => {
          if (seq === this.changesSeq) {
            this.changesLoading = false
          }
        })
    },
    loadBranches() {
      this.branchesSeq += 1
      let seq = this.branchesSeq
      if (!this.serviceId) {
        this.branches = []
        this.branchesLoading = false
        return
      }
      this.branchesLoading = true
      serviceApi
        .getServiceBranches(this.serviceId)
        .then((res) => {
          if (seq !== this.branchesSeq) {
            return
          }
          this.branches = ((res && res.data) || []).filter(Boolean)
        })
        .catch(() => {
          if (seq !== this.branchesSeq) {
            return
          }
          this.branches = []
        })
        .finally(() => {
          if (seq === this.branchesSeq) {
            this.branchesLoading = false
          }
        })
    },
    withCurrentBranch(list, current) {
      let result = (list || []).slice()
      let value = (current || '').trim()
      if (value && result.indexOf(value) < 0) {
        result.unshift(value)
      }
      return result
    },
    changeOptionLabel(item) {
      if (!item) {
        return ''
      }
      let name = item.changeName || item.changeId || ''
      let branch = item.changeBranch ? `（${item.changeBranch}）` : ''
      return name + branch
    },
    relationLabel(type) {
      return RELATION_LABELS[type] || '需求/缺陷'
    },
    onChangeSelect() {
      let change = this.selectedChange
      if (!change) {
        return
      }
      if (change.changeBranch) {
        this.form.sourceBranch = change.changeBranch
      }
      if (change.changeName) {
        this.form.title = change.changeName
      }
      this.$nextTick(() => {
        if (this.$refs.prForm) {
          this.$refs.prForm.clearValidate('sourceBranch')
        }
      })
    },
    validateSourceBranch(rule, value, callback) {
      if (blankText(value)) {
        callback(new Error('请选择或输入源分支'))
        return
      }
      callback()
    },
    submit() {
      if (this.submitting) {
        return
      }
      this.$refs.prForm.validate((valid) => {
        if (!valid) {
          return
        }
        let payload = {
          serviceId: this.serviceId,
          sourceBranch: (this.form.sourceBranch || '').trim(),
          requiredCrCount: Number(this.form.requiredCrCount) || 1,
          createTag: !!this.form.createTag,
          deleteSourceBranch: !!this.form.deleteSourceBranch,
        }
        if (this.form.changeId) {
          payload.changeId = this.form.changeId
        }
        let targetBranch = (this.form.targetBranch || '').trim()
        if (targetBranch) {
          payload.targetBranch = targetBranch
        }
        let title = (this.form.title || '').trim()
        if (title) {
          payload.title = title
        }
        if (!this.selectedChange) {
          payload.description = (this.form.description || '').trim()
        }
        this.submitting = true
        prApi
          .createPr(payload)
          .then((res) => {
            let pr = (res && res.data) || {}
            let number = pr.prNumber ? `#${pr.prNumber} ` : ''
            this.$notify.success(`PR ${number}已提交，自动触发 PR 发布流水线`)
            this.$emit('created', pr)
            this.close()
          })
          .catch(() => {})
          .finally(() => {
            this.submitting = false
          })
      })
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.pr-dialog__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.pr-dialog__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--wd-purple);
}
.pr-dialog__tip {
  margin-bottom: 14px;
}
.pr-form ::v-deep .el-form-item {
  margin-bottom: 16px;
}
.pr-form__hint {
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-3);
}
.pr-form__hint.is-inline {
  margin-top: 0;
  max-width: 360px;
}
.pr-change-card {
  margin-top: 6px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}
.pr-change-card__line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pr-change-card__name {
  font-size: 12px;
  font-weight: 600;
  color: var(--wd-text-1);
}
.pr-change-card__branch {
  font-size: 11px;
  color: var(--wd-text-3);
}
.pr-change-card__desc {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--wd-text-2);
}
.pr-change-card__relation {
  margin-top: 4px;
  font-size: 11px;
  color: var(--wd-purple);
}
.pr-cr-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pr-option-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.pr-option-list ::v-deep .el-checkbox {
  margin-right: 0;
}
.pr-desc-preview {
  margin: 0;
  padding: 8px 10px;
  max-height: 150px;
  overflow-y: auto;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  font-family: var(--wd-font-mono);
  font-size: 11px;
  line-height: 1.6;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.mono {
  font-family: var(--wd-font-mono);
}
</style>
