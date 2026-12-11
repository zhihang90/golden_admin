<template>
  <div class="section-head" :class="{ compact }">
    <div class="section-title">
      <h2>{{ title }}</h2>
      <span v-if="tip" class="title-tip" tabindex="0" :aria-label="tip">?<span class="tip-text">{{ tip }}</span></span>
    </div>
    <slot />
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  tip: { type: String, default: '' },
  compact: { type: Boolean, default: false },
})
</script>

<style scoped>
.section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-lg); margin-bottom: var(--space-md); }
.section-head.compact { align-items: center; }
.section-title { display: flex; align-items: center; gap: 7px; }
.section-title h2 { margin: 0; color: var(--text-main); font-size: 16px; }
.title-tip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: 1px solid var(--text-muted);
  border-radius: var(--radius-full);
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1;
  cursor: help;
  outline: none;
}
.tip-text {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  z-index: 20;
  width: max-content;
  max-width: 280px;
  padding: 8px 10px;
  border-radius: var(--radius-md);
  background: var(--text-main);
  box-shadow: var(--shadow-md);
  color: var(--text-on-dark);
  font-size: var(--fs-12);
  font-weight: 400;
  line-height: 1.6;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translate(-50%, 4px);
  transition: opacity 0.15s, transform 0.15s, visibility 0.15s;
}
.title-tip:hover .tip-text,
.title-tip:focus .tip-text { opacity: 1; visibility: visible; transform: translate(-50%, 0); }
@media (max-width: 760px) {
  .section-head { align-items: flex-start; flex-direction: column; }
  .tip-text { max-width: 230px; }
}
</style>
