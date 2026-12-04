<template>
  <SummaryBar :items="summaryItems" />

  <ListPage
    ref="listRef"
    title="商品管理"
    description="维护投资金商品、克重规格、售价与上下架状态"
    :fields="fields"
    :columns="columns"
    :request="request"
    selectable
    expandable
    @selection-change="selectedRows = $event"
  >
    <template #actions>
      <button v-permission="'product:create'" class="btn btn-primary" @click="openCreate">新增商品</button>
    </template>
    <template #batch="{ clear }">
      <button class="btn btn-sm" @click="batchToggle('上架', clear)">批量上架</button>
      <button class="btn btn-sm" @click="batchToggle('下架', clear)">批量下架</button>
    </template>

    <template #expanded="{ row }">
      <div class="variant-panel">
        <div class="variant-panel-head">
          <strong>规格明细</strong>
          <span class="variant-panel-tip">售价按实时金价与关联的销售定价规则计算</span>
          <button class="btn btn-text" @click="openEdit(row)">编辑商品与规格</button>
        </div>
        <div class="variant-grid variant-grid-head">
          <span>克重规格</span>
          <span class="v-right">售价（元）</span>
          <span class="v-right">库存</span>
          <span>库存状态</span>
          <span>定价规则</span>
          <span>规格状态</span>
          <span class="v-right">操作</span>
        </div>
        <div v-for="item in sortedVariants(row)" :key="item.id" class="variant-grid">
          <span class="variant-grams">{{ item.grams }}g<small>{{ item.id }}</small></span>
          <span class="v-right">
            <span v-if="row.audience !== 'enterprise'" class="price-text price-line"><em>个人</em>{{ priceText(item, 'individual') }}</span>
            <span v-if="row.audience !== 'individual'" class="price-text price-line"><em>企业</em>{{ priceText(item, 'enterprise') }}</span>
          </span>
          <span class="v-right">
            <strong :class="{ 'text-red': Number(item.stock) === 0, 'text-orange': Number(item.stock) > 0 && Number(item.stock) <= Number(item.threshold) }">{{ item.stock }}</strong>
          </span>
          <span><StatusTag :status="variantStockStatus(item)" :type="variantStockType(item)" /></span>
          <span>{{ ruleMap[item.ruleId]?.name || '未关联规则' }}</span>
          <span><StatusTag :status="item.status" :type="item.status === '启用' ? 'success' : 'gray'" /></span>
          <span class="variant-ops">
            <button class="btn btn-text" @click="openStockAdjust(row, item)">调整库存</button>
            <button class="btn btn-text" @click="toggleVariantStatus(row, item)">{{ item.status === '启用' ? '停用' : '启用' }}</button>
          </span>
        </div>
      </div>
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
    <template #cell-audience="{ value }">
      <span class="tag" :class="value === 'enterprise' ? 'tag-warning' : value === 'individual' ? 'tag-info' : 'tag-gray'">{{ audienceName(value) }}</span>
    </template>
    <template #cell-variantCount="{ row }">
      <button class="btn btn-text" @click="openEdit(row)">{{ row.variantCount }} 个规格</button>
    </template>
    <template #cell-firstPrice="{ row }">
      <div class="price-stack">
        <span v-if="row.audience !== 'enterprise'" class="price-text"><em>个人</em>¥{{ money(variantPrice(firstVariant(row), 'individual')) }}</span>
        <span v-if="row.audience !== 'individual'" class="price-text price-enterprise"><em>企业</em>¥{{ money(variantPrice(firstVariant(row), 'enterprise')) }}</span>
      </div>
    </template>
    <template #cell-totalStock="{ row }">
      <div class="stock-cell">
        <strong>{{ row.totalStock }}</strong>
        <StatusTag :status="row.stockStatus" :type="stockType(row.stockStatus)" />
      </div>
    </template>
    <template #cell-ruleInfo="{ row }"><span class="tag tag-info">{{ ruleLabel(row) }}</span></template>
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
          <select v-model="form.category" class="form-control" @change="onCategoryChange">
            <option value="">请选择分类</option>
            <option v-for="item in categoryOptions" :key="item.id" :value="item.code">{{ item.name }}</option>
          </select>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>销售对象</label>
          <div class="radio-group">
            <label v-for="item in audienceOptions" :key="item.value" class="radio-chip" :class="{ active: form.audience === item.value }">
              <input v-model="form.audience" type="radio" :value="item.value" />
              <span class="radio-dot"></span>{{ item.label }}
            </label>
          </div>
          <p class="form-tip">{{ audienceTip }}</p>
        </div>
      </div>
      <div class="form-section-title">图片与卖点</div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>商品图片</label>
        <div class="uploader">
          <div v-for="(image, index) in form.gallery" :key="`${index}-${image.length}`" class="uploader-item">
            <img :src="image" alt="商品图片" />
            <span v-if="index === 0" class="uploader-cover">主图</span>
            <div class="uploader-ops">
              <button v-if="index > 0" type="button" @click="setCoverImage(index)">设为主图</button>
              <button type="button" @click="removeImage(index)">删除</button>
            </div>
          </div>
          <label class="uploader-add">
            <input type="file" accept="image/*" multiple @change="onPickImages" />
            <span class="uploader-plus">+</span>
            <span>上传图片</span>
          </label>
        </div>
        <p class="form-tip">支持一次上传多张，首图为主图；建议 1:1 比例，单张不超过 5MB。</p>
      </div>
      <div class="form-item">
        <label class="form-label">卖点与规格说明</label>
        <textarea v-model="form.caption" class="form-control" placeholder="例如：薄片款 · 规格：10克、20克"></textarea>
      </div>
      <div class="form-section-title">销售设置</div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">商品状态</label>
          <div class="radio-group">
            <label v-for="option in ['上架', '下架']" :key="option" class="radio-chip" :class="{ active: form.status === option }">
              <input v-model="form.status" type="radio" :value="option" />
              <span class="radio-dot"></span>{{ option }}
            </label>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">运营标记</label>
          <label class="switch-line"><input v-model="form.isNew" type="checkbox" />标记为新品</label>
        </div>
      </div>

      <div class="section-heading">
        <div>
          <div class="form-section-title">克重规格与价格库存</div>
          <p class="form-tip">每个规格独立选择销售定价规则并管理库存；售价按规则与实时金价自动计算，库存为 0 时用户端该规格不可选。</p>
        </div>
        <button class="btn btn-sm" type="button" @click="addVariant">添加规格</button>
      </div>
      <div class="variant-table">
        <div class="variant-row variant-head">
          <span>克重（g）</span><span>销售定价规则</span><span>售价（元）</span><span>库存</span><span>预警阈值</span><span>状态</span><span></span>
        </div>
        <div v-for="(item, index) in form.variants" :key="item.key || item.id || index" class="variant-row">
          <input v-model.number="item.grams" class="form-control" type="number" min="0.01" step="0.01" placeholder="克重" />
          <select v-model="item.ruleId" class="form-control">
            <option value="">请选择规则</option>
            <option v-for="rule in rulesFor(form.category)" :key="rule.id" :value="rule.id">{{ rule.name }}{{ rule.status === '停用' ? '（停用）' : '' }}</option>
          </select>
          <div class="variant-price">
            <input class="form-control" :value="variantPrice(item, 'individual')" readonly placeholder="自动计算" />
            <small v-if="form.audience !== 'individual'">企业 ¥{{ money(variantPrice(item, 'enterprise')) }}</small>
          </div>
          <input v-model.number="item.stock" class="form-control" type="number" min="0" step="1" placeholder="库存" />
          <input v-model.number="item.threshold" class="form-control" type="number" min="0" step="1" placeholder="阈值" />
          <select v-model="item.status" class="form-control"><option value="启用">启用</option><option value="停用">停用</option></select>
          <button class="btn btn-text danger" type="button" :disabled="form.variants.length === 1" @click="form.variants.splice(index, 1)">移除</button>
        </div>
      </div>
      <p v-if="formError" class="form-error">{{ formError }}</p>
    </div>
  </ProModal>

  <ProModal v-model:visible="stockVisible" title="调整规格库存" :confirm-loading="stockSaving" confirm-text="确认调整" @confirm="saveStockAdjust">
    <div v-if="stockTarget" class="form-stack">
      <div class="stock-target">
        <div>
          <strong>{{ stockTarget.row.name }}</strong>
          <span>{{ stockTarget.variant.grams }}g · {{ stockTarget.variant.id }}</span>
        </div>
        <div class="stock-current"><span>当前库存</span><strong>{{ stockTarget.variant.stock }}</strong></div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>调整方式</label>
          <select v-model="stockForm.type" class="form-control">
            <option value="采购入库">采购入库</option>
            <option value="人工出库">人工出库</option>
            <option value="盘点调整">盘点调整</option>
          </select>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>{{ stockForm.type === '盘点调整' ? '盘点后库存' : '调整数量' }}</label>
          <input v-model.number="stockForm.quantity" type="number" min="0" step="1" class="form-control" />
        </div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>调整原因</label>
        <textarea v-model="stockForm.reason" class="form-control" placeholder="请填写补货、出库或盘点原因"></textarea>
      </div>
      <div class="stock-preview">
        <span>调整后库存</span><strong :class="{ 'text-red': stockResult <= stockTarget.variant.threshold }">{{ stockResult }}</strong>
        <span v-if="stockResult <= stockTarget.variant.threshold" class="tag tag-warning">将触发低库存预警</span>
      </div>
      <p v-if="stockError" class="form-error">{{ stockError }}</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, summarizeProduct, PRODUCT_CATEGORY_NAMES, PRODUCT_AUDIENCE_NAMES } from '../mock.js'
import { linkedPrice, liveGold } from '../liveGold.js'

const listRef = ref(null)
const categoryOptions = ref([])
const ruleOptions = ref([])
const selectedRows = ref([])
const summary = reactive({ total: 0, onShelf: 0, lowStock: 0, stock: 0 })

const summaryItems = computed(() => [
  { label: '商品总数', value: summary.total, tip: '全部投资金商品' },
  { label: '在售商品', value: summary.onShelf, tip: '用户端当前可见' },
  { label: '库存预警', value: summary.lowStock, tip: '低库存或售罄商品', tone: 'warning' },
  { label: '总库存', value: summary.stock, tip: '全部规格库存合计' },
])

const fields = computed(() => [
  { key: 'kwName', label: '商品名称', placeholder: '请输入商品名称' },
  { key: 'kwProductNo', label: '商品编号', placeholder: '请输入商品编号' },
  { key: 'kwSellingPoint', label: '卖点', placeholder: '请输入卖点关键词' },
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code })) },
  { key: 'audience', label: '销售对象', type: 'select', options: [{ label: '个人与企业', value: 'all' }, { label: '仅个人', value: 'individual' }, { label: '仅企业', value: 'enterprise' }] },
  { key: 'status', label: '上下架', type: 'select', options: [{ label: '上架', value: '上架' }, { label: '下架', value: '下架' }] },
  { key: 'stockStatus', label: '库存状态', type: 'select', options: ['有库存', '低库存', '售罄'].map((value) => ({ label: value, value })) },
  { key: 'minPrice', label: '最低售价', type: 'number', placeholder: '不限' },
  { key: 'maxPrice', label: '最高售价', type: 'number', placeholder: '不限' },
])

const columns = [
  { key: 'product', label: '商品信息', minWidth: 260 },
  { key: 'category', label: '分类', width: 100 },
  { key: 'audience', label: '销售对象', width: 100 },
  { key: 'variantCount', label: '规格', width: 100 },
  { key: 'firstPrice', label: '首档售价', width: 120, align: 'right' },
  { key: 'totalStock', label: '总库存', width: 130 },
  { key: 'ruleInfo', label: '定价规则', minWidth: 160 },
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
    const price = displayPrice(item)
    if (minPrice !== '' && minPrice !== undefined && price < Number(minPrice)) return false
    if (maxPrice !== '' && maxPrice !== undefined && price > Number(maxPrice)) return false
    return true
  })
  const start = (page - 1) * pageSize
  return { list: filtered.slice(start, start + pageSize), total: filtered.length }
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const formError = ref('')
const ruleMap = computed(() => Object.fromEntries(ruleOptions.value.map((item) => [item.id, item])))
function variantPrice(item, audience = 'individual') {
  const price = linkedPrice(ruleMap.value[item?.ruleId], item?.grams, liveGold.price, audience)
  return price === null ? '' : price
}
function firstVariant(row) {
  return row.variants?.[0]
}
function displayPrice(row) {
  const first = firstVariant(row)
  const audience = row.audience === 'enterprise' ? 'enterprise' : 'individual'
  const price = first ? variantPrice(first, audience) : ''
  return price === '' ? row.firstPrice : price
}
function ruleLabel(row) {
  const names = [...new Set((row.variants || []).map((item) => ruleMap.value[item.ruleId]?.name).filter(Boolean))]
  if (!names.length) return '未关联规则'
  if (names.length === 1) return names[0]
  return `${names[0]} 等 ${names.length} 条`
}
function sortedVariants(row) {
  return [...(row.variants || [])].sort((a, b) => Number(a.grams) - Number(b.grams))
}
function priceText(item) {
  const price = variantPrice(item)
  return price === '' ? '—' : `¥${money(price)}`
}
function variantStockStatus(item) {
  return Number(item.stock) === 0 ? '售罄' : Number(item.stock) <= Number(item.threshold) ? '低库存' : '有库存'
}
function variantStockType(item) {
  const status = variantStockStatus(item)
  return status === '售罄' ? 'danger' : status === '低库存' ? 'warning' : 'success'
}
async function loadRules() {
  const result = await mock.query('salePremiumRules', { page: 1, pageSize: 100 })
  ruleOptions.value = result.list
  listRef.value?.refresh()
}

const form = reactive({ id: '', name: '', category: '', audience: 'all', caption: '', gallery: [], isNew: false, status: '下架', variants: [] })

function categoryName(value) { return PRODUCT_CATEGORY_NAMES[value] || categoryOptions.value.find((item) => item.code === value)?.name || value || '-' }
function audienceName(value) { return PRODUCT_AUDIENCE_NAMES[value] || value || '-' }
function stockType(value) { return value === '有库存' ? 'success' : value === '低库存' ? 'warning' : 'danger' }
const audienceOptions = [
  { value: 'all', label: '个人与企业' },
  { value: 'individual', label: '仅个人' },
  { value: 'enterprise', label: '仅企业' },
]
const audienceTip = computed(() => {
  if (form.audience === 'enterprise') return '仅企业用户可见与购买，按规则中的企业价成交'
  if (form.audience === 'individual') return '仅个人用户可见与购买，按个人价成交'
  return '个人与企业用户均可购买，各自按对应价格成交'
})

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

function rulesFor(category) { return ruleOptions.value.filter((item) => item.category === category) }
function defaultRuleId(category) { return rulesFor(category).find((item) => item.status === '启用')?.id || '' }

function resetForm(row = null) {
  const category = row?.category || ''
  Object.assign(form, {
    id: row?.id || `AU${String(Date.now()).slice(-8)}`,
    name: row?.name || '',
    category,
    audience: row?.audience || 'all',
    caption: row?.caption || '',
    gallery: row?.gallery?.length ? [...row.gallery] : (row?.image ? [row.image] : []),
    isNew: row?.isNew || false,
    status: row?.status || '下架',
    variants: (row?.variants || [{ grams: 10, price: 0, stock: 0, threshold: 5, status: '启用' }]).map((item) => ({
      ...item,
      key: item.id || `new-${Math.random()}`,
      ruleId: rulesFor(category).some((rule) => rule.id === item.ruleId) ? item.ruleId : defaultRuleId(category),
    })),
  })
  formError.value = ''
}

function onCategoryChange() {
  const valid = new Set(rulesFor(form.category).map((item) => item.id))
  form.variants.forEach((item) => { if (!valid.has(item.ruleId)) item.ruleId = defaultRuleId(form.category) })
}
function openCreate() { formMode.value = 'create'; resetForm(); formVisible.value = true }
function openEdit(row) { formMode.value = 'edit'; resetForm(row); formVisible.value = true }
function addVariant() { form.variants.push({ key: `new-${Date.now()}`, grams: null, price: null, stock: 0, threshold: 5, status: '启用', ruleId: defaultRuleId(form.category) }) }
function setCoverImage(index) {
  const [image] = form.gallery.splice(index, 1)
  form.gallery.unshift(image)
}
function removeImage(index) { form.gallery.splice(index, 1) }
const MAX_IMAGE_SIDE = 900
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
function compressImage(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}
async function onPickImages(event) {
  const files = [...event.target.files]
  event.target.value = ''
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    if (file.size > 5 * 1024 * 1024) { showToast(`${file.name} 超过 5MB，已跳过`); continue }
    form.gallery.push(await compressImage(await readFileAsDataUrl(file)))
  }
}

function validate() {
  if (!form.name.trim() || !form.id.trim() || !form.category || !form.audience || !form.gallery.length) { formError.value = '请完整填写商品名称、ID、分类、销售对象并上传商品图片'; return false }
  if (!form.variants.length) { formError.value = '请至少保留一个商品规格'; return false }
  const weights = new Set()
  for (const item of form.variants) {
    const rule = ruleMap.value[item.ruleId]
    if (!rule || rule.status !== '启用' || rule.category !== form.category) { formError.value = '每个规格只能关联该商品分类下启用中的销售定价规则'; return false }
    if (!(Number(item.grams) > 0) || !Number.isInteger(Number(item.stock)) || Number(item.stock) < 0) {
      formError.value = '请检查规格克重和库存，库存须为非负整数'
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
      price: Number(variantPrice(item)),
      stock: Number(item.stock),
      threshold: Number(item.threshold || 0),
      status: item.status,
      ruleId: item.ruleId,
    }))
    const payload = summarizeProduct({
      id: form.id.trim(), name: form.name.trim(), category: form.category, audience: form.audience, caption: form.caption.trim(),
      image: form.gallery[0], gallery: [...form.gallery], isNew: form.isNew,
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
      return previous && (Number(previous.price) !== Number(item.price) || previous.ruleId !== item.ruleId)
    })
    await Promise.all(priceChanges.map((item) => {
      const previous = oldVariants.find((old) => old.id === item.id)
      return mock.create('priceRecords', {
        id: `PRC${Date.now()}${item.grams}`, productId: form.id, productName: form.name.trim(), variantLabel: item.label,
        pricingMethod: '销售定价规则', oldPrice: previous.price, newPrice: item.price, reason: '商品编辑调整规格售价', operator: '系统管理员', createdAt: now,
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

const stockVisible = ref(false)
const stockSaving = ref(false)
const stockError = ref('')
const stockTarget = ref(null)
const stockForm = reactive({ type: '采购入库', quantity: 0, reason: '' })
const stockResult = computed(() => {
  if (!stockTarget.value) return 0
  const quantity = Number(stockForm.quantity || 0)
  if (stockForm.type === '盘点调整') return quantity
  return Number(stockTarget.value.variant.stock) + (stockForm.type === '采购入库' ? quantity : -quantity)
})

function openStockAdjust(row, variant) {
  stockTarget.value = { row, variant }
  Object.assign(stockForm, { type: '采购入库', quantity: 0, reason: '' })
  stockError.value = ''
  stockVisible.value = true
}

async function saveStockAdjust() {
  stockError.value = ''
  const quantity = Number(stockForm.quantity)
  if (!Number.isInteger(quantity) || quantity < 0 || (stockForm.type !== '盘点调整' && quantity === 0)) {
    stockError.value = '请输入有效的非负整数数量，出入库数量须大于 0'
    return
  }
  if (stockResult.value < 0) { stockError.value = '调整后库存不能小于 0'; return }
  if (!stockForm.reason.trim()) { stockError.value = '请填写库存调整原因'; return }
  stockSaving.value = true
  try {
    const now = new Date().toISOString()
    const { row, variant } = stockTarget.value
    const product = await mock.get('products', row.id)
    const variants = product.variants.map((item) => (item.id === variant.id ? { ...item, stock: stockResult.value } : item))
    await Promise.all([
      mock.update('productVariants', variant.id, { stock: stockResult.value, updatedAt: now }),
      mock.update('products', product.id, summarizeProduct({ ...product, updatedAt: now }, variants)),
      mock.create('stockRecords', {
        id: `STK${Date.now()}`,
        variantId: variant.id,
        productName: row.name,
        variantLabel: `${variant.grams}g`,
        changeType: stockForm.type,
        beforeStock: variant.stock,
        changeQuantity: stockResult.value - Number(variant.stock),
        afterStock: stockResult.value,
        reason: stockForm.reason.trim(),
        operator: '系统管理员',
        createdAt: now,
      }),
    ])
    stockVisible.value = false
    showToast(`库存已调整：${variant.stock} → ${stockResult.value}`)
    listRef.value?.refresh()
    loadSummary()
  } finally {
    stockSaving.value = false
  }
}

async function toggleVariantStatus(row, variant) {
  const next = variant.status === '启用' ? '停用' : '启用'
  const now = new Date().toISOString()
  const product = await mock.get('products', row.id)
  const variants = product.variants.map((item) => (item.id === variant.id ? { ...item, status: next } : item))
  await Promise.all([
    mock.update('productVariants', variant.id, { status: next, updatedAt: now }),
    mock.update('products', product.id, summarizeProduct({ ...product, updatedAt: now }, variants)),
  ])
  showToast(`规格 ${variant.grams}g 已${next}`)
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
  loadRules()
})
onMounted(() => { loadOptions(); loadSummary(); loadRules() })
</script>

<style scoped>
.product-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.product-thumb { width: 48px; height: 48px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.product-info { min-width: 0; }
.product-name { display: flex; align-items: center; gap: var(--space-sm); font-weight: 500; }
.product-code { display: block; margin-top: var(--space-xs); color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.price-text { color: var(--color-danger); font-weight: 600; font-variant-numeric: tabular-nums; }
.price-stack { display: flex; flex-direction: column; gap: 2px; align-items: flex-end; }
.price-stack .price-text { display: inline-flex; align-items: baseline; gap: 4px; font-size: var(--fs-13); }
.price-text em { font-style: normal; color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.price-enterprise { color: var(--color-primary); }
.price-line { display: block; line-height: 1.5; }
.variant-price { display: flex; flex-direction: column; gap: 2px; }
.variant-price small { color: var(--text-muted); font-size: var(--fs-12); }
.stock-cell { display: flex; align-items: center; gap: var(--space-sm); }
.uploader { display: flex; flex-wrap: wrap; gap: var(--space-md); }
.uploader-item { position: relative; flex: 0 0 96px; width: 96px; height: 96px; border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; background: var(--bg-muted); }
.uploader-item img { width: 100%; height: 100%; object-fit: cover; }
.uploader-cover { position: absolute; top: 4px; left: 4px; padding: 1px 6px; border-radius: 4px; background: rgba(0, 0, 0, 0.6); color: #fff; font-size: var(--fs-12); }
.uploader-ops { position: absolute; inset: auto 0 0; display: flex; justify-content: space-between; gap: var(--space-xs); padding: 4px 6px; background: rgba(0, 0, 0, 0.6); opacity: 0; transition: opacity 0.15s; }
.uploader-item:hover .uploader-ops { opacity: 1; }
.uploader-ops button { padding: 0; border: none; background: none; color: #fff; font-size: var(--fs-12); cursor: pointer; }
.uploader-ops button:hover { text-decoration: underline; }
.uploader-add { display: flex; flex: 0 0 96px; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 96px; height: 96px; border: 1px dashed var(--border-color); border-radius: var(--radius-md); color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; transition: border-color 0.15s, color 0.15s; }
.uploader-add:hover { border-color: var(--color-primary); color: var(--color-primary); }
.uploader-add input { display: none; }
.uploader-plus { font-size: 22px; line-height: 1; }
.radio-group { display: flex; flex-wrap: wrap; gap: var(--space-md); }
.radio-chip { display: inline-flex; align-items: center; gap: var(--space-xs); height: 32px; padding: 0 var(--space-md); border: 1px solid var(--border-color); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); cursor: pointer; }
.radio-chip input { display: none; }
.radio-dot { width: 14px; height: 14px; border: 1px solid var(--border-color); border-radius: 50%; }
.radio-chip.active { border-color: var(--color-primary); color: var(--color-primary); background: var(--color-primary-soft); }
.radio-chip.active .radio-dot { border: 4px solid var(--color-primary); }
.switch-line { display: flex; align-items: center; gap: var(--space-sm); height: 32px; color: var(--text-secondary); font-size: var(--fs-13); }
.switch-line input { accent-color: var(--color-primary); }
.section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); }
.section-heading .form-section-title { margin-bottom: var(--space-xs); }
.variant-table { overflow-x: auto; border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.variant-row { display: grid; grid-template-columns: 0.75fr 1.5fr 0.9fr 0.7fr 0.75fr 0.7fr 52px; gap: var(--space-sm); align-items: center; min-width: 860px; padding: var(--space-sm) var(--space-md); border-bottom: 1px solid var(--border-lighter); }
.variant-row:last-child { border-bottom: none; }
.variant-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.form-error { padding: var(--space-md); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); }
.variant-panel { padding: var(--space-md) var(--space-lg); }
.variant-panel-head { display: flex; align-items: center; gap: var(--space-md); padding-bottom: var(--space-md); }
.variant-panel-head strong { font-size: var(--fs-13); color: var(--text-main); }
.variant-panel-tip { flex: 1; color: var(--text-muted); font-size: var(--fs-12); }
.variant-grid { display: grid; grid-template-columns: 1.2fr 1fr 0.7fr 0.9fr 1.3fr 0.8fr 1.1fr; gap: var(--space-md); align-items: center; padding: 9px var(--space-lg); border-bottom: 1px solid var(--border-lighter); background: var(--bg-card); font-size: var(--fs-13); }
.variant-grid:last-child { border-bottom: none; border-radius: 0 0 var(--radius-md) var(--radius-md); }
.variant-grid-head { border-radius: var(--radius-md) var(--radius-md) 0 0; border-bottom: 1px solid var(--border-light); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.v-right { text-align: right; }
.variant-grams { font-family: var(--font-mono); font-weight: 600; }
.variant-grams small { display: block; margin-top: 2px; color: var(--text-muted); font-weight: 400; font-size: var(--fs-12); }
.variant-ops { display: flex; justify-content: flex-end; gap: var(--space-xs); }
.variant-ops .btn-text { padding: 2px 8px; border-radius: var(--radius-md); color: var(--color-primary); }
.variant-ops .btn-text:hover { background: var(--color-primary-soft); }
.stock-target { display: flex; align-items: center; justify-content: space-between; padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.stock-target > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.stock-target span { color: var(--text-muted); font-size: var(--fs-12); }
.stock-current { display: flex; align-items: baseline; gap: var(--space-sm); }
.stock-current strong { font-size: var(--fs-24); }
.stock-preview { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); }
.stock-preview strong { font-size: var(--fs-20); color: var(--text-main); }
</style>
