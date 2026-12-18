<template>
  <div>
    <ListPage
      ref="listRef"
      title="平台交易流水"
      description="平台记录的支付与退款交易，作为对账的比对依据"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无交易流水"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('平台交易流水')">导出 Excel</button>
    </template>
      <template #toolbar>
        <div class="summary">
          <span>当前 <strong>{{ summary.count }}</strong> 笔</span>
          <span>支付金额 <strong>¥{{ money(summary.pay) }}</strong></span>
          <span>退款 <strong class="text-red">¥{{ money(summary.refund) }}</strong></span>
        </div>
      </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-userName="{ row }">
        <div class="id-cell"><span class="text-bold">{{ row.userName }}</span><span>{{ row.phone }}</span></div>
      </template>
      <template #cell-channel="{ row }">{{ channelLabel(row.channel) }}</template>
      <template #cell-tradeType="{ value }">
        <span class="tag" :class="value === '退款' ? 'tag-warning' : 'tag-info'">{{ value }}</span>
      </template>
      <template #cell-amount="{ value }">
        <strong :class="Number(value) < 0 ? 'text-red' : 'amount'">{{ signedMoney(value) }}</strong>
      </template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-tradeTime="{ value }">{{ formatDateTimeSec(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button class="btn btn-text" type="button" @click="openSync(row)">同步状态</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="平台交易流水详情" width="760px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong class="mono">{{ detail.id }}</strong>
            <span>{{ channelLabel(detail.channel) }} · {{ detail.tradeType }} · {{ formatDateTimeSec(detail.tradeTime) }}</span>
          </div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>交易信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">订单号</span><span class="desc-value mono">{{ detail.orderId }}</span></div>
            <div class="desc-item"><span class="desc-label">交易类型</span><span class="desc-value">{{ detail.tradeType }}</span></div>
            <div class="desc-item"><span class="desc-label">交易金额</span><span class="desc-value">{{ signedMoney(detail.amount) }}</span></div>
            <div class="desc-item"><span class="desc-label">所属结算批次</span><span class="desc-value">{{ detail.settleBatch }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>渠道与客户</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">渠道交易号</span><span class="desc-value mono">{{ detail.tradeNo }}</span></div>
            <div class="desc-item"><span class="desc-label">客户</span><span class="desc-value">{{ detail.userName }} · {{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">会员编号</span><span class="desc-value mono">{{ detail.memberId }}</span></div>
            <div class="desc-item is-wide"><span class="desc-label">备注</span><span class="desc-value">{{ detail.remark || '无' }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="syncVisible"
      title="同步交易状态"
      width="520px"
      :confirm-loading="syncing"
      confirm-text="同步"
      @confirm="submitSync"
    >
      <div v-if="syncRow" class="form-stack">
        <div class="action-brief">
          <div><span>平台流水号</span><strong class="mono">{{ syncRow.id }}</strong></div>
          <div><span>订单号</span><strong class="mono">{{ syncRow.orderId }}</strong></div>
          <div><span>当前状态</span><strong>{{ syncRow.status }}</strong></div>
        </div>
        <div class="notice-box">
          <span>系统将重新向{{ channelLabel(syncRow.channel) }}查询该笔交易的最新状态，并以渠道返回结果更新流水状态，适用于异步通知回调失败的情况。</span>
        </div>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTimeSec } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows, roundMoney } from '../mock.js'
import { loadDictOptions } from '../dicts.js'
import { exportExcel } from '../../../framework/utils/export.js'

const CHANNEL_LABELS = {
  wechat: '微信支付',
  alipay: '支付宝',
  unionpay: '云闪付',
  ewallet: '钱包支付',
  bank_card: '银行卡',
}

const listRef = ref(null)
const channelOptions = ref([])
const summary = reactive({ count: 0, pay: 0, refund: 0 })

const fields = computed(() => [
  { key: 'kwFlowNo', label: '流水号', placeholder: '请输入平台流水号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'channel', label: '支付方式', type: 'select', options: channelOptions.value },
  {
    key: 'tradeType',
    label: '交易类型',
    type: 'select',
    options: ['支付', '退款'].map((value) => ({ label: value, value })),
  },
  { key: 'tradeTime', label: '交易时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'id', label: '平台流水号', width: 175 },
  { key: 'orderId', label: '订单号', width: 155 },
  { key: 'userName', label: '客户', width: 130 },
  { key: 'channel', label: '支付方式', width: 100 },
  { key: 'tradeType', label: '交易类型', width: 100 },
  { key: 'amount', label: '交易金额', width: 130, align: 'right' },
  { key: 'status', label: '交易状态', width: 110 },
  { key: 'tradeTime', label: '交易时间', width: 165 },
  { key: 'actions', label: '操作', width: 140, align: 'right' },
]

function channelLabel(value) {
  return CHANNEL_LABELS[value] || value || '-'
}
function signedMoney(value) {
  const amount = Number(value || 0)
  return `${amount < 0 ? '-' : ''}¥${money(Math.abs(amount))}`
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('platformFlows', { page: 1, pageSize: 10000, sorter: { field: 'tradeTime', order: 'desc' } })
  const kwFlowNo = String(filters.kwFlowNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.channel && row.channel !== filters.channel) return false
    if (filters.tradeType && row.tradeType !== filters.tradeType) return false
    if (kwFlowNo && !String(row.id ?? '').toLowerCase().includes(kwFlowNo)) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (!inDateRange(row.tradeTime, filters.tradeTime)) return false
    return true
  })
  summary.count = rows.length
  summary.pay = roundMoney(rows.filter((row) => Number(row.amount) > 0).reduce((sum, row) => sum + Number(row.amount), 0))
  summary.refund = roundMoney(Math.abs(rows.filter((row) => Number(row.amount) < 0).reduce((sum, row) => sum + Number(row.amount), 0)))
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = { ...row }
  detailVisible.value = true
}

const syncVisible = ref(false)
const syncRow = ref(null)
const syncing = ref(false)
function openSync(row) {
  syncRow.value = { ...row }
  syncVisible.value = true
}
async function submitSync() {
  if (!syncRow.value) return
  syncing.value = true
  try {
    const status = syncRow.value.tradeType === '退款' ? '退款成功' : '支付成功'
    await mock.update('platformFlows', syncRow.value.id, { status, syncedAt: new Date().toISOString() })
    syncVisible.value = false
    showToast(`交易状态已同步为「${status}」`)
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[PlatformFlowList] 同步状态失败', error)
    showToast('同步失败，请稍后重试')
  } finally {
    syncing.value = false
  }
}

loadDictOptions('dict.pay_method').then((options) => { channelOptions.value = options })
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.summary { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
.summary strong.text-red { color: var(--color-danger); }
.id-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.id-cell span:last-child { color: var(--text-muted); font-size: var(--fs-12); }
.amount { color: var(--color-primary); font-variant-numeric: tabular-nums; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.detail-hero { display: flex; align-items: center; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-lighter); }
.hero-main { display: flex; flex-direction: column; gap: var(--space-xs); }
.hero-main strong { font-size: var(--fs-15); }
.hero-main span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section { padding-top: var(--space-lg); border-top: 1px solid var(--border-lighter); }
.detail-section:first-of-type { padding-top: 0; border-top: 0; }
.detail-section h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); }
.desc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md) var(--space-lg); }
.desc-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.desc-item.is-wide { grid-column: 1 / -1; }
.desc-label { flex: 0 0 auto; color: var(--text-muted); font-size: var(--fs-12); }
.desc-value { flex: 0 0 auto; font-size: var(--fs-13); word-break: break-all; }
.desc-value.mono { font-family: var(--font-mono); }
.cell-actions { display: flex; align-items: center; justify-content: flex-end; gap: var(--space-md); }
.action-brief { display: flex; flex-wrap: wrap; gap: var(--space-xl); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
</style>
