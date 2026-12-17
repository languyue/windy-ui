<template>
  <div class="content">
    <div class="wd-toolbar">
      <el-button type="primary" icon="el-icon-plus" size="small" @click="createDemand"
        >创建</el-button
      >

      <div class="wd-query">
        <el-input
          v-model="queryForm.name"
          size="small"
          class="wd-query__search"
          placeholder="搜索需求名称"
          prefix-icon="el-icon-search"
          clearable
          @keyup.enter.native="queryDemands"
          @clear="queryDemands"
        />
        <el-select
          v-model="queryForm.status"
          size="small"
          class="wd-query__select"
          clearable
          placeholder="需求状态"
          @change="queryDemands"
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
          @change="queryDemands"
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
import { statusPillStyle } from '../../lib/tag'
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
        acceptor: '',
        type: 1,
      },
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
      this.queryDemands()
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
      this.currentPage = 1
      this.getDemandList()
    },
    resetQuery() {
      this.queryForm.name = ''
      this.queryForm.status = ''
      this.queryForm.acceptor = ''
      this.queryDemands()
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
