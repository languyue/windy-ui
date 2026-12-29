<template>
  <div class="fpe" :class="'fpe--' + (data.type || 'String')">
    <!-- 旧版枚举数组（type 为 Array，但带 range/下拉选项，例如 Http 请求的 method） -->
    <div v-if="isEnumArray" class="fpe__scalar">
      <el-select
        v-model="data.value"
        class="fpe__select"
        size="mini"
        :disabled="!isEdit"
        :placeholder="placeholderText"
        @change="notifyData"
      >
        <el-option
          v-for="item in enumOptions"
          :key="item"
          :label="item"
          :value="item"
        />
      </el-select>
    </div>

    <!-- 数组类型 -->
    <div v-else-if="data.type == 'Array'" class="fpe__array">
      <template v-if="isObjectArray">
        <div
          v-for="(valueItem, order) in data.value"
          :key="order"
          class="fpe__array-item"
        >
          <div class="fpe__array-head">
            <span class="fpe__array-index">#{{ order + 1 }}</span>
            <button
              v-if="isEdit"
              type="button"
              class="fpe__text-btn is-danger"
              @click="deleteArray(order)"
            >
              <i class="el-icon-delete"></i>
              <span>删除</span>
            </button>
          </div>
          <div class="fpe__fields">
            <div
              v-for="(obj, index) in valueItem.rangeList"
              :key="index"
              class="fpe__field"
            >
              <div class="fpe__field-label" :title="obj.paramKey">
                {{ obj.paramKey }}
              </div>
              <div class="fpe__field-control">
                <FeatureParamEditor
                  :point="pointId"
                  :feature="obj"
                  :case="caseId"
                  :isEdit="isEdit"
                  @refreshData="refreshArrayValue($event, order)"
                />
              </div>
            </div>
          </div>
        </div>
      </template>
      <template v-else>
        <div
          v-for="(item, index) in paramList"
          :key="index"
          class="fpe__list-row"
        >
          <el-input
            size="mini"
            :disabled="!isEdit"
            v-model="item.content"
            placeholder="请输入数组元素"
            @input="refreshList"
            @pointerdown.stop.native
          />
          <button
            v-if="isEdit"
            type="button"
            class="fpe__icon-btn is-danger"
            title="删除元素"
            @click="deleteList(index)"
          >
            <i class="el-icon-delete"></i>
          </button>
        </div>
      </template>
      <button
        v-if="isEdit"
        type="button"
        class="fpe__add"
        @click="addParam"
      >
        <i class="el-icon-plus"></i>
        <span>{{ isObjectArray ? '新增数组项' : '新增元素' }}</span>
      </button>
    </div>

    <!-- Object 类型 -->
    <div v-else-if="data.type == 'Object'" class="fpe__object">
      <div v-if="paramList.length > 0" class="fpe__fields">
        <div
          v-for="(obj, index) in paramList"
          :key="index"
          class="fpe__field"
        >
          <div class="fpe__field-label" :title="obj.paramKey">
            {{ obj.paramKey }}
          </div>
          <div class="fpe__field-control">
            <FeatureParamEditor
              :point="pointId"
              :feature="obj"
              :case="caseId"
              :isEdit="isEdit"
              @refreshData="refreshObjectValue"
            />
          </div>
        </div>
      </div>
      <div v-else class="fpe__json">
        <el-input
          :key="objId"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 8 }"
          :disabled="!isEdit"
          v-model="data.valueString"
          class="fpe__json-input"
          placeholder='请输入 JSON 内容，如 {"key": "value"}'
          @input="inputJson"
          @pointerdown.stop.native
        />
        <div v-if="data.verify === false" class="fpe__json-error">
          <i class="el-icon-warning-outline"></i>
          <span>JSON 格式错误</span>
        </div>
      </div>
    </div>

    <!-- Map 类型 -->
    <div v-else-if="data.type == 'Map'" class="fpe__map">
      <div
        v-for="(item, num) in paramList"
        :key="num"
        class="fpe__map-row"
      >
        <el-input
          size="mini"
          :disabled="!isEdit"
          v-model="item.keyName"
          placeholder="键"
          @input="notifyData"
          @pointerdown.stop.native
        />
        <span class="fpe__map-sep">:</span>
        <el-input
          size="mini"
          :disabled="!isEdit"
          v-model="item.keyValue"
          placeholder="值"
          @input="notifyData"
          @pointerdown.stop.native
        />
        <el-select
          v-if="isEdit"
          v-model="item.valueType"
          size="mini"
          class="fpe__map-type"
          @change="notifyData"
        >
          <el-option label="字符串" value="String" />
          <el-option label="整数" value="Integer" />
          <el-option label="布尔值" value="Boolean" />
          <el-option label="浮点数" value="Float" />
        </el-select>
        <span v-else class="fpe__map-type-tag">
          {{ typeLabel(item.valueType) }}
        </span>
        <template v-if="isEdit">
          <button
            type="button"
            class="fpe__icon-btn"
            title="新增键值"
            @click="addValueItem"
          >
            <i class="el-icon-plus"></i>
          </button>
          <button
            type="button"
            class="fpe__icon-btn is-danger"
            title="删除键值"
            @click="deleteValueItem(data.value, num)"
          >
            <i class="el-icon-delete"></i>
          </button>
        </template>
      </div>
    </div>

    <!-- Long 使用文本输入，避免大整数在 JS 中丢失精度 -->
    <div v-else-if="data.type == 'Long'" class="fpe__scalar">
      <el-autocomplete
        class="fpe__autocomplete"
        size="mini"
        clearable
        :disabled="!isEdit"
        v-model="data.value"
        :fetch-suggestions="querySearch"
        :placeholder="placeholderText"
        @input="notifyData"
        @select="handleSelect"
        @pointerdown.stop.native
      />
      <button
        type="button"
        class="fpe__icon-btn"
        title="数据编辑"
        @click="diaplayString(data.value)"
      >
        <i class="el-icon-full-screen"></i>
      </button>
    </div>

    <!-- 数值类型（Integer / Float / Double） -->
    <div v-else-if="isNumberType" class="fpe__scalar">
      <template v-if="backshow">
        <el-autocomplete
          class="fpe__autocomplete"
          size="mini"
          :disabled="!isEdit"
          v-model="data.value"
          :fetch-suggestions="querySearch"
          :placeholder="placeholderText"
          @input="notifyData"
          @select="handleSelect"
          @pointerdown.stop.native
        />
        <button
          type="button"
          class="fpe__icon-btn"
          title="数据编辑"
          @click="diaplayString(data.value)"
        >
          <i class="el-icon-full-screen"></i>
        </button>
      </template>
      <el-input-number
        v-else-if="isFloatType"
        class="fpe__number"
        size="mini"
        :precision="2"
        :step="0.1"
        :disabled="!isEdit"
        v-model="data.value"
        controls-position="right"
        :placeholder="placeholderText"
        @input="notifyData"
        @pointerdown.stop.native
      />
      <el-input-number
        v-else
        class="fpe__number"
        size="mini"
        :precision="0"
        :disabled="!isEdit"
        v-model="data.value"
        controls-position="right"
        :placeholder="placeholderText"
        @input="notifyData"
        @pointerdown.stop.native
      />
      <el-checkbox
        class="fpe__var-switch"
        :disabled="!isEdit"
        v-model="backshow"
        @change="onBackshowChange"
      >
        使用变量
      </el-checkbox>
    </div>

    <!-- 布尔类型 -->
    <div v-else-if="data.type == 'Boolean'" class="fpe__scalar">
      <template v-if="backshow">
        <el-autocomplete
          class="fpe__autocomplete"
          size="mini"
          :disabled="!isEdit"
          v-model="data.value"
          :fetch-suggestions="querySearch"
          :placeholder="placeholderText"
          @input="notifyData"
          @select="handleSelect"
          @pointerdown.stop.native
        />
        <button
          type="button"
          class="fpe__icon-btn"
          title="数据编辑"
          @click="diaplayString(data.value)"
        >
          <i class="el-icon-full-screen"></i>
        </button>
      </template>
      <el-switch
        v-else
        :disabled="!isEdit"
        v-model="data.value"
        active-color="var(--wd-success)"
        inactive-color="var(--wd-text-3)"
        @change="notifyData"
      />
      <el-checkbox
        class="fpe__var-switch"
        :disabled="!isEdit"
        v-model="backshow"
        @change="onBackshowChange"
      >
        使用变量
      </el-checkbox>
    </div>

    <!-- 默认 String 类型 -->
    <div v-else class="fpe__scalar">
      <el-select
        v-if="hasRange"
        v-model="data.value"
        class="fpe__select"
        size="mini"
        clearable
        :disabled="!isEdit"
        :placeholder="placeholderText"
        @change="notifyData"
      >
        <el-option
          v-for="(item, index) in rangeOptions"
          :key="index"
          :label="item"
          :value="item"
        />
      </el-select>
      <template v-else>
        <el-autocomplete
          class="fpe__autocomplete"
          size="mini"
          clearable
          :disabled="!isEdit"
          v-model="data.value"
          :fetch-suggestions="querySearch"
          :placeholder="placeholderText"
          @input="notifyData"
          @select="handleSelect"
          @pointerdown.stop.native
        />
        <button
          type="button"
          class="fpe__icon-btn"
          title="数据编辑"
          @click="diaplayString(data.value)"
        >
          <i class="el-icon-full-screen"></i>
        </button>
      </template>
    </div>

    <!-- 数据编辑弹窗 -->
    <el-dialog
      title="数据编辑"
      :visible.sync="showDetail"
      :append-to-body="true"
      width="60%"
      @close="closeEditor"
    >
      <codeeditor
        ref="editer"
        :codes="jsonStr"
        :readonly="!isEdit"
        @change="changeEditValue"
      ></codeeditor>
      <div slot="footer" class="fpe__dialog-footer">
        <el-button size="small" @click="showDetail = false">关闭</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import codeeditor from '@/components/CodeEditor.vue'

export default {
  name: 'FeatureParamEditor',
  components: {
    codeeditor,
  },
  props: {
    feature: {
      type: Object,
      required: true,
    },
    isEdit: Boolean,
    point: String,
    case: String,
  },
  data() {
    return {
      pointId: '',
      caseId: '',
      data: {
        value: [],
      },
      paramList: [],
      jsonStr: '',
      showDetail: false,
      backshow: false,
      contextList: [],
      originString: '',
      objId: '1',
    }
  },
  computed: {
    isObjectArray() {
      const data = this.data || {}
      const initData = data.initData || {}
      if (initData.rangeType == 'Object') {
        return true
      }
      return !!(
        Array.isArray(initData.range) &&
        initData.range.length > 0 &&
        initData.range[0] &&
        typeof initData.range[0] === 'object'
      )
    },
    isNumberType() {
      return ['Integer', 'Float', 'Double'].indexOf(this.data.type) > -1
    },
    isFloatType() {
      return this.data.type == 'Float' || this.data.type == 'Double'
    },
    hasRange() {
      return this.rangeOptions.length > 0
    },
    rangeOptions() {
      const data = this.data || {}
      const ranges = [
        data.initData && data.initData.range,
        data.defaultValue && data.defaultValue.range,
      ]
      for (let i = 0; i < ranges.length; i++) {
        const range = ranges[i]
        if (Array.isArray(range) && range.length > 0) {
          const options = range.filter(
            (item) =>
              item !== null && item !== undefined && typeof item !== 'object'
          )
          if (options.length > 0) {
            return options
          }
        }
      }
      return []
    },
    isHttpMethodArray() {
      const data = this.data || {}
      if (data.type != 'Array') {
        return false
      }
      const key = String(data.paramKey || '').toLowerCase()
      const desc = String(data.description || '').toLowerCase()
      return (
        key == 'method' &&
        (desc.indexOf('http') > -1 || desc.indexOf('请求') > -1)
      )
    },
    enumOptions() {
      if (this.rangeOptions.length > 0) {
        return this.rangeOptions
      }
      // 旧内置 Http 请求模板的 range 存在 defaultValue 中，后端反序列化
      // ParameterDefine 时会丢弃该字段，这里对 HTTP method 参数做兜底
      if (this.isHttpMethodArray) {
        return ['GET', 'POST', 'PUT', 'DELETE']
      }
      return []
    },
    isEnumArray() {
      return (
        !!this.data &&
        this.data.type == 'Array' &&
        !this.isObjectArray &&
        this.enumOptions.length > 0
      )
    },
    placeholderText() {
      if (this.data.description) {
        return this.data.description
      }
      if (this.data.type == 'String') {
        return '请输入参数值，支持 ${变量} 或 $Random...'
      }
      if (this.data.type == 'Boolean') {
        return '请输入 true / false，支持 ${变量}'
      }
      if (this.data.type == 'Long') {
        return '请输入整数，支持 ${变量}'
      }
      return '请输入参数值，支持 ${变量}'
    },
  },
  methods: {
    inputJson(data) {
      let parsed
      let valid = true
      try {
        parsed = JSON.parse(data)
      } catch (e) {
        valid = false
      }
      this.$set(this.data, 'verify', valid)
      if (valid) {
        this.data.value = parsed
        this.notifyData()
      }
    },
    isValidPlaceholder(str) {
      if (typeof str !== 'string' || !str.startsWith('$')) {
        return false
      }
      const remaining = str.slice(2)
      if (!remaining.includes('}')) {
        return true
      }
      const betweenBraces = remaining.split('}')[0]
      return betweenBraces.trim().length === 0
    },
    querySearch(queryString, cb) {
      this.originString = queryString
      if (queryString && this.isValidPlaceholder(queryString)) {
        let filterText = queryString.replace('$', '')
        var globalContext = JSON.parse(JSON.stringify(this.contextList))
        var results = filterText
          ? globalContext.filter(this.createFilter(filterText))
          : globalContext
        results.push({ value: '$RandomString(6)' })
        results.push({ value: '$RandomInteger(1,10)' })
        cb(results)
      } else {
        cb([])
      }
    },
    createFilter(queryString) {
      return (globalString) => {
        return (
          globalString.value
            .toLowerCase()
            .indexOf(queryString.toLowerCase()) === 0
        )
      }
    },
    handleSelect(item) {
      if (item.value.indexOf('$Random') != -1) {
        this.data.value = item.value
      } else {
        this.data.value = '${' + item.value + '}'
      }
      this.notifyData()
    },
    changeEditValue() {
      if (!this.$refs.editer) {
        return
      }
      this.data.value = this.$refs.editer.getValue()
      this.notifyData()
    },
    closeEditor() {
      this.showDetail = false
    },
    diaplayString(str) {
      this.showDetail = true
      if (str === null || str === undefined) {
        this.jsonStr = ''
      } else {
        this.jsonStr = typeof str === 'string' ? str : String(str)
      }
    },
    deleteArray(index) {
      this.data.value.splice(index, 1)
      this.notifyData()
    },
    addParam() {
      if (this.isObjectArray) {
        let rangeList = []
        const rangeDefs =
          this.data.initData && Array.isArray(this.data.initData.range)
            ? this.data.initData.range
            : []
        rangeDefs.forEach((e) => {
          let item = JSON.parse(JSON.stringify(e))
          item.value = null
          rangeList.push(item)
        })
        if (!Array.isArray(this.data.value)) {
          this.data.value = []
        }
        this.data.value.push({
          rangeList: rangeList,
        })
        this.notifyData()
      } else {
        this.paramList.push({
          content: '',
        })
        this.refreshList()
      }
    },
    deleteList(index) {
      this.paramList.splice(index, 1)
      this.refreshList()
    },
    refreshObjectValue(event) {
      const item = event && event.item ? event.item : {}
      if (!this.data.value || typeof this.data.value !== 'object') {
        this.data.value = {}
      }
      const key = item.paramKey
      this.$set(this.data.value, key, item.value)
      if (this.data.initData && Array.isArray(this.data.initData.range)) {
        this.data.initData.range.forEach((e) => {
          if (e.paramKey == key) {
            e.value = item.value
          }
        })
      }
      this.notifyData()
    },
    refreshList() {
      let array = []
      this.paramList.forEach((e) => {
        array.push(e.content)
      })
      this.data.value = array
      this.notifyData()
    },
    refreshArrayValue(event, index) {
      this.$set(this.data.value[index], event.item.paramKey, event.item.value)
      this.notifyData()
    },
    notifyData() {
      let data = JSON.parse(JSON.stringify(this.data))
      if (this.data.type == 'Map') {
        let item = {}
        this.paramList.forEach((e) => {
          item[e.keyName] = this.convertMapValue(e)
        })
        data.value = item
        data.paramKey = this.data.paramKey
      }
      this.$emit('refreshData', {
        item: data,
        pointId: this.pointId,
      })
    },
    convertMapValue(item) {
      const raw = item.keyValue
      if (item.valueType == 'Boolean') {
        if (typeof raw === 'boolean') {
          return raw
        }
        return (
          String(raw === null || raw === undefined ? '' : raw)
            .trim()
            .toLowerCase() === 'true'
        )
      }
      if (item.valueType == 'Integer') {
        if (typeof raw === 'number') {
          return raw
        }
        const text = String(raw === null || raw === undefined ? '' : raw).trim()
        if (text !== '' && /^[-+]?\d+$/.test(text)) {
          return parseInt(text, 10)
        }
        return raw
      }
      if (item.valueType == 'Float') {
        if (typeof raw === 'number') {
          return raw
        }
        const text = String(raw === null || raw === undefined ? '' : raw).trim()
        const num = Number(text)
        if (text !== '' && !isNaN(num)) {
          return num
        }
        return raw
      }
      return raw
    },
    matchMap(map) {
      let source = map
      if (typeof source === 'string') {
        const parsed = this.parseJsonSafely(source)
        source = parsed.ok ? parsed.value : null
      }
      let array = []
      if (
        source == null ||
        typeof source !== 'object' ||
        Array.isArray(source)
      ) {
        array.push({
          keyName: '',
          keyValue: '',
          valueType: 'String',
        })
        return array
      }
      for (var name in source) {
        if (!Object.prototype.hasOwnProperty.call(source, name)) {
          continue
        }
        const value = source[name]
        array.push({
          keyName: name,
          keyValue: this.toDisplayString(value),
          valueType: this.inferMapValueType(value),
        })
      }
      if (array.length == 0) {
        array.push({
          keyName: '',
          keyValue: '',
          valueType: 'String',
        })
      }
      return array
    },
    deleteValueItem(array, index) {
      this.paramList.splice(index, 1)
      if (this.paramList.length == 0) {
        this.paramList.push({
          keyName: '',
          keyValue: '',
          valueType: 'String',
        })
      }
      this.notifyData()
    },
    addValueItem() {
      this.paramList.push({
        keyName: '',
        keyValue: '',
        valueType: 'String',
      })
    },
    typeLabel(type) {
      if (type == 'Integer') return '整数'
      if (type == 'Boolean') return '布尔值'
      if (type == 'Float') return '浮点数'
      return '字符串'
    },
    toDisplayString(value) {
      if (value === null || value === undefined) {
        return ''
      }
      if (typeof value === 'object') {
        return JSON.stringify(value)
      }
      return String(value)
    },
    inferMapValueType(value) {
      if (typeof value === 'boolean') {
        return 'Boolean'
      }
      if (typeof value === 'number') {
        return Number.isInteger(value) ? 'Integer' : 'Float'
      }
      return 'String'
    },
    parseJsonSafely(value) {
      if (typeof value !== 'string') {
        return { ok: false, value: value }
      }
      const text = value.trim()
      if (!text) {
        return { ok: false, value: value }
      }
      try {
        return { ok: true, value: JSON.parse(text) }
      } catch (e) {
        return { ok: false, value: value }
      }
    },
    isVariableValue(value) {
      return typeof value === 'string' && value.indexOf('$') > -1
    },
    getRawValue(currentValue, initData) {
      if (
        currentValue !== null &&
        currentValue !== undefined &&
        currentValue !== ''
      ) {
        return currentValue
      }
      if (
        initData &&
        initData.data !== undefined &&
        initData.data !== null &&
        initData.data !== ''
      ) {
        return initData.data
      }
      const defaultValue = this.data.defaultValue
      if (
        defaultValue &&
        defaultValue.defaultValue !== undefined &&
        defaultValue.defaultValue !== null &&
        defaultValue.defaultValue !== ''
      ) {
        return defaultValue.defaultValue
      }
      return currentValue
    },
    normalizeScalarValue(type, currentValue, initData, allowBackshow) {
      const value = this.getRawValue(currentValue, initData)
      if (this.isVariableValue(value)) {
        if (allowBackshow === false) {
          return type == 'Boolean' ? false : null
        }
        this.backshow = true
        return value
      }
      if (type == 'Boolean') {
        if (value === null || value === undefined || value === '') {
          return false
        }
        if (typeof value === 'boolean') {
          return value
        }
        const text = String(value).trim().toLowerCase()
        if (text === '') {
          return false
        }
        if (text === 'true') {
          return true
        }
        if (text === 'false') {
          return false
        }
        if (allowBackshow === false) {
          return false
        }
        this.backshow = true
        return String(value)
      }
      if (type == 'Float' || type == 'Double') {
        if (typeof value === 'number') {
          return isNaN(value) ? null : value
        }
        if (value === null || value === undefined || value === '') {
          return null
        }
        const text = String(value).trim()
        if (text === '') {
          return null
        }
        const num = Number(text)
        if (!isNaN(num)) {
          return num
        }
        if (allowBackshow === false) {
          return null
        }
        this.backshow = true
        return String(value)
      }
      if (typeof value === 'number') {
        return isNaN(value) ? null : value
      }
      if (value === null || value === undefined || value === '') {
        return null
      }
      const text = String(value).trim()
      if (/^[-+]?\d+$/.test(text)) {
        return parseInt(text, 10)
      }
      if (allowBackshow === false) {
        return null
      }
      this.backshow = true
      return String(value)
    },
    normalizeLongValue(currentValue, initData) {
      const value = this.getRawValue(currentValue, initData)
      if (value === null || value === undefined || value === '') {
        return ''
      }
      if (typeof value === 'number') {
        return isFinite(value) ? String(value) : ''
      }
      return String(value)
    },
    normalizeArrayValue(currentValue, initData) {
      let value = this.getRawValue(currentValue, initData)
      if (typeof value === 'string') {
        const parsed = this.parseJsonSafely(value)
        value = parsed.ok && Array.isArray(parsed.value) ? parsed.value : []
      }
      if (!Array.isArray(value)) {
        value =
          value === null || value === undefined || value === '' ? [] : [value]
      }
      return value
    },
    normalizeMapValue(currentValue, initData) {
      let value = this.getRawValue(currentValue, initData)
      if (typeof value === 'string') {
        const parsed = this.parseJsonSafely(value)
        value =
          parsed.ok &&
          parsed.value &&
          typeof parsed.value === 'object' &&
          !Array.isArray(parsed.value)
            ? parsed.value
            : {}
      }
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        value = {}
      }
      return value
    },
    normalizeObjectValue(currentValue, initData) {
      let value = this.getRawValue(currentValue, initData)
      if (typeof value === 'string') {
        const parsed = this.parseJsonSafely(value)
        value =
          parsed.ok &&
          parsed.value &&
          typeof parsed.value === 'object' &&
          !Array.isArray(parsed.value)
            ? parsed.value
            : null
      }
      if (value && (typeof value !== 'object' || Array.isArray(value))) {
        value = null
      }
      return value
    },
    onBackshowChange(useVariable) {
      if (useVariable) {
        return
      }
      const initData = this.data.initData || {}
      if (this.data.type == 'Boolean' || this.isNumberType) {
        this.data.value = this.normalizeScalarValue(
          this.data.type,
          this.data.value,
          initData,
          false
        )
        this.notifyData()
      }
    },
    normalizeEnumValue(value) {
      let source = value
      if (Array.isArray(source)) {
        source = source.length > 0 ? source[0] : ''
      }
      if (source === null || source === undefined || source === '') {
        const data = this.data || {}
        const initData = data.initData || {}
        let fallback
        if (
          initData.data !== undefined &&
          initData.data !== null &&
          initData.data !== ''
        ) {
          fallback = initData.data
        } else if (
          data.defaultValue &&
          data.defaultValue.defaultValue !== undefined &&
          data.defaultValue.defaultValue !== null &&
          data.defaultValue.defaultValue !== ''
        ) {
          fallback = data.defaultValue.defaultValue
        }
        if (Array.isArray(fallback)) {
          return fallback.length > 0 ? fallback[0] : ''
        }
        return fallback === undefined ? '' : fallback
      }
      return source
    },
    exchangeDataValue() {
      const type = this.data.type
      const initData = this.data.initData || {}

      // 旧版枚举数组值应为标量，兼容以前被误存成数组的数据
      if (this.isEnumArray) {
        this.data.value = this.normalizeEnumValue(this.data.value)
      } else if (type == 'Long') {
        this.data.value = this.normalizeLongValue(this.data.value, initData)
      } else if (type == 'Boolean' || this.isNumberType) {
        this.data.value = this.normalizeScalarValue(
          type,
          this.data.value,
          initData
        )
      } else if (type == 'Array') {
        this.data.value = this.normalizeArrayValue(this.data.value, initData)
      } else if (type == 'Object') {
        this.data.value = this.normalizeObjectValue(this.data.value, initData)
      } else if (type == 'Map') {
        this.data.value = this.normalizeMapValue(this.data.value, initData)
      } else if (
        (this.data.value === null ||
          this.data.value === undefined ||
          this.data.value === '') &&
        initData.data !== undefined &&
        initData.data !== null
      ) {
        this.data.value = initData.data
      }

      // 数组数据处理
      if (type == 'Array' && !this.isEnumArray) {
        if (this.isObjectArray) {
          const rangList =
            initData && Array.isArray(initData.range) ? initData.range : []
          for (let i = 0; i < this.data.value.length; i++) {
            let valueItem = this.data.value[i]
            if (
              !valueItem ||
              typeof valueItem !== 'object' ||
              Array.isArray(valueItem)
            ) {
              valueItem = {}
              this.$set(this.data.value, i, valueItem)
            }
            valueItem.rangeList = rangList.map((ele) => {
              const item = JSON.parse(JSON.stringify(ele))
              const key = ele.paramKey
              if (
                Object.prototype.hasOwnProperty.call(valueItem, key) &&
                valueItem[key] !== null &&
                valueItem[key] !== undefined
              ) {
                item.value = valueItem[key]
              }
              return item
            })
          }
        } else {
          this.paramList = this.data.value.map((e) => {
            let content = e
            if (e === null || e === undefined) {
              content = ''
            } else if (typeof e === 'object') {
              content = JSON.stringify(e)
            }
            return { content: content }
          })
        }
      }

      // Object 数据处理
      if (type == 'Object') {
        let objData = JSON.parse(JSON.stringify(this.data))
        this.paramList = []
        const range =
          objData.initData && Array.isArray(objData.initData.range)
            ? objData.initData.range
            : []
        if (range.length > 0) {
          range.forEach((e) => {
            if (this.data.value) {
              e.value = Object.prototype.hasOwnProperty.call(
                this.data.value,
                e.paramKey
              )
                ? this.data.value[e.paramKey]
                : undefined
            }
            this.paramList.push(e)
          })
        } else {
          this.objId = this.$utils.randomString(20)
          this.$set(
            this.data,
            'valueString',
            this.data.value ? JSON.stringify(this.data.value) : ''
          )
        }
      }

      // Map 数据处理
      if (type == 'Map') {
        this.paramList = this.matchMap(this.data.value)
      }

      if (
        type != 'String' &&
        type != 'Map' &&
        type != 'Array' &&
        type != 'Object' &&
        typeof this.data.value === 'string' &&
        this.data.value.indexOf('$') != -1
      ) {
        this.backshow = true
      }
    },
  },
  created() {
    const contextMap = this.$store.state.caseContext || {}
    let array = contextMap[this.case]
    if (array) {
      array.forEach((e) => {
        this.contextList.push({ value: e })
      })
    }
    this.caseId = this.case
    this.pointId = this.point
    this.data = this.feature
    this.exchangeDataValue()
  },
}
</script>

<style lang="less" scoped>
.fpe {
  min-width: 0;
  width: 100%;
}

.fpe ::v-deep .el-input__inner {
  height: 28px;
  line-height: 28px;
  font-size: 12px;
}

.fpe ::v-deep .el-input__icon {
  line-height: 28px;
}

.fpe ::v-deep .el-checkbox__label {
  padding-left: 6px;
  font-size: 12px;
  color: var(--wd-text-2);
}

.fpe__fields {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.fpe__field {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.fpe__field-label {
  flex: 0 0 96px;
  max-width: 96px;
  padding-top: 5px;
  color: var(--wd-text-2);
  font-size: 12px;
  line-height: 1.4;
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fpe__field-control {
  flex: 1;
  min-width: 0;
}

.fpe__array,
.fpe__object,
.fpe__map {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.fpe__array-item {
  padding: 6px 8px 8px;
  border: 1px solid var(--wd-border);
  border-left: 2px solid var(--wd-brand);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
}

.fpe__array-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.fpe__array-index {
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-3);
}

.fpe__list-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.fpe__list-row .el-input {
  flex: 1;
  min-width: 0;
}

.fpe__add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  height: 26px;
  padding: 0 8px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }
}

.fpe__text-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--wd-text-3);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: color 0.16s ease;

  &.is-danger:hover {
    color: var(--wd-danger);
  }
}

.fpe__icon-btn {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);
  }

  &.is-danger:hover {
    color: var(--wd-danger);
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
  }
}

.fpe__json {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.fpe__json-input ::v-deep .el-textarea__inner {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  line-height: 1.5;
}

.fpe__json-error {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--wd-danger);
}

.fpe__map-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.fpe__map-row > .el-input {
  flex: 1 1 140px;
  min-width: 0;
}

.fpe__map-sep {
  color: var(--wd-text-3);
  font-size: 12px;
}

.fpe__map-type {
  flex: 0 0 88px;
  width: 88px;
}

.fpe__map-type-tag {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--wd-surface-3);
  color: var(--wd-text-3);
  font-size: 11px;
}

.fpe__scalar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.fpe__autocomplete {
  flex: 1 1 200px;
  width: auto;
  min-width: 0;
  max-width: 100%;
}

.fpe__select {
  flex: 1 1 200px;
  width: auto;
  min-width: 0;
  max-width: 100%;
}

.fpe__number {
  width: 150px;
}

.fpe__var-switch {
  margin-left: 0;
  height: 28px;
  display: inline-flex;
  align-items: center;
}

.fpe__dialog-footer {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 720px) {
  .fpe__field {
    flex-direction: column;
    gap: 4px;
  }

  .fpe__field-label {
    flex: none;
    max-width: 100%;
    padding-top: 0;
    text-align: left;
  }
}
</style>
