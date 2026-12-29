<template>
  <div class="demand-detail">
    <!-- 用普通 v-if 渲染遮罩，不再依赖 v-loading 指令，避免 HMR 后残留遮罩 -->
    <div v-if="loading && !demandForm.demandId" class="wd-loading">
      <i class="el-icon-loading wd-loading__icon" />
      <span class="wd-loading__text">正在加载需求详情</span>
    </div>
    <header class="detail-head">
      <div class="detail-head__main">
        <div class="detail-head__meta">
          <span class="wd-chip">STORY</span>
          <span class="detail-head__id text-mono">
            {{ demandForm.demandId }}
            <el-tooltip effect="dark" content="复制需求ID" placement="top">
              <i
                class="copy-icon el-icon-document-copy"
                :data-clipboard-text="demandForm.demandId"
              />
            </el-tooltip>
          </span>
          <span class="status-pill" :style="statusPillStyle">
            <el-select
              v-model="demandForm.status"
              size="mini"
              placeholder="状态"
              @change="statusChange"
            >
              <el-option
                v-for="(item, index) in statusOptions"
                :key="index"
                :label="item.statusName"
                :value="item.value"
              >
              </el-option>
            </el-select>
          </span>
          <el-tooltip
            effect="dark"
            :content="watched ? '取消关注' : '关注'"
            placement="top"
          >
            <i
              class="watch-icon"
              :class="watched ? 'el-icon-star-on is-on' : 'el-icon-star-off'"
              @click="toggleWatch"
            />
          </el-tooltip>
          <span v-if="draftInfo" class="draft-chip">本地草稿</span>
        </div>

        <h1 v-if="!isEdit" class="detail-head__title">
          {{ demandForm.demandName || '未命名需求' }}
        </h1>
        <el-input
          v-else
          v-model="demandForm.demandName"
          class="detail-head__title-input"
          placeholder="请输入需求标题"
        >
        </el-input>

        <div v-if="draftInfo && !isEdit" class="draft-bar">
          <i class="el-icon-folder-checked" />
          <span
            >本地草稿保存于 {{ draftInfo.savedAt | dateFormat }}，可恢复后继续编辑</span
          >
          <el-button type="text" size="mini" @click="restoreDraft"
            >恢复</el-button
          >
          <el-button type="text" size="mini" @click="discardDraft"
            >丢弃</el-button
          >
        </div>
      </div>

      <div class="detail-head__actions">
        <template v-if="!isEdit">
          <button
            class="icon-btn"
            title="上一个需求"
            :disabled="!prevId"
            @click="goPrev"
          >
            <i class="el-icon-arrow-up" />
          </button>
          <button
            class="icon-btn"
            title="下一个需求"
            :disabled="!nextId"
            @click="goNext"
          >
            <i class="el-icon-arrow-down" />
          </button>
          <span class="icon-divider" />
          <button class="icon-btn" title="编辑" @click="startEdit">
            <i class="el-icon-edit" />
          </button>
          <el-dropdown trigger="click" @command="handleMore">
            <button class="icon-btn" title="更多">
              <i class="el-icon-more more-icon" />
            </button>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item command="child" icon="el-icon-document-add"
                >创建子需求</el-dropdown-item
              >
              <el-dropdown-item command="bug" icon="el-icon-warning-outline"
                >创建缺陷</el-dropdown-item
              >
              <el-dropdown-item command="copy" icon="el-icon-document-copy"
                >复制需求</el-dropdown-item
              >
              <el-dropdown-item command="move" icon="el-icon-rank"
                >移动需求</el-dropdown-item
              >
              <el-dropdown-item command="transform" icon="el-icon-s-promotion"
                >转缺陷</el-dropdown-item
              >
              <el-dropdown-item command="draft" icon="el-icon-folder-checked"
                >草稿缓存</el-dropdown-item
              >
              <el-dropdown-item command="delete" icon="el-icon-delete" divided
                >删除</el-dropdown-item
              >
            </el-dropdown-menu>
          </el-dropdown>
          <button
            v-if="!standalone"
            class="icon-btn"
            title="新窗口打开"
            @click="openNewWindow"
          >
            <i class="el-icon-top-right" />
          </button>
        </template>
        <template v-else>
          <el-button size="mini" @click="cancelEdit">取 消</el-button>
          <el-button
            size="mini"
            type="primary"
            :loading="submitting"
            @click="submitInfo('demandForm')"
            >保 存</el-button
          >
        </template>
        <!-- 关闭常驻：编辑态下也能直接关窗 -->
        <button class="icon-btn" title="关闭" @click="closeDetail">
          <i class="el-icon-close" />
        </button>
      </div>
    </header>

    <el-form
      :model="demandForm"
      ref="demandForm"
      size="small"
      :rules="demandRules"
      label-width="84px"
      class="detail-form"
    >
      <div class="detail-body">
        <div class="detail-main">
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">需求描述</span>
            </div>
            <div v-if="!isEdit" class="desc-text">
              {{ demandForm.demandContent || '暂无描述，点右上角「编辑」补充' }}
            </div>
            <el-input
              v-else
              type="textarea"
              :autosize="{ minRows: 10, maxRows: 26 }"
              placeholder="背景、目标、验收标准……"
              v-model="demandForm.demandContent"
            >
            </el-input>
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
              <li class="comment" v-for="(item, index) in comments" :key="index">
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
        <aside class="detail-side">
          <section class="wd-panel">
            <div class="wd-panel__head">
              <span class="wd-panel__title">基础信息</span>
            </div>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-circle-check" />状态</span
                >
              </template>
              <span
                v-if="statusName"
                class="wd-pill"
                :class="{ 'is-plain': !statusPillStyle.color }"
                :style="statusPillStyle"
                >{{ statusName }}</span
              >
              <span v-else class="meta-value">-</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-s-flag" />优先级</span
                >
              </template>
              <span
                v-if="demandForm.level"
                class="wd-level"
                :class="levelClass(demandForm.level)"
                >{{ levelText(demandForm.level) }}</span
              >
              <span v-else class="meta-value">-</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-connection" />父需求</span
                >
              </template>
              <span class="meta-value meta-ellipsis">{{ parentText }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-refresh" />迭代</span
                >
              </template>
              <span
                v-if="iterationName"
                class="meta-value meta-link meta-ellipsis"
                :title="iterationName"
                @click="goIteration"
                >{{ iterationName }}</span
              >
              <span v-else class="meta-value">-</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-folder-opened" />空间</span
                >
              </template>
              <span
                v-if="spaceName"
                class="meta-value meta-link meta-ellipsis"
                :title="spaceName"
                @click="goSpace"
                >{{ spaceName }}</span
              >
              <span v-else class="meta-value">-</span>
            </el-form-item>
            <el-form-item label="处理人" prop="acceptor" class="meta-item">
              <userSearch
                v-if="isEdit"
                :users="demandForm.acceptorUser"
                :single="true"
                @clearUser="clearUser"
                @chooseUser="selectUser"
              ></userSearch>
              <span v-else-if="demandForm.acceptorName" class="meta-user">
                <span class="wd-avatar">{{
                  demandForm.acceptorName.charAt(0)
                }}</span>
                {{ demandForm.acceptorName }}
              </span>
              <span v-else class="meta-value">-</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-user" />提出人</span
                >
              </template>
              <span class="meta-value">{{ demandForm.proposerName || '-' }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-date" />预计开始</span
                >
              </template>
              <span class="meta-value">{{ dayText(demandForm.startTime) }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-date" />预计结束</span
                >
              </template>
              <span class="meta-value">{{ dayText(demandForm.expectTime) }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-odometer" />工作量</span
                >
              </template>
              <span class="meta-value">{{
                demandForm.workload ? demandForm.workload + ' 人/日' : '-'
              }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-medal" />客户价值</span
                >
              </template>
              <span class="meta-value">{{ demandForm.customerValue || '-' }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-check" />接受时间</span
                >
              </template>
              <span class="meta-value">{{ timeText(demandForm.acceptTime) }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-time" />创建时间</span
                >
              </template>
              <span class="meta-value">{{ timeText(demandForm.createTime) }}</span>
            </el-form-item>
            <el-form-item class="meta-item">
              <template slot="label">
                <span class="meta-label"
                  ><i class="el-icon-collection-tag" />标签</span
                >
              </template>
              <span v-if="!isEdit" class="tag-view">
                <i v-for="tag in demandTags" :key="tag" class="tag-chip">
                  {{ tagLabel(tag, tagList) }}
                </i>
                <em v-if="!demandTags.length" class="tag-empty">暂无标签</em>
              </span>
              <el-select
                v-else
                v-model="demandTags"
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
          </section>
        </aside>
      </div>
    </el-form>

    <el-dialog
      :visible.sync="childDialog"
      width="880px"
      class="detail-sub-dialog"
      append-to-body
    >
      <div slot="title" class="detail-sub-dialog__title">创建子需求</div>
      <demandCreate
        v-if="childDialog"
        :space="demandForm.spaceId"
        :iteration="demandForm.iterationId"
        :parent-id="demandId"
        @created="onChildCreated"
        @cancel="childDialog = false"
      />
    </el-dialog>

    <el-dialog
      :visible.sync="bugDialog"
      width="880px"
      class="detail-sub-dialog"
      append-to-body
    >
      <div slot="title" class="detail-sub-dialog__title">
        {{ bugMode === 'transform' ? '转缺陷' : '创建缺陷' }}
      </div>
      <bugDetail
        v-if="bugDialog"
        :edit="false"
        :space="demandForm.spaceId"
        :iteration="demandForm.iterationId"
        :initial="bugInitial"
        @cancel="bugDialog = false"
      />
    </el-dialog>

    <el-dialog
      title="移动需求"
      :visible.sync="moveDialog"
      width="420px"
      append-to-body
    >
      <div class="move-body">
        <div class="move-label">目标空间</div>
        <el-select
          v-model="moveSpaceId"
          size="small"
          placeholder="选择空间"
          class="move-select"
        >
          <el-option
            v-for="item in spaces"
            :key="item.spaceId"
            :label="item.spaceName"
            :value="item.spaceId"
          />
        </el-select>
        <p class="move-hint">移动后会清空当前迭代归属。</p>
      </div>
      <div slot="footer">
        <el-button size="small" @click="moveDialog = false">取 消</el-button>
        <el-button
          size="small"
          type="primary"
          :loading="moving"
          @click="confirmMove"
          >确定移动</el-button
        >
      </div>
    </el-dialog>

    <comment-overview
      v-if="demandId"
      :visible.sync="commentOverviewVisible"
      :relative-id="demandId"
      :title="demandForm.demandName"
      placeholder="写一条需求评论……（Ctrl + Enter 发送）"
      @loaded="onCommentOverviewLoaded"
    />
  </div>
</template>
<script>
import Clipboard from 'clipboard'
import DemandApi from '../../http/DemandApi'
import CommentApi from '../../http/Comment'
import SpaceApi from '../../http/Space'
import IterationApi from '../../http/Iteration'
import userSearch from '../../components/user-search.vue'
import demandCreate from './demand-create.vue'
import bugDetail from './bug-detail.vue'
import commentOverview from '../../components/comment-overview.vue'
import workbenchLocal from '../../lib/workbench-local'
import {
  parseTags,
  joinTags,
  tagOptions,
  tagLabel,
  statusPillStyle as buildStatusPillStyle,
  statusReadableColor,
  DEFAULT_DEMAND_TAGS,
} from '../../lib/tag'

export default {
  props: {
    demand: {
      type: String,
    },
    // 当前列表里的上一条/下一条，用于头部上下切换
    prevId: {
      type: String,
      default: '',
    },
    nextId: {
      type: String,
      default: '',
    },
    // 独立页面（新窗口）里不展示「新窗口打开」
    standalone: Boolean,
  },
  components: {
    userSearch,
    demandCreate,
    bugDetail,
    commentOverview,
  },
  watch: {
    // 首次创建和上/下切换都走这里，保证拿到 id 就一定发请求
    demand: {
      immediate: true,
      handler(val) {
        if (!val || val === this.demandId) {
          return
        }
        this.demandId = val
        this.commentOverviewVisible = false
        this.isEdit = false
        this.editBackup = null
        this.init()
      },
    },
    // 字典回来晚于详情时，把历史数据里的数字标签回写成名称
    tagList() {
      this.demandTags = this.demandTags.map((tag) =>
        tagLabel(tag, this.tagList)
      )
    },
  },
  data() {
    return {
      demandForm: {},
      demandId: '',
      tagList: [],
      demandTags: [],
      commentMsg: '',
      isEdit: false,
      // 详情请求中：避免接口未回来时先渲染出一片空字段
      loading: false,
      // 请求开始时间：弹窗重新打开时用于判断 loading 是否已僵死
      loadingAt: 0,
      // 请求序号：切换需求后只认最后一次请求，避免旧响应覆盖新数据
      detailRequestSeq: 0,
      detailTimer: null,
      // 进入编辑时留一份快照，取消时立即回退（不依赖接口返回）
      editBackup: null,
      submitting: false,
      watched: false,
      draftInfo: null,
      childDialog: false,
      bugDialog: false,
      bugMode: 'bug',
      bugInitial: null,
      moveDialog: false,
      moving: false,
      moveSpaceId: '',
      spaces: [],
      statusOptions: [],
      comments: [],
      commentOverviewVisible: false,
      // 详情接口只存 spaceId / iterationId / parentId，这里按需补名称
      spaceName: '',
      iterationName: '',
      parentName: '',
      demandRules: {
        acceptor: [
          { required: true, validator: this.validAcceptor, trigger: 'change' },
        ],
      },
    }
  },
  computed: {
    // 状态胶囊：文字 / 描边 / 底色都从后端 statusColor 推导，并按主题明暗保证可读
    statusPillStyle() {
      const meta =
        this.statusOptions.find(
          (item) => item.value == this.demandForm.status
        ) || {}
      if (!meta.statusColor) {
        return {}
      }
      return buildStatusPillStyle(meta.statusColor)
    },
    statusName() {
      const meta =
        this.statusOptions.find(
          (item) => item.value == this.demandForm.status
        ) || {}
      return meta.statusName || ''
    },
    parentText() {
      if (!this.demandForm.parentId) return '-'
      return this.parentName || '已关联父需求'
    },
  },
  methods: {
    // 模板里直接调用，import 的函数不会自动挂到组件实例上
    tagLabel,
    statusReadableColor,
    levelText(level) {
      return { 1: '高', 2: '中', 3: '低' }[level] || '-'
    },
    levelClass(level) {
      return { 1: 'is-high', 2: 'is-middle', 3: 'is-low' }[level] || 'is-low'
    },
    pad2(value) {
      return String(value).padStart(2, '0')
    },
    // 基础信息里的日期统一格式，空值显示 -
    dayText(timestamp) {
      if (!timestamp) return '-'
      const date = new Date(timestamp)
      return (
        `${date.getFullYear()}-${this.pad2(date.getMonth() + 1)}-` +
        this.pad2(date.getDate())
      )
    },
    timeText(timestamp) {
      if (!timestamp) return '-'
      const date = new Date(timestamp)
      return (
        `${this.dayText(timestamp)} ${this.pad2(date.getHours())}:` +
        `${this.pad2(date.getMinutes())}:${this.pad2(date.getSeconds())}`
      )
    },
    // 基础信息里的空间 / 迭代可点击跳到对应页面
    goSpace() {
      if (!this.demandForm.spaceId) return
      this.$emit('close')
      this.$router
        .push({
          path: '/space',
          query: { spaceId: this.demandForm.spaceId, tab: '1' },
        })
        // 已经在目标页时路由会判重复跳转，忽略即可
        .catch(() => {})
    },
    goIteration() {
      const { spaceId, iterationId } = this.demandForm
      if (!iterationId) return
      this.$emit('close')
      this.$router
        .push({
          path: '/space',
          query: { spaceId: spaceId || '', tab: '3', iterationId },
        })
        .catch(() => {})
    },
    validAcceptor(rule, value, callback) {
      if (!this.demandForm.acceptor || !this.demandForm.acceptorName) {
        callback(new Error('请选择需求负责人'))
      } else {
        callback()
      }
    },
    selectUser(userList) {
      this.demandForm.acceptor = userList[0].userId
      this.demandForm.acceptorName = userList[0].name
      this.demandForm.acceptorUser = userList
      this.$nextTick(() => {
        this.$refs.demandForm.validate() // 确保数据更新后再校验
      })
    },
    clearUser() {
      this.demandForm.acceptor = ''
      this.demandForm.acceptorName = ''
      this.demandForm.acceptorUser = []
      this.$nextTick(() => {
        this.$refs.demandForm.validate() // 确保数据更新后再校验
      })
    },
    submitInfo(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }
        this.demandForm.tag = joinTags(this.demandTags)
        this.submitting = true
        DemandApi.updateDemand(this.demandForm)
          .then((res) => {
            if (res.data) {
              this.$notify.success('更新成功')
              this.isEdit = false
              this.editBackup = null
              this.draftInfo = null
              workbenchLocal.removeDraft(this.demandId)
              this.$emit('updated')
            } else {
              this.$notify.error('更新失败')
            }
          })
          .finally(() => {
            this.submitting = false
          })
      })
    },
    // 编辑前存快照；取消时先本地回退，再拉一次最新详情
    startEdit() {
      this.editBackup = JSON.parse(JSON.stringify(this.demandForm))
      this.isEdit = true
    },
    // 取消编辑：丢弃未保存的改动
    cancelEdit() {
      if (this.editBackup) {
        this.demandForm = this.editBackup
        this.demandTags = parseTags(this.demandForm.tag)
        this.editBackup = null
      }
      this.isEdit = false
      this.getDemandDetail()
    },
    // 关窗时清掉编辑态，避免下次打开还停在编辑中
    closeDetail() {
      this.commentOverviewVisible = false
      this.isEdit = false
      this.editBackup = null
      this.$emit('close')
    },
    initCopy() {
      let _this = this
      let clipboard = new Clipboard('.copy-icon')

      clipboard.on('success', function () {
        _this.$notify.success('复制成功')
      })
      clipboard.on('error', function () {
        _this.$notify.success('复制失败')
      })
    },
    // 弹窗每次打开时兜底：实例没拿到数据、且没有进行中的请求（或 loading 已僵死）时重新拉取
    reloadIfNeeded() {
      if (!this.demand || this.demandForm.demandId === this.demand) return
      if (this.loading && Date.now() - this.loadingAt < 3500) return
      this.demandId = this.demand
      this.init()
    },
    getDemandDetail() {
      if (!this.demandId) {
        this.loading = false
        return
      }
      const requestSeq = ++this.detailRequestSeq
      const isLatest = () => requestSeq === this.detailRequestSeq
      this.loading = true
      this.loadingAt = Date.now()
      this.demandForm = {}
      this.demandTags = []
      this.spaceName = ''
      this.iterationName = ''
      this.parentName = ''
      // 兜底：请求异常或长时间无响应时也要结束 loading，避免弹窗一直转圈
      clearTimeout(this.detailTimer)
      this.detailTimer = setTimeout(() => {
        if (!isLatest()) return
        this.loading = false
        this.$message.error('需求详情加载超时，请稍后重试')
      }, 15000)
      DemandApi.getDemandDetail(this.demandId)
        .then((res) => {
          if (!isLatest() || !res.data) {
            return
          }
          this.demandForm = res.data
          this.demandTags = parseTags(this.demandForm.tag)
          this.demandForm.acceptorUser = [
            {
              userId: this.demandForm.acceptor,
              name: this.demandForm.acceptorName,
            },
          ]
          this.watched = workbenchLocal.isWatched(this.demandId)
          this.draftInfo = workbenchLocal.findDraft(this.demandId)
          this.loadRelationNames(requestSeq)
        })
        .catch(() => {})
        .finally(() => {
          if (!isLatest()) return
          clearTimeout(this.detailTimer)
          this.loading = false
        })
    },
    // 基础信息里的空间 / 迭代 / 父需求只存了 id，按需补名称，失败不影响主流程
    loadRelationNames(requestSeq) {
      const isLatest = () => requestSeq === this.detailRequestSeq
      const { spaceId, iterationId, parentId } = this.demandForm
      if (spaceId) {
        SpaceApi.getSpaceDetail(spaceId)
          .then((res) => {
            if (isLatest() && res.data) {
              this.spaceName = res.data.spaceName || ''
            }
          })
          .catch(() => {})
      }
      if (iterationId) {
        IterationApi.getIterationDetail(iterationId)
          .then((res) => {
            if (isLatest() && res.data) {
              this.iterationName = res.data.name || ''
            }
          })
          .catch(() => {})
      }
      if (parentId) {
        DemandApi.getDemandDetail(parentId)
          .then((res) => {
            if (isLatest() && res.data) {
              this.parentName = res.data.demandName || ''
            }
          })
          .catch(() => {})
      }
    },
    getstatusList() {
      DemandApi.getDemandStatuses().then((res) => {
        this.statusOptions = res.data
      })
    },
    getDemandTags() {
      DemandApi.getDemandTags()
        .then((res) => {
          this.tagList = tagOptions(res.data, DEFAULT_DEMAND_TAGS)
        })
        .catch(() => {
          this.tagList = tagOptions([], DEFAULT_DEMAND_TAGS)
        })
    },
    statusChange() {
      DemandApi.updateDemand({
        status: this.demandForm.status,
        demandId: this.demandId,
      })
        .then((res) => {
          if (res.data) {
            this.$notify.success('修改状态成功')
          }
        })
        .catch(() => {
          this.getDemandDetail()
        })
    },
    openCommentOverview() {
      if (!this.demandId) return
      this.commentOverviewVisible = true
    },
    // 速览里加载 / 发表评论后同步页面内评论列表
    onCommentOverviewLoaded(list) {
      this.comments = list || []
    },
    getCommentsList() {
      if (!this.demandId) {
        return
      }
      CommentApi.getComments(this.demandId).then((res) => {
        this.comments = res.data
      })
    },
    addComment() {
      let data = {
        comment: this.commentMsg,
        relativeId: this.demandId,
      }
      CommentApi.createComment(data).then((res) => {
        if (res.data) {
          this.$notify.success('添加评论成功')
          this.getCommentsList()
          this.commentMsg = ''
        } else {
          this.$notify.error('添加评论失败')
        }
      })
    },
    // 工作台本地快照：关注 / 最近访问 / 草稿共用同一份结构
    demandSnapshot() {
      const meta =
        this.statusOptions.find(
          (item) => item.value == this.demandForm.status
        ) || {}
      return workbenchLocal.snapshotOf({
        id: this.demandId,
        type: 'story',
        title: this.demandForm.demandName,
        status: this.demandForm.status,
        statusName: meta.statusName,
        statusColor: meta.statusColor,
        level: this.demandForm.level,
        iterationId: this.demandForm.iterationId,
        spaceId: this.demandForm.spaceId,
        expectTime: this.demandForm.expectTime,
        createTime: this.demandForm.createTime,
        updateTime: Date.now(),
        acceptor: this.demandForm.acceptor,
        acceptorName: this.demandForm.acceptorName,
        parentId: this.demandForm.parentId,
      })
    },
    toggleWatch() {
      this.watched = workbenchLocal.toggleWatch(this.demandSnapshot())
      this.$notify.success(this.watched ? '已加入关注' : '已取消关注')
    },
    goPrev() {
      this.switchTo(this.prevId)
    },
    goNext() {
      this.switchTo(this.nextId)
    },
    switchTo(id) {
      if (!id || id === this.demandId) {
        return
      }
      this.commentOverviewVisible = false
      this.isEdit = false
      this.editBackup = null
      this.demandId = id
      this.getDemandDetail()
      this.getCommentsList()
      this.$emit('change', id)
    },
    handleMore(command) {
      const actions = {
        child: this.openChildDialog,
        bug: () => this.openBugDialog('bug'),
        copy: this.copyDemand,
        move: this.openMoveDialog,
        transform: () => this.openBugDialog('transform'),
        draft: this.cacheDraft,
        delete: this.removeDemand,
      }
      const action = actions[command]
      if (action) {
        action()
      }
    },
    openChildDialog() {
      this.childDialog = true
    },
    onChildCreated() {
      this.childDialog = false
      this.$notify.success('子需求已创建')
      this.$emit('updated')
    },
    // 创建缺陷只带关联；转缺陷同时把标题与描述搬过去
    openBugDialog(mode) {
      this.bugMode = mode
      const relation = {
        relationId: this.demandId,
        relationName: this.demandForm.demandName,
      }
      this.bugInitial =
        mode === 'transform'
          ? {
              bugName: this.demandForm.demandName,
              scene: this.demandForm.demandContent,
              ...relation,
            }
          : relation
      this.bugDialog = true
    },
    copyDemand() {
      const demand = {
        demandName: `${this.demandForm.demandName || ''}（副本）`.slice(0, 50),
        demandContent: this.demandForm.demandContent,
        customerValue: this.demandForm.customerValue,
        acceptor: this.demandForm.acceptor,
        acceptorName: this.demandForm.acceptorName,
        level: this.demandForm.level,
        expectTime: this.demandForm.expectTime,
        workload: this.demandForm.workload,
        tag: joinTags(this.demandTags),
        spaceId: this.demandForm.spaceId,
        iterationId: this.demandForm.iterationId,
        parentId: this.demandForm.parentId,
      }
      DemandApi.createDemand(demand)
        .then((res) => {
          if (res.data) {
            this.$notify.success('已复制为新需求')
            this.$emit('updated')
          } else {
            this.$notify.error('复制失败')
          }
        })
        .catch(() => this.$notify.error('复制失败'))
    },
    openMoveDialog() {
      this.moveSpaceId = this.demandForm.spaceId || ''
      this.moveDialog = true
      SpaceApi.getSpaceList()
        .then((res) => {
          this.spaces = res.data || []
        })
        .catch(() => {
          this.spaces = []
        })
    },
    confirmMove() {
      if (!this.moveSpaceId) {
        this.$notify.warning('请选择目标空间')
        return
      }
      if (this.moveSpaceId === this.demandForm.spaceId) {
        this.moveDialog = false
        return
      }
      this.moving = true
      DemandApi.updateDemand({
        demandId: this.demandId,
        spaceId: this.moveSpaceId,
        iterationId: '',
      })
        .then((res) => {
          if (res.data) {
            this.demandForm.spaceId = this.moveSpaceId
            this.demandForm.iterationId = ''
            this.moveDialog = false
            this.$notify.success('移动成功')
            this.$emit('updated')
          } else {
            this.$notify.error('移动失败')
          }
        })
        .catch(() => this.$notify.error('移动失败'))
        .finally(() => {
          this.moving = false
        })
    },
    cacheDraft() {
      workbenchLocal.saveDraft(this.demandSnapshot(), {
        demandName: this.demandForm.demandName,
        demandContent: this.demandForm.demandContent,
        customerValue: this.demandForm.customerValue,
        level: this.demandForm.level,
        expectTime: this.demandForm.expectTime,
        workload: this.demandForm.workload,
        acceptor: this.demandForm.acceptor,
        acceptorName: this.demandForm.acceptorName,
        tag: joinTags(this.demandTags),
        parentId: this.demandForm.parentId,
      })
      this.draftInfo = workbenchLocal.findDraft(this.demandId)
      this.$notify.success('已缓存到本地草稿')
    },
    restoreDraft() {
      if (!this.draftInfo || !this.draftInfo.payload) {
        return
      }
      Object.assign(this.demandForm, this.draftInfo.payload)
      this.demandTags = parseTags(this.demandForm.tag)
      this.isEdit = true
      this.$notify.success('草稿已恢复，记得保存')
    },
    discardDraft() {
      workbenchLocal.removeDraft(this.demandId)
      this.draftInfo = null
      this.$notify.success('草稿已丢弃')
    },
    removeDemand() {
      this.$confirm('删除后不可恢复，确认删除该需求？', '删除需求', {
        type: 'warning',
        confirmButtonText: '删 除',
        cancelButtonText: '取 消',
      })
        .then(() => {
          DemandApi.deleteDemand(this.demandId).then((res) => {
            if (res.data) {
              workbenchLocal.removeDraft(this.demandId)
              this.$notify.success('删除成功')
              this.$emit('deleted', this.demandId)
            } else {
              this.$notify.error('删除失败')
            }
          })
        })
        .catch(() => {})
    },
    openNewWindow() {
      const { origin, pathname } = window.location
      window.open(`${origin}${pathname}#/demand/${this.demandId}`, '_blank')
    },
    init() {
      this.getDemandDetail()
      this.getCommentsList()
      this.getstatusList()
      this.getDemandTags()
    },
  },
  mounted() {
    this.initCopy()
    // 旧版本用 v-loading 指令渲染遮罩，HMR 后可能残留一个手动插入的遮罩节点，这里清理掉
    const staleMask = this.$el.querySelector('.el-loading-mask')
    if (staleMask) {
      staleMask.parentNode.removeChild(staleMask)
    }
  },
  beforeDestroy() {
    clearTimeout(this.detailTimer)
  },
}
</script>
<style lang="less" scoped>
.demand-detail {
  position: relative;
  min-height: 360px;
  padding: 2px 0 4px;
}

/* ---------------------------------------------------------- 头部 */
.detail-head {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s4);
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--wd-border);
}

.detail-head__main {
  flex: 1;
  min-width: 0;
}

.detail-head__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2);
  margin-bottom: var(--wd-s2);

  .wd-chip {
    margin-right: 0;
  }
}

.detail-head__id {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.copy-icon {
  cursor: pointer;
  transition: color 0.15s ease;

  &:hover {
    color: var(--wd-brand-hover);
  }
}

/* 状态胶囊：外层描边/底色由 statusColor 推导，内部 select 透明化 */
.status-pill {
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: 999px;
  background: var(--wd-surface-2);

  ::v-deep .el-select {
    display: inline-flex;
    align-items: center;
  }

  ::v-deep .el-input {
    width: 96px;
    margin: 0;
  }

  ::v-deep .el-input__inner {
    height: 20px;
    padding: 0 24px 0 10px;
    border: none;
    background: transparent;
    color: inherit;
    font-size: 11.5px;
    line-height: 20px;
  }

  /* 箭头垂直居中：Element 默认图标 line-height 为 mini 输入框的 28px，
     在 20px 胶囊里会向下偏移并被 overflow 裁切 */
  ::v-deep .el-input__suffix {
    right: 7px;
    display: flex;
    align-items: center;
    height: 100%;
    color: inherit;
  }

  ::v-deep .el-input__suffix-inner {
    display: inline-flex;
    align-items: center;
    height: 100%;
  }

  ::v-deep .el-input__icon,
  ::v-deep .el-select__caret {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 14px;
    height: 100%;
    line-height: 1;
    font-size: 11px;
    color: inherit;
  }

  &:hover {
    border-color: var(--wd-border-strong);
  }
}

.detail-head__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
  word-break: break-word;
}

.detail-head__title-input {
  ::v-deep .el-input__inner {
    height: 32px;
    font-size: 15px;
    font-weight: 600;
  }
}

.detail-head__actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 2px;
  padding-top: 2px;
}

/* 头部图标按钮：与截图一致，上下切换 / 编辑 / 更多 / 新窗口 / 关闭 */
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
  margin: 0 3px;
  background: var(--wd-border);
}

.more-icon {
  transform: rotate(90deg);
}

.watch-icon {
  font-size: 15px;
  color: var(--wd-text-3);
  cursor: pointer;
  transition: color 0.15s ease;

  &:hover {
    color: var(--wd-warning);
  }

  &.is-on {
    color: var(--wd-warning);
  }
}

.draft-chip {
  padding: 0 6px;
  font-size: 11px;
  line-height: 18px;
  color: var(--wd-warning);
  background: var(--wd-surface-2);
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
}

.draft-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  padding: 4px 8px;
  font-size: 12px;
  color: var(--wd-text-2);
  background: var(--wd-surface-2);
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);

  .el-button {
    padding: 0 4px;
  }
}

/* ---------------------------------------------------------- 主体 */
.detail-body {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.detail-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-width: 0;

  /* 编辑态描述/评论框与创建表单保持同一密度 */
  ::v-deep .el-textarea__inner {
    padding: 7px 10px;
    font-size: 13px;
    line-height: 1.55;
  }
}

.detail-side {
  flex-shrink: 0;
  width: 300px;
}

/* 弹窗尺寸收紧后，面板内边距也跟着小一号 */
.wd-panel {
  padding: 12px 14px;
}

.desc-text {
  min-height: 140px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--wd-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}

/* --------------------------------------------------- 右侧基础信息 */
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

/* 与截图一致：标签前带图标，图标与文字左对齐 */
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

.meta-link {
  color: var(--wd-brand-hover);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

/* 后端未配置 statusColor 时的中性胶囊 */
.wd-pill.is-plain {
  color: var(--wd-text-2);
  border-color: var(--wd-border-strong);
  background: var(--wd-surface-2);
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

/* -------------------------------------------------------------- 讨论 */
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

/* -------------------------------------------------------------- 标签 */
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

/* -------------------------------------------------- 子弹窗（子需求/缺陷/移动）*/
.detail-sub-dialog {
  ::v-deep .el-dialog__body {
    padding: 0;
  }
}

.detail-sub-dialog__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.move-body {
  padding: 2px 0;
}

.move-label {
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--wd-text-3);
}

.move-select {
  width: 100%;
}

.move-hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--wd-text-3);
}
</style>
