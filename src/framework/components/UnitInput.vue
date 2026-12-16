<template>
  <span class="unit-input" :class="{ 'is-disabled': disabled }">
    <input
      :value="modelValue"
      :type="type"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      :readonly="readonly"
      :placeholder="placeholder"
      class="form-control unit-input-control"
      @input="onInput"
      @blur="$emit('blur', $event)"
      @focus="$emit('focus', $event)"
      @keydown.enter="$emit('enter', $event)"    />
    <span v-if="unit" class="unit-input-suffix">{{ unit }}</span>
  </span>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: [Number, String], default: '' },
  unit: { type: String, default: '' },
  type: { type: String, default: 'number' },
  min: { type: [Number, String], default: null },
  max: { type: [Number, String], default: null },
  step: { type: [Number, String], default: 'any' },
  disabled: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  placeholder: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'blur', 'focus', 'enter', 'input'])

/** 数字类型回传数字或空字符串，文本类型原样回传，与项目现有表单控件的取值习惯保持一致 */
function onInput(event) {
  const raw = event.target.value
  emit('input', event)
  if (props.type !== 'number') { emit('update:modelValue', raw); return }
  emit('update:modelValue', raw === '' ? '' : Number(raw))
}
</script>

<style scoped>
.unit-input {
  position: relative;
  display: block;
  width: 100%;
}
.unit-input-control {
  width: 100%;
  padding-right: 46px;
}
.unit-input-suffix {
  position: absolute;
  top: 50%;
  right: 10px;
  transform: translateY(-50%);
  color: var(--text-muted);
  font-size: var(--fs-12);
  line-height: 1;
  pointer-events: none;
}
.unit-input.is-disabled .unit-input-suffix { color: var(--text-disabled, var(--text-muted)); }
</style>
