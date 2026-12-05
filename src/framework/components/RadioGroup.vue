<template>
  <div class="radio-group">
    <label
      v-for="option in normalizedOptions"
      :key="option.value"
      class="radio-chip"
      :class="{ active: modelValue === option.value, disabled }"
    >
      <input
        type="radio"
        :checked="modelValue === option.value"
        :disabled="disabled"
        @change="$emit('update:modelValue', option.value)"
      />
      <span class="radio-dot"></span>{{ option.label }}
    </label>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: { type: [String, Number, Boolean], default: '' },
  options: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false },
})

defineEmits(['update:modelValue'])

const normalizedOptions = computed(() =>
  props.options.map((option) =>
    option && typeof option === 'object'
      ? { label: option.label ?? option.value, value: option.value }
      : { label: String(option), value: option },
  ),
)
</script>

<style scoped>
.radio-group { display: flex; flex-wrap: wrap; gap: var(--space-md); }
.radio-chip { display: inline-flex; align-items: center; gap: var(--space-xs); height: 32px; padding: 0 var(--space-md); border: 1px solid var(--border-color); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); cursor: pointer; }
.radio-chip input { display: none; }
.radio-dot { width: 14px; height: 14px; border: 1px solid var(--border-color); border-radius: 50%; }
.radio-chip.active { border-color: var(--color-primary); color: var(--color-primary); background: var(--color-primary-soft); }
.radio-chip.active .radio-dot { border: 4px solid var(--color-primary); }
.radio-chip.disabled { opacity: 0.6; cursor: not-allowed; }
</style>
