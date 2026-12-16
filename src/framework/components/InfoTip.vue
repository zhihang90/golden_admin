<template>
  <span class="info-tip" tabindex="0" :aria-label="text">
    i
    <span class="info-tip-text" role="tooltip">{{ text }}</span>
  </span>
</template>

<script setup>
defineProps({
  text: { type: String, required: true },
})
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
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  z-index: 10;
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
  transform: translateX(-50%);
  opacity: 0;
  visibility: hidden;
  transition: opacity .15s;
}
.info-tip:hover .info-tip-text,
.info-tip:focus .info-tip-text {
  opacity: 1;
  visibility: visible;
}
</style>
