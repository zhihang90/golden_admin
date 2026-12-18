<template>
  <div>
    <ListPage
      ref="listRef"
      title="渠道对账单"
      description="支付机构商户对账单明细，与平台交易流水逐笔比对后判定对账差异"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无渠道流水"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('渠道对账单')">导出 Excel</button>
    </template>
      <template #toolbar>
        <div class="summary">
          <span>当前 <strong>{{ summary.count }}</strong> 笔</span>
          <span>交易金额 <strong>{{ signedMoney(summary.amount) }}</strong></span>
          <span>手续费 <strong>-¥{{ money(summary.fee) }}</strong></span>
          <span>结算金额 <strong>{{ signedMoney(summary.settle) }}</strong></span>
        </div>
      </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-platformFlowNo="{ value }">
        <span v-if="value" class="mono">{{ value }}</span>
        <span v-else class="text-muted">—</span>
      </template>
      <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-channel="{ row }">{{ channelLabel(row.channel) }}</template>
      <template #cell-tradeType="{ value }">
        <span class="tag" :class="value === '退款' ? 'tag-warning' : 'tag-info'">{{ value }}</span>
      </template>
      <template #cell-amount="{ value }">
        <strong :class="Number(value) < 0 ? 'text-red' : 'amount'">{{ signedMoney(value) }}</strong>
      </template>
      <template #cell-fee="{ value }"><span class="text-muted">-¥{{ money(value) }}</span></template>
      <template #cell-settleAmount="{ value }">
        <span :class="Number(value) < 0 ? 'text-red' : ''">{{ signedMoney(value) }}</span>
      </template>
      <template #cell-reconcileStatus="{ value }"><StatusTag :status="value" /></template>
      <template #cell-tradeTime="{ value }">{{ formatDateTimeSec(value) }}</template>
      <template #cell-actions="{ row }">
        <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="渠道对账单详情" width="760px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong class="mono">{{ detail.id }}</strong>
            <span>{{ channelLabel(detail.channel) }} · {{ detail.tradeType }} · {{ formatDateTimeSec(detail.tradeTime) }}</span>
          </div>
          <StatusTag :status="detail.reconcileStatus" />
        </div>

        <section class="detail-section">
          <h3>渠道信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">平台流水号</span><span class="desc-value mono">{{ detail.platformFlowNo || '—' }}</span></div>
            <div class="desc-item"><span class="desc-label">订单号</span><span class="desc-value mono">{{ detail.orderId }}</span></div>
            <div class="desc-item"><span class="desc-label">渠道交易号</span><span class="desc-value mono">{{ detail.tradeNo }}</span></div>
            <div class="desc-item"><span class="desc-label">交易类型</span><span class="desc-value">{{ detail.tradeType }}</span></div>
            <div class="desc-item"><span class="desc-label">交易金额</span><span class="desc-value">{{ signedMoney(detail.amount) }}</span></div>
            <div class="desc-item"><span class="desc-label">手续费</span><span class="desc-value">-¥{{ money(detail.fee) }}</span></div>
            <div class="desc-item"><span class="desc-label">结算金额</span><span class="desc-value">{{ signedMoney(detail.settleAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">客户</span><span class="desc-value">{{ detail.userName }} · {{ detail.phone }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>对账信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">所属结算批次</span><span class="desc-value">{{ detail.settleBatch }}</span></div>
            <div class="desc-item"><span class="desc-label">对账状态</span><span class="desc-value">{{ detail.reconcileStatus }}</span></div>
            <div class="desc-item"><span class="desc-label">差异类型</span><span class="desc-value">{{ detail.diffType || '无差异' }}</span></div>
            <div class="desc-item is-wide"><span class="desc-label">差异说明</span><span class="desc-value">{{ detail.diffReason || '与平台交易流水一致' }}</span></div>
          </div>
        </section>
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
const summary = reactive({ count: 0, amount: 0, fee: 0, settle: 0 })

const fields = computed(() => [
  { key: 'kwChannelFlowNo', label: '渠道流水号', placeholder: '请输入渠道流水号' },
  { key: 'kwPlatformFlowNo', label: '平台流水号', placeholder: '请输入平台流水号' },
  { key: 'channel', label: '支付方式', type: 'select', options: channelOptions.value },
  {
    key: 'tradeType',
    label: '交易类型',
    type: 'select',
    options: ['支付', '退款'].map((value) => ({ label: value, value })),
  },
  {
    key: 'reconcileStatus',
    label: '对账状态',
    type: 'select',
    options: ['待对账', '已核对', '有差异'].map((value) => ({ label: value, value })),
  },
  { key: 'tradeTime', label: '交易时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'id', label: '渠道流水号', width: 175 },
  { key: 'platformFlowNo', label: '平台流水号', width: 175 },
  { key: 'orderId', label: '订单号', width: 155 },
  { key: 'channel', label: '支付方式', width: 100 },
  { key: 'tradeType', label: '交易类型', width: 100 },
  { key: 'amount', label: '交易金额', width: 130, align: 'right' },
  { key: 'fee', label: '手续费', width: 110, align: 'right' },
  { key: 'settleAmount', label: '结算金额', width: 130, align: 'right' },
  { key: 'settleBatch', label: '所属结算批次', width: 145 },
  { key: 'reconcileStatus', label: '对账状态', width: 110 },
  { key: 'tradeTime', label: '交易时间', width: 165 },
  { key: 'actions', label: '操作', width: 80, align: 'right' },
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
  const result = await mock.query('channelFlows', { page: 1, pageSize: 10000, sorter: { field: 'tradeTime', order: 'desc' } })
  const kwChannelFlowNo = String(filters.kwChannelFlowNo || '').trim().toLowerCase()
  const kwPlatformFlowNo = String(filters.kwPlatformFlowNo || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.channel && row.channel !== filters.channel) return false
    if (filters.tradeType && row.tradeType !== filters.tradeType) return false
    if (filters.reconcileStatus && row.reconcileStatus !== filters.reconcileStatus) return false
    if (kwChannelFlowNo && !String(row.id ?? '').toLowerCase().includes(kwChannelFlowNo)) return false
    if (kwPlatformFlowNo && !String(row.platformFlowNo ?? '').toLowerCase().includes(kwPlatformFlowNo)) return false
    if (!inDateRange(row.tradeTime, filters.tradeTime)) return false
    return true
  })
  summary.count = rows.length
  summary.amount = roundMoney(rows.reduce((sum, row) => sum + Number(row.amount || 0), 0))
  summary.fee = roundMoney(rows.reduce((sum, row) => sum + Number(row.fee || 0), 0))
  summary.settle = roundMoney(rows.reduce((sum, row) => sum + Number(row.settleAmount || 0), 0))
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = { ...row }
  detailVisible.value = true
}

loadDictOptions('dict.pay_method').then((options) => { channelOptions.value = options })
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.summary { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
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
</style>
