<template>
  <el-dialog
    title="项目环境续期"
    :visible="visible"
    width="460px"
    :close-on-click-modal="false"
    append-to-body
    @close="handleClose"
  >
    <div v-if="env" class="renew-body">
      <div class="renew-env">
        <span class="renew-env__name">{{ env.envName }}</span>
        <span class="renew-env__code text-mono">{{ env.envCode }}</span>
      </div>
      <p class="renew-tip">
        当前到期时间：
        <span class="text-mono">{{ env.expireAt || '—' }}</span>
        ；续期仅负责人可操作，提交后立即生效并记录续期日志
      </p>
      <el-form
        ref="form"
        :model="form"
        :rules="rules"
        label-position="top"
        size="small"
        @submit.native.prevent
      >
        <el-form-item label="新的到期时间" prop="expireAt">
          <el-date-picker
            v-model="form.expireAt"
            type="datetime"
            value-format="yyyy-MM-dd HH:mm:ss"
            format="yyyy-MM-dd HH:mm:ss"
            :picker-options="pickerOptions"
            placeholder="选择新的到期时间"
            style="width: 100%"
          />
          <p class="field-hint">默认在现有到期时间基础上延长 30 天，可自行调整</p>
        </el-form-item>
        <el-form-item label="续期原因" prop="reason">
          <el-input
            v-model="form.reason"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="请说明续期原因，如：联调周期延长"
          />
        </el-form-item>
      </el-form>
    </div>
    <div slot="footer" class="renew-foot">
      <el-button size="small" @click="handleClose">取消</el-button>
      <el-button
        type="primary"
        size="small"
        :loading="saving"
        @click="submit"
        >确认续期</el-button
      >
    </div>
  </el-dialog>
</template>

<script>
import envApi from '../../../../http/Environment'
import { plusDays, toTime } from './env-constants'

export default {
  name: 'EnvRenewDialog',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    env: {
      type: Object,
      default: null,
    },
  },
  data() {
    const validateExpire = (rule, value, callback) => {
      if (!value) {
        callback(new Error('请选择新的到期时间'))
        return
      }
      const time = new Date(String(value).replace(/-/g, '/')).getTime()
      if (!time || time <= Date.now()) {
        callback(new Error('到期时间必须晚于当前时间'))
        return
      }
      const current = this.env ? toTime(this.env.expireAt) : 0
      if (current && time <= current) {
        callback(new Error('新的到期时间必须晚于当前到期时间'))
        return
      }
      callback()
    }
    return {
      form: {
        expireAt: '',
        reason: '',
      },
      saving: false,
      rules: {
        expireAt: [{ validator: validateExpire, trigger: 'change' }],
        reason: [
          { required: true, message: '请填写续期原因', trigger: 'blur' },
          { max: 200, message: '续期原因最长 200 个字符', trigger: 'blur' },
        ],
      },
      pickerOptions: {
        disabledDate(time) {
          return time.getTime() < Date.now() - 24 * 3600 * 1000
        },
      },
    }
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
      this.saving = false
      const current = this.env ? toTime(this.env.expireAt) : 0
      const base = current && current > Date.now() ? current : Date.now()
      this.form = {
        expireAt: plusDays(base, 30),
        reason: '',
      }
      this.$nextTick(() => {
        if (this.$refs.form) {
          this.$refs.form.clearValidate()
        }
      })
    },
    submit() {
      this.$refs.form.validate((valid) => {
        if (!valid || this.saving || !this.env) {
          return
        }
        this.saving = true
        envApi
          .renewEnv(this.env.envId, {
            expireAt: this.form.expireAt,
            reason: this.form.reason,
          })
          .then((res) => {
            if (res && res.data !== false) {
              this.$notify.success('续期成功')
              this.$emit('saved')
              this.handleClose()
            } else {
              this.$notify.error('续期失败')
            }
          })
          .catch(() => {})
          .finally(() => {
            this.saving = false
          })
      })
    },
    handleClose() {
      this.$emit('update:visible', false)
    },
  },
}
</script>

<style lang="less" scoped>
.renew-body {
  padding: 0 4px;
}

.renew-env {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.renew-env__name {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.renew-env__code {
  font-size: 11px;
  color: var(--wd-text-3);
}

.renew-tip {
  margin: 6px 0 14px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.field-hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.renew-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
