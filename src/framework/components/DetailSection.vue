<template>
  <section class="detail-section">
    <div class="card-head">
      <div class="flex-center gap-8">
        <span class="card-title">{{ title }}</span>
        <span v-if="description" class="section-desc">{{ description }}</span>
      </div>
      <slot name="extra" />
    </div>
    <div class="card-body">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
})
</script>

<style scoped>
.detail-section {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}
.section-desc {
  font-size: var(--fs-12);
  color: var(--text-muted);
}
</style>
