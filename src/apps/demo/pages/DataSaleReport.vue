<template>
  <ListPage
    ref="listRef"
    title="销售报表"
    description="按日与支付方式汇总销售订单、买家与退款数据"
    :fields="fields"
    :columns="columns"
    :request="request"
    :page-size="10"
    empty-text="暂无销售报表数据"
  >
    <template #toolbar>
      <div class="summary-line">
        <span>净销售额 <strong>¥{{ money(summary.netAmount) }}</strong></span>
        <span>订单量 <strong>{{ summary.orderCount }}</strong> 笔</span>
        <span>退款 <strong class="text-red">¥{{ money(summary.refundAmount) }}</strong></span>
        <span>客单价 <strong>¥{{ money(summary.avgOrderAmount) }}</strong></span>
      </div>
    </template>
    <template #cell-date="{ value }">{{ value }}</template>
    <template #cell-channel="{ value }">
      <span class="channel-tag" :class="channelClass(value)">{{ value }}</span>
    </template>
    <template #cell-orderCount="{ value }">{{ value }} 笔</template>
    <template #cell-newBuyerCount="{ value }">{{ value }} 人</template>
    <template #cell-goodsAmount="{ value }">¥{{ money(value) }}</template>
    <template #cell-refundAmount="{ value }">
      <span :class="{ 'text-red': Number(value) > 0 }">¥{{ money(value) }}</span>
    </template>
    <template #cell-netAmount="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
    <template #cell-avgOrderAmount="{ value }">¥{{ money(value) }}</template>
  </ListPage>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import { loadDictOptions } from '../dicts.js'
import { mock, paginateRows } from '../mock.js'
import { formatMoney as money } from '../../../framework/utils/money.js'

const listRef = ref(null)
const channelOptions = ref([])
const summary = reactive({ netAmount: 0, orderCount: 0, refundAmount: 0, avgOrderAmount: 0 })

const fields = computed(() => [
  { key: 'date', label: '日期', type: 'dateRange', width: 320 },
  { key: 'channel', label: '支付方式', type: 'select', options: channelOptions.value },
])
const columns = [
  { key: 'date', label: '日期', width: 130 },
  { key: 'channel', label: '支付方式', width: 120 },
  { key: 'orderCount', label: '订单量', width: 100, align: 'right' },
  { key: 'newBuyerCount', label: '新买家', width: 100, align: 'right' },
  { key: 'goodsAmount', label: '商品金额', width: 130, align: 'right' },
  { key: 'refundAmount', label: '退款金额', width: 130, align: 'right' },
  { key: 'netAmount', label: '净销售额', width: 140, align: 'right' },
  { key: 'avgOrderAmount', label: '客单价', width: 120, align: 'right' },
]

function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
function channelClass(channel) {
  if (channel === '微信支付') return 'wechat'
  if (channel === '支付宝') return 'alipay'
  if (channel === '钱包支付') return 'wallet'
  if (channel === '云闪付') return 'unionpay'
  return 'bank'
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('saleReportDaily', { page: 1, pageSize: 10000 })
  const rows = result.list
    .filter((row) => {
      if (filters.channel && row.channel !== filters.channel) return false
      if (!inDateRange(row.date, filters.date)) return false
      return true
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.channel.localeCompare(b.channel))
  const orderCount = rows.reduce((sum, row) => sum + Number(row.orderCount || 0), 0)
  const netAmount = rows.reduce((sum, row) => sum + Number(row.netAmount || 0), 0)
  summary.orderCount = orderCount
  summary.netAmount = netAmount
  summary.refundAmount = rows.reduce((sum, row) => sum + Number(row.refundAmount || 0), 0)
  summary.avgOrderAmount = orderCount ? netAmount / orderCount : 0
  return paginateRows(rows, page, pageSize)
}

onMounted(() => {
  loadDictOptions('dict.pay_method').then((options) => { channelOptions.value = options })
  listRef.value?.refresh()
})
onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.summary-line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary-line strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
.summary-line strong.text-red { color: var(--color-danger); }
.channel-tag { display: inline-flex; align-items: center; height: 22px; padding: 0 var(--space-sm); border-radius: var(--radius-sm); font-size: var(--fs-12); }
.channel-tag.wechat { background: rgba(7, 193, 96, 0.12); color: #07934b; }
.channel-tag.alipay { background: rgba(22, 119, 255, 0.12); color: #1677ff; }
.channel-tag.bank { background: var(--bg-muted); color: var(--text-secondary); }
.channel-tag.wallet { background: rgba(250, 140, 22, 0.14); color: #b35c00; }
.channel-tag.unionpay { background: rgba(229, 0, 18, 0.1); color: #c01522; }
.amount { color: var(--color-primary); font-variant-numeric: tabular-nums; }
.text-red { color: var(--color-danger); }
</style>
