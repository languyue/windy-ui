<template>
  <div class="bug-form">
    <div v-if="loading && !bugForm.bugId" class="wd-loading">
      <i class="el-icon-loading wd-loading__icon" />
      <span class="wd-loading__text">正在加载缺陷详情</span>
    </div>
    <!-- 已有缺陷：头部信息与操作，参考需求详情 -->
    <header v-if="hasBug" class="bug-view__head">
      <div class="bug-view__head-top">
        <div class="bug-view__meta">
          <span class="wd-chip is-bug">BUG</span>
          <span class="bug-view__id text-mono">{{ bugForm.bugId }}</span>
          <span
            v-if="statusMeta.statusName"
            class="wd-pill"
            :class="{ 'is-plain': !statusPillStyle.color }"
            :style="statusPillStyle"
            >{{ statusMeta.statusName }}</span
          >
        </div>
        <div class="bug-view__actions">
          <template v-if="!isEdit">
            <button
              class="icon-btn"
              title="上一个缺陷"
              :disabled="!prevId"
              @click="goPrev"
            >
              <i class="el-icon-arrow-up" />
            </button>
            <button
              class="icon-btn"
              title="下一个缺陷"
              :disabled="!nextId"
              @click="goNext"
            >
              <i class="el-icon-arrow-down" />
            </button>
            <span class="icon-divider" />
            <button class="icon-btn" title="编辑" @click="startEdit">
              <i class="el-icon-edit" />
            </button>
          </template>
          <template v-else>
            <el-button size="mini" @click="cancelEdit">取 消</el-button>
            <el-button
              size="mini"
              type="primary"
              :loading="submitting"
              @click="submitBug('bugForm')"
              >保 存</el-button
            >
          </template>
          <button class="icon-btn" title="关闭" @click="closeBug">
            <i class="el-icon-close" />
          </button>
        </div>
      </div>
      <h1 v-if="!isEdit" class="bug-view__title">
        {{ bugForm.bugName || '未命名缺陷' }}
      </h1>
    </header>
    <!-- 查看模式：与需求详情保持一致，使用纯文本面板展示，不渲染输入框 -->
    <div v-if="isViewMode" class="bug-view">
      <div class="bug-view__body">
        <div class="bug-view__main">
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">bug 现象</span>
            </div>
            <div class="bug-view__text">
              {{ bugForm.scene || '暂无描述' }}
            </div>
          </section>
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">复现步骤</span>
            </div>
            <div class="bug-view__text">
              {{ bugForm.replayStep || '暂无复现步骤' }}
            </div>
          </section>
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">预期结果与实际结果</span>
            </div>
            <div class="bug-view__grid">
              <div class="bug-view__field">
                <div class="bug-view__field-label">预期结果</div>
                <div class="bug-view__text">
                  {{ bugForm.expectResult || '-' }}
                </div>
              </div>
              <div class="bug-view__field">
                <div class="bug-view__field-label">实际结果</div>
                <div class="bug-view__text">
                  {{ bugForm.realResult || '-' }}
                </div>
              </div>
            </div>
          </section>
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">讨论</span>
              <span v-if="comments.length" class="wd-panel__count">{{
                comments.length
              }}</span>
              <button
                type="button"
                class="comment-overview-btn"
                title="连贯查看全部聊天记录"
                @click="openCommentOverview"
              >
                <i class="el-icon-chat-dot-round" />
                评论速览
              </button>
            </div>
            <el-input
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 8 }"
              placeholder="写下你的想法……"
              v-model="commentMsg"
            >
            </el-input>
            <div class="comment-editor__foot">
              <el-button
                size="mini"
                type="primary"
                :disabled="!commentMsg.trim()"
                @click="addComment"
                >发表评论</el-button
              >
            </div>
            <ul class="comment-list">
              <li
                class="comment"
                v-for="(item, index) in comments"
                :key="item.commentId || index"
              >
                <span class="wd-avatar">{{
                  (item.userName || '?').charAt(0)
                }}</span>
                <div class="comment__body">
                  <div class="comment__meta">
                    <span class="comment__name">{{ item.userName }}</span>
                    <span class="comment__time">{{
                      item.createTime | dateFormat
                    }}</span>
                  </div>
                  <div class="comment__text">{{ item.comment }}</div>
                </div>
              </li>
              <li v-if="!comments.length" class="comment-empty">
                还没有讨论，来补充第一条
              </li>
            </ul>
          </section>
        </div>
        <aside class="bug-view__side">
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">基础信息</span>
            </div>
            <el-form
              label-width="84px"
              class="bug-meta-form"
              @submit.native.prevent
            >
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-circle-check" />缺陷状态</span
                  >
                </template>
                <span
                  v-if="statusMeta.statusName"
                  class="wd-pill"
                  :class="{ 'is-plain': !statusPillStyle.color }"
                  :style="statusPillStyle"
                  >{{ statusMeta.statusName }}</span
                >
                <span v-else class="meta-value">-</span>
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-s-flag" />缺陷级别</span
                  >
                </template>
                <span
                  v-if="bugForm.level"
                  class="wd-level"
                  :class="levelClass(bugForm.level)"
                  >{{ levelText(bugForm.level) }}</span
                >
                <span v-else class="meta-value">-</span>
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-user" />处理人</span
                  >
                </template>
                <span v-if="bugForm.acceptorName" class="meta-user">
                  <span class="wd-avatar">{{
                    bugForm.acceptorName.charAt(0)
                  }}</span>
                  {{ bugForm.acceptorName }}
                </span>
                <span v-else class="meta-value">-</span>
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-user" />提出人</span
                  >
                </template>
                <span class="meta-value">{{ bugForm.proposerName || '-' }}</span>
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-monitor" />缺陷环境</span
                  >
                </template>
                <span class="meta-value">{{ bugForm.environment || '-' }}</span>
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-connection" />关联需求</span
                  >
                </template>
                <span
                  class="meta-value meta-ellipsis"
                  :title="relationText"
                  >{{ relationText }}</span
                >
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-collection-tag" />标签</span
                  >
                </template>
                <span v-if="bugTags.length" class="tag-view">
                  <i v-for="tag in bugTags" :key="tag" class="tag-chip">
                    {{ tagLabel(tag, tagList) }}
                  </i>
                </span>
                <span v-else class="tag-empty">暂无标签</span>
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-time" />创建时间</span
                  >
                </template>
                <span class="meta-value">{{ timeText(bugForm.createTime) }}</span>
              </el-form-item>
              <el-form-item class="meta-item">
                <template slot="label">
                  <span class="meta-label"
                    ><i class="el-icon-refresh" />更新时间</span
                  >
                </template>
                <span class="meta-value">{{ timeText(bugForm.updateTime) }}</span>
              </el-form-item>
            </el-form>
          </section>
        </aside>
      </div>
    </div>
    <el-form
      v-else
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
          <section v-if="hasBug" class="wd-panel bug-form__comments">
            <div class="wd-panel__head">
              <span class="wd-panel__title">讨论</span>
              <span v-if="comments.length" class="wd-panel__count">{{
                comments.length
              }}</span>
              <button
                type="button"
                class="comment-overview-btn"
                title="连贯查看全部聊天记录"
                @click="openCommentOverview"
              >
                <i class="el-icon-chat-dot-round" />
                评论速览
              </button>
            </div>
            <el-input
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 8 }"
              placeholder="写下你的想法……"
              v-model="commentMsg"
            >
            </el-input>
            <div class="comment-editor__foot">
              <el-button
                size="mini"
                type="primary"
                :disabled="!commentMsg.trim()"
                @click="addComment"
                >发表评论</el-button
              >
            </div>
            <ul class="comment-list">
              <li
                class="comment"
                v-for="(item, index) in comments"
                :key="item.commentId || index"
              >
                <span class="wd-avatar">{{
                  (item.userName || '?').charAt(0)
                }}</span>
                <div class="comment__body">
                  <div class="comment__meta">
                    <span class="comment__name">{{ item.userName }}</span>
                    <span class="comment__time">{{
                      item.createTime | dateFormat
                    }}</span>
                  </div>
                  <div class="comment__text">{{ item.comment }}</div>
                </div>
              </li>
              <li v-if="!comments.length" class="comment-empty">
                还没有讨论，来补充第一条
              </li>
            </ul>
          </section>
        </div>

        <aside class="bug-form__side">
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">基础信息</span>
            </div>
            <el-form-item
              label="处理人"
              label-width="84px"
              prop="acceptor"
              class="meta-item"
            >
              <userSearch
                :users="bugForm.acceptorUser"
                :single="true"
                @clearUser="clearUser"
                @chooseUser="selectUser"
              ></userSearch>
            </el-form-item>
            <el-form-item
              label-width="84px"
              prop="relationId"
              class="meta-item"
            >
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-connection" />关联需求</span
                >
              </template>
              <el-autocomplete
                style="width: 100%"
                size="mini"
                v-model="selectItem.name"
                :fetch-suggestions="querySearchAsync"
                placeholder="选择关联需求"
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
            <el-form-item
              label-width="84px"
              prop="environment"
              class="meta-item"
            >
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-monitor" />缺陷环境</span
                >
              </template>
              <el-input
                v-model="bugForm.environment"
                size="mini"
                placeholder="如：预发 / 生产"
              ></el-input>
            </el-form-item>
            <el-form-item
              v-if="isEdit"
              label-width="84px"
              class="meta-item"
            >
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-circle-check" />缺陷状态</span
                >
              </template>
              <el-select
                v-model="bugForm.status"
                size="mini"
                placeholder="请选择状态"
              >
                <el-option
                  v-for="(item, index) in statusList"
                  :key="index"
                  :label="item.statusName"
                  :value="item.value"
                >
                </el-option>
              </el-select>
            </el-form-item>
            <el-form-item
              label-width="84px"
              prop="level"
              class="meta-item"
            >
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-s-flag" />缺陷级别</span
                >
              </template>
              <el-select
                v-model="bugForm.level"
                size="mini"
                placeholder="请选择级别"
              >
                <el-option label="P1 · 高" :value="1"></el-option>
                <el-option label="P2 · 中" :value="2"></el-option>
                <el-option label="P3 · 低" :value="3"></el-option>
              </el-select>
            </el-form-item>
            <el-form-item label-width="84px" class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-collection-tag" />标签</span
                >
              </template>
              <!-- 默认标签来自字典，输入框里可以直接敲自定义标签后回车 -->
              <el-select
                v-model="bugTags"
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
                      :style="{
                        backgroundColor: statusReadableColor(item.color),
                      }"
                    />
                    {{ item.name }}
                  </span>
                </el-option>
              </el-select>
            </el-form-item>
          </section>
        </aside>
      </div>
    </el-form>

    <div v-if="!hasBug" class="bug-form__footer">
      <el-button @click="closeBug">取 消</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="disabled"
        @click="submitBug('bugForm')"
        >确 定</el-button
      >
    </div>

    <comment-overview
      v-if="hasBug"
      :visible.sync="commentOverviewVisible"
      :relative-id="bugId"
      :title="bugForm.bugName"
      placeholder="写一条缺陷评论……（Ctrl + Enter 发送）"
      @loaded="onCommentOverviewLoaded"
    />
  </div>
</template>
<script>
import bugApi from '../../http/BugApi'
import commentApi from '../../http/Comment'
import requestApi from '../../http/CodeChange'
import userSearch from '../../components/user-search.vue'
import commentOverview from '../../components/comment-overview.vue'
import {
  parseTags,
  joinTags,
  tagOptions,
  tagLabel,
  statusReadableColor,
  statusPillStyle as buildStatusPillStyle,
  DEFAULT_BUG_TAGS,
} from '../../lib/tag'
export default {
  components: {
    userSearch,
    commentOverview,
  },
  props: {
    edit: Boolean,
    bug: String,
    // 缺陷列表弹窗上下切换：上一条/下一条缺陷 id
    prevId: {
      type: String,
      default: '',
    },
    nextId: {
      type: String,
      default: '',
    },
    // 没有可选空间时禁用提交
    disabled: {
      type: Boolean,
      default: false,
    },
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
        // 弹窗内上下切换时组件已先切到目标缺陷，父级回传同一 id 无需重复初始化
        if (val && val === this.bugId) return
        this.bugId = val || ''
        // 已有缺陷默认进入查看态，由头部编辑按钮切换到表单
        this.isEdit = this.edit && !!val
        this.editBackup = null
        this.bugForm = this.blankForm()
        this.selectItem = {}
        this.comments = []
        this.commentMsg = ''
        this.commentOverviewVisible = false
        this.getBug()
      },
      deep: true,
      immediate: true,
    },
    space: {
      handler(val) {
        this.spaceId = val || this.$store.state.spaceId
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
  computed: {
    hasBug() {
      return !!(this.bug || this.bugId)
    },
    // 查看已有缺陷详情时不渲染输入框，可点击编辑进入表单
    isViewMode() {
      return this.hasBug && !this.isEdit
    },
    statusMeta() {
      return (
        this.statusList.find(
          (item) => String(item.value) === String(this.bugForm.status)
        ) || {}
      )
    },
    statusPillStyle() {
      if (!this.statusMeta.statusColor) return {}
      return buildStatusPillStyle(this.statusMeta.statusColor)
    },
    relationText() {
      return this.selectItem.name || this.bugForm.relationId || '-'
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
          { required: true, message: '请选择缺陷处理人', trigger: 'change' },
        ],
      },
      selectItem: {},
      // 编辑已有缺陷时的快照，取消时回退
      editBackup: null,
      commentMsg: '',
      comments: [],
      commentOverviewVisible: false,
    }
  },
  methods: {
    // 模板里直接调用，import 的函数不会自动挂到组件实例上
    statusReadableColor,
    tagLabel,
    levelText(level) {
      return { 1: '高', 2: '中', 3: '低' }[level] || '-'
    },
    levelClass(level) {
      return { 1: 'is-high', 2: 'is-middle', 3: 'is-low' }[level] || 'is-low'
    },
    pad2(value) {
      return String(value).padStart(2, '0')
    },
    timeText(timestamp) {
      if (!timestamp) return '-'
      const date = new Date(timestamp)
      if (Number.isNaN(date.getTime())) return '-'
      return (
        `${date.getFullYear()}-${this.pad2(date.getMonth() + 1)}-` +
        `${this.pad2(date.getDate())} ${this.pad2(date.getHours())}:` +
        `${this.pad2(date.getMinutes())}:${this.pad2(date.getSeconds())}`
      )
    },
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
    // 编辑已有缺陷：与需求详情一致，先备份当前数据再切表单
    startEdit() {
      this.editBackup = JSON.parse(
        JSON.stringify({
          bugForm: this.bugForm,
          bugTags: this.bugTags,
          selectItem: this.selectItem,
        })
      )
      this.isEdit = true
    },
    // 取消编辑：丢弃未保存的改动，回到查看态
    cancelEdit() {
      if (this.editBackup) {
        this.bugForm = this.editBackup.bugForm
        this.bugTags = this.editBackup.bugTags
        this.selectItem = this.editBackup.selectItem
        this.editBackup = null
      }
      this.isEdit = false
      this.getBug()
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
    goPrev() {
      this.switchBug(this.prevId)
    },
    goNext() {
      this.switchBug(this.nextId)
    },
    // 弹窗内上下切换缺陷：保持弹窗与提示不关闭，直接加载目标缺陷
    switchBug(id) {
      if (!id || id === this.bugId) return
      this.commentOverviewVisible = false
      this.isEdit = false
      this.editBackup = null
      this.bugId = id
      this.bugForm = this.blankForm()
      this.selectItem = {}
      this.comments = []
      this.commentMsg = ''
      this.getBug()
      this.$emit('change', id)
    },
    getBug() {
      // 创建态没有 bugId；有 id 就拉详情（只读引用也会进来）
      const bugId = this.bugId
      if (!bugId) {
        this.loading = false
        return
      }
      this.loading = true
      this.getCommentsList()
      bugApi
        .getBugDetail(bugId)
        .then((res) => {
          if (this.bugId !== bugId) return
          if (!res.data) {
            return
          }
          this.bugForm = res.data
          this.bugTags = parseTags(this.bugForm.tags)
          this.selectItem = {}
          this.bugForm.acceptorUser = this.bugForm.acceptor
            ? [
                {
                  userId: this.bugForm.acceptor,
                  name: this.bugForm.acceptorName,
                },
              ]
            : []
          this.querySearchAsync('', (array) => {
            if (this.bugId !== bugId) return
            const matched = array.find(
              (e) => String(e.relationId) === String(this.bugForm.relationId)
            )
            if (matched) {
              this.selectItem = matched
            }
          })
        })
        .catch(() => {})
        .finally(() => {
          if (this.bugId === bugId) {
            this.loading = false
          }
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
    openCommentOverview() {
      if (!this.hasBug) return
      this.commentOverviewVisible = true
    },
    // 速览里加载 / 发表评论后同步页面内评论列表
    onCommentOverviewLoaded(list) {
      this.comments = list || []
    },
    getCommentsList() {
      const bugId = this.bugId
      if (!bugId) return
      commentApi
        .getComments(bugId)
        .then((res) => {
          if (this.bugId !== bugId) return
          this.comments = res.data || []
        })
        .catch(() => {})
    },
    addComment() {
      const comment = this.commentMsg.trim()
      if (!comment || !this.bugId) return
      commentApi
        .createComment({ comment: comment, relativeId: this.bugId })
        .then((res) => {
          if (res.data) {
            this.$notify.success('添加评论成功')
            this.getCommentsList()
            this.commentMsg = ''
          } else {
            this.$notify.error('添加评论失败')
          }
        })
        .catch(() => {})
    },
    closeBug() {
      this.commentOverviewVisible = false
      this.bugForm = this.blankForm()
      this.bugTags = []
      this.selectItem = {}
      this.comments = []
      this.commentMsg = ''
      this.isEdit = false
      this.editBackup = null
      this.$emit('cancel')
    },
    submitBug(formName) {
      if (this.disabled) return
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }

        // 透传的空间/迭代为空时保留详情原有归属，避免编辑时被清空
        if (this.spaceId) {
          this.bugForm.spaceId = this.spaceId
        }
        if (this.iterationId) {
          this.bugForm.iterationId = this.iterationId
        }
        this.bugForm.tags = joinTags(this.bugTags)
        this.submitting = true
        if (this.hasBug) {
          bugApi
            .updateBug(this.bugForm)
            .then((res) => {
              if (res.data) {
                this.$notify.success('修改缺陷成功')
                this.isEdit = false
                this.editBackup = null
                this.getBug()
                this.$emit('updated')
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

.bug-form .wd-panel {
  padding: 12px 14px;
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
  gap: 12px;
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
  width: 300px;

  /* 右侧基础信息与需求详情保持同一套水平标签布局 */
  ::v-deep .el-form-item {
    margin-bottom: 8px;

    &:last-child {
      margin-bottom: 0;
    }
  }

  ::v-deep .el-form-item__label {
    display: inline-flex;
    float: left;
    align-items: center;
    box-sizing: border-box;
    width: 84px;
    padding: 0 10px 0 0;
    font-size: 12px;
    line-height: 28px;
    color: var(--wd-text-3);
    text-align: left;
  }

  ::v-deep .el-form-item__content {
    margin-left: 84px;
    font-size: 12.5px;
    line-height: 28px;
    color: var(--wd-text-1);
  }

  ::v-deep .el-form-item__error {
    padding-top: 2px;
  }

  ::v-deep .el-input__inner {
    height: 28px;
    font-size: 12px;
    line-height: 28px;
  }

  ::v-deep .el-input__icon {
    line-height: 28px;
  }
}

.bug-form__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--wd-s2);
  margin: 2px -20px 0;
  padding: 12px 20px 14px;
  border-top: 1px solid var(--wd-border);
}

/* ------------------------------------------------------ 查看模式（纯文本） */
.bug-view {
  padding-bottom: 24px;
}
.bug-view__head {
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--wd-border);
}
.bug-view__head-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: var(--wd-s2);
}
.bug-view__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2);

  .wd-chip {
    margin-right: 0;
  }
}
.bug-view__actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 6px;
}
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  &:hover:not(:disabled) {
    background: var(--wd-surface-2);
    color: var(--wd-text-1);
  }

  &:disabled {
    color: var(--wd-text-3);
    opacity: 0.45;
    cursor: not-allowed;
  }
}
.icon-divider {
  width: 1px;
  height: 14px;
  margin: 0 2px;
  background: var(--wd-border);
}
.bug-view__id {
  font-size: 12px;
  color: var(--wd-text-3);
}
.bug-view__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
  word-break: break-word;
}
.bug-view__body {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.bug-view__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.bug-view__side {
  flex-shrink: 0;
  width: 300px;
}

/* 查看态右侧基础信息：与需求详情同一套布局 */
.bug-meta-form {
  .meta-item {
    margin-bottom: 8px;

    &:last-child {
      margin-bottom: 0;
    }

    ::v-deep .el-form-item__label {
      padding-right: 10px;
      font-size: 12px;
      line-height: 22px;
      color: var(--wd-text-3);
    }

    ::v-deep .el-form-item__content {
      font-size: 12.5px;
      line-height: 22px;
      color: var(--wd-text-1);
    }
  }
}
.meta-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;

  i {
    width: 13px;
    font-size: 13px;
    color: var(--wd-text-3);
    text-align: center;
  }
}
.meta-ellipsis {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta-value {
  color: var(--wd-text-1);
}
.meta-user {
  display: inline-flex;
  align-items: center;
  color: var(--wd-text-1);

  .wd-avatar {
    width: 20px;
    height: 20px;
    font-size: 11px;
  }
}
.wd-pill.is-plain {
  color: var(--wd-text-2);
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-2);
}
.bug-view__text {
  font-size: 13px;
  line-height: 1.7;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.bug-view__grid {
  display: flex;
  gap: 16px;
}
.bug-view__field {
  flex: 1;
  min-width: 0;
}
.bug-view__field-label {
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.tag-view {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.tag-chip {
  height: 22px;
  padding: 0 8px;
  line-height: 22px;
  font-size: 12px;
  font-style: normal;
  color: var(--wd-brand-hover);
  background-color: var(--wd-brand-soft);
  border-radius: var(--wd-radius-xs);
}
.tag-empty {
  font-size: 12px;
  font-style: normal;
  color: var(--wd-text-3);
}

/* -------------------------------------------------------------- 讨论 */
.bug-form__comments {
  margin-top: 12px;
  margin-bottom: 24px;
}
.comment-overview-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  margin-left: auto;
  padding: 0 8px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;

  i {
    font-size: 13px;
  }
  &:hover {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}
.comment-editor__foot {
  margin-top: var(--wd-s2);
  text-align: right;
}
.comment-list {
  max-height: 280px;
  margin: var(--wd-s3) 0 0;
  padding: var(--wd-s3) 0 0;
  overflow-y: auto;
  list-style: none;
  border-top: 1px solid var(--wd-border);
}
.comment {
  display: flex;
  gap: var(--wd-s3);
  padding: var(--wd-s2) 0;

  & + .comment {
    border-top: 1px dashed var(--wd-border);
  }

  .wd-avatar {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    margin-right: 0;
  }
}
.comment__body {
  flex: 1;
  min-width: 0;
}
.comment__meta {
  display: flex;
  align-items: baseline;
  gap: var(--wd-s3);
}
.comment__name {
  font-size: 12.5px;
  color: var(--wd-text-1);
}
.comment__time {
  font-size: 11.5px;
  color: var(--wd-text-3);
}
.comment__text {
  margin-top: 2px;
  font-size: 13px;
  line-height: 1.65;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.comment-empty {
  padding: var(--wd-s3) 0;
  font-size: 12.5px;
  color: var(--wd-text-3);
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
