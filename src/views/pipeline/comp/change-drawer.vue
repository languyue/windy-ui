<template>
  <el-drawer
    :visible="visible"
    size="820px"
    :wrapper-closable="true"
    @close="close"
  >
    <template slot="title">
      <div class="drawer-head">
        <div class="drawer-head__icon"><i class="el-icon-s-order"></i></div>
        <div class="drawer-head__text">
          <div class="drawer-head__title">变更记录</div>
          <div class="drawer-head__sub">
            {{ serviceName || serviceId || '未选择服务' }} ·
            查看、编辑或删除当前服务的代码变更
          </div>
        </div>
      </div>
    </template>

    <div class="change-body">
      <div class="change-toolbar">
        <el-input
          v-model="keyword"
          size="mini"
          prefix-icon="el-icon-search"
          clearable
          placeholder="输入变更名称或分支过滤"
          style="width: 240px"
        ></el-input>
        <span class="change-count">共 {{ total }} 条</span>
        <div class="spacer"></div>
        <el-button type="text" icon="el-icon-refresh" @click="loadList"
          >刷新</el-button
        >
        <el-button
          type="primary"
          size="mini"
          icon="el-icon-circle-plus-outline"
          :disabled="!serviceId"
          @click="$emit('create')"
          >新建变更</el-button
        >
      </div>

      <div class="change-table">
        <el-table
          v-loading="loading"
          :data="filteredList"
          size="mini"
          style="width: 100%"
        >
          <template slot="empty">
            <span class="cell-sub">{{
              keyword
                ? '当前页没有匹配的变更，换个关键字或翻页看看'
                : '暂无变更记录，点击右上角「新建变更」创建'
            }}</span>
          </template>
          <el-table-column label="变更" min-width="190">
            <template slot-scope="scope">
              <div class="cell-main name-text" :title="scope.row.changeName">
                {{ scope.row.changeName || '-' }}
              </div>
              <div class="cell-sub desc-text" :title="scope.row.changeDesc">
                {{ scope.row.changeDesc || '暂无描述' }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="分支" min-width="170">
            <template slot-scope="scope">
              <span class="mono branch-text" :title="scope.row.changeBranch">
                {{ scope.row.changeBranch || '-' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="关联对象" min-width="150">
            <template slot-scope="scope">
              <div v-if="scope.row.relationName" class="relation-line">
                <span
                  class="relation-type"
                  :class="'is-' + relationMeta(scope.row.relationType).key"
                >
                  <i :class="relationMeta(scope.row.relationType).icon"></i>
                </span>
                <span class="relation-name" :title="scope.row.relationName">
                  {{ scope.row.relationName }}
                </span>
                <el-button
                  v-if="canViewRelation(scope.row)"
                  type="text"
                  size="mini"
                  class="relation-link"
                  icon="el-icon-connection"
                  title="查看详情"
                  @click="openRelation(scope.row)"
                ></el-button>
              </div>
              <span v-else class="cell-sub">-</span>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="140">
            <template slot-scope="scope">
              <span class="cell-sub nowrap">{{
                scope.row.createTime | dateFormat
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100" fixed="right">
            <template slot-scope="scope">
              <div class="row-actions">
                <el-button
                  type="text"
                  size="mini"
                  @click="$emit('edit', scope.row)"
                  >编辑</el-button
                >
                <el-button
                  type="text"
                  size="mini"
                  class="danger-text"
                  @click="removeChange(scope.row)"
                  >删除</el-button
                >
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div v-if="total > 0" class="pagination">
        <el-pagination
          hide-on-single-page
          :current-page="page"
          :page-size="size"
          :page-sizes="[10, 20, 50]"
          :total="total"
          layout="sizes, prev, pager, next"
          @size-change="onSizeChange"
          @current-change="onPageChange"
        ></el-pagination>
      </div>
    </div>

    <!-- 关联对象详情：需求 / 缺陷 -->
    <el-dialog
      custom-class="relation-detail-dialog"
      :visible.sync="detailVisible"
      width="90%"
      append-to-body
      @close="closeRelation"
    >
      <demand-detail
        v-if="detailType == 1"
        :demand="detailId"
        @close="detailVisible = false"
      ></demand-detail>
      <bug-detail
        v-else
        :edit="false"
        :bug="detailId"
        @cancel="detailVisible = false"
      ></bug-detail>
    </el-dialog>
  </el-drawer>
</template>
<script>
import changeApi from '../../../http/CodeChange'
import DemandDetail from '../../demand/detail.vue'
import BugDetail from '../../demand/bug-detail.vue'

// 关联对象类型：value 与后端 relationType 一致
const RELATION_META = {
  1: { key: 'demand', icon: 'el-icon-document' },
  2: { key: 'bug', icon: 'el-icon-warning-outline' },
  3: { key: 'task', icon: 'el-icon-s-order' },
}

export default {
  name: 'ChangeDrawer',
  components: { DemandDetail, BugDetail },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    serviceId: {
      type: String,
      default: '',
    },
    serviceName: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      list: [],
      total: 0,
      page: 1,
      size: 10,
      keyword: '',
      loading: false,
      requestSeq: 0,
      detailVisible: false,
      detailType: 1,
      detailId: '',
    }
  },
  computed: {
    // 接口按分页返回，关键字在前端对当前页做名称 / 分支过滤
    filteredList() {
      let keyword = (this.keyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.list
      }
      return this.list.filter((row) => {
        let name = (row.changeName || '').toLowerCase()
        let branch = (row.changeBranch || '').toLowerCase()
        return name.indexOf(keyword) > -1 || branch.indexOf(keyword) > -1
      })
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.page = 1
        this.keyword = ''
        this.loadList()
      } else {
        this.detailVisible = false
      }
    },
    serviceId() {
      if (this.visible) {
        this.page = 1
        this.keyword = ''
        this.loadList()
      }
    },
  },
  methods: {
    // 供父组件在创建 / 编辑成功后刷新列表
    reload() {
      if (!this.visible) {
        return
      }
      this.loadList()
    },
    loadList() {
      // 请求序号：分页快速切换时丢弃过期响应
      this.requestSeq += 1
      let seq = this.requestSeq
      if (!this.serviceId) {
        this.list = []
        this.total = 0
        this.loading = false
        return
      }
      this.loading = true
      changeApi
        .codeChangeList(this.serviceId, this.page, this.size)
        .then((res) => {
          if (seq !== this.requestSeq) {
            return
          }
          let data = res.data || {}
          // 兼容后端返回分页对象或直接数组
          if (Array.isArray(data)) {
            this.list = data
            this.total = data.length
          } else {
            this.list = data.data || []
            this.total = data.total || 0
          }
        })
        .catch(() => {
          if (seq !== this.requestSeq) {
            return
          }
          this.list = []
          this.total = 0
        })
        .finally(() => {
          if (seq === this.requestSeq) {
            this.loading = false
          }
        })
    },
    onPageChange(page) {
      this.page = page
      this.loadList()
    },
    onSizeChange(size) {
      this.size = size
      this.page = 1
      this.loadList()
    },
    relationMeta(type) {
      return RELATION_META[type] || RELATION_META[1]
    },
    // 仅需求、缺陷有详情视图；工作项暂无详情页
    canViewRelation(row) {
      return !!row.relationId && (row.relationType == 1 || row.relationType == 2)
    },
    openRelation(row) {
      this.detailType = row.relationType
      this.detailId = row.relationId
      this.detailVisible = true
    },
    closeRelation() {
      this.detailId = ''
    },
    removeChange(row) {
      let name = row.changeName || row.changeId
      this.$confirm(
        `删除变更【${name}】后，若分支未被流水线绑定，关联分支也会一并删除，确认删除？`,
        '删除变更',
        { type: 'warning' }
      )
        .then(() => changeApi.deleteCodeChange(this.serviceId, row.changeId))
        .then((res) => {
          let data = (res && res.data) || {}
          if (data.branchDeleted === false) {
            this.$notify.success('变更已删除，分支仍被流水线绑定，已保留分支')
          } else {
            this.$notify.success('变更已删除')
          }
          // 当前页删空时回退一页，避免停在空页
          if (this.list.length === 1 && this.page > 1) {
            this.page -= 1
          }
          this.loadList()
          this.$emit('changed')
        })
        .catch(() => {})
    },
    close() {
      this.$emit('update:visible', false)
    },
  },
}
</script>
<style scoped>
.drawer-head {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.drawer-head__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 10px;
  font-size: 18px;
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
  box-shadow: inset 0 0 0 1px var(--wd-brand-ring);
}
.drawer-head__text {
  flex: 1;
  min-width: 0;
}
.drawer-head__title {
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  color: var(--wd-text-1);
}
.drawer-head__sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.change-body {
  padding: 0 20px 24px;
}
.change-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.change-count {
  font-size: 11px;
  color: var(--wd-text-3);
}
.change-table {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
}
.change-table ::v-deep .el-table th.el-table__cell {
  background: var(--wd-surface-2);
}
.change-table ::v-deep .el-table__empty-block {
  min-height: 96px;
}
.name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.desc-text {
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.branch-text {
  font-size: 12px;
  color: var(--wd-text-2);
  word-break: break-all;
}
.relation-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.relation-type {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: 6px;
  font-size: 12px;
}
.relation-type.is-demand {
  color: var(--wd-brand-hover);
  background: var(--wd-brand-soft);
}
.relation-type.is-bug {
  color: var(--wd-danger);
  background: var(--wd-danger-soft);
}
.relation-type.is-task {
  color: var(--wd-purple);
  background: var(--wd-purple-soft);
}
.relation-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--wd-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.relation-link {
  flex: none;
  padding: 0;
  font-size: 14px;
}
.row-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.row-actions ::v-deep .el-button {
  margin-left: 0;
  padding: 0;
}
.danger-text {
  color: var(--wd-danger);
}
.nowrap {
  white-space: nowrap;
}
.cell-main {
  font-size: 12px;
  color: var(--wd-text-1);
}
.cell-sub {
  font-size: 11px;
  color: var(--wd-text-3);
}
.mono {
  font-family: var(--wd-font-mono);
}
.spacer {
  flex: 1;
}
.pagination {
  padding: 10px 0 0;
  text-align: right;
}
</style>
<style>
/* 关联对象详情弹框：内部详情页自带标题与关闭按钮，隐藏外层弹框标题栏 */
.relation-detail-dialog .el-dialog__header {
  display: none;
}
.relation-detail-dialog .el-dialog__body {
  padding: 20px;
}
</style>
