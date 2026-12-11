<template>
  <div class="perm-picker">
    <div class="perm-tree">
      <div class="tree-row tree-root">
        <button class="tree-caret" type="button" @click="toggleNode('root')">
          <ChevronDown v-if="isOpen('root')" :size="14" />
          <ChevronRight v-else :size="14" />
        </button>
        <label class="tree-check">
          <input
            type="checkbox"
            :checked="isAllSelected"
            :disabled="disabled"
            :indeterminate.prop="selection.length > 0 && !isAllSelected"
            @change="toggleAll($event.target.checked)"
          />
          <span>菜单根节点</span>
        </label>
      </div>

      <template v-if="isOpen('root')">
        <div v-for="group in groups" :key="group.label" class="tree-group">
          <div class="tree-row tree-level-1">
            <button class="tree-caret" type="button" @click="toggleNode(group.label)">
              <ChevronDown v-if="isOpen(group.label)" :size="14" />
              <ChevronRight v-else :size="14" />
            </button>
            <label class="tree-check">
              <input
                type="checkbox"
                :checked="isGroupChecked(group)"
                :disabled="disabled"
                :indeterminate.prop="isGroupPartial(group)"
                @change="toggleGroup(group, $event.target.checked)"
              />
              <span>{{ group.label }}</span>
            </label>
          </div>
          <div v-if="isOpen(group.label)" class="tree-children">
            <label v-for="item in group.items" :key="item.code" class="tree-row tree-level-2 tree-check">
              <input v-model="selection" type="checkbox" :value="item.code" :disabled="disabled" />
              <span>{{ item.label }}</span>
            </label>
          </div>
        </div>
      </template>
    </div>

    <div class="perm-selected">
      <div class="selected-head">已选权限 <span>{{ selection.length }}</span></div>
      <div class="selected-list">
        <div v-for="item in selectedItems" :key="item.code" class="selected-item">
          <button class="selected-toggle" type="button" @click="toggleSelected(item.code)">
            <ChevronDown v-if="selectedOpen.has(item.code)" :size="13" />
            <ChevronRight v-else :size="13" />
            <span>{{ item.label }}</span>
          </button>
          <p v-if="selectedOpen.has(item.code)" class="selected-desc">{{ item.group }}权限：勾选后可使用「{{ item.label }}」相关功能。</p>
        </div>
        <p v-if="!selectedItems.length" class="selected-empty">暂未选择权限</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ChevronDown, ChevronRight } from 'lucide-vue-next'

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  groups: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])

const selection = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const allCodes = computed(() => props.groups.flatMap((group) => group.items.map((item) => item.code)))
const itemMap = computed(() => {
  const map = new Map()
  props.groups.forEach((group) => {
    group.items.forEach((item) => map.set(item.code, { ...item, group: group.label }))
  })
  return map
})
const selectedItems = computed(() =>
  selection.value.map((code) => itemMap.value.get(code)).filter(Boolean)
)

const openKeys = ref(new Set(['root', ...props.groups.map((group) => group.label)]))
const selectedOpen = ref(new Set())

const isOpen = (key) => openKeys.value.has(key)
function toggleNode(key) {
  const next = new Set(openKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  openKeys.value = next
}

function toggleSelected(code) {
  const next = new Set(selectedOpen.value)
  if (next.has(code)) next.delete(code)
  else next.add(code)
  selectedOpen.value = next
}

const isAllSelected = computed(() => allCodes.value.length > 0 && allCodes.value.every((code) => selection.value.includes(code)))

function isGroupChecked(group) {
  return group.items.every((item) => selection.value.includes(item.code))
}
function isGroupPartial(group) {
  const count = group.items.filter((item) => selection.value.includes(item.code)).length
  return count > 0 && count < group.items.length
}

function toggleGroup(group, checked) {
  const codes = group.items.map((item) => item.code)
  selection.value = checked
    ? [...new Set([...selection.value, ...codes])]
    : selection.value.filter((code) => !codes.includes(code))
}
function toggleAll(checked) {
  selection.value = checked ? [...allCodes.value] : []
}
</script>

<style scoped>
.perm-picker { display: flex; align-items: stretch; gap: var(--space-lg); width: 100%; }
.perm-tree,
.perm-selected {
  flex: 1;
  min-width: 0;
  height: 420px;
  overflow-y: auto;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-card);
}
.perm-tree { padding: var(--space-sm) var(--space-md); }
.tree-row { display: flex; align-items: center; gap: 4px; min-height: 30px; color: var(--text-secondary); font-size: var(--fs-13); }
.tree-root { color: var(--text-main); font-weight: 600; }
.tree-level-1 { padding-left: 20px; color: var(--text-main); }
.tree-level-2 { padding-left: 44px; }
.tree-children { display: flex; flex-direction: column; }
.tree-caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  flex-shrink: 0;
}
.tree-check { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
.tree-check input { accent-color: var(--color-primary); }
.perm-selected { display: flex; flex-direction: column; }
.selected-head {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 10px var(--space-md);
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-muted);
  color: var(--text-main);
  font-size: var(--fs-13);
  font-weight: 600;
}
.selected-head span { margin-left: 6px; color: var(--text-muted); font-weight: 400; }
.selected-list { display: flex; flex-direction: column; }
.selected-item { border-bottom: 1px solid var(--border-light); }
.selected-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 10px var(--space-md);
  border: 0;
  background: transparent;
  color: var(--text-main);
  font-size: var(--fs-13);
  text-align: left;
  cursor: pointer;
}
.selected-toggle:hover { background: var(--bg-hover); }
.selected-desc { margin: 0; padding: 0 var(--space-md) 10px 30px; color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.selected-empty { padding: var(--space-xl); color: var(--text-muted); font-size: var(--fs-13); text-align: center; }
@media (max-width: 760px) {
  .perm-picker { flex-direction: column; }
  .perm-tree, .perm-selected { height: 280px; }
}
</style>
