<template>
  <ProModal :visible="visible" :title="title" width="640px" @update:visible="close">
    <div class="lock-stack">
      <p class="lock-tip">锁定库存为待发货订单占用、尚未出库的数量；订单发货出库后自动释放。</p>
      <div class="lock-table">
        <div class="lock-row lock-head">
          <span>占用订单号</span><span>客户</span><span class="v-right">件数</span><span class="v-right">克重</span><span class="v-right">锁价（元/件）</span><span>锁定时间</span>
        </div>
        <div v-for="row in locks" :key="row.id" class="lock-row">
          <span class="mono">{{ row.orderNo }}</span>
          <span>{{ row.customerName }}</span>
          <span class="v-right">{{ row.pieces }} 件</span>
          <span class="v-right">{{ row.lockedGrams }} 克</span>
          <span class="v-right">¥{{ money(row.lockPrice) }}</span>
          <span>{{ formatDateTime(row.lockedAt) }}</span>
        </div>
        <div v-if="!locks.length" class="lock-empty">该{{ scopeLabel }}暂无订单占用</div>
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="close">关闭</button>
    </template>
  </ProModal>
</template>

<script setup>
import ProModal from '../../../framework/components/ProModal.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'

defineProps({
  visible: { type: Boolean, default: false },
  locks: { type: Array, default: () => [] },
  /** 弹层标题里的口径：商品 / 批次 */
  scopeLabel: { type: String, default: '商品' },
  title: { type: String, default: '锁定占用明细' },
})
const emit = defineEmits(['update:visible'])
function close() {
  emit('update:visible', false)
}
</script>

<style scoped>
.lock-stack { display: flex; flex-direction: column; gap: var(--space-md); }
.lock-tip { margin: 0; color: var(--text-muted); font-size: var(--fs-12); }
.lock-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow-x: auto; }
.lock-row { display: grid; grid-template-columns: 140px 80px 60px 70px 110px 140px; gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); font-size: var(--fs-12); min-width: 560px; }
.lock-row:first-child { border-top: none; }
.lock-head { background: var(--bg-muted); color: var(--text-muted); }
.lock-empty { padding: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); text-align: center; }
.v-right { text-align: right; }
.mono { font-family: var(--font-mono); }
</style>
