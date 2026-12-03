<template>
  <div class="page-header">
    <div class="page-header-main">
      <button v-if="backTo" class="btn btn-sm back-btn" @click="goBack">返回</button>
      <div class="page-header-text">
        <h1 class="page-title">{{ title }}</h1>
        <p v-if="description" class="page-desc">{{ description }}</p>
      </div>
    </div>
    <div class="page-header-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'

const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  /** 返回目标路由；不传则不显示返回按钮 */
  backTo: { type: String, default: '' },
})

const router = useRouter()

function goBack() {
  if (props.backTo) {
    router.push(props.backTo)
    return
  }
  router.back()
}
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-lg);
  margin-bottom: var(--space-lg);
}
.page-header-main {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
}
.back-btn {
  flex: 0 0 auto;
}
.page-title {
  font-size: var(--fs-20);
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-main);
}
.page-desc {
  margin-top: 2px;
  font-size: var(--fs-13);
  color: var(--text-muted);
}
.page-header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex: 0 0 auto;
}
</style>
