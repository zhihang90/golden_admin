<template>
  <section class="workspace-section todo-section">
    <SectionHead :title="title" :tip="tip">
      <div class="todo-summary">
        <span>待处理 <strong>{{ summary.total }}</strong> 项</span>
      </div>
    </SectionHead>

    <div class="todo-grid">
      <button
        v-for="item in items"
        :key="item.key"
        class="todo-card"
        :class="{ 'is-zero': !item.count && !loading }"
        type="button"
        @click="$emit('open', item)"
      >
        <div class="todo-main">
          <strong class="todo-count">{{ item.countText }}</strong>
          <span class="todo-unit">项</span>
        </div>
        <span class="todo-label">{{ item.label }}</span>
        <span v-if="item.viewOnly" class="todo-tag">仅查看</span>
        <span class="todo-arrow" aria-hidden="true">›</span>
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
  summary: { type: Object, default: () => ({ total: 0 }) },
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
.todo-summary { color: var(--text-muted); font-size: var(--fs-12); }
.todo-summary strong { margin: 0 2px 0 4px; color: var(--text-main); font-variant-numeric: tabular-nums; }
.todo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: var(--space-sm); }
.todo-card {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-height: 60px;
  padding: 10px var(--space-md);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.todo-card:hover { border-color: var(--role-accent); background: var(--bg-sidebar-hover); }
.todo-main { display: flex; flex: 0 0 auto; align-items: baseline; gap: 2px; min-width: 42px; }
.todo-count { color: var(--role-accent); font-size: var(--fs-20); font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
.todo-card.is-zero .todo-count { color: var(--text-muted); }
.todo-unit { color: var(--text-muted); font-size: var(--fs-12); }
.todo-label { flex: 1; min-width: 0; color: var(--text-main); font-size: var(--fs-13); line-height: 1.4; }
.todo-tag { flex: 0 0 auto; padding: 1px 6px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.todo-arrow { flex: 0 0 auto; color: var(--text-muted); font-size: var(--fs-16); line-height: 1; opacity: 0; transition: opacity 0.15s; }
.todo-card:hover .todo-arrow { opacity: 1; }
</style>