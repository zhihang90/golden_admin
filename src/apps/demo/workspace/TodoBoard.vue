<template>
  <section class="workspace-section todo-section">
    <SectionHead :title="title" :tip="tip">
      <div class="todo-summary">
        <span>待处理 <strong>{{ summary.total }}</strong></span>
        <span :class="{ danger: summary.overdue }">逾期 <strong>{{ summary.overdue }}</strong></span>
        <span>最长等待 <strong>{{ summary.longest }}</strong></span>
      </div>
    </SectionHead>

    <div class="todo-grid">
      <button
        v-for="item in items"
        :key="item.key"
        class="todo-card"
        :class="{ 'is-zero': !item.count && !loading, 'has-overdue': item.overdue }"
        type="button"
        @click="$emit('open', item)"
      >
        <div class="todo-main">
          <strong class="todo-count">{{ item.countText }}</strong>
          <span class="todo-unit">项</span>
        </div>
        <strong class="todo-label">{{ item.label }}</strong>
        <div class="todo-meta">
          <span :class="{ danger: item.overdue }">逾期 {{ item.overdue }} 项</span>
          <span>最长 {{ item.waitingText }}</span>
        </div>
      </button>
    </div>
  </section>
</template>

<script setup>
import SectionHead from './SectionHead.vue'

defineProps({
  title: { type: String, default: '我的待办' },
  tip: { type: String, default: '只展示当前角色需要处理的事项，点击卡片进入对应筛选视图' },
  items: { type: Array, default: () => [] },
  summary: { type: Object, default: () => ({ total: 0, overdue: 0, longest: '—' }) },
  loading: { type: Boolean, default: false },
})
defineEmits(['open'])
</script>

<style scoped>
.todo-section {
  margin-top: 0;
  min-width: 0;
  padding: var(--space-lg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.todo-summary { display: flex; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.todo-summary strong { margin-left: 4px; color: var(--text-main); font-variant-numeric: tabular-nums; }
.danger { color: var(--color-danger) !important; }
.todo-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md); }
.todo-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-height: 148px;
  padding: var(--space-lg);
  overflow: hidden;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  text-align: left;
  cursor: pointer;
  transition: transform 0.18s, border-color 0.18s;
}
.todo-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 3px;
  background: var(--role-accent);
}
.todo-card:hover { transform: translateY(-2px); border-color: var(--role-accent); }
.todo-card.is-zero::before { background: var(--border-light); }
.todo-card.has-overdue { border-color: var(--color-danger); }
.todo-main { display: flex; align-items: baseline; gap: var(--space-xs); margin-top: 2px; }
.todo-count { color: var(--role-accent); font-size: 32px; line-height: 1; font-variant-numeric: tabular-nums; }
.is-zero .todo-count { color: var(--text-muted); }
.todo-unit { color: var(--text-muted); font-size: var(--fs-12); }
.todo-label { margin-top: var(--space-sm); color: var(--text-main); font-size: var(--fs-14); }
.todo-meta { display: flex; gap: var(--space-md); margin-top: auto; padding-top: var(--space-md); color: var(--text-muted); font-size: var(--fs-12); }
@media (max-width: 1180px) {
  .todo-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .todo-grid { grid-template-columns: 1fr; }
  .todo-summary { flex-wrap: wrap; }
}
</style>
