<template>
  <div class="tabs-bar">
    <button class="tabs-item" :class="{ active: activeTab === 'stock' }" @click="activeTab = 'stock'">库存明细</button>
    <button class="tabs-item" :class="{ active: activeTab === 'records' }" @click="activeTab = 'records'; recordRef?.refresh()">调整记录</button>
  </div>

  <div v-if="activeTab === 'stock'" class="stock-layout">
    <div class="stock-list">
      <ListPage ref="listRef" title="库存调整" description="按商品规格调整库存并保留变动流水" :fields="stockFields" :columns="stockColumns" :request="stockRequest">
        <template #cell-product="{ row }">
          <div v-if="row.type === 'product'" class="tree-product">
            <span class="goods-name text-bold">{{ row.productName }}</span>
            <span class="goods-sku">{{ row.productId }}<template v-if="row.subCategoryName"> · {{ row.subCategoryName }}</template> · {{ row.variantCount }} 个规格</span>
          </div>
          <div v-else class="tree-sku">
            <span class="tree-branch"></span>
            <span class="variant-pill">{{ row.grams }}g</span>
          </div>
        </template>
        <template #cell-stock="{ row }"><strong :class="row.type === 'sku' ? stockClass(row) : ''">{{ row.stock }}</strong></template>
        <template #cell-threshold="{ row }">{{ row.type === 'sku' ? row.threshold : '-' }}</template>
        <template #cell-stockStatus="{ row }"><StatusTag :status="row.stockStatus" :type="stockType(row)" /></template>
        <template #cell-status="{ row }"><StatusTag v-if="row.type === 'sku'" :status="row.status" /><span v-else class="text-muted">-</span></template>
        <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
        <template #cell-actions="{ row }">
          <div v-if="row.type === 'sku'" class="cell-actions">
            <button class="btn btn-text" :class="{ 'is-adjusting': target?.id === row.id }" @click="openAdjust(row)">
              {{ target?.id === row.id ? '调整中' : '调整库存' }}
            </button>
          </div>
        </template>
      </ListPage>
    </div>

    <aside class="stock-aside">
      <div class="aside-stats">
        <div v-for="item in summaryItems" :key="item.label" class="stat-card" :class="item.tone">
          <span class="stat-label">
            {{ item.label }}
            <span v-if="item.tip" class="stat-tip" tabindex="0" :aria-label="item.tip">i<span class="stat-tip-text">{{ item.tip }}</span></span>
          </span>
          <strong class="stat-value">{{ item.value }}</strong>
        </div>
      </div>
      <div class="aside-card">
        <div class="aside-head">
          <strong>调整规格库存</strong>
          <button v-if="target" class="btn btn-text" type="button" @click="target = null">取消</button>
        </div>
        <div v-if="target" class="form-stack">
          <div class="target-card">
            <div><strong>{{ target.productName }}</strong><span>{{ target.grams }}g · {{ target.id }}</span></div>
            <div class="current-stock"><span>当前库存</span><strong>{{ target.stock }}</strong></div>
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>调整方式</label>
            <ProSelect v-model="adjustForm.type" class="form-control">
              <option value="采购入库">采购入库</option>
              <option value="人工出库">人工出库</option>
              <option value="盘点调整">盘点调整</option>
            </ProSelect>
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>{{ adjustForm.type === '盘点调整' ? '盘点后库存' : '调整数量' }}</label>
            <input v-model.number="adjustForm.quantity" type="number" min="0" step="1" class="form-control" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>调整原因</label>
            <textarea v-model="adjustForm.reason" class="form-control" placeholder="请填写补货、出库或盘点原因"></textarea>
          </div>
          <div class="stock-preview">
            <span>调整后库存</span>
            <strong :class="{ 'text-red': resultStock <= target.threshold }">{{ resultStock }}</strong>
            <span v-if="resultStock <= target.threshold" class="tag tag-warning">将触发低库存预警</span>
          </div>
          <button class="btn btn-primary" type="button" :disabled="saving" @click="saveAdjustment">{{ saving ? '提交中…' : '确认调整' }}</button>
        </div>
        <div v-else class="aside-empty">点击左侧规格行的「调整库存」，自动填充该 SKU 的信息；调整后列表、汇总与调整记录同步更新。</div>
      </div>
    </aside>
  </div>

  <ListPage v-else ref="recordRef" title="库存调整记录" description="库存变动只读审计流水" :fields="recordFields" :columns="recordColumns" :request="recordRequest">
    <template #cell-changeQuantity="{ value }"><strong :class="value > 0 ? 'text-green' : 'text-red'">{{ value > 0 ? '+' : '' }}{{ value }}</strong></template>
    <template #cell-stockChange="{ row }"><span class="text-muted">{{ row.beforeStock }}</span><span class="change-arrow">→</span><strong>{{ row.afterStock }}</strong></template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
  </ListPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows, summarizeProduct } from '../mock.js'
import { categoryScope, categorySelectOptions } from '../categoryTree.js'

const listRef = ref(null)
const recordRef = ref(null)
const activeTab = ref('stock')
const summary = reactive({ total: 0, stock: 0, low: 0, zero: 0 })
const summaryItems = computed(() => [
  { label: '规格总数', value: summary.total, tip: '独立管理库存的 SKU' },
  { label: '库存总量', value: summary.stock, tip: '全部规格库存合计' },
  { label: '低库存规格', value: summary.low, tip: '库存不高于预警阈值', tone: 'warning' },
  { label: '售罄规格', value: summary.zero, tip: '用户端已置灰不可购', tone: 'danger' },
])
const weightOptions = ref([])
const categoryOptions = ref([])
const categoryList = ref([])
const categoryNames = ref({})
const stockFields = computed(() => [
  { key: 'kwName', label: '商品名称', placeholder: '请输入商品名称' },
  { key: 'grams', label: '克重规格', type: 'select', options: weightOptions.value.map((item) => ({ label: item.label, value: item.value })) },
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'status', label: '规格状态', type: 'select', options: [{ label: '上架', value: '上架' }, { label: '下架', value: '下架' }] },
])
const stockColumns = [
  { key: 'product', label: '商品 / 规格', minWidth: 300 },
  { key: 'stock', label: '当前库存', width: 100, align: 'right' },
  { key: 'threshold', label: '预警阈值', width: 100, align: 'right' },
  { key: 'stockStatus', label: '库存状态', width: 100 },
  { key: 'status', label: '规格状态', width: 100 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 110, align: 'right' },
]
const recordFields = [
  { key: 'kwName2', label: '商品', placeholder: '请输入商品名称' },
  { key: 'kwSkuNo2', label: '规格编号', placeholder: '请输入规格编号' },
  { key: 'kwFlowNo', label: '流水号', placeholder: '请输入流水号' },
  { key: 'kwReason', label: '原因', placeholder: '请输入原因关键词' },
  { key: 'changeType', label: '变动类型', type: 'select', options: ['采购入库', '人工出库', '盘点调整', '销售出库', '取消回补'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '调整时间', type: 'dateRange' },
]
const recordColumns = [
  { key: 'id', label: '流水号', width: 170 },
  { key: 'productName', label: '商品', minWidth: 210 },
  { key: 'variantLabel', label: '规格', width: 80 },
  { key: 'changeType', label: '变动类型', width: 100 },
  { key: 'changeQuantity', label: '变动数量', width: 100, align: 'right' },
  { key: 'stockChange', label: '变动前后', width: 120 },
  { key: 'reason', label: '原因', minWidth: 220 },
  { key: 'operator', label: '操作人', width: 100 },
  { key: 'createdAt', label: '时间', width: 150 },
]

function variantStockStatus(item) { return Number(item.stock) === 0 ? '售罄' : Number(item.stock) <= Number(item.threshold) ? '低库存' : '有库存' }
function stockType(row) {
  const status = row.stockStatus || variantStockStatus(row)
  return status === '售罄' ? 'danger' : status === '低库存' ? 'warning' : 'success'
}
function stockClass(row) { return Number(row.stock) === 0 ? 'text-red' : Number(row.stock) <= Number(row.threshold) ? 'text-orange' : '' }

/** 按商品聚合为树形行：商品行为父级，克重规格（SKU）为子级 */
async function stockRequest(params) {
  const { page = 1, pageSize = 10, kwName = '', grams = '', category = '', status = '' } = params
  const [productsResult, variantsResult] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 1000 }),
    mock.query('productVariants', { page: 1, pageSize: 10000 }),
  ])
  const lower = (value) => String(value ?? '').toLowerCase()
  // 选中一级分类时连同二级分类一起命中，选中二级分类时只命中该分类
  const scope = category ? categoryScope(categoryList.value, category) : null
  const matched = variantsResult.list.filter((item) =>
    (!grams || String(item.grams) === String(grams)) &&
    (!scope || scope.has(String(item.category)) || scope.has(String(item.subCategory))) &&
    (!status || item.status === status) &&
    (!kwName || lower(item.productName).includes(lower(kwName)))
  )
  const grouped = new Map()
  matched.forEach((item) => {
    if (!grouped.has(item.productId)) grouped.set(item.productId, [])
    grouped.get(item.productId).push(item)
  })
  const rows = []
  productsResult.list.filter((product) => grouped.has(product.id)).forEach((product) => {
    const variants = [...grouped.get(product.id)].sort((a, b) => Number(a.grams) - Number(b.grams))
    const totalStock = variants.reduce((sum, item) => sum + Number(item.stock), 0)
    const totalStatus = totalStock === 0 ? '售罄' : variants.some((item) => Number(item.stock) <= Number(item.threshold)) ? '低库存' : '有库存'
    rows.push({
      key: `p-${product.id}`, type: 'product', level: 1, productId: product.id, productName: product.name,
      subCategoryName: categoryNames.value[variants[0]?.subCategory] || categoryNames.value[product.category] || '',
      variantCount: variants.length, stock: totalStock, stockStatus: totalStatus, updatedAt: product.updatedAt,
    })
    variants.forEach((item) => rows.push({ ...item, key: `v-${item.id}`, type: 'sku', level: 2, stockStatus: variantStockStatus(item) }))
  })
  return paginateRows(rows, page, pageSize)
}
async function recordRequest(params) {
  const { page = 1, pageSize = 10, kwName2 = '', kwSkuNo2 = '', kwFlowNo = '', kwReason = '', ...filters } = params
  const result = await mock.query('stockRecords', { page: 1, pageSize: 10000, ...filters, sorter: { field: 'createdAt', order: 'desc' } })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName2 || lower(row.productName).includes(lower(kwName2))) &&
    (!kwSkuNo2 || lower(row.variantLabel).includes(lower(kwSkuNo2))) &&
    (!kwFlowNo || lower(row.id).includes(lower(kwFlowNo))) &&
    (!kwReason || lower(row.reason).includes(lower(kwReason)))
  )
  return paginateRows(rows, page, pageSize)
}

async function loadSummary() {
  const result = await mock.query('productVariants', { page: 1, pageSize: 1000 })
  summary.total = result.total
  summary.stock = result.list.reduce((sum, item) => sum + Number(item.stock), 0)
  summary.low = result.list.filter((item) => item.stock > 0 && item.stock <= item.threshold).length
  summary.zero = result.list.filter((item) => item.stock === 0).length
}

const saving = ref(false)
const target = ref(null)
const adjustForm = reactive({ type: '采购入库', quantity: 0, reason: '' })
const resultStock = computed(() => {
  if (!target.value) return 0
  const quantity = Number(adjustForm.quantity || 0)
  if (adjustForm.type === '盘点调整') return quantity
  return Number(target.value.stock) + (adjustForm.type === '采购入库' ? quantity : -quantity)
})
function openAdjust(row) {
  target.value = row
  Object.assign(adjustForm, { type: '采购入库', quantity: 0, reason: '' })
}

async function saveAdjustment() {
  const quantity = Number(adjustForm.quantity)
  if (!Number.isInteger(quantity) || quantity < 0 || (adjustForm.type !== '盘点调整' && quantity === 0)) { showToast('请输入有效的非负整数数量，出入库数量须大于 0'); return }
  if (resultStock.value < 0) { showToast('调整后库存不能小于 0'); return }
  if (!adjustForm.reason.trim()) { showToast('请填写库存调整原因'); return }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const row = target.value
    const product = await mock.get('products', row.productId)
    const variants = product.variants.map((item) => item.id === row.id ? { ...item, stock: resultStock.value } : item)
    const nextProduct = summarizeProduct({ ...product, updatedAt: now }, variants)
    const changeQuantity = resultStock.value - row.stock
    const afterStock = resultStock.value
    await Promise.all([
      mock.update('productVariants', row.id, { stock: afterStock, updatedAt: now }),
      mock.update('products', product.id, nextProduct),
      mock.create('stockRecords', {
        id: `STK${Date.now()}`, variantId: row.id, productName: row.productName, variantLabel: `${row.grams}g`, changeType: adjustForm.type,
        beforeStock: row.stock, changeQuantity, afterStock, reason: adjustForm.reason.trim(), operator: '系统管理员', createdAt: now,
      }),
    ])
    showToast(`库存已调整：${row.stock} → ${afterStock}`)
    const updated = await mock.get('productVariants', row.id)
    target.value = { ...row, stock: updated.stock, threshold: updated.threshold, updatedAt: updated.updatedAt }
    Object.assign(adjustForm, { type: '采购入库', quantity: 0, reason: '' })
    listRef.value?.refresh()
    loadSummary()
    recordRef.value?.refresh()
  } finally { saving.value = false }
}

/** 克重筛选项取自数据字典「可售克重」（dict.weight） */
async function loadWeights() {
  const result = await mock.query('dictionaries', { page: 1, pageSize: 100 })
  const dict = result.list.find((item) => item.code === 'dict.weight' && item.status === '启用')
  weightOptions.value = (dict?.items || [])
    .filter((item) => item.status === '启用')
    .sort((a, b) => Number(a.sort) - Number(b.sort))
    .map((item) => ({ label: item.label, value: item.value }))
}

/** 商品分类支持一级、二级筛选，选项按层级缩进展示 */
async function loadCategories() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, status: '启用' })
  categoryList.value = result.list
  categoryOptions.value = categorySelectOptions(result.list)
  categoryNames.value = Object.fromEntries(result.list.map((item) => [item.code, item.name]))
}

onMounted(() => { loadSummary(); loadWeights(); loadCategories() })
</script>

<style scoped>
.variant-pill { display: inline-flex; padding: 2px var(--space-sm); border-radius: var(--radius-sm); background: var(--color-primary-soft); color: var(--color-primary); font-weight: 600; }
.tree-product { display: flex; flex-direction: column; gap: 2px; }
.tree-product .goods-name { font-weight: 600; }
.tree-sku { display: flex; align-items: center; padding-left: 18px; }
.tree-branch { width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.change-arrow { margin: 0 var(--space-sm); color: var(--text-muted); }
/* 左调整表单 + 右列表：点击规格行后自动填充并保持选中态 */
.stock-layout { display: grid; grid-template-columns: 440px minmax(0, 1fr); gap: var(--space-lg); align-items: start; }
.stock-list { min-width: 0; }
.stock-aside { order: -1; position: sticky; top: var(--space-lg); }
/* 汇总指标：右侧栏顶部 2×2 小卡片，跟随调整表单一起吸顶 */
.aside-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-sm); margin-bottom: var(--space-md); }
.stat-card { display: flex; flex-direction: column; gap: 2px; padding: var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); }
.stat-label { display: inline-flex; align-items: center; gap: var(--space-xs); color: var(--text-secondary); font-size: var(--fs-12); white-space: nowrap; }
.stat-value { color: var(--text-main); font-size: var(--fs-20); line-height: 1.3; font-variant-numeric: tabular-nums; }
.stat-card.warning .stat-value { color: var(--color-warning); }
.stat-card.danger .stat-value { color: var(--color-danger); }
.stat-tip { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; flex: 0 0 auto; border: 1px solid currentColor; border-radius: 50%; color: var(--text-muted); font-size: 10px; font-style: normal; line-height: 1; cursor: help; }
.stat-tip-text { position: absolute; bottom: calc(100% + 6px); left: 50%; z-index: 10; width: max-content; max-width: 200px; padding: 5px 8px; border-radius: var(--radius-sm); background: var(--text-main); color: var(--bg-card); font-size: var(--fs-12); line-height: 1.5; white-space: normal; transform: translateX(-50%); opacity: 0; visibility: hidden; transition: opacity 0.15s ease; }
.stat-tip:hover .stat-tip-text,
.stat-tip:focus .stat-tip-text { opacity: 1; visibility: visible; }
.aside-card { display: flex; flex-direction: column; gap: var(--space-lg); padding: var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-card); }
.aside-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); }
.aside-head strong { font-size: var(--fs-14); }
.aside-empty { color: var(--text-muted); font-size: var(--fs-13); line-height: 1.8; }
.stock-aside .form-item { grid-template-columns: 1fr; row-gap: 6px; }
.stock-aside .form-item > *:not(.form-label) { grid-column: 1; }
.stock-aside .form-label { padding-top: 0; text-align: left; }
.stock-aside .target-card { flex-direction: column; align-items: stretch; gap: var(--space-sm); }
.stock-aside .current-stock { justify-content: flex-start; padding-top: var(--space-sm); border-top: 1px solid var(--border-lighter); }
.stock-aside .stock-preview { flex-wrap: wrap; }
.stock-aside .btn-primary { width: 100%; justify-content: center; }
.stock-aside .form-control { width: 100%; }
.is-adjusting { color: var(--color-primary); font-weight: 600; }
@media (max-width: 1360px) {
  .stock-layout { grid-template-columns: minmax(0, 1fr); }
  .stock-aside { position: static; }
}
.target-card { display: flex; align-items: center; justify-content: space-between; padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.current-stock { display: flex; align-items: baseline; gap: var(--space-sm); }
.current-stock strong { font-size: var(--fs-24); }
.stock-preview { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); }
.stock-preview strong { font-size: var(--fs-20); color: var(--text-main); }
</style>
