<template>
  <section v-if="items.length" class="workspace-section">
    <SectionHead :title="title" :tip="tip" compact />
    <div class="backlog-grid">
      <div v-for="item in items" :key="item.label" class="backlog-card" :class="{ 'has-overdue': item.overdue }">
        <div class="backlog-top">
          <strong>{{ item.label }}</strong>
          <span class="backlog-badge" :class="{ danger: item.overdue }">{{ item.overdue ? `逾期 ${item.overdue}` : '正常' }}</span>
        </div>
        <div class="backlog-count">
          <strong>{{ item.count }}</strong>
          <span>待处理</span>
        </div>
        <div class="backlog-track">
          <span :style="{ width: `${percent(item)}%` }"></span>
        </div>
        <div class="backlog-meta">最长等待 <b>{{ item.waitingText }}</b></div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import SectionHead from './SectionHead.vue'

const props = defineProps({
  title: { type: String, default: '员工待办积压' },
  tip: { type: String, default: '按员工汇总待处理、逾期与最长等待，仅用于发现协同堵点' },
  items: { type: Array, default: () => [] },
})

const maxCount = computed(() => Math.max(...props.items.map((item) => Number(item.count) || 0), 1))
function percent(item) {
  return Math.max(4, Math.round((Number(item.count) || 0) / maxCount.value * 100))
}
</script>

<style scoped>
.backlog-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--space-md); }
.backlog-card {
  display: flex;
  flex-direction: column;
  padding: var(--space-lg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.backlog-card.has-overdue { border-color: var(--color-danger); }
.backlog-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); }
.backlog-top strong { color: var(--text-main); font-size: var(--fs-13); }
.backlog-badge { padding: 2px 8px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: 11px; white-space: nowrap; }
.backlog-badge.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.backlog-count { display: flex; align-items: baseline; gap: 6px; margin-top: var(--space-md); }
.backlog-count strong { color: var(--text-main); font-size: 30px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.backlog-count span { color: var(--text-muted); font-size: var(--fs-12); }
.backlog-track { height: 6px; margin-top: var(--space-md); overflow: hidden; border-radius: var(--radius-full); background: var(--bg-muted); }
.backlog-track span { display: block; height: 100%; border-radius: inherit; background: var(--role-accent); }
.has-overdue .backlog-track span { background: var(--color-danger); }
.backlog-meta { margin-top: var(--space-sm); color: var(--text-muted); font-size: 11px; }
.backlog-meta b { color: var(--text-secondary); font-weight: 500; }
@media (max-width: 1180px) {
  .backlog-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .backlog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
