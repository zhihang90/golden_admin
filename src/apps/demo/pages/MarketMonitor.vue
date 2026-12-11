<template>
  <section class="card">
    <div class="card-body">
      <div class="placeholder">
        <strong class="placeholder-title">行情监测</strong>
        <p class="placeholder-text">待规划：提供行情告警功能，支持查看商户报价数据；可配置门店行情大屏/投屏展示实时金价。</p>
      </div>
    </div>
  </section>
</template>

<script setup>
</script>

<style scoped>
.placeholder { display: flex; flex-direction: column; align-items: center; gap: var(--space-md); padding: 120px var(--space-xl); text-align: center; }
.placeholder-title { color: var(--text-main); font-size: var(--fs-16, 16px); }
.placeholder-text { margin: 0; color: var(--text-muted); font-size: var(--fs-13); line-height: 1.8; }
</style>
