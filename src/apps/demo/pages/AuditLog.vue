<template>
  <AuditLogTable
    title="操作日志"
    description="记录管理端全部写操作，支持按对象、动作与时间追溯"
    empty-text="暂无操作日志"
  />
</template>

<script setup>
import AuditLogTable from '../../../framework/components/AuditLogTable.vue'
</script>
