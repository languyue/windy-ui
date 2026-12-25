<template>
  <div class="access-panel role-panel">
    <div class="access-panel__head">
      <div>
        <h3 class="access-panel__title">角色列表</h3>
        <p class="access-panel__sub">
          角色是一组资源权限的集合，可绑定到用户或组织
        </p>
      </div>
      <div class="role-toolbar">
        <el-input
          v-model="roleKeyword"
          class="role-toolbar__search"
          size="mini"
          clearable
          prefix-icon="el-icon-search"
          placeholder="搜索角色名称、描述或ID"
        />
        <el-button
          size="mini"
          icon="el-icon-refresh"
          :loading="loading"
          @click="getRoleList"
          >刷新</el-button
        >
        <el-button
          type="primary"
          size="mini"
          icon="el-icon-plus"
          @click="addRole"
          >新增角色</el-button
        >
      </div>
    </div>

    <div class="access-panel__body role-body">
      <el-table
        class="access-table"
        :data="pagedRoles"
        size="mini"
        :height="$tableHeight"
        v-loading="loading"
      >
        <el-table-column label="角色" min-width="220">
          <template slot-scope="scope">
            <div class="access-cell">
              <span class="access-cell__icon"
                ><i class="el-icon-s-check"></i
              ></span>
              <div class="access-cell__main">
                <span class="access-cell__name">{{ scope.row.roleName }}</span>
                <span class="access-cell__id">{{ scope.row.roleId }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="角色描述" min-width="240">
          <template slot-scope="scope">
            <textView
              v-if="scope.row.description"
              :text="scope.row.description"
              :len="30"
            />
            <span v-else class="text-muted">暂无描述</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="170">
          <template slot-scope="scope">{{
            scope.row.createTime | dateFormat
          }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210">
          <template slot-scope="scope">
            <el-button
              size="mini"
              type="text"
              @click="showBind(scope.row)"
              >绑定资源</el-button
            >
            <el-button size="mini" type="text" @click="editRole(scope.row)"
              >编辑</el-button
            >
            <el-button
              size="mini"
              type="text"
              class="access-danger-btn"
              @click="deleteRole(scope.row)"
              >删除</el-button
            >
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="access-empty">
            <span class="access-empty__icon"
              ><i class="el-icon-s-check"></i
            ></span>
            <p class="access-empty__title">
              {{ roleKeyword ? '没有匹配的角色' : '暂无角色' }}
            </p>
            <p class="access-empty__desc">
              {{
                roleKeyword
                  ? '请尝试其他角色名称、描述或ID'
                  : '点击右上角「新增角色」创建第一个角色'
              }}
            </p>
          </div>
        </template>
      </el-table>
      <div class="role-pager">
        <el-pagination
          hide-on-single-page
          @size-change="handleRoleSizeChange"
          @current-change="handleRolePageChange"
          :current-page="rolePage"
          :page-sizes="[10, 20, 50]"
          :page-size="roleSize"
          layout="total, sizes, prev, pager, next, jumper"
          :total="roleTotal"
        />
      </div>
    </div>

    <!-- 新增 / 编辑角色 -->
    <el-dialog
      :title="isEdit ? '编辑角色' : '新增角色'"
      :visible.sync="showRoleDialog"
      width="460px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="closeRoleDialog"
    >
      <el-form
        :model="roleForm"
        ref="roleForm"
        :rules="roleRule"
        label-width="84px"
        size="mini"
      >
        <el-form-item label="角色名称" prop="roleName">
          <el-input
            v-model="roleForm.roleName"
            placeholder="请输入角色名称"
            maxlength="50"
          />
        </el-form-item>
        <el-form-item label="角色描述" prop="description">
          <el-input
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 6 }"
            placeholder="请输入角色描述，说明角色用途"
            maxlength="200"
            show-word-limit
            v-model="roleForm.description"
          />
        </el-form-item>
      </el-form>
      <span slot="footer" class="access-dialog-footer">
        <el-button size="mini" @click="closeRoleDialog">取消</el-button>
        <el-button
          size="mini"
          type="primary"
          :loading="roleSaving"
          @click="submitRole('roleForm')"
          >确定</el-button
        >
      </span>
    </el-dialog>

    <!-- 角色绑定资源 -->
    <el-dialog
      title="角色绑定资源"
      :visible.sync="showBindResource"
      width="560px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="closeResourceDialog"
    >
      <div class="access-target">
        <span class="access-target__avatar is-org"
          ><i class="el-icon-s-check"></i
        ></span>
        <div class="access-target__main">
          <div class="access-target__name">{{ resourceForm.roleName }}</div>
          <div class="access-target__id">{{ resourceForm.roleId }}</div>
        </div>
        <span class="access-target__tag">角色</span>
      </div>

      <div class="access-section">
        <div class="access-section__head">
          <span class="access-section__title">关联资源</span>
          <span class="access-section__count">{{ resourceIds.length }}</span>
        </div>
        <p class="access-section__hint">
          勾选后，绑定该角色的用户或组织将获得对应资源的访问权限
        </p>
        <el-input
          v-model="resourceKeyword"
          class="role-res-search"
          size="mini"
          prefix-icon="el-icon-search"
          placeholder="搜索资源名称、路径或操作类型"
          clearable
        />
        <div v-if="resourceLoading" class="access-pick__empty">
          <i class="el-icon-loading"></i> 加载资源中...
        </div>
        <el-checkbox-group
          v-else-if="filteredResources.length"
          v-model="resourceIds"
          class="access-pick role-res-pick"
        >
          <el-checkbox
            v-for="item in filteredResources"
            :key="item.resourceId"
            :label="item.resourceId"
            class="access-pick__item"
            :class="{ 'is-checked': resourceIds.includes(item.resourceId) }"
          >
            <span class="access-pick__body">
              <span class="role-res__name">{{ item.resourceName }}</span>
              <span class="role-res__meta">
                <span
                  class="role-res__type"
                  :class="item.resourceType == 2 ? 'is-menu' : 'is-api'"
                  >{{ item.resourceType == 2 ? '菜单' : '接口' }}</span
                >
                <span v-if="item.operate" class="role-res__op">{{
                  item.operate
                }}</span>
                <span class="role-res__content">{{ item.content }}</span>
              </span>
            </span>
          </el-checkbox>
        </el-checkbox-group>
        <div v-else class="access-pick__empty">
          {{
            resourceKeyword
              ? '没有匹配的资源'
              : '暂无可绑定的资源，请先在「资源管理」中创建资源'
          }}
        </div>
      </div>

      <span slot="footer" class="access-dialog-footer">
        <el-button size="mini" @click="closeResourceDialog">取消</el-button>
        <el-button
          size="mini"
          type="primary"
          :loading="bindSaving"
          @click="submitBind"
          >确定</el-button
        >
      </span>
    </el-dialog>
  </div>
</template>
<script>
import roleApi from '../../http/Role'
import resourceApi from '../../http/Resource'
import textView from '../../components/text-view.vue'
export default {
  components: {
    textView,
  },
  data() {
    const validateRoleName = (rule, value, callback) => {
      if (!value) {
        callback(new Error('请输入角色名称'))
        return
      }
      if (value.length < 2) {
        callback(new Error('角色名称最少2个字符'))
        return
      }
      callback()
    }
    return {
      allRoles: [],
      roleKeyword: '',
      loading: false,
      rolePage: 1,
      roleSize: 10,
      showRoleDialog: false,
      roleForm: {},
      roleSaving: false,
      isEdit: false,
      showBindResource: false,
      resourceForm: {},
      resourceIds: [],
      resourceList: [],
      resourceKeyword: '',
      resourceLoading: false,
      bindSaving: false,
      roleRule: {
        roleName: [{ validator: validateRoleName, trigger: 'blur' }],
      },
    }
  },
  computed: {
    filteredResources() {
      const keyword = (this.resourceKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.resourceList
      }
      return this.resourceList.filter((item) => {
        const text = [
          item.resourceName,
          item.content,
          item.operate,
          item.description,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return text.includes(keyword)
      })
    },
    filteredRoles() {
      const keyword = (this.roleKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.allRoles
      }
      return this.allRoles.filter((role) => {
        const text = [role.roleName, role.roleId, role.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return text.includes(keyword)
      })
    },
    pagedRoles() {
      const start = (this.rolePage - 1) * this.roleSize
      return this.filteredRoles.slice(start, start + this.roleSize)
    },
    roleTotal() {
      return this.filteredRoles.length
    },
  },
  watch: {
    roleKeyword() {
      this.rolePage = 1
    },
    roleTotal() {
      this.ensureRolePage()
    },
  },
  methods: {
    ensureRolePage() {
      const maxPage = Math.max(
        1,
        Math.ceil(this.filteredRoles.length / this.roleSize)
      )
      if (this.rolePage > maxPage) {
        this.rolePage = maxPage
      }
    },
    submitBind() {
      this.bindSaving = true
      this.resourceForm.resourceIds = this.resourceIds
      resourceApi
        .bindResource(this.resourceForm)
        .then((res) => {
          if (res.data) {
            this.$notify.success('资源绑定成功')
            this.closeResourceDialog()
          } else {
            this.$notify.error('资源绑定失败')
          }
          this.bindSaving = false
        })
        .catch(() => {
          this.bindSaving = false
        })
    },
    showBind(row) {
      this.resourceForm = { ...row, relationId: row.roleId }
      this.resourceKeyword = ''
      this.resourceIds = []
      this.showBindResource = true
      this.getAllResource()
      resourceApi.getRoleResources(row.roleId).then((res) => {
        const list = res.data || []
        this.resourceIds = list.map((e) => e.resourceId)
      })
    },
    closeResourceDialog() {
      this.resourceForm = {}
      this.resourceKeyword = ''
      this.resourceIds = []
      this.bindSaving = false
      this.showBindResource = false
    },
    getAllResource() {
      this.resourceLoading = true
      resourceApi
        .getAllResources()
        .then((res) => {
          this.resourceList = res.data || []
          this.resourceLoading = false
        })
        .catch(() => {
          this.resourceLoading = false
        })
    },
    closeRoleDialog() {
      this.showRoleDialog = false
      this.roleForm = {}
      this.isEdit = false
      this.roleSaving = false
    },
    addRole() {
      this.isEdit = false
      this.roleForm = {}
      this.showRoleDialog = true
      this.$nextTick(() => {
        if (this.$refs.roleForm) this.$refs.roleForm.clearValidate()
      })
    },
    submitRole(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }
        this.roleSaving = true
        if (this.isEdit) {
          roleApi
            .updateRole(this.roleForm)
            .then((res) => {
              if (res.data) {
                this.$notify.success('修改角色成功')
                this.getRoleList()
                this.closeRoleDialog()
              } else {
                this.$notify.error('修改角色失败')
              }
              this.roleSaving = false
            })
            .catch(() => {
              this.roleSaving = false
            })
          return
        }
        roleApi
          .createRole(this.roleForm)
          .then((res) => {
            if (res.data) {
              this.$notify.success('创建角色成功')
              this.getRoleList()
              this.closeRoleDialog()
            } else {
              this.$notify.error('创建角色失败')
            }
            this.roleSaving = false
          })
          .catch(() => {
            this.roleSaving = false
          })
      })
    },
    editRole(row) {
      this.roleForm = { ...row }
      this.isEdit = true
      this.showRoleDialog = true
      this.$nextTick(() => {
        if (this.$refs.roleForm) this.$refs.roleForm.clearValidate()
      })
    },
    deleteRole(row) {
      this.$confirm(
        `删除角色「${row.roleName}」后，已绑定该角色的用户或组织将失去对应权限，是否继续？`,
        '删除角色',
        { type: 'warning' }
      )
        .then(() => {
          roleApi.deleteRole(row.roleId).then((res) => {
            if (res.data) {
              this.$notify.success('删除角色成功')
              this.getRoleList()
            } else {
              this.$notify.error('删除角色失败')
            }
          })
        })
        .catch(() => {})
    },
    handleRoleSizeChange(size) {
      this.roleSize = size
      this.rolePage = 1
    },
    handleRolePageChange(page) {
      this.rolePage = page
    },
    getRoleList() {
      this.loading = true
      roleApi
        .getAllRoles()
        .then((res) => {
          const list = res.data || []
          this.allRoles = list
            .slice()
            .sort((a, b) => (b.createTime || 0) - (a.createTime || 0))
          this.ensureRolePage()
          this.loading = false
        })
        .catch(() => {
          this.loading = false
        })
    },
  },
  created() {
    this.getRoleList()
  },
}
</script>
<style lang="less" scoped>
.role-panel {
  min-height: 0;
}

.role-body {
  padding: var(--wd-s4) var(--wd-s5) var(--wd-s5);
}

.role-pager {
  display: flex;
  justify-content: flex-end;
  padding-top: var(--wd-s3);
}

.role-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.role-toolbar__search {
  width: 200px;
}

.role-res-search {
  width: 100%;
  margin-bottom: 10px;
}

.role-res-pick .access-pick__body {
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.role-res__name {
  overflow: hidden;
  max-width: 100%;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.role-res__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  max-width: 100%;
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.role-res__type {
  flex-shrink: 0;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 10.5px;
  line-height: 18px;

  &.is-api {
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-menu {
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }
}

.role-res__op {
  flex-shrink: 0;
  font-family: var(--wd-font-mono);
  color: var(--wd-brand-hover);
}

.role-res__content {
  min-width: 0;
  overflow-wrap: anywhere;
  font-family: var(--wd-font-mono);
}
</style>
