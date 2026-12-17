<template>
  <div class="metric-grid" :style="{ '--metric-cols': columns }">
    <div v-for="item in items" :key="item.key" class="metric-item">
      <span class="metric-label">{{ item.label }}</span>
      <div class="metric-figure">
        <strong>{{ item.value }}</strong>
        <span>{{ item.unit }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  items: { type: Array, default: () => [] },
  columns: { type: Number, default: 3 },
})
</script>

<style scoped>
.metric-grid {
  display: grid;
  grid-template-columns: repeat(var(--metric-cols, 3), minmax(0, 1fr));
  gap: var(--space-sm);
}
.metric-item {
  min-width: 0;
  padding: 14px 12px;
  border-radius: var(--radius-md);
  background: var(--bg-muted);
  text-align: center;
}
.metric-label {
  display: block;
  color: var(--text-muted);
  font-size: var(--fs-12);
  line-height: 1.5;
}
.metric-figure {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 4px;
  margin-top: var(--space-xs);
  white-space: nowrap;
}
.metric-figure strong {
  color: var(--text-main);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.metric-figure span {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
@media (max-width: 760px) {
  .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
