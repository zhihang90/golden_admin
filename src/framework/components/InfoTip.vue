<template>
  <span ref="anchorRef" class="info-tip" tabindex="0" :aria-label="text">i</span>
  <Teleport to="body">
    <span
      v-if="visible"
      ref="tooltipRef"
      class="info-tip-text"
      role="tooltip"
      :style="{ top: `${position.top}px`, left: `${position.left}px` }"
    >{{ text }}</span>
  </Teleport>
</template>

<script setup>
/**
 * 说明提示：渲染一枚小号「i」作为可发现入口，同时把交互代理到宿主文字上，
 * 悬浮图标或文字都能出说明气泡；图标刻意做小、做淡，避免在表头一行里显得突兀。
 * 用法保持 <InfoTip text="..." />，放在需要解释的文字同级即可。
 */
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

const props = defineProps({
  text: { type: String, required: true },
})

const anchorRef = ref(null)
const tooltipRef = ref(null)
const visible = ref(false)
const position = reactive({ top: 0, left: 0 })
let host = null

function align() {
  const trigger = anchorRef.value
  if (!trigger || !tooltipRef.value) return
  const rect = (host || trigger).getBoundingClientRect()
  const tipRect = tooltipRef.value.getBoundingClientRect()
  const gap = 6
  const viewportPadding = 8
  // 上方空间不足时翻转到下方，避免贴顶被裁切
  let top = rect.top - tipRect.height - gap
  if (top < viewportPadding) top = rect.bottom + gap
  let left = rect.left + rect.width / 2 - tipRect.width / 2
  left = Math.max(viewportPadding, Math.min(left, window.innerWidth - tipRect.width - viewportPadding))
  position.top = top
  position.left = left
}

async function show() {
  if (visible.value) return
  visible.value = true
  window.addEventListener('scroll', hide, true)
  window.addEventListener('resize', hide)
  await nextTick()
  align()
}

function hide() {
  if (!visible.value) return
  visible.value = false
  window.removeEventListener('scroll', hide, true)
  window.removeEventListener('resize', hide)
}

onMounted(() => {
  host = anchorRef.value?.parentElement
  if (!host || host === document.body) return
  host.classList.add('has-info-tip')
  host.addEventListener('mouseenter', show)
  host.addEventListener('mouseleave', hide)
  host.addEventListener('focusin', show)
  host.addEventListener('focusout', hide)
})

onBeforeUnmount(() => {
  hide()
  if (!host) return
  host.classList.remove('has-info-tip')
  host.removeEventListener('mouseenter', show)
  host.removeEventListener('mouseleave', hide)
  host.removeEventListener('focusin', show)
  host.removeEventListener('focusout', hide)
  host = null
})
</script>

<style scoped>
/* 小号说明图标：12px、9px 字、半透明，与文字基线对齐，仅作可发现的弱提示 */
.info-tip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 12px;
  height: 12px;
  margin-left: 3px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--text-muted);
  opacity: 0.45;
  font-size: 9px;
  font-style: normal;
  font-weight: 500;
  line-height: 1;
  vertical-align: 1px;
  cursor: help;
  transition: opacity 0.15s ease, color 0.15s ease;
}
.info-tip:hover,
.info-tip:focus {
  color: var(--color-primary);
  opacity: 1;
}
.info-tip-text {
  position: fixed;
  z-index: 2000;
  width: max-content;
  max-width: 260px;
  padding: 5px 8px;
  border-radius: var(--radius-sm);
  background: var(--text-main);
  color: var(--bg-card);
  font-size: var(--fs-12);
  font-style: normal;
  font-weight: 400;
  line-height: 1.5;
  text-align: left;
  white-space: pre-line;
  pointer-events: none;
}
</style>

<style>
/* 宿主元素即说明作用的文字，悬浮呈现帮助光标 */
.has-info-tip { cursor: help; }
</style>
