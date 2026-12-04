<template>
  <div class="tabs-bar status-tabs">
    <button
      v-for="tab in tabs"
      :key="tab.value"
      class="tabs-item"
      :class="{ active: modelValue === tab.value }"
      type="button"
      @click="select(tab.value)"
    >
      {{ tab.label }}<span v-if="showCount" class="tab-count">{{ tab.count || 0 }}</span>
    </button>
  </div>
</template>

<script setup>
const props = defineProps({
  tabs: { type: Array, default: () => [] },
  modelValue: { type: String, default: '' },
  showCount: { type: Boolean, default: true },
})
const emit = defineEmits(['update:modelValue', 'change'])

function select(value) {
  if (props.modelValue === value) return
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  margin-left: var(--space-xs);
  padding: 0 5px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  color: var(--text-muted);
  font-size: var(--fs-12);
  font-weight: 400;
}
.tabs-item.active .tab-count {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}
</style>
