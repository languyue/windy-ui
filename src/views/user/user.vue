<template>
  <div>
    <div class="title">
      <el-page-header @back="goBack" content="用户详情"> </el-page-header>
    </div>
    <el-tabs tab-position="left" style="min-height: 300px" @tab-click="handleTabClick">
      <el-tab-pane label="用户信息">
        <div class="logo-text">
          {{ logoName }}
        </div>
        <el-form
          size="mini"
          v-model="userForm"
          label-position="80px"
          class="form-div"
        >
          <el-form-item label="用户名称">{{ userForm.userName }}</el-form-item>
          <el-form-item label="用户昵称">
            <el-input
              class="edit-name"
              v-if="isEdit"
              @blur="updateNickName"
              v-model="userForm.nickName"
              placeholder="请输入用户昵称"
            />
            <span v-else
              >{{ userForm.nickName }}
              <i @click="startEdit" class="el-icon-edit edit-icon"
            /></span>
          </el-form-item>
          <el-form-item label="所属组织">暂无</el-form-item>
          <el-form-item
            ><el-button
              type="primary"
              icon="el-icon-refresh"
              @click="startUpdate"
              >修改密码</el-button
            >
          </el-form-item>
        </el-form>
      </el-tab-pane>
      <el-tab-pane label="API Token">
        <div class="token-header">
          <el-button
            type="primary"
            size="mini"
            icon="el-icon-plus"
            @click="startCreateToken"
            >创建 Token</el-button
          >
          <span class="token-tip"
            >API Token 用于以你的身份调用 Windy 接口，明文只在创建时展示一次</span
          >
        </div>
        <el-table
          :data="tokens"
          :height="$tableHeight"
          size="mini"
          style="width: 100%"
          v-loading="tokenLoading"
        >
          <el-table-column prop="tokenName" label="名称" min-width="120" />
          <el-table-column label="授权范围" min-width="180">
            <template slot-scope="scope">
              {{ scopeLabel(scope.row) }}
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
          <el-table-column label="状态" width="80">
            <template slot-scope="scope">
              <el-tag v-if="scope.row.status == 1" type="success" size="mini"
                >正常</el-tag
              >
              <el-tag v-else type="info" size="mini">已吊销</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100">
            <template slot-scope="scope">
              <el-button
                v-if="scope.row.status == 1"
                type="text"
                size="mini"
                @click="revokeToken(scope.row)"
                >吊销</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>
    <el-dialog
      title="修改用户"
      width="40%"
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
      width="46%"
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
            <el-radio :label="1">跟随我的权限</el-radio>
            <el-radio :label="2">指定资源</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="指定资源" v-if="tokenForm.scopeType == 2">
          <el-select
            v-model="tokenForm.resourceIds"
            multiple
            filterable
            style="width: 100%"
            placeholder="只允许该 token 访问选中的资源"
          >
            <el-option
              v-for="resource in resources"
              :key="resource.resourceId"
              :label="resourceLabel(resource)"
              :value="resource.resourceId"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="操作范围">
          <el-checkbox-group v-model="tokenForm.scopeOperates">
            <el-checkbox
              v-for="method in operateOptions"
              :key="method"
              :label="method"
              >{{ method }}</el-checkbox
            >
          </el-checkbox-group>
          <span class="token-tip">不勾选表示不限制操作</span>
        </el-form-item>
        <el-form-item label="有效天数">
          <el-input-number
            v-model="tokenForm.expireDays"
            :min="1"
            :max="365"
            size="mini"
          ></el-input-number>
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
      width="46%"
      :visible.sync="showTokenResult"
      :close-on-click-modal="false"
    >
      <div class="token-result-tip">
        Token 明文只展示这一次，关闭后无法再次查看，请立即保存。
      </div>
      <el-input
        type="textarea"
        :rows="3"
        readonly
        :value="createdToken.token"
      ></el-input>
      <div class="token-result-footer">
        <el-button size="mini" @click="copyToken">复制</el-button>
        <el-button size="mini" type="primary" @click="showTokenResult = false"
          >我已保存</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>
<script>
import userApi from '../../http/User'
import tokenApi from '../../http/ApiToken'
import resourceApi from '../../http/Resource'
export default {
  data() {
    return {
      userForm: {},
      isEdit: false,
      oldName: '',
      updateForm: {},
      showUpdateDialog: false,
      updateRules: {
        oldPassword: [{ required: true, message: '请输入旧密码', trigger: 'blur' }],
        newPassword: [
          { required: true, message: '请输入新密码', trigger: 'blur' },
          { min: 6, message: '密码最少6位', trigger: 'blur' },
        ],
      },
      tokens: [],
      tokenLoading: false,
      tokensLoaded: false,
      resources: [],
      showTokenDialog: false,
      tokenForm: {},
      showTokenResult: false,
      createdToken: {},
      operateOptions: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    }
  },
  computed: {
    logoName() {
      if (!this.userForm || !this.userForm.userName) {
        return ''
      }
      return this.userForm.userName.substring(0, 1)
    },
  },
  methods: {
    handleTabClick(tab) {
      if (tab.label == 'API Token' && !this.tokensLoaded) {
        this.loadTokens()
      }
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
      this.tokenForm = {
        tokenName: '',
        scopeType: 1,
        resourceIds: [],
        scopeOperates: [],
        expireDays: 90,
      }
      if (!this.resources.length) {
        resourceApi.getAllResources().then((res) => {
          this.resources = res.data || []
        })
      }
      this.showTokenDialog = true
    },
    closeTokenDialog() {
      this.showTokenDialog = false
      this.tokenForm = {}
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
          scopeOperates: this.tokenForm.scopeOperates || [],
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
    scopeLabel(token) {
      if (token.scopeType == 2) {
        const names = (token.resourceIds || []).map((resourceId) => {
          const resource = this.resources.find(
            (item) => item.resourceId == resourceId
          )
          return resource ? resource.resourceName : resourceId
        })
        return names.length ? names.join('、') : '指定资源'
      }
      return '跟随我的权限'
    },
    operateLabel(token) {
      const operates = token.scopeOperates || []
      return operates.length ? operates.join('/') : '不限制'
    },
    resourceLabel(resource) {
      const type = resource.resourceType == 2 ? '接口' : '菜单'
      return `[${type}] ${resource.resourceName} (${resource.operate || '*'} ${
        resource.content || ''
      })`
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
            this.$notify.success('修改密码成功')
            this.closeUpdte()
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
    },
    updateNickName() {
      if (this.oldName == this.userForm.nickName) {
        this.isEdit = false
        return
      }
      userApi.updateUser(this.userForm).then((res) => {
        if (res.data) {
          this.$notify.success('修改成功成功')
          this.isEdit = false
        }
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
.title {
  margin: 20px;
}
.form-div {
  margin-left: 40px;
}

.token-header {
  margin: 0 20px 15px 40px;

  .token-tip {
    color: #909399;
    font-size: 12px;
    margin-left: 12px;
  }
}

.token-result-tip {
  color: #e6a23c;
  font-size: 12px;
  margin-bottom: 10px;
}

.token-result-footer {
  margin-top: 15px;
  text-align: right;
}

.logo-text {
  border-radius: 100px;
  height: 100px;
  line-height: 100px;
  width: 100px;
  text-align: center;
  vertical-align: middle;
  font-size: 30px;
  cursor: pointer;
  margin: 10px;
  margin-left: 40px;
  margin-bottom: 20px;
  color: #909399;
  font-weight: 800;
  background-color: #f2f6fc;
}
.edit-name {
  width: 200px;
}

.edit-icon {
  font-size: 15px;
  cursor: pointer;
}
</style>
