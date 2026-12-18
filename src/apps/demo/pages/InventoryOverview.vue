<template>
  <div class="overview-grid">
    <SummaryBar :items="summaryItems" />
    <section class="overview-panel">
      <h3>分类分布<InfoTip text="按商品分类统计在库克重与库存成本，克重按千克、金额按万元展示；条形长度按成本占比" /></h3>
      <div v-for="cat in categoryRows" :key="cat.key" class="cat-row">
        <span class="cat-name">{{ cat.name }}</span>
        <div class="cat-bar-track"><span class="cat-bar" :style="{ width: cat.barWidth }"></span></div>
        <span class="cat-meta">{{ kgText(cat.grams) }} · ¥{{ money(cat.cost / 10000) }} 万 · 占 {{ cat.costPct }}</span>
      </div>
      <div v-if="!categoryRows.length" class="overview-empty">暂无在库库存</div>
    </section>
  </div>

  <ListPage ref="listRef" title="库存总览" :fields="fields" :columns="columns" :request="request">
    <template #cell-product="{ row }">
      <div v-if="row.group" class="spu-group">
        <strong>{{ row.name }}</strong>
        <span class="tag tag-gray">{{ row.skuCount }} 个 SKU</span>
      </div>
      <div v-else class="product-cell sku-cell">
        <span class="tree-branch"></span>
        <img class="product-img" :src="row.image" alt="" />
        <div class="cell-main"><strong>{{ row.name }}</strong></div>
      </div>
    </template>
    <template #cell-spuCode="{ row }">
      <span v-if="row.group" class="mono">{{ row.spuId }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-skuCode="{ row }">
      <span v-if="!row.group" class="mono">{{ row.skuCode }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-unitGrams="{ row }">
      <span v-if="!row.group">{{ row.unitGrams }} g</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-inStock="{ row }">
      <div class="quantity-cell"><strong>{{ row.pieces }} 件</strong><span>{{ row.grams }} g</span></div>
    </template>
    <template #cell-locked="{ row }">
      <div v-if="Number(row.lockedPieces) > 0" class="quantity-cell">
        <button v-if="!row.group" class="lock-link" type="button" title="查看订单占用明细" @click="openLocks(row)">{{ row.lockedPieces }} 件</button>
        <strong v-else>{{ row.lockedPieces }} 件</strong>
        <span>{{ row.lockedGrams }} g</span>
      </div>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-available="{ row }">
      <div class="quantity-cell" :class="{ 'text-red': !row.group && row.stockStatus !== '充足' }">
        <strong>{{ row.availablePieces }} 件</strong><span>{{ row.availableGrams }} g</span>
      </div>
    </template>
    <template #cell-batchInfo="{ row }">
      <div class="cell-main">
        <span>{{ row.batchCount }} 个批次</span>
        <small v-if="row.earliest">最早入库 {{ formatDateTime(row.earliest).slice(0, 10) }}</small>
        <small v-else>暂无批次</small>
      </div>
    </template>
    <template #cell-unitCost="{ row }">
      <span v-if="row.unitCost > 0">¥{{ money(row.unitCost) }}/克</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-stockValue="{ row }">
      <span v-if="row.totalCost > 0">¥{{ money(row.totalCost) }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-stockStatus="{ row }">
      <span v-if="row.group" class="text-muted">{{ row.availableSkuCount }}/{{ row.skuCount }} 可售</span>
      <div v-else class="cell-main">
        <StatusTag :status="row.stockStatus" :type="statusType(row.stockStatus)" />
        <small v-if="row.stockStatus === '低库存'">低于预警阈值 {{ row.threshold }} 件</small>
      </div>
    </template>
    <template #cell-actions="{ row }">
      <button v-if="!row.group" class="btn btn-text" :disabled="!row.batchCount" @click="goBatch(row)">查看批次</button>
    </template>
  </ListPage>

  <LockDetailModal v-model:visible="lockVisible" :locks="activeLocks" scope-label="商品" />
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import LockDetailModal from './LockDetailModal.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, PRODUCT_CATEGORY_NAMES } from '../mock.js'
import { categoryScope, categorySelectOptions } from '../categoryTree.js'
import { aggregateBatches, loadProductPickerContext, roundGram, roundMoney, WAREHOUSE_NAME } from '../inventory-store.js'

const router = useRouter()
const listRef = ref(null)
const lockVisible = ref(false)
const activeLocks = ref([])
const summary = reactive({ stockedSku: 0, availablePieces: 0, availableGrams: 0, lockedPieces: 0, lockedGrams: 0, cost: 0 })

/** 汇总卡单位换算：克重按千克展示、金额按万元展示 */
function kgText(grams) {
  return `${money(Number(grams || 0) / 1000)} 千克`
}

const summaryItems = computed(() => [
  { label: '在库 SKU 数', value: summary.stockedSku, tip: '当前有在库库存的商品数量' },
  { label: '可用库存', value: `${summary.availablePieces} 件 / ${kgText(summary.availableGrams)}`, tip: '可用 = 在库 − 锁定占用，可正常接单的数量；克重按千克展示' },
  { label: '锁定占用', value: `${summary.lockedPieces} 件 / ${kgText(summary.lockedGrams)}`, tip: '待发货订单锁定的数量，确认发货后自动释放；克重按千克展示' },
  { label: '库存成本总额', value: `¥${money(summary.cost / 10000)} 万`, tip: '全部批次剩余克重 × 批次单位成本合计，按历史采购成本口径；金额按万元展示' },
])

/** 商品分类：复用商品管理的分类树，下拉按层级缩进、筛选命中下级分类 */
const categoryList = ref([])
const categoryOptions = ref([])

async function loadCategoryOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } })
  categoryList.value = result.list
  categoryOptions.value = categorySelectOptions(result.list.filter((item) => item.status === '启用'))
}

const warehouseOptions = [{ label: WAREHOUSE_NAME, value: WAREHOUSE_NAME }]
const fields = computed(() => [
  { key: 'warehouse', label: '仓库', type: 'select', options: warehouseOptions },
  { key: 'kwProduct', label: '商品', placeholder: '商品名称 / 编号' },
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'stockStatus', label: '库存状态', type: 'select', options: ['充足', '低库存', '售罄'].map((value) => ({ label: value, value })) },
])
const columns = [
  { key: 'product', label: '商品信息', minWidth: 200, tip: 'SPU 行展示款式与规格数，SKU 行展示商品图与名称' },
  { key: 'spuCode', label: 'SPU 编码', width: 132, tip: '一个款式一个 SPU 编码，同款所有 SKU 共用' },
  { key: 'skuCode', label: 'SKU 编码', width: 158, tip: 'SKU 编码为库存批次与出入库单据的唯一关联键' },
  { key: 'unitGrams', label: '克重', width: 70, align: 'right', tip: '单个 SKU 的克重规格' },
  { key: 'inStock', label: '在库', width: 105, tip: '当前在库件数与克重（含被订单锁定部分）；SPU 行汇总同款全部 SKU' },
  { key: 'locked', label: '锁定占用', width: 105, tip: '待发货订单锁定的数量，确认发货后自动释放；SKU 行点击可查看占用订单明细' },
  { key: 'available', label: '可用', width: 105, tip: '可用 = 在库 − 锁定占用，可正常接单的数量' },
  { key: 'batchInfo', label: '批次分布', width: 140, tip: '在库批次数量与最早入库时间，FIFO 先进先出按入库时间先后扣减' },
  { key: 'unitCost', label: '加权单位成本', width: 115, align: 'right', tip: '各批次成本按剩余克重加权平均的每克成本' },
  { key: 'stockValue', label: '库存金额', width: 110, align: 'right', tip: '库存金额 = 批次单位成本 × 在库克重合计' },
  { key: 'stockStatus', label: '库存状态', width: 105, tip: 'SKU 按可用库存与预警阈值判断；SPU 行展示可售 SKU 数' },
  { key: 'actions', label: '操作', width: 90, align: 'right' },
]

function statusType(status) {
  return status === '售罄' ? 'danger' : status === '低库存' ? 'warning' : 'success'
}

/** SPU 父行汇总同款全部 SKU 的数量、成本与批次，SKU 子行保留规格明细 */
function buildSpuGroups(rows) {
  const grouped = new Map()
  rows.forEach((row) => {
    const key = String(row.spuId || '未归集')
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(row)
  })
  return [...grouped.values()].map((items) => {
    const skuRows = items.sort((a, b) => Number(a.unitGrams) - Number(b.unitGrams))
    const first = skuRows[0]
    const sum = (key) => skuRows.reduce((total, row) => total + Number(row[key] || 0), 0)
    const grams = roundGram(sum('grams'))
    const totalCost = roundMoney(sum('totalCost'))
    return {
      id: `spu:${first.spuId || '未归集'}`,
      group: true,
      spuId: first.spuId || '—',
      name: first.name,
      skuCount: skuRows.length,
      pieces: sum('pieces'),
      grams,
      lockedPieces: sum('lockedPieces'),
      lockedGrams: roundGram(sum('lockedGrams')),
      availablePieces: sum('availablePieces'),
      availableGrams: roundGram(sum('availableGrams')),
      totalCost,
      unitCost: grams > 0 ? roundMoney(totalCost / grams) : 0,
      batchCount: sum('batchCount'),
      earliest: skuRows.map((row) => row.earliest).filter(Boolean).sort()[0] || '',
      availableSkuCount: skuRows.filter((row) => Number(row.availablePieces) > 0).length,
      skuRows,
    }
  }).sort((a, b) => Number(b.totalCost || 0) - Number(a.totalCost || 0))
}

/** 按 SKU 汇总库存，再按 SPU 分组；分页以 SPU 款式为单位 */
async function request(params) {
  const { page = 1, pageSize = 10, warehouse = '', kwProduct = '', category = '', stockStatus = '' } = params
  const context = await loadProductPickerContext()
  const { products } = context
  const batches = warehouse ? context.batches.filter((batch) => batch.warehouse === warehouse) : context.batches
  const stockMap = warehouse ? aggregateBatches(batches) : context.stockMap
  const lower = (value) => String(value ?? '').toLowerCase()
  const scope = category ? categoryScope(categoryList.value, category) : null
  const rows = products
    .map((product) => {
      const entry = stockMap[product.id] || {
        pieces: 0, grams: 0, lockedPieces: 0, lockedGrams: 0, availablePieces: 0, availableGrams: 0, totalCost: 0, unitCost: 0,
      }
      const productBatches = batches
        .filter((batch) => batch.productId === product.id && Number(batch.remainingPieces) > 0)
        .sort((a, b) => String(a.inDate).localeCompare(String(b.inDate)))
      const stockStatus = Number(entry.availablePieces) <= 0
        ? '售罄'
        : Number(entry.availablePieces) <= Number(product.threshold || 0) ? '低库存' : '充足'
      return {
        ...product,
        ...entry,
        skuCode: product.skuCode || product.id,
        unitGrams: Number(product.grams),
        batchCount: productBatches.length,
        earliest: productBatches[0]?.inDate || '',
        stockStatus,
      }
    })
    .filter((row) => {
      if (kwProduct && !lower(row.name).includes(lower(kwProduct)) && !lower(row.skuCode).includes(lower(kwProduct)) && !lower(row.spuId).includes(lower(kwProduct))) return false
      // 选中一级分类时连同下级分类下的商品一起命中，选中二级分类时只命中该分类
      if (scope && !scope.has(String(row.category)) && !scope.has(String(row.subCategory))) return false
      if (stockStatus && row.stockStatus !== stockStatus) return false
      return true
    })
  const groups = buildSpuGroups(rows)
  const pageGroups = groups.slice((page - 1) * pageSize, page * pageSize)
  const list = pageGroups.flatMap(({ skuRows, ...group }) => [group, ...skuRows])
  return { list, total: groups.length }
}

/** 分类分布：按在库克重与库存成本聚合，成本占比驱动条形（数据在 loadSummary 中缓存） */
const categoryRows = computed(() => categoryCache.value)
const categoryCache = ref([])

async function loadSummary() {
  const { products, batches, stockMap } = await loadProductPickerContext()
  const rows = products.map((product) => ({ ...product, ...(stockMap[product.id] || {}) }))
  const stocked = rows.filter((row) => Number(row.pieces || 0) > 0)
  summary.stockedSku = stocked.length
  summary.availablePieces = stocked.reduce((sum, row) => sum + Number(row.availablePieces || 0), 0)
  summary.availableGrams = stocked.reduce((sum, row) => sum + Number(row.availableGrams || 0), 0)
  summary.lockedPieces = stocked.reduce((sum, row) => sum + Number(row.lockedPieces || 0), 0)
  summary.lockedGrams = stocked.reduce((sum, row) => sum + Number(row.lockedGrams || 0), 0)
  summary.cost = stocked.reduce((sum, row) => sum + Number(row.totalCost || 0), 0)

  const catMap = {}
  stocked.forEach((row) => {
    const name = PRODUCT_CATEGORY_NAMES[row.category] || row.category
    const cat = catMap[name] || { key: name, name, grams: 0, cost: 0 }
    cat.grams += Number(row.grams || 0)
    cat.cost += Number(row.totalCost || 0)
    catMap[name] = cat
  })
  categoryCache.value = Object.values(catMap)
    .sort((a, b) => b.cost - a.cost)
    .map((cat) => {
      const pct = summary.cost > 0 ? Math.round((cat.cost / summary.cost) * 1000) / 10 : 0
      return { ...cat, grams: Math.round(cat.grams * 1000) / 1000, costPct: `${pct}%`, barWidth: `${Math.max(2, pct)}%` }
    })
}

async function openLocks(row) {
  const result = await mock.query('inventoryLocks', { page: 1, pageSize: 1000 })
  activeLocks.value = result.list.filter((item) => item.productId === row.id)
  lockVisible.value = true
}

function goBatch(row) {
  router.push({ path: '/admin/product-batch', query: { productId: row.id } })
}

onMounted(() => {
  loadCategoryOptions()
  loadSummary()
})
</script>

<style scoped>
.overview-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); align-items: stretch; margin-bottom: var(--space-md); }
.overview-grid :deep(.summary-bar) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-content: center; gap: var(--space-md) var(--space-lg); height: 100%; margin-bottom: 0; padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); box-shadow: none; }
.overview-grid :deep(.summary-item) { flex-direction: column; align-items: flex-start; gap: 2px; min-width: 0; padding: 0; border-left: none; }
.overview-grid :deep(.summary-value) { font-size: clamp(16px, 1.4vw, 20px); white-space: nowrap; }
.overview-panel { padding: var(--space-md) var(--space-lg); background: var(--bg-card); border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.overview-panel h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); display: flex; align-items: center; }
.cat-row { display: grid; grid-template-columns: 76px 1fr auto; gap: var(--space-sm); align-items: center; padding: 5px 0; font-size: var(--fs-12); }
.cat-name { color: var(--text-main); }
.cat-bar-track { height: 10px; background: var(--bg-muted); border-radius: 999px; overflow: hidden; }
.cat-bar { display: block; height: 100%; background: var(--color-primary); border-radius: 999px; transition: width 0.3s; }
.cat-meta { color: var(--text-muted); white-space: nowrap; }
.overview-empty { padding: var(--space-lg) 0; color: var(--text-muted); font-size: var(--fs-12); text-align: center; }
.spu-group { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.spu-group strong { font-size: var(--fs-13); font-weight: 600; }
.product-cell { display: flex; align-items: center; gap: var(--space-sm); }
.sku-cell { padding-left: 18px; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 2px; background: var(--border-color); }
.product-img { width: 34px; height: 34px; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--border-light); background: var(--bg-muted); flex: 0 0 auto; }
.cell-main { display: flex; flex-direction: column; gap: 2px; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); }
.quantity-cell { display: flex; flex-direction: column; gap: 2px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.quantity-cell strong { font-weight: 500; }
.quantity-cell span { color: var(--text-secondary); font-size: var(--fs-12); }
.lock-link { align-self: flex-start; padding: 0; border: none; background: none; color: var(--color-primary); font-size: var(--fs-12); cursor: pointer; }
.lock-link:hover { text-decoration: underline; }
.text-muted { color: var(--text-muted); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); white-space: nowrap; }
</style>
