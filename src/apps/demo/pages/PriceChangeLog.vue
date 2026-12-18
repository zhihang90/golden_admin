<template>
  <ListPage
    title="调价记录"
    description="记录价格本的版本变更，包含客户类型、计价方式与操作人"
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
    <template #cell-customerType="{ value }"><span class="tag" :class="value === 'enterprise' ? 'tag-warning' : 'tag-info'">{{ value === 'enterprise' ? '企业' : '个人' }}</span></template>
    <template #cell-pricing="{ row }">
      <div class="price-lines">
        <span>{{ row.pricingMethod === 'fixed' ? '固定价' : '金价联动公式' }}</span>
        <span v-if="row.pricingMethod === 'fixed'">固定 ¥{{ money(row.fixedPriceUnit) }}/克</span>
        <span v-else>加价率 {{ percent(row.markRate) }} · 工费 ¥{{ money(row.craftFee) }}/克</span>
      </div>
    </template>
    <template #cell-minPrice="{ value }">{{ value ? `¥${money(value)}/克` : '不设限' }}</template>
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
  { key: 'kwRule', label: '价格行名称 / 编码', placeholder: '请输入名称或编码' },
  { key: 'category', label: '商品分类', type: 'select', options: categories.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'createdAt', label: '变更时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'info', label: '价格行', minWidth: 220 },
  { key: 'version', label: '版本', width: 80 },
  { key: 'category', label: '商品分类', width: 100 },
  { key: 'customerType', label: '客户类型', width: 90 },
  { key: 'pricing', label: '计价方式 / 参数', minWidth: 190 },
  { key: 'minPrice', label: '最低限价', width: 110 },
  { key: 'changeReason', label: '变更说明', minWidth: 160 },
  { key: 'operator', label: '操作人', width: 90 },
  { key: 'createdAt', label: '变更时间', width: 150 },
]

function percent(value) { return Number((Number(value || 0) * 100).toFixed(2)) }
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
