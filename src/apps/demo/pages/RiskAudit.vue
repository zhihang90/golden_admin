<template>
  <AuditLogTable
    title="操作审计"
    description="从风控视角查看管理端写操作，与系统操作日志同源"
    empty-text="暂无操作审计记录"
  />
</template>

<script setup>
import AuditLogTable from '../../../framework/components/AuditLogTable.vue'
</script>
