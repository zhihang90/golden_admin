<template>
  <Teleport to="body">
    <div v-if="visible" class="modal-mask" @click.self="onMaskClick">
      <div class="modal-panel" :style="{ width: widthValue, height: heightValue }">
        <div class="modal-header">
          <span class="modal-title">{{ title }}</span>
          <button class="modal-close" type="button" @click="close">×</button>
        </div>
        <div class="modal-body">
          <slot />
        </div>
        <div v-if="showFooter" class="modal-footer">
          <slot name="footer">
            <button class="btn" type="button" @click="close">{{ cancelText }}</button>
            <button class="btn btn-primary" type="button" :disabled="confirmLoading" @click="$emit('confirm')">
              {{ confirmLoading ? '处理中…' : confirmText }}
            </button>
          </slot>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '提示' },
  width: { type: [String, Number], default: 560 },
  height: { type: [String, Number], default: '' },
  closeOnMask: { type: Boolean, default: true },
  showFooter: { type: Boolean, default: true },
  confirmText: { type: String, default: '确定' },
  cancelText: { type: String, default: '取消' },
  confirmLoading: { type: Boolean, default: false },
})

const emit = defineEmits(['update:visible', 'confirm', 'cancel', 'closed'])

const widthValue = computed(() =>
  typeof props.width === 'number' ? `${props.width}px` : props.width
)
const heightValue = computed(() => {
  if (!props.height) return ''
  return typeof props.height === 'number' ? `${props.height}px` : props.height
})

function close() {
  emit('update:visible', false)
  emit('cancel')
}

function onMaskClick() {
  if (props.closeOnMask) close()
}

function onKeydown(event) {
  if (event.key === 'Escape' && props.visible) close()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>
