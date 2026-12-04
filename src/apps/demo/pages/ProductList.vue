<template>
  <div class="summary-grid mb-16">
    <div v-for="item in summaryCards" :key="item.label" class="card summary-card">
      <span class="summary-label">{{ item.label }}</span>
      <strong class="summary-value">{{ item.value }}</strong>
      <span class="summary-note">{{ item.note }}</span>
    </div>
  </div>

  <ListPage
    ref="listRef"
    title="商品管理"
    description="维护投资金商品、克重规格、售价与上下架状态"
    :fields="fields"
    :columns="columns"
    :request="request"
    selectable
    @selection-change="selectedRows = $event"
  >
    <template #actions>
      <button v-permission="'product:create'" class="btn btn-primary" @click="openCreate">新增商品</button>
    </template>
    <template #batch="{ clear }">
      <button class="btn btn-sm" @click="batchToggle('上架', clear)">批量上架</button>
      <button class="btn btn-sm" @click="batchToggle('下架', clear)">批量下架</button>
    </template>

    <template #cell-product="{ row }">
      <div class="product-cell">
        <img class="product-thumb" :src="row.image" :alt="row.name" />
        <div class="product-info">
          <div class="product-name">
            <span>{{ row.name }}</span>
            <span v-if="row.isNew" class="tag tag-warning">新品</span>
          </div>
          <span class="product-code">{{ row.id }}</span>
        </div>
      </div>
    </template>
    <template #cell-category="{ value }">{{ categoryName(value) }}</template>
    <template #cell-variantCount="{ row }">
      <button class="btn btn-text" @click="openEdit(row)">{{ row.variantCount }} 个规格</button>
    </template>
    <template #cell-firstPrice="{ row }"><span class="price-text">¥{{ money(displayPrice(row)) }}</span></template>
    <template #cell-totalStock="{ row }">
      <div class="stock-cell">
        <strong>{{ row.totalStock }}</strong>
        <StatusTag :status="row.stockStatus" :type="stockType(row.stockStatus)" />
      </div>
    </template>
    <template #cell-pricingMethod="{ value }"><span class="tag tag-info">{{ value }}</span></template>
    <template #cell-status="{ value }"><StatusTag :status="value" :type="value === '上架' ? 'success' : 'gray'" /></template>
    <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button v-permission="'product:edit'" class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button v-permission="'product:edit'" class="btn btn-text" @click="toggleStatus(row)">{{ row.status === '上架' ? '下架' : '上架' }}</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增商品' : '编辑商品'"
    width="960px"
    :confirm-loading="saving"
    confirm-text="保存商品"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-section-title">基础信息</div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品名称</label>
          <input v-model="form.name" class="form-control" placeholder="请输入商品名称" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品 ID</label>
          <input v-model="form.id" class="form-control" :disabled="formMode === 'edit'" placeholder="字母、数字或短横线" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品分类</label>
          <select v-model="form.category" class="form-control">
            <option value="">请选择分类</option>
            <option v-for="item in categoryOptions" :key="item.id" :value="item.code">{{ item.name }}</option>
          </select>
        </div>
        <div class="form-item">
          <label class="form-label">定价方式</label>
          <select v-model="form.pricingMethod" class="form-control">
            <option value="分档定价">分档定价</option>
            <option value="固定售价">固定售价</option>
            <option value="按金价联动">按金价联动</option>
          </select>
        </div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>商品主图地址</label>
        <div class="image-input">
          <img :src="form.image || defaultImage" class="image-preview" alt="商品主图预览" />
          <input v-model="form.image" class="form-control" placeholder="请输入商品主图地址" />
        </div>
      </div>
      <div class="form-item">
        <label class="form-label">卖点与规格说明</label>
        <textarea v-model="form.caption" class="form-control" placeholder="例如：薄片款 · 规格：10克、20克"></textarea>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">商品状态</label>
          <select v-model="form.status" class="form-control"><option value="下架">下架</option><option value="上架">上架</option></select>
        </div>
        <div class="form-item">
          <label class="form-label">运营标记</label>
          <label class="switch-line"><input v-model="form.isNew" type="checkbox" />标记为新品</label>
        </div>
      </div>

      <div class="section-heading">
        <div>
          <div class="form-section-title">克重规格与价格库存</div>
          <p class="form-tip">每个规格独立定价和管理库存；库存为 0 时用户端该规格不可选。</p>
        </div>
        <button class="btn btn-sm" type="button" @click="addVariant">添加规格</button>
      </div>
      <div class="variant-table">
        <div class="variant-row variant-head">
          <span>克重（g）</span><span>售价（元）</span><span>库存</span><span>预警阈值</span><span>状态</span><span></span>
        </div>
        <div v-for="(item, index) in form.variants" :key="item.key || item.id || index" class="variant-row">
          <input v-model.number="item.grams" class="form-control" type="number" min="0.01" step="0.01" placeholder="克重" />
          <input v-model.number="item.price" class="form-control" type="number" min="0" step="0.01" placeholder="售价" />
          <input v-model.number="item.stock" class="form-control" type="number" min="0" step="1" placeholder="库存" />
          <input v-model.number="item.threshold" class="form-control" type="number" min="0" step="1" placeholder="阈值" />
          <select v-model="item.status" class="form-control"><option value="启用">启用</option><option value="停用">停用</option></select>
          <button class="btn btn-text danger" type="button" :disabled="form.variants.length === 1" @click="form.variants.splice(index, 1)">移除</button>
        </div>
      </div>
      <p v-if="formError" class="form-error">{{ formError }}</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, summarizeProduct, PRODUCT_CATEGORY_NAMES } from '../mock.js'
import { linkedPrice, liveGold } from '../liveGold.js'

const listRef = ref(null)
const categoryOptions = ref([])
const selectedRows = ref([])
const summary = reactive({ total: 0, onShelf: 0, lowStock: 0, stock: 0 })
const defaultImage = `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent('investment gold bar product photography, polished AU9999 ingot on neutral luxury pedestal, clean studio light, ecommerce catalog, no text, no watermark')}&image_size=square`

const summaryCards = computed(() => [
  { label: '商品总数', value: summary.total, note: '全部投资金商品' },
  { label: '在售商品', value: summary.onShelf, note: '用户端当前可见' },
  { label: '库存预警', value: summary.lowStock, note: '低库存或售罄商品' },
  { label: '总库存', value: summary.stock, note: '全部规格库存合计' },
])

const fields = computed(() => [
  { key: 'kwName', label: '商品名称', placeholder: '请输入商品名称' },
  { key: 'kwProductNo', label: '商品编号', placeholder: '请输入商品编号' },
  { key: 'kwSellingPoint', label: '卖点', placeholder: '请输入卖点关键词' },
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code })) },
  { key: 'status', label: '上下架', type: 'select', options: [{ label: '上架', value: '上架' }, { label: '下架', value: '下架' }] },
  { key: 'stockStatus', label: '库存状态', type: 'select', options: ['有库存', '低库存', '售罄'].map((value) => ({ label: value, value })) },
  { key: 'minPrice', label: '最低售价', type: 'number', placeholder: '不限' },
  { key: 'maxPrice', label: '最高售价', type: 'number', placeholder: '不限' },
])

const columns = [
  { key: 'product', label: '商品信息', minWidth: 260 },
  { key: 'category', label: '分类', width: 100 },
  { key: 'variantCount', label: '规格', width: 100 },
  { key: 'firstPrice', label: '首档售价', width: 120, align: 'right' },
  { key: 'totalStock', label: '总库存', width: 130 },
  { key: 'pricingMethod', label: '定价方式', width: 120 },
  { key: 'status', label: '状态', width: 80 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 130, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, minPrice, maxPrice, kwName = '', kwProductNo = '', kwSellingPoint = '', ...rest } = params
  const result = await mock.query('products', { ...rest, page: 1, pageSize: 1000 })
  const lower = (value) => String(value ?? '').toLowerCase()
  const filtered = result.list.filter((item) => {
    if (kwName && !lower(item.name).includes(lower(kwName))) return false
    if (kwProductNo && !lower(item.id).includes(lower(kwProductNo))) return false
    if (kwSellingPoint && !lower(item.caption).includes(lower(kwSellingPoint))) return false
    if (minPrice !== '' && minPrice !== undefined && item.firstPrice < Number(minPrice)) return false
    if (maxPrice !== '' && maxPrice !== undefined && item.firstPrice > Number(maxPrice)) return false
    return true
  })
  const start = (page - 1) * pageSize
  return { list: filtered.slice(start, start + pageSize), total: filtered.length }
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const formError = ref('')
function displayPrice(row) {
  const grams = row.variants?.[0]?.grams
  if (row.pricingMethod === '按金价联动' && grams) return linkedPrice(row.category, grams, liveGold.price)
  return row.firstPrice
}

const form = reactive({ id: '', name: '', category: '', caption: '', image: '', isNew: false, pricingMethod: '分档定价', status: '下架', variants: [] })

function categoryName(value) { return PRODUCT_CATEGORY_NAMES[value] || categoryOptions.value.find((item) => item.code === value)?.name || value || '-' }
function stockType(value) { return value === '有库存' ? 'success' : value === '低库存' ? 'warning' : 'danger' }

async function loadOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } })
  categoryOptions.value = result.list.filter((item) => item.status === '启用')
}

async function loadSummary() {
  const result = await mock.query('products', { page: 1, pageSize: 1000 })
  summary.total = result.total
  summary.onShelf = result.list.filter((item) => item.status === '上架').length
  summary.lowStock = result.list.filter((item) => item.stockStatus !== '有库存').length
  summary.stock = result.list.reduce((sum, item) => sum + item.totalStock, 0)
}

function resetForm(row = null) {
  Object.assign(form, {
    id: row?.id || `AU${String(Date.now()).slice(-8)}`,
    name: row?.name || '',
    category: row?.category || '',
    caption: row?.caption || '',
    image: row?.image || defaultImage,
    isNew: row?.isNew || false,
    pricingMethod: row?.pricingMethod || '分档定价',
    status: row?.status || '下架',
    variants: (row?.variants || [{ grams: 10, price: 0, stock: 0, threshold: 5, status: '启用' }]).map((item) => ({ ...item, key: item.id || `new-${Math.random()}` })),
  })
  formError.value = ''
}

function openCreate() { formMode.value = 'create'; resetForm(); formVisible.value = true }
function openEdit(row) { formMode.value = 'edit'; resetForm(row); formVisible.value = true }
function addVariant() { form.variants.push({ key: `new-${Date.now()}`, grams: null, price: null, stock: 0, threshold: 5, status: '启用' }) }

function validate() {
  if (!form.name.trim() || !form.id.trim() || !form.category || !form.image.trim()) { formError.value = '请完整填写商品名称、ID、分类和主图'; return false }
  if (!form.variants.length) { formError.value = '请至少保留一个商品规格'; return false }
  const weights = new Set()
  for (const item of form.variants) {
    if (!(Number(item.grams) > 0) || Number(item.price) < 0 || item.price === null || !Number.isInteger(Number(item.stock)) || Number(item.stock) < 0) {
      formError.value = '请检查规格克重、售价和库存，库存须为非负整数'
      return false
    }
    if (weights.has(Number(item.grams))) { formError.value = '同一商品的规格克重不能重复'; return false }
    weights.add(Number(item.grams))
  }
  return true
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const now = new Date().toISOString()
    const oldProduct = formMode.value === 'edit' ? await mock.get('products', form.id) : null
    const oldVariants = oldProduct?.variants || []
    const variants = form.variants.map((item) => ({
      id: `${form.id}:${Number(item.grams)}g`,
      label: `${Number(item.grams)}g`,
      grams: Number(item.grams),
      price: Number(item.price),
      stock: Number(item.stock),
      threshold: Number(item.threshold || 0),
      status: item.status,
    }))
    const payload = summarizeProduct({
      id: form.id.trim(), name: form.name.trim(), category: form.category, caption: form.caption.trim(),
      image: form.image.trim(), gallery: [form.image.trim()], isNew: form.isNew, pricingMethod: form.pricingMethod,
      status: form.status, stockLowThreshold: Math.min(...variants.map((item) => item.threshold)), sold: oldProduct?.sold || 0,
      createdAt: oldProduct?.createdAt || now, updatedAt: now,
    }, variants)
    if (oldProduct) await mock.update('products', form.id, payload)
    else await mock.create('products', payload)

    const existing = await mock.query('productVariants', { productId: form.id, page: 1, pageSize: 1000 })
    const nextIds = variants.map((item) => item.id)
    await Promise.all(variants.map((variant) => {
      const data = { ...variant, productId: form.id, productName: form.name.trim(), category: form.category, updatedAt: now }
      return existing.list.some((item) => item.id === variant.id)
        ? mock.update('productVariants', variant.id, data)
        : mock.create('productVariants', data)
    }))
    await Promise.all(existing.list.filter((item) => !nextIds.includes(item.id)).map((item) => mock.remove('productVariants', item.id)))

    const priceChanges = variants.filter((item) => {
      const previous = oldVariants.find((old) => old.id === item.id)
      return previous && Number(previous.price) !== Number(item.price)
    })
    await Promise.all(priceChanges.map((item) => {
      const previous = oldVariants.find((old) => old.id === item.id)
      return mock.create('priceRecords', {
        id: `PRC${Date.now()}${item.grams}`, productId: form.id, productName: form.name.trim(), variantLabel: item.label,
        pricingMethod: form.pricingMethod, oldPrice: previous.price, newPrice: item.price, reason: '商品编辑调整规格售价', operator: '系统管理员', createdAt: now,
      })
    }))

    formVisible.value = false
    showToast(oldProduct ? '商品已保存，价格与库存信息已同步' : '商品已创建')
    listRef.value?.refresh()
    loadSummary()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  await mock.update('products', row.id, { status: row.status === '上架' ? '下架' : '上架', updatedAt: new Date().toISOString() })
  showToast(row.status === '上架' ? '商品已下架' : '商品已上架')
  listRef.value?.refresh()
  loadSummary()
}

async function batchToggle(status, clear) {
  if (!selectedRows.value.length) return
  const now = new Date().toISOString()
  await Promise.all(selectedRows.value.map((row) => mock.update('products', row.id, { status, updatedAt: now })))
  showToast(`已批量${status === '上架' ? '上架' : '下架'} ${selectedRows.value.length} 个商品`)
  clear()
  listRef.value?.refresh()
  loadSummary()
}

let firstActivation = true
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  listRef.value?.refresh()
  loadSummary()
})
onMounted(() => { loadOptions(); loadSummary() })
</script>

<style scoped>
.summary-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-lg); }
.summary-card { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-lg) var(--content-gutter); }
.summary-label { color: var(--text-secondary); font-size: var(--fs-13); }
.summary-value { font-size: var(--fs-24); line-height: 1.35; font-variant-numeric: tabular-nums; }
.summary-note { color: var(--text-muted); font-size: var(--fs-12); }
.product-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.product-thumb { width: 48px; height: 48px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.product-info { min-width: 0; }
.product-name { display: flex; align-items: center; gap: var(--space-sm); font-weight: 500; }
.product-code { display: block; margin-top: var(--space-xs); color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.price-text { color: var(--color-danger); font-weight: 600; font-variant-numeric: tabular-nums; }
.stock-cell { display: flex; align-items: center; gap: var(--space-sm); }
.image-input { display: flex; align-items: center; gap: var(--space-md); }
.image-preview { width: 64px; height: 64px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.switch-line { display: flex; align-items: center; gap: var(--space-sm); height: 32px; color: var(--text-secondary); font-size: var(--fs-13); }
.switch-line input { accent-color: var(--color-primary); }
.section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); }
.section-heading .form-section-title { margin-bottom: var(--space-xs); }
.variant-table { overflow-x: auto; border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.variant-row { display: grid; grid-template-columns: 1fr 1.25fr 0.85fr 0.9fr 0.9fr 52px; gap: var(--space-sm); align-items: center; min-width: 720px; padding: var(--space-sm) var(--space-md); border-bottom: 1px solid var(--border-lighter); }
.variant-row:last-child { border-bottom: none; }
.variant-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.form-error { padding: var(--space-md); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); }
@media (max-width: 1100px) { .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
