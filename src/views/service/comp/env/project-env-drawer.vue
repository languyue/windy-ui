<template>
  <el-drawer
    :visible="visible"
    :title="isEdit ? '编辑项目环境' : '新增项目环境'"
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
            <el-form-item label="环境昵称" prop="envName">
              <el-input
                v-model="form.envName"
                maxlength="30"
                placeholder="如：订单重构联调环境"
              />
              <p class="field-hint">可随时修改，未归档环境之间昵称全局唯一</p>
            </el-form-item>
            <el-form-item label="环境编码">
              <div class="readonly-code">
                <span v-if="form.envCode" class="text-mono">{{
                  form.envCode
                }}</span>
                <span v-else class="field-hint">保存后系统自动生成</span>
              </div>
              <p class="field-hint">
                由系统生成、不可修改，用于派生 namespace / 目录 / 注册视图
              </p>
            </el-form-item>
            <el-form-item label="关联统一环境" prop="baselineEnvId">
              <el-select
                v-model="form.baselineEnvId"
                :disabled="isEdit"
                filterable
                :loading="baselineLoading"
                placeholder="选择要继承连接配置的开发统一环境"
                style="width: 100%"
                @change="onBaselineChange"
              >
                <el-option
                  v-for="item in baselineOptions"
                  :key="item.envId"
                  :label="item.envName + '（' + item.envCode + '）'"
                  :value="item.envId"
                >
                  <span class="baseline-option">
                    <span class="baseline-option__name">{{
                      item.envName
                    }}</span>
                    <span class="baseline-option__meta text-mono">{{
                      item.envCode
                    }}</span>
                    <el-tag size="mini" type="info">{{
                      envTypeLabel(item.envType)
                    }}</el-tag>
                  </span>
                </el-option>
              </el-select>
              <p class="field-hint">
                {{
                  isEdit
                    ? '关联后不可更换'
                    : '仅展示开发级别的统一环境，项目环境将继承其连接配置与凭据'
                }}
              </p>
            </el-form-item>
            <el-form-item label="路由模式" prop="fallbackMode">
              <el-radio-group
                v-model="form.fallbackMode"
                class="route-mode-group"
              >
                <el-radio
                  v-for="opt in fallbackOptions"
                  :key="opt.value"
                  :label="opt.value"
                  :disabled="opt.disabled"
                  class="route-mode-radio"
                >
                  {{ opt.label }}
                </el-radio>
              </el-radio-group>
              <p class="field-hint">{{ currentFallbackDesc }}</p>
            </el-form-item>
            <el-form-item v-if="!isEdit" label="到期时间" prop="expireAt">
              <el-date-picker
                v-model="form.expireAt"
                type="datetime"
                value-format="yyyy-MM-dd HH:mm:ss"
                format="yyyy-MM-dd HH:mm:ss"
                :picker-options="expirePickerOptions"
                placeholder="默认 1 个月后到期"
                style="width: 100%"
              />
              <p class="field-hint">
                到期将自动归档并回收资源；续期需创建人本人操作
              </p>
            </el-form-item>
            <el-form-item label="入口地址">
              <el-input
                v-model="form.entryUrl"
                maxlength="255"
                placeholder="可选，如 http://host:20001 或 http://xxx.proj.example.com"
              />
              <p class="field-hint">
                入口只做登记，方便测试人员访问；不自动部署代理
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

        <!-- 继承与派生预览 -->
        <section v-if="baseline" class="form-section">
          <h3 class="form-section__title">继承与派生</h3>
          <div class="derive-grid">
            <div class="derive-item">
              <span class="derive-item__label">部署类型</span>
              <span class="derive-item__value">{{
                envTypeLabel(envType)
              }}</span>
            </div>
            <div class="derive-item">
              <span class="derive-item__label">继承自</span>
              <span class="derive-item__value"
                >{{ baseline.envName }}
                <span class="text-mono text-muted">{{
                  baseline.envCode
                }}</span></span
              >
            </div>
            <div class="derive-item">
              <span class="derive-item__label">{{
                envType == 2 ? '集群地址' : '目标主机'
              }}</span>
              <span class="derive-item__value text-mono">{{
                baselineTarget
              }}</span>
            </div>
            <div class="derive-item">
              <span class="derive-item__label">{{
                envType == 2 ? '隔离 namespace' : '隔离目录'
              }}</span>
              <span class="derive-item__value text-mono">{{
                isolatedPath
              }}</span>
            </div>
            <div v-if="form.fallbackMode == 2" class="derive-item">
              <span class="derive-item__label">注册视图</span>
              <span class="derive-item__value text-mono">{{
                registryViewText
              }}</span>
            </div>
            <div v-if="envType == 1" class="derive-item">
              <span class="derive-item__label">端口分配</span>
              <span class="derive-item__value">{{
                sshPortRangeText
              }}</span>
            </div>
          </div>
          <p class="field-hint">
            项目环境继承关联统一环境的连接配置与凭据，只需覆盖以上隔离项；凭据不在项目环境中重复保存
          </p>
        </section>

        <!-- 成员与权限 -->
        <section class="form-section">
          <h3 class="form-section__title">成员与权限</h3>
          <p class="field-hint">
            所有登录用户可见；仅负责人、成员与平台管理员可部署、编辑、归档，续期仅负责人可操作
          </p>
          <div class="member-block">
            <div class="member-block__label">成员（除负责人外）</div>
            <user-search :users="memberUsers" @chooseUser="onMembersChange" />
          </div>
          <div v-if="isEdit" class="member-block">
            <div class="member-block__label">负责人</div>
            <el-select
              v-model="form.ownerId"
              filterable
              placeholder="选择负责人（可转交）"
              style="width: 100%"
            >
              <el-option
                v-for="item in ownerOptions"
                :key="item.userId"
                :label="item.name"
                :value="item.userId"
              >
                <span class="baseline-option">
                  <span class="baseline-option__name">{{ item.name }}</span>
                  <span class="baseline-option__meta text-mono">{{
                    item.userId
                  }}</span>
                  <el-tag
                    v-if="item.userId == originalOwnerId"
                    size="mini"
                    type="info"
                    >当前负责人</el-tag
                  >
                </span>
              </el-option>
            </el-select>
            <p class="field-hint">
              转交负责人后原负责人自动变为成员，续期权限随负责人转移
            </p>
          </div>
        </section>
      </el-form>

      <footer class="drawer-foot">
        <span class="drawer-foot__hint">{{
          isEdit
            ? '保存后立即生效'
            : '保存后自动准备资源并生成环境编码'
        }}</span>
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
import userSearch from '../../../../components/user-search.vue'
import {
  ENV_CATEGORY,
  ENV_TYPES,
  FALLBACK_MODE,
  FALLBACK_META,
  envTypeLabel,
  plusDays,
} from './env-constants'

export default {
  name: 'ProjectEnvDrawer',
  components: { userSearch },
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
    const validateExpire = (rule, value, callback) => {
      if (this.isEdit) {
        callback()
        return
      }
      if (!value) {
        callback(new Error('请选择到期时间'))
        return
      }
      const time = new Date(String(value).replace(/-/g, '/')).getTime()
      if (!time || time <= Date.now()) {
        callback(new Error('到期时间必须晚于当前时间'))
        return
      }
      callback()
    }
    return {
      form: {
        envName: '',
        envCode: '',
        baselineEnvId: '',
        fallbackMode: 1,
        expireAt: '',
        entryUrl: '',
        remark: '',
        ownerId: '',
      },
      baselineOptions: [],
      baselineLoading: false,
      memberUsers: [],
      originalOwnerId: '',
      originalOwnerName: '',
      saving: false,
      rules: {
        envName: [
          { required: true, message: '请输入环境昵称', trigger: 'blur' },
          { max: 30, message: '昵称最长 30 个字符', trigger: 'blur' },
        ],
        baselineEnvId: [
          { required: true, message: '请选择关联统一环境', trigger: 'change' },
        ],
        fallbackMode: [
          { required: true, message: '请选择路由模式', trigger: 'change' },
        ],
        expireAt: [{ validator: validateExpire, trigger: 'change' }],
      },
      expirePickerOptions: {
        disabledDate(time) {
          return time.getTime() < Date.now() - 24 * 3600 * 1000
        },
      },
    }
  },
  computed: {
    isEdit() {
      return !!(this.envData && this.envData.envId)
    },
    baseline() {
      if (!this.form.baselineEnvId) {
        return null
      }
      const found = this.baselineOptions.find(
        (item) => item.envId == this.form.baselineEnvId
      )
      if (found) {
        return found
      }
      if (this.isEdit && this.envData.baselineEnvId == this.form.baselineEnvId) {
        return {
          envId: this.envData.baselineEnvId,
          envName: this.envData.baselineEnvName || this.envData.baselineEnvId,
          envCode: this.envData.baselineEnvCode || '',
          envType: this.envData.envType,
          envParams: {},
          registryList: this.envData.registryList || [],
        }
      }
      return null
    },
    envType() {
      if (this.isEdit && this.envData.envType) {
        return this.envData.envType
      }
      return this.baseline ? this.baseline.envType : ENV_TYPES.K8S
    },
    baselineHasRegistry() {
      const list = (this.baseline && this.baseline.registryList) || []
      return list.length > 0
    },
    fallbackOptions() {
      if (this.envType == ENV_TYPES.SSH) {
        const options = []
        if (this.baselineHasRegistry) {
          options.push({
            value: FALLBACK_MODE.REGISTRY_NAMESPACE,
            label: FALLBACK_META[2].label,
            disabled: false,
          })
        }
        options.push({
          value: FALLBACK_MODE.NONE,
          label: FALLBACK_META[0].label,
          disabled: false,
        })
        return options
      }
      return [
        {
          value: FALLBACK_MODE.K8S_SERVICE,
          label: FALLBACK_META[1].label,
          disabled: false,
        },
        {
          value: FALLBACK_MODE.REGISTRY_NAMESPACE,
          label: FALLBACK_META[2].label,
          disabled: !this.baselineHasRegistry,
        },
        {
          value: FALLBACK_MODE.NONE,
          label: FALLBACK_META[0].label,
          disabled: false,
        },
      ]
    },
    currentFallbackDesc() {
      if (this.form.fallbackMode == FALLBACK_MODE.REGISTRY_NAMESPACE && !this.baselineHasRegistry) {
        return '关联的统一环境未配置注册中心（Nacos / Zookeeper），该模式不可用'
      }
      const meta = FALLBACK_META[this.form.fallbackMode] || {}
      let desc = meta.desc || ''
      if (this.envType == ENV_TYPES.SSH && this.form.fallbackMode == FALLBACK_MODE.REGISTRY_NAMESPACE) {
        desc += '；SSH 环境仅支持此路由模式'
      }
      return desc
    },
    baselineParams() {
      let params = (this.baseline && this.baseline.envParams) || {}
      if (typeof params === 'string') {
        try {
          params = JSON.parse(params)
        } catch (e) {
          params = {}
        }
      }
      return params
    },
    baselineTarget() {
      const params = this.baselineParams
      if (this.envType == ENV_TYPES.K8S) {
        return params.apiService || '—'
      }
      if (!params.sshIp) {
        return '—'
      }
      const user = params.user ? params.user + '@' : ''
      const port = params.sshPort ? ':' + params.sshPort : ''
      return user + params.sshIp + port
    },
    isolatedPath() {
      const code = this.form.envCode || 'proj-xxxxxxxx'
      if (this.envType == ENV_TYPES.K8S) {
        return code
      }
      const basePath = this.baselineParams.remotePath || '/opt/app'
      return basePath + '/windy/' + code
    },
    registryViewText() {
      const code = this.form.envCode || 'proj-xxxxxxxx'
      return 'Nacos: windy-' + code + ' / ZK: /windy/' + code
    },
    sshPortRangeText() {
      const range = this.baselineParams.portRange
      return range
        ? '从端口段 ' + range + ' 自动分配空闲端口'
        : '关联的统一环境未配置端口段，部署时需先补充 portRange'
    },
    ownerOptions() {
      const list = []
      if (this.originalOwnerId) {
        list.push({
          userId: this.originalOwnerId,
          name: this.originalOwnerName || this.originalOwnerId,
        })
      } else if (this.form.ownerId) {
        list.push({ userId: this.form.ownerId, name: this.form.ownerId })
      }
      this.memberUsers.forEach((item) => {
        if (item.userId == this.originalOwnerId) {
          return
        }
        list.push({ userId: item.userId, name: item.name || item.userId })
      })
      return list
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
    envTypeLabel(type) {
      return envTypeLabel(type)
    },
    init() {
      this.saving = false
      this.originalOwnerId = ''
      this.originalOwnerName = ''
      this.memberUsers = []
      if (this.isEdit) {
        const data = this.envData
        const members = (data.members || []).filter(
          (m) => m.role != 'OWNER' && m.userId != data.ownerId
        )
        this.memberUsers = members.map((m) => ({
          userId: m.userId,
          name: m.nickName || m.userName || m.userId,
        }))
        this.originalOwnerId = data.ownerId || ''
        this.originalOwnerName = data.ownerName || data.ownerId || ''
        this.form = {
          envName: data.envName || '',
          envCode: data.envCode || '',
          baselineEnvId: data.baselineEnvId || '',
          fallbackMode:
            data.fallbackMode === undefined || data.fallbackMode === null
              ? 1
              : data.fallbackMode,
          expireAt: data.expireAt || '',
          entryUrl: data.entryUrl || '',
          remark: data.remark || '',
          ownerId: data.ownerId || '',
        }
      } else {
        this.form = {
          envName: '',
          envCode: '',
          baselineEnvId: '',
          fallbackMode: FALLBACK_MODE.K8S_SERVICE,
          expireAt: plusDays(null, 30),
          entryUrl: '',
          remark: '',
          ownerId: '',
        }
      }
      this.loadBaselines()
      this.$nextTick(() => {
        if (this.$refs.form) {
          this.$refs.form.clearValidate()
        }
      })
    },
    loadBaselines() {
      this.baselineLoading = true
      envApi
        .getUnifiedAll()
        .then((res) => {
          let list = (res && res.data) || []
          if (!Array.isArray(list)) {
            list = list.list || []
          }
          // 项目环境仅允许关联开发级别的统一环境
          list = list.filter((item) => item && item.envLevel == 1)
          this.baselineOptions = list
          if (
            !this.isEdit &&
            !this.form.baselineEnvId &&
            list.length === 1
          ) {
            this.form.baselineEnvId = list[0].envId
            this.onBaselineChange()
          }
        })
        .catch(() => {
          this.baselineOptions = []
        })
        .finally(() => {
          this.baselineLoading = false
        })
    },
    onBaselineChange() {
      if (this.isEdit) {
        return
      }
      if (this.envType == ENV_TYPES.SSH) {
        this.form.fallbackMode = this.baselineHasRegistry
          ? FALLBACK_MODE.REGISTRY_NAMESPACE
          : FALLBACK_MODE.NONE
      } else {
        this.form.fallbackMode = FALLBACK_MODE.K8S_SERVICE
      }
    },
    onMembersChange(list) {
      this.memberUsers = (list || []).map((item) => ({
        userId: item.userId,
        name: item.name || item.userId,
      }))
      if (
        this.form.ownerId &&
        this.form.ownerId != this.originalOwnerId &&
        !this.ownerOptions.some((item) => item.userId == this.form.ownerId)
      ) {
        this.form.ownerId = this.originalOwnerId || ''
      }
    },
    onClearUser(user) {
      if (!user) {
        return
      }
      this.memberUsers = this.memberUsers.filter(
        (item) => item.userId != user.userId
      )
      this.onMembersChange(this.memberUsers)
    },
    submit() {
      this.$refs.form.validate((valid) => {
        if (!valid || this.saving) {
          return
        }
        if (this.form.fallbackMode == FALLBACK_MODE.REGISTRY_NAMESPACE && !this.baselineHasRegistry) {
          this.$notify.warning('关联的统一环境未配置注册中心，无法选择该路由模式')
          return
        }
        const members = this.memberUsers.map((item) => ({ userId: item.userId }))
        let payload
        if (this.isEdit) {
          const ownerId = this.form.ownerId || this.originalOwnerId
          const nextMembers = this.memberUsers
            .filter((item) => item.userId != ownerId)
            .map((item) => ({ userId: item.userId }))
          // 转交负责人时，原负责人自动转为成员一并提交
          if (
            ownerId &&
            ownerId != this.originalOwnerId &&
            this.originalOwnerId &&
            !nextMembers.some((m) => m.userId == this.originalOwnerId)
          ) {
            nextMembers.push({ userId: this.originalOwnerId })
          }
          payload = {
            envName: this.form.envName,
            fallbackMode: this.form.fallbackMode,
            entryUrl: this.form.entryUrl,
            remark: this.form.remark,
            ownerId: ownerId,
            members: nextMembers,
          }
        } else {
          payload = {
            envCategory: ENV_CATEGORY.PROJECT,
            envName: this.form.envName,
            baselineEnvId: this.form.baselineEnvId,
            fallbackMode: this.form.fallbackMode,
            expireAt: this.form.expireAt,
            entryUrl: this.form.entryUrl,
            remark: this.form.remark,
            members: members,
          }
        }
        this.saving = true
        const request = this.isEdit
          ? envApi.updateEnv(this.envData.envId, payload)
          : envApi.createEnv(payload)
        request
          .then((res) => {
            const ok = res && (res.data !== false || res.code === 0 || res.code === '0')
            if (ok) {
              this.$notify.success(
                this.isEdit ? '修改项目环境成功' : '项目环境创建成功'
              )
              this.$emit('saved')
              this.handleClose()
            } else {
              this.$notify.error(
                this.isEdit ? '修改项目环境失败' : '项目环境创建失败'
              )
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

.route-mode-group {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
}

.route-mode-group ::v-deep .el-radio {
  display: flex;
  align-items: center;
  height: 24px;
  margin: 0;
  line-height: 24px;
}

.route-mode-group ::v-deep .el-radio__label {
  padding-left: 8px;
  font-size: 13px;
}

.route-mode-group ::v-deep .el-radio.is-disabled .el-radio__label {
  color: var(--wd-text-3);
  cursor: not-allowed;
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

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.field-hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.readonly-code {
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 10px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-size: 12.5px;
  color: var(--wd-text-1);
}

.readonly-code .field-hint {
  margin: 0;
}

.baseline-option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.baseline-option__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.baseline-option__meta {
  font-size: 11px;
  color: var(--wd-text-3);
}

.derive-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}

.derive-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.derive-item__label {
  font-size: 12px;
  color: var(--wd-text-3);
}

.derive-item__value {
  font-size: 13px;
  color: var(--wd-text-1);
  word-break: break-all;
}

.member-block {
  margin-top: 10px;
}

.member-block__label {
  margin-bottom: 6px;
  font-size: 12.5px;
  color: var(--wd-text-2);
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

.env-form ::v-deep .el-form-item__content {
  line-height: 1.5;
}
</style>
