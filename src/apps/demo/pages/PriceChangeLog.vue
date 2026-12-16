<template>
  <ListPage
    title="调价记录"
    description="记录定价规则的版本变更，包含调价方式、工费与操作人"
    :fields="fields"
    :columns="columns"
    :request="request"
    empty-text="暂无调价记录"
  >
    <template #cell-info="{ row }">
      <div class="rule-info">
        <strong>{{ row.name }}</strong>
        <span class="rule-code">{{ row.code }}</span>
      </div>
    </template>
    <template #cell-version="{ value }"><span class="tag tag-info">{{ value }}</span></template>
    <template #cell-category="{ value }"><span class="tag tag-gray">{{ categoryName(value) }}</span></template>
    <template #cell-individualPrice="{ row }">
      <div class="price-lines">
        <span>{{ premiumText(row) }}</span>
        <span>工费 ¥{{ money(row.craftFee) }}/克</span>
      </div>
    </template>
    <template #cell-enterprisePrice="{ row }">
      <div class="price-lines">
        <span>{{ row.enterprisePrice ? enterpriseText(row) : '同个人价' }}</span>
        <span>工费 ¥{{ money(row.enterprisePrice?.craftFee ?? row.craftFee) }}/克</span>
      </div>
    </template>
    <template #cell-changeReason="{ value }">{{ value || '-' }}</template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
  </ListPage>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'
import { categorySelectOptions } from '../categoryTree.js'

const categories = ref([])
const fields = computed(() => [
  { key: 'kwRule', label: '规则名称 / 编码', placeholder: '请输入规则名称或编码' },
  { key: 'category', label: '商品分类', type: 'select', options: categories.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'createdAt', label: '变更时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'info', label: '规则信息', minWidth: 200 },
  { key: 'version', label: '版本', width: 80 },
  { key: 'category', label: '商品分类', width: 100 },
  { key: 'individualPrice', label: '个人用户价', width: 140 },
  { key: 'enterprisePrice', label: '企业用户价', width: 150 },
  { key: 'changeReason', label: '变更说明', minWidth: 160 },
  { key: 'operator', label: '操作人', width: 90 },
  { key: 'createdAt', label: '变更时间', width: 150 },
]

function percent(value) { return Number((Number(value || 0) * 100).toFixed(2)) }
function premiumText(row) {
  return row?.premiumType === 'amount' ? `+¥${money(row.premiumAmount)}/g` : `+${percent(row?.premiumRate)}%`
}
function enterpriseText(row) {
  const config = row?.enterprisePrice
  if (!config) return '同个人价'
  return config.premiumType === 'amount' ? `+¥${money(config.premiumAmount)}/g` : `+${percent(config.premiumRate)}%`
}
function categoryName(code) {
  return categories.value.find((item) => item.code === code)?.name || '-'
}
function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, kwRule = '', ...filters } = params
  const result = await mock.query('salePremiumRuleVersions', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'createdAt', order: 'desc' },
  })
  const keyword = String(kwRule || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.category && row.category !== filters.category) return false
    if (!inDateRange(row.createdAt || row.effectiveAt, filters.createdAt)) return false
    if (keyword && !`${row.name ?? ''} ${row.code ?? ''}`.toLowerCase().includes(keyword)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

onMounted(async () => {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } })
  categories.value = categorySelectOptions(result.list)
})
</script>

<style scoped>
.rule-info { display: flex; flex-direction: column; gap: 2px; }
.rule-info strong { font-weight: 500; }
.rule-code { color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.price-lines { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
</style>
