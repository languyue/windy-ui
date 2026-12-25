<template>
  <section class="access-panel">
    <div class="access-panel__head">
      <div>
        <h3 class="access-panel__title">API 令牌治理</h3>
        <p class="access-panel__sub">
          查询全员 API Token 并吊销可疑或失效令牌，正在使用中的令牌需先吊销后再删除记录；本页仅允许 Web 会话访问，API Token 无法访问
        </p>
      </div>
      <div class="api-token-toolbar">
        <el-input
          v-model="keyword"
          class="api-token-toolbar__search"
          size="mini"
          clearable
          prefix-icon="el-icon-search"
          placeholder="按用户ID筛选"
          @keyup.enter.native="loadTokens"
          @clear="loadTokens"
        ></el-input>
        <el-button size="mini" icon="el-icon-search" @click="loadTokens"
          >查询</el-button
        >
        <el-button size="mini" icon="el-icon-refresh" @click="loadTokens"
          >刷新</el-button
        >
      </div>
    </div>
    <div class="access-panel__body">
      <el-table
        class="access-table"
        :data="tokens"
        size="mini"
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column label="归属用户" min-width="170">
          <template slot-scope="scope">
            <div class="access-cell">
              <span class="access-cell__avatar">{{ userInitial(scope.row) }}</span>
              <div class="access-cell__main">
                <span class="access-cell__name">{{
                  scope.row.userName || scope.row.userId || '-'
                }}</span>
                <span class="access-cell__id">{{ scope.row.userId }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="tokenName" label="令牌名称" min-width="130" />
        <el-table-column label="授权范围" min-width="130">
          <template slot-scope="scope">
            <span v-if="scope.row.scopeType == 2" class="api-token-scope">
              指定资源 {{ (scope.row.resourceIds || []).length }} 项
            </span>
            <span v-else class="api-token-scope is-all">跟随用户权限</span>
          </template>
        </el-table-column>
        <el-table-column label="允许方法" min-width="120">
          <template slot-scope="scope">
            <span class="api-token-method">{{ operateLabel(scope.row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="过期时间" min-width="150">
          <template slot-scope="scope">
            {{ formatTime(scope.row.expireTime) }}
          </template>
        </el-table-column>
        <el-table-column label="最近使用" min-width="150">
          <template slot-scope="scope">
            {{ formatTime(scope.row.lastUsedTime) }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template slot-scope="scope">
            <span class="user-badge" :class="statusClass(scope.row)">
              {{ statusLabel(scope.row) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80">
          <template slot-scope="scope">
            <el-button
              v-if="scope.row.status == 1"
              type="text"
              size="mini"
              class="access-danger-btn"
              @click="revokeToken(scope.row)"
              >吊销</el-button
            >
            <el-button
              v-else
              type="text"
              size="mini"
              class="access-danger-btn"
              @click="deleteToken(scope.row)"
              >删除</el-button
            >
          </template>
        </el-table-column>
        <template slot="empty">
          <div class="access-empty">
            <span class="access-empty__icon"><i class="el-icon-key"></i></span>
            <p class="access-empty__title">暂无 API 令牌</p>
            <p class="access-empty__desc">
              用户创建 API Token 后会展示在这里
            </p>
          </div>
        </template>
      </el-table>
    </div>
  </section>
</template>
<script>
import tokenApi from '../../http/ApiToken'
export default {
  data() {
    return {
      tokens: [],
      loading: false,
      keyword: '',
    }
  },
  created() {
    this.loadTokens()
  },
  methods: {
    loadTokens() {
      this.loading = true
      tokenApi
        .getAllTokens((this.keyword || '').trim())
        .then((res) => {
          this.tokens = res.data || []
          this.loading = false
        })
        .catch(() => {
          this.loading = false
        })
    },
    revokeToken(token) {
      this.$confirm(
        `吊销后「${token.userName || token.userId}」使用该 Token 的调用会立即失败，是否继续？`,
        '吊销 API Token',
        { type: 'warning' }
      )
        .then(() => {
          tokenApi.adminRevokeToken(token.tokenId).then(() => {
            this.$notify.success('已吊销')
            this.loadTokens()
          })
        })
        .catch(() => {})
    },
    deleteToken(token) {
      if (token.status == 1) {
        this.$notify.warning('正在使用中的令牌不能直接删除，请先吊销')
        return
      }
      this.$confirm(
        `删除后「${token.userName || token.userId}」的令牌记录将无法恢复，是否继续？`,
        '删除 API Token 记录',
        { type: 'warning' }
      )
        .then(() => {
          tokenApi.adminDeleteToken(token.tokenId).then(() => {
            this.$notify.success('已删除')
            this.loadTokens()
          })
        })
        .catch(() => {})
    },
    userInitial(token) {
      const name = token.userName || token.userId || '?'
      return String(name).substring(0, 1)
    },
    operateLabel(token) {
      const operates = token.scopeOperates || []
      return operates.length ? operates.join('/') : '不限制'
    },
    isExpired(token) {
      return (
        token.status == 1 &&
        token.expireTime &&
        token.expireTime < Date.now()
      )
    },
    statusLabel(token) {
      if (token.status != 1) return '已吊销'
      if (this.isExpired(token)) return '已过期'
      return '正常'
    },
    statusClass(token) {
      if (token.status != 1) return 'is-disabled'
      if (this.isExpired(token)) return 'is-pending'
      return 'is-active'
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
  },
}
</script>
<style lang="less" scoped>
.api-token-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.api-token-toolbar__search {
  width: 190px;
}

.api-token-scope {
  font-size: 12.5px;
  color: var(--wd-text-2);

  &.is-all {
    color: var(--wd-brand-hover);
  }
}

.api-token-method {
  font-family: var(--wd-font-mono);
  font-size: 12px;
  color: var(--wd-text-2);
}
</style>
