<template>
  <div class="content">
    <div class="background">
      <div class="reset-div">
        <div class="title">修改登录密码</div>
        <div class="tip">
          当前账号密码已被重置，请先修改密码后再继续使用 Windy。
        </div>
        <el-form
          :model="resetForm"
          :rules="resetRules"
          ref="resetForm"
          size="small"
          label-width="80px"
        >
          <el-form-item label="用户">
            {{ userName }}
          </el-form-item>
          <el-form-item label="原密码" prop="oldPassword">
            <el-input
              v-model="resetForm.oldPassword"
              show-password
              autocomplete="off"
              placeholder="请输入当前登录使用的密码"
            ></el-input>
          </el-form-item>
          <el-form-item label="新密码" prop="newPassword">
            <el-input
              v-model="resetForm.newPassword"
              show-password
              autocomplete="off"
              placeholder="至少 6 位"
            ></el-input>
          </el-form-item>
          <el-form-item label="确认密码" prop="confirmPassword">
            <el-input
              v-model="resetForm.confirmPassword"
              show-password
              autocomplete="off"
              placeholder="再次输入新密码"
            ></el-input>
          </el-form-item>
        </el-form>
        <el-button
          class="reset-btn"
          type="primary"
          :loading="isLoading"
          @click="submit"
          >确认修改</el-button
        >
      </div>
    </div>
  </div>
</template>
<script>
import cookies from 'js-cookie'
import userApi from '../../http/User'
export default {
  data() {
    const validateConfirm = (rule, value, callback) => {
      if (value !== this.resetForm.newPassword) {
        callback(new Error('两次输入的新密码不一致'))
        return
      }
      callback()
    }
    return {
      userForm: {},
      userName: '',
      isLoading: false,
      resetForm: {},
      resetRules: {
        oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
        newPassword: [
          { required: true, message: '请输入新密码', trigger: 'blur' },
          { min: 6, message: '密码最少6位', trigger: 'blur' },
        ],
        confirmPassword: [
          { required: true, message: '请再次输入新密码', trigger: 'blur' },
          { validator: validateConfirm, trigger: 'blur' },
        ],
      },
    }
  },
  methods: {
    getUserInfo() {
      userApi.getUserDetail().then((res) => {
        this.userForm = res.data || {}
        this.userName = this.userForm.userName
      })
    },
    submit() {
      this.$refs.resetForm.validate((valid) => {
        if (!valid) {
          return false
        }
        this.isLoading = true
        userApi
          .updatePassword({
            userId: this.userForm.userId,
            oldPassword: this.resetForm.oldPassword,
            newPassword: this.resetForm.newPassword,
          })
          .then((res) => {
            this.isLoading = false
            if (!res.data) {
              this.$notify.error('修改密码失败')
              return
            }
            // 后端会吊销当前会话，改完密码必须重新登录
            cookies.remove('token')
            this.$notify.success('修改密码成功，请使用新密码重新登录')
            this.$router.replace('/login')
          })
          .catch(() => {
            this.isLoading = false
          })
      })
    },
  },
  created() {
    this.getUserInfo()
  },
}
</script>
<style lang="less" scoped>
.content {
  .reset-div {
    position: absolute;
    top: 20%;
    left: 50%;
    transform: translateX(-50%);
    width: 460px;
    padding: 30px 40px;
    border-radius: 20px;
    background-color: #fff;

    .title {
      font-size: 18px;
      font-weight: 600;
      text-align: center;
      margin-bottom: 16px;
    }

    .tip {
      color: #909399;
      font-size: 12px;
      line-height: 20px;
      margin-bottom: 20px;
    }

    .reset-btn {
      width: 100%;
    }
  }

  .background {
    position: relative;
    width: 100%;
    height: 100vh;
    overflow: hidden;
    background-image: url('../../assets/background.jpeg');
    background-size: cover;
    background-repeat: no-repeat;
    background-position: center;
    background-color: #d8dae3;
  }
}
</style>
