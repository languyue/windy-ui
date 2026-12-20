<template>
  <div class="page user-page">
    <header class="user-head">
      <button type="button" class="user-head__back" @click="goBack">
        <i class="el-icon-arrow-left"></i>
        <span>返回</span>
      </button>
      <span class="user-head__divider"></span>
      <div class="user-head__main">
        <h1 class="user-head__title">用户详情</h1>
        <p class="user-head__desc">
          管理个人资料、账号安全与 API Token
        </p>
      </div>
    </header>

    <section class="profile-card">
      <div class="profile-card__cover"></div>
      <div class="profile-card__body">
        <div class="profile-card__avatar">{{ logoName }}</div>
        <div class="profile-card__info">
          <div class="profile-card__name-row">
            <el-input
              v-if="isEdit"
              ref="nickInput"
              class="profile-card__name-input"
              size="small"
              @blur="updateNickName"
              @keyup.enter.native="$event.target.blur()"
              v-model="userForm.nickName"
              placeholder="请输入用户昵称"
            />
            <template v-else>
              <h2 class="profile-card__name">{{ userForm.nickName }}</h2>
              <button
                type="button"
                class="profile-card__edit"
                title="修改昵称"
                @click="startEdit"
              >
                <i class="el-icon-edit"></i>
              </button>
            </template>
          </div>
          <div class="profile-card__meta">
            <span class="profile-card__account">@{{ userForm.userName }}</span>
          </div>
        </div>
        <div class="profile-card__actions">
          <el-button
            class="profile-card__action"
            type="primary"
            plain
            size="small"
            icon="el-icon-lock"
            @click="startUpdate"
            >修改密码</el-button
          >
        </div>
      </div>
    </section>

    <div class="user-body">
      <aside class="user-nav">
        <p class="user-nav__caption">账号设置</p>
        <button
          type="button"
          class="user-nav__item"
          :class="{ 'is-active': activeTab === 'profile' }"
          @click="switchTab('profile')"
        >
          <span class="user-nav__icon"><i class="el-icon-user"></i></span>
          <span class="user-nav__text">
            <b>用户信息</b>
            <em>个人资料与基本信息</em>
          </span>
        </button>
        <button
          type="button"
          class="user-nav__item"
          :class="{ 'is-active': activeTab === 'token' }"
          @click="switchTab('token')"
        >
          <span class="user-nav__icon"><i class="el-icon-key"></i></span>
          <span class="user-nav__text">
            <b>API Token</b>
            <em>管理接口访问令牌</em>
          </span>
        </button>
        <button
          type="button"
          class="user-nav__item"
          :class="{ 'is-active': activeTab === 'sessions' }"
          @click="switchTab('sessions')"
        >
          <span class="user-nav__icon"><i class="el-icon-monitor"></i></span>
          <span class="user-nav__text">
            <b>登录会话</b>
            <em>设备与登录地点管理</em>
          </span>
        </button>
        <button
          type="button"
          class="user-nav__item"
          :class="{ 'is-active': activeTab === 'mfa' }"
          @click="switchTab('mfa')"
        >
          <span class="user-nav__icon"><i class="el-icon-lock"></i></span>
          <span class="user-nav__text">
            <b>两步验证</b>
            <em>登录二次校验保护</em>
          </span>
        </button>
      </aside>

      <div class="user-content">
        <section v-if="activeTab === 'profile'" class="content-card">
          <div class="content-card__head">
            <div>
              <h3 class="content-card__title">基本信息</h3>
              <p class="content-card__desc">
                账号的核心标识信息，用户昵称可点击名称右侧图标进行修改
              </p>
            </div>
          </div>
          <div class="content-card__body">
            <div class="info-grid">
              <div class="info-item">
                <span class="info-item__label">
                  <i class="el-icon-user"></i>
                  用户名称
                </span>
                <span class="info-item__value">{{ userForm.userName }}</span>
              </div>
              <div class="info-item">
                <span class="info-item__label">
                  <i class="el-icon-edit-outline"></i>
                  用户昵称
                </span>
                <span class="info-item__value">{{ userForm.nickName }}</span>
              </div>
              <div class="info-item">
                <span class="info-item__label">
                  <i class="el-icon-office-building"></i>
                  所属组织
                </span>
                <span
                  class="info-item__value"
                  :class="{ 'is-empty': !userForm.groupName }"
                >
                  {{ userForm.groupName || '暂无' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">
                  <i class="el-icon-time"></i>
                  最后登录时间
                </span>
                <span
                  class="info-item__value"
                  :class="{ 'is-empty': !userForm.lastLoginTime }"
                >
                  {{
                    userForm.lastLoginTime
                      ? formatTime(userForm.lastLoginTime)
                      : '暂无'
                  }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">
                  <i class="el-icon-location-outline"></i>
                  最后登录 IP
                </span>
                <span
                  class="info-item__value"
                  :class="{ 'is-empty': !userForm.lastLoginIp }"
                >
                  {{ userForm.lastLoginIp || '暂无' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-item__label">
                  <i class="el-icon-lock"></i>
                  两步验证
                </span>
                <span
                  class="info-item__value"
                  :class="{ 'is-empty': !userForm.mfaEnabled }"
                >
                  {{ userForm.mfaEnabled ? '已启用' : '未启用' }}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section v-if="activeTab === 'sessions'" class="content-card">
          <div class="content-card__head">
            <div>
              <h3 class="content-card__title">登录会话</h3>
              <p class="content-card__desc">
                查看当前账号在哪些设备与 IP 登录，发现异常可立即下线；全端下线后需重新登录
              </p>
            </div>
            <div class="session-head-actions">
              <el-button size="small" icon="el-icon-refresh" @click="loadSessions"
                >刷新</el-button
              >
              <el-button
                size="small"
                type="danger"
                plain
                icon="el-icon-switch-button"
                :disabled="!sessions.length"
                @click="revokeAllSessions"
                >全端下线</el-button
              >
            </div>
          </div>
          <div class="content-card__body">
            <div class="token-table-wrap">
              <el-table
                class="token-table"
                :data="sessions"
                size="mini"
                style="width: 100%"
                v-loading="sessionLoading"
              >
                <el-table-column label="设备" min-width="190">
                  <template slot-scope="scope">
                    <div
                      class="session-device"
                      :title="scope.row.userAgent || ''"
                    >
                      <span class="session-device__icon"
                        ><i class="el-icon-monitor"></i>
                      </span>
                      <div class="session-device__main">
                        <span class="session-device__name">
                          {{ deviceLabel(scope.row.userAgent) }}
                        </span>
                        <span
                          v-if="scope.row.current"
                          class="session-current"
                          >当前会话</span
                        >
                      </div>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="登录 IP" min-width="120">
                  <template slot-scope="scope">
                    <span class="session-mono">{{
                      scope.row.loginIp || '-'
                    }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="登录方式" min-width="90">
                  <template slot-scope="scope">
                    {{ loginTypeLabel(scope.row.loginType) }}
                  </template>
                </el-table-column>
                <el-table-column label="登录时间" min-width="145">
                  <template slot-scope="scope">
                    {{ scope.row.createTime | dateFormat }}
                  </template>
                </el-table-column>
                <el-table-column label="最近活跃" min-width="145">
                  <template slot-scope="scope">
                    {{ scope.row.lastAccessTime | dateFormat }}
                  </template>
                </el-table-column>
                <el-table-column label="失效时间" min-width="150">
                  <template slot-scope="scope">
                    <span
                      :title="
                        '空闲超时：' +
                        (scope.row.idleExpireTime
                          ? formatTime(scope.row.idleExpireTime)
                          : '-')
                      "
                    >
                      {{ formatTime(scope.row.expireTime) }}
                    </span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="76">
                  <template slot-scope="scope">
                    <el-button
                      type="text"
                      size="mini"
                      class="token-revoke"
                      @click="revokeSession(scope.row)"
                      >下线</el-button
                    >
                  </template>
                </el-table-column>
                <template slot="empty">
                  <div class="token-empty">
                    <span class="token-empty__icon"
                      ><i class="el-icon-monitor"></i
                    ></span>
                    <p class="token-empty__title">暂无有效会话</p>
                    <p class="token-empty__desc">
                      当前账号的登录会话会展示在这里
                    </p>
                  </div>
                </template>
              </el-table>
            </div>
          </div>
        </section>

        <section v-if="activeTab === 'mfa'" class="content-card">
          <div class="content-card__head">
            <div>
              <h3 class="content-card__title">两步验证</h3>
              <p class="content-card__desc">
                启用后登录时除账号密码外还需输入认证器生成的 6 位动态验证码
              </p>
            </div>
            <span
              class="token-status"
              :class="mfaEnabled ? 'is-active' : ''"
            >
              <i class="token-status__dot"></i>
              {{ mfaEnabled ? '已启用' : '未启用' }}
            </span>
          </div>
          <div class="content-card__body" v-loading="mfaStatusLoading">
            <div v-if="!mfaEnabled && !mfaSetupData" class="mfa-intro">
              <div class="mfa-intro__text">
                <p>
                  推荐使用 Google Authenticator、Microsoft Authenticator、1Password 等支持 TOTP 的认证器 App。
                </p>
                <p>
                  点击右侧按钮生成密钥后，在认证器中添加账号并输入验证码完成绑定。
                </p>
              </div>
              <el-button
                type="primary"
                size="small"
                icon="el-icon-plus"
                :loading="mfaSetupLoading"
                @click="startMfaSetup"
                >绑定两步验证</el-button
              >
            </div>

            <div v-if="!mfaEnabled && mfaSetupData" class="mfa-setup">
              <div class="mfa-setup__step">
                <span class="mfa-setup__index">1</span>
                <div class="mfa-setup__content">
                  <p class="mfa-setup__title">在认证器 App 中添加账号</p>
                  <p class="mfa-setup__desc">
                    导入下方 otpauth 链接，或手动输入密钥（密钥仅展示一次，绑定后立即失效）
                  </p>
                  <div class="mfa-secret">
                    <span class="mfa-secret__label">密钥</span>
                    <code class="mfa-secret__value">{{
                      mfaSetupData.secret
                    }}</code>
                    <el-button
                      type="text"
                      size="mini"
                      @click="copyText(mfaSetupData.secret, '密钥')"
                      >复制</el-button
                    >
                  </div>
                  <div class="mfa-uri">
                    <span class="mfa-uri__label">otpauth URI</span>
                    <span
                      class="mfa-uri__value"
                      :title="mfaSetupData.otpauthUri"
                      >{{ mfaSetupData.otpauthUri }}</span
                    >
                    <el-button
                      type="text"
                      size="mini"
                      @click="copyText(mfaSetupData.otpauthUri, 'otpauth URI')"
                      >复制</el-button
                    >
                  </div>
                  <p v-if="mfaSetupData.expireTime" class="mfa-setup__expire">
                    绑定有效期至 {{ formatTime(mfaSetupData.expireTime) }}
                  </p>
                </div>
              </div>
              <div class="mfa-setup__step">
                <span class="mfa-setup__index">2</span>
                <div class="mfa-setup__content">
                  <p class="mfa-setup__title">输入认证器中的 6 位验证码</p>
                  <div class="mfa-setup__form">
                    <el-input
                      v-model="mfaEnableCode"
                      size="small"
                      maxlength="6"
                      class="mfa-code-input"
                      placeholder="6 位验证码"
                    ></el-input>
                    <el-button
                      type="primary"
                      size="small"
                      :loading="mfaEnabling"
                      @click="enableMfa"
                      >验证并启用</el-button
                    >
                    <el-button size="small" @click="cancelMfaSetup">取消</el-button>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="mfaEnabled" class="mfa-intro">
              <div class="mfa-intro__text">
                <p>两步验证已启用，登录时需要输入认证器中的动态验证码。</p>
                <p>停用属于敏感操作，需要校验当前登录密码与验证码。</p>
              </div>
              <el-button
                type="danger"
                plain
                size="small"
                icon="el-icon-unlock"
                @click="openMfaDisable"
                >停用两步验证</el-button
              >
            </div>
          </div>
        </section>

        <section v-if="activeTab === 'token'" class="content-card">
          <div class="content-card__head">
            <div>
              <h3 class="content-card__title">API Token</h3>
              <p class="content-card__desc">
                API Token 用于以你的身份调用 Windy 接口，明文只在创建时展示一次
              </p>
            </div>
            <el-button
              type="primary"
              size="small"
              icon="el-icon-plus"
              @click="startCreateToken"
              >创建 Token</el-button
            >
          </div>
          <div class="content-card__body">
            <div class="token-table-wrap">
              <el-table
                class="token-table"
                :data="tokens"
                size="mini"
                max-height="420"
                style="width: 100%"
                v-loading="tokenLoading"
              >
                <el-table-column prop="tokenName" label="名称" min-width="130" />
                <el-table-column label="授权范围" min-width="200">
                  <template slot-scope="scope">
                    <template v-if="scope.row.scopeType == 2">
                      <el-tooltip
                        v-if="tokenScopeNames(scope.row).length"
                        placement="top"
                      >
                        <div
                          slot="content"
                          class="token-scope-tip"
                          style="max-width: 260px; max-height: 220px; overflow-y: auto; line-height: 1.7;"
                        >
                          <div
                            v-for="(name, index) in tokenScopeNames(scope.row)"
                            :key="index"
                          >
                            {{ name }}
                          </div>
                        </div>
                        <span class="token-scope">
                          <span
                            v-for="(name, index) in tokenScopeNames(
                              scope.row
                            ).slice(0, 2)"
                            :key="index"
                            class="token-scope__tag"
                            >{{ name }}</span
                          >
                          <span
                            v-if="tokenScopeNames(scope.row).length > 2"
                            class="token-scope__more"
                            >+{{ tokenScopeNames(scope.row).length - 2 }}</span
                          >
                        </span>
                      </el-tooltip>
                      <span v-else class="token-scope__empty">指定资源</span>
                    </template>
                    <span v-else class="token-scope__all">跟随我的权限</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作范围" min-width="110">
                  <template slot-scope="scope">
                    {{ operateLabel(scope.row) }}
                  </template>
                </el-table-column>
                <el-table-column label="过期时间" min-width="150">
                  <template slot-scope="scope">
                    {{ scope.row.expireTime | dateFormat }}
                  </template>
                </el-table-column>
                <el-table-column label="最近使用" min-width="150">
                  <template slot-scope="scope">
                    {{ scope.row.lastUsedTime | dateFormat }}
                  </template>
                </el-table-column>
                <el-table-column label="状态" width="96">
                  <template slot-scope="scope">
                    <span
                      class="token-status"
                      :class="
                        scope.row.status == 1 ? 'is-active' : 'is-revoked'
                      "
                    >
                      <i class="token-status__dot"></i>
                      {{ scope.row.status == 1 ? '正常' : '已吊销' }}
                    </span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="80">
                  <template slot-scope="scope">
                    <el-button
                      v-if="scope.row.status == 1"
                      type="text"
                      size="mini"
                      class="token-revoke"
                      @click="revokeToken(scope.row)"
                      >吊销</el-button
                    >
                  </template>
                </el-table-column>
                <template slot="empty">
                  <div class="token-empty">
                    <span class="token-empty__icon"
                      ><i class="el-icon-key"></i
                    ></span>
                    <p class="token-empty__title">还没有 API Token</p>
                    <p class="token-empty__desc">
                      创建后可在脚本或 CI 流水线中安全地调用 Windy 接口
                    </p>
                  </div>
                </template>
              </el-table>
            </div>
          </div>
        </section>
      </div>
    </div>
    <el-dialog
      title="修改密码"
      width="460px"
      :visible.sync="showUpdateDialog"
      @close="closeUpdte"
    >
      <el-form
        :model="updateForm"
        size="mini"
        ref="updateForm"
        :rules="updateRules"
        label-width="80px"
      >
        <el-form-item label="用户">
          {{ userForm.userName }}
        </el-form-item>
        <el-form-item label="用户昵称">
          {{ userForm.nickName }}
        </el-form-item>
        <el-form-item label="旧密码">
          <el-input
            v-model="updateForm.oldPassword"
            show-password
            autocomplete="off"
          ></el-input>
        </el-form-item>
        <el-form-item label="新密码">
          <el-input
            v-model="updateForm.newPassword"
            show-password
            autocomplete="off"
          ></el-input>
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button size="mini" @click="closeUpdte">取 消</el-button>
        <el-button size="mini" type="primary" @click="submit('updateForm')"
          >确 定</el-button
        >
      </div>
    </el-dialog>
    <el-dialog
      title="创建 API Token"
      width="920px"
      custom-class="token-dialog"
      :visible.sync="showTokenDialog"
      @close="closeTokenDialog"
    >
      <el-form :model="tokenForm" size="mini" label-width="100px">
        <el-form-item label="Token 名称">
          <el-input
            v-model="tokenForm.tokenName"
            placeholder="例如：本地脚本、CI 流水线"
          ></el-input>
        </el-form-item>
        <el-form-item label="授权范围">
          <el-radio-group v-model="tokenForm.scopeType">
            <el-radio :label="2">指定资源</el-radio>
            <el-radio :label="1">跟随我的权限</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="isResourceScope ? '指定资源' : '我的资源'">
          <div class="res-picker">
            <div class="res-picker__toolbar">
              <el-input
                v-model="resourceKeyword"
                class="res-picker__search"
                size="mini"
                prefix-icon="el-icon-search"
                placeholder="搜索资源名称或权限标识"
                clearable
              ></el-input>
              <span v-if="isResourceScope" class="res-picker__summary">
                已选 <b>{{ selectedResourceIds.length }}</b> 项
              </span>
              <span v-else class="res-picker__summary">
                共 <b>{{ resources.length }}</b> 项，全部可访问
              </span>
              <button
                v-if="isResourceScope && selectedResourceIds.length"
                type="button"
                class="res-picker__clear"
                @click="clearResourceSelection"
              >
                清空
              </button>
            </div>
            <div v-if="resourceLoading" class="res-picker__empty">
              <i class="el-icon-loading"></i>
              加载资源中...
            </div>
            <div
              v-else-if="
                !filteredBuiltInResources.length &&
                !filteredCustomResources.length
              "
              class="res-picker__empty"
            >
              {{
                resourceKeyword ? '没有匹配的资源' : '当前账号暂无可授权资源'
              }}
            </div>
            <template v-else>
              <div v-if="filteredBuiltInResources.length" class="res-group">
                <div class="res-group__head">
                  <span class="res-group__title">
                    <i class="el-icon-cpu"></i>
                    系统内置接口权限
                  </span>
                  <span class="res-group__count">{{
                    filteredBuiltInResources.length
                  }}</span>
                  <button
                    v-if="isResourceScope"
                    type="button"
                    class="res-group__action"
                    @click="toggleGroupSelection(filteredBuiltInResources)"
                  >
                    {{
                      isGroupAllSelected(filteredBuiltInResources)
                        ? '取消全选'
                        : '全选'
                    }}
                  </button>
                </div>
                <div class="res-group__list">
                  <label
                    v-for="resource in filteredBuiltInResources"
                    :key="resource.resourceId"
                    class="res-item"
                    :class="{
                      'is-active':
                        isResourceScope &&
                        isResourceSelected(resource.resourceId),
                      'is-readonly': isFollowScope,
                    }"
                  >
                    <input
                      type="checkbox"
                      class="res-item__input"
                      :checked="
                        isFollowScope || isResourceSelected(resource.resourceId)
                      "
                      :disabled="isFollowScope"
                      @change="toggleResourceSelection(resource.resourceId)"
                    />
                    <span class="res-item__check"
                      ><i class="el-icon-check"></i
                    ></span>
                    <span class="res-item__main">
                      <span class="res-item__name" :title="resource.resourceName">{{
                        resource.resourceName
                      }}</span>
                      <span class="res-item__meta">
                        <span
                          class="res-item__code"
                          :title="resource.content"
                          >{{ resource.content }}</span
                        >
                      </span>
                    </span>
                  </label>
                </div>
              </div>
              <div v-if="filteredCustomResources.length" class="res-group">
                <div class="res-group__head">
                  <span class="res-group__title">
                    <i class="el-icon-menu"></i>
                    手动配置资源
                  </span>
                  <span class="res-group__count">{{
                    filteredCustomResources.length
                  }}</span>
                  <button
                    v-if="isResourceScope"
                    type="button"
                    class="res-group__action"
                    @click="toggleGroupSelection(filteredCustomResources)"
                  >
                    {{
                      isGroupAllSelected(filteredCustomResources)
                        ? '取消全选'
                        : '全选'
                    }}
                  </button>
                </div>
                <div class="res-group__list">
                  <label
                    v-for="resource in filteredCustomResources"
                    :key="resource.resourceId"
                    class="res-item"
                    :class="{
                      'is-active':
                        isResourceScope &&
                        isResourceSelected(resource.resourceId),
                      'is-readonly': isFollowScope,
                    }"
                  >
                    <input
                      type="checkbox"
                      class="res-item__input"
                      :checked="
                        isFollowScope || isResourceSelected(resource.resourceId)
                      "
                      :disabled="isFollowScope"
                      @change="toggleResourceSelection(resource.resourceId)"
                    />
                    <span class="res-item__check"
                      ><i class="el-icon-check"></i
                    ></span>
                    <span class="res-item__main">
                      <span class="res-item__name" :title="resource.resourceName">{{
                        resource.resourceName
                      }}</span>
                      <span class="res-item__meta">
                        <span
                          class="res-item__type"
                          :class="
                            resource.resourceType == 2 ? 'is-menu' : 'is-api'
                          "
                          >{{
                            resource.resourceType == 2 ? '菜单' : '接口'
                          }}</span
                        >
                        <span
                          class="res-item__code"
                          :title="
                            (resource.operate || '*') + ' ' + (resource.content || '')
                          "
                          >{{ resource.operate || '*'
                          }} {{ resource.content }}</span
                        >
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            </template>
            <p v-if="isResourceScope" class="token-tip token-tip--block">
              仅可选择当前账号已有权限的资源；系统内置接口由代码权限点自动同步，手动配置资源由管理员在资源管理中维护
            </p>
            <p v-else class="token-tip token-tip--block">
              跟随我的权限：令牌可访问你当前拥有的全部资源，如需缩小范围请切换为「指定资源」
            </p>
          </div>
        </el-form-item>
        <el-form-item label="有效天数">
          <div class="token-expire">
            <el-input-number
              v-model="tokenForm.expireDays"
              :min="1"
              :max="365"
              size="mini"
              @change="handleExpireDaysChange"
            ></el-input-number>
            <span class="token-expire__unit">天</span>
            <span class="token-expire__sep">或选择到期日期</span>
            <el-date-picker
              v-model="tokenForm.expireDate"
              class="token-expire__date"
              type="date"
              size="mini"
              value-format="timestamp"
              placeholder="选择到期日期"
              :clearable="false"
              :editable="false"
              :picker-options="expirePickerOptions"
              @change="handleExpireDateChange"
            ></el-date-picker>
          </div>
          <span class="token-tip token-expire__tip">
            到期后 Token 自动失效，最长 365 天
          </span>
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button size="mini" @click="closeTokenDialog">取 消</el-button>
        <el-button size="mini" type="primary" @click="createToken"
          >创 建</el-button
        >
      </div>
    </el-dialog>
    <el-dialog
      title="请保存 Token"
      width="680px"
      :visible.sync="showTokenResult"
      :close-on-click-modal="false"
    >
      <div class="token-result-tip">
        Token 明文只展示这一次，关闭后无法再次查看，请立即保存。
      </div>
      <el-input
        readonly
        size="small"
        class="token-result__input"
        :value="createdToken.token"
        @focus="$event.target.select()"
      >
        <el-button
          slot="append"
          icon="el-icon-document-copy"
          @click="copyToken"
          >复制</el-button
        >
      </el-input>
      <div class="token-result-footer">
        <el-button size="mini" type="primary" @click="showTokenResult = false"
          >我已保存</el-button
        >
      </div>
    </el-dialog>
    <el-dialog
      title="停用两步验证"
      width="420px"
      :visible.sync="showMfaDisableDialog"
      :close-on-click-modal="false"
      @close="closeMfaDisable"
    >
      <p class="mfa-disable-tip">
        停用后登录将不再校验动态验证码，请确认当前操作由本人执行。
      </p>
      <el-form :model="mfaDisableForm" size="mini" label-width="80px">
        <el-form-item label="登录密码">
          <el-input
            v-model="mfaDisableForm.password"
            show-password
            autocomplete="off"
            placeholder="请输入当前登录密码"
          ></el-input>
        </el-form-item>
        <el-form-item label="验证码">
          <el-input
            v-model="mfaDisableForm.code"
            maxlength="6"
            autocomplete="off"
            placeholder="请输入认证器中的 6 位验证码"
          ></el-input>
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button size="mini" @click="closeMfaDisable">取 消</el-button>
        <el-button
          size="mini"
          type="danger"
          :loading="mfaDisabling"
          @click="disableMfa"
          >确认停用</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>
<script>
import userApi from '../../http/User'
import tokenApi from '../../http/ApiToken'
import resourceApi from '../../http/Resource'
import { clearSession } from '../../lib/http'
export default {
  data() {
    const validateNewPassword = (rule, value, callback) => {
      if (!value) {
        callback(new Error('请输入新密码'))
        return
      }
      if (value.length < 8 || value.length > 64) {
        callback(new Error('密码长度需为 8~64 位'))
        return
      }
      let classes = 0
      if (/[A-Z]/.test(value)) classes++
      if (/[a-z]/.test(value)) classes++
      if (/[0-9]/.test(value)) classes++
      if (/[^A-Za-z0-9]/.test(value)) classes++
      if (classes < 3) {
        callback(
          new Error('密码需包含大写字母、小写字母、数字、特殊字符中的至少 3 类')
        )
        return
      }
      callback()
    }
    return {
      userForm: {},
      activeTab: 'profile',
      isEdit: false,
      oldName: '',
      updateForm: {},
      showUpdateDialog: false,
      updateRules: {
        oldPassword: [{ required: true, message: '请输入旧密码', trigger: 'blur' }],
        newPassword: [
          { required: true, message: '请输入新密码', trigger: 'blur' },
          { validator: validateNewPassword, trigger: 'blur' },
        ],
      },
      sessions: [],
      sessionLoading: false,
      sessionsLoaded: false,
      mfaEnabled: false,
      mfaStatusLoading: false,
      mfaSetupData: null,
      mfaSetupLoading: false,
      mfaEnableCode: '',
      mfaEnabling: false,
      showMfaDisableDialog: false,
      mfaDisableForm: {},
      mfaDisabling: false,
      tokens: [],
      tokenLoading: false,
      tokensLoaded: false,
      resources: [],
      resourceLoading: false,
      userResourcesLoaded: false,
      resourceKeyword: '',
      showTokenDialog: false,
      tokenForm: {},
      showTokenResult: false,
      createdToken: {},
    }
  },
  computed: {
    logoName() {
      if (!this.userForm || !this.userForm.userName) {
        return ''
      }
      return this.userForm.userName.substring(0, 1)
    },
    builtInResources() {
      return this.resources
        .filter((resource) => this.isBuiltInResource(resource))
        .slice()
        .sort((a, b) => this.compareResource(a, b))
    },
    customResources() {
      return this.resources
        .filter((resource) => !this.isBuiltInResource(resource))
        .slice()
        .sort((a, b) => this.compareResource(a, b))
    },
    filteredBuiltInResources() {
      return this.filterResources(this.builtInResources)
    },
    filteredCustomResources() {
      return this.filterResources(this.customResources)
    },
    selectedResourceIds() {
      return (this.tokenForm && this.tokenForm.resourceIds) || []
    },
    isResourceScope() {
      return !!this.tokenForm && this.tokenForm.scopeType == 2
    },
    isFollowScope() {
      return !!this.tokenForm && this.tokenForm.scopeType == 1
    },
    expirePickerOptions() {
      const today = this.startOfToday()
      const minDay = this.addDays(today, 1)
      const maxDay = this.addDays(today, 365)
      return {
        disabledDate: (time) => {
          const day = new Date(
            time.getFullYear(),
            time.getMonth(),
            time.getDate()
          ).getTime()
          return day < minDay || day > maxDay
        },
      }
    },
  },
  methods: {
    switchTab(tab) {
      if (this.activeTab === tab) {
        return
      }
      this.activeTab = tab
      if (tab === 'sessions') {
        this.loadSessions()
      }
      if (tab === 'mfa') {
        this.loadMfaStatus()
      }
      if (tab === 'token') {
        this.loadUserResources()
        if (!this.tokensLoaded) {
          this.loadTokens()
        }
      }
    },
    loadUserResources() {
      if (this.userResourcesLoaded || this.resourceLoading) {
        return
      }
      this.resourceLoading = true
      resourceApi
        .getUserResources()
        .then((res) => {
          this.resources = res.data || []
          this.userResourcesLoaded = true
          this.resourceLoading = false
        })
        .catch(() => {
          this.resourceLoading = false
        })
    },
    loadTokens() {
      this.tokenLoading = true
      tokenApi
        .getTokens()
        .then((res) => {
          this.tokens = res.data || []
          this.tokensLoaded = true
          this.tokenLoading = false
        })
        .catch(() => {
          this.tokenLoading = false
        })
    },
    startCreateToken() {
      const expireDays = 90
      this.tokenForm = {
        tokenName: '',
        scopeType: 2,
        resourceIds: [],
        expireDays,
        expireDate: this.addDays(this.startOfToday(), expireDays),
      }
      this.resourceKeyword = ''
      this.loadUserResources()
      this.showTokenDialog = true
    },
    closeTokenDialog() {
      this.showTokenDialog = false
      this.tokenForm = {}
      this.resourceKeyword = ''
    },
    createToken() {
      if (!this.tokenForm.tokenName) {
        this.$notify.warning('请填写 Token 名称')
        return
      }
      if (this.tokenForm.scopeType == 2 && !this.tokenForm.resourceIds.length) {
        this.$notify.warning('请选择授权资源')
        return
      }
      tokenApi
        .createToken({
          tokenName: this.tokenForm.tokenName,
          scopeType: this.tokenForm.scopeType,
          resourceIds:
            this.tokenForm.scopeType == 2 ? this.tokenForm.resourceIds : [],
          scopeOperates: [],
          expireDays: this.tokenForm.expireDays,
        })
        .then((res) => {
          this.createdToken = res.data || {}
          this.showTokenDialog = false
          this.showTokenResult = true
          this.tokensLoaded = false
          this.loadTokens()
        })
    },
    copyToken() {
      const input = document.createElement('textarea')
      input.value = this.createdToken.token
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      this.$notify.success('已复制到剪贴板')
    },
    revokeToken(token) {
      this.$confirm('吊销后使用该 Token 的调用会立即失败，是否继续？', '提示', {
        type: 'warning',
      }).then(() => {
        tokenApi.revokeToken(token.tokenId).then(() => {
          this.$notify.success('已吊销')
          this.loadTokens()
        })
      })
    },
    tokenScopeNames(token) {
      return (token.resourceIds || []).map((resourceId) => {
        const resource = this.resources.find(
          (item) => item.resourceId == resourceId
        )
        return resource ? resource.resourceName : resourceId
      })
    },
    operateLabel(token) {
      const operates = token.scopeOperates || []
      return operates.length ? operates.join('/') : '不限制'
    },
    isBuiltInResource(resource) {
      // 系统内置接口权限点资源由 PermissionPointResourceSyncer 同步生成，resourceId 固定以 perm: 开头
      return (resource.resourceId || '').indexOf('perm:') === 0
    },
    compareResource(a, b) {
      const aType = a.resourceType || 0
      const bType = b.resourceType || 0
      if (aType !== bType) {
        return aType - bType
      }
      const aOrder = a.sortOrder == null ? 999999 : a.sortOrder
      const bOrder = b.sortOrder == null ? 999999 : b.sortOrder
      if (aOrder !== bOrder) {
        return aOrder - bOrder
      }
      return (a.resourceName || '').localeCompare(b.resourceName || '')
    },
    filterResources(resources) {
      const keyword = (this.resourceKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return resources
      }
      return resources.filter((resource) => {
        const text = [resource.resourceName, resource.content, resource.operate]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return text.includes(keyword)
      })
    },
    isResourceSelected(resourceId) {
      return this.selectedResourceIds.includes(resourceId)
    },
    toggleResourceSelection(resourceId) {
      if (!this.isResourceScope) {
        return
      }
      const ids = this.tokenForm.resourceIds
      const index = ids.indexOf(resourceId)
      if (index > -1) {
        ids.splice(index, 1)
      } else {
        ids.push(resourceId)
      }
    },
    isGroupAllSelected(resources) {
      return (
        resources.length > 0 &&
        resources.every((resource) =>
          this.isResourceSelected(resource.resourceId)
        )
      )
    },
    toggleGroupSelection(resources) {
      const groupIds = resources.map((resource) => resource.resourceId)
      if (this.isGroupAllSelected(resources)) {
        this.tokenForm.resourceIds = this.tokenForm.resourceIds.filter(
          (id) => !groupIds.includes(id)
        )
        return
      }
      const merged = this.tokenForm.resourceIds.slice()
      groupIds.forEach((id) => {
        if (!merged.includes(id)) {
          merged.push(id)
        }
      })
      this.tokenForm.resourceIds = merged
    },
    clearResourceSelection() {
      this.tokenForm.resourceIds = []
    },
    startOfToday() {
      const now = new Date()
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    },
    addDays(timestamp, days) {
      const date = new Date(timestamp)
      date.setDate(date.getDate() + days)
      date.setHours(0, 0, 0, 0)
      return date.getTime()
    },
    diffDays(timestamp) {
      const target = new Date(timestamp)
      const targetStart = new Date(
        target.getFullYear(),
        target.getMonth(),
        target.getDate()
      ).getTime()
      return Math.round(
        (targetStart - this.startOfToday()) / (24 * 60 * 60 * 1000)
      )
    },
    handleExpireDaysChange(days) {
      const value = Math.min(365, Math.max(1, Number(days) || 1))
      this.tokenForm.expireDays = value
      this.tokenForm.expireDate = this.addDays(this.startOfToday(), value)
    },
    handleExpireDateChange(timestamp) {
      if (!timestamp) {
        return
      }
      this.tokenForm.expireDays = Math.min(
        365,
        Math.max(1, this.diffDays(timestamp))
      )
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
    deviceLabel(userAgent) {
      if (!userAgent) {
        return '未知设备'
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
    loadSessions() {
      this.sessionLoading = true
      userApi
        .listSessions()
        .then((res) => {
          this.sessions = res.data || []
          this.sessionsLoaded = true
          this.sessionLoading = false
        })
        .catch(() => {
          this.sessionLoading = false
        })
    },
    revokeSession(row) {
      const isCurrent = !!row.current
      const message = isCurrent
        ? '下线当前会话后需要重新登录，是否继续？'
        : `确定下线该设备（${this.deviceLabel(row.userAgent)} · ${row.loginIp || '未知 IP'}）的登录会话吗？`
      this.$confirm(message, '下线会话', { type: 'warning' })
        .then(() => {
          userApi.revokeSession(row.sessionId).then(() => {
            if (isCurrent) {
              clearSession()
              this.$notify.success('当前会话已下线，请重新登录')
              this.$router.replace('/login')
              return
            }
            this.$notify.success('会话已下线')
            this.loadSessions()
          })
        })
        .catch(() => {})
    },
    revokeAllSessions() {
      this.$confirm(
        '全端下线将吊销当前账号在所有设备上的登录会话（含当前会话），是否继续？',
        '全端下线',
        { type: 'warning' }
      )
        .then(() => {
          userApi.revokeAllSessions().then(() => {
            clearSession()
            this.$notify.success('已全端下线，请重新登录')
            this.$router.replace('/login')
          })
        })
        .catch(() => {})
    },
    loadMfaStatus() {
      this.mfaStatusLoading = true
      userApi
        .getMfaStatus()
        .then((res) => {
          this.mfaEnabled = !!(res.data && res.data.enabled)
          this.mfaStatusLoading = false
        })
        .catch(() => {
          this.mfaStatusLoading = false
        })
    },
    startMfaSetup() {
      this.mfaSetupLoading = true
      userApi
        .setupMfa()
        .then((res) => {
          this.mfaSetupLoading = false
          this.mfaSetupData = res.data || null
          this.mfaEnableCode = ''
        })
        .catch(() => {
          this.mfaSetupLoading = false
        })
    },
    cancelMfaSetup() {
      this.mfaSetupData = null
      this.mfaEnableCode = ''
    },
    enableMfa() {
      const code = (this.mfaEnableCode || '').trim()
      if (!/^\d{6}$/.test(code)) {
        this.$notify.warning('请输入 6 位数字验证码')
        return
      }
      this.mfaEnabling = true
      userApi
        .enableMfa({ code: code })
        .then(() => {
          this.mfaEnabling = false
          this.mfaEnabled = true
          this.mfaSetupData = null
          this.mfaEnableCode = ''
          this.$set(this.userForm, 'mfaEnabled', true)
          this.$notify.success('两步验证已启用')
        })
        .catch(() => {
          this.mfaEnabling = false
        })
    },
    openMfaDisable() {
      this.mfaDisableForm = {}
      this.showMfaDisableDialog = true
    },
    closeMfaDisable() {
      this.mfaDisableForm = {}
      this.mfaDisabling = false
      this.showMfaDisableDialog = false
    },
    disableMfa() {
      const password = this.mfaDisableForm.password || ''
      const code = (this.mfaDisableForm.code || '').trim()
      if (!password) {
        this.$notify.warning('请输入当前登录密码')
        return
      }
      if (!/^\d{6}$/.test(code)) {
        this.$notify.warning('请输入 6 位数字验证码')
        return
      }
      this.mfaDisabling = true
      userApi
        .disableMfa({ password: password, code: code })
        .then(() => {
          this.mfaDisabling = false
          this.mfaEnabled = false
          this.closeMfaDisable()
          this.$set(this.userForm, 'mfaEnabled', false)
          this.$notify.success('两步验证已停用')
        })
        .catch(() => {
          this.mfaDisabling = false
        })
    },
    copyText(text, label) {
      const input = document.createElement('textarea')
      input.value = text || ''
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      this.$notify.success(`已复制${label || '内容'}到剪贴板`)
    },
    startUpdate() {
      this.updateForm = {}
      this.showUpdateDialog = true
    },
    submit(formName) {
      this.$refs[formName].validate((valid) => {
        if (!valid) {
          return false
        }
        this.updateForm.userId = this.userForm.userId
        userApi.updatePassword(this.updateForm).then((res) => {
          if (res.data) {
            // 后端已吊销全部会话，改完密码必须重新登录
            clearSession()
            this.closeUpdte()
            this.$notify.success('修改密码成功，请使用新密码重新登录')
            this.$router.replace('/login')
          } else {
            this.$notify.error('修改密码失败')
          }
        })
      })
    },
    closeUpdte() {
      this.updateForm = {}
      this.showUpdateDialog = false
    },
    startEdit() {
      this.isEdit = true
      this.oldName = this.userForm.nickName
      this.$nextTick(() => {
        const input = this.$refs.nickInput
        if (input) input.focus()
      })
    },
    updateNickName() {
      if (this.oldName == this.userForm.nickName) {
        this.isEdit = false
        return
      }
      // 修改用户资料属于敏感操作，需要二次确认登录密码
      this.$prompt('修改用户资料属于敏感操作，请输入当前登录密码确认', '二次确认', {
        inputType: 'password',
        inputPlaceholder: '当前登录密码',
        confirmButtonText: '确认修改',
        cancelButtonText: '取消',
        closeOnClickModal: false,
      })
        .then(({ value }) => {
          return userApi.updateUser(this.userForm, value).then((res) => {
            if (res.data) {
              this.$notify.success('修改成功')
              this.isEdit = false
            } else {
              this.userForm.nickName = this.oldName
            }
          })
        })
        .catch(() => {
          this.userForm.nickName = this.oldName
          this.isEdit = false
        })
    },
    goBack() {
      this.$router.go(-1)
    },
    getUserInfo() {
      userApi.getUserDetail().then((res) => {
        this.userForm = res.data
      })
    },
  },
  created() {
    this.getUserInfo()
  },
}
</script>
<style lang="less" scoped>
.user-page {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
}

/* ---------------------------------------------------------------- 页头 */
.user-head {
  display: flex;
  align-items: center;
  gap: var(--wd-s3);
}

.user-head__back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  height: 30px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: var(--wd-radius-sm);
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  transition: color 0.16s ease, background 0.16s ease, border-color 0.16s ease;

  i {
    font-size: 13px;
  }

  &:hover {
    color: var(--wd-text-1);
    border-color: var(--wd-border);
    background: var(--wd-overlay-hover);
  }
}

.user-head__divider {
  flex-shrink: 0;
  width: 1px;
  height: 16px;
  background: var(--wd-border-strong);
}

.user-head__main {
  min-width: 0;
}

.user-head__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.2px;
  color: var(--wd-text-1);
}

.user-head__desc {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------ 个人资料卡 */
.profile-card {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.profile-card__cover {
  position: relative;
  height: 88px;
  border-bottom: 1px solid var(--wd-border);
  background: radial-gradient(
      320px 140px at 12% 0%,
      var(--wd-brand-glow),
      transparent 70%
    ),
    radial-gradient(280px 130px at 88% 20%, var(--wd-brand-cyan-soft), transparent 72%),
    linear-gradient(120deg, var(--wd-brand-soft), var(--wd-surface-2) 70%);

  &::after {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    background-image: radial-gradient(var(--wd-inset-ring) 1px, transparent 1px);
    background-size: 18px 18px;
    opacity: 0.45;
    pointer-events: none;
  }
}

.profile-card__body {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 20px;
  padding: 0 24px 22px;
}

.profile-card__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 84px;
  height: 84px;
  margin-top: -42px;
  border: 4px solid var(--wd-surface);
  border-radius: 50%;
  background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
  box-shadow: 0 12px 26px -12px var(--wd-brand-glow),
    0 0 0 1px var(--wd-border);
  color: #fff;
  font-size: 32px;
  font-weight: 600;
  text-transform: uppercase;
  user-select: none;
}

.profile-card__info {
  flex: 1;
  min-width: 0;
  padding-top: 16px;
}

.profile-card__name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
}

.profile-card__name {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 19px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.profile-card__name-input {
  width: 240px;
  max-width: 100%;
}

.profile-card__edit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: var(--wd-radius-xs);
  background: transparent;
  color: var(--wd-text-3);
  font-size: 13px;
  cursor: pointer;
  transition: color 0.16s ease, background 0.16s ease;

  &:hover {
    color: var(--wd-brand-hover);
    background: var(--wd-brand-soft);
  }
}

.profile-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--wd-s2);
  margin-top: 2px;
}

.profile-card__account {
  font-size: 13px;
  color: var(--wd-text-3);
}

.profile-card__actions {
  flex-shrink: 0;
  padding-top: 18px;
}

/* ------------------------------------------------------------ 主体双栏 */
.user-body {
  display: grid;
  grid-template-columns: 232px minmax(0, 1fr);
  gap: var(--wd-s4);
  align-items: start;
}

.user-nav {
  position: sticky;
  top: var(--wd-s4);
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.user-nav__caption {
  margin: 4px 10px 6px;
  font-size: 11.5px;
  font-weight: 500;
  letter-spacing: 0.06em;
  color: var(--wd-text-3);
}

.user-nav__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--wd-text-2);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--wd-overlay-hover);
    color: var(--wd-text-1);
  }

  &.is-active {
    border-color: var(--wd-brand-ring);
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);

    .user-nav__icon {
      background: var(--wd-surface);
      color: var(--wd-brand-hover);
    }

    .user-nav__text em {
      color: var(--wd-brand-hover);
      opacity: 0.75;
    }
  }
}

.user-nav__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 15px;
  transition: background 0.16s ease, color 0.16s ease;
}

.user-nav__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;

  b {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
    color: inherit;
  }

  em {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-style: normal;
    font-size: 11.5px;
    line-height: 1.4;
    color: var(--wd-text-3);
    transition: color 0.16s ease;
  }
}

/* -------------------------------------------------------------- 内容卡 */
.user-content {
  min-width: 0;
}

.content-card {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius);
  background: var(--wd-surface);
  box-shadow: var(--wd-shadow);
}

.content-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--wd-s4);
  padding: 18px 22px;
  border-bottom: 1px solid var(--wd-border);

  > div {
    min-width: 0;
  }

  > .el-button {
    flex-shrink: 0;
  }
}

.content-card__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);
}

.content-card__desc {
  margin: 4px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--wd-text-3);
}

.content-card__body {
  padding: 20px 22px 24px;
}

/* 基本信息字段 */
.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--wd-border);
  border-radius: 10px;
  background: var(--wd-surface-2);
  transition: border-color 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
  }
}

.info-item__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--wd-text-3);

  i {
    font-size: 13px;
  }
}

.info-item__value {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--wd-text-1);
  word-break: break-all;

  &.is-empty {
    font-weight: 400;
    color: var(--wd-text-3);
  }
}

/* API Token */
.token-table-wrap {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: 10px;
}

/* 授权范围列：固定单行展示，标签超出用 +N 折叠，完整内容悬浮查看 */
.token-scope {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 4px;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  vertical-align: middle;
  cursor: default;
}

.token-scope__tag {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 76px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  height: 20px;
  padding: 0 6px;
  border: 1px solid var(--wd-border);
  border-radius: 4px;
  background: var(--wd-overlay-hover);
  color: var(--wd-text-2);
  font-size: 11px;
  line-height: 18px;
}

.token-scope__more {
  flex-shrink: 0;
  height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 11px;
  line-height: 20px;
}

.token-scope__empty,
.token-scope__all {
  display: inline-block;
  vertical-align: middle;
  font-size: 12px;
  line-height: 20px;
  color: var(--wd-text-3);
  white-space: nowrap;
}

.token-scope__all {
  color: var(--wd-text-2);
}

.token-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  white-space: nowrap;
  color: var(--wd-text-3);

  &.is-active {
    color: var(--wd-success);

    .token-status__dot {
      background: var(--wd-success);
      box-shadow: 0 0 0 3px var(--wd-success-soft);
    }
  }
}

.token-status__dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--wd-text-3);
}

::v-deep .token-revoke.el-button--text {
  color: var(--wd-text-2);

  &:hover,
  &:focus {
    color: var(--wd-danger);
  }
}

.token-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 36px 20px;
  line-height: 1.5;
}

.token-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 8px;
  border-radius: 50%;
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 20px;
}

.token-empty__title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-2);
}

.token-empty__desc {
  margin: 0;
  font-size: 12px;
  color: var(--wd-text-3);
}

.token-tip {
  font-size: 12px;
  color: var(--wd-text-3);
}

.token-tip--block {
  display: block;
  margin: 4px 0 0;
  line-height: 1.5;
}

.token-expire {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.token-expire__unit {
  font-size: 12px;
  color: var(--wd-text-3);
}

.token-expire__sep {
  padding-left: 8px;
  border-left: 1px solid var(--wd-border);
  font-size: 12px;
  color: var(--wd-text-3);
}

.token-expire__date {
  width: 176px !important;
}

.token-expire__tip {
  display: block;
  margin-top: 4px;
}

/* --------------------------------------------------- 指定资源平铺选择 */
.res-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.res-picker__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.res-picker__search {
  flex: 1;
  min-width: 0;
}

.res-picker__summary {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--wd-text-3);

  b {
    color: var(--wd-brand-hover);
    font-weight: 600;
  }
}

.res-picker__clear {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--wd-brand-hover);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    color: var(--wd-brand);
  }
}

.res-picker__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px 0;
  border: 1px dashed var(--wd-border);
  border-radius: var(--wd-radius-sm);
  font-size: 12px;
  color: var(--wd-text-3);
}

.res-group {
  overflow: hidden;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface);
}

.res-group__head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--wd-border);
  background: var(--wd-overlay);
}

.res-group__title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--wd-text-1);

  i {
    font-size: 12px;
    color: var(--wd-brand-hover);
  }
}

.res-group__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 10.5px;
  line-height: 1;
}

.res-group__action {
  margin-left: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--wd-brand-hover);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;

  &:hover {
    color: var(--wd-brand);
  }
}

.res-group__list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  max-height: 172px;
  padding: 8px 10px;
  overflow-y: auto;
}

.res-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 7px 9px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-xs);
  background: var(--wd-overlay);
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;

  &:hover {
    border-color: var(--wd-border-strong);
    background: var(--wd-surface-2);
  }

  &.is-active {
    border-color: var(--wd-brand);
    background: var(--wd-brand-soft);

    .res-item__check {
      border-color: var(--wd-brand);
      background: var(--wd-brand);
      color: #fff;
    }
  }

  &.is-readonly {
    border-color: var(--wd-border);
    background: var(--wd-surface-2);
    cursor: default;

    .res-item__check {
      border-color: var(--wd-info);
      background: var(--wd-info);
      color: var(--wd-surface);
    }

    .res-item__name {
      color: var(--wd-text-2);
    }

    &:hover {
      border-color: var(--wd-border);
      background: var(--wd-surface-2);
    }
  }
}

.res-item__input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;

  &:focus-visible + .res-item__check {
    box-shadow: 0 0 0 2px var(--wd-brand-ring);
  }
}

.res-item__check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border: 1px solid var(--wd-border-strong);
  border-radius: 4px;
  background: var(--wd-surface);
  color: transparent;
  font-size: 10px;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}

.res-item__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.res-item__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--wd-text-1);
}

.res-item__meta {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 11px;
  color: var(--wd-text-3);
}

.res-item__type {
  flex-shrink: 0;
  height: 16px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 10px;
  line-height: 16px;

  &.is-api {
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
  }

  &.is-menu {
    background: var(--wd-success-soft);
    color: var(--wd-success);
  }
}

.res-item__code {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--wd-font-mono);
}

@media (max-width: 960px) {
  ::v-deep .token-dialog {
    width: 92% !important;
  }

  .res-group__list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .res-group__list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .res-group__list {
    grid-template-columns: 1fr;
  }
}

.token-result-tip {
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--wd-warning-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-warning-soft);
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--wd-warning);
}

.token-result__input {
  ::v-deep .el-input__inner {
    font-family: var(--wd-font-mono);
    font-size: 12px;
    letter-spacing: 0.2px;
  }

  ::v-deep .el-input-group__append {
    padding: 0 12px;
  }
}

.token-result-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;

  ::v-deep .el-button + .el-button {
    margin-left: 0;
  }
}

/* ------------------------------------------------------------ 登录会话 */
.session-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.session-device {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.session-device__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: var(--wd-radius-sm);
  background: var(--wd-surface-2);
  color: var(--wd-text-3);
  font-size: 14px;
}

.session-device__main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.session-device__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--wd-text-1);
}

.session-current {
  flex-shrink: 0;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--wd-success-soft);
  color: var(--wd-success);
  font-size: 10.5px;
  line-height: 18px;
}

.session-mono {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);
}

/* ------------------------------------------------------------ 两步验证 */
.mfa-intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.mfa-intro__text p {
  margin: 0 0 6px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--wd-text-2);

  &:last-child {
    margin-bottom: 0;
  }
}

.mfa-setup {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mfa-setup__step {
  display: flex;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--wd-border);
  border-radius: 10px;
  background: var(--wd-surface-2);
}

.mfa-setup__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--wd-brand-soft);
  color: var(--wd-brand-hover);
  font-size: 12px;
  font-weight: 600;
}

.mfa-setup__content {
  flex: 1;
  min-width: 0;
}

.mfa-setup__title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--wd-text-1);
}

.mfa-setup__desc {
  margin: 4px 0 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--wd-text-3);
}

.mfa-secret,
.mfa-uri {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin-bottom: 8px;
  padding: 8px 10px;
  border: 1px solid var(--wd-border);
  border-radius: var(--wd-radius-sm);
  background: var(--wd-overlay);
}

.mfa-secret__label,
.mfa-uri__label {
  flex-shrink: 0;
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.mfa-secret__value {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-family: var(--wd-font-mono);
  font-size: 12.5px;
  letter-spacing: 0.06em;
  color: var(--wd-text-1);
}

.mfa-uri__value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--wd-font-mono);
  font-size: 11.5px;
  color: var(--wd-text-2);
}

.mfa-setup__expire {
  margin: 0;
  font-size: 11.5px;
  color: var(--wd-text-3);
}

.mfa-setup__form {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.mfa-code-input {
  width: 160px;
}

.mfa-disable-tip {
  margin: 0 0 14px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--wd-text-3);
}

/* ------------------------------------------------------------ 响应式 */
@media (max-width: 900px) {
  .user-body {
    grid-template-columns: 1fr;
  }

  .user-nav {
    position: static;
    flex-direction: row;
    overflow-x: auto;
  }

  .user-nav__caption {
    display: none;
  }

  .user-nav__item {
    flex: 1;
    min-width: 170px;
  }
}

@media (max-width: 640px) {
  .user-head {
    flex-wrap: wrap;
  }

  .profile-card__body {
    flex-wrap: wrap;
    gap: 12px;
  }

  .profile-card__info {
    padding-top: 10px;
  }

  .profile-card__actions {
    width: 100%;
    padding-top: 0;
  }

  .profile-card__action {
    width: 100%;
  }

  .content-card__head {
    flex-direction: column;
  }
}
</style>
