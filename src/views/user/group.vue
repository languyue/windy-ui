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
            <el-button
              class="org-head__refresh"
              size="mini"
              icon="el-icon-refresh"
              title="刷新组织架构、成员、角色与资源"
              :loading="orgRefreshing"
              @click="refreshOrg"
              >刷新</el-button
            >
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
                <div class="org-tab__actions">
                  <el-input
                    v-model="userKeyword"
                    class="org-tab__search"
                    size="mini"
                    clearable
                    prefix-icon="el-icon-search"
                    placeholder="搜索用户名、昵称或用户ID"
                  />
                  <el-button
                    type="primary"
                    size="mini"
                    icon="el-icon-plus"
                    @click="clickUser"
                    >添加用户</el-button
                  >
                </div>
              </div>
              <el-table
                class="access-table"
                :data="pagedGroupUsers"
                size="mini"
                :height="$tableHeight"
              >
                <el-table-column label="成员" min-width="240">
                  <template slot-scope="scope">
                    <div class="access-cell">
                      <span class="access-cell__avatar">{{
                        initialOf(userDisplayName(scope.row))
                      }}</span>
                      <div class="access-cell__main">
                        <span class="access-cell__name">{{
                          userDisplayName(scope.row)
                        }}</span>
                        <span class="access-cell__id">{{
                          userSubLabel(scope.row)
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
                <el-table-column label="状态" min-width="120">
                  <template slot-scope="scope">
                    <span class="user-badge" :class="userStatusClass(scope.row)">{{
                      userStatusLabel(scope.row)
                    }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="最后登录" min-width="190">
                  <template slot-scope="scope">
                    <div v-if="scope.row.lastLoginTime" class="user-login">
                      <span class="user-login__time">{{
                        formatTime(scope.row.lastLoginTime)
                      }}</span>
                      <span class="user-login__ip">{{
                        scope.row.lastLoginIp || '-'
                      }}</span>
                    </div>
                    <span v-else class="text-muted">从未登录</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="270">
                  <template slot-scope="scope">
                    <el-button
                      type="text"
                      size="mini"
                      @click="openUserSessions(scope.row)"
                      >会话</el-button
                    >
                    <el-button
                      v-if="scope.row.locked"
                      type="text"
                      size="mini"
                      @click="unlockUser(scope.row)"
                      >解锁</el-button
                    >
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
                    <p class="access-empty__title">
                      {{ userKeyword ? '没有匹配的成员' : '暂无成员' }}
                    </p>
                    <p class="access-empty__desc">
                      {{
                        userKeyword
                          ? '请尝试其他用户名、昵称或用户ID'
                          : '点击右上角「添加用户」为该组织创建成员'
                      }}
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
                  :total="filteredGroupUsers.length"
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
                <div class="org-tab__actions">
                  <el-input
                    v-model="groupRoleKeyword"
                    class="org-tab__search"
                    size="mini"
                    clearable
                    prefix-icon="el-icon-search"
                    placeholder="搜索角色名称、描述或ID"
                  />
                  <el-button
                    type="primary"
                    size="mini"
                    icon="el-icon-plus"
                    @click="groupBind"
                    >绑定角色</el-button
                  >
                </div>
              </div>
              <el-table
                class="access-table"
                :data="filteredGroupRoles"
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
                    <p class="access-empty__title">
                      {{ groupRoleKeyword ? '没有匹配的角色' : '暂未绑定角色' }}
                    </p>
                    <p class="access-empty__desc">
                      {{
                        groupRoleKeyword
                          ? '请尝试其他角色名称、描述或ID'
                          : '点击右上角「绑定角色」为该组织分配权限'
                      }}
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
                <div class="org-tab__actions">
                  <el-input
                    v-model="groupResKeyword"
                    class="org-tab__search"
                    size="mini"
                    clearable
                    prefix-icon="el-icon-search"
                    placeholder="搜索角色或资源名称、权限标识"
                  />
                  <el-button
                    size="mini"
                    icon="el-icon-refresh"
                    :loading="resRefreshLoading"
                    @click="refreshGroupResources"
                    >刷新资源</el-button
                  >
                </div>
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
              <div
                v-else-if="!filteredResRoles.length"
                class="access-empty org-res-empty"
              >
                <span class="access-empty__icon"
                  ><i class="el-icon-search"></i
                ></span>
                <p class="access-empty__title">没有匹配的资源</p>
                <p class="access-empty__desc">
                  请尝试其他角色名称、资源名称或权限标识
                </p>
              </div>
              <div v-else class="org-res-list">
                <div
                  v-for="role in filteredResRoles"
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
                      >{{ displayedRoleResources(role).length }} 项</span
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
                      v-if="
                        resourceLoadingId === role.roleId ||
                        (resKeywordActive && !role.resources)
                      "
                      class="org-res__loading"
                    >
                      <i class="el-icon-loading"></i> 加载资源中...
                    </div>
                    <div
                      v-else-if="!displayedRoleResources(role).length"
                      class="org-res__loading"
                    >
                      {{
                        resKeywordActive
                          ? '没有匹配的资源'
                          : '该角色暂未绑定任何资源'
                      }}
                    </div>
                    <div v-else class="org-res__grid">
                      <div
                        v-for="(api, idx) in displayedRoleResources(role)"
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
            placeholder="至少 8 位，含大小写字母、数字、特殊字符中 3 类"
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

    <!-- 管理员：查看并强制下线指定用户的登录会话 -->
    <el-dialog
      :title="'登录会话 - ' + (sessionUser.userName || '')"
      :visible.sync="showSessionDialog"
      width="880px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="closeSessionDialog"
    >
      <div class="session-bar">
        <span class="org-tab__hint">
          查看该用户当前有效的登录设备与 IP，强制下线属于敏感操作，需要输入管理员登录密码确认
        </span>
        <div class="org-tab__actions">
          <el-button size="mini" icon="el-icon-refresh" @click="loadUserSessions"
            >刷新</el-button
          >
          <el-button
            size="mini"
            type="danger"
            plain
            :disabled="!userSessions.length"
            @click="revokeAllUserSessions"
            >全部下线</el-button
          >
        </div>
      </div>
      <el-table
        class="access-table"
        :data="userSessions"
        size="mini"
        style="width: 100%"
        v-loading="userSessionsLoading"
      >
        <el-table-column label="设备" min-width="190">
          <template slot-scope="scope">
            <div class="user-session-device" :title="scope.row.userAgent || ''">
              <span>{{ deviceLabel(scope.row.userAgent, scope.row.loginType) }}</span>
              <span v-if="scope.row.current" class="user-badge is-current">当前</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="登录 IP" min-width="120">
          <template slot-scope="scope">{{ scope.row.loginIp || '-' }}</template>
        </el-table-column>
        <el-table-column label="登录方式" min-width="90">
          <template slot-scope="scope">{{
            loginTypeLabel(scope.row.loginType)
          }}</template>
        </el-table-column>
        <el-table-column label="登录时间" min-width="150">
          <template slot-scope="scope">{{
            formatTime(scope.row.createTime)
          }}</template>
        </el-table-column>
        <el-table-column label="最近活跃" min-width="150">
          <template slot-scope="scope">{{
            formatTime(scope.row.lastAccessTime)
          }}</template>
        </el-table-column>
        <el-table-column label="失效时间" min-width="150">
          <template slot-scope="scope">{{
            formatTime(scope.row.expireTime)
          }}</template>
        </el-table-column>
        <el-table-column label="操作" width="86">
          <template slot-scope="scope">
            <el-button
              type="text"
              size="mini"
              class="access-danger-btn"
              @click="forceOffline(scope.row)"
              >强制下线</el-button
            >
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="access-empty">
            <span class="access-empty__icon"><i class="el-icon-monitor"></i></span>
            <p class="access-empty__title">暂无有效会话</p>
            <p class="access-empty__desc">该用户当前没有在线登录会话</p>
          </div>
        </template>
      </el-table>
    </el-dialog>

    <!-- 临时密码一次性展示 -->
    <el-dialog
      title="临时密码"
      :visible.sync="showTempPasswordDialog"
      width="500px"
      custom-class="access-dialog"
      :close-on-click-modal="false"
      @close="closeTempPassword"
    >
      <div class="temp-pwd-tip">
        <i class="el-icon-warning-outline"></i>
        <span
          >临时密码只在本次展示一次，关闭后无法再次查看，请立即复制并线下告知用户
          {{ tempPasswordInfo.userName || '' }}。用户首次登录后需立即修改密码。</span
        >
      </div>
      <div class="temp-pwd-box">
        <code class="temp-pwd-value">{{
          tempPasswordInfo.temporaryPassword
        }}</code>
        <el-button
          size="mini"
          type="primary"
          plain
          icon="el-icon-document-copy"
          @click="copyTempPassword"
          >复制</el-button
        >
      </div>
      <p v-if="tempPasswordInfo.expireTime" class="temp-pwd-expire">
        临时密码有效期至 {{ formatTime(tempPasswordInfo.expireTime) }}，过期后需重新发起找回或联系管理员重置。
      </p>
      <div slot="footer" class="access-dialog-footer">
        <el-button size="mini" type="primary" @click="showTempPasswordDialog = false"
          >我已记录</el-button
        >
      </div>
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
      allUsers: [],
      userKeyword: '',
      userLoading: false,
      showUserDialog: false,
      userForm: {},
      userSaving: false,
      edistUser: false,
      userTitle: '添加用户',
      chooseGroup: null,
      chooseName: 'user',
      groupRoles: [],
      groupRoleKeyword: '',
      groupResKeyword: '',
      roleLoading: false,
      orgRefreshing: false,
      resRefreshLoading: false,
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
      showSessionDialog: false,
      sessionUser: {},
      userSessions: [],
      userSessionsLoading: false,
      showTempPasswordDialog: false,
      tempPasswordInfo: {},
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
    filteredGroupUsers() {
      const keyword = (this.userKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.allUsers
      }
      return this.allUsers.filter((user) => {
        const text = [user.userName, user.nickName, user.userId]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return text.includes(keyword)
      })
    },
    pagedGroupUsers() {
      const start = (this.groupUserPage - 1) * this.groupUserSize
      return this.filteredGroupUsers.slice(start, start + this.groupUserSize)
    },
    filteredGroupRoles() {
      const keyword = (this.groupRoleKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.groupRoles
      }
      return this.groupRoles.filter((role) => {
        const text = [role.roleName, role.roleId, role.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return text.includes(keyword)
      })
    },
    resKeywordActive() {
      return !!(this.groupResKeyword || '').trim()
    },
    filteredResRoles() {
      const keyword = (this.groupResKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.groupRoles
      }
      return this.groupRoles.filter((role) => {
        if (this.roleMatchesKeyword(role, keyword)) {
          return true
        }
        return (role.resources || []).some((resource) =>
          this.resourceMatchesKeyword(resource, keyword)
        )
      })
    },
  },
  watch: {
    userKeyword() {
      this.groupUserPage = 1
    },
    groupResKeyword(value) {
      if ((value || '').trim()) {
        this.loadAllRoleResources()
      }
    },
  },
  methods: {
    initialOf(name) {
      return name ? String(name).charAt(0).toUpperCase() : '?'
    },
    userDisplayName(row) {
      if (!row) {
        return '-'
      }
      return row.nickName || row.userName || row.userId || '-'
    },
    userSubLabel(row) {
      if (!row) {
        return ''
      }
      const parts = []
      if (row.nickName && row.userName) {
        parts.push(row.userName)
      }
      if (row.userId) {
        parts.push(row.userId)
      }
      return parts.join(' · ')
    },
    ensureUserPage() {
      const maxPage = Math.max(
        1,
        Math.ceil(this.filteredGroupUsers.length / this.groupUserSize)
      )
      if (this.groupUserPage > maxPage) {
        this.groupUserPage = maxPage
      }
    },
    resetPassword() {
      const target = this.userForm
      this.askReauthPassword(
        '重置密码',
        `将为用户「${target.userName}」重置密码并生成临时密码，请输入当前管理员登录密码确认`
      ).then((password) => {
        if (!password) {
          return
        }
        userApi.resetPassword({ userId: target.userId }, password).then((res) => {
          const payload = (res.data && res.data.data) || res.data || {}
          const temporaryPassword = payload.temporaryPassword
          if (!temporaryPassword) {
            this.$notify.error('重置密码失败')
            return
          }
          // 临时密码只在本次响应返回，关闭后无法再次查看
          this.showTempPasswordInfo({
            userName: target.userName,
            temporaryPassword: temporaryPassword,
            expireTime: payload.expireTime,
          })
        })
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
    },
    handleUserPageChange(page) {
      this.groupUserPage = page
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
                  this.allUsers = []
                  this.userKeyword = ''
                  this.groupRoles = []
                  this.groupRoleKeyword = ''
                  this.groupResKeyword = ''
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
      this.userKeyword = ''
      this.groupRoleKeyword = ''
      this.groupResKeyword = ''
      this.allUsers = []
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
      const data = { ...this.userForm, groupId: this.chooseGroup.groupId }
      const actionTitle = this.edistUser ? '编辑用户' : '添加用户'
      this.askReauthPassword(
        actionTitle,
        '修改用户信息属于敏感操作，请输入当前管理员登录密码确认'
      ).then((password) => {
        if (!password) {
          return
        }
        this.userSaving = true
        if (this.edistUser) {
          userApi
            .updateUser(data, password)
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
          .createUser(data, password)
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
      })
    },
    deleteUser(row) {
      this.$confirm(`确定删除用户「${row.userName}」吗？`, '删除用户', {
        type: 'warning',
      })
        .then(() => {
          return this.askReauthPassword(
            '删除用户',
            `删除用户「${row.userName}」属于敏感操作，请输入当前管理员登录密码确认`
          )
        })
        .then((password) => {
          if (!password) {
            return
          }
          userApi.deleteUser(row.userId, password).then((res) => {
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
      return groupApi
        .getGroups()
        .then((res) => {
          this.treeList = res.data || []
          if (this.chooseGroup) {
            const fresh = this.findGroupNode(
              this.treeList,
              this.chooseGroup.groupId
            )
            if (fresh) {
              this.chooseGroup = fresh
            } else {
              this.chooseGroup = null
              this.allUsers = []
              this.groupRoles = []
              this.groupUserTotal = 0
              this.expandedRoleId = ''
            }
          }
          this.treeLoading = false
        })
        .catch(() => {
          this.treeLoading = false
        })
    },
    findGroupNode(nodes, groupId) {
      for (const node of nodes || []) {
        if (node.groupId === groupId) {
          return node
        }
        const hit = this.findGroupNode(node.children, groupId)
        if (hit) {
          return hit
        }
      }
      return null
    },
    refreshOrg() {
      if (this.orgRefreshing) {
        return
      }
      this.orgRefreshing = true
      const tasks = [this.getGroups()]
      if (this.chooseGroup) {
        const groupId = this.chooseGroup.groupId
        this.groupUserPage = 1
        this.expandedRoleId = ''
        this.resourceLoadingId = ''
        tasks.push(this.getGroupUsers())
        tasks.push(this.getUserOrGroupRoles(groupId, 2))
      }
      Promise.all(tasks)
        .then(() => {
          this.orgRefreshing = false
        })
        .catch(() => {
          this.orgRefreshing = false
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
      if (!id) {
        return Promise.resolve()
      }
      if (userType === 2) {
        this.roleLoading = true
      }
      const size = 200
      const fetchPage = (page, acc) =>
        roleApi.getGropRoles(id, page, size).then((res) => {
          const list = (res.data && res.data.data) || []
          const total = (res.data && res.data.total) || 0
          const merged = acc.concat(list)
          if (list.length && merged.length < total) {
            return fetchPage(page + 1, merged)
          }
          return merged
        })
      return fetchPage(1, [])
        .then((list) => {
          if (
            userType === 2 &&
            (!this.chooseGroup || this.chooseGroup.groupId !== id)
          ) {
            return
          }
          this.roleIds = list.map((e) => e.roleId)
          if (userType === 2) {
            this.groupRoles = list
          }
          this.roleLoading = false
          if (userType === 2 && this.resKeywordActive) {
            return this.loadAllRoleResources()
          }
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
      this.loadRoleResources(role).then(() => {
        if (this.resourceLoadingId === role.roleId) {
          this.resourceLoadingId = ''
        }
      })
    },
    roleMatchesKeyword(role, keyword) {
      const text = [role.roleName, role.roleId, role.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return text.includes(keyword)
    },
    resourceMatchesKeyword(resource, keyword) {
      const text = [
        resource.resourceName,
        resource.resourceId,
        resource.content,
        resource.operate,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return text.includes(keyword)
    },
    displayedRoleResources(role) {
      const resources = role.resources || []
      const keyword = (this.groupResKeyword || '').trim().toLowerCase()
      if (!keyword || this.roleMatchesKeyword(role, keyword)) {
        return resources
      }
      return resources.filter((resource) =>
        this.resourceMatchesKeyword(resource, keyword)
      )
    },
    loadRoleResources(role) {
      if (!role || role.resources) {
        return Promise.resolve()
      }
      return resourceApi
        .getRoleResources(role.roleId)
        .then((res) => {
          this.$set(role, 'resources', res.data || [])
        })
        .catch(() => {
          this.$set(role, 'resources', [])
        })
    },
    loadAllRoleResources() {
      const roles = this.groupRoles
      const pending = roles.filter((role) => !role.resources)
      if (!pending.length) {
        return Promise.resolve()
      }
      return Promise.all(
        pending.map((role) =>
          resourceApi
            .getRoleResources(role.roleId)
            .then((res) => res.data || [])
            .catch(() => [])
        )
      ).then((lists) => {
        pending.forEach((role, index) => {
          this.$set(role, 'resources', lists[index])
        })
        // 重新赋值以触发按资源内容过滤的列表重新计算
        if (this.groupRoles === roles) {
          this.groupRoles = roles.slice()
        }
      })
    },
    refreshGroupResources() {
      if (!this.chooseGroup || this.resRefreshLoading) {
        return
      }
      this.resRefreshLoading = true
      const expandedId = this.expandedRoleId
      this.expandedRoleId = ''
      this.resourceLoadingId = ''
      this.getUserOrGroupRoles(this.chooseGroup.groupId, 2)
        .then(() => {
          if (this.resKeywordActive || !expandedId) {
            return
          }
          const role = this.groupRoles.find(
            (item) => item.roleId === expandedId
          )
          if (!role) {
            return
          }
          this.expandedRoleId = expandedId
          this.resourceLoadingId = expandedId
          return this.loadRoleResources(role).then(() => {
            if (this.resourceLoadingId === expandedId) {
              this.resourceLoadingId = ''
            }
          })
        })
        .then(() => {
          this.resRefreshLoading = false
        })
        .catch(() => {
          this.resRefreshLoading = false
        })
    },
    askReauthPassword(title, message) {
      return this.$prompt(message, title || '二次确认', {
        inputType: 'password',
        inputPlaceholder: '当前登录密码',
        confirmButtonText: '确认',
        cancelButtonText: '取消',
        closeOnClickModal: false,
      })
        .then(({ value }) => value)
        .catch(() => null)
    },
    formatTime(timestamp) {
      if (!timestamp) {
        return '-'
      }
      const date = new Date(timestamp)
      const pad = (n) => String(n).padStart(2, '0')
      return (
        date.getFullYear() +
        '-' +
        pad(date.getMonth() + 1) +
        '-' +
        pad(date.getDate()) +
        ' ' +
        pad(date.getHours()) +
        ':' +
        pad(date.getMinutes()) +
        ':' +
        pad(date.getSeconds())
      )
    },
    userStatusClass(row) {
      if (row.locked) return 'is-locked'
      return row.status == 1 ? 'is-active' : 'is-disabled'
    },
    userStatusLabel(row) {
      if (row.locked) return '已锁定'
      return row.status == 1 ? '正常' : '冻结'
    },
    deviceLabel(userAgent, loginType) {
      if (!userAgent) {
        return loginType && loginType !== 'LOCAL'
          ? loginType + ' 客户端'
          : '未知设备'
      }
      const text = String(userAgent)
      let os = ''
      if (/Windows/i.test(text)) os = 'Windows'
      else if (/iPhone|iPad|iPod/i.test(text)) os = 'iOS'
      else if (/Android/i.test(text)) os = 'Android'
      else if (/Mac OS X|Macintosh/i.test(text)) os = 'macOS'
      else if (/Linux/i.test(text)) os = 'Linux'
      let browser = ''
      if (/Edg\//i.test(text)) browser = 'Edge'
      else if (/Chrome\//i.test(text)) browser = 'Chrome'
      else if (/Firefox\//i.test(text)) browser = 'Firefox'
      else if (/Safari\//i.test(text)) browser = 'Safari'
      else if (/curl/i.test(text)) browser = 'curl'
      if (os && browser) return browser + ' · ' + os
      if (os) return os
      if (browser) return browser
      return text.length > 32 ? text.slice(0, 32) + '…' : text
    },
    loginTypeLabel(type) {
      const labels = {
        LOCAL: '账号密码',
        OIDC: 'OIDC 单点',
        CAS: 'CAS 单点',
        LDAP: 'LDAP',
      }
      return labels[type] || type || '账号密码'
    },
    openUserSessions(row) {
      this.sessionUser = { ...row }
      this.userSessions = []
      this.showSessionDialog = true
      this.loadUserSessions()
    },
    closeSessionDialog() {
      this.showSessionDialog = false
      this.sessionUser = {}
      this.userSessions = []
      this.userSessionsLoading = false
    },
    loadUserSessions() {
      if (!this.sessionUser || !this.sessionUser.userId) {
        return
      }
      this.userSessionsLoading = true
      userApi
        .listUserSessions(this.sessionUser.userId)
        .then((res) => {
          this.userSessions = res.data || []
          this.userSessionsLoading = false
        })
        .catch(() => {
          this.userSessionsLoading = false
        })
    },
    forceOffline(session) {
      const user = this.sessionUser
      this.askReauthPassword(
        '强制下线',
        `将强制下线用户「${user.userName}」的设备（${this.deviceLabel(
          session.userAgent,
          session.loginType
        )} · ${session.loginIp || '未知 IP'}），请输入当前管理员登录密码确认`
      ).then((password) => {
        if (!password) {
          return
        }
        userApi
          .revokeUserSession(user.userId, session.sessionId, password)
          .then(() => {
            this.$notify.success('已强制下线')
            this.loadUserSessions()
          })
      })
    },
    revokeAllUserSessions() {
      const user = this.sessionUser
      this.askReauthPassword(
        '全部下线',
        `将强制下线用户「${user.userName}」的全部登录会话，请输入当前管理员登录密码确认`
      ).then((password) => {
        if (!password) {
          return
        }
        userApi.revokeAllUserSessions(user.userId, password).then(() => {
          this.$notify.success('已强制下线该用户全部会话')
          this.loadUserSessions()
        })
      })
    },
    unlockUser(row) {
      this.askReauthPassword(
        '解锁账号',
        `将解除用户「${row.userName}」的登录失败锁定，请输入当前管理员登录密码确认`
      ).then((password) => {
        if (!password) {
          return
        }
        userApi.unlockUser(row.userId, password).then(() => {
          this.$notify.success('账号已解锁')
          this.getGroupUsers()
        })
      })
    },
    showTempPasswordInfo(info) {
      this.tempPasswordInfo = info || {}
      this.showTempPasswordDialog = true
    },
    closeTempPassword() {
      this.tempPasswordInfo = {}
    },
    copyTempPassword() {
      const text =
        (this.tempPasswordInfo && this.tempPasswordInfo.temporaryPassword) || ''
      const input = document.createElement('textarea')
      input.value = text
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      this.$notify.success('已复制临时密码')
    },
    getGroupUsers() {
      if (!this.chooseGroup) {
        return Promise.resolve()
      }
      const groupId = this.chooseGroup.groupId
      const size = 200
      this.userLoading = true
      const fetchPage = (page, acc) =>
        groupApi.getGroupUsers(groupId, page, size).then((res) => {
          const list = (res.data && res.data.data) || []
          const total = (res.data && res.data.total) || 0
          const merged = acc.concat(list)
          if (list.length && merged.length < total) {
            return fetchPage(page + 1, merged)
          }
          return { list: merged, total }
        })
      return fetchPage(1, [])
        .then((result) => {
          if (!this.chooseGroup || this.chooseGroup.groupId !== groupId) {
            return
          }
          this.allUsers = result.list
          this.groupUserTotal = result.total || result.list.length
          this.ensureUserPage()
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

.org-head__refresh {
  flex-shrink: 0;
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

.org-tab__search {
  width: 220px;
}

.org-tab__pager {
  display: flex;
  justify-content: flex-end;
  padding-top: var(--wd-s3);
}

.org-tab__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.user-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 10px;
  background: var(--wd-surface-3);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 20px;
  white-space: nowrap;

  &.is-active {
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }

  &.is-disabled {
    background: var(--wd-surface-3);
    color: var(--wd-text-3);
  }

  &.is-pending {
    background: var(--wd-warning-soft);
    color: var(--wd-warning);
  }

  &.is-locked {
    background: var(--wd-danger-soft);
    color: var(--wd-danger);
  }

  &.is-current {
    margin-left: 4px;
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }
}

.user-login {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.user-login__time {
  font-size: 12px;
  color: var(--wd-text-1);
}

.user-login__ip {
  font-family: var(--wd-font-mono);
  font-size: 11px;
  color: var(--wd-text-3);
}

.session-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.user-session-device {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12.5px;
  color: var(--wd-text-1);

  > span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .user-badge.is-current {
    margin-left: 0;
  }
}

.temp-pwd-tip {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 12px;
  border: 1px solid var(--wd-warning-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-warning-soft);
  color: var(--wd-warning);
  font-size: 12.5px;
  line-height: 1.6;

  i {
    flex-shrink: 0;
    margin-top: 2px;
    font-size: 14px;
  }
}

.temp-pwd-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
}

.temp-pwd-value {
  flex: 1;
  min-width: 0;
  word-break: break-all;
  font-family: var(--wd-font-mono);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--wd-text-1);
}

.temp-pwd-expire {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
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
