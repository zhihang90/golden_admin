<template>
  <section class="workspace-section">
    <div class="metric-strip">
      <div v-for="item in items" :key="item.key" class="metric-item">
        <span class="metric-label">{{ item.label }}</span>
        <div class="metric-figure">
          <strong>{{ item.value }}</strong>
          <span>{{ item.unit }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  items: { type: Array, default: () => [] },
})
</script>

<style scoped>
.metric-strip {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}
.metric-item { padding: var(--space-lg); border-left: 1px solid var(--border-light); text-align: center; }
.metric-item:first-child { border-left: 0; }
.metric-label { display: block; color: var(--text-muted); font-size: var(--fs-12); }
.metric-figure { display: flex; align-items: baseline; justify-content: center; gap: 4px; margin-top: var(--space-xs); }
.metric-figure strong { color: var(--text-main); font-size: 26px; font-weight: 600; line-height: 1.2; font-variant-numeric: tabular-nums; }
.metric-figure span { color: var(--text-muted); font-size: var(--fs-12); }
@media (max-width: 1180px) {
  .metric-strip { grid-auto-flow: row; grid-auto-columns: auto; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .metric-item:nth-child(3n + 1) { border-left: 0; }
  .metric-item:nth-child(n + 4) { border-top: 1px solid var(--border-light); }
}
@media (max-width: 760px) {
  .metric-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .metric-item:nth-child(3n + 1) { border-left: 1px solid var(--border-light); }
  .metric-item:nth-child(odd) { border-left: 0; }
}
</style>
