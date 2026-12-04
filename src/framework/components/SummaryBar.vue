<template>
  <div v-if="items.length" class="summary-bar">
    <div v-for="item in items" :key="item.label" class="summary-item" :class="item.tone">
      <span class="summary-label">
        {{ item.label }}
        <span v-if="item.tip" class="summary-tip" tabindex="0" :aria-label="item.tip">i<span class="summary-tip-text">{{ item.tip }}</span></span>
      </span>
      <strong class="summary-value">{{ item.value }}</strong>
    </div>
  </div>
</template>

<script setup>
/**
 * 列表页顶部统计条：单行卡片，指标名与数值同行，说明文案以「i」提示悬浮展示。
 * items: [{ label, value, tip?, tone?: 'warning' | 'danger' }]
 */
defineProps({
  items: { type: Array, default: () => [] },
})
</script>

<style scoped>
.summary-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm) 0;
  margin-bottom: var(--space-md);
  padding: var(--space-sm) var(--content-gutter);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.summary-item {
  display: flex;
  align-items: baseline;
  gap: var(--space-sm);
  padding: 0 var(--space-xl);
  border-left: 1px solid var(--border-light);
}
.summary-item:first-child {
  padding-left: 0;
  border-left: none;
}
.summary-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  white-space: nowrap;
}
.summary-value {
  color: var(--text-main);
  font-size: var(--fs-20);
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.summary-item.warning .summary-value { color: var(--color-warning); }
.summary-item.danger .summary-value { color: var(--color-danger); }
.summary-tip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--text-muted);
  font-size: 10px;
  font-style: normal;
  line-height: 1;
  cursor: help;
  flex: 0 0 auto;
}
.summary-tip-text {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  z-index: 10;
  width: max-content;
  max-width: 240px;
  padding: 5px 8px;
  border-radius: var(--radius-sm);
  background: var(--text-main);
  color: var(--bg-card);
  font-size: var(--fs-12);
  line-height: 1.5;
  white-space: normal;
  transform: translateX(-50%);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.15s ease;
}
.summary-tip:hover .summary-tip-text,
.summary-tip:focus .summary-tip-text {
  opacity: 1;
  visibility: visible;
}
@media (max-width: 900px) {
  .summary-item { padding: 0 var(--space-md); }
  .summary-item:nth-child(2) { border-left: none; }
}
</style>
