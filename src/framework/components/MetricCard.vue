<template>
  <div class="metric-card">
    <div class="metric-top">
      <span class="metric-label">{{ label }}</span>
      <slot name="extra" />
    </div>
    <div class="metric-value">
      <span class="metric-num">{{ value }}</span>
      <span v-if="unit" class="metric-unit" :class="`align-${unitAlign}`">{{ unitDisplay }}</span>
    </div>
    <div v-if="trend !== null || hint" class="metric-foot">
      <span v-if="trend !== null" class="metric-trend" :class="trend >= 0 ? 'up' : 'down'">
        {{ trend >= 0 ? '+' : '' }}{{ trend }}%
      </span>
      <span v-if="hint" class="metric-hint">{{ hint }}</span>
    </div>
    <slot />
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '-' },
  unit: { type: String, default: '' },
  /** 可选：强制指定单位对齐方式；'tight' 紧贴数字、'space' 加空格、'auto' 按字符自动判断 */
  unitAlign: { type: String, default: 'auto' },
  trend: { type: Number, default: null },
  hint: { type: String, default: '' },
})

// 货币符号 / % 紧贴数字；中文单位（单/元/笔/小时/天/条/人/次/单）加空格
const unitAlignResolved = computed(() => {
  if (props.unitAlign !== 'auto') return props.unitAlign
  const u = props.unit || ''
  if (/^[¥$€£%]/.test(u)) return 'tight'
  return 'space'
})
const unitDisplay = computed(() =>
  unitAlignResolved.value === 'space' ? ` ${props.unit}` : props.unit
)
</script>

<style scoped>
.metric-card {
  padding: var(--space-xl);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.metric-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}
.metric-label {
  font-size: var(--fs-13);
  color: var(--text-muted);
}
.metric-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: var(--space-md);
}
.metric-num {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}
.metric-unit {
  font-size: var(--fs-13);
  color: var(--text-muted);
}
.metric-unit.align-tight {
  margin-left: 0;
}
.metric-foot {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-top: var(--space-sm);
  font-size: var(--fs-12);
}
.metric-trend {
  font-weight: 500;
}
.metric-trend.up {
  color: var(--color-success);
}
.metric-trend.down {
  color: var(--color-danger);
}
.metric-hint {
  color: var(--text-muted);
}
</style>
