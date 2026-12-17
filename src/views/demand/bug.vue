<template>
  <div class="content">
    <div class="wd-toolbar">
      <el-button type="primary" icon="el-icon-plus" size="small" @click="createBug"
        >创建</el-button
      >

      <div class="wd-query">
        <el-input
          v-model="queryForm.name"
          size="small"
          class="wd-query__search"
          placeholder="搜索缺陷名称"
          prefix-icon="el-icon-search"
          clearable
          @keyup.enter.native="queryBugs"
          @clear="queryBugs"
        />
        <el-select
          v-model="queryForm.status"
          size="small"
          class="wd-query__select"
          clearable
          placeholder="缺陷状态"
          @change="queryBugs"
        >
          <el-option
            v-for="(item, index) in statusList"
            :key="index"
            :label="item.statusName"
            :value="item.value"
          />
        </el-select>
        <el-select
          v-model="queryForm.acceptor"
          size="small"
          class="wd-query__select is-wide"
          clearable
          filterable
          :remote-method="querySearchAsync"
          placeholder="处理人"
          @change="queryBugs"
        >
          <el-option
            v-for="item in userList"
            :key="item.userId"
            :label="item.nickName || item.userName"
            :value="item.userId"
          />
        </el-select>
        <button type="button" class="wd-query__clear" @click="resetQuery">
          <i class="el-icon-refresh-left" /> 清除条件
        </button>
      </div>

      <div class="wd-toolbar__right">
        <el-dropdown @command="selectQueryCommand" size="small">
          <span class="wd-view">
            <i class="el-icon-view" />视图：{{ queryTypeList[commandIndex].label }}
            <i class="el-icon-arrow-down" />
          </span>
          <el-dropdown-menu slot="dropdown">
            <el-dropdown-item
              :command="index + 1"
              v-for="(item, index) in queryTypeList"
              :key="index"
            >
              <span><i :class="item.icon" />{{ item.label }}</span>
            </el-dropdown-item>
          </el-dropdown-menu>
        </el-dropdown>

        <span class="wd-count">共 {{ total }} 个</span>
      </div>
    </div>
    <div class="table-list">
      <el-table
        :data="tableData"
        :height="$tableHeight"
        size="mini"
        style="width: 100%"
      >
        <el-table-column prop="bugName" label="标题" min-width="340">
          <template slot-scope="scope">
            <span class="wd-chip is-bug">BUG</span>
            <span class="wd-row-title" @click="viewBug(scope.row)">{{ scope.row.bugName }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="110">
          <template slot-scope="scope">
            <span class="wd-pill" :style="statusStyle(scope.row.status)">{{
              exchangeStatusName(scope.row.status)
            }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="level" label="优先级" width="96">
          <template slot-scope="scope">
            <span
              v-if="scope.row.level"
              class="wd-level"
              :class="levelClass(scope.row.level)"
              >{{ levelText(scope.row.level) }}</span
            >
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="acceptorName" label="处理人" width="140">
          <template slot-scope="scope">
            <template v-if="scope.row.acceptorName">
              <span class="wd-avatar">{{ scope.row.acceptorName.charAt(0) }}</span>
              {{ scope.row.acceptorName }}
            </template>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="创建时间" width="150">
          <template slot-scope="scope">
            {{ scope.row.createTime | dateFormat }}
          </template>
        </el-table-column>
        <el-table-column label="停滞时长" width="116">
          <template slot-scope="scope">
            <span
              v-if="scope.row.createTime"
              class="stagnation-chip"
              :class="stagnationClass(scope.row.createTime)"
            >
              {{ stagnationText(scope.row.createTime) }}
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="100">
          <template slot-scope="scope">
            <el-button type="text" @click="viewBug(scope.row)" size="small"
              >查看</el-button
            >
            <el-button type="text" @click="deleteBug(scope.row)" size="small"
              >删除</el-button
            >
          </template>
        </el-table-column>
      </el-table>
      <div v-if="total > 10" class="pagination">
        <el-pagination
          hide-on-single-page
          @size-change="handleSizeChange"
          @current-change="handlePageChange"
          :current-page.sync="currentPage"
          :page-sizes="[10, 20, 50]"
          :page-size="10"
          layout="sizes, prev, pager, next"
          :total="total"
        >
        </el-pagination>
      </div>
    </div>
    <el-dialog
      :visible.sync="showBugDialog"
      :close-on-click-modal="false"
      :width="bugId ? '90%' : '880px'"
      :top="bugId ? '5vh' : '15vh'"
      :class="bugId ? 'wd-dialog-plain wd-dialog-bug' : 'bug-dialog'"
      append-to-body
    >
      <div v-if="!bugId" slot="title" class="bug-dialog__head">
        <span class="bug-dialog__title">创建缺陷</span>
        <span class="bug-dialog__sub"
          >写清现象、复现步骤与预期，提交后可继续跟进</span
        >
      </div>
      <bugDetail
        v-if="showBugDialog"
        :edit="false"
        :space="spaceId"
        :iteration="iterationId"
        :bug="bugId"
        :prev-id="prevBugId"
        :next-id="nextBugId"
        @change="onBugSwitch"
        @cancel="closeBug"
        @updated="getBugList"
      ></bugDetail>
    </el-dialog>
  </div>
</template>
<script>
import bugApi from '../../http/BugApi'
import userApi from '../../http/User'
import { statusPillStyle } from '../../lib/tag'
import bugDetail from './bug-detail.vue'
export default {
  props: {
    space: {
      default: '',
      type: String,
    },
    iteration: {
      default: '',
      type: String,
    },
  },
  components: {
    bugDetail,
  },
  watch: {
    space: {
      handler(val) {
        this.spaceId = val
        this.getBugList()
      },
    },
    iteration: {
      handler(val) {
        this.iterationId = val
        this.getBugList()
      },
    },
  },
  data() {
    return {
      spaceId: '',
      iterationId: '',
      tableData: [],
      queryForm: {
        name: '',
        status: '',
        acceptor: '',
        type: 1,
      },
      statusList: [],
      bugForm: {},
      bugId: '',
      showBugDialog: false,
      abilityList: ['用户体验', '功能增强', '性能', '可靠性', '安全', '运维'],
      currentPage: 1,
      currentSize: 10,
      total: 0,
      bugRule: {
        bugName: [
          { required: true, message: '请输入缺陷名称', trigger: 'blur' },
          { min: 10, message: '缺陷名称最少10个字符', trigger: 'blur' },
        ],
        level: [
          { required: true, message: '请选择缺陷优先级', trigger: 'change' },
        ],
      },
      userList: [],
      queryTypeList: [
        { icon: 'el-icon-house', label: '所有' },
        { icon: 'el-icon-thumb', label: '我负责' },
        { icon: 'el-icon-zoom-in', label: '我创建' },
      ],
      commandIndex: 0,
    }
  },
  computed: {
    bugNavIds() {
      return this.tableData.map((item) => item.bugId)
    },
    prevBugId() {
      const index = this.bugNavIds.indexOf(this.bugId)
      return index > 0 ? this.bugNavIds[index - 1] : ''
    },
    nextBugId() {
      const index = this.bugNavIds.indexOf(this.bugId)
      return index > -1 && index < this.bugNavIds.length - 1
        ? this.bugNavIds[index + 1]
        : ''
    },
  },
  methods: {
    // 状态胶囊/优先级标签的颜色全部由后端 statusColor 或令牌推导
    statusStyle(status) {
      const meta = this.statusList.find((item) => item.value == status)
      if (!meta || !meta.statusColor) return {}
      return statusPillStyle(meta.statusColor)
    },
    levelText(level) {
      return { 1: '高', 2: '中', 3: '低' }[level] || '-'
    },
    levelClass(level) {
      return { 1: 'is-high', 2: 'is-middle', 3: 'is-low' }[level] || 'is-low'
    },
    selectQueryCommand(command) {
      this.queryForm.type = command
      if (this.queryForm.type != '1') {
        this.queryForm.acceptor = ''
      }
      this.commandIndex = command - 1
      this.queryBugs()
    },
    querySearchAsync(queryString) {
      this.userList = []
      userApi.queryUserByName('').then((res) => {
        const keyword = (queryString || '').toLowerCase()
        const list = res.data || []
        if (!keyword) {
          this.userList = list
          return
        }
        this.userList = list.filter((item) => {
          const label = item.nickName || item.userName || item.label || ''
          return label.toLowerCase().indexOf(keyword) > -1
        })
      })
    },
    exchangeStatusName(status) {
      let statusName = '-'
      this.statusList.forEach((e) => {
        if (e.value == status) {
          statusName = e.statusName
        }
      })
      return statusName
    },
    // 停滞时长：前端按创建时间到当前时间的差值计算，不依赖后端字段
    stagnationText(createTime) {
      const diff = Math.max(0, Date.now() - Number(createTime))
      const minute = 60 * 1000
      const hour = 60 * minute
      const day = 24 * hour
      if (diff < minute) return '刚刚'
      if (diff < hour) return `${Math.floor(diff / minute)} 分钟`
      if (diff < day) {
        const hours = Math.floor(diff / hour)
        const minutes = Math.floor((diff % hour) / minute)
        return minutes ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`
      }
      const days = Math.floor(diff / day)
      const hours = Math.floor((diff % day) / hour)
      return hours ? `${days} 天 ${hours} 小时` : `${days} 天`
    },
    stagnationClass(createTime) {
      const diff = Date.now() - Number(createTime)
      const day = 24 * 60 * 60 * 1000
      if (diff >= 7 * day) return 'is-overdue'
      if (diff >= 3 * day) return 'is-warning'
      return ''
    },
    queryBugs() {
      this.currentPage = 1
      this.getBugList()
    },
    resetQuery() {
      this.queryForm.name = ''
      this.queryForm.status = ''
      this.queryForm.acceptor = ''
      this.queryBugs()
    },
    viewBug(row) {
      // 先写 id 再打开弹窗，保证内容首次挂载就带上正确的缺陷
      // 详情默认以只读视图展示，编辑通过详情头部的编辑按钮进入
      this.bugId = row.bugId
      this.showBugDialog = true
    },
    // 弹窗内上下切换缺陷后同步当前查看的缺陷 id
    onBugSwitch(id) {
      if (!id) return
      this.bugId = id
    },
    deleteBug(row) {
      bugApi.deleteBug(row.bugId).then((res) => {
        if (res.data) {
          this.$notify({
            title: '成功',
            message: '删除缺陷成功',
            type: 'success',
          })
          this.getBugList()
        } else {
          this.$notify({
            title: '失败',
            message: '删除缺陷失败',
            type: 'danger',
          })
        }
      })
    },
    createBug() {
      this.bugId = ''
      this.showBugDialog = true
    },
    handlePageChange(page) {
      this.currentPage = page
      this.getBugList()
    },
    handleSizeChange(size) {
      this.currentSize = size
      this.getBugList()
    },
    closeBug() {
      this.showBugDialog = false
      this.bugForm = {}
      this.getBugList()
    },
    getBugList() {
      bugApi
        .getBugList(
          this.currentPage,
          this.currentSize,
          this.queryForm.name ? this.queryForm.name : '',
          this.queryForm.status ? this.queryForm.status : '',
          this.spaceId,
          this.iterationId ? this.iterationId : '',
          this.queryForm.type ? this.queryForm.type : '',
          this.queryForm.acceptor ? this.queryForm.acceptor : ''
        )
        .then((res) => {
          this.tableData = res.data.data
          this.total = res.data.total
        })
    },
    getstatusList() {
      bugApi.getBugStatuses().then((res) => {
        this.statusList = res.data
      })
    },
  },
  created() {
    this.spaceId = this.space || this.$store.state.spaceId
    this.iterationId = this.iteration
    this.getBugList()
    this.getstatusList()
    this.querySearchAsync('')
  },
}
</script>
<style lang="less" scoped>
.content {
  position: relative;
  width: 100%;
}
.bug-div {
  position: absolute;
  right: 30px;
  top: 0px;
}
/* 创建/编辑缺陷弹窗与创建需求保持同一套版面 */
.bug-dialog {
  ::v-deep .el-dialog {
    max-width: calc(100vw - 32px);
  }

  ::v-deep .el-dialog__header {
    padding: 14px 20px 10px;
    border-bottom: 1px solid var(--wd-border);
  }

  /* 表单组件自带内边距与底部操作条，弹窗主体不再留白 */
  ::v-deep .el-dialog__body {
    padding: 0;
  }
}

.bug-dialog__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bug-dialog__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.bug-dialog__sub {
  font-size: 11.5px;
  color: var(--wd-text-3);
}

/* 停滞时长胶囊：越久越醒目 */
.stagnation-chip {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--wd-border);
  border-radius: 11px;
  background: var(--wd-surface-2);
  color: var(--wd-text-2);
  font-size: 12px;
  white-space: nowrap;
}

.stagnation-chip.is-warning {
  color: var(--wd-warning);
  border-color: var(--wd-warning-border);
  background: var(--wd-warning-soft);
}

.stagnation-chip.is-overdue {
  color: var(--wd-danger);
  border-color: var(--wd-danger-border);
  background: var(--wd-danger-soft);
}
</style>
