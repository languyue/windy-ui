<template>
  <el-drawer
    :visible="visible"
    :title="isEdit ? '编辑统一环境' : '新增统一环境'"
    size="720px"
    :wrapper-closable="false"
    :close-on-press-escape="false"
    @close="handleClose"
  >
    <div class="env-drawer">
      <el-form
        ref="form"
        :model="form"
        :rules="rules"
        label-position="top"
        size="small"
        class="env-form"
        @submit.native.prevent
      >
        <!-- 基本信息 -->
        <section class="form-section">
          <h3 class="form-section__title">基本信息</h3>
          <div class="form-grid">
            <el-form-item label="环境名称" prop="envName">
              <el-input
                v-model="form.envName"
                maxlength="50"
                placeholder="如：开发环境、测试环境"
              />
            </el-form-item>
            <el-form-item label="环境编码" prop="envCode">
              <el-input
                v-model="form.envCode"
                :disabled="isEdit"
                placeholder="如 dev / test / pre / prod"
              />
              <p class="field-hint">
                创建后不可修改，建议与发布阶段保持一致
              </p>
            </el-form-item>
            <el-form-item label="环境级别" prop="envLevel">
              <el-select v-model="form.envLevel" style="width: 100%">
                <el-option
                  v-for="item in levelOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="部署类型" prop="envType">
              <el-radio-group
                v-model="form.envType"
                :disabled="isEdit"
                @change="onTypeChange"
              >
                <el-radio-button :label="1">SSH 部署</el-radio-button>
                <el-radio-button :label="2">K8S 部署</el-radio-button>
              </el-radio-group>
              <p v-if="isEdit" class="field-hint">
                部署类型关联命名派生规则，创建后不可修改
              </p>
            </el-form-item>
          </div>
          <el-form-item label="备注">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="200"
              placeholder="可选，环境用途说明"
            />
          </el-form-item>
        </section>

        <!-- 连接配置 -->
        <section class="form-section">
          <div class="section-head">
            <h3 class="form-section__title">连接配置</h3>
            <el-button
              size="mini"
              icon="el-icon-refresh"
              :loading="checking"
              @click="runCheck"
              >检测连接</el-button
            >
          </div>
          <p class="field-hint">
            {{
              form.envType == 2
                ? '项目环境将继承本次配置，并在同一集群内以独立 namespace 隔离'
                : '项目环境与统一环境共用主机，按独立目录与自动分配端口隔离'
            }}
          </p>
          <el-form-item prop="params">
            <div class="param-grid">
              <div
                v-for="item in paramFields"
                :key="item.key"
                class="param-item"
              >
                <label class="param-item__label">
                  {{ item.label }}
                  <span v-if="item.required" class="param-item__req">*</span>
                </label>
                <el-input
                  v-model="form.params[item.key]"
                  :show-password="!!item.secret"
                  :placeholder="placeholderOf(item)"
                />
                <p v-if="item.key === 'portRange'" class="field-hint">
                  项目环境部署应用时从此端口段自动分配空闲端口
                </p>
              </div>
            </div>
          </el-form-item>
          <div v-if="checkResult" class="check-result">
            <el-tag
              size="mini"
              :type="checkResult.healthy ? 'success' : 'danger'"
            >
              {{ checkResult.healthy ? '检测通过' : '检测失败' }}
            </el-tag>
            <span class="check-result__msg">{{
              checkResult.message || ' '
            }}</span>
          </div>
        </section>

        <!-- 注册中心 -->
        <section class="form-section">
          <div class="section-head">
            <h3 class="form-section__title">注册中心</h3>
            <el-button size="mini" icon="el-icon-plus" @click="addRegistry"
              >添加注册中心</el-button
            >
          </div>
          <p class="field-hint">
            供项目环境“注册中心命名空间路由”使用，当前支持 Nacos、Zookeeper；Windy
            会在注册中心内创建项目环境专属视图并镜像统一环境实例
          </p>
          <div
            v-for="(reg, index) in form.registryList"
            :key="index"
            class="registry-card"
          >
            <div class="registry-card__head">
              <span class="registry-card__title">
                注册中心 {{ index + 1 }}
              </span>
              <el-button
                type="text"
                size="mini"
                icon="el-icon-delete"
                @click="removeRegistry(index)"
                >移除</el-button
              >
            </div>
            <div class="form-grid">
              <div class="param-item">
                <label class="param-item__label">类型</label>
                <el-select v-model="reg.type" style="width: 100%">
                  <el-option
                    v-for="item in registryTypes"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </div>
              <div class="param-item">
                <label class="param-item__label">名称</label>
                <el-input v-model="reg.name" placeholder="如：公司主注册中心" />
              </div>
              <div class="param-item">
                <label class="param-item__label">
                  服务地址 <span class="param-item__req">*</span>
                </label>
                <el-input
                  v-model="reg.serverAddr"
                  placeholder="如 10.0.0.1:8848"
                />
              </div>
              <template v-if="reg.type == 'NACOS'">
                <div class="param-item">
                  <label class="param-item__label">命名空间</label>
                  <el-input
                    v-model="reg.namespace"
                    placeholder="统一环境所在 namespace，默认 public"
                  />
                </div>
                <div class="param-item">
                  <label class="param-item__label">分组</label>
                  <el-input
                    v-model="reg.group"
                    placeholder="如 DEFAULT_GROUP"
                  />
                </div>
              </template>
              <div class="param-item">
                <label class="param-item__label">用户名</label>
                <el-input v-model="reg.username" placeholder="可选" />
              </div>
              <div class="param-item">
                <label class="param-item__label">密码</label>
                <el-input
                  v-model="reg.password"
                  show-password
                  :placeholder="
                    reg.passwordMasked ? '已配置，留空表示不修改' : '可选'
                  "
                />
              </div>
            </div>
          </div>
          <div v-if="!form.registryList.length" class="empty-inline">
            未配置注册中心：项目环境无法使用“注册中心命名空间路由”模式
          </div>
        </section>
      </el-form>

      <footer class="drawer-foot">
        <span class="drawer-foot__hint">
          保存前建议先检测连接；敏感信息留空表示保持原值
        </span>
        <div class="drawer-foot__actions">
          <el-button size="small" @click="handleClose">取消</el-button>
          <el-button
            type="primary"
            size="small"
            :loading="saving"
            @click="submit"
            >保存</el-button
          >
        </div>
      </footer>
    </div>
  </el-drawer>
</template>

<script>
import envApi from '../../../../http/Environment'
import {
  ENV_CATEGORY,
  ENV_LEVELS,
  REGISTRY_TYPES,
  defaultParamsOf,
  defaultRegistry,
  paramFieldsOf,
} from './env-constants'

export default {
  name: 'UnifiedEnvDrawer',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    envData: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      form: {
        envName: '',
        envCode: '',
        envLevel: 1,
        envType: 2,
        params: {},
        registryList: [],
        remark: '',
      },
      maskedFlags: {},
      checking: false,
      saving: false,
      checkResult: null,
      levelOptions: ENV_LEVELS,
      registryTypes: REGISTRY_TYPES,
    }
  },
  computed: {
    isEdit() {
      return !!(this.envData && this.envData.envId)
    },
    paramFields() {
      return paramFieldsOf(this.form.envType)
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.init()
      }
    },
  },
  created() {
    // 规则依赖组件方法，放这里而非 data 上，便于访问 maskedFlags
    this.rules = {
      envName: [
        { required: true, message: '请输入环境名称', trigger: 'blur' },
        { max: 50, message: '环境名称最长 50 个字符', trigger: 'blur' },
      ],
      envCode: [
        { required: true, message: '请输入环境编码', trigger: 'blur' },
        {
          pattern: /^[a-z][a-z0-9-]{1,31}$/,
          message: '小写字母开头，仅含小写字母、数字、中划线，长度 2-32',
          trigger: 'blur',
        },
      ],
      envLevel: [
        { required: true, message: '请选择环境级别', trigger: 'change' },
      ],
      envType: [
        { required: true, message: '请选择部署类型', trigger: 'change' },
      ],
      params: [{ validator: this.validateParams, trigger: 'blur' }],
    }
  },
  methods: {
    init() {
      this.maskedFlags = {}
      this.checkResult = null
      this.checking = false
      this.saving = false
      if (this.isEdit) {
        const data = this.envData
        let params = data.envParams || {}
        if (typeof params === 'string') {
          try {
            params = JSON.parse(params)
          } catch (e) {
            params = {}
          }
        }
        const fields = paramFieldsOf(data.envType)
        const nextParams = {}
        fields.forEach((field) => {
          let value = params[field.key]
          value = value === undefined || value === null ? '' : value
          if (field.secret && value) {
            this.maskedFlags[field.key] = true
            value = ''
          }
          nextParams[field.key] = value
        })
        this.form = {
          envName: data.envName || '',
          envCode: data.envCode || '',
          envLevel: Number(data.envLevel) || 9,
          // radio 按 label 严格相等判选中，接口若返回字符串会导致选中项丢失
          envType: Number(data.envType) || 2,
          params: nextParams,
          registryList: (data.registryList || []).map((reg) => {
            const item = Object.assign(defaultRegistry(), reg)
            item.passwordMasked = !!reg.password
            item.password = ''
            return item
          }),
          remark: data.remark || '',
        }
      } else {
        const envType = 2
        this.form = {
          envName: '',
          envCode: '',
          envLevel: 1,
          envType: envType,
          params: defaultParamsOf(envType),
          registryList: [],
          remark: '',
        }
      }
      this.$nextTick(() => {
        if (this.$refs.form) {
          this.$refs.form.clearValidate()
        }
      })
    },
    placeholderOf(field) {
      if (field.secret && this.maskedFlags[field.key]) {
        return '已配置，留空表示不修改'
      }
      return field.placeholder
    },
    onTypeChange(envType) {
      this.form.params = defaultParamsOf(envType)
      this.maskedFlags = {}
      this.checkResult = null
      this.$nextTick(() => {
        if (this.$refs.form) {
          this.$refs.form.clearValidate()
        }
      })
    },
    validateParams(rule, value, callback) {
      const fields = this.paramFields
      for (let i = 0; i < fields.length; i++) {
        const field = fields[i]
        if (!field.required) {
          continue
        }
        const current = this.form.params[field.key]
        const hasValue = current !== undefined && current !== null && String(current).trim() !== ''
        const keepMasked = this.maskedFlags[field.key]
        if (!hasValue && !keepMasked) {
          callback(new Error('请完整填写连接配置：' + field.label))
          return
        }
      }
      callback()
    },
    addRegistry() {
      this.form.registryList.push(
        Object.assign(defaultRegistry(), { passwordMasked: false })
      )
    },
    removeRegistry(index) {
      this.form.registryList.splice(index, 1)
    },
    buildRegistryPayload() {
      return this.form.registryList.map((reg) => ({
        type: reg.type,
        name: reg.name,
        serverAddr: reg.serverAddr,
        namespace: reg.namespace,
        group: reg.group,
        username: reg.username,
        // 留空表示保持原密码（编辑场景）
        password: reg.password,
      }))
    },
    runCheck() {
      if (this.checking) {
        return
      }
      this.checking = true
      this.checkResult = null
      const payload = {
        envType: this.form.envType,
        envParams: Object.assign({}, this.form.params),
        registryList: this.buildRegistryPayload(),
      }
      if (this.isEdit) {
        payload.envId = this.envData.envId
      }
      envApi
        .checkEnv(payload)
        .then((res) => {
          const result = res && res.data
          if (result !== null && typeof result === 'object') {
            this.checkResult = {
              healthy: !!result.healthy,
              message: result.message || '',
            }
          } else {
            this.checkResult = {
              healthy: !!result,
              message: '',
            }
          }
        })
        .catch(() => {
          this.checkResult = { healthy: false, message: '检测请求失败' }
        })
        .finally(() => {
          this.checking = false
        })
    },
    submit() {
      this.$refs.form.validate((valid) => {
        if (!valid || this.saving) {
          return
        }
        for (let i = 0; i < this.form.registryList.length; i++) {
          const reg = this.form.registryList[i]
          if (!String(reg.serverAddr || '').trim()) {
            this.$notify.warning('请填写注册中心的服务地址，或移除该注册中心')
            return
          }
        }
        const payload = {
          envCategory: ENV_CATEGORY.UNIFIED,
          envName: this.form.envName,
          envCode: this.form.envCode,
          envLevel: this.form.envLevel,
          envType: this.form.envType,
          envParams: Object.assign({}, this.form.params),
          registryList: this.buildRegistryPayload(),
          remark: this.form.remark,
        }
        this.saving = true
        const request = this.isEdit
          ? envApi.updateEnv(this.envData.envId, payload)
          : envApi.createEnv(payload)
        request
          .then((res) => {
            const ok = res && (res.data !== false || res.code === 0 || res.code === '0')
            if (ok) {
              this.$notify.success(this.isEdit ? '修改统一环境成功' : '新增统一环境成功')
              this.$emit('saved')
              this.handleClose()
            } else {
              this.$notify.error(this.isEdit ? '修改统一环境失败' : '新增统一环境失败')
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
.env-drawer {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding: 0 20px 24px;
}

.env-form {
  flex: 1;
}

.form-section {
  padding: 16px;
  margin-bottom: 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
}

.form-section__title {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.section-head .form-section__title {
  margin: 0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.param-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}

.param-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.param-item__label {
  font-size: 12.5px;
  color: var(--wd-text-2);
}

.param-item__req {
  color: var(--wd-danger);
}

.field-hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.check-result {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.check-result__msg {
  font-size: 12.5px;
  color: var(--wd-text-2);
  word-break: break-all;
}

.registry-card {
  padding: 12px;
  margin-top: 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.registry-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.registry-card__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.empty-inline {
  margin-top: 8px;
  padding: 12px;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  font-size: 12.5px;
  color: var(--wd-text-3);
  text-align: center;
}

.drawer-foot {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0 0;
  margin-top: 8px;
  border-top: 1px solid var(--wd-border);
  background: var(--wd-bg);
}

.drawer-foot__hint {
  font-size: 12px;
  color: var(--wd-text-3);
}

.drawer-foot__actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.env-form ::v-deep .el-form-item {
  margin-bottom: 14px;
}

.env-form ::v-deep .form-section > .el-form-item:last-child,
.env-form ::v-deep .param-grid .el-form-item {
  margin-bottom: 0;
}
</style>
