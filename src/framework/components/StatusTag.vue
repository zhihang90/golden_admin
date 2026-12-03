<template>
  <span class="tag" :class="`tag-${type}`">{{ status }}</span>
</template>

<script setup>
import { computed } from 'vue'
import { statusType } from '../utils/status.js'

const props = defineProps({
  status: { type: String, default: '' },
  /** 可选：强制指定语义类型，覆盖状态词映射 */
  type: { type: String, default: '' },
})

const type = computed(() => props.type || statusType(props.status))
</script>
