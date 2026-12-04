<template>
  <div class="content">
    <div class="wd-toolbar">
      <el-button type="primary" icon="el-icon-plus" size="small" @click="createDemand"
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
        <el-form-item label="需求名称">
          <el-input
            class="search-input"
            v-model="queryForm.name"
            placeholder="需求名称查询"
            clearable
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select
            v-model="queryForm.status"
            class="search-input"
            clearable
            placeholder="需求状态"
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
          <el-button type="primary" @click="queryDemands">查询</el-button>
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
        <el-table-column prop="demandName" label="标题" min-width="340">
          <template slot-scope="scope">
            <span class="wd-chip">STORY</span>
            <span class="wd-row-title" @click="viewDemand(scope.row)">{{
              scope.row.demandName
            }}</span>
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
        <el-table-column prop="expectTime" label="预计结束" width="130">
          <template slot-scope="scope">
            {{ scope.row.expectTime | dayFormat }}
          </template>
        </el-table-column>

        <el-table-column label="操作" width="100">
          <template slot-scope="scope">
            <el-button type="text" @click="viewDemand(scope.row)" size="small"
              >查看</el-button
            >
            <el-button type="text" @click="deleteDemand(scope.row)" size="small"
              >删除</el-button
            >
          </template>
        </el-table-column>
      </el-table>
      <div v-if="total > 10" class="bottm-page">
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
      :visible.sync="showDemandDialog"
      width="880px"
      class="demand-dialog"
      :close-on-click-modal="false"
    >
      <div slot="title" class="demand-dialog__head">
        <span class="demand-dialog__title">创建需求</span>
        <span class="demand-dialog__sub"
          >先写清背景与目标，创建后可继续补充讨论</span
        >
      </div>
      <demandCreate
        v-if="showDemandDialog"
        :space="spaceId"
        :iteration="iterationId"
        @created="onDemandCreated"
        @cancel="showDemandDialog = false"
      />
    </el-dialog>
    <el-dialog
      :visible.sync="showDemandDetail"
      width="88%"
      top="5vh"
      class="wd-dialog-plain"
      :show-close="false"
      @open="reloadDemandDetail"
      @close="getDemandList"
    >
      <detail
        v-if="showDemandDetail"
        ref="demandDetailRef"
        :demand="demandDetail.demandId"
        :prev-id="prevDemandId"
        :next-id="nextDemandId"
        @change="onDemandSwitch"
        @close="showDemandDetail = false"
        @deleted="onDemandDeleted"
      ></detail>
    </el-dialog>
  </div>
</template>
<script>
import demandApi from '../../http/DemandApi'
import userApi from '../../http/User'
import detail from './detail.vue'
import demandCreate from './demand-create.vue'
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
    detail,
    demandCreate,
  },
  watch: {
    space: {
      handler(val) {
        if (val) {
          this.spaceId = val
          this.getDemandList()
        }
      },
    },
    iteration(val) {
      this.iterationId = val
      this.getDemandList()
    },
  },
  data() {
    return {
      spaceId: '',
      tableData: [],
      searchUser: '',
      queryForm: {
        name: '',
        status: '',
        type: 1,
      },
      filterOpen: false,
      statusList: [],
      demandId: '',
      showDemandDialog: false,
      showDemandDetail: false,
      currentPage: 1,
      currentSize: 10,
      total: 0,
      demandDetail: {},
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
    demandNavIds() {
      return this.tableData.map((item) => item.demandId)
    },
    prevDemandId() {
      const index = this.demandNavIds.indexOf(this.demandDetail.demandId)
      return index > 0 ? this.demandNavIds[index - 1] : ''
    },
    nextDemandId() {
      const index = this.demandNavIds.indexOf(this.demandDetail.demandId)
      return index > -1 && index < this.demandNavIds.length - 1
        ? this.demandNavIds[index + 1]
        : ''
    },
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
      this.getDemandList()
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
    handleSelect(item) {
      //tem.nickName ? item.nickName : item.userName
      this.queryForm.acceptor = item.userId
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
    queryDemands() {
      this.getDemandList()
    },
    viewDemand(row) {
      this.demandDetail = row
      this.showDemandDetail = true
    },
    // 弹窗打开后兜底：内容实例没拿到数据时重新拉一次
    reloadDemandDetail() {
      this.$nextTick(() => {
        const detail = this.$refs.demandDetailRef
        if (detail && detail.reloadIfNeeded) detail.reloadIfNeeded()
      })
    },
    onDemandSwitch(id) {
      this.demandDetail = { demandId: id }
    },
    onDemandDeleted() {
      this.showDemandDetail = false
      this.getDemandList()
    },
    deleteDemand(row) {
      demandApi.deleteDemand(row.demandId).then((res) => {
        if (res.data) {
          this.$notify({
            title: '成功',
            message: '删除需求成功',
            type: 'success',
          })
          this.getDemandList()
        } else {
          this.$notify({
            title: '失败',
            message: '删除需求失败',
            type: 'danger',
          })
        }
      })
    },
    createDemand() {
      this.showDemandDialog = true
    },
    // 创建成功后由表单组件通知，父层负责关窗与刷新
    onDemandCreated() {
      this.showDemandDialog = false
      this.getDemandList()
    },
    handlePageChange(page) {
      this.currentPage = page
      this.getDemandList()
    },
    handleSizeChange(size) {
      this.currentSize = size
      this.getDemandList()
    },
    getDemandList() {
      if (!this.spaceId) {
        return
      }
      demandApi
        .getDemandList(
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
      demandApi.getDemandStatuses().then((res) => {
        this.statusList = res.data
      })
    },
  },
  created() {
    // 从需求详情跳转进来时 space prop 已有值，优先用它，否则回退到全局选中的空间
    this.spaceId = this.space || this.$store.state.spaceId
    this.iterationId = this.iteration
    this.getDemandList()
    this.getstatusList()
    this.querySearchAsync('')
  },
}
</script>
<style lang="less" scoped>
.content {
  /* padding: 10px; */
  position: relative;
  width: 100%;
}
.bottm-page {
  margin-top: 10px;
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

/* ------------------------------------------ 创建需求弹窗：左内容 / 右属性 */
.demand-dialog {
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

.demand-dialog__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.demand-dialog__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.demand-dialog__sub {
  font-size: 11.5px;
  color: var(--wd-text-3);
}
</style>
