<template>
  <div class="card missing-card">
    <div class="missing-title">页面组件未注册</div>
    <div class="missing-desc">请检查页面映射（pages）中是否包含该路由对应的组件</div>
  </div>
</template>

<style scoped>
.missing-card {
  padding: 64px 24px;
  text-align: center;
}
.missing-title {
  margin-bottom: 8px;
  font-size: 15px;
  font-weight: 600;
}
.missing-desc {
  font-size: 13px;
  color: var(--text-muted);
}
</style>
