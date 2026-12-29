<template>
  <el-form
    ref="demandForm"
    :model="form"
    size="small"
    label-position="top"
    :rules="rules"
    class="demand-form"
  >
    <div class="demand-form__body">
      <div class="demand-form__main">
        <el-form-item label="需求标题" prop="demandName" class="is-title">
          <el-input
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="一句话说清要解决什么问题"
            v-model="form.demandName"
          ></el-input>
        </el-form-item>
        <el-form-item label="需求描述" prop="demandContent">
          <el-input
            type="textarea"
            :autosize="{ minRows: 10, maxRows: 20 }"
            placeholder="背景、目标、验收标准……"
            v-model="form.demandContent"
          >
          </el-input>
        </el-form-item>
      </div>

      <div class="demand-form__side">
        <div class="demand-form__side-title">属性</div>
        <el-form-item label="需求价值" prop="customerValue">
          <el-select
            v-model="form.customerValue"
            placeholder="请选择需求价值"
          >
            <el-option
              v-for="(item, index) in abilityList"
              :key="index"
              :label="item"
              :value="item"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="需求优先级" prop="level">
          <el-select v-model="form.level" placeholder="请选择需求优先级">
            <el-option label="P1 · 高" :value="1"></el-option>
            <el-option label="P2 · 中" :value="2"></el-option>
            <el-option label="P3 · 低" :value="3"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="接受人" prop="acceptor">
          <userSearch
            :users="form.acceptorUser"
            :single="true"
            @clearUser="clearUser"
            @chooseUser="selectUser"
          ></userSearch>
        </el-form-item>
        <el-form-item label="期待完成时间" prop="expectTime">
          <el-date-picker
            v-model="form.expectTime"
            class="demand-form__date"
            align="right"
            type="date"
            :pickerOptions="pickOption"
            value-format="timestamp"
            placeholder="选择日期"
          >
          </el-date-picker>
        </el-form-item>
        <el-form-item label="工作量（人/日）" prop="workload">
          <el-input-number
            class="demand-form__number"
            :min="1"
            :step="1"
            v-model="form.workload"
            placeholder="请输入工作量"
          ></el-input-number>
        </el-form-item>
        <el-form-item label="标签">
          <!-- 默认标签来自字典，输入框里可以直接敲自定义标签后回车 -->
          <el-select
            v-model="tags"
            class="tag-select"
            size="mini"
            multiple
            collapse-tags
            filterable
            allow-create
            default-first-option
            popper-class="tag-select-dropdown"
            placeholder="选标签，或回车自定义"
          >
            <el-option
              v-for="item in tagList"
              :key="item.name"
              :label="item.name"
              :value="item.name"
            >
              <span class="tag-option">
                <i
                  v-if="item.color"
                  class="tag-option__dot"
                  :style="{ backgroundColor: statusReadableColor(item.color) }"
                />
                {{ item.name }}
              </span>
            </el-option>
          </el-select>
        </el-form-item>
      </div>
    </div>

    <div class="demand-form__footer">
      <el-button @click="$emit('cancel')">取 消</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="disabled"
        @click="submit"
        >创建需求</el-button
      >
    </div>
  </el-form>
</template>
<script>
import demandApi from '../../http/DemandApi'
import userSearch from '../../components/user-search.vue'
import {
  joinTags,
  tagOptions,
  statusReadableColor,
  DEFAULT_DEMAND_TAGS,
} from '../../lib/tag'
export default {
  name: 'DemandCreate',
  components: {
    userSearch,
  },
  props: {
    space: {
      type: String,
      default: '',
    },
    iteration: {
      type: String,
      default: '',
    },
    // 没有可选空间时禁用提交
    disabled: {
      type: Boolean,
      default: false,
    },
    // 从需求详情「创建子需求」进来时带上父需求 ID
    parentId: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      // 字段先声明再赋值，避免 Vue 2 监听不到后加属性
      form: {
        demandName: '',
        demandContent: '',
        customerValue: '',
        level: '',
        acceptor: '',
        acceptorName: '',
        acceptorUser: [],
        expectTime: '',
        workload: undefined,
      },
      tags: [],
      abilityList: [],
      tagList: [],
      submitting: false,
      pickOption: {
        disabledDate: (time) => {
          return time.getTime() <= Date.now() - 86400000
        },
      },
      rules: {
        acceptor: [
          { required: true, validator: this.validAcceptor, trigger: 'change' },
        ],
        demandName: [
          { required: true, message: '请输入需求名称', trigger: 'blur' },
          { min: 4, message: '需求名称最少4个字符', trigger: 'blur' },
        ],
        demandContent: [
          { required: true, message: '请输入需求描述', trigger: 'blur' },
        ],
        customerValue: [
          { required: true, message: '请选择客户价值', trigger: 'change' },
        ],
        level: [
          { required: true, message: '请选择需求优先级', trigger: 'change' },
        ],
        workload: [
          { required: true, message: '请输入工作量', trigger: 'blur' },
        ],
        expectTime: [
          { required: true, message: '请选择期待完成日期', trigger: 'change' },
        ],
      },
    }
  },
  created() {
    this.getCustomerValue()
    this.getDemandTags()
  },
  methods: {
    // 模板里直接调用，import 的函数不会自动挂到组件实例上
    statusReadableColor,
    getCustomerValue() {
      demandApi
        .getCustomerValue()
        .then((res) => {
          this.abilityList = (res.data || []).map((item) => item.statusName)
        })
        .catch(() => {
          this.abilityList = []
        })
    },
    getDemandTags() {
      demandApi
        .getDemandTags()
        .then((res) => {
          this.tagList = tagOptions(res.data, DEFAULT_DEMAND_TAGS)
        })
        .catch(() => {
          this.tagList = tagOptions([], DEFAULT_DEMAND_TAGS)
        })
    },
    validAcceptor(rule, value, callback) {
      if (!this.form.acceptor || !this.form.acceptorName) {
        callback(new Error('请选择需求负责人'))
      } else {
        callback()
      }
    },
    selectUser(userList) {
      this.form.acceptor = userList[0].userId
      this.form.acceptorName = userList[0].name
      this.form.acceptorUser = userList
      this.$nextTick(() => {
        this.$refs.demandForm.validate() // 确保数据更新后再校验
      })
    },
    clearUser() {
      this.form.acceptor = ''
      this.form.acceptorName = ''
      this.$nextTick(() => {
        this.$refs.demandForm.validate() // 确保数据更新后再校验
      })
    },
    submit() {
      if (this.disabled) return
      this.$refs.demandForm.validate((valid) => {
        if (!valid) {
          return false
        }
        this.form.spaceId = this.space
        this.form.tag = joinTags(this.tags)
        if (this.iteration) {
          this.form.iterationId = this.iteration
        }
        if (this.parentId) {
          this.form.parentId = this.parentId
        }
        this.submitting = true
        demandApi
          .createDemand(this.form)
          .then((res) => {
            if (res.data) {
              this.$notify.success('创建需求成功')
              this.$emit('created')
            } else {
              this.$notify.error('创建需求失败')
            }
          })
          .catch(() => {
            this.$notify.error('创建需求失败')
          })
          .finally(() => {
            this.submitting = false
          })
      })
    },
  },
}
</script>
<style lang="less" scoped>
.demand-form {
  padding: 16px 20px 0;

  ::v-deep .el-form-item {
    margin-bottom: 12px;
  }

  ::v-deep .el-form-item__label {
    padding-bottom: 3px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--wd-text-2);
  }

  /* 右侧属性列：控件统一撑满，避免参差不齐 */
  ::v-deep .el-select,
  ::v-deep .el-input-number,
  ::v-deep .el-date-editor {
    width: 100%;
  }

  ::v-deep .el-form-item__error {
    padding-top: 3px;
  }
}

.demand-form__body {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s4);
}

.demand-form__main {
  flex: 1;
  min-width: 0;

  /* 标题当正文的大字输入，拉开与描述的层级 */
  ::v-deep .el-form-item.is-title .el-textarea__inner {
    font-size: 14px;
    font-weight: 600;
    line-height: 1.5;
  }

  ::v-deep .el-textarea__inner {
    padding: 7px 10px;
    font-size: 13px;
    line-height: 1.55;
  }
}

.demand-form__side {
  flex-shrink: 0;
  width: 268px;
  padding-left: var(--wd-s4);
  border-left: 1px solid var(--wd-border);
}

.demand-form__side-title {
  margin-bottom: 10px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--wd-text-3);
}

.demand-form__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--wd-s2);
  margin: 2px -20px 0;
  padding: 12px 20px 14px;
  border-top: 1px solid var(--wd-border);
}

.tag-select {
  width: 100%;

  ::v-deep .el-input__inner {
    height: 28px;
    padding: 0 24px 0 8px;
    font-size: 12px;
    line-height: 28px;
  }

  ::v-deep .el-input__icon {
    line-height: 28px;
  }

  ::v-deep .el-select__tags {
    max-width: calc(100% - 24px);
  }

  ::v-deep .el-tag {
    box-sizing: border-box;
    height: 20px;
    margin: 1px 4px 1px 0;
    padding: 0 5px;
    font-size: 11px;
    line-height: 18px;
  }
}

.tag-option {
  display: flex;
  align-items: center;
}

.tag-option__dot {
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
  display: inline-block;
}
</style>
