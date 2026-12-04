<template>
  <div class="content">
    <div class="wd-toolbar">
      <el-button type="primary" icon="el-icon-plus" size="small" @click="createBug"
        >创建</el-button
      >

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

        <button
          class="wd-filter"
          :class="{ 'is-active': filterOpen }"
          @click="filterOpen = !filterOpen"
        >
          <i class="el-icon-s-operation" />
          <span>过滤</span>
        </button>

        <span class="wd-count">共 {{ total }} 个</span>
      </div>
    </div>

    <div v-show="filterOpen" class="query-line">
      <el-form :inline="true" v-model="queryForm" size="small">
        <el-form-item label="缺陷名称">
          <el-input
            v-model="queryForm.name"
            placeholder="输入缺陷名称查询"
            clearable
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select
            v-model="queryForm.status"
            clearable
            placeholder="请选择缺陷状态"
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
        <el-form-item label="处理人">
          <el-select
            v-model="queryForm.acceptor"
            clearable
            :remote-method="querySearchAsync"
            filterable
            placeholder="处理人"
          >
            <el-option
              v-for="item in userList"
              :key="item.userId"
              :label="item.nickName"
              :value="item.userId"
            >
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="queryBugs">查询</el-button>
        </el-form-item>
      </el-form>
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
      width="880px"
      :top="isEdit ? '5vh' : '15vh'"
      :class="isEdit ? 'wd-dialog-plain wd-dialog-bug' : 'bug-dialog'"
    >
      <div v-if="!isEdit" slot="title" class="bug-dialog__head">
        <span class="bug-dialog__title">{{ bugTitle }}</span>
        <span class="bug-dialog__sub"
          >写清现象、复现步骤与预期，提交后可继续跟进</span
        >
      </div>
      <bugDetail
        v-if="showBugDialog"
        :edit="isEdit"
        :iteration="iterationId"
        :bug="bugId"
        @cancel="closeBug"
      ></bugDetail>
    </el-dialog>
  </div>
</template>
<script>
import bugApi from '../../http/BugApi'
import userApi from '../../http/User'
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
        type: 1,
      },
      filterOpen: false,
      statusList: [],
      bugForm: {},
      bugId: '',
      showBugDialog: false,
      bugTitle: '创建缺陷',
      abilityList: ['用户体验', '功能增强', '性能', '可靠性', '安全', '运维'],
      currentPage: 1,
      currentSize: 10,
      total: 0,
      isEdit: false,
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
  methods: {
    // 状态胶囊/优先级标签的颜色全部由后端 statusColor 或令牌推导
    statusStyle(status) {
      const meta = this.statusList.find((item) => item.value == status)
      if (!meta || !meta.statusColor) return {}
      return {
        color: meta.statusColor,
        borderColor: this.soft(meta.statusColor, 0.45),
        backgroundColor: this.soft(meta.statusColor, 0.12),
      }
    },
    soft(hex, alpha) {
      const value = hex.replace('#', '')
      const r = parseInt(value.substring(0, 2), 16)
      const g = parseInt(value.substring(2, 4), 16)
      const b = parseInt(value.substring(4, 6), 16)
      return `rgba(${r}, ${g}, ${b}, ${alpha})`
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
        this.$set(this.queryForm, 'acceptor', '')
      }
      this.commandIndex = command - 1
      this.getBugList()
    },
    querySearchAsync(queryString) {
      this.userList = []
      userApi.queryUserByName('').then((res) => {
        if (!queryString) {
          this.userList = res.data
          return
        }

        this.userList = res.data.filter((item) => {
          return (
            item.label.toLowerCase().indexOf(queryString.toLowerCase()) > -1
          )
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
    queryBugs() {
      this.getBugList()
    },
    viewBug(row) {
      // 先写 id 再打开弹窗，保证内容首次挂载就带上正确的缺陷
      this.bugId = row.bugId
      this.isEdit = true
      this.bugTitle = '缺陷详情'
      this.showBugDialog = true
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
      this.isEdit = false
      this.bugTitle = '创建缺陷'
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
    this.spaceId = this.$store.state.spaceId
    this.iterationId = this.iteration
    this.getBugList()
    this.getstatusList()
    this.querySearchAsync()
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
.query-line {
  margin: 0 0 var(--wd-s3);

  ::v-deep .el-form-item {
    margin-bottom: var(--wd-s3);
  }

  ::v-deep .el-input,
  ::v-deep .el-select {
    width: 168px;
  }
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
</style>
