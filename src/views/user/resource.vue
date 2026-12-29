<template>
  <div class="access-panel resource-panel">
    <div class="access-panel__head">
      <div>
        <h3 class="access-panel__title">资源列表</h3>
        <p class="access-panel__sub">
          接口权限点由后端代码注解自动同步，仅支持查看与角色绑定；菜单权限可在此维护
        </p>
      </div>
      <div class="resource-toolbar">
        <el-input
          v-model="resourceKeyword"
          class="resource-toolbar__search"
          size="mini"
          clearable
          prefix-icon="el-icon-search"
          placeholder="搜索资源名称、内容或操作类型"
        />
        <el-button
          size="mini"
          icon="el-icon-refresh"
          :loading="loading"
          @click="getResourceList"
          >刷新</el-button
        >
        <el-button
          type="primary"
          size="mini"
          icon="el-icon-plus"
          @click="addResource"
          >新增资源</el-button
        >
      </div>
    </div>

    <div class="access-panel__body resource-body">
      <el-table
        class="access-table"
        :data="pagedResources"
        size="mini"
        :height="$tableHeight"
        v-loading="loading"
      >
        <el-table-column label="资源名称" min-width="200">
          <template slot-scope="scope">
            <div class="access-cell">
              <span class="access-cell__icon"
                ><i
                  :class="
                    scope.row.resourceType == 2
                      ? 'el-icon-menu'
                      : 'el-icon-connection'
                  "
                ></i
              ></span>
              <div class="access-cell__main">
                <span class="access-cell__name">{{
                  scope.row.resourceName
                }}</span>
                <span class="access-cell__id">{{ scope.row.resourceId }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="资源类型" width="110">
          <template slot-scope="scope">
            <span
              class="resource-type"
              :class="scope.row.resourceType == 2 ? 'is-menu' : 'is-api'"
              >{{
                scope.row.resourceType == 2 ? '菜单权限' : '接口权限'
              }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="操作类型" width="100">
          <template slot-scope="scope">
            <span
              class="method-badge"
              :class="methodClass(scope.row.operate)"
              >{{ scope.row.operate || '*' }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="资源内容" min-width="200">
          <template slot-scope="scope">
            <span v-if="scope.row.content" class="resource-content">{{
              scope.row.content
            }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="维护方式" width="120">
          <template slot-scope="scope">
            <span
              class="resource-source"
              :class="scope.row.resourceType == 2 ? 'is-manual' : 'is-sync'"
              >{{
                scope.row.resourceType == 2 ? '手动维护' : '代码同步'
              }}</span
            >
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="170">
          <template slot-scope="scope">{{
            scope.row.createTime | dateFormat
          }}</template>
        </el-table-column>
        <el-table-column label="操作" width="130">
          <template slot-scope="scope">
            <template v-if="scope.row.resourceType == 2">
              <el-button
                size="mini"
                type="text"
                @click="editResource(scope.row)"
                >编辑</el-button
              >
              <el-button
                size="mini"
                type="text"
                class="access-danger-btn"
                @click="deleteResource(scope.row)"
                >删除</el-button
              >
            </template>
            <span v-else class="resource-readonly">系统维护</span>
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="access-empty">
            <span class="access-empty__icon"
              ><i class="el-icon-menu"></i
            ></span>
            <p class="access-empty__title">
              {{ resourceKeyword ? '没有匹配的资源' : '暂无资源' }}
            </p>
            <p class="access-empty__desc">
              {{
                resourceKeyword
                  ? '请尝试其他资源名称、内容或操作类型'
                  : '点击右上角「新增资源」创建菜单权限'
              }}
            </p>
          </div>
        </template>
      </el-table>
      <div class="resource-pager">
        <el-pagination
          hide-on-single-page
          @size-change="handleResourceSizeChange"
          @current-change="handleResourcePageChange"
          :current-page="resourcePage"
          :page-sizes="[10, 20, 50]"
          :page-size="resourceSize"
          layout="total, sizes, prev, pager, next, jumper"
          :total="resourceTotal"
        />
      </div>
    </div>

    <!-- 新增 / 编辑菜单资源 -->
    <el-dialog
      :title="isEdit ? '编辑资源' : '新增资源'"
      :visible.sync="showResourceDialog"
      width="480px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="closeResourceDialog"
    >
      <el-form
        class="resource-form"
        :model="resourceForm"
        ref="resourceForm"
        :rules="resourceRule"
        label-width="96px"
        size="mini"
      >
        <el-form-item label="资源名称" prop="resourceName">
          <el-input
            v-model="resourceForm.resourceName"
            placeholder="请输入资源名称"
            maxlength="50"
          />
        </el-form-item>
        <el-form-item label="资源类型">
          <span class="resource-type is-menu">菜单权限</span>
        </el-form-item>
        <el-form-item label="操作类型" prop="operate">
          <el-select
            v-model="resourceForm.operate"
            placeholder="请选择资源操作类型"
          >
            <el-option label="查询 GET" value="GET"></el-option>
            <el-option label="创建 POST" value="POST"></el-option>
            <el-option label="更新 PUT" value="PUT"></el-option>
            <el-option label="删除 DELETE" value="DELETE"></el-option>
            <el-option label="任意 *" value="*"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="资源内容" prop="content">
          <el-input
            v-model="resourceForm.content"
            placeholder="菜单权限码，如 m10001"
          />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number
            v-model="resourceForm.sortOrder"
            :min="0"
            controls-position="right"
          />
        </el-form-item>
      </el-form>
      <span slot="footer" class="access-dialog-footer">
        <el-button size="mini" @click="closeResourceDialog">取消</el-button>
        <el-button
          size="mini"
          type="primary"
          :loading="resourceSaving"
          @click="submitResource('resourceForm')"
          >确定</el-button
        >
      </span>
    </el-dialog>
  </div>
</template>
<script>
import resourceApi from '../../http/Resource'
export default {
  data() {
    const validateResourceName = (rule, value, callback) => {
      if (!value) {
        callback(new Error('请输入资源名称'))
        return
      }
      if (value.length < 2) {
        callback(new Error('资源名称最少2个字符'))
        return
      }
      callback()
    }
    return {
      allResources: [],
      resourceKeyword: '',
      loading: false,
      resourcePage: 1,
      resourceSize: 10,
      showResourceDialog: false,
      resourceForm: {},
      resourceSaving: false,
      isEdit: false,
      resourceRule: {
        resourceName: [{ validator: validateResourceName, trigger: 'blur' }],
      },
    }
  },
  computed: {
    filteredResources() {
      const keyword = (this.resourceKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.allResources
      }
      return this.allResources.filter((resource) => {
        const text = [
          resource.resourceName,
          resource.resourceId,
          resource.content,
          resource.operate,
          resource.resourceType == 2 ? '菜单权限' : '接口权限',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return text.includes(keyword)
      })
    },
    pagedResources() {
      const start = (this.resourcePage - 1) * this.resourceSize
      return this.filteredResources.slice(start, start + this.resourceSize)
    },
    resourceTotal() {
      return this.filteredResources.length
    },
  },
  watch: {
    resourceKeyword() {
      this.resourcePage = 1
    },
    resourceTotal() {
      this.ensureResourcePage()
    },
  },
  methods: {
    ensureResourcePage() {
      const maxPage = Math.max(
        1,
        Math.ceil(this.filteredResources.length / this.resourceSize)
      )
      if (this.resourcePage > maxPage) {
        this.resourcePage = maxPage
      }
    },
    methodClass(operate) {
      const op = (operate || '').toUpperCase()
      if (op === 'GET') {
        return 'is-get'
      }
      if (op === 'POST') {
        return 'is-post'
      }
      if (op === 'PUT' || op === 'PATCH') {
        return 'is-put'
      }
      if (op === 'DELETE') {
        return 'is-del'
      }
      return 'is-any'
    },
    closeResourceDialog() {
      this.showResourceDialog = false
      this.resourceForm = {}
      this.isEdit = false
      this.resourceSaving = false
    },
    addResource() {
      this.isEdit = false
      this.resourceForm = { resourceType: 2, operate: 'GET' }
      this.showResourceDialog = true
      this.$nextTick(() => {
        if (this.$refs.resourceForm) this.$refs.resourceForm.clearValidate()
      })
    },
    submitResource(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }
        this.resourceForm = { ...this.resourceForm, resourceType: 2 }
        this.resourceSaving = true
        if (this.isEdit) {
          resourceApi
            .updateResource(this.resourceForm)
            .then((res) => {
              if (res.data) {
                this.$notify.success('修改资源成功')
                this.getResourceList()
                this.closeResourceDialog()
              } else {
                this.$notify.error('修改资源失败')
              }
              this.resourceSaving = false
            })
            .catch(() => {
              this.resourceSaving = false
            })
          return
        }
        resourceApi
          .createResource(this.resourceForm)
          .then((res) => {
            if (res.data) {
              this.$notify.success('创建资源成功')
              this.getResourceList()
              this.closeResourceDialog()
            } else {
              this.$notify.error('创建资源失败')
            }
            this.resourceSaving = false
          })
          .catch(() => {
            this.resourceSaving = false
          })
      })
    },
    editResource(row) {
      this.resourceForm = { ...row, resourceType: 2 }
      this.isEdit = true
      this.showResourceDialog = true
      this.$nextTick(() => {
        if (this.$refs.resourceForm) this.$refs.resourceForm.clearValidate()
      })
    },
    deleteResource(row) {
      this.$confirm(
        `删除资源「${row.resourceName}」后，已绑定该资源的角色将失去对应权限，是否继续？`,
        '删除资源',
        { type: 'warning' }
      )
        .then(() => {
          resourceApi.deleteResource(row.resourceId).then((res) => {
            if (res.data) {
              this.$notify.success('删除资源成功')
              this.getResourceList()
            } else {
              this.$notify.error('删除资源失败')
            }
          })
        })
        .catch(() => {})
    },
    handleResourceSizeChange(size) {
      this.resourceSize = size
      this.resourcePage = 1
    },
    handleResourcePageChange(page) {
      this.resourcePage = page
    },
    getResourceList() {
      this.loading = true
      resourceApi
        .getAllResources()
        .then((res) => {
          const list = res.data || []
          this.allResources = list
            .slice()
            .sort((a, b) => (b.createTime || 0) - (a.createTime || 0))
          this.ensureResourcePage()
          this.loading = false
        })
        .catch(() => {
          this.loading = false
        })
    },
  },
  created() {
    this.getResourceList()
  },
}
</script>
<style lang="less" scoped>
.resource-body {
  padding: var(--wd-s4) var(--wd-s5) var(--wd-s5);
}

.resource-pager {
  display: flex;
  justify-content: flex-end;
  padding-top: var(--wd-s3);
}

.resource-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.resource-toolbar__search {
  width: 220px;
}

.resource-type {
  display: inline-block;
  height: 20px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 11.5px;
  line-height: 20px;

  &.is-api {
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-menu {
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }
}

.resource-source {
  display: inline-block;
  height: 20px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 11.5px;
  line-height: 20px;

  &.is-sync {
    background: var(--wd-surface-2);
    color: var(--wd-text-3);
  }

  &.is-manual {
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }
}

.resource-readonly {
  font-size: 12px;
  color: var(--wd-text-3);
}

.method-badge {
  display: inline-block;
  min-width: 52px;
  height: 20px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-family: var(--wd-font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 18px;
  text-align: center;

  &.is-get {
    border-color: var(--wd-success-border);
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }

  &.is-post {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-put {
    border-color: var(--wd-warning-border);
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-del {
    border-color: var(--wd-danger-border);
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }

  &.is-any {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
    color: var(--wd-text-2);
  }
}

.resource-content {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);
}

.resource-form {
  ::v-deep .el-select {
    width: 100%;
  }
}
</style>
