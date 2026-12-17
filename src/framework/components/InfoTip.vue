<template>
  <span
    ref="triggerRef"
    class="info-tip"
    tabindex="0"
    :aria-label="text"
    @mouseenter="show"
    @mouseleave="hide"
    @focus="show"
    @blur="hide"
  >
    i
  </span>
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
import { nextTick, onBeforeUnmount, reactive, ref } from 'vue'

defineProps({
  text: { type: String, required: true },
})

const triggerRef = ref(null)
const tooltipRef = ref(null)
const visible = ref(false)
const position = reactive({ top: 0, left: 0 })

function align() {
  const trigger = triggerRef.value
  const tooltip = tooltipRef.value
  if (!trigger || !tooltip) return
  const rect = trigger.getBoundingClientRect()
  const tipRect = tooltip.getBoundingClientRect()
  const gap = 6
  const viewportPadding = 8
  // 上方空间不足时自动翻转到下方，避免贴顶被裁切
  let top = rect.top - tipRect.height - gap
  if (top < viewportPadding) top = rect.bottom + gap
  let left = rect.left + rect.width / 2 - tipRect.width / 2
  left = Math.max(viewportPadding, Math.min(left, window.innerWidth - tipRect.width - viewportPadding))
  position.top = top
  position.left = left
}

async function show() {
  visible.value = true
  window.addEventListener('scroll', hide, true)
  window.addEventListener('resize', hide)
  await nextTick()
  align()
}

function hide() {
  visible.value = false
  window.removeEventListener('scroll', hide, true)
  window.removeEventListener('resize', hide)
}

onBeforeUnmount(hide)
</script>

<style scoped>
.info-tip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--text-muted);
  font-size: 10px;
  font-style: normal;
  line-height: 1;
  cursor: help;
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
