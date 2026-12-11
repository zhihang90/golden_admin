<template>
  <ListPage
    ref="listRef"
    title="客户资金流水"
    description="钱包余额变动明细，收入为正、支出为负"
    :fields="fields"
    :columns="columns"
    :request="request"
    :page-size="10"
    empty-text="暂无资金流水"
  >
    <template #toolbar>
      <div class="summary">
        <span>收入合计 <strong class="income">+¥{{ money(summary.income) }}</strong></span>
        <span>支出合计 <strong class="expense">-¥{{ money(summary.expense) }}</strong></span>
      </div>
    </template>
    <template #actions>
      <button v-permission="'wallet:export'" class="btn" type="button" @click="exportFlow">导出流水</button>
    </template>
    <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
    <template #cell-memberName="{ row }">
      <div class="goods-cell"><span>{{ row.memberName }}</span><span class="sub">{{ row.phone }}</span></div>
    </template>
    <template #cell-scene="{ value }"><span class="tag tag-info">{{ value }}</span></template>
    <template #cell-amount="{ value }">
      <strong :class="Number(value) > 0 ? 'income' : 'expense'">{{ Number(value) > 0 ? '+' : '' }}{{ money(value) }}</strong>
    </template>
    <template #cell-balance="{ value }">¥{{ money(value) }}</template>
    <template #cell-bizNo="{ value }"><span class="mono">{{ value }}</span></template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
  </ListPage>
</template>

<script setup>
import { reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows, roundMoney } from '../mock.js'

const listRef = ref(null)
const summary = reactive({ income: 0, expense: 0 })
const fields = [
  { key: 'kwMember', label: '会员', placeholder: '请输入会员姓名' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'kwBizNo', label: '关联单号', placeholder: '请输入关联单号' },
  { key: 'scene', label: '变动事项', type: 'select', options: ['充值', '提现', '购金支付', '售后退款'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '变动时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '流水号', width: 165 },
  { key: 'memberName', label: '会员', width: 140 },
  { key: 'scene', label: '变动事项', width: 110 },
  { key: 'amount', label: '变动金额', width: 130, align: 'right' },
  { key: 'balance', label: '变动后余额', width: 130, align: 'right' },
  { key: 'bizNo', label: '关联单号', width: 170 },
  { key: 'createdAt', label: '变动时间', width: 150 },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('fundFlows', { page: 1, pageSize: 10000, sorter: { field: 'createdAt', order: 'desc' } })
  const kwMember = String(filters.kwMember || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const kwBizNo = String(filters.kwBizNo || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.scene && row.scene !== filters.scene) return false
    if (kwMember && !String(row.memberName ?? '').toLowerCase().includes(kwMember)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (kwBizNo && !String(row.bizNo ?? '').toLowerCase().includes(kwBizNo)) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    return true
  })
  summary.income = roundMoney(rows.filter((row) => Number(row.amount) > 0).reduce((sum, row) => sum + Number(row.amount), 0))
  summary.expense = roundMoney(Math.abs(rows.filter((row) => Number(row.amount) < 0).reduce((sum, row) => sum + Number(row.amount), 0)))
  return paginateRows(rows, page, pageSize)
}

function exportFlow() {
  showToast('对账文件已生成，导出范围与当前筛选一致')
}
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.summary { display: flex; align-items: center; gap: var(--space-xl); color: var(--text-muted); font-size: var(--fs-12); }
.summary strong { font-variant-numeric: tabular-nums; }
.income { color: var(--color-success); }
.expense { color: var(--color-danger); }
</style>
