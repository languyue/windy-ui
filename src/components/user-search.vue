<template>
  <div class="user-content">
    <div
      v-if="!selectList || selectList.length < 1"
      class="show-user-div"
      @click="showUserDialog"
    >
      <div class="user-add-icon">
        <i class="el-icon-user-solid" />
      </div>
      <span>选择用户</span>
    </div>
    <div v-else>
      <div
        class="show-select-user"
        v-for="(item, index) in selectList"
        :key="index"
      >
        <i
          v-if="!disable"
          class="close-icon el-icon-circle-close"
          @click="clearUser(index, item)"
        />
        <div class="user-select-icon">{{ item.name.substring(0, 1) }}</div>
        <span>{{ item.name }}</span>
      </div>
    </div>

    <el-dialog
      title="选择用户"
      :visible.sync="userDialogVisiable"
      append-to-body
      @close="closeDialog"
    >
      <el-autocomplete
        v-model="selectedUser"
        size="mini"
        prefix-icon="el-icon-search"
        :fetch-suggestions="querySearchAsync"
        placeholder="请输入用户名称搜索"
        @select="handleSelect"
      ></el-autocomplete>
      <el-row>
        <el-col :span="12">
          <el-tree
            :data="treeData"
            @node-click="handleNodeClick"
            node-key="userId"
            default-expand-all
            :expand-on-click-node="false"
          >
            <span class="custom-tree-node" slot-scope="{ data }">
              <i v-if="data.isGroup" class="el-icon-office-building" />
              <i v-else class="el-icon-user" /> <span>{{ data.name }}</span>
            </span>
          </el-tree>
        </el-col>
        <el-col :span="12">
          <div>已选中用户列表({{ selectList.length }}):</div>
          <ul class="list-item">
            <li class="item" v-for="(item, index) in selectList" :key="index">
              <div class="user-select-icon">
                {{ item.name.substring(0, 1) }}
              </div>
              <span>{{ item.name }}</span>
              <i
                class="el-icon-delete delete-icon"
                @click="deleteSelectUser(index)"
              />
            </li>
          </ul>
        </el-col>
      </el-row>
      <div slot="footer">
        <el-button type="primary" @click="confirm" size="mini"> 确定</el-button>
        <el-button type="info" size="mini" @click="closeDialog">
          取消</el-button
        >
      </div>
    </el-dialog>
  </div>
</template>
<script>
import userApi from '../http/User'
import groupApi from '../http/Group'
export default {
  props: {
    disable: {
      type: Boolean,
      default: false,
    },
    users: {
      type: Array,
      default() {
        return []
      },
    },
    single: {
      type: Boolean,
      default: false,
    },
  },
  watch: {
    single: {
      immediate: true,
      handler(val) {
        this.isSingle = val
      },
    },
    users: {
      immediate: true,
      handler(val) {
        if (val) {
          this.selectList = val
        }
      },
    },
  },
  data() {
    return {
      selectedUser: '',
      userDialogVisiable: false,
      treeData: [],
      selectList: [],
      isSingle: false,
    }
  },
  methods: {
    deleteSelectUser(index) {
      this.selectList.splice(index, 1)
    },
    confirm() {
      this.$emit('chooseUser', JSON.parse(JSON.stringify(this.selectList)))
      this.closeDialog()
    },
    closeDialog() {
      this.userDialogVisiable = false
    },
    handleNodeClick(data) {
      if (data.isGroup) {
        return
      }
      this.addSelectUser(data)
    },
    addSelectUser(item) {
      if (this.isSingle) {
        this.selectList = []
        this.selectList.push(item)
        return
      }
      this.selectList.push(item)
    },
    showUserDialog() {
      if (this.disable) {
        return
      }
      this.userDialogVisiable = true
      this.getGroupUserTree()
    },
    getGroupUserTree() {
      groupApi.getGroupUserTree().then((res) => {
        this.treeData = res.data
      })
    },
    querySearchAsync(queryString, cb) {
      userApi.queryUserByName(queryString).then((res) => {
        let array = []
        res.data.forEach((e) => {
          e.value = e.userName + '-' + e.nickName
          array.push(e)
        })
        cb(array)
      })
    },
    handleSelect(item) {
      this.addSelectUser({
        userId: item.userId,
        name: item.nickName ? item.nickName : item.userName,
      })
      this.selectedUser = ''
    },
    clearUser(index, item) {
      this.selectList.splice(index, 1)
      this.$emit('clearUser', item)
    },
  },
  created() {
    this.selectList = this.users
    this.isSingle = this.single
  },
}
</script>
<style lang="less" scoped>
/* 选人控件：所有颜色走令牌，跟随暗色主题 */
.user-content {
  width: 100%;
}
.show-user-div {
  display: flex;
  align-items: center;
  gap: var(--wd-s2);
  height: 32px;
  padding: 0 10px;
  border: 1px dashed var(--wd-border-strong);
  border-radius: var(--wd-radius-xs);
  color: var(--wd-text-3);
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;

  .user-add-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--wd-brand-soft);
    color: var(--wd-brand-hover);
    font-size: 12px;
  }

  span {
    font-size: 12.5px;
  }

  &:hover {
    border-color: var(--wd-brand);
    color: var(--wd-brand-hover);
  }
}

.show-select-user {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 3px 10px 3px 4px;
  border: 1px solid var(--wd-border-strong);
  border-radius: 999px;
  background: var(--wd-surface-2);
  cursor: pointer;

  .user-select-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
    color: #fff;
    font-size: 11px;
  }

  span {
    overflow: hidden;
    font-size: 12.5px;
    color: var(--wd-text-1);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .close-icon {
    display: none; /* 默认不显示子元素 */
    position: absolute;
    top: -6px;
    right: -6px;
    color: var(--wd-text-3);
    background: var(--wd-surface);
    border-radius: 50%;
    font-size: 14px;
  }

  &:hover {
    border-color: var(--wd-brand);
    background: var(--wd-surface-3);
  }

  &:hover .close-icon {
    display: block;
  }

  .close-icon:hover {
    color: var(--wd-danger);
  }
}
.list-item {
  list-style: none;
  padding: 0;

  .item {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    position: relative;
    width: 200px;
    padding: 5px 8px;
    border-radius: var(--wd-radius-xs);

    .user-select-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--wd-brand), var(--wd-brand-cyan));
      color: #fff;
      font-size: 11px;
    }

    span {
      font-size: 13px;
      color: var(--wd-text-1);
    }

    .delete-icon {
      display: none;
      position: absolute;
      top: 50%;
      right: 12px;
      color: var(--wd-danger);
      transform: translateY(-50%);
    }

    &:hover {
      background: var(--wd-surface-3);
    }

    &:hover .delete-icon {
      display: block;
    }
  }
}
</style>
