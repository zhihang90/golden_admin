<template>
  <div class="query-card">
    <div class="query-form">
      <div class="qf-fields">
        <div
          v-for="field in visibleFields"
          :key="field.key"
          class="qf-item"
          :class="{ 'is-range': field.type === 'dateRange' }"
        >
        <label class="qf-label">{{ field.label }}</label>
        <div class="qf-control">
          <ProSelect
            v-if="field.type === 'select'"
            v-model="model[field.key]"
            class="form-control"
            :disabled="loading"
          >
            <option value="">{{ field.placeholder || '全部' }}</option>
            <option v-for="option in field.options || []" :key="option.value" :value="option.value" :data-depth="option.depth || 0">
              {{ option.label }}
            </option>
          </ProSelect>

          <div v-else-if="field.type === 'dateRange'" class="qf-range">
            <input v-model="model[field.key][0]" type="date" class="form-control" :disabled="loading" />
            <span class="range-sep">~</span>
            <input v-model="model[field.key][1]" type="date" class="form-control" :disabled="loading" />
          </div>

          <input
            v-else-if="field.type === 'date'"
            v-model="model[field.key]"
            type="date"
            class="form-control"
            :disabled="loading"
          />

          <input
            v-else-if="field.type === 'number'"
            v-model="model[field.key]"
            type="number"
            class="form-control"
            :placeholder="field.placeholder || `请输入${field.label}`"
            :disabled="loading"
          />

          <input
            v-else
            v-model="model[field.key]"
            type="text"
            class="form-control"
            :placeholder="field.placeholder || `请输入${field.label}`"
            :disabled="loading"
            @keyup.enter="submit"
          />
        </div>
      </div>
    </div>

    <div class="qf-actions">
      <button class="btn btn-primary" type="button" :disabled="loading" @click="submit">查询</button>
      <button class="btn" type="button" :disabled="loading" @click="reset">重置</button>
      <button
        v-if="collapsible && fields.length > primaryCount"
        class="btn btn-text"
        type="button"
        @click="expanded = !expanded"
      >{{ expanded ? '收起' : '更多筛选' }}</button>
    </div>
  </div>

    <div v-if="expanded && $slots.more" class="query-more">
      <slot name="more" />
    </div>
  </div>
</template>

<script setup>
/**
 * 查询筛选区。fields 定义：
 * { key, label, type: 'input'|'select'|'date'|'dateRange'|'number', placeholder, options, width, default }
 * 收起时只展示前 primaryCount 个字段，其余折叠在「更多筛选」中。
 */
import { computed, reactive, ref, watch } from 'vue'

const props = defineProps({
  fields: { type: Array, default: () => [] },
  primaryCount: { type: Number, default: 5 },
  loading: { type: Boolean, default: false },
  collapsible: { type: Boolean, default: true },
})

const emit = defineEmits(['search', 'reset'])

const expanded = ref(false)
const model = reactive({})

function defaultValue(field) {
  if (field.default !== undefined) return field.default
  return field.type === 'dateRange' ? ['', ''] : ''
}

function syncModel() {
  for (const field of props.fields) {
    if (!(field.key in model)) {
      model[field.key] = defaultValue(field)
    }
  }
}

watch(() => props.fields, syncModel, { immediate: true, deep: true })

const visibleFields = computed(() =>
  expanded.value ? props.fields : props.fields.slice(0, props.primaryCount)
)

function getValues() {
  const values = {}
  for (const field of props.fields) {
    const raw = model[field.key]
    if (field.type === 'dateRange') {
      if (raw?.[0] || raw?.[1]) values[field.key] = [...raw]
      continue
    }
    if (raw !== '' && raw !== null && raw !== undefined) values[field.key] = raw
  }
  return values
}

function submit() {
  emit('search', getValues())
}

function setValues(values = {}) {
  for (const field of props.fields) {
    const value = values[field.key]
    model[field.key] = field.type === 'dateRange'
      ? Array.isArray(value) ? [...value] : defaultValue(field)
      : value === undefined ? defaultValue(field) : value
  }
}

function reset() {
  setValues()
  emit('reset', getValues())
}

defineExpose({ getValues, setValues, reset })
</script>

<style scoped>
.query-card {
  margin-bottom: var(--space-md);
  padding: var(--space-lg) var(--content-gutter);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.query-form {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
}
.qf-fields {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  align-items: center;
  gap: var(--space-md);
}
.qf-item.is-range {
  grid-column: span 2;
}
.qf-item {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 0;
}
.qf-label {
  flex: 0 0 60px;
  font-size: var(--fs-13);
  color: var(--text-secondary);
  white-space: nowrap;
  text-align: right;
}
.qf-control {
  flex: 1;
  min-width: 0;
}
.qf-range {
  display: flex;
  align-items: center;
  gap: 4px;
}
.qf-range .form-control {
  flex: 1;
  min-width: 0;
}
.range-sep {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.qf-actions {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex: 0 0 auto;
  height: 32px;
  white-space: nowrap;
}
.query-more {
  margin-top: var(--space-md);
  padding-top: var(--space-md);
  border-top: 1px dashed var(--border-light);
}
@media (max-width: 1100px) {
  .qf-fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .qf-item.is-range { grid-column: span 2; }
}
@media (max-width: 820px) {
  .query-form { flex-direction: column; align-items: stretch; }
  .qf-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .qf-item.is-range { grid-column: 1 / -1; }
  .qf-actions { justify-content: flex-end; }
}
</style>
