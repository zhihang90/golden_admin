<template>
  <div class="page-tabs">
    <div class="page-tabs-scroll">
      <div
        v-for="tab in tabs"
        :key="tab.key"
        class="page-tab"
        :class="{ active: tab.key === activeKey }"
        :title="tab.title"
        @click="$emit('switch', tab.key)"
      >
        <span class="page-tab-title">{{ tab.title }}</span>
        <span class="page-tab-close" @click.stop="$emit('close', tab.key)">×</span>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 页面级页签栏：展示已打开的页面，支持切换与关闭。
 * 纯展示组件，状态由 AppShell 管理。
 */
defineProps({
  tabs: { type: Array, default: () => [] }, // [{ key, title }]
  activeKey: { type: String, default: '' },
})
defineEmits(['switch', 'close'])
</script>

<style scoped>
.page-tabs {
  display: flex;
  align-items: center;
  height: 36px;
  flex: 0 0 36px;
  padding: 0 var(--space-xl);
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-light);
}
.page-tabs-scroll {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  overflow-x: auto;
  scrollbar-width: none;
}
.page-tabs-scroll::-webkit-scrollbar {
  display: none;
}
.page-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: var(--fs-12);
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s, background 0.15s, border-color 0.15s;
}
.page-tab:hover {
  color: var(--color-primary);
}
.page-tab.active {
  color: var(--color-primary);
  background: var(--color-primary-soft);
  border-color: var(--color-primary-soft);
  font-weight: 500;
}
.page-tab-title {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.page-tab-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: var(--radius-full);
  font-size: var(--fs-12);
  line-height: 1;
  color: var(--text-muted);
}
.page-tab-close:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}
.page-tab.active .page-tab-close {
  color: var(--color-primary);
}
</style>
