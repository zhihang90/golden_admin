<template>
  <div>
    <PageHeader :title="title" :description="description">
      <template #actions>
        <slot name="actions" />
      </template>
    </PageHeader>

    <div v-if="$slots.metrics" class="metric-grid">
      <slot name="metrics" />
    </div>

    <div class="dashboard-body">
      <slot />
    </div>
  </div>
</template>

<script setup>
/**
 * 看板页模板：页头 + 指标卡区 + 内容区（图表、榜单等由页面自定义）。
 */
import PageHeader from '../components/PageHeader.vue'

defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
})
</script>

<style scoped>
.metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--space-md);
  margin-bottom: var(--space-md);
}
.dashboard-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}
</style>
