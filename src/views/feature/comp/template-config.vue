<template>
  <div class="tpl-config" :class="{ 'is-readonly': !isEdit }">
    <el-form
      :model="infoForm"
      ref="infoForm"
      :rules="infoRule"
      size="small"
      :disabled="!isEdit"
      label-position="top"
      class="tpl-form"
    >
      <!-- 基本信息 -->
      <section class="tpl-section">
        <div class="tpl-section__head">
          <span class="tpl-section__icon is-brand">
            <i class="el-icon-tickets"></i>
          </span>
          <div class="tpl-section__heading">
            <div class="tpl-section__title">基本信息</div>
            <div class="tpl-section__sub">模版名称、调用方式与用途说明</div>
          </div>
        </div>
        <div class="tpl-section__body">
          <div class="tpl-grid">
            <el-form-item label="模版名称" prop="name" class="tpl-col-12">
              <el-input
                v-model="infoForm.name"
                placeholder="请输入模版名称"
                @input="dataChange"
              ></el-input>
            </el-form-item>

            <el-form-item label="模版类型" prop="invokeType" class="tpl-col-12">
              <div class="type-options" role="radiogroup">
                <button
                  v-for="item in typeOptions"
                  :key="item.value"
                  type="button"
                  class="type-option"
                  :class="{ 'is-active': infoForm.invokeType == item.value }"
                  :disabled="!isEdit"
                  @click="selectType(item.value)"
                >
                  <span class="type-option__icon">
                    <i :class="item.icon"></i>
                  </span>
                  <span class="type-option__text">
                    <span class="type-option__title">{{ item.label }}</span>
                    <span class="type-option__desc">{{ item.desc }}</span>
                  </span>
                  <i
                    v-if="infoForm.invokeType == item.value"
                    class="el-icon-check type-option__check"
                  ></i>
                </button>
              </div>
            </el-form-item>

            <el-form-item label="模版描述" prop="description" class="tpl-col-12">
              <el-input
                v-model="infoForm.description"
                placeholder="请输入模版功能描述"
                type="textarea"
                @input="dataChange"
                :autosize="{ minRows: 2, maxRows: 4 }"
              ></el-input>
            </el-form-item>
          </div>
        </div>
      </section>

      <!-- 请求配置 -->
      <section class="tpl-section">
        <div class="tpl-section__head">
          <span class="tpl-section__icon is-cyan">
            <i class="el-icon-connection"></i>
          </span>
          <div class="tpl-section__heading">
            <div class="tpl-section__title">
              {{ infoForm.invokeType == 1 ? '调用配置' : '请求配置' }}
            </div>
            <div class="tpl-section__sub">{{ requestSectionSub }}</div>
          </div>
        </div>
        <div class="tpl-section__body">
          <div class="tpl-grid">
            <el-form-item
              v-if="infoForm.invokeType == 3"
              label="关联模版"
              class="tpl-col-12"
            >
              <el-select
                v-model="infoForm.relatedId"
                placeholder="请选择关联的模版"
                @change="selectTemplate"
                clearable
              >
                <el-option
                  v-for="item in uploadTemplates"
                  :key="item.templateId"
                  :label="item.name"
                  :value="item.templateId"
                >
                </el-option>
              </el-select>
              <div
                v-if="infoForm.className || infoForm.methodName"
                class="related-meta"
              >
                <span v-if="infoForm.className" class="related-meta__item">
                  <span class="related-meta__label">类名</span>
                  <span class="related-meta__value">{{
                    infoForm.className
                  }}</span>
                </span>
                <span v-if="infoForm.methodName" class="related-meta__item">
                  <span class="related-meta__label">方法名</span>
                  <span class="related-meta__value">{{
                    infoForm.methodName
                  }}</span>
                </span>
              </div>
            </el-form-item>

            <el-form-item
              :label="infoForm.invokeType == 1 ? '类名' : 'Url'"
              prop="service"
              :class="infoForm.invokeType == 3 ? 'tpl-col-6' : 'tpl-col-8'"
            >
              <el-input
                v-model="infoForm.service"
                @input="dataChange"
                :placeholder="
                  infoForm.invokeType == 1 ? '请输入类名' : '请输入请求地址'
                "
              ></el-input>
            </el-form-item>

            <el-form-item
              label="方法"
              prop="method"
              :class="infoForm.invokeType == 3 ? 'tpl-col-6' : 'tpl-col-4'"
            >
              <el-input
                v-if="infoForm.invokeType == 1"
                v-model="infoForm.method"
                @input="dataChange"
                placeholder="请输入方法名"
              ></el-input>
              <el-select
                v-else
                v-model="infoForm.method"
                @change="dataChange"
                placeholder="请选择请求方法"
              >
                <el-option
                  v-for="item in httpMethods"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                >
                </el-option>
              </el-select>
            </el-form-item>
          </div>

          <div v-if="infoForm.invokeType != 1" class="tpl-subblock">
            <div class="tpl-subblock__head">
              <span class="tpl-subblock__title">请求 Header</span>
              <span class="tpl-subblock__hint">选填，键值对随请求一同发送</span>
            </div>
            <div class="kv-table">
              <div class="kv-row kv-row--head">
                <span>Header 名称</span>
                <span>默认值</span>
                <span v-if="isEdit"></span>
              </div>
              <div
                v-for="(item, index) in headerList"
                :key="index"
                class="kv-row"
              >
                <el-input
                  size="mini"
                  v-model="item.key"
                  @input="dataChange"
                  placeholder="如：Content-Type"
                ></el-input>
                <el-input
                  size="mini"
                  v-model="item.value"
                  @input="dataChange"
                  placeholder="请输入默认值"
                ></el-input>
                <el-button
                  v-if="isEdit"
                  type="text"
                  icon="el-icon-delete"
                  class="row-del"
                  title="移除该 Header"
                  @click="removeHeader(index)"
                ></el-button>
              </div>
              <div v-if="!headerList.length" class="kv-empty">
                {{ isEdit ? '暂无 Header，点击下方按钮添加' : '未配置 Header' }}
              </div>
            </div>
            <el-button
              v-if="isEdit"
              size="mini"
              icon="el-icon-plus"
              class="tpl-add-btn"
              @click="addHeader"
              >新增 Header</el-button
            >
          </div>
        </div>
      </section>

      <!-- 参数列表 -->
      <section class="tpl-section">
        <div class="tpl-section__head">
          <span class="tpl-section__icon is-purple">
            <i class="el-icon-s-operation"></i>
          </span>
          <div class="tpl-section__heading">
            <div class="tpl-section__title">
              参数列表
              <span class="tpl-section__count">{{
                infoForm.params ? infoForm.params.length : 0
              }}</span>
            </div>
            <div class="tpl-section__sub">
              定义执行点运行时的入参名称、类型、位置与默认值
            </div>
          </div>
        </div>
        <div class="tpl-section__body">
          <div class="param-table">
            <div class="param-row param-row--head">
              <span>参数名</span>
              <span>类型</span>
              <span>位置</span>
              <span>默认值</span>
              <span>描述</span>
              <span v-if="isEdit"></span>
            </div>
            <div
              v-for="(item, num) in infoForm.params"
              :key="num"
              class="param-row"
            >
              <el-input
                size="mini"
                @input="dataChange"
                v-model="item.paramKey"
                placeholder="请输入参数名"
              ></el-input>
              <el-select
                size="mini"
                v-model="item.type"
                placeholder="类型"
                @change="dataChange"
              >
                <el-option
                  v-for="type in paramTypeList"
                  :key="type.value"
                  :label="type.label"
                  :value="type.value"
                >
                </el-option>
              </el-select>
              <el-select
                size="mini"
                v-model="item.position"
                @change="dataChange"
                placeholder="位置"
              >
                <el-option
                  v-for="pos in positionList"
                  :key="pos.value"
                  :label="pos.label"
                  :value="pos.value"
                >
                </el-option>
              </el-select>
              <el-input
                size="mini"
                @input="dataChange"
                v-model="item.initValue"
                placeholder="请输入默认值"
              ></el-input>
              <el-input
                size="mini"
                v-model="item.description"
                placeholder="请输入参数描述"
                @input="dataChange"
              ></el-input>
              <el-button
                v-if="isEdit"
                type="text"
                icon="el-icon-delete"
                class="row-del"
                title="移除该参数"
                @click="deleteItem(num)"
              ></el-button>
            </div>
          </div>
          <el-button
            v-if="isEdit"
            size="mini"
            icon="el-icon-plus"
            class="tpl-add-btn"
            @click="addItem"
            >新增参数</el-button
          >
        </div>
      </section>

      <div v-if="isEdit && showActions" class="tpl-actions">
        <el-button size="small" @click="closeDialog">取消</el-button>
        <el-button
          size="small"
          type="primary"
          :icon="isCreate ? 'el-icon-plus' : 'el-icon-check'"
          @click="submit('infoForm')"
          >{{ isCreate ? '创建模版' : '保存修改' }}</el-button
        >
      </div>
    </el-form>
  </div>
</template>
<script>
import templateApi from '../../../http/Template'
export default {
  props: {
    config: Object,
    service: String,
    isEdit: Boolean,
    isCreate: {
      type: Boolean,
      default: false,
    },
    showActions: {
      type: Boolean,
      default: true,
    },
  },
  watch: {
    service: {
      handler(val) {
        this.serviceId = val
      },
      deep: true,
      immediate: true,
    },
    config: {
      handler(val) {
        let rowData = JSON.parse(JSON.stringify(val))
        if (rowData.headers && Object.keys(rowData.headers).length > 0) {
          let array = []
          Object.keys(rowData.headers).forEach((key) => {
            array.push({ key: key, value: rowData.headers[key] })
          })
          this.headerList = array
        } else {
          this.headerList = [{ key: '', value: '' }]
        }

        if (!rowData.params || rowData.params.length == 0) {
          this.infoForm = rowData
          this.infoForm.params = [
            { position: 'Body', initData: { data: '' }, initValue: '' },
          ]
          return
        }

        rowData.params.forEach((e) => {
          // 兼容旧版 defaultValue 结构，统一迁移到 initData
          if (!e.initData || typeof e.initData !== 'object') {
            const legacy =
              e.defaultValue && typeof e.defaultValue === 'object'
                ? e.defaultValue
                : {}
            e.initData = {}
            if (
              legacy.defaultValue !== undefined &&
              legacy.defaultValue !== null
            ) {
              e.initData.data = legacy.defaultValue
            }
            if (Array.isArray(legacy.range)) {
              e.initData.range = legacy.range
            }
          }
          if (e.defaultValue !== undefined) {
            delete e.defaultValue
          }
          if (e.initValue === undefined || e.initValue === null) {
            e.initValue =
              e.initData.data !== undefined && e.initData.data !== null
                ? e.initData.data
                : ''
          }
        })
        this.infoForm = rowData
      },
      deep: true,
      immediate: true,
    },
  },
  computed: {
    requestSectionSub() {
      if (this.infoForm.invokeType == 1) {
        return '填写被调用方法的类名、方法名与参数信息'
      }
      if (this.infoForm.invokeType == 3) {
        return '选择关联的插件模版，并补充请求地址与参数'
      }
      return '填写接口地址、请求方法、Header 与参数信息'
    },
  },
  data() {
    return {
      uploadTemplates: [],
      serviceId: '',
      infoForm: {},
      headerList: [],
      typeOptions: [
        {
          value: 1,
          label: '本地方法调用',
          desc: '反射调用服务内部 Java 方法',
          icon: 'el-icon-cpu',
        },
        {
          value: 2,
          label: 'HTTP调用',
          desc: '按接口地址发起 HTTP 请求',
          icon: 'el-icon-connection',
        },
        {
          value: 3,
          label: '关联模版',
          desc: '复用已上传的插件模版',
          icon: 'el-icon-link',
        },
      ],
      infoRule: {
        name: [{ required: true, message: '请输入模版名称', trigger: 'blur' }],
        invokeType: [
          { required: true, message: '请选择执行类型', trigger: 'blur' },
        ],
        service: [{ required: true, message: '此项不能为空', trigger: 'blur' }],
        method: [{ required: true, message: '此项不能为空', trigger: 'blur' }],
        description: [
          { required: true, message: '模版描述不能为空', trigger: 'blur' },
        ],
      },
      paramTypeList: [
        { label: 'String', value: 'String' },
        { label: 'Map', value: 'Map' },
        { label: 'Array', value: 'Array' },
        { label: 'Integer', value: 'Integer' },
        { label: 'Long', value: 'Long' },
        { label: 'Float', value: 'Float' },
        { label: 'Double', value: 'Double' },
        { label: 'Boolean', value: 'Boolean' },
        { label: 'Object', value: 'Object' },
      ],
      httpMethods: [
        { label: 'POST', value: 'POST' },
        { label: 'GET', value: 'GET' },
        { label: 'PUT', value: 'PUT' },
        { label: 'DELETE', value: 'DELETE' },
      ],
      positionList: [
        { label: 'Body', value: 'Body' },
        { label: 'Path', value: 'Path' },
        { label: 'Query', value: 'Query' },
        { label: 'Header', value: 'Header' },
      ],
      pluginType: 5,
    }
  },
  methods: {
    selectType(type) {
      if (!this.isEdit || this.infoForm.invokeType === type) {
        return
      }
      this.infoForm.invokeType = type
      this.changeType(type)
    },
    selectTemplate() {
      this.infoForm.className = ''
      this.infoForm.methodName = ''
      this.uploadTemplates.forEach((e) => {
        if (e.templateId == this.infoForm.relatedId) {
          this.infoForm.className = e.service
          this.infoForm.methodName = e.method
        }
      })
    },
    changeType(type) {
      if (type != 3) {
        this.infoForm.relatedId = ''
        this.infoForm.className = ''
        this.infoForm.methodName = ''
      }
      templateApi.getTemplateByType(this.pluginType).then((res) => {
        this.uploadTemplates = res.data
      })
      this.dataChange()
    },
    isEmpty(value) {
      return !value || value == '' || value == null
    },
    removeHeader(index) {
      this.headerList.splice(index, 1)
    },
    addHeader() {
      this.headerList.push({ key: '', value: '' })
    },
    deleteItem(index) {
      this.infoForm.params.splice(index, 1)
    },
    addItem() {
      this.infoForm.params.push({
        position: 'Body',
        initData: { data: '' },
        initValue: '',
      })
    },
    dataChange() {
      let data = JSON.parse(JSON.stringify(this.infoForm))
      data.params.forEach((e) => {
        const initData =
          e.initData && typeof e.initData === 'object' ? e.initData : {}
        e.initData = Object.assign({}, initData, {
          data: e.initValue,
        })
      })

      let header = {}
      this.headerList.forEach((e) => {
        if (!e.key) {
          e.key = ''
        }
        if (!e.value) {
          e.value = ''
        }
        header[e.key] = e.value
      })
      data.headers = header
      this.$emit('dataChange', data)
    },
    submit(infoForm) {
      this.$refs[infoForm].validate((valid) => {
        if (!valid) {
          return false
        }

        let requestParam = JSON.parse(JSON.stringify(this.infoForm))

        let array = []
        requestParam.params.forEach((e) => {
          const initData =
            e.initData && typeof e.initData === 'object' ? e.initData : {}
          const nextInitData = Object.assign({}, initData, {
            data:
              e.initValue !== undefined && e.initValue !== null
                ? e.initValue
                : '',
          })
          if (e.type == 'Map' && this.isEmpty(nextInitData.data)) {
            nextInitData.data = '{}'
          }
          e.initData = nextInitData
          delete e.initValue
          delete e.range

          if (e.paramKey) {
            array.push(e)
          }
        })
        requestParam.params = array

        let headers = {}
        if (this.headerList.length > 0) {
          this.headerList.forEach((e) => {
            if (this.isEmpty(e.key) || this.isEmpty(e.value)) {
              return
            }
            headers[e.key] = e.value
          })
        }
        requestParam.owner = this.serviceId
        requestParam.headers = headers

        if (!this.isCreate) {
          templateApi.updateTemplate(requestParam).then(() => {
            this.$notify.success({ message: `修改成功`, showClose: true })
            this.$emit('complete')
          })
          return
        }

        templateApi.createTemplate(requestParam).then(() => {
          this.$notify.success({ message: `添加成功`, showClose: true })
          this.$emit('complete')
        })
      })
    },
    closeDialog() {
      this.infoForm = {
        params: [{ position: 'Body', initData: { data: '' }, initValue: '' }],
      }
      this.$emit('complete')
    },
  },
  created() {
    this.changeType(3)
  },
}
</script>
<style lang="less" scoped>
.tpl-config {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tpl-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* ---------------------------------------------------------------- 分区卡片 */
.tpl-section {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow: hidden;
}

.tpl-section__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px 0;
}

.tpl-section__icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: var(--wd-radius-xs);
  font-size: 15px;

  &.is-brand {
    color: var(--wd-brand-hover);
    background: var(--wd-brand-soft);
  }

  &.is-cyan {
    color: var(--wd-brand-cyan);
    background: var(--wd-brand-cyan-soft);
  }

  &.is-purple {
    color: var(--wd-purple);
    background: var(--wd-purple-soft);
  }
}

.tpl-section__heading {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tpl-section__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.tpl-section__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: var(--wd-purple-soft);
  color: var(--wd-purple);
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
}

.tpl-section__sub {
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--wd-text-3);
}

.tpl-section__body {
  padding: 12px 16px 14px;
}

/* ---------------------------------------------------------------- 表单栅格 */
.tpl-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
}

.tpl-col-4 {
  flex: 0 0 calc((100% - 24px) / 3);
  max-width: calc((100% - 24px) / 3);
}

.tpl-col-6 {
  flex: 0 0 calc((100% - 12px) / 2);
  max-width: calc((100% - 12px) / 2);
}

.tpl-col-8 {
  flex: 0 0 calc((200% - 12px) / 3);
  max-width: calc((200% - 12px) / 3);
}

.tpl-col-12 {
  flex: 0 0 100%;
  max-width: 100%;
}

.tpl-form ::v-deep .el-form-item {
  margin-bottom: 14px;
}

.tpl-form ::v-deep .el-form-item .el-form-item__label {
  padding: 0 0 5px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--wd-text-2);
}

.tpl-form ::v-deep .el-form-item__content {
  line-height: normal;
}

.tpl-form ::v-deep .el-form-item__error {
  padding-top: 2px;
  font-size: 11px;
  line-height: 1.2;
}

.tpl-form ::v-deep .el-select {
  width: 100%;
}

.tpl-form ::v-deep .el-textarea__inner {
  resize: vertical;
}

/* 只读态（查看模版）保证文字可读 */
.tpl-config.is-readonly
  ::v-deep
  .el-input.is-disabled
  .el-input__inner,
.tpl-config.is-readonly
  ::v-deep
  .el-textarea.is-disabled
  .el-textarea__inner {
  color: var(--wd-text-1);
  -webkit-text-fill-color: var(--wd-text-1);
  background-color: var(--wd-surface-2);
  border-color: var(--wd-border);
  cursor: default;
}

.tpl-config.is-readonly ::v-deep .el-input.is-disabled .el-input__suffix {
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------ 模版类型选择 */
.type-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
}

.type-option {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease,
    box-shadow 0.16s ease;

  &:hover:not(:disabled) {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-3);
  }

  &:disabled {
    cursor: not-allowed;
  }

  &.is-active {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    box-shadow: 0 0 0 2px var(--wd-brand-soft);
  }
}

.type-option__icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 14px;
  transition: color 0.16s ease, background 0.16s ease;
}

.type-option.is-active .type-option__icon {
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
}

.type-option__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.type-option__title {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.type-option__desc {
  font-size: 11px;
  line-height: 1.4;
  color: var(--wd-text-3);
}

.type-option.is-active .type-option__title {
  color: var(--wd-brand-hover);
}

.type-option__check {
  flex-shrink: 0;
  margin-top: 1px;
  font-size: 12px;
  font-weight: 700;
  color: var(--wd-brand-hover);
}

.tpl-config.is-readonly .type-option:disabled {
  cursor: default;
}

.tpl-config.is-readonly .type-option:disabled:not(.is-active) {
  opacity: 0.55;
}

/* ------------------------------------------------------------ 关联模版信息 */
.related-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.related-meta__item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 3px 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  font-size: 11.5px;
  line-height: 1.4;
}

.related-meta__label {
  flex-shrink: 0;
  color: var(--wd-text-3);
}

.related-meta__value {
  font-family: var(--wd-font-mono);
  color: var(--wd-text-1);
  word-break: break-all;
}

/* ---------------------------------------------------------------- 子区块头 */
.tpl-subblock {
  margin-top: 2px;
}

.tpl-subblock__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}

.tpl-subblock__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.tpl-subblock__hint {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------ Header 键值表 */
.kv-table,
.param-table {
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
  overflow-x: auto;
}

.kv-row,
.param-row {
  display: grid;
  align-items: center;
  gap: 8px;
  min-width: 560px;
  padding: 6px 10px;
  border-top: 1px solid var(--wd-border);
}

.kv-row {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr) 28px;
}

.tpl-config.is-readonly .kv-row {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
}

.kv-row--head,
.param-row--head {
  border-top: none;
  padding-top: 8px;
  padding-bottom: 8px;
  background: var(--wd-surface-2);
  font-size: 11.5px;
  font-weight: 500;
  color: var(--wd-text-3);
}

.kv-row:not(.kv-row--head):hover,
.param-row:not(.param-row--head):hover {
  background: var(--wd-overlay);
}

.kv-empty {
  padding: 14px 10px;
  border-top: 1px solid var(--wd-border);
  font-size: 12px;
  color: var(--wd-text-3);
  text-align: center;
}

/* ---------------------------------------------------------------- 参数列表 */
.param-row {
  grid-template-columns: minmax(0, 1.15fr) 96px 86px minmax(0, 1fr) minmax(
      0,
      1.15fr
    ) 28px;
  min-width: 660px;
}

.tpl-config.is-readonly .param-row {
  grid-template-columns: minmax(0, 1.15fr) 96px 86px minmax(0, 1fr) minmax(
      0,
      1.15fr
    );
}

.param-row ::v-deep .el-input__inner,
.param-row ::v-deep .el-select .el-input__inner {
  font-size: 12px;
}

.row-del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 26px;
  padding: 0;
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  font-size: 13px;

  &:hover,
  &:focus {
    color: var(--wd-danger) !important;
    background: var(--wd-danger-soft);
  }
}

/* ---------------------------------------------------------------- 新增按钮 */
.tpl-add-btn {
  width: 100%;
  margin-top: 10px;
  border-style: dashed;
  border-color: var(--wd-border-strong);
  background: transparent;
  color: var(--wd-text-2);

  &:hover,
  &:focus {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

/* ---------------------------------------------------------------- 底部操作 */
.tpl-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 2px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}
</style>
