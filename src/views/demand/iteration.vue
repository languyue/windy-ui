<template>
  <div style="width: 100%">
    <el-container style="width: 100%">
      <!-- 左侧迭代列表开始 -->
      <el-aside v-bind:style="{ width: detailWidth + 'px' }" id="resize">
        <div class="top-op">
          <el-row>
            <el-col :span="8"
              ><div class="create-line" @click="showIterationDialog">
                <i class="el-icon-plus" /> 创建
              </div></el-col
            >
            <el-col :span="16"
              ><div class="query-div">
                <el-input
                  size="mini"
                  clearable
                  v-model="filterName"
                  placeholder="过滤迭代名称"
                >
                  <i slot="prefix" class="el-input__icon el-icon-search"></i
                ></el-input></div
            ></el-col>
          </el-row>
        </div>
        <el-scrollbar>
          <div
            class="iteration-div"
            v-for="(item, index) in iterations"
            :key="index"
            @click="clickIteration(item)"
          >
            <div class="title">
              <text-view :text="item.name" :len="30"></text-view>
            </div>
            <div class="period">
              周期: {{ item.startTime | dayFormat }} ~
              {{ item.endTime | dayFormat }}
            </div>
            <div class="split-line"></div>
            <div class="status">
              状态:
              <span
                class="status-pill"
                :class="'is-' + matchStatus(item.status).type"
              >
                {{ matchStatus(item.status).name }}
              </span>
            </div>
            <div class="op-div">
              <el-dropdown
                size="mini"
                placement="right-start"
                @command="selectCommand($event, item)"
              >
                <span>
                  <i class="el-icon-s-tools" />
                </span>
                <el-dropdown-menu slot="dropdown">
                  <el-dropdown-item command="edit">编辑</el-dropdown-item>
                  <el-dropdown-item command="delete">删除</el-dropdown-item>
                </el-dropdown-menu>
              </el-dropdown>
            </div>
          </div>
        </el-scrollbar>
      </el-aside>
      <div class="split-div">
        <div
          class="dragWidth"
          id="set_menu_width"
          @click="dragControllerDiv"
        ></div>
        <i
          v-bind:class="{
            'el-icon-arrow-left': !isCollapse,
            'el-icon-arrow-right': isCollapse,
            'left-icon': true,
          }"
          @click="hideMenu"
        />
      </div>
      <!-- 左侧迭代列表结束 -->
      <!-- 右侧内容开始 -->
      <el-main>
        <el-empty
          v-if="iterationInfo == null"
          description="请在左侧选择迭代"
        ></el-empty>
        <div v-else class="main-content">
          <div class="content-title">
            <span class="content-title__name">
              <i class="el-icon-add-location"></i>迭代名称:
              <text-view :text="iterationInfo.name" />
            </span>
            <span class="content-title__period">
              <i class="el-icon-date"></i>开发周期:
              {{ iterationInfo.startTime | dayFormat }} ~
              {{ iterationInfo.endTime | dayFormat }}
            </span>
          </div>
          <el-tabs v-model="activeName" @tab-click="handleClick">
            <!-- 预览开始 -->
            <el-tab-pane label="概览" name="review">
              <div class="review-div">
                <div class="ui-container">
                  <div class="ui-item">
                    <div class="title">需求个数</div>
                    <span>{{ statistic.demandCount }}</span>
                  </div>
                  <div class="ui-item">
                    <div class="title">缺陷个数</div>
                    <span>{{ statistic.bugCount }}</span>
                  </div>
                  <div class="ui-item">
                    <div class="title">总工时</div>
                    <span>{{ statistic.workload }}</span>
                  </div>
                </div>

                <div class="bottom-line">
                  <el-row :gutter="20">
                    <el-col :span="8">
                      <div class="desc-box">
                        <el-descriptions
                          size="medium"
                          title="迭代信息"
                          :column="1"
                        >
                          <el-descriptions-item>
                            <span slot="label">
                              <i class="el-icon-s-opportunity" /> 迭代ID
                            </span>
                            {{ iterationInfo.iterationId }}
                          </el-descriptions-item>
                          <el-descriptions-item>
                            <span slot="label">
                              <i class="el-icon-turn-off" /> 状态
                            </span>
                            <el-dropdown
                              size="small"
                              placement="right-start"
                              @command="updateIterationStatus"
                            >
                              <el-tag
                                size="mini"
                                class="tag-status"
                                :type="matchStatus(iterationInfo.status).type"
                              >
                                {{ matchStatus(iterationInfo.status).name }}
                                <i class="el-icon-caret-bottom" />
                              </el-tag>
                              <el-dropdown-menu slot="dropdown">
                                <el-dropdown-item
                                  :command="item.value"
                                  v-for="(item, index) in statusList"
                                  :key="index"
                                >
                                  <span :style="{ color: item.statusColor }">{{
                                    item.statusName
                                  }}</span>
                                </el-dropdown-item>
                              </el-dropdown-menu>
                            </el-dropdown>
                          </el-descriptions-item>
                          <el-descriptions-item>
                            <span slot="label">
                              <i class="el-icon-date" /> 迭代周期
                            </span>
                            {{ iterationInfo.startTime | dayFormat }} ~
                            {{ iterationInfo.endTime | dayFormat }}
                          </el-descriptions-item>
                          <el-descriptions-item>
                            <span slot="label">
                              <i class="el-icon-receiving" /> 描述
                            </span>
                            {{ iterationInfo.description }}
                          </el-descriptions-item>
                          <el-descriptions-item>
                            <span slot="label">
                              <i class="el-icon-s-custom" /> 成员
                            </span>
                            <div>
                              <el-tag
                                type="primary"
                                class="tag-item"
                                size="mini"
                                @close="deleteMember(item.userId)"
                                v-for="(item, index) in members"
                                :key="index"
                                :closable="members.length > 1"
                                >{{ item.userName }}</el-tag
                              >
                            </div>
                            <div class="add-member">
                              <el-popover
                                placement="right"
                                v-model="showPop"
                                width="200"
                                trigger="click"
                              >
                                <!-- <el-autocomplete
                                  v-model="selectedUser"
                                  size="mini"
                                  :fetch-suggestions="querySearchAsync"
                                  placeholder="请输入用户名称"
                                  @select="handleSelect"
                                ></el-autocomplete> -->
                                <userSearch
                                  :single="true"
                                  @chooseUser="handleSelect"
                                />
                                <el-button
                                  slot="reference"
                                  type="text"
                                  size="mini"
                                  icon="el-icon-plus"
                                  >新增</el-button
                                >
                              </el-popover>
                            </div>
                          </el-descriptions-item>
                        </el-descriptions>
                      </div>
                    </el-col>
                    <el-col :span="16">
                      <div class="iteration-comment">
                        <div class="comment-title">迭代动态</div>
                        <div class="comments-div">
                          <div>
                            <el-input
                              type="textarea"
                              :autosize="{ minRows: 2, maxRows: 10 }"
                              placeholder="请输入您对需求的讨论"
                              v-model="commentMsg"
                            >
                            </el-input>
                          </div>
                          <div class="commit-btn">
                            <el-button
                              size="mini"
                              type="primary"
                              @click="addComment"
                              >添加评论</el-button
                            >
                          </div>
                        </div>
                        <el-scrollbar>
                          <div class="comment-list">
                            <div
                              class="history"
                              v-for="(item, index) in comments"
                              :key="index"
                            >
                              <div class="user-comment-div">
                                <span><i class="el-icon-s-custom" /></span>
                                {{ item.userName }}
                                {{ item.createTime | dateFormat }}
                              </div>
                              <div class="history-content">
                                {{ item.comment }}
                              </div>
                            </div>
                          </div>
                        </el-scrollbar>
                      </div>
                    </el-col>
                  </el-row>
                </div>
              </div>
            </el-tab-pane>
            <!-- 预览结束 -->
            <!-- 需求列表开始 -->
            <el-tab-pane label="需求" name="demand">
              <iterationDemand
                :iteration="iterationInfo.iterationId"
              ></iterationDemand>
            </el-tab-pane>
            <!-- 需求列表结束 -->
            <!-- 缺陷列表开始 -->
            <el-tab-pane label="缺陷" name="bug">
              <iterationBug
                :iteration="iterationInfo.iterationId"
              ></iterationBug>
            </el-tab-pane>
            <!-- 缺陷列表结束 -->
            <!-- 看板开始 -->
            <el-tab-pane label="看板" name="card">
              <div class="card-div">
                <div class="card-title">
                  展示类型：
                  <el-dropdown placement="bottom-end" @command="cardCommand">
                    <span class="down-text">
                      {{ showCardtype
                      }}<i class="el-icon-arrow-down el-icon--right"></i>
                    </span>
                    <el-dropdown-menu slot="dropdown">
                      <el-dropdown-item command="demand">需求</el-dropdown-item>
                      <el-dropdown-item command="bug">缺陷</el-dropdown-item>
                      <!-- <el-dropdown-item command="work">任务</el-dropdown-item> -->
                    </el-dropdown-menu>
                  </el-dropdown>
                </div>
                <div class="col-list">
                  <div
                    v-for="(item, index) in cardData"
                    :key="index"
                    class="card-col"
                  >
                    <div class="card-col-title">
                      {{ item.name }} ({{ item.data.length }})
                    </div>
                    <div class="content-list">
                      <el-scrollbar :wrap-style="'height:80vh;'">
                        <div
                          v-for="(it, index) in item.data"
                          :key="index"
                          class="card-item"
                        >
                          <div class="card-name">
                            <span
                              class="card-type"
                              :class="{ 'is-bug': it.type === 2 }"
                              >{{ it.type === 2 ? 'B' : 'S' }}</span
                            >
                            {{ it.name }}
                          </div>
                          <div class="tag-div">
                            <text-view :text="it.description" :len="30" />
                          </div>
                          <div class="card-tags">
                            <i
                              v-for="tag in it.tags"
                              :key="tag"
                              class="card-tag"
                              :style="tagStyle(tag, it.type)"
                              >{{ tagText(tag, it.type) }}</i
                            >
                            <el-popover
                              placement="bottom-start"
                              width="220"
                              trigger="click"
                              v-model="it.showPop"
                            >
                              <div class="tag-picker">
                                <div class="tag-picker__list">
                                  <div
                                    v-for="tag in tagOptionsOf(it.type)"
                                    :key="tag.name"
                                    class="tag-picker__item"
                                    :class="{
                                      'is-used': it.tags.indexOf(tag.name) > -1,
                                    }"
                                    @click="addCardTag(it, tag.name)"
                                  >
                                    <i
                                      v-if="tag.color"
                                      class="tag-picker__dot"
                                      :style="{ backgroundColor: tag.color }"
                                    />
                                    {{ tag.name }}
                                  </div>
                                </div>
                                <el-input
                                  v-model="it.tagInput"
                                  size="mini"
                                  maxlength="12"
                                  placeholder="自定义标签，回车添加"
                                  @keyup.enter.native="addCardTag(it, it.tagInput)"
                                />
                              </div>
                              <span
                                slot="reference"
                                class="card-tag card-tag--add"
                                title="添加标签"
                                >+</span
                              >
                            </el-popover>
                          </div>
                        </div>
                      </el-scrollbar>
                    </div>
                  </div>
                </div>
              </div>
            </el-tab-pane>
            <!-- 看板结束 -->
          </el-tabs>
        </div>
      </el-main>
      <!-- 右侧内容结束 -->
    </el-container>
    <!-- 创建迭代开始 -->
    <el-dialog
      title="迭代"
      :visible.sync="showIteration"
      width="40%"
      :close-on-click-modal="false"
      :before-close="closeIteration"
    >
      <el-form
        :model="iterationForm"
        ref="iterationForm"
        :rules="iterationRule"
        label-width="80px"
        size="mini"
      >
        <el-form-item label="迭代名称" prop="name">
          <el-input v-model="iterationForm.name" placeholder="请输入迭代名称" />
        </el-form-item>
        <el-form-item
          label="迭代周期"
          prop="selectedDate"
          :rules="[
            {
              required: true,
              message: '迭代执行时间点不能为空',
              trigger: 'select',
            },
          ]"
        >
          <el-date-picker
            v-model="iterationForm.selectedDate"
            type="daterange"
            value-format="timestamp"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          >
          </el-date-picker>
        </el-form-item>
        <el-form-item label="迭代描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 5, maxRows: 10 }"
            v-model="iterationForm.description"
            placeholder="请输入迭代描述"
          />
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button size="mini" @click="closeIteration">取 消</el-button>
        <el-button
          size="mini"
          type="primary"
          @click="submitIteration('iterationForm')"
          >确 定</el-button
        >
      </span>
    </el-dialog>
    <!-- 创建迭代结束 -->
  </div>
</template>
<script>
import iterationDemand from '../demand/demand.vue'
import iterationBug from '../demand/bug.vue'
import iterationApi from '../../http/Iteration'
import TextView from '../../components/text-view.vue'
import userSearch from '../../components/user-search.vue'
import CommentApi from '../../http/Comment'
import DemandApi from '../../http/DemandApi'
import BugApi from '../../http/BugApi'
import userApi from '../../http/User'
import {
  parseTags,
  joinTags,
  normalizeTag,
  tagOptions,
  tagLabel,
  tagColor,
  softColor,
  DEFAULT_DEMAND_TAGS,
  DEFAULT_BUG_TAGS,
} from '../../lib/tag'
export default {
  props: {
    space: {
      type: String,
      default: '',
    },
    // 从需求详情跳转过来时，指定要直接打开的迭代
    initialIteration: {
      type: String,
      default: '',
    },
  },
  components: {
    iterationDemand,
    iterationBug,
    TextView,
    userSearch,
  },
  watch: {
    space: {
      handler(val) {
        this.spaceId = val
        this.getIterationList()
      },
      immediate: true,
    },
    initialIteration() {
      this.openInitialIteration()
    },
  },
  data() {
    return {
      showCardtype: '需求',
      cardData: {},
      commentMsg: '',
      comments: [],
      statistic: {},
      iterationInfo: null,
      iterationRule: {
        name: [
          { required: true, message: '请输入迭代名称', trigger: 'blur' },
          { min: 4, message: '迭代名称最少4个字符', trigger: 'blur' },
          { max: 50, message: '迭代名称最多50个字符', trigger: 'blur' },
        ],
        description: [
          { max: 256, message: '迭代描述最多个256字符', trigger: 'blur' },
        ],
      },
      iterationList: [],
      iterationForm: {},
      showIteration: false,
      selectedDate: [],
      spaceId: '',
      showIndex: '',
      selectSpacce: '',
      showPop: false,
      detailWidth: 250,
      isCollapse: false,
      activeName: 'review',
      demandTagList: [],
      bugTagList: [],
      members: [],
      steps: [
        {
          date: '07/31',
          subDate: '08/05',
          description: '需求评审',
          completed: true,
        },
        {
          date: '08/02',
          subDate: '08/05',
          description: '技术评审',
          completed: true,
        },
        {
          date: '08/06',
          description: '计划确认',
          completed: false,
        },
        {
          date: '08/09',
          description: '提测',
          completed: false,
        },
        {
          date: '08/17',
          description: '验收',
          completed: false,
        },
        {
          date: '08/19',
          description: '发布评审',
          completed: false,
        },
        {
          date: '08/20',
          description: '结项',
          completed: false,
        },
      ],
      selectedUser: '',
      filterName: '',
      statusList: [],
    }
  },
  computed: {
    iterations() {
      return this.iterationList.filter((item) => {
        return item.name.toLowerCase().includes(this.filterName.toLowerCase())
      })
    },
  },
  methods: {
    updateIterationStatus(type) {
      iterationApi
        .updateIteration(this.iterationInfo.iterationId, {
          iterationId: this.iterationInfo.iterationId,
          status: type,
        })
        .then((res) => {
          if (res.data) {
            this.$notify({
              message: `修改迭代【${this.iterationInfo.name}】状态成功`,
              type: 'success',
            })
            iterationApi
              .getIterationDetail(this.iterationInfo.iterationId)
              .then((res) => {
                this.iterationInfo = res.data
              })
            this.getIterationList()
          } else {
            this.$notify({
              message: `修改迭代【${this.iterationInfo.name}】状态失败`,
              type: 'error',
            })
          }
        })
    },
    getIterationStatus() {
      iterationApi.getIterationStatuses().then((res) => {
        this.statusList = res.data
      })
    },
    querySearchAsync(queryString, cb) {
      userApi.queryUserByName(queryString).then((res) => {
        let array = []
        res.data.forEach((e) => {
          e.value = e.userName
          array.push(e)
        })
        cb(array)
      })
    },
    handleSelect(item) {
      iterationApi
        .addMembers({
          iterationId: this.iterationInfo.iterationId,
          userId: item[0].userId,
        })
        .then((res) => {
          if (res.data) {
            this.$notify.success('添加成员成功')
            this.selectedUser = ''
            this.showPop = !this.showPop
            this.getserviceMember(this.iterationInfo.iterationId)
          } else {
            this.$notify.error('添加成员失败')
          }
        })
    },
    getserviceMember(iterationId) {
      iterationApi.getMembers(iterationId).then((res) => {
        this.members = res.data
      })
    },
    deleteMember(userId) {
      iterationApi
        .deleteMembers(this.iterationInfo.iterationId, userId)
        .then((res) => {
          if (res.data) {
            this.getserviceMember(this.iterationInfo.iterationId)
          }
        })
    },
    cardCommand(command) {
      this.getTagDictionaries()
      this.cardData = {
        noStart: {
          name: '未开始',
          data: [],
        },
        process: {
          name: '处理中',
          data: [],
        },
        complete: {
          name: '已完成',
          data: [],
        },
      }
      if (command == 'demand') {
        this.showCardtype = '需求'
        this.getDemandCard()
      }
      if (command == 'bug') {
        this.showCardtype = '缺陷'
        this.getBugCard()
      }
    },
    getCommentsList() {
      if (!this.iterationInfo.iterationId) {
        return
      }
      CommentApi.getComments(this.iterationInfo.iterationId).then((res) => {
        this.comments = res.data
      })
    },
    addComment() {
      let data = {
        comment: this.commentMsg,
        relativeId: this.iterationInfo.iterationId,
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
    clickIteration(row) {
      iterationApi.getIterationDetail(row.iterationId).then((res) => {
        this.iterationInfo = res.data
        this.getCommentsList()
      })
      iterationApi.getIterationStatistic(row.iterationId).then((res) => {
        this.statistic = res.data
      })
      this.getserviceMember(row.iterationId)
    },
    selectCommand(event, row) {
      if (event == 'edit') {
        this.iterationForm = {
          name: row.name,
          description: row.description,
          iterationId: row.iterationId,
          selectedDate: [row.startTime, row.endTime],
        }
        this.showIteration = true
        this.isEditIteration = true
      }
      if (event == 'delete') {
        iterationApi.deleteIteration(row.iterationId).then((res) => {
          if (res.data) {
            this.$notify({
              title: '成功',
              message: '删除迭代成功',
              type: 'success',
            })
            this.getIterationList()
          } else {
            this.$notify({
              title: '失败',
              message: '删除迭代失败',
              type: 'danger',
            })
          }
        })
      }
    },
    matchStatus(status) {
      if (!status) {
        return {}
      }
      switch (status) {
        case 1:
          return { name: '未开始', type: 'info' }
        case 2:
          return { name: '进行中', type: 'primary' }
        case 3:
          return { name: '已关闭', type: 'warning' }
        case 4:
          return { name: '已完成', type: 'success' }
      }
      return {}
    },
    getIterationList() {
      iterationApi.getIterationList(this.spaceId).then((res) => {
        this.iterationList = res.data || []
        this.openInitialIteration()
      })
    },
    // 列表回来后自动打开 query 指定的迭代
    openInitialIteration() {
      if (!this.initialIteration) return
      if (
        this.iterationInfo &&
        this.iterationInfo.iterationId === this.initialIteration
      ) {
        return
      }
      const target = this.iterationList.find(
        (item) => item.iterationId === this.initialIteration
      )
      if (target) {
        this.clickIteration(target)
      }
    },
    submitIteration(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }

        if (!this.spaceId) {
          this.$message.warning('未选择空间，创建迭代失败')
          return
        }
        this.iterationForm.spaceId = this.spaceId
        this.iterationForm.startTime = this.iterationForm.selectedDate[0]
        this.iterationForm.endTime = this.iterationForm.selectedDate[1]
        if (this.isEditIteration) {
          iterationApi
            .updateIteration(this.iterationForm.iterationId, this.iterationForm)
            .then((res) => {
              if (res.data) {
                this.$notify.success('修改迭代成功')
                this.closeIteration()
                this.getIterationList()
              } else {
                this.$notify.error('修改迭代失败')
              }
            })
          return
        }

        iterationApi.createIteration(this.iterationForm).then((res) => {
          if (res.data) {
            this.$notify.success('创建迭代成功')
            this.closeIteration()
            this.getIterationList()
          } else {
            this.$notify.error('创建迭代失败')
          }
        })
      })
    },
    showIterationDialog() {
      this.showIteration = true
    },
    closeIteration() {
      this.isEditIteration = false
      this.iterationForm = {}
      this.selectedDate = []
      this.showIteration = false
    },
    // 看板标签：默认标签取字典，字典为空时用内置默认值兜底
    tagOptionsOf(type) {
      return type === 2
        ? tagOptions(this.bugTagList, DEFAULT_BUG_TAGS)
        : tagOptions(this.demandTagList, DEFAULT_DEMAND_TAGS)
    },
    tagText(tag, type) {
      return tagLabel(tag, this.tagOptionsOf(type))
    },
    tagStyle(tag, type) {
      const color = tagColor(tag, this.tagOptionsOf(type))
      if (!color) {
        return {}
      }
      return {
        color: color,
        backgroundColor: softColor(color, 0.14),
        borderColor: softColor(color, 0.35),
      }
    },
    addCardTag(item, rawTag) {
      const tag = normalizeTag(rawTag)
      item.tagInput = ''
      if (!tag) {
        return
      }
      const current = parseTags(item.tags)
      if (current.indexOf(tag) > -1) {
        item.showPop = false
        return
      }
      const next = current.concat(tag)
      const request =
        item.type === 2
          ? BugApi.updateBug({ bugId: item.id, tags: joinTags(next) })
          : DemandApi.updateDemand({ demandId: item.id, tag: joinTags(next) })
      request
        .then((res) => {
          if (res.data) {
            item.tags = next
            item.showPop = false
            this.$notify.success(`已添加标签「${tag}」`)
          } else {
            this.$notify.error('添加标签失败')
          }
        })
        .catch(() => {})
    },
    handleClick(tab) {
      if (tab.name == 'card') {
        this.cardCommand('demand')
      }
    },
    selectMenu(index) {
      this.showIndex = index
    },
    hideMenu() {
      this.isCollapse = !this.isCollapse
      this.detailWidth = this.isCollapse ? 0 : 250
    },
    dragControllerDiv() {
      let data = this
      let resize = document.getElementById('set_menu_width')
      resize.onmousedown = function (e) {
        // 颜色改变提醒
        // resize.style.background = "#67c23a";
        let startX = e.clientX
        resize.left = resize.offsetLeft
        document.onmousemove = function (e) {
          // 计算并应用位移量
          let endX = e.clientX
          let moveLen = endX - startX
          startX = endX

          let len = data.detailWidth + moveLen
          if (len <= 100) {
            data.detailWidth = 100
            return
          }
          data.detailWidth += moveLen
        }
        document.onmouseup = function () {
          // 颜色恢复
          resize.style.background = ''
          document.onmousemove = null
          document.onmouseup = null
        }
        return false
      }
    },
    getTagDictionaries() {
      DemandApi.getDemandTags()
        .then((res) => {
          this.demandTagList = res.data || []
        })
        .catch(() => {
          this.demandTagList = []
        })
      BugApi.getBugTags()
        .then((res) => {
          this.bugTagList = res.data || []
        })
        .catch(() => {
          this.bugTagList = []
        })
    },
    getBugCard() {
      BugApi.getIterationBugs(this.iterationInfo.iterationId).then((res) => {
        res.data.forEach((e) => {
          let item = {
            name: e.bugName,
            id: e.bugId,
            type: 2,
            description: e.scene,
            showPop: false,
            tagInput: '',
            tags: parseTags(e.tags),
          }
          if (e.status == 1) {
            this.cardData.noStart.data.push(item)
          }
          if (e.status > 1 && e.status <= 4) {
            this.cardData.process.data.push(item)
          }
          if (e.status > 4) {
            this.cardData.complete.data.push(item)
          }
        })
      })
    },
    getDemandCard() {
      DemandApi.getIterationDemandList(this.iterationInfo.iterationId).then(
        (res) => {
          res.data.forEach((e) => {
            let item = {
              name: e.demandName,
              id: e.demandId,
              type: 1,
              description: e.demandContent,
              showPop: false,
              tagInput: '',
              tags: parseTags(e.tag),
            }
            if (e.status == 1) {
              this.cardData.noStart.data.push(item)
            }
            if (e.status > 1 && e.status <= 4) {
              this.cardData.process.data.push(item)
            }
            if (e.status > 4) {
              this.cardData.complete.data.push(item)
            }
          })
        }
      )
    },
  },
  created() {
    this.getIterationStatus()
    this.getTagDictionaries()
  },
}
</script>
<style lang="less" scoped>
.dragWidth {
  position: relative;
  width: 5px;
  height: calc(100vh - 50px);
  cursor: e-resize;
  border-left: solid 1px var(--wd-border);
}
.dragWidth:hover {
  border-left: solid 3px var(--wd-brand);
}
.left-icon {
  position: absolute;
  left: 0px;
  top: 200px;
  line-height: 30px;
  width: 12px;
  height: 30px;
  background-color: var(--wd-surface-3);
  color: var(--wd-text-1);
  font-size: 16px;
  vertical-align: middle;
  text-align: center;
  border-top-right-radius: 5px;
  border-bottom-right-radius: 5px;
}
.left-icon:hover {
  background-color: var(--wd-border-strong);
  cursor: pointer;
}
.split-div {
  position: relative;
}
.space-box {
  width: 200px;
}
.collapse-space {
  border-radius: 5px;
  height: 30px;
  width: 30px;

  cursor: pointer;
  margin: 10px;
  margin-left: 20px;
  line-height: 30px;
  color: #fff;
  font-weight: 800;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  text-align: center;
  vertical-align: middle;
}

.iteration-div {
  margin: 5px;
  position: relative;
  background-color: var(--wd-surface);
  padding: 10px 8px;
  border: solid 1px var(--wd-border);
  border-radius: var(--wd-radius-sm);
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease;

  .split-line {
    border-top: dashed 1px var(--wd-border);
    margin-bottom: 10px;
  }

  .title {
    font-size: 14px;
    margin-bottom: 10px;
  }
  .period {
    font-size: 12px;
    margin-bottom: 10px;
  }
  .status {
    font-size: 13px;
  }
  .op-div {
    position: absolute;
    top: 10px;
    display: none;
    right: 10px;
    background-color: var(--wd-surface-3);
    width: 30px;
    height: 30px;
    line-height: 30px;
    border-radius: var(--wd-radius-xs);
    text-align: center;
    vertical-align: middle;
  }

  &:hover {
    background-color: var(--wd-brand-soft);
    border-color: var(--wd-brand);
    .op-div {
      display: block; // 悬浮时显示子 div
    }
  }
}

.create-line {
  font-size: 14px;
  cursor: pointer;
}

.create-line i {
  font-weight: 900;
}

.create-line:hover {
  color: var(--wd-brand-hover);
}
/* 左侧列表的创建 / 过滤行紧贴顶部，不再留出大块空白 */
.top-op {
  margin: 6px var(--wd-s3) 8px;
}
.main-content {
  width: 100%;
}
/* 右侧内容区紧贴页头：去掉 el-main 默认的 20px 内边距，顶部不再空一大块 */
::v-deep .el-main {
  padding: 0 0 0 var(--wd-s4);
}
.content-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s4);
  margin: 0 0 var(--wd-s2);
  font-size: 16px;
  font-weight: 900;

  &__name,
  &__period {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__period {
    flex-shrink: 0;
    font-size: 13px;
    font-weight: 400;
    color: var(--wd-text-2);
  }
}
.tag-item {
  margin-left: 10px;
}
.add-member {
  display: inline-block;
  margin-left: 10px;
  font-size: 13px;
  cursor: pointer;
}
.tag-status {
  cursor: pointer;
  background-color: var(--wd-surface-3);
  border-color: var(--wd-border);
  color: var(--wd-text-2);

  .el-icon-caret-bottom {
    margin-left: 2px;
  }
}

/* 迭代列表状态：不再用 el-tag 默认的浅色底，统一深色胶囊 + 状态色文字 */
.status-pill {
  display: inline-flex;
  align-items: center;
  height: 20px;
  margin-left: 4px;
  padding: 0 8px;
  font-size: 12px;
  line-height: 1;
  vertical-align: middle;
  color: var(--wd-text-2);
  background-color: var(--wd-surface-3);
  border: 1px solid var(--wd-border);
  border-radius: 10px;

  &.is-primary {
    color: var(--wd-brand-hover);
    border-color: var(--wd-border-strong);
  }

  &.is-info {
    color: var(--wd-text-3);
  }

  &.is-warning {
    color: var(--wd-warning);
  }

  &.is-success {
    color: var(--wd-success);
  }
}

/* 看板标签：弹层内容会被 append 到 body，样式不能嵌在 .card-item 下面，
   否则 .card-item .tag-picker 选择器能匹配到模板但不匹配弹层 DOM */
.card-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin-top: 10px;
}

.card-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  margin: 0 6px 6px 0;
  padding: 0 6px;
  font-size: 12px;
  font-style: normal;
  line-height: 1;
  color: var(--wd-text-2);
  background-color: var(--wd-surface-3);
  border: 1px solid var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  white-space: nowrap;
}

.card-tag--add {
  justify-content: center;
  width: 20px;
  padding: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  color: var(--wd-text-3);
  background-color: transparent;
  border-style: dashed;
  cursor: pointer;

  &:hover {
    color: var(--wd-text-1);
    border-color: var(--wd-text-3);
  }
}

.tag-picker {
  &__list {
    max-height: 180px;
    margin-bottom: 8px;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: center;
    height: 28px;
    padding: 0 8px;
    font-size: 12px;
    color: var(--wd-text-1);
    border-radius: var(--wd-radius-xs);
    cursor: pointer;

    &:hover {
      background-color: var(--wd-surface-2);
    }

    &.is-used {
      color: var(--wd-text-3);
      cursor: default;

      &:hover {
        background-color: transparent;
      }
    }
  }

  &__dot {
    width: 8px;
    height: 8px;
    margin-right: 6px;
    flex: none;
    border-radius: 50%;
    display: inline-block;
  }
}
.card-div {
  .card-title {
    margin: 10px;
    font-size: 14px;
    .down-text {
      cursor: pointer;
    }
  }
  .col-list {
    display: flex;
    .card-col {
      flex: 1;
      background: linear-gradient(180deg, var(--wd-surface-2), transparent);

      border-top-left-radius: var(--wd-radius-sm);
      border-top-right-radius: var(--wd-radius-sm);
      margin: 0px 10px;

      .card-col-title {
        padding: 10px;
        font-weight: 900;
      }
      .card-item {
        min-height: 100px;
        margin: 20px;
        padding: 20px;
        z-index: 12;
        width: 200px;
        background-color: var(--wd-surface-2);
        border-radius: var(--wd-radius-sm);
        font-size: 14px;
        overflow: hidden;
        line-height: 16px;
        color: var(--wd-text-1);

        .card-type {
          width: 15px;
          height: 15px;
          margin-right: 4px;
          text-align: center;
          vertical-align: middle;
          line-height: 15px;
          font-size: 12px;
          color: var(--wd-text-1);
          border-radius: 3px;
          display: inline-block;
          background-color: var(--wd-brand);

          &.is-bug {
            background-color: var(--wd-danger);
          }
        }

        .card-name {
          font-weight: 600;
          line-height: 18px;
        }

        .tag-div {
          margin-top: 10px;
          font-size: 12px;
          color: var(--wd-text-2);
        }

        &:hover {
          border: 1px solid var(--wd-border-strong);
          cursor: pointer;
        }
      }
    }
    .content-list {
      height: calc(90vh - 160px);
      overflow-y: hidden;
    }
  }
}

.review-div {
  // 不再写死高度：概览至少铺满一屏，内容更多时自然撑高，优先不用内部滚动条
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 300px);
  padding: 0 0 var(--wd-s3);
  // 不再铺整块渐变底：会和页面底、卡片底的色差叠在一起

  .ui-container {
    display: flex;
    gap: var(--wd-s4);
    padding: 20px 10px;

    .ui-item {
      flex: 1;
      text-align: center;
      background-color: var(--wd-surface);
      position: relative;
      height: 150px;
      border: 1px solid var(--wd-border);
      border-radius: var(--wd-radius-sm);
      cursor: pointer;

      .title {
        position: absolute;
        top: 10px;
        left: 10px;
        font-size: 16px;
        font-weight: 900;
      }

      span {
        vertical-align: middle;
        line-height: 150px;
        font-size: 40px;
        font-weight: 900;
      }

      &:hover {
        box-shadow: var(--wd-shadow);
      }
    }
  }

  .bottom-line {
    flex: 1;
    display: flex;
    flex-direction: column;
    margin: 10px;

    // 迭代信息 / 迭代动态 等高：栅格行转 flex，子面板撑满列高
    ::v-deep .el-row {
      flex: 1;
      display: flex;
      align-items: stretch;
    }

    ::v-deep .el-col {
      display: flex;
    }

    .desc-box {
      flex: 1;
      background-color: var(--wd-surface);
      border: 1px solid var(--wd-border);
      padding: 20px 10px;

      &:hover {
        box-shadow: var(--wd-shadow);
      }
    }
    .iteration-comment {
      flex: 1;
      display: flex;
      flex-direction: column;
      background-color: var(--wd-surface);
      border: 1px solid var(--wd-border);
      padding: 20px 10px;
      min-height: 320px;

      .comment-title {
        font-weight: 900;
      }
      .comments-div {
        margin: 10px 0 10px 10px;

        .commit-btn {
          margin-top: 10px;
          text-align: right;
        }
      }

      .comment-list {
        // 评论多到一定量才出现滚动条，常态下不需要拖动
        max-height: 340px;
        overflow-y: auto;

        .history {
          margin: 10px;
        }
        .user-comment-div {
          font-size: 13px;
        }
        .history-content {
          padding: 10px 20px;
          font-size: 13px;
        }
      }
      &:hover {
        box-shadow: var(--wd-shadow);
      }
    }
  }
}

.query-div {
  i {
    cursor: pointer;
  }
}
</style>
