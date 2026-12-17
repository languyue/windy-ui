<template>
  <div class="pool-detail">
    <template v-if="collect">
      <div class="summary">
        <span class="summary-item">
          JVM 线程 <b>{{ collect.jvmThreadCount }}</b>
        </span>
        <span class="summary-item">
          受管池 <b>{{ collect.managedThreadCount }}</b>
        </span>
        <span class="summary-item" title="Tomcat 工作线程、GC、事件循环等，不归池配置管">
          未受管 <b>{{ unmanagedThreadCount }}</b>
        </span>
        <span class="summary-item">
          历史峰值 <b>{{ collect.peakThreadCount }}</b>
        </span>
        <span
          class="summary-item"
          :class="{ 'is-danger': collect.deadlockedThreadCount > 0 }"
        >
          死锁 <b>{{ collect.deadlockedThreadCount }}</b>
        </span>
        <span class="collect-time">{{ collect.collectTime }}</span>
      </div>
      <el-table :data="pools" size="mini" border>
        <el-table-column label="线程池" prop="name" min-width="140"></el-table-column>
        <el-table-column label="状态" width="100">
          <template slot-scope="scope">
            <el-tag :type="stateTagType(scope.row.state)" size="mini" effect="dark">
              {{ scope.row.state }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="线程 当前/core~max" width="150">
          <template slot-scope="scope">
            {{ scope.row.poolSize }} / {{ scope.row.corePoolSize }}~{{ scope.row.maxPoolSize }}
          </template>
        </el-table-column>
        <el-table-column label="活跃" prop="activeCount" width="70"></el-table-column>
        <el-table-column label="空闲" prop="idleCount" width="70"></el-table-column>
        <el-table-column label="排队/容量" width="110">
          <template slot-scope="scope">
            <span :class="queueClass(scope.row)">
              {{ scope.row.queueSize }} / {{ formatCapacity(scope.row.queueCapacity) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column
          label="水位峰值"
          prop="queueWatermark"
          width="90"
        ></el-table-column>
        <el-table-column
          label="已完成"
          prop="completedTaskCount"
          width="90"
        ></el-table-column>
        <el-table-column label="已拒绝" width="80">
          <template slot-scope="scope">
            <span :class="{ 'is-danger': scope.row.rejectedCount > 0 }">
              {{ scope.row.rejectedCount }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="慢任务" width="80">
          <template slot-scope="scope">
            <span :class="{ 'is-warning': scope.row.slowTaskCount > 0 }">
              {{ scope.row.slowTaskCount }}
            </span>
          </template>
        </el-table-column>
        <el-table-column
          label="最大线程"
          prop="largestPoolSize"
          width="90"
        ></el-table-column>
      </el-table>
    </template>
    <div v-else class="empty-tip">该实例未上报线程池指标</div>
  </div>
</template>
<script>
export default {
  name: 'PoolDetail',
  props: {
    collect: {
      type: Object,
      default: null,
    },
  },
  computed: {
    pools() {
      return this.collect && this.collect.pools ? this.collect.pools : []
    },
    // JVM 线程总数减去受管池线程数，就是没有走 WindyThreadPool 的那些
    unmanagedThreadCount() {
      if (!this.collect) {
        return 0
      }
      return (
        (this.collect.jvmThreadCount || 0) - (this.collect.managedThreadCount || 0)
      )
    },
  },
  methods: {
    stateTagType(state) {
      const colors = {
        IDLE: 'info',
        HEALTHY: 'success',
        SATURATED: 'warning',
        REJECTING: 'danger',
      }
      return colors[state] || ''
    },
    formatCapacity(capacity) {
      return capacity === undefined || capacity === null || capacity < 0
        ? '∞'
        : capacity
    },
    queueClass(row) {
      const capacity = row.queueCapacity
      if (!capacity || capacity < 0) {
        return ''
      }
      if (row.queueSize >= capacity) {
        return 'is-danger'
      }
      if (row.queueSize >= capacity * 0.8) {
        return 'is-warning'
      }
      return ''
    },
  },
}
</script>
<style scoped>
.summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--wd-text-2);
}
.summary-item {
  margin-right: 18px;
}
.summary-item b {
  color: var(--wd-text-1);
}
.collect-time {
  margin-left: auto;
  color: var(--wd-text-3);
}
.is-danger {
  color: var(--wd-danger);
  font-weight: 600;
}
.is-warning {
  color: var(--wd-warning);
  font-weight: 600;
}
.empty-tip {
  padding: 16px;
  text-align: center;
  color: var(--wd-text-3);
  font-size: 13px;
}
</style>
