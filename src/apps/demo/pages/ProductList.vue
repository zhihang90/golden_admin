<template>
  <SummaryBar :items="summaryItems" />

  <ListPage
    ref="listRef"
    title="商品管理"
    description="商品按 SPU 款式维护图文、按 SKU 维护克重与库存；SKU 编码为全系统唯一关联键，出入库与盘点请前往库存管理菜单"
    :fields="fields"
    :columns="columns"
    :request="request"
    :row-selectable="(row) => !row.group"
    :show-pager="false"
    selectable
    @selection-change="selectedRows = $event"
  >
    <template #actions>
      <button v-permission="'product:create'" class="btn btn-primary" @click="openCreate">新增商品</button>
      <button v-permission="'product:view'" class="btn btn-secondary" @click="openCategoryModal">商品分类</button>
    </template>
    <template #batch="{ clear }">
      <button class="btn btn-sm" @click="batchToggle('已上架', clear)">批量上架</button>
      <button class="btn btn-sm" @click="batchToggle('未上架', clear)">批量下架</button>
    </template>

    <template #cell-product="{ row }">
      <div v-if="row.group" class="spu-group" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span class="tree-branch"></span>
        <strong>{{ row.name }}</strong>
        <span class="tag tag-gray">{{ row.skuCount }} 个 SKU</span>
      </div>
      <div v-else class="product-cell" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span class="tree-branch"></span>
        <img class="product-thumb product-thumb-sm" :src="row.image" :alt="row.name" />
        <span class="product-name-text" :title="row.name">{{ row.name }}</span>
      </div>
    </template>
    <template #cell-spuCode="{ row }">
      <span v-if="row.group" class="code-text">{{ row.spuId }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-skuCode="{ row }">
      <span v-if="!row.group" class="code-text">{{ row.skuCode }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-grams="{ row }">
      <span v-if="!row.group" class="num">{{ row.grams }} g</span>
    </template>
    <template #cell-priceIndividual="{ row }">
      <div v-if="!row.group && row.audience !== 'enterprise'" class="price-lines">
        <button class="price-link" type="button" title="售价由价格本实时算出，点击跳转价格本调整" @click="goPricing(row)">¥{{ money(productPrice(row, 'individual')) }}</button>
        <small :class="marginClass(productMargin(row, 'individual'))">{{ marginText(productMargin(row, 'individual')) }}</small>
      </div>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>
    <template #cell-priceEnterprise="{ row }">
      <div v-if="!row.group && row.audience !== 'individual'" class="price-lines">
        <button class="price-link" type="button" title="售价由价格本实时算出，点击跳转价格本调整" @click="goPricing(row)">¥{{ money(productPrice(row, 'enterprise')) }}</button>
        <small :class="marginClass(productMargin(row, 'enterprise'))">{{ marginText(productMargin(row, 'enterprise')) }}</small>
      </div>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>
    <template #cell-stock="{ row }">
      <div v-if="!row.group" class="stock-lines">
        <button
          v-if="row.lockedPieces > 0"
          class="stock-main is-link"
          :class="stockTone(row.stockStatus)"
          type="button"
          title="可用库存已扣除订单锁定数量，点击查看占用明细"
          @click="openLocksByProduct(row)"
        >{{ row.availablePieces }} 件</button>
        <strong v-else class="stock-main" :class="stockTone(row.stockStatus)">{{ row.availablePieces }} 件</strong>
        <span class="stock-sub">{{ row.availableGrams }} g<template v-if="row.lockedPieces > 0"> · 锁 {{ row.lockedPieces }} 件</template></span>
      </div>
    </template>
    <template #cell-status="{ row }">
      <button
        v-if="!row.group"
        class="status-switch"
        :class="{ 'is-on': row.status === '已上架', 'is-locked': row.approvalState?.key === 'pending' }"
        type="button"
        :title="row.approvalState?.key === 'pending' ? '该商品存在审批中的变更，暂不可上下架' : (row.status === '已上架' ? '点击下架' : '点击提交上架审批')"
        @click="toggleStatus(row)"
      >
        <span class="status-knob"></span>
        <span class="status-text">{{ row.status }}</span>
      </button>
      <span v-else class="text-muted">{{ row.onShelfCount }}/{{ row.skuCount }} 在售</span>
    </template>
    <template #cell-approvalState="{ row }">
      <span v-if="row.approvalState" class="tag" :class="row.approvalState.className">{{ row.approvalState.label }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-actions="{ row }">
      <div v-if="row.group" class="cell-actions">
        <button v-permission="'product:create'" class="btn btn-text" @click="openCreateSku(row)">新增规格</button>
      </div>
      <div v-else class="cell-actions">
        <button class="btn btn-text" @click="goBatches(row)">查看批次</button>
        <button v-permission="'product:edit'" class="btn btn-text" :title="row.stockStatus === '低库存' ? '可用库存已低于预警阈值，建议补货' : ''" @click="goInbound(row)">{{ row.stockStatus === '低库存' ? '补货入库' : '入库' }}</button>
        <button
          v-permission="'product:edit'"
          class="btn btn-text"
          :class="{ 'is-locked': row.approvalState?.key === 'pending' }"
          :title="row.approvalState?.key === 'pending' ? '该商品存在审批中的变更，暂不可编辑' : ''"
          @click="openEdit(row)"
        >编辑</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增商品' : '编辑商品'"
    width="1120px"
    height="min(calc(100vh - 48px), 820px)"
  >
    <div class="form-stack">
      <div class="form-section-title">款式信息（SPU）<span class="section-hint">{{ form.spuId }} · 同款所有规格共用名称、分类、销售对象与图文</span></div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品名称</label>
          <input v-model="form.name" class="form-control" placeholder="请输入商品名称" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品分类</label>
          <ProSelect v-model="form.category" class="form-control" @change="onCategoryChange">
            <option value="">请选择分类</option>
            <option v-for="item in categoryOptions" :key="item.code" :value="item.code" :data-depth="item.depth">{{ item.name }}</option>
          </ProSelect>
        </div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>销售对象</label>
        <RadioGroup v-model="form.audience" :options="audienceOptions" />
        <p class="form-tip">{{ audienceTip }}</p>
      </div>
      <div class="form-section-title">规格信息（SKU）<span class="section-hint">SKU 编码为全系统唯一关联键，库存与价格按克重规格维护</span></div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">SKU 编码</label>
          <input :value="form.id" class="form-control" disabled placeholder="保存后自动生成" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>克重（g）</label>
          <ProSelect v-model.number="form.grams" class="form-control" placeholder="选择克重">
            <option v-for="option in weightOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </ProSelect>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">售价（元）</label>
          <div class="variant-price">
            <span v-if="form.audience !== 'enterprise'" class="variant-price-line"><em>个人</em>¥{{ money(productPrice(form, 'individual')) }}</span>
            <span v-if="form.audience !== 'individual'" class="variant-price-line"><em>企业</em>¥{{ money(productPrice(form, 'enterprise')) }}</span>
          </div>
          <p class="form-tip">售价由「价格本」按分类 + 克重 + 客户类型实时算出，商品行不可改价</p>
        </div>
        <div class="form-item">
          <label class="form-label">预警阈值</label>
          <input v-model.number="form.threshold" class="form-control" type="number" min="0" step="1" placeholder="阈值" />
        </div>
      </div>
      <div class="form-section-title">图片与详情内容（SPU）<span class="section-hint">按款式维护，同款所有规格展示同一套图文</span></div>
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
      <div class="detail-content-block">
        <div class="tabs-bar detail-tabs">
          <button
            v-for="tab in detailTabs"
            :key="tab.key"
            class="tabs-item"
            :class="{ active: detailTab === tab.key }"
            type="button"
            @click="detailTab = tab.key"
          >{{ tab.label }}</button>
        </div>
        <RichTextEditor
          :key="detailTab"
          v-model="form[detailTab]"
          :placeholder="activeDetailTab.placeholder"
          min-height="200px"
        />
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn" type="button" :disabled="saving" @click="saveDraft">保存草稿</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitApproval">{{ saving ? '提交中…' : '提交审核' }}</button>
    </template>
  </ProModal>

  <ProModal
    v-model:visible="categoryVisible"
    title="商品分类管理"
    width="1180px"
    height="min(calc(100vh - 48px), 760px)"
    :show-footer="false"
  >
    <div class="category-modal-body">
      <ListPage
        ref="categoryListRef"
        title="商品分类"
        :fields="categoryFields"
        :columns="categoryColumns"
        :request="categoryRequest"
      >
        <template #actions>
          <button v-permission="'product:create'" class="btn btn-primary" @click="openCategoryCreate()">新增分类</button>
        </template>
        <template #cell-name="{ row }">
          <span class="tree-name" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
            <span v-if="row.level > 1" class="tree-branch"></span>
            <span>{{ row.name }}</span>
          </span>
        </template>
        <template #cell-description="{ value }"><span class="text-muted">{{ value || '-' }}</span></template>
        <template #cell-sort="{ value }"><span class="sort-value">{{ value }}</span></template>
        <template #cell-productCount="{ value }"><span class="tag tag-info">{{ value }} 个商品</span></template>
        <template #cell-status="{ value }"><StatusTag :status="value" /></template>
        <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
        <template #cell-actions="{ row }">
          <div class="cell-actions">
            <button v-permission="'product:create'" class="btn btn-text" @click="openCategoryCreate(row)">新增子项</button>
            <button class="btn btn-text" @click="openCategoryEdit(row)">编辑</button>
            <button class="btn btn-text" @click="toggleCategoryStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
          </div>
        </template>
      </ListPage>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="categoryFormVisible"
    :title="categoryFormMode === 'create' ? '新增分类' : '编辑分类'"
    :confirm-loading="categorySaving"
    @confirm="saveCategory"
  >    <div class="form-stack">
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类名称</label><input v-model="categoryForm.name" class="form-control" placeholder="例如：金条" /></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类编码</label><input v-model="categoryForm.code" class="form-control" :disabled="categoryFormMode === 'edit'" placeholder="例如：bar" /></div>
      </div>
      <div class="form-item">
        <label class="form-label">上级分类</label>
        <ProSelect v-model="categoryForm.parentId" class="form-control">
          <option :value="0">无（顶级分类）</option>
          <option v-for="item in categoryFormParentOptions" :key="item.id" :value="item.id" :data-depth="item.depth">{{ item.label }}</option>
        </ProSelect>
      </div>
      <div class="form-item"><label class="form-label">分类说明</label><textarea v-model="categoryForm.description" class="form-control" placeholder="说明该分类包含的商品范围"></textarea></div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">展示排序</label><input v-model.number="categoryForm.sort" type="number" min="1" step="1" class="form-control" /></div>
        <div class="form-item"><label class="form-label">分类状态</label><RadioGroup v-model="categoryForm.status" :options="['启用', '停用']" /></div>
      </div>
    </div>
  </ProModal>

  <LockDetailModal v-model:visible="lockVisible" :locks="activeLocks" scope-label="商品" />
</template>

<script setup>
import { computed, defineAsyncComponent, onActivated, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, paginateRows } from '../mock.js'
import { aggregateBatches } from '../inventory-store.js'
import LockDetailModal from './LockDetailModal.vue'
import { liveGold } from '../liveGold.js'
import { baseGoldOf, loadCostContext, quotePrice } from '../costModel.js'
import { categoryScope, categorySelectOptions, orderCategoryTree } from '../categoryTree.js'
import {
  approvalById,
  draftForProduct,
  loadApprovals,
  pendingApprovalForProduct,
  productApprovalState,
  saveProductDraft,
  submitProductApproval,
} from '../approval-store.js'

const route = useRoute()
const router = useRouter()
const auth = useAuth()

const RichTextEditor = defineAsyncComponent(() => import('../../../framework/components/RichTextEditor.vue'))

const detailTabs = [
  { key: 'intro', label: '产品介绍', placeholder: '请输入产品介绍，支持小标题、列表、加粗、表格与图片' },
  { key: 'scenes', label: '场景展示', placeholder: '请输入适用场景，支持小标题、列表、加粗、表格与图片' },
  { key: 'priceDesc', label: '价格说明', placeholder: '请输入价格说明，支持小标题、列表、加粗、表格与图片' },
]
const detailTab = ref('intro')
const activeDetailTab = computed(() => detailTabs.find((item) => item.key === detailTab.value) || detailTabs[0])

const listRef = ref(null)
const categoryOptions = ref([])
const categoryList = ref([])
const spuList = ref([])
const weightOptions = ref([])
const selectedRows = ref([])
const summary = reactive({ spuCount: 0, total: 0, onShelf: 0, lowStock: 0 })

const summaryItems = computed(() => [
  { label: '款式（SPU）', value: summary.spuCount, tip: '一个款式即一个 SPU，承载名称、分类、销售对象与详情图文' },
  { label: '商品（SKU）', value: summary.total, tip: '一个 SKU 即一个可售规格，承载克重与库存，SKU 编码为全系统唯一关联键' },
  { label: '在售商品', value: summary.onShelf, tip: '商品状态为已上架的商品数量' },
  { label: '低库存商品', value: summary.lowStock, tip: '可用库存大于 0 且小于等于预警阈值的商品数量', tone: 'warning' },
])

const fields = computed(() => [
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'grams', label: '克重规格', type: 'select', options: weightOptions.value.map((item) => ({ label: item.label, value: item.value })) },
  { key: 'kwProductNo', label: 'SPU / SKU 编码', placeholder: '请输入编码' },
  { key: 'kwName', label: '商品名称', placeholder: '请输入商品名称' },
  { key: 'status', label: '商品状态', type: 'select', options: [{ label: '已上架', value: '已上架' }, { label: '未上架', value: '未上架' }] },
  { key: 'stockStatus', label: '库存状态', type: 'select', options: ['有库存', '低库存', '售罄'].map((value) => ({ label: value, value })) },
  { key: 'audience', label: '销售对象', type: 'select', options: [{ label: '个人与企业', value: 'all' }, { label: '仅个人', value: 'individual' }, { label: '仅企业', value: 'enterprise' }] },
])

const columns = [
  { key: 'product', label: '商品信息', minWidth: 200, tip: '按 SPU 分组展示：SPU 行显示款式名称与规格数，SKU 行显示款式图片与名称；同款共用名称、分类与图文' },
  { key: 'spuCode', label: 'SPU 编码', width: 132, tip: '一个款式一个 SPU 编码，同款所有 SKU 共用；用于归集款式资料与图文' },
  { key: 'skuCode', label: 'SKU 编码', width: 158, tip: 'SKU 编码为全系统唯一关联键，库存批次、出入库单据、订单与审批均按此关联' },
  { key: 'grams', label: '克重', width: 90, align: 'center', tip: 'SKU 承载的克重规格，同款按克重从小到大排列' },
  { key: 'priceIndividual', label: '个人价', width: 112, align: 'right', tip: '个人客户当前售价与毛利率，由「价格本」按分类 × 克重 × 客户类型实时算出；点击可跳转价格本调整' },
  { key: 'priceEnterprise', label: '企业价', width: 112, align: 'right', tip: '企业客户当前售价与毛利率，与个人价同一套价格本口径实时算出' },
  { key: 'stock', label: '可用库存', width: 112, tip: '可用库存 = 批次剩余数量 − 订单锁定数量；有锁定时可点击查看占用明细，低于预警阈值显示为橙色、无货显示为红色' },
  { key: 'status', label: '商品状态', width: 104, tip: '点击开关上下架；上架需经风控审批，审核通过后才对用户端可见' },
  { key: 'approvalState', label: '审批状态', width: 98, tip: '商品资料变更或上架的审批进度；审批中的商品暂不可编辑或上下架' },
  { key: 'actions', label: '操作', width: 190, align: 'right' },
]

const EMPTY_STOCK = { pieces: 0, grams: 0, availablePieces: 0, availableGrams: 0, lockedPieces: 0, lockedGrams: 0, totalCost: 0, unitCost: 0, batchCount: 0 }

function stockStatusFor(entry, threshold) {
  const pieces = Number(entry?.availablePieces || 0)
  if (pieces === 0) return '售罄'
  return pieces <= Number(threshold || 0) ? '低库存' : '有库存'
}

async function request(params) {
  await loadApprovals()
  const { kwName = '', kwProductNo = '', category = '', stockStatus = '', ...rest } = params
  const [result, batchesResult, spuResult] = await Promise.all([
    mock.query('products', { ...rest, page: 1, pageSize: 1000 }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
    mock.query('spus', { page: 1, pageSize: 1000 }),
  ])
  spuList.value = spuResult.list
  const stockMap = aggregateBatches(batchesResult.list)
  const lower = (value) => String(value ?? '').toLowerCase()
  // 选中一级分类时连同二级分类下的商品一起命中，选中二级分类时只命中该分类
  const scope = category ? categoryScope(categoryList.value, category) : null
  const rows = result.list.filter((item) => {
    if (scope && !scope.has(String(item.category)) && !scope.has(String(item.subCategory))) return false
    if (kwName && !lower(item.name).includes(lower(kwName))) return false
    if (kwProductNo && !lower(item.skuCode).includes(lower(kwProductNo)) && !lower(item.spuId).includes(lower(kwProductNo))) return false
    const entry = stockMap[item.id] || EMPTY_STOCK
    if (stockStatus && stockStatusFor(entry, item.threshold) !== stockStatus) return false
    return true
  }).map((item) => {
    const entry = stockMap[item.id] || EMPTY_STOCK
    return {
      ...item,
      availablePieces: entry.availablePieces,
      availableGrams: entry.availableGrams,
      lockedPieces: entry.lockedPieces,
      lockedGrams: entry.lockedGrams,
      avgCost: entry.unitCost,
      inventoryValue: entry.totalCost,
      stockStatus: stockStatusFor(entry, item.threshold),
      approvalState: productApprovalState(item.id),
    }
  })
  return { list: buildSpuRows(rows, spuResult.list), total: rows.length }
}

/** SPU 作父行、SKU 作子行：款式与图文看 SPU 行，克重与库存看 SKU 行 */
function buildSpuRows(rows, spuRows) {
  const grouped = new Map()
  rows.forEach((row) => {
    const key = String(row.spuId || '')
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(row)
  })
  const result = []
  const pushGroup = (key, spu) => {
    const items = grouped.get(key)
    if (!items?.length) return
    result.push({
      id: `spu:${key}`,
      group: true,
      level: 1,
      spuId: spu?.code || key || '未归集',
      name: spu?.name || items[0].name,
      skuCount: items.length,
      onShelfCount: items.filter((item) => item.status === '已上架').length,
    })
    items
      .sort((a, b) => Number(a.grams) - Number(b.grams))
      .forEach((item) => result.push({ ...item, level: 2 }))
    grouped.delete(key)
  }
  spuRows.forEach((spu) => pushGroup(String(spu.id), spu))
  grouped.forEach((items, key) => pushGroup(key, null))
  return result
}

function guardLocked(row) {
  if (!pendingApprovalForProduct(row.id)) return false
  showToast('该商品正在风控审核中，暂不可操作')
  return true
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const costContext = ref(null)
/** 商品售价由价格本按「分类 + 克重 + 客户类型」实时算出，商品行只读 */
function quoteOf(product) {
  if (!costContext.value) return null
  return quotePrice(costContext.value, { category: product?.category }, Number(product?.grams), baseGoldOf(costContext.value, liveGold.price))
}
function productPrice(product, audience = 'individual') {
  const quote = quoteOf(product)
  if (!quote) return Number(product?.price || 0)
  return quote[audience === 'enterprise' ? 'enterprise' : 'individual'].saleTotal
}
/** 毛利率用于展示该商品当前定价的健康度 */
function productMargin(product, audience = 'individual') {
  const quote = quoteOf(product)
  if (!quote) return null
  return quote[audience === 'enterprise' ? 'enterprise' : 'individual'].margin
}
function marginText(value) {
  if (value === null || value === undefined) return '—'
  return `${(Number(value) * 100).toFixed(2)}%`
}
function marginClass(value) {
  if (value === null || value === undefined) return ''
  if (Number(value) < 0) return 'is-loss'
  return Number(value) < 0.08 ? 'is-thin' : 'is-healthy'
}
function stockTone(status) {
  if (status === '售罄') return 'is-empty'
  return status === '低库存' ? 'is-low' : ''
}
function goBatches(row) {
  router.push({ path: '/admin/product-batch', query: { productId: row.id } })
}
function goInbound(row) {
  router.push({ path: '/admin/product-inbound', query: { productId: row.id, create: '1' } })
}
/** 改价只允许在价格本进行，商品行点击售价直接跳转 */
function goPricing(row) {
  router.push({ path: '/admin/price-rule-list', query: { category: row?.category, grams: row?.grams } })
}

/* 锁定占用明细：查看商品被哪些待发货订单占用 */
const lockVisible = ref(false)
const activeLocks = ref([])
async function openLocksByProduct(row) {
  const result = await mock.query('inventoryLocks', { page: 1, pageSize: 1000 })
  activeLocks.value = result.list.filter((item) => item.productId === row.id)
  lockVisible.value = true
}
/** 只加载价格本与成本口径，商品行不再维护价格行关联 */
async function loadRules() {
  costContext.value = await loadCostContext()
  listRef.value?.refresh()
}

const form = reactive({ id: '', spuId: '', name: '', category: '', audience: 'all', intro: '', scenes: '', priceDesc: '', gallery: [], status: '未上架', grams: '', threshold: 5 })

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
  categoryList.value = result.list
  categoryOptions.value = categorySelectOptions(result.list.filter((item) => item.status === '启用'))
}

/* ---------- 商品分类管理（弹层） ---------- */

const categoryFields = [
  { key: 'kwName', label: '分类名称', placeholder: '请输入分类名称' },
  { key: 'kwCode', label: '分类编码', placeholder: '请输入分类编码' },
  { key: 'status', label: '分类状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
]
const categoryColumns = [
  { key: 'name', label: '分类名称', minWidth: 200 },
  { key: 'description', label: '分类说明', minWidth: 240 },
  { key: 'code', label: '分类编码', width: 130 },
  { key: 'sort', label: '排序', width: 80, align: 'center' },
  { key: 'productCount', label: '关联商品', width: 120 },
  { key: 'status', label: '分类状态', width: 90 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 210, align: 'right' },
]
const categoryVisible = ref(false)
const categoryListRef = ref(null)
const categoryParentOptions = ref([])
const categoryFormVisible = ref(false)
const categoryFormMode = ref('create')
const categorySaving = ref(false)
const categoryForm = reactive({ id: null, name: '', code: '', description: '', parentId: 0, sort: 1, status: '启用' })

/** 按上级关系展开为树形顺序，level 为展示层级；父级被筛掉时子级按顶级兜底展示 */
function flattenCategories(list) {
  return orderCategoryTree(list).map((item) => ({ ...item, level: item.depth + 1 }))
}

const categoryFormParentOptions = computed(() => {
  const excluded = new Set()
  if (categoryForm.id) {
    excluded.add(String(categoryForm.id))
    const walk = (id) => {
      categoryParentOptions.value
        .filter((item) => String(item.parentId || 0) === String(id))
        .forEach((item) => {
          excluded.add(String(item.id))
          walk(item.id)
        })
    }
    walk(categoryForm.id)
  }
  return categoryParentOptions.value
    .filter((item) => !excluded.has(String(item.id)))
    .map((item) => ({ ...item, label: item.name, depth: Math.max(0, (item.level || 1) - 1) }))
})

async function loadCategoryParentOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 10000 })
  categoryParentOptions.value = flattenCategories(result.list)
}

async function categoryRequest(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', ...filters } = params
  const [result, productResult] = await Promise.all([
    mock.query('productCategories', { ...filters, page: 1, pageSize: 10000 }),
    mock.query('products', { page: 1, pageSize: 1000 }),
  ])
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = flattenCategories(result.list).filter((item) =>
    (!kwName || lower(item.name).includes(lower(kwName))) &&
    (!kwCode || lower(item.code).includes(lower(kwCode)))
  )
  const paged = paginateRows(rows, page, pageSize)
  return { ...paged, list: paged.list.map((item) => ({ ...item, productCount: productResult.list.filter((product) => product.category === item.code).length })) }
}

async function openCategoryModal() {
  await loadCategoryParentOptions()
  categoryVisible.value = true
}

function resetCategoryForm(row = null, parent = null) {
  Object.assign(categoryForm, {
    id: row?.id || null,
    name: row?.name || '',
    code: row?.code || '',
    description: row?.description || '',
    parentId: row ? row.parentId || 0 : parent?.id || 0,
    sort: row?.sort || 1,
    status: row?.status || '启用',
  })
}
function openCategoryCreate(parent = null) { categoryFormMode.value = 'create'; resetCategoryForm(null, parent); categoryFormVisible.value = true }
function openCategoryEdit(row) { categoryFormMode.value = 'edit'; resetCategoryForm(row); categoryFormVisible.value = true }

async function saveCategory() {
  const name = categoryForm.name.trim()
  const code = categoryForm.code.trim()
  if (!name || !code) { showToast('请填写分类名称和分类编码'); return }
  if (!/^[a-z][a-z0-9-]*$/.test(code)) { showToast('分类编码需以小写字母开头，仅含小写字母、数字和短横线'); return }
  if (categoryFormMode.value === 'create') {
    const existing = await mock.query('productCategories', { code, page: 1, pageSize: 1 })
    if (existing.total) { showToast('分类编码已存在'); return }
  }
  categorySaving.value = true
  try {
    const parent = categoryParentOptions.value.find((item) => String(item.id) === String(categoryForm.parentId))
    const payload = {
      id: code,
      name,
      code,
      description: categoryForm.description.trim(),
      parentId: parent?.id || 0,
      parentName: parent?.name || '-',
      level: parent ? (parent.level || 1) + 1 : 1,
      sort: Number(categoryForm.sort) || 1,
      status: categoryForm.status,
      updatedAt: new Date().toISOString(),
    }
    if (categoryFormMode.value === 'edit') await mock.update('productCategories', categoryForm.id, payload)
    else await mock.create('productCategories', payload)
    categoryFormVisible.value = false
    showToast('商品分类已保存')
    await Promise.all([loadCategoryParentOptions(), loadOptions()])
    categoryListRef.value?.refresh()
    listRef.value?.refresh()
  } finally { categorySaving.value = false }
}

async function toggleCategoryStatus(row) {
  const next = row.status === '启用' ? '停用' : '启用'
  await mock.update('productCategories', row.id, { status: next, updatedAt: new Date().toISOString() })
  showToast(next === '停用' ? '分类已停用，用户端筛选将隐藏该分类' : '分类已启用')
  await Promise.all([loadCategoryParentOptions(), loadOptions()])
  categoryListRef.value?.refresh()
  listRef.value?.refresh()
}

/** 可售克重取自数据字典「可售克重」（dict.weight），停用的字典项不参与选择 */
async function loadWeights() {
  const result = await mock.query('dictionaries', { page: 1, pageSize: 100 })
  const dict = result.list.find((item) => item.code === 'dict.weight' && item.status === '启用')
  weightOptions.value = (dict?.items || [])
    .filter((item) => item.status === '启用')
    .sort((a, b) => Number(a.sort) - Number(b.sort))
    .map((item) => ({ value: Number(item.value), label: item.label }))
}

async function loadSummary() {
  const [result, batchesResult, spuResult] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 1000 }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
    mock.query('spus', { page: 1, pageSize: 1000 }),
  ])
  const stockMap = aggregateBatches(batchesResult.list)
  summary.spuCount = spuResult.total
  summary.total = result.total
  summary.onShelf = result.list.filter((item) => item.status === '已上架').length
  summary.lowStock = result.list.filter((item) => {
    const entry = stockMap[item.id] || EMPTY_STOCK
    return entry.availablePieces > 0 && entry.availablePieces <= Number(item.threshold)
  }).length
}

function todayStamp() {
  const now = new Date()
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
}

/** 编码按当天日期 + 序号生成，SPU 形如 SPU-20261217、SKU 形如 SKU-20261217-01 */
function nextSpuCode(used) {
  const date = todayStamp()
  let code = `SPU-${date}`
  let seq = 1
  while (used.has(code)) code = `SPU-${date}${String(++seq).padStart(2, '0')}`
  return code
}
function nextSkuCode(used) {
  const date = todayStamp()
  let seq = 1
  let code = `SKU-${date}-${String(seq).padStart(2, '0')}`
  while (used.has(code)) code = `SKU-${date}-${String(++seq).padStart(2, '0')}`
  return code
}

async function loadCodeBase() {
  const [productResult, spuResult] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 10000 }),
    mock.query('spus', { page: 1, pageSize: 1000 }),
  ])
  return {
    skuCodes: new Set(productResult.list.map((item) => String(item.skuCode || item.id))),
    spuCodes: new Set(spuResult.list.map((item) => String(item.code || item.id))),
  }
}

function resetForm(row = null) {
  const category = row?.category || ''
  Object.assign(form, {
    id: row?.id || '',
    spuId: row?.spuId || '',
    name: row?.name || '',
    category,
    audience: row?.audience || 'all',
    intro: row?.intro || '',
    scenes: row?.scenes || '',
    priceDesc: row?.priceDesc || '',
    gallery: row?.gallery?.length ? [...row.gallery] : (row?.image ? [row.image] : []),
    status: row?.status || '未上架',
    grams: row?.grams ? Number(row.grams) : '',
    threshold: Number(row?.threshold ?? 5),
  })
  detailTab.value = 'intro'
}

function onCategoryChange() {
  if (formVisible.value) form.grams = ''
}
/** 新增商品：同时新建款式（SPU）与首个规格（SKU） */
async function openCreate() {
  const { skuCodes, spuCodes } = await loadCodeBase()
  formMode.value = 'create'
  resetForm()
  form.spuId = nextSpuCode(spuCodes)
  form.id = nextSkuCode(skuCodes)
  formVisible.value = true
}
/** 新增规格：沿用所属款式的名称、分类与图文，只维护克重与库存 */
async function openCreateSku(row) {
  const { skuCodes } = await loadCodeBase()
  const spu = spuList.value.find((item) => String(item.id) === String(row.spuId))
  formMode.value = 'create'
  resetForm(spu || { spuId: row.spuId, name: row.name, category: row.category, audience: row.audience })
  form.spuId = row.spuId
  form.id = nextSkuCode(skuCodes)
  formVisible.value = true
}
function openEdit(row) {
  if (guardLocked(row)) return
  const draft = draftForProduct(row.id)
  formMode.value = 'edit'
  if (draft?.snapshot?.after?.product) resetForm(draft.snapshot.after.product)
  else resetForm(row)
  formVisible.value = true
}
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
  if (!form.name.trim() || !form.id.trim() || !form.spuId.trim() || !form.category || !form.audience || !form.gallery.length) { showToast('请完整填写商品名称、分类、销售对象并上传商品图片'); return false }
  if (!(Number(form.grams) > 0)) { showToast('请选择克重'); return false }
  if (!Number.isInteger(Number(form.threshold)) || Number(form.threshold) < 0) {
    showToast('预警阈值须为非负整数')
    return false
  }
  const quote = quoteOf(form)
  if (!quote) { showToast('该分类与克重暂无价格行，请先在「价格本」配置后再保存商品'); return false }
  return true
}

function buildSnapshotPayload(oldProduct) {
  const now = new Date().toISOString()
  return {
    id: form.id.trim(),
    skuCode: form.id.trim(),
    spuId: form.spuId.trim(),
    name: form.name.trim(),
    category: form.category,
    ...(oldProduct?.subCategory ? { subCategory: oldProduct.subCategory } : {}),
    audience: form.audience,
    intro: form.intro.trim(),
    scenes: form.scenes.trim(),
    priceDesc: form.priceDesc.trim(),
    image: form.gallery[0],
    gallery: [...form.gallery],
    status: oldProduct ? form.status : '未上架',
    grams: Number(form.grams),
    price: Number(productPrice(form)),
    threshold: Number(form.threshold || 0),
    sold: oldProduct?.sold || 0,
    createdAt: oldProduct?.createdAt || now,
    updatedAt: now,
  }
}

async function saveDraft() {
  if (!validate()) return
  saving.value = true
  try {
    const existing = formMode.value === 'edit' ? await mock.get('products', form.id).catch(() => null) : null
    await saveProductDraft({ action: formMode.value, product: buildSnapshotPayload(existing), before: existing })
    formVisible.value = false
    showToast('草稿已保存，仅本人可见')
    listRef.value?.refresh()
    loadSummary()
  } finally {
    saving.value = false
  }
}

async function submitApproval() {
  if (!validate()) return
  if (formMode.value === 'edit' && pendingApprovalForProduct(form.id)) {
    showToast('该商品正在风控审核中，请勿重复提交')
    return
  }
  saving.value = true
  try {
    const existing = formMode.value === 'edit' ? await mock.get('products', form.id).catch(() => null) : null
    await submitProductApproval({ action: formMode.value, product: buildSnapshotPayload(existing), before: existing })
    formVisible.value = false
    showToast('已提交风控审核，审核通过后正式生效')
    listRef.value?.refresh()
    loadSummary()
  } finally {
    saving.value = false
  }
}

async function submitShelfApproval(row) {
  const existing = await mock.get('products', row.id)
  await submitProductApproval({ action: 'shelf', product: { ...existing, status: '已上架' }, before: existing })
}

async function toggleStatus(row) {
  if (guardLocked(row)) return
  if (row.status === '未上架') {
    await submitShelfApproval(row)
    showToast('已提交上架审批，待风控审核')
    listRef.value?.refresh()
    loadSummary()
    return
  }
  await mock.update('products', row.id, { status: '未上架', updatedAt: new Date().toISOString() })
  showToast('商品已下架')
  listRef.value?.refresh()
  loadSummary()
}

async function batchToggle(status, clear) {
  if (!selectedRows.value.length) return
  const selected = selectedRows.value
  if (selected.some((row) => pendingApprovalForProduct(row.id))) {
    showToast('所选商品中有正在风控审核中的商品，请取消选择后再操作')
    return
  }
  if (status === '已上架') {
    const targets = selected.filter((row) => row.status !== '已上架')
    if (!targets.length) { showToast('所选商品均已是已上架状态'); return }
    for (const row of targets) await submitShelfApproval(row)
    showToast(`已提交 ${targets.length} 个商品上架审批，待风控审核`)
    clear()
    listRef.value?.refresh()
    loadSummary()
    return
  }
  const now = new Date().toISOString()
  await Promise.all(selected.map((row) => mock.update('products', row.id, { status, updatedAt: now })))
  showToast(`已批量下架 ${selected.length} 个商品`)
  clear()
  listRef.value?.refresh()
  loadSummary()
}

async function handleDraftQuery() {
  const draftId = route.query?.draftId
  if (!draftId) return
  await loadApprovals()
  if (!ruleOptions.value.length) await loadRules()
  const draft = approvalById(String(draftId))
  if (draft && draft.status === '草稿' && draft.snapshot?.after?.product) {
    formMode.value = draft.action === 'create' ? 'create' : 'edit'
    resetForm(draft.snapshot.after.product)
    formVisible.value = true
  } else {
    showToast('该草稿已提交或不存在')
  }
  router.replace({ path: route.path })
}

let firstActivation = true
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  loadApprovals(true).then(() => listRef.value?.refresh()).catch(() => {})
  loadSummary()
  loadRules()
  loadWeights()
  if (route.query?.draftId) handleDraftQuery()
})
onMounted(async () => {
  loadOptions()
  loadSummary()
  loadWeights()
  await loadRules()
  if (route.query?.draftId) handleDraftQuery()
})
watch(() => auth.state.role, () => {
  loadApprovals(true).then(() => listRef.value?.refresh()).catch(() => {})
})
</script>

<style scoped>
.product-cell { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.spu-group { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.spu-group strong { font-size: var(--fs-13); font-weight: 600; }
.code-text { color: var(--text-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: var(--fs-12); white-space: nowrap; }
.section-hint { margin-left: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.product-thumb { width: 48px; height: 48px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.product-thumb-sm { width: 36px; height: 36px; border-radius: var(--radius-sm); }
.product-name-text { overflow: hidden; color: var(--text-main); font-size: var(--fs-13); text-overflow: ellipsis; white-space: nowrap; }
.price-lines { display: flex; flex-direction: column; gap: 1px; align-items: flex-end; font-variant-numeric: tabular-nums; white-space: nowrap; }
.price-lines small { font-size: var(--fs-12); }
.price-link { padding: 0; border: none; background: none; color: var(--color-danger); font-family: inherit; font-size: var(--fs-13); font-weight: 600; font-variant-numeric: tabular-nums; cursor: pointer; }
.price-link:hover { text-decoration: underline; }
.is-loss { color: var(--color-danger); font-weight: 600; }
.is-thin { color: var(--color-warning); font-weight: 600; }
.is-healthy { color: var(--color-success); font-weight: 600; }
.variant-price { display: flex; flex-direction: column; gap: 2px; align-items: flex-start; padding-top: 6px; font-variant-numeric: tabular-nums; }
.variant-price-line { display: inline-flex; align-items: baseline; gap: 4px; color: var(--color-danger); font-size: var(--fs-13); font-weight: 600; white-space: nowrap; }
.variant-price-line em { color: var(--text-muted); font-size: var(--fs-12); font-style: normal; font-weight: 400; }
.stock-lines { display: flex; flex-direction: column; gap: 1px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.stock-main { color: var(--text-main); font-size: var(--fs-13); font-weight: 600; }
.stock-main.is-link { padding: 0; border: none; background: none; font-family: inherit; font-weight: 600; cursor: pointer; }
.stock-main.is-link:hover { text-decoration: underline; }
.stock-main.is-low { color: var(--color-warning); }
.stock-main.is-empty { color: var(--color-danger); }
.stock-sub { color: var(--text-muted); font-size: var(--fs-12); }
.status-switch { display: inline-flex; align-items: center; gap: 6px; padding: 2px 6px 2px 2px; border: none; border-radius: var(--radius-full); background: transparent; color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; }
.status-switch.is-locked { cursor: not-allowed; opacity: 0.6; }
.status-knob { position: relative; width: 28px; height: 16px; border-radius: var(--radius-full); background: var(--bg-muted); box-shadow: inset 0 0 0 1px var(--border-color); transition: background 0.15s; }
.status-knob::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2); transition: transform 0.15s; }
.status-switch.is-on .status-knob { background: var(--color-primary); }
.status-switch.is-on .status-knob::after { transform: translateX(12px); }
.status-switch.is-on .status-text { color: var(--color-primary); }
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
.detail-content-block { display: flex; flex-direction: column; gap: var(--space-md); }
.detail-content-block .tabs-bar { margin-bottom: 0; }
.cell-actions .btn-text.is-locked { color: var(--text-disabled); }
.category-modal-body { display: flex; flex-direction: column; }
.tree-name { display: inline-flex; align-items: center; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.sort-value { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 24px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); }

.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
</style>
