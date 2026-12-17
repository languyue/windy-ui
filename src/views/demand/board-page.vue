<template>
  <div class="board-page">
    <iteration
      :space="spaceId"
      :initial-iteration="iterationId"
      :standalone="true"
      :initial-card-type="cardType"
    />
  </div>
</template>
<script>
import iteration from './iteration.vue'
export default {
  name: 'BoardPage',
  components: { iteration },
  computed: {
    spaceId() {
      const id = this.$route.params.spaceId
      return !id || id === '-' ? '' : id
    },
    iterationId() {
      return this.$route.params.iterationId || ''
    },
    cardType() {
      return this.$route.query.type === 'bug' ? 'bug' : 'demand'
    },
  },
}
</script>
<style lang="less" scoped>
.board-page {
  height: 100vh;
  overflow: hidden;
  background: var(--wd-bg);
  color: var(--wd-text-1);
}
</style>
