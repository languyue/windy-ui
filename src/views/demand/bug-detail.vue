<template>
  <div class="bug-form">
    <div v-if="loading && !bugForm.bugId" class="wd-loading">
      <i class="el-icon-loading wd-loading__icon" />
      <span class="wd-loading__text">正在加载缺陷详情</span>
    </div>
    <el-form
      ref="bugForm"
      :model="bugForm"
      size="small"
      label-position="top"
      :rules="bugRule"
      class="bug-form__form"
    >
      <div class="bug-form__body">
        <div class="bug-form__main">
          <el-form-item label="缺陷标题" prop="bugName" class="is-title">
            <el-input
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 4 }"
              placeholder="一句话描述问题"
              v-model="bugForm.bugName"
            ></el-input>
          </el-form-item>
          <el-form-item label="bug 现象" prop="scene">
            <el-input
              type="textarea"
              :autosize="{ minRows: 8, maxRows: 20 }"
              placeholder="详细描述缺陷现象"
              v-model="bugForm.scene"
            ></el-input>
          </el-form-item>
          <el-form-item label="复现步骤" prop="replayStep">
            <el-input
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 10 }"
              placeholder="按步骤描述如何复现问题"
              v-model="bugForm.replayStep"
            >
            </el-input>
          </el-form-item>
          <div class="bug-form__row">
            <el-form-item label="预期结果" prop="expectResult">
              <el-input
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 5 }"
                placeholder="期望的表现"
                v-model="bugForm.expectResult"
              ></el-input>
            </el-form-item>
            <el-form-item label="实际结果" prop="realResult">
              <el-input
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 5 }"
                placeholder="实际的表现"
                v-model="bugForm.realResult"
              ></el-input>
            </el-form-item>
          </div>
        </div>

        <div class="bug-form__side">
          <div class="bug-form__side-title">属性</div>
          <el-form-item label="负责人" prop="acceptor">
            <userSearch
              :users="bugForm.acceptorUser"
              :single="true"
              @clearUser="clearUser"
              @chooseUser="selectUser"
            ></userSearch>
          </el-form-item>
          <el-form-item label="缺陷环境" prop="environment">
            <el-input
              v-model="bugForm.environment"
              placeholder="如：预发 / 生产 / 测试环境"
            ></el-input>
          </el-form-item>
          <el-form-item label="关联需求" prop="relationId">
            <el-autocomplete
              style="width: 100%"
              v-model="selectItem.name"
              :fetch-suggestions="querySearchAsync"
              placeholder="需求、缺陷、任务名称"
              @select="handleSelect"
            >
              <template slot-scope="{ item }">
                <div class="query-type demand" v-if="item.relationType == 1">
                  需求
                </div>
                <div class="query-type bug" v-else-if="item.relationType == 2">
                  缺陷
                </div>
                <div class="query-type work" v-else>任务</div>
                <span>{{ item.value }}</span>
              </template>
            </el-autocomplete>
          </el-form-item>
          <el-form-item label="缺陷状态" v-if="edit">
            <el-select v-model="bugForm.status" placeholder="请选择缺陷状态">
              <el-option
                v-for="(item, index) in statusList"
                :key="index"
                :label="item.statusName"
                :value="item.value"
              >
              </el-option>
            </el-select>
          </el-form-item>
          <el-form-item label="缺陷级别" prop="level">
            <el-select v-model="bugForm.level" placeholder="请选择缺陷优先级">
              <el-option label="P1 · 高" :value="1"></el-option>
              <el-option label="P2 · 中" :value="2"></el-option>
              <el-option label="P3 · 低" :value="3"></el-option>
            </el-select>
          </el-form-item>
          <el-form-item label="标签">
            <!-- 默认标签来自字典，输入框里可以直接敲自定义标签后回车 -->
            <el-select
              v-model="bugTags"
              class="tag-select"
              multiple
              collapse-tags
              filterable
              allow-create
              default-first-option
              placeholder="选默认标签，或自定义后回车"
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
                    :style="{ backgroundColor: item.color }"
                  />
                  {{ item.name }}
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </div>
      </div>
    </el-form>

    <div class="bug-form__footer">
      <el-button @click="closeBug">{{ bug && !edit ? '关 闭' : '取 消' }}</el-button>
      <el-button
        v-if="edit || !bug"
        type="primary"
        :loading="submitting"
        @click="submitBug('bugForm')"
        >确 定</el-button
      >
    </div>
  </div>
</template>
<script>
import bugApi from '../../http/BugApi'
import requestApi from '../../http/CodeChange'
import userSearch from '../../components/user-search.vue'
import {
  parseTags,
  joinTags,
  tagOptions,
  DEFAULT_BUG_TAGS,
} from '../../lib/tag'
export default {
  components: {
    userSearch,
  },
  props: {
    edit: Boolean,
    bug: String,
    // 从工作台等非空间页面打开时，透传行上的空间，避免提交时用到全局空间
    space: {
      type: String,
      default: '',
    },
    iteration: {
      type: String,
      default: '',
    },
    // 从需求详情「创建缺陷 / 转缺陷」进来时预填的字段
    initial: {
      type: Object,
      default: null,
    },
  },
  watch: {
    edit: {
      handler(val) {
        this.isEdit = val
      },
      deep: true,
      immediate: true,
    },
    bug: {
      handler(val) {
        this.bugId = val
        this.bugForm = this.blankForm()
        this.getBug()
      },
      deep: true,
      immediate: true,
    },
    iteration: {
      handler(val) {
        this.iterationId = val
      },
      deep: true,
      immediate: true,
    },
  },
  data() {
    return {
      spaceId: '',
      iterationId: '',
      // 字段先声明再赋值，避免 Vue 2 监听不到后加属性
      bugForm: this.blankForm(),
      statusList: [],
      isEdit: false,
      bugId: '',
      // 详情请求中：避免接口未回来时先渲染出一片空字段
      loading: false,
      submitting: false,
      tagList: [],
      bugTags: [],
      bugRule: {
        bugName: [
          { required: true, message: '请输入缺陷名称', trigger: 'blur' },
          { min: 4, message: '缺陷名称最少4个字符', trigger: 'blur' },
        ],
        level: [
          { required: true, message: '请选择缺陷优先级', trigger: 'change' },
        ],
        scene: [{ required: true, message: '请输入缺陷现象', trigger: 'blur' }],
        acceptor: [
          { required: true, message: '请选择缺陷负责人', trigger: 'change' },
        ],
      },
      selectItem: {},
    }
  },
  methods: {
    blankForm() {
      return {
        bugName: '',
        scene: '',
        replayStep: '',
        expectResult: '',
        realResult: '',
        environment: '',
        acceptor: '',
        acceptorName: '',
        acceptorUser: [],
        relationId: '',
        level: undefined,
      }
    },
    querySearchAsync(text, cb) {
      if (!text) {
        text = ''
      }
      requestApi.relationList(text).then((res) => {
        let array = []
        res.data.forEach((e) => {
          e.value = e.name
          array.push(e)
        })
        cb(array)
      })
    },
    handleSelect(item) {
      this.selectItem = item
      this.bugForm.relationId = item.relationId
    },
    selectUser(userList) {
      this.bugForm.acceptor = userList[0].userId
      this.bugForm.acceptorName = userList[0].name
      this.$nextTick(() => {
        this.$refs.bugForm.validate() // 确保数据更新后再校验
      })
    },
    clearUser() {
      this.bugForm.acceptor = ''
      this.bugForm.acceptorName = ''
      this.$nextTick(() => {
        this.$refs.bugForm.validate() // 确保数据更新后再校验
      })
    },
    getBug() {
      // 创建态没有 bugId；有 id 就拉详情（只读引用也会进来）
      if (!this.bug) {
        this.loading = false
        return
      }
      this.loading = true
      bugApi
        .getBugDetail(this.bug)
        .then((res) => {
          if (!res.data) {
            return
          }
          this.bugForm = res.data
          this.bugTags = parseTags(this.bugForm.tags)
          this.bugForm.acceptorUser = [
            { userId: this.bugForm.acceptor, name: this.bugForm.acceptorName },
          ]
          this.querySearchAsync('', (array) => {
            array.forEach((e) => {
              if (e.relationId == this.bugForm.relationId) {
                this.selectItem = e
              }
            })
          })
        })
        .catch(() => {})
        .finally(() => {
          this.loading = false
        })
    },
    getstatusList() {
      bugApi.getBugStatuses().then((res) => {
        this.statusList = res.data
      })
    },
    getBugTags() {
      bugApi
        .getBugTags()
        .then((res) => {
          this.tagList = tagOptions(res.data, DEFAULT_BUG_TAGS)
        })
        .catch(() => {
          this.tagList = tagOptions([], DEFAULT_BUG_TAGS)
        })
    },
    closeBug() {
      this.bugForm = this.blankForm()
      this.bugTags = []
      this.$emit('cancel')
    },
    submitBug(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }

        this.bugForm.spaceId = this.spaceId
        this.bugForm.iterationId = this.iterationId
        this.bugForm.tags = joinTags(this.bugTags)
        this.submitting = true
        if (this.edit) {
          bugApi
            .updateBug(this.bugForm)
            .then((res) => {
              if (res.data) {
                this.$notify.success('修改缺陷成功')
                this.closeBug()
              } else {
                this.$notify.error('修改缺陷失败')
              }
            })
            .catch(() => {
              this.getBug()
            })
            .finally(() => {
              this.submitting = false
            })
          return
        }
        bugApi
          .createBug(this.bugForm)
          .then((res) => {
            if (res.data) {
              this.$notify.success('创建缺陷成功')
              this.closeBug()
            } else {
              this.$notify.error('创建缺陷失败')
            }
          })
          .catch(() => {
            this.getBug()
          })
          .finally(() => {
            this.submitting = false
          })
      })
    },
  },
  created() {
    this.spaceId = this.space || this.$store.state.spaceId
    this.isEdit = this.edit
    if (this.initial) {
      Object.assign(this.bugForm, this.initial)
      if (this.initial.relationId) {
        this.selectItem = {
          name: this.initial.relationName || '关联需求',
          relationId: this.initial.relationId,
        }
      }
    }
    this.getstatusList()
    this.getBugTags()
  },
}
</script>
<style lang="less" scoped>
.bug-form {
  position: relative;
  min-height: 320px;
  padding: 16px 20px 0;
}

.bug-form__form {
  ::v-deep .el-form-item {
    margin-bottom: 12px;
  }

  ::v-deep .el-form-item__label {
    padding-bottom: 3px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--wd-text-2);
  }

  ::v-deep .el-input,
  ::v-deep .el-select,
  ::v-deep .el-autocomplete {
    width: 100%;
  }

  ::v-deep .el-form-item__error {
    padding-top: 3px;
  }
}

.bug-form__body {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s4);
}

.bug-form__main {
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

.bug-form__row {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s4);

  ::v-deep .el-form-item {
    flex: 1;
    min-width: 0;
  }
}

.bug-form__side {
  flex-shrink: 0;
  width: 268px;
  padding-left: var(--wd-s4);
  border-left: 1px solid var(--wd-border);
}

.bug-form__side-title {
  margin-bottom: 10px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--wd-text-3);
}

.bug-form__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--wd-s2);
  margin: 2px -20px 0;
  padding: 12px 20px 14px;
  border-top: 1px solid var(--wd-border);
}

.query-type {
  margin-top: 10px;
  margin-right: 10px;
  display: inline-block;
  height: 20px;
  padding: 0 5px;
  line-height: 20px;
  font-size: 12px;
  color: var(--wd-text-1);
  border-radius: 4px;
  box-sizing: border-box;
  white-space: nowrap;
}

.demand {
  background-color: var(--wd-brand);
}
.bug {
  background-color: var(--wd-danger);
}
.work {
  background-color: var(--wd-text-3);
}
.tag-select {
  width: 100%;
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
