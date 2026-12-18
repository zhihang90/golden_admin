<template>
  <div class="pro-select" :class="{ 'is-open': open, 'is-disabled': disabled }">
    <button
      ref="triggerRef"
      type="button"
      class="pro-select-trigger"
      :disabled="disabled"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <span class="pro-select-label" :class="{ 'is-placeholder': !currentOption }">{{ currentLabel }}</span>
      <ChevronDown class="pro-select-arrow" :size="14" :stroke-width="2" />
    </button>
    <!-- 原生 select 只作为 option 容器，负责兼容原有 option 写法（v-for、disabled、:value 等） -->
    <select ref="nativeRef" class="pro-select-native" tabindex="-1" aria-hidden="true">
      <slot />
    </select>
    <Teleport to="body">
      <div v-if="open" ref="panelRef" class="pro-select-panel" :style="panelStyle" @mousedown.prevent>
        <div v-if="options.length" class="pro-select-options" role="listbox">
          <button
            v-for="(option, index) in options"
            :key="index"
            type="button"
            class="pro-select-option"
            :class="{ 'is-selected': index === selectedIndex, 'is-active': index === activeIndex, 'is-disabled': option.disabled, 'is-child': option.depth > 0, 'is-rich': option.desc || option.img, 'is-group': option.group }"
            :style="option.depth > 0 ? { paddingLeft: `${10 + option.depth * 16}px` } : null"
            :disabled="option.disabled"
            @click="choose(option)"
          >
            <img v-if="option.img" class="pro-select-option-thumb" :src="option.img" alt="" />
            <span class="pro-select-option-label">
              <span class="pro-select-option-text">
                <span v-if="option.depth > 0" class="pro-select-option-branch" aria-hidden="true">└</span>{{ option.label }}
              </span>
              <small v-if="option.desc" class="pro-select-option-desc">{{ option.desc }}</small>
            </span>
            <Check v-if="index === selectedIndex" :size="14" :stroke-width="2.4" />
          </button>
        </div>
        <div v-else class="pro-select-empty">暂无选项</div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * 统一风格下拉选择。
 *
 * 用法与原生 select 保持一致，option 仍写在组件内部：
 *   <ProSelect v-model="form.type" class="form-control">
 *     <option value="a">选项 A</option>
 *   </ProSelect>
 *
 * 原生 select 只隐藏保存选项，值变化通过 update:modelValue / change 回传，
 * 同时向 DOM 派发 change 事件，保证外层 @change 监听不受影响。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { Check, ChevronDown } from 'lucide-vue-next'

const props = defineProps({
  modelValue: { type: [String, Number, Boolean, Object, Array] },
  disabled: { type: Boolean, default: false },
  placeholder: { type: String, default: '请选择' },
  modelModifiers: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['update:modelValue', 'change'])

const triggerRef = ref(null)
const nativeRef = ref(null)
const panelRef = ref(null)
const options = shallowRef([])
const open = ref(false)
const activeIndex = ref(-1)
const panelStyle = ref({})

function sameValue(a, b) {
  if (a === b) return true
  if (a === null || a === undefined || b === null || b === undefined) return false
  if (typeof a === 'object' || typeof b === 'object') return false
  return String(a) === String(b)
}

let optionSignature = ''

function readOptions() {
  const native = nativeRef.value
  if (!native) return
  const list = Array.from(native.options).map((option) => ({
    value: option._value !== undefined ? option._value : option.value,
    label: (option.textContent || '').trim(),
    disabled: option.disabled,
    // data-depth 用于多级分类等层级下拉，选项按层级缩进展示
    depth: Math.max(0, Number(option.dataset?.depth || 0)),
    // data-img / data-desc 用于商品等富内容选项：面板展示缩略图与副行说明
    img: option.dataset?.img || '',
    desc: option.dataset?.desc || '',
    // data-group 用于分组标题行（配合 disabled）：面板中渲染为不可选的小节标题
    group: option.dataset?.group !== undefined,
  }))
  // 选项未变化时直接跳过，避免「读选项 → 更新响应式 → 重渲染 → 再次触发」的死循环
  const signature = list
    .map((option) => `${typeof option.value}:${String(option.value)}\u0000${option.label}\u0000${option.disabled ? 1 : 0}\u0000${option.depth}\u0000${option.img}\u0000${option.desc}\u0000${option.group ? 1 : 0}`)
    .join('\u0001')
  if (signature === optionSignature) return
  optionSignature = signature
  options.value = list
}

const selectedIndex = computed(() => options.value.findIndex((option) => sameValue(option.value, props.modelValue)))
const currentOption = computed(() => (selectedIndex.value >= 0 ? options.value[selectedIndex.value] : null))
const currentLabel = computed(() => (currentOption.value ? currentOption.value.label : props.placeholder))

function looseNumber(value) {
  if (typeof value !== 'string') return value
  const number = parseFloat(value)
  return Number.isNaN(number) ? value : number
}

function applyValue(value) {
  const next = props.modelModifiers?.number ? looseNumber(value) : value
  if (sameValue(next, props.modelValue)) return
  emit('update:modelValue', next)
  emit('change', next)
  triggerRef.value?.parentElement?.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: next }))
}

/* ---------- 弹层定位 ---------- */
const PANEL_MAX_HEIGHT = 264
function updatePosition() {
  const trigger = triggerRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const spaceBelow = window.innerHeight - rect.bottom
  const spaceAbove = rect.top
  const openUp = spaceBelow < Math.min(PANEL_MAX_HEIGHT, 180) && spaceAbove > spaceBelow
  const style = {
    left: `${Math.max(8, Math.min(rect.left, window.innerWidth - 8 - Math.max(rect.width, 160)))}px`,
    minWidth: `${rect.width}px`,
    maxWidth: `${Math.max(rect.width, Math.min(rect.width + 120, window.innerWidth - rect.left - 16))}px`,
  }
  if (openUp) {
    style.bottom = `${window.innerHeight - rect.top + 6}px`
    style.maxHeight = `${Math.min(PANEL_MAX_HEIGHT, spaceAbove - 12)}px`
  } else {
    style.top = `${rect.bottom + 6}px`
    style.maxHeight = `${Math.min(PANEL_MAX_HEIGHT, spaceBelow - 12)}px`
  }
  panelStyle.value = style
}

function scrollActiveIntoView() {
  const panel = panelRef.value
  if (!panel) return
  const item = panel.querySelectorAll('.pro-select-option')[activeIndex.value]
  item?.scrollIntoView?.({ block: 'nearest' })
}

function openPanel() {
  if (props.disabled || open.value) return
  activeIndex.value = selectedIndex.value >= 0 ? selectedIndex.value : 0
  updatePosition()
  open.value = true
  nextTick(scrollActiveIntoView)
}

function closePanel() {
  if (!open.value) return
  open.value = false
  activeIndex.value = -1
}

function toggle() {
  if (props.disabled) return
  if (open.value) closePanel()
  else openPanel()
}

function choose(option) {
  if (option.disabled) return
  closePanel()
  applyValue(option.value)
}

function moveActive(step) {
  if (!options.value.length) return
  let index = activeIndex.value
  for (let count = 0; count < options.value.length; count += 1) {
    index = (index + step + options.value.length) % options.value.length
    if (!options.value[index].disabled) {
      activeIndex.value = index
      nextTick(scrollActiveIntoView)
      return
    }
  }
}

function onTriggerKeydown(event) {
  if (props.disabled) return
  const key = event.key
  if (key === 'Escape') {
    closePanel()
    return
  }
  if (key === 'Tab') {
    closePanel()
    return
  }
  if (!open.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
      event.preventDefault()
      openPanel()
    }
    return
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    event.preventDefault()
    moveActive(key === 'ArrowDown' ? 1 : -1)
  } else if (key === 'Enter' || key === ' ') {
    event.preventDefault()
    const option = options.value[activeIndex.value]
    if (option) choose(option)
  } else if (key === 'Home') {
    event.preventDefault()
    activeIndex.value = 0
    nextTick(scrollActiveIntoView)
  } else if (key === 'End') {
    event.preventDefault()
    activeIndex.value = options.value.length - 1
    nextTick(scrollActiveIntoView)
  } else if (key === 'Tab' || key === 'Escape') {
    closePanel()
  }
}

/* ---------- 全局监听 ---------- */
let observer = null

function onDocumentMousedown(event) {
  if (!open.value) return
  const target = event.target
  if (panelRef.value?.contains(target) || triggerRef.value?.parentElement?.contains(target)) return
  closePanel()
}
function onWindowChange(event) {
  if (!open.value) return
  if (event?.type === 'scroll' && panelRef.value?.contains(event.target)) return
  closePanel()
}

watch(
  () => props.modelValue,
  () => {
    if (open.value) activeIndex.value = selectedIndex.value >= 0 ? selectedIndex.value : 0
  }
)

onMounted(() => {
  readOptions()
  observer = new MutationObserver(readOptions)
  if (nativeRef.value) {
    observer.observe(nativeRef.value, { childList: true, subtree: true, attributes: true, characterData: true })
  }
  document.addEventListener('mousedown', onDocumentMousedown, true)
  window.addEventListener('resize', onWindowChange)
  window.addEventListener('scroll', onWindowChange, true)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  document.removeEventListener('mousedown', onDocumentMousedown, true)
  window.removeEventListener('resize', onWindowChange)
  window.removeEventListener('scroll', onWindowChange, true)
})
</script>