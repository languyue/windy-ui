<template>
  <div class="group-layout">
    <!-- 左侧：组织架构树 -->
    <aside class="access-panel org-panel">
      <div class="org-panel__head">
        <div class="org-panel__heading">
          <h3 class="org-panel__title">组织架构</h3>
          <p class="org-panel__sub">共 {{ groupCount }} 个组织</p>
        </div>
        <el-button
          type="primary"
          size="mini"
          icon="el-icon-plus"
          @click="trggerShow"
          >新增组织</el-button
        >
      </div>
      <div v-loading="treeLoading" class="org-panel__body">
        <el-tree
          v-if="treeList.length"
          class="org-tree"
          node-key="groupId"
          :data="treeList"
          :props="{ children: 'children', label: 'groupName' }"
          :current-node-key="chooseGroup ? chooseGroup.groupId : null"
          :expand-on-click-node="false"
          default-expand-all
          highlight-current
          @node-click="handleNodeClick"
        >
          <div slot-scope="{ data }" class="org-node">
            <i class="el-icon-office-building org-node__icon"></i>
            <span class="org-node__name" :title="data.groupName">{{
              data.groupName
            }}</span>
            <el-dropdown
              class="org-node__more"
              trigger="click"
              @command="handleCommand($event, data)"
              @click.native.stop
            >
              <i class="el-icon-more"></i>
              <el-dropdown-menu slot="dropdown">
                <el-dropdown-item command="edit" icon="el-icon-edit"
                  >编辑</el-dropdown-item
                >
                <el-dropdown-item command="subgroup" icon="el-icon-plus"
                  >新增子组织</el-dropdown-item
                >
                <el-dropdown-item command="delete" icon="el-icon-delete" divided
                  >删除</el-dropdown-item
                >
              </el-dropdown-menu>
            </el-dropdown>
          </div>
        </el-tree>
        <div v-else-if="!treeLoading" class="access-empty org-panel__empty">
          <span class="access-empty__icon"
            ><i class="el-icon-office-building"></i
          ></span>
          <p class="access-empty__title">暂无组织</p>
          <p class="access-empty__desc">点击右上角「新增组织」创建第一个组织</p>
        </div>
      </div>
    </aside>

    <!-- 右侧：组织详情 -->
    <section class="access-panel org-detail">
      <div v-if="!chooseGroup" class="org-blank">
        <span class="org-blank__icon"
          ><i class="el-icon-office-building"></i
        ></span>
        <p class="org-blank__title">请选择一个组织</p>
        <p class="org-blank__desc">
          在左侧组织架构中选择组织，查看并管理其成员、角色与资源权限
        </p>
      </div>

      <template v-else>
        <header class="org-head">
          <span class="org-head__logo"
            ><i class="el-icon-office-building"></i
          ></span>
          <div class="org-head__main">
            <h2 class="org-head__name">{{ chooseGroup.groupName }}</h2>
            <p class="org-head__desc">
              {{ chooseGroup.description || '暂无组织描述' }}
            </p>
          </div>
          <div class="org-head__stats">
            <div class="org-stat">
              <b class="org-stat__value">{{ groupUserTotal }}</b>
              <span class="org-stat__label">成员</span>
            </div>
            <div class="org-stat">
              <b class="org-stat__value">{{ groupRoles.length }}</b>
              <span class="org-stat__label">角色</span>
            </div>
          </div>
        </header>

        <el-tabs
          v-model="chooseName"
          class="org-tabs"
          @tab-click="clickTab"
        >
          <!-- 用户管理 -->
          <el-tab-pane name="user">
            <span slot="label"><i class="el-icon-user"></i>用户管理</span>
            <div v-loading="userLoading" class="org-tab">
              <div class="org-tab__bar">
                <span class="org-tab__hint">该组织下的成员账号</span>
                <el-button
                  type="primary"
                  size="mini"
                  icon="el-icon-plus"
                  @click="clickUser"
                  >添加用户</el-button
                >
              </div>
              <el-table
                class="access-table"
                :data="userTable"
                size="mini"
                :height="$tableHeight"
              >
                <el-table-column label="成员" min-width="240">
                  <template slot-scope="scope">
                    <div class="access-cell">
                      <span class="access-cell__avatar">{{
                        initialOf(scope.row.userName)
                      }}</span>
                      <div class="access-cell__main">
                        <span class="access-cell__name">{{
                          scope.row.userName
                        }}</span>
                        <span class="access-cell__id">{{
                          scope.row.userId
                        }}</span>
                      </div>
                    </div>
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
                      type="text"
                      size="mini"
                      @click="bindRole(scope.row)"
                      >绑定角色</el-button
                    >
                    <el-button
                      type="text"
                      size="mini"
                      @click="editUser(scope.row)"
                      >编辑</el-button
                    >
                    <el-button
                      type="text"
                      size="mini"
                      class="access-danger-btn"
                      @click="deleteUser(scope.row)"
                      >删除</el-button
                    >
                  </template>
                </el-table-column>
                <template slot="empty">
                  <div class="access-empty">
                    <span class="access-empty__icon"
                      ><i class="el-icon-user"></i
                    ></span>
                    <p class="access-empty__title">暂无成员</p>
                    <p class="access-empty__desc">
                      点击右上角「添加用户」为该组织创建成员
                    </p>
                  </div>
                </template>
              </el-table>
              <div class="org-tab__pager">
                <el-pagination
                  hide-on-single-page
                  @size-change="handleUserSizeChange"
                  @current-change="handleUserPageChange"
                  :current-page="groupUserPage"
                  :page-sizes="[10, 20, 50]"
                  :page-size="groupUserSize"
                  layout="total, sizes, prev, pager, next, jumper"
                  :total="groupUserTotal"
                />
              </div>
            </div>
          </el-tab-pane>

          <!-- 角色管理 -->
          <el-tab-pane name="role">
            <span slot="label"><i class="el-icon-s-check"></i>角色管理</span>
            <div v-loading="roleLoading" class="org-tab">
              <div class="org-tab__bar">
                <span class="org-tab__hint">已绑定到该组织的角色</span>
                <el-button
                  type="primary"
                  size="mini"
                  icon="el-icon-plus"
                  @click="groupBind"
                  >绑定角色</el-button
                >
              </div>
              <el-table
                class="access-table"
                :data="groupRoles"
                size="mini"
                :height="$tableHeight"
              >
                <el-table-column label="角色" min-width="220">
                  <template slot-scope="scope">
                    <div class="access-cell">
                      <span class="access-cell__icon"
                        ><i class="el-icon-s-check"></i
                      ></span>
                      <div class="access-cell__main">
                        <span class="access-cell__name">{{
                          scope.row.roleName
                        }}</span>
                        <span class="access-cell__id">{{
                          scope.row.roleId
                        }}</span>
                      </div>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="角色描述" min-width="220">
                  <template slot-scope="scope">
                    <textView
                      v-if="scope.row.description"
                      :text="scope.row.description"
                      :len="28"
                    />
                    <span v-else class="text-muted">暂无描述</span>
                  </template>
                </el-table-column>
                <el-table-column label="创建时间" min-width="170">
                  <template slot-scope="scope">{{
                    scope.row.createTime | dateFormat
                  }}</template>
                </el-table-column>
                <template slot="empty">
                  <div class="access-empty">
                    <span class="access-empty__icon"
                      ><i class="el-icon-s-check"></i
                    ></span>
                    <p class="access-empty__title">暂未绑定角色</p>
                    <p class="access-empty__desc">
                      点击右上角「绑定角色」为该组织分配权限
                    </p>
                  </div>
                </template>
              </el-table>
            </div>
          </el-tab-pane>

          <!-- 资源列表 -->
          <el-tab-pane name="resource">
            <span slot="label"><i class="el-icon-menu"></i>资源列表</span>
            <div class="org-tab">
              <div class="org-tab__bar">
                <span class="org-tab__hint"
                  >按角色查看已绑定的菜单与接口资源</span
                >
              </div>
              <div v-if="!groupRoles.length" class="access-empty org-res-empty">
                <span class="access-empty__icon"
                  ><i class="el-icon-menu"></i
                ></span>
                <p class="access-empty__title">暂无角色</p>
                <p class="access-empty__desc">
                  请先在「角色管理」中为该组织绑定角色
                </p>
              </div>
              <div v-else class="org-res-list">
                <div
                  v-for="role in groupRoles"
                  :key="role.roleId"
                  class="org-res"
                  :class="{ 'is-open': expandedRoleId === role.roleId }"
                >
                  <button
                    type="button"
                    class="org-res__head"
                    @click="toggleRoleResources(role)"
                  >
                    <span class="access-cell__icon"
                      ><i class="el-icon-s-check"></i
                    ></span>
                    <span class="org-res__name">{{ role.roleName }}</span>
                    <span class="org-res__desc">{{
                      role.description || '暂无描述'
                    }}</span>
                    <span v-if="role.resources" class="org-res__count"
                      >{{ role.resources.length }} 项</span
                    >
                    <i
                      class="org-res__caret"
                      :class="
                        expandedRoleId === role.roleId
                          ? 'el-icon-arrow-up'
                          : 'el-icon-arrow-down'
                      "
                    ></i>
                  </button>
                  <div
                    v-if="expandedRoleId === role.roleId"
                    class="org-res__body"
                  >
                    <div
                      v-if="resourceLoadingId === role.roleId"
                      class="org-res__loading"
                    >
                      <i class="el-icon-loading"></i> 加载资源中...
                    </div>
                    <div
                      v-else-if="!role.resources || !role.resources.length"
                      class="org-res__loading"
                    >
                      该角色暂未绑定任何资源
                    </div>
                    <div v-else class="org-res__grid">
                      <div
                        v-for="(api, idx) in role.resources"
                        :key="api.resourceId || idx"
                        class="org-res-item"
                      >
                        <i
                          class="org-res-item__icon"
                          :class="
                            api.resourceType == 2
                              ? 'el-icon-menu'
                              : 'el-icon-connection'
                          "
                        ></i>
                        <span class="org-res-item__name">{{
                          api.resourceName
                        }}</span>
                        <span
                          class="org-res-item__type"
                          :class="api.resourceType == 2 ? 'is-menu' : 'is-api'"
                          >{{
                            api.resourceType == 2 ? '菜单' : '接口'
                          }}</span
                        >
                        <span v-if="api.operate" class="org-res-item__op">{{
                          api.operate
                        }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </template>
    </section>

    <!-- 创建 / 编辑组织 -->
    <el-dialog
      :title="groupDialogTitle"
      :visible.sync="showDialog"
      width="460px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="groupClose"
    >
      <el-form :model="groupForm" label-width="84px" size="mini">
        <el-form-item v-if="groupForm.parentName" label="所属组织">
          <el-input :value="groupForm.parentName" disabled />
        </el-form-item>
        <el-form-item label="组织名称">
          <el-input
            v-model="groupForm.groupName"
            placeholder="请输入组织名称"
            maxlength="50"
          />
        </el-form-item>
        <el-form-item label="组织描述">
          <el-input
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 6 }"
            placeholder="请输入组织描述"
            maxlength="200"
            show-word-limit
            v-model="groupForm.description"
          />
        </el-form-item>
      </el-form>
      <span slot="footer" class="access-dialog-footer">
        <el-button size="mini" @click="groupClose">取消</el-button>
        <el-button
          size="mini"
          type="primary"
          :loading="groupSaving"
          @click="submitGroup"
          >确定</el-button
        >
      </span>
    </el-dialog>

    <!-- 创建 / 编辑用户 -->
    <el-dialog
      :title="userTitle"
      :visible.sync="showUserDialog"
      width="440px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="cancelUser"
    >
      <el-form :model="userForm" label-width="84px" size="mini">
        <el-form-item label="用户名">
          <el-input
            v-model="userForm.userName"
            placeholder="请输入用户名称"
            autocomplete="off"
          />
        </el-form-item>
        <el-form-item label="用户昵称">
          <el-input
            v-model="userForm.nickName"
            placeholder="请输入用户昵称"
            autocomplete="off"
          />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="userForm.password"
            placeholder="请输入用户密码"
            show-password
            autocomplete="new-password"
          />
        </el-form-item>
      </el-form>
      <span slot="footer" class="access-dialog-footer">
        <el-button
          v-if="edistUser"
          type="text"
          size="mini"
          icon="el-icon-refresh"
          class="access-dialog-footer__left"
          @click="resetPassword"
          >重置密码</el-button
        >
        <el-button size="mini" @click="cancelUser">取消</el-button>
        <el-button
          size="mini"
          type="primary"
          :loading="userSaving"
          @click="submitUser"
          >确定</el-button
        >
      </span>
    </el-dialog>

    <!-- 绑定角色 -->
    <el-dialog
      title="绑定角色"
      :visible.sync="showBindDialog"
      width="480px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="cancelBind"
    >
      <div class="access-target">
        <span
          class="access-target__avatar"
          :class="{ 'is-org': bindForm.userType == 2 }"
        >
          <i
            :class="
              bindForm.userType == 2 ? 'el-icon-office-building' : 'el-icon-user'
            "
          ></i>
        </span>
        <div class="access-target__main">
          <div class="access-target__name">{{ bindForm.name }}</div>
          <div class="access-target__id">{{ bindForm.relationId }}</div>
        </div>
        <span class="access-target__tag">{{
          bindForm.userType == 2 ? '组织' : '用户'
        }}</span>
      </div>

      <div class="access-section">
        <div class="access-section__head">
          <span class="access-section__title">关联角色</span>
          <span class="access-section__count">{{ roleIds.length }}</span>
        </div>
        <p class="access-section__hint">
          勾选后，该{{ bindForm.userType == 2 ? '组织' : '用户' }}
          将获得所选角色对应的资源权限
        </p>
        <div v-if="allRolesLoading" class="access-pick__empty">
          <i class="el-icon-loading"></i> 加载角色中...
        </div>
        <el-checkbox-group
          v-else-if="roleList.length"
          v-model="roleIds"
          class="access-pick"
        >
          <el-checkbox
            v-for="item in roleList"
            :key="item.roleId"
            :label="item.roleId"
            class="access-pick__item"
            :class="{ 'is-checked': roleIds.includes(item.roleId) }"
          >
            <span class="access-pick__body">
              <span class="access-pick__name">{{ item.roleName }}</span>
              <span class="access-pick__desc">{{
                item.description || '暂无描述'
              }}</span>
            </span>
          </el-checkbox>
        </el-checkbox-group>
        <div v-else class="access-pick__empty">
          暂无可绑定的角色，请先在「角色管理」中创建角色
        </div>
      </div>

      <span slot="footer" class="access-dialog-footer">
        <el-button size="mini" @click="cancelBind">取消</el-button>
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
import userApi from '../../http/User'
import groupApi from '../../http/Group'
import roleApi from '../../http/Role'
import resourceApi from '../../http/Resource'
import textView from '../../components/text-view.vue'
export default {
  components: {
    textView,
  },
  data() {
    return {
      treeList: [],
      treeLoading: false,
      showDialog: false,
      groupForm: {},
      groupSaving: false,
      editGroup: false,
      userTable: [],
      userLoading: false,
      showUserDialog: false,
      userForm: {},
      userSaving: false,
      edistUser: false,
      userTitle: '添加用户',
      chooseGroup: null,
      chooseName: 'user',
      groupRoles: [],
      roleLoading: false,
      showBindDialog: false,
      bindForm: {},
      bindSaving: false,
      allRolesLoading: false,
      roleList: [],
      roleIds: [],
      expandedRoleId: '',
      resourceLoadingId: '',
      groupUserPage: 1,
      groupUserSize: 10,
      groupUserTotal: 0,
    }
  },
  computed: {
    groupDialogTitle() {
      if (this.editGroup) {
        return '编辑组织'
      }
      return this.groupForm.parentId ? '新增子组织' : '新增组织'
    },
    groupCount() {
      const count = (nodes) => {
        return (nodes || []).reduce((sum, node) => {
          return sum + 1 + count(node.children)
        }, 0)
      }
      return count(this.treeList)
    },
  },
  methods: {
    initialOf(name) {
      return name ? String(name).charAt(0).toUpperCase() : '?'
    },
    resetPassword() {
      userApi.resetPassword({ userId: this.userForm.userId }).then((res) => {
        const temporaryPassword =
          res.data.data && res.data.data.temporaryPassword
        if (!temporaryPassword) {
          this.$notify.error('重置密码失败')
          return
        }
        // 临时密码只在本次响应返回，关闭后无法再次查看
        this.$alert(
          `临时密码：${temporaryPassword}（仅显示一次，请立即告知用户）`,
          '密码已重置',
          { confirmButtonText: '我已记录' }
        )
      })
    },
    groupClose() {
      this.groupForm = {}
      this.groupSaving = false
      this.showDialog = false
    },
    handleUserSizeChange(size) {
      this.groupUserSize = size
      this.groupUserPage = 1
      this.getGroupUsers()
    },
    handleUserPageChange(page) {
      this.groupUserPage = page
      this.getGroupUsers()
    },
    handleCommand(command, data) {
      if (command === 'delete') {
        this.$confirm(
          `删除组织「${data.groupName}」后，其成员关系与角色绑定将一并失效，是否继续？`,
          '删除组织',
          { type: 'warning' }
        )
          .then(() => {
            groupApi.deleteGroup(data.groupId).then((res) => {
              if (res) {
                this.$notify.success('删除组织成功!')
                if (
                  this.chooseGroup &&
                  this.chooseGroup.groupId === data.groupId
                ) {
                  this.chooseGroup = null
                  this.userTable = []
                  this.groupRoles = []
                  this.groupUserTotal = 0
                  this.expandedRoleId = ''
                }
                this.getGroups()
              }
            })
          })
          .catch(() => {})
      }
      if (command === 'edit') {
        this.showDialog = true
        this.editGroup = true
        this.groupForm = { ...data }
      }
      if (command === 'subgroup') {
        this.editGroup = false
        this.showDialog = true
        this.groupForm = {
          parentId: data.groupId,
          parentName: data.groupName,
        }
      }
    },
    groupBind() {
      this.roleIds = []
      this.getAllRoles()
      this.showBindDialog = true
      this.bindForm = {
        relationId: this.chooseGroup.groupId,
        name: this.chooseGroup.groupName || this.chooseGroup.label,
        userType: 2,
      }
      this.getUserOrGroupRoles(this.chooseGroup.groupId, 2)
    },
    getAllRoles() {
      this.allRolesLoading = true
      this.roleList = []
      roleApi
        .getAllRoles()
        .then((res) => {
          this.roleList = res.data || []
          this.allRolesLoading = false
        })
        .catch(() => {
          this.allRolesLoading = false
        })
    },
    submitBind() {
      this.bindSaving = true
      this.bindForm.roleIds = this.roleIds
      roleApi
        .bindRole(this.bindForm)
        .then((res) => {
          if (res) {
            this.$notify.success('绑定角色成功！')
            this.getUserOrGroupRoles(this.chooseGroup.groupId, 2)
            this.cancelBind()
          }
        })
        .catch(() => {
          this.bindSaving = false
        })
    },
    cancelBind() {
      this.showBindDialog = false
      this.bindSaving = false
      this.bindForm = {}
      this.roleList = []
      this.roleIds = []
    },
    editUser(row) {
      this.showUserDialog = true
      this.userForm = { ...row }
      this.edistUser = true
      this.userTitle = '编辑用户'
    },
    bindRole(row) {
      this.roleIds = []
      this.getAllRoles()
      this.showBindDialog = true
      this.getUserOrGroupRoles(row.userId, 1)
      this.bindForm = {
        userId: row.userId,
        relationId: row.userId,
        name: row.userName,
        userType: 1,
      }
    },
    clickUser() {
      this.showUserDialog = true
      this.userForm = {}
      this.edistUser = false
      this.userTitle = '添加用户'
    },
    handleNodeClick(data) {
      this.chooseGroup = data
      this.expandedRoleId = ''
      this.resourceLoadingId = ''
      this.groupUserPage = 1
      this.groupRoles = []
      this.roleIds = []
      this.getGroupUsers()
      this.getUserOrGroupRoles(data.groupId, 2)
    },
    trggerShow() {
      this.editGroup = false
      this.groupForm = {}
      this.showDialog = true
    },
    submitUser() {
      this.userSaving = true
      const data = { ...this.userForm, groupId: this.chooseGroup.groupId }
      if (this.edistUser) {
        userApi
          .updateUser(data)
          .then((res) => {
            if (res) {
              this.$notify.success('修改用户成功')
              this.showUserDialog = false
              this.getGroupUsers()
            }
            this.userSaving = false
          })
          .catch(() => {
            this.userSaving = false
          })
        return
      }
      userApi
        .createUser(data)
        .then((res) => {
          if (res) {
            this.$notify.success('添加用户成功')
            this.showUserDialog = false
            this.getGroupUsers()
          }
          this.userSaving = false
        })
        .catch(() => {
          this.userSaving = false
        })
    },
    deleteUser(row) {
      this.$confirm(`确定删除用户「${row.userName}」吗？`, '删除用户', {
        type: 'warning',
      })
        .then(() => {
          userApi.deleteUser(row.userId).then((res) => {
            if (res) {
              this.$notify.success('删除用户成功')
              this.getGroupUsers()
            }
          })
        })
        .catch(() => {})
    },
    cancelUser() {
      this.showUserDialog = false
      this.userSaving = false
      this.userForm = {}
    },
    submitGroup() {
      if (!this.groupForm.groupName) {
        this.$notify.warning('请输入组织名称')
        return
      }
      this.groupSaving = true
      if (this.editGroup) {
        groupApi
          .updateGroup(this.groupForm.groupId, this.groupForm)
          .then((res) => {
            if (res.data) {
              this.$notify.success('修改组织成功')
              if (
                this.chooseGroup &&
                this.chooseGroup.groupId === this.groupForm.groupId
              ) {
                this.chooseGroup = {
                  ...this.chooseGroup,
                  groupName: this.groupForm.groupName,
                  description: this.groupForm.description,
                }
              }
              this.showDialog = false
              this.getGroups()
            } else {
              this.$notify.error('修改组织失败')
            }
            this.groupSaving = false
          })
          .catch(() => {
            this.groupSaving = false
          })
        return
      }
      groupApi
        .createGroup(this.groupForm)
        .then((res) => {
          if (res) {
            this.$notify.success('添加组织成功')
            this.showDialog = false
            this.getGroups()
          } else {
            this.$notify.error('添加组织失败')
          }
          this.groupSaving = false
        })
        .catch(() => {
          this.groupSaving = false
        })
    },
    getGroups() {
      this.treeLoading = true
      groupApi
        .getGroups()
        .then((res) => {
          this.treeList = res.data || []
          this.treeLoading = false
        })
        .catch(() => {
          this.treeLoading = false
        })
    },
    clickTab(tab) {
      this.expandedRoleId = ''
      this.resourceLoadingId = ''
      if (tab.name === 'user') {
        this.getGroupUsers()
      }
      if (tab.name === 'role') {
        this.getUserOrGroupRoles(this.chooseGroup.groupId, 2)
      }
    },
    // userType: 2=组织（需要刷新组织角色列表），1=用户（只取已绑定角色用于回显）
    getUserOrGroupRoles(id, userType = 2) {
      if (userType === 2) {
        this.roleLoading = true
      }
      roleApi
        .getGropRoles(id)
        .then((res) => {
          const list = (res.data && res.data.data) || []
          this.roleIds = list.map((e) => e.roleId)
          if (userType === 2) {
            this.groupRoles = list
          }
          this.roleLoading = false
        })
        .catch(() => {
          this.roleLoading = false
        })
    },
    toggleRoleResources(role) {
      if (this.expandedRoleId === role.roleId) {
        this.expandedRoleId = ''
        return
      }
      this.expandedRoleId = role.roleId
      if (role.resources) {
        return
      }
      this.resourceLoadingId = role.roleId
      resourceApi
        .getRoleResources(role.roleId)
        .then((res) => {
          this.$set(role, 'resources', res.data || [])
          if (this.resourceLoadingId === role.roleId) {
            this.resourceLoadingId = ''
          }
        })
        .catch(() => {
          if (this.resourceLoadingId === role.roleId) {
            this.resourceLoadingId = ''
          }
        })
    },
    getGroupUsers() {
      this.userLoading = true
      groupApi
        .getGroupUsers(
          this.chooseGroup.groupId,
          this.groupUserPage,
          this.groupUserSize
        )
        .then((res) => {
          this.userTable = (res.data && res.data.data) || []
          this.groupUserTotal = (res.data && res.data.total) || 0
          this.userLoading = false
        })
        .catch(() => {
          this.userLoading = false
        })
    },
  },
  created() {
    this.getGroups()
  },
}
</script>
<style lang="less" scoped>
.group-layout {
  display: flex;
  align-items: flex-start;
  gap: var(--wd-s4);
  min-height: 0;
}

/* ------------------------------------------------ 左侧：组织架构树 */
.org-panel {
  flex-shrink: 0;
  width: 288px;
}

.org-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  gap: var(--wd-s2);
  padding: var(--wd-s4);
  border-bottom: 1px solid var(--wd-border);
}

.org-panel__heading {
  min-width: 0;
}

.org-panel__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.org-panel__sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

.org-panel__body {
  max-height: 640px;
  padding: var(--wd-s3);
  overflow-y: auto;
}

.org-panel__empty {
  padding: var(--wd-s5) var(--wd-s2);
}

.org-tree {
  background: transparent;

  ::v-deep .el-tree-node__content {
    height: 38px;
    margin-bottom: 2px;
    padding-right: 4px;
    border-radius: var(--wd-radius-xs);
    transition: background 0.16s ease, box-shadow 0.16s ease;
  }

  ::v-deep .el-tree-node__expand-icon {
    padding: 6px 4px 6px 6px;
    color: var(--wd-text-3);
  }

  ::v-deep .el-tree-node.is-current > .el-tree-node__content {
    border-radius: var(--wd-radius-xs);
    background: var(--wd-brand-soft);
    box-shadow: inset 0 0 0 1px var(--wd-brand-ring);

    .org-node__name {
      color: var(--wd-text-1);
      font-weight: 600;
    }

    .org-node__icon {
      color: var(--wd-brand-hover);
    }
  }

  ::v-deep .el-tree-node__content:hover .org-node__more {
    opacity: 1;
  }
}

.org-node {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 8px;
  min-width: 0;
  padding-right: 2px;
}

.org-node__icon {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--wd-text-3);
}

.org-node__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--wd-text-2);
}

.org-node__more {
  flex-shrink: 0;
  padding: 4px;
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.16s ease, background 0.16s ease, color 0.16s ease;

  &:hover,
  &:focus-within {
    background: var(--wd-overlay-hover);
    color: var(--wd-text-1);
  }
}

/* ------------------------------------------------ 右侧：组织详情 */
.org-detail {
  flex: 1;
  min-width: 0;
}

.org-blank {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 480px;
  padding: var(--wd-s6) var(--wd-s5);
  text-align: center;
}

.org-blank__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin-bottom: 12px;
  border-radius: 18px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 28px;
}

.org-blank__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.org-blank__desc {
  margin: 0;
  max-width: 320px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--wd-text-3);
}

.org-head {
  display: flex;
  align-items: center;
  gap: var(--wd-s4);
  padding: var(--wd-s5) var(--wd-s5) var(--wd-s4);
}

.org-head__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  box-shadow: 0 10px 22px -12px var(--wd-brand-glow);
  color: #fff;
  font-size: 22px;
}

.org-head__main {
  flex: 1;
  min-width: 0;
}

.org-head__name {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--wd-text-1);
}

.org-head__desc {
  margin: 4px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.org-head__stats {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: var(--wd-s3);
}

.org-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 56px;
  padding: 6px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.org-stat__value {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--wd-text-1);
}

.org-stat__label {
  font-size: 11px;
  color: var(--wd-text-3);
}

.org-tabs {
  ::v-deep .el-tabs__header {
    margin: 0;
    padding: 0 var(--wd-s5);
    border-top: 1px solid var(--wd-border);
  }

  ::v-deep .el-tabs__item {
    height: 44px;
    line-height: 44px;
    font-size: 13.5px;

    i {
      margin-right: 5px;
      font-size: 14px;
    }
  }

  ::v-deep .el-tabs__content {
    padding: 0;
  }
}

.org-tab {
  min-height: 260px;
  padding: var(--wd-s4) var(--wd-s5) var(--wd-s5);
}

.org-tab__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--wd-s3);
  margin-bottom: var(--wd-s3);
}

.org-tab__hint {
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.org-tab__pager {
  display: flex;
  justify-content: flex-end;
  padding-top: var(--wd-s3);
}

/* ------------------------------------------------ 资源列表 */
.org-res-empty {
  padding: var(--wd-s6) 0;
}

.org-res-list {
  display: flex;
  flex-direction: column;
  gap: var(--wd-s2);
}

.org-res {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-overlay);
  transition: border-color 0.16s ease;

  &.is-open {
    border-color: var(--wd-brand-ring);
  }
}

.org-res__head {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 14px;
  border: none;
  background: transparent;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease;

  &:hover {
    background: var(--wd-surface-2);
  }
}

.org-res__name {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.org-res__desc {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--wd-text-3);
}

.org-res__count {
  flex-shrink: 0;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 18px;
}

.org-res__caret {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

.org-res__body {
  padding: 4px 14px 14px;
  border-top: 1px solid var(--wd-border);
}

.org-res__loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 18px 0 4px;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

.org-res__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 8px;
  padding-top: 10px;
}

.org-res-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-surface);
}

.org-res-item__icon {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--wd-text-3);
}

.org-res-item__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--wd-text-1);
}

.org-res-item__type {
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

.org-res-item__op {
  flex-shrink: 0;
  font-family: var(--wd-font-mono);
  font-size: 10.5px;
  color: var(--wd-text-3);
}

@media (max-width: 1080px) {
  .group-layout {
    flex-direction: column;
  }

  .org-panel {
    width: 100%;
  }
}
</style>
