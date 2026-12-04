<template>
  <div class="detail-page">
    <div class="page-bar">
      <button class="btn btn-text" type="button" @click="back">← 返回发票管理</button>
      <span class="mono">{{ invoiceId }}</span>
    </div>

    <div v-if="loading" class="empty">正在加载发票详情</div>
    <template v-else-if="invoice">
      <div class="hero">
        <div>
          <h2>{{ invoice.title }}</h2>
          <span>{{ invoice.id }} · 申请于 {{ formatDateTime(invoice.appliedAt) }}</span>
        </div>
        <StatusTag :status="invoice.status" />
      </div>

      <section class="card">
        <h3>开票信息</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">关联订单</span><span class="desc-value mono">{{ invoice.orderId }}</span></div>
          <div class="desc-item"><span class="desc-label">业务类型</span><span class="desc-value">{{ invoice.bizType }}</span></div>
          <div class="desc-item"><span class="desc-label">抬头类型</span><span class="desc-value">{{ invoice.titleType }}</span></div>
          <div class="desc-item"><span class="desc-label">税号</span><span class="desc-value mono">{{ invoice.taxNo || '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">发票类型</span><span class="desc-value">{{ invoice.type }}</span></div>
          <div class="desc-item"><span class="desc-label">开票金额</span><span class="desc-value price">¥{{ money(invoice.amount) }}</span></div>
        </div>
      </section>

      <section class="card">
        <h3>发票文件</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">发票文件</span><span class="desc-value">{{ invoice.invoiceFile || '待上传' }}</span></div>
          <div class="desc-item"><span class="desc-label">发票号码</span><span class="desc-value mono">{{ invoice.invoiceNo || '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">上传人</span><span class="desc-value">{{ invoice.fileUploadedBy || '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">上传时间</span><span class="desc-value">{{ invoice.fileUploadedAt ? formatDateTime(invoice.fileUploadedAt) : '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">开票完成时间</span><span class="desc-value">{{ invoice.issuedAt ? formatDateTime(invoice.issuedAt) : '-' }}</span></div>
          <div v-if="invoice.redReason" class="desc-item desc-wide"><span class="desc-label">红冲原因</span><span class="desc-value">{{ invoice.redReason }}</span></div>
          <div v-if="invoice.redFile" class="desc-item"><span class="desc-label">红冲凭证</span><span class="desc-value">{{ invoice.redFile }}</span></div>
          <div v-if="invoice.redOperator" class="desc-item"><span class="desc-label">红冲操作人</span><span class="desc-value">{{ invoice.redOperator }}</span></div>
          <div v-if="invoice.redAt" class="desc-item"><span class="desc-label">红冲时间</span><span class="desc-value">{{ formatDateTime(invoice.redAt) }}</span></div>
        </div>
      </section>

      <section class="card">
        <h3>状态变更记录</h3>
        <div class="log-list">
          <div v-for="(log, index) in invoice.statusLogs" :key="index" class="log-item">
            <div><strong>{{ log.before }} → {{ log.after }}</strong><span>{{ formatDateTime(log.time) }} · {{ log.operator }}</span></div>
            <p>{{ log.remark || '无补充说明' }}</p>
          </div>
        </div>
      </section>
    </template>
    <div v-else class="empty">未找到该发票</div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock } from '../mock.js'

const route = useRoute()
const router = useRouter()
const invoiceId = String(route.params.id || '')
const invoice = ref(null)
const loading = ref(true)

function back() {
  router.push('/admin/invoice-list')
}

onMounted(async () => {
  try {
    invoice.value = await mock.get('invoices', invoiceId)
  } catch {
    invoice.value = null
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.detail-page { display: flex; flex-direction: column; gap: var(--space-lg); }
.page-bar { display: flex; align-items: center; justify-content: space-between; color: var(--text-muted); font-size: var(--fs-12); }
.hero { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding: var(--space-xl); border-radius: var(--radius-lg); background: var(--bg-card); border: 1px solid var(--border-light); }
.hero h2 { margin: 0 0 var(--space-xs); font-size: var(--fs-18); }
.hero span { color: var(--text-muted); font-size: var(--fs-12); }
.card { padding: var(--space-xl); border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-card); }
.card h3 { margin: 0 0 var(--space-lg); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.log-list { display: flex; flex-direction: column; }
.log-item { position: relative; padding: 0 0 var(--space-lg) var(--space-lg); border-left: 1px solid var(--border-color); }
.log-item:last-child { padding-bottom: 0; border-left-color: transparent; }
.log-item::before { content: ''; position: absolute; top: 4px; left: -4px; width: 7px; height: 7px; border-radius: 50%; background: var(--color-primary); }
.log-item > div { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.log-item > div span, .log-item p { color: var(--text-muted); font-size: var(--fs-12); }
.log-item p { margin: var(--space-xs) 0 0; }
.empty { padding: var(--space-2xl); color: var(--text-muted); text-align: center; font-size: var(--fs-13); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.price { font-weight: 600; }
.desc-wide { grid-column: 1 / -1; }
</style>
