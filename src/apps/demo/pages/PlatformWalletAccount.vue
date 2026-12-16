<template>
  <div class="account-page">
    <div class="account-grid">
      <section v-for="account in accounts" :key="account.id" class="card account-card">
        <div class="account-head">
          <strong>{{ account.name }}</strong>
          <span class="tag tag-info">{{ account.status }}</span>
        </div>
        <div class="account-balance">
          <span class="balance-label">账户余额（元）</span>
          <strong class="balance-value">¥{{ money(account.balance) }}</strong>
        </div>
        <div class="account-meta">
          <span>{{ account.bank }}</span>
          <span class="mono">{{ account.accountNo }}</span>
        </div>
        <p class="account-scene">{{ account.scene }}</p>
        <div class="account-foot">
          <span class="fs-12 text-muted">更新于 {{ formatDateTime(account.updatedAt) }}</span>
          <button class="btn btn-text" type="button" @click="goFlows(account)">查看流水</button>
        </div>
      </section>
    </div>

    <section ref="flowRef" class="flow-section">
      <div class="flow-head">
        <strong>资金流水</strong>
        <span class="fs-12 text-muted">平台钱包账户的资金变动明细，收入为正、支出为负</span>
      </div>
      <ListPage
        ref="listRef"
        title="资金流水"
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
        <template #cell-scene="{ value }"><span class="tag tag-info">{{ value }}</span></template>
        <template #cell-amount="{ value }">
          <strong :class="Number(value) > 0 ? 'income' : 'expense'">{{ Number(value) > 0 ? '+' : '' }}{{ money(value) }}</strong>
        </template>
        <template #cell-balance="{ value }">¥{{ money(value) }}</template>
        <template #cell-bizNo="{ value }"><span class="mono">{{ value }}</span></template>
        <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
      </ListPage>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const accounts = ref([])
const accountOptions = ref([])
const flowRef = ref(null)
const listRef = ref(null)
const summary = reactive({ income: 0, expense: 0 })
const fields = computed(() => [
  { key: 'kwAccount', label: '账户', type: 'select', options: accountOptions.value },
  { key: 'kwBizNo', label: '关联单号', placeholder: '请输入关联单号' },
  { key: 'scene', label: '变动事项', type: 'select', options: ['购金结转', '充值归集', '提现出款', '退款支出', '手续费入账'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '变动时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'id', label: '流水号', width: 165 },
  { key: 'accountName', label: '账户', width: 140 },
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
  const result = await mock.query('platformFundFlows', { page: 1, pageSize: 10000, sorter: { field: 'createdAt', order: 'desc' } })
  const kwBizNo = String(filters.kwBizNo || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.kwAccount && row.accountName !== filters.kwAccount) return false
    if (filters.scene && row.scene !== filters.scene) return false
    if (kwBizNo && !String(row.bizNo ?? '').toLowerCase().includes(kwBizNo)) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    return true
  })
  summary.income = rows.reduce((sum, row) => sum + (Number(row.amount) > 0 ? Number(row.amount) : 0), 0)
  summary.expense = rows.reduce((sum, row) => sum + (Number(row.amount) < 0 ? Math.abs(Number(row.amount)) : 0), 0)
  return paginateRows(rows, page, pageSize)
}

function goFlows(account) {
  listRef.value?.search({ kwAccount: account.name })
  flowRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function exportFlow() {
  showToast('已导出当前筛选的平台资金流水')
}

onMounted(async () => {
  const result = await mock.query('platformWalletAccounts', { page: 1, pageSize: 100 })
  accounts.value = result.list
  accountOptions.value = result.list.map((item) => ({ label: item.name, value: item.name }))
})
</script>

<style scoped>
.account-page { display: flex; flex-direction: column; gap: var(--space-lg); }
.account-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); }
.account-card { display: flex; flex-direction: column; gap: var(--space-md); padding: var(--space-lg) var(--space-xl); }
.account-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.account-head strong { color: var(--text-main); font-size: var(--fs-14); }
.account-balance { display: flex; flex-direction: column; gap: var(--space-xs); }
.balance-label { color: var(--text-muted); font-size: var(--fs-12); }
.balance-value { color: var(--text-main); font-size: 24px; font-weight: 600; }
.account-meta { display: flex; align-items: center; gap: var(--space-md); color: var(--text-secondary); font-size: var(--fs-13); }
.account-scene { margin: 0; color: var(--text-muted); font-size: var(--fs-12); }
.account-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding-top: var(--space-sm); border-top: 1px solid var(--border-light); }
.flow-section { display: flex; flex-direction: column; gap: var(--space-md); }
.flow-head { display: flex; align-items: baseline; gap: var(--space-md); }
.flow-head strong { color: var(--text-main); font-size: var(--fs-15); }
.summary { display: flex; align-items: center; gap: var(--space-lg); color: var(--text-secondary); font-size: var(--fs-13); }
.summary strong { font-weight: 600; }
.income { color: var(--color-success, #16a34a); }
.expense { color: var(--color-danger, #dc2626); }
</style>
