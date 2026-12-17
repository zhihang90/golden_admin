<template>
  <ListPage
    ref="listRef"
    title="每日销售明细"
    description="按订单维度汇总每日销售明细，含成本价与成交时刻金价，仅统计已支付订单"
    :fields="fields"
    :columns="columns"
    :request="request"
    :page-size="20"
    :summary="summary"
    empty-text="暂无销售明细数据"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportReport">导出 Excel</button>
    </template>
    <template #cell-index="{ index }">{{ index + 1 }}</template>
    <template #cell-productCodes="{ value }">
      <span class="mono">{{ value }}</span>
    </template>
  </ListPage>
</template>

<script setup>
import { computed, onActivated, onMounted, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows, roundMoney } from '../mock.js'
import { loadCostContext, schemeCost } from '../costModel.js'
import { categorySelectOptions, categoryScope } from '../categoryTree.js'

const listRef = ref(null)
const categoryOptions = ref([])
const categoryList = ref([])
const costContext = ref(null)
const summary = ref(null)
const exportCount = ref(0)

function todayStr() {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

const fields = computed(() => [
  { key: 'date', label: '销售日期', type: 'dateRange', width: 320, default: [todayStr(), todayStr()] },
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value },
  { key: 'userName', label: '客户名称', placeholder: '请输入客户名称' },
  { key: 'orderId', label: '订单号', placeholder: '请输入订单号' },
])

const columns = [
  { key: 'index', label: '序号', width: 70, align: 'center' },
  { key: 'paidAt', label: '销售时间', width: 160, tip: '订单支付完成时间；仅统计已支付、已完成的订单，待支付与已取消订单不计入。', formatter: (value) => formatDateTime(value) },
  { key: 'productCodes', label: '商品编号', minWidth: 160, tip: '商品主编号；一单含多个商品时合并为一行展示，多个编号用顿号分隔。' },
  { key: 'quantity', label: '数量', width: 90, align: 'right', tip: '订单商品总件数。\n计算公式：Σ 各商品购买数量。' },
  { key: 'weight', label: '重量(克)', width: 110, align: 'right', tip: '订单黄金总克重。\n计算公式：Σ(单品克重 × 购买数量)。', formatter: (value) => Number(value || 0).toFixed(2) },
  { key: 'goodsAmount', label: '订单金额', width: 130, align: 'right', tip: '商品原价合计，不含优惠与抵扣。\n计算公式：Σ(单品售价 × 购买数量)。', formatter: (value) => `¥${money(value)}` },
  { key: 'totalAmount', label: '实际支付金额', width: 140, align: 'right', tip: '用户实付金额；当前版本无优惠、券与积分抵扣，实际支付金额等于订单金额。', formatter: (value) => `¥${money(value)}` },
  { key: 'costPrice', label: '成本价', width: 130, align: 'right', tip: '订单商品全成本合计，含金料本金、加工费、物流包装、税费、支付结算等，按成交时刻上金所价测算。\n计算公式：Σ 各商品全成本。', formatter: (value) => `¥${money(value)}` },
  { key: 'marketPrice', label: '上金所实时价', width: 130, align: 'right', tip: '成交时刻上海黄金交易所 Au99.99 报价（元/克），为订单生成时的金价快照。', formatter: (value) => (value === null || value === undefined ? '-' : Number(value).toFixed(2)) },
  { key: 'salePrice', label: '销售基础金价', width: 130, align: 'right', tip: '成交时刻销售基础金价（元/克），为订单生成时的金价快照。\n计算公式：上金所实时价 + 22。', formatter: (value) => (value === null || value === undefined ? '-' : Number(value).toFixed(2)) },
]

function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

/** 单个商品行的全成本（含税费/运费），按成交时刻上金所价测算 */
function itemCost(item, variantMap, ruleMap) {
  const variant = variantMap[item.variantId]
  const rule = variant ? ruleMap[variant.ruleId] : null
  if (!rule) return 0
  const cost = schemeCost(costContext.value, rule.category, item.grams, Number(item.marketPrice || 0))
  return cost ? Number(cost.totalCost || 0) * Number(item.quantity || 1) : 0
}

function buildRow(order, variantMap, ruleMap) {
  const items = order.items || []
  const productCodes = [...new Set(items.map((item) => item.productId))].join('、')
  const quantity = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  const weight = roundMoney(items.reduce((sum, item) => sum + Number(item.grams || 0) * Number(item.quantity || 0), 0))
  const costPrice = roundMoney(items.reduce((sum, item) => sum + itemCost(item, variantMap, ruleMap), 0))
  return {
    id: order.id,
    paidAt: order.paidAt,
    productCodes,
    quantity,
    weight,
    goodsAmount: Number(order.goodsAmount || 0),
    totalAmount: Number(order.totalAmount || 0),
    costPrice,
    marketPrice: items[0]?.marketPrice ?? null,
    salePrice: items[0]?.salePrice ?? null,
  }
}

async function request(params) {
  const { page = 1, pageSize = 20, ...filters } = params
  const [orderResult, variantResult, ruleResult, productResult, context] = await Promise.all([
    mock.query('salesOrders', { page: 1, pageSize: 10000 }),
    mock.query('productVariants', { page: 1, pageSize: 10000 }),
    mock.query('salePremiumRules', { page: 1, pageSize: 10000 }),
    mock.query('products', { page: 1, pageSize: 1000 }),
    loadCostContext(),
  ])
  costContext.value = context
  const variantMap = Object.fromEntries(variantResult.list.map((v) => [v.id, v]))
  const ruleMap = Object.fromEntries(ruleResult.list.map((r) => [r.id, r]))
  const productMap = Object.fromEntries(productResult.list.map((p) => [p.id, p]))

  const scope = filters.category ? categoryScope(categoryList.value, filters.category) : null
  const lower = (value) => String(value ?? '').toLowerCase()

  const rows = orderResult.list
    // 仅统计已支付 / 已完成订单：以支付完成时间为准
    .filter((order) => order.paidAt)
    .filter((order) => {
      if (filters.orderId && !lower(order.id).includes(lower(filters.orderId))) return false
      if (filters.userName && !lower(order.userName).includes(lower(filters.userName))) return false
      if (!inDateRange(order.paidAt, filters.date)) return false
      if (scope) {
        const hit = (order.items || []).some((item) => {
          const product = productMap[item.productId]
          return product && (scope.has(String(product.category)) || scope.has(String(product.subCategory || '')))
        })
        if (!hit) return false
      }
      return true
    })
    .map((order) => buildRow(order, variantMap, ruleMap))
    .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt))

  exportCount.value = rows.length
  summary.value = {
    quantity: rows.reduce((sum, row) => sum + Number(row.quantity || 0), 0),
    weight: roundMoney(rows.reduce((sum, row) => sum + Number(row.weight || 0), 0)),
    goodsAmount: roundMoney(rows.reduce((sum, row) => sum + Number(row.goodsAmount || 0), 0)),
    totalAmount: roundMoney(rows.reduce((sum, row) => sum + Number(row.totalAmount || 0), 0)),
    costPrice: roundMoney(rows.reduce((sum, row) => sum + Number(row.costPrice || 0), 0)),
  }

  return paginateRows(rows, page, pageSize)
}

function exportReport() {
  if (!exportCount.value) {
    showToast('当前筛选条件下没有可导出的销售明细')
    return
  }
  showToast(`已导出当前筛选范围的每日销售明细，共 ${exportCount.value} 笔订单`)
}

async function loadCategories() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, status: '启用' })
  categoryList.value = result.list
  categoryOptions.value = categorySelectOptions(result.list)
}

onMounted(() => {
  loadCategories()
  listRef.value?.refresh()
})
onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.mono { font-variant-numeric: tabular-nums; }
</style>
