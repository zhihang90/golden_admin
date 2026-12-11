<template>
  <span class="inline-number">
    <input
      v-if="editing"
      ref="inputRef"
      v-model="draft"
      class="inline-input"
      type="number"
      :min="min"
      :step="step"
      @keydown.enter.prevent="commit"
      @keydown.esc.prevent="cancel"
      @blur="commit"
    />
    <button v-else class="inline-display" type="button" :disabled="disabled" :title="disabled ? '' : '点击修改'" @click="start">
      <span>{{ text }}</span>
      <span v-if="suffix" class="inline-suffix">{{ suffix }}</span>
      <Pencil v-if="!disabled" :size="12" class="inline-pencil" />
    </button>
  </span>
</template>

<script setup>
import { nextTick, ref } from 'vue'
import { Pencil } from 'lucide-vue-next'

const props = defineProps({
  value: { type: [Number, String], default: 0 },
  text: { type: String, default: '' },
  suffix: { type: String, default: '' },
  min: { type: Number, default: 0 },
  step: { type: Number, default: 0.01 },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['save'])

const editing = ref(false)
const draft = ref('')
const inputRef = ref(null)

async function start() {
  if (props.disabled) return
  draft.value = String(Number(props.value) || 0)
  editing.value = true
  await nextTick()
  inputRef.value?.select()
}
function cancel() {
  editing.value = false
}
function commit() {
  if (!editing.value) return
  editing.value = false
  const next = Number(draft.value)
  if (!Number.isFinite(next) || next < props.min) return
  if (next === Number(props.value)) return
  emit('save', next)
}
</script>

<style scoped>
.inline-number { display: inline-flex; align-items: center; min-width: 0; }
.inline-display {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 4px;
  border: 1px dashed transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.inline-display:hover:not(:disabled) {
  border-color: var(--border-color);
  background: var(--bg-muted);
}
.inline-display:disabled { cursor: default; }
.inline-suffix { color: var(--text-muted); font-size: var(--fs-12); }
.inline-pencil { color: var(--text-muted); opacity: 0; transition: opacity 0.15s; }
.inline-display:hover .inline-pencil { opacity: 1; }
.inline-input {
  width: 76px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-sm);
  background: var(--bg-card);
  color: var(--text-main);
  font: inherit;
  outline: none;
  box-shadow: 0 0 0 2px var(--color-primary-soft);
}
</style>
