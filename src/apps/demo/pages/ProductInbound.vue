<template>
  <ListPage ref="listRef" title="入库管理" description="成品入库、金料入库与期初入库，提交后需财务审核生效并生成批次" :fields="fields" :columns="columns" :request="request">
    <template #actions>
      <button v-permission="'product:edit'" class="btn btn-primary" @click="openCreate()">新建入库单</button>
    </template>
    <template #cell-items="{ row }">
      <div class="cell-main">
        <span>{{ row.items?.[0]?.productName || '—' }}<template v-if="(row.items?.length || 0) > 1"> 等 {{ row.items.length }} 种商品</template></span>
        <small><span class="mono">{{ row.items?.[0]?.productCode || '—' }}</span><template v-if="(row.items?.length || 0) > 1"> 等</template> · 共 {{ row.items?.reduce((sum, item) => sum + Number(item.pieces || 0), 0) || 0 }} 件 / {{ totalGrams(row) }} g</small>
      </div>
    </template>
    <template #cell-totalCost="{ row }">
      <div class="cell-main">
        <span>¥{{ money(row.items?.reduce((sum, item) => sum + Number(item.totalCost || 0), 0) || 0) }}</span>
        <small v-if="row.status !== '已通过' && row.items?.some((item) => Number(item.totalCost || 0) > 0)">预估</small>
      </div>
    </template>
    <template #cell-supplier="{ row }">
      <div class="cell-main">
        <span>{{ row.supplier || '—' }}</span>
      </div>
    </template>
    <template #cell-status="{ value }"><StatusTag :status="value" :type="docStatusType(value)" /></template>
    <template #cell-submitInfo="{ row }">
      <div class="cell-main">
        <span>{{ row.createdByName }}</span>
        <small>{{ formatDateTime(row.createdAt) }}</small>
      </div>
    </template>
    <template #cell-auditInfo="{ row }">
      <div class="cell-main">
        <span>{{ row.auditedByName || '—' }}</span>
        <small v-if="row.auditedAt">{{ formatDateTime(row.auditedAt) }}<template v-if="row.auditOpinion"> · {{ row.auditOpinion }}</template></small>
      </div>
    </template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" @click="openDetail(row)">查看</button>
        <template v-if="row.status === '已驳回'">
          <button v-permission="'product:edit'" class="btn btn-text" @click="openResubmit(row)">编辑重交</button>
          <button v-permission="'product:edit'" class="btn btn-text danger" @click="openVoid(row)">作废</button>
        </template>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="editingDoc ? '修改并重新提交入库单' : '新建入库单'" width="1040px">
    <div class="form-stack">
      <div class="form-section-title">单据信息</div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>入库类型</label>
          <div class="form-field">
            <ProSelect v-model="form.subType" class="form-control">
              <option v-for="item in INBOUND_TYPES" :key="item" :value="item">{{ item }}</option>
            </ProSelect>
            <InfoTip text="成品入库为采购可售成品（金条、金币等）；金料入库为采购原料金料用于再加工；期初入库为历史库存建账" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">{{ supplierLabel }}</label>
          <div class="form-field">
            <template v-if="purchaseInbound">
              <ProSelect v-if="form.supplierSelect !== '__custom__'" v-model="form.supplierSelect" class="form-control" @change="onSupplierSelectChange">
                <option value="">请选择供应商</option>
                <option v-for="name in supplierOptions" :key="name" :value="name">{{ name }}</option>
                <option value="__custom__">其他（手动输入）</option>
              </ProSelect>
              <input v-else v-model="form.supplier" class="form-control" :placeholder="supplierPlaceholder" />
              <small v-if="form.supplierSelect !== '__custom__' && selectedSupplierInfo" class="settlement-hint">
                {{ selectedSupplierInfo.type }} · 结算方式：{{ settlementText(selectedSupplierInfo) }}
              </small>
              <InfoTip text="供应商来自「供应商管理」档案，仅展示合作中供应商；名单外供应商选「其他（手动输入）」" />
            </template>
            <template v-else>
              <input v-model="form.supplier" class="form-control" :placeholder="supplierPlaceholder" />
              <InfoTip text="期初入库为历史库存建账，可填写历史库存来源说明" />
            </template>
          </div>
        </div>
      </div>
      <div class="form-row" v-if="purchaseInbound">
        <div class="form-item">
          <label class="form-label">采购日期</label>
          <div class="form-field">
            <input v-model="form.purchaseDate" class="form-control" type="date" />
            <InfoTip text="本次采购的实际日期，默认当天；批次入库时间以审核通过时间为准" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">采购单号</label>
          <div class="form-field">
            <input v-model="form.purchaseOrderNo" class="form-control" placeholder="如：PO20261201001" />
            <InfoTip text="选填；填写对应的上游采购单号，便于与采购合同核对" />
          </div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">入库仓库</label>
          <div class="form-field">
            <ProSelect v-model="form.warehouse" class="form-control">
              <option v-for="item in warehouseOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
            </ProSelect>
            <InfoTip text="只能选择启用状态的仓库；默认仓为未指定仓库时的落库仓，审核通过后批次归入所选仓库" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">备注</label>
          <div class="form-field">
            <input v-model="form.remark" class="form-control" placeholder="可填写批次说明" />
            <InfoTip text="补充说明批次用途或特殊约定，便于后续追溯" />
          </div>
        </div>
      </div>
      <div class="section-heading">
        <div class="form-section-title">入库明细</div>
        <button class="btn btn-sm" type="button" @click="addItem">添加入库明细</button>
      </div>
      <div class="item-table">
        <div class="item-row item-head">
          <span>款式<InfoTip text="先选款式（同款多个克重共用一个 SPU），再在右侧选择克重规格" /></span><span>克重<InfoTip text="一个克重即一个 SKU，选中后自动带出 SKU 编码与上次入库金价" /></span><span>数量<InfoTip text="本次入库的数量（件），须为正整数；总克重 = 数量 × 商品克重" /></span><span>采购金价<InfoTip text="每克金料的采购成本，按入库时的实际采购价填写" /></span><span>入库成本<InfoTip text="入库成本 = 采购金价 × 总克重" /></span><span></span>
        </div>
        <div v-for="(item, index) in form.items" :key="item.key" class="item-row">
          <ProSelect v-model="item.spuId" class="form-control" placeholder="选择款式" @change="onItemSpuChange(item)">
            <option value="">请选择款式</option>
            <template v-for="group in groupedSpuOptions" :key="group.name">
              <option value="" disabled data-group>{{ group.name }} · {{ group.items.length }} 个款式</option>
              <option v-for="spu in group.items" :key="spu.spuId" :value="spu.spuId" :data-depth="1" :data-img="spu.image" :data-desc="spu.__desc">{{ spu.name }}</option>
            </template>
          </ProSelect>
          <ProSelect v-model="item.productId" class="form-control" :disabled="!item.spuId" @change="onItemProductChange(item)">
            <option value="">{{ item.spuId ? '请选择克重' : '请先选款式' }}</option>
            <option v-for="product in skuOptionsOf(item.spuId)" :key="product.id" :value="product.id" :data-desc="product.__desc">{{ product.grams }}g · {{ product.skuCode || product.id }}</option>
          </ProSelect>
          <UnitInput v-model="item.pieces" unit="件" :min="1" :step="1" placeholder="数量" />
          <UnitInput v-model="item.goldPrice" unit="元/克" :min="0" :step="0.01" placeholder="采购金价" />
          <div class="item-calc">
            <strong class="item-calc-main">¥{{ money(itemTotalCost(item)) }}</strong>
            <span class="item-calc-sub">
              <span class="calc-item">{{ itemGrams(item) }} g<InfoTip text="总克重 = 数量 × 商品克重，商品克重取自商品档案" /></span>
              <span class="calc-sep">·</span>
              <span class="calc-item">¥{{ money(itemUnitCost(item)) }}/克<InfoTip text="单克成本 = 入库成本 ÷ 总克重，通常与采购金价一致" /></span>
            </span>
          </div>
          <button class="btn btn-text danger" type="button" :disabled="form.items.length === 1" @click="form.items.splice(index, 1)">移除</button>
        </div>
      </div>
      <p class="form-tip">找不到目标商品？商品需先在「商品管理」建档后才能入库，<button class="link-btn" type="button" @click="goCreateProduct">去建档</button>。</p>
      <div class="form-item">
        <label class="form-label">附件凭证</label>
        <div class="form-field form-field-top">
          <div class="uploader">
            <div v-for="(image, index) in form.attachments" :key="`${index}-${image.length}`" class="uploader-item">
              <img :src="image" alt="附件凭证" />
              <button class="uploader-remove" type="button" @click="form.attachments.splice(index, 1)">删除</button>
            </div>
            <label class="uploader-add">
              <input type="file" accept="image/*" multiple @change="onPickAttachments" />
              <span class="uploader-plus">+</span>
              <span>上传凭证</span>
            </label>
          </div>
          <InfoTip text="选传；可附采购合同、过磅单或验收照片，便于财务核对" />
        </div>
        <p class="form-tip">支持一次上传多张，单张不超过 5MB。</p>
      </div>
      <div class="doc-total">
        <span>入库合计</span>
        <strong>{{ formTotalPieces }} 件 / {{ formTotalGrams }} g · ¥{{ money(formTotalCost) }}</strong>
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitForm">{{ saving ? '提交中…' : (editingDoc ? '重新提交审核' : '提交审核') }}</button>
    </template>
  </ProModal>

  <ProModal v-model:visible="detailVisible" title="入库单详情" width="900px" height="min(calc(100vh - 48px), 760px)">
    <div v-if="activeDoc" class="detail-stack">
      <div class="desc-grid">
        <div class="desc-item"><span class="desc-label">入库单号</span><span class="desc-value">{{ activeDoc.docNo }}</span></div>
        <div class="desc-item"><span class="desc-label">入库类型</span><span class="desc-value">{{ activeDoc.subType }}</span></div>
        <div class="desc-item"><span class="desc-label">供应商 / 来源</span><span class="desc-value">{{ activeDoc.supplier || '—' }}</span></div>
        <div class="desc-item"><span class="desc-label">仓库</span><span class="desc-value">{{ activeDoc.warehouse }}</span></div>
        <div class="desc-item"><span class="desc-label">单据状态</span><span class="desc-value"><StatusTag :status="activeDoc.status" :type="docStatusType(activeDoc.status)" /></span></div>
        <template v-if="activeDoc.subType !== '期初入库'">
          <div class="desc-item"><span class="desc-label">采购日期</span><span class="desc-value">{{ activeDoc.purchaseDate || '—' }}</span></div>
          <div class="desc-item"><span class="desc-label">采购单号</span><span class="desc-value">{{ activeDoc.purchaseOrderNo || '—' }}</span></div>
        </template>
        <div class="desc-item"><span class="desc-label">提交人</span><span class="desc-value">{{ activeDoc.createdByName }} · {{ formatDateTime(activeDoc.createdAt) }}</span></div>
        <div class="desc-item"><span class="desc-label">审核人</span><span class="desc-value">{{ activeDoc.auditedByName || '—' }}<template v-if="activeDoc.auditedAt"> · {{ formatDateTime(activeDoc.auditedAt) }}</template></span></div>
        <div class="desc-item"><span class="desc-label">审核意见</span><span class="desc-value">{{ activeDoc.auditOpinion || '—' }}</span></div>
        <div class="desc-item"><span class="desc-label">备注</span><span class="desc-value">{{ activeDoc.remark || '—' }}</span></div>
      </div>
      <section v-if="activeDoc.attachments?.length" class="detail-section">
        <h3>附件凭证</h3>
        <div class="attachment-list">
          <img v-for="(image, index) in activeDoc.attachments" :key="index" class="attachment-thumb" :src="image" alt="附件凭证" />
        </div>
      </section>
      <section class="detail-section">
        <h3>入库明细<InfoTip v-if="activeDoc.status !== '已通过'" text="待审核 / 已驳回单据展示按填写的采购价预估的成本；审核通过后按实际成本生成批次" /></h3>
        <div class="doc-table">
          <div class="doc-row doc-head">
            <span>商品</span><span>件数</span><span class="v-right">克重</span><span class="v-right">采购金价</span><span class="v-right">单位成本</span><span class="v-right">入库成本</span><span>批次号</span>
          </div>
          <div v-for="(item, index) in activeDoc.items" :key="index" class="doc-row">
            <span>{{ item.productName }} · {{ item.grams }}g<small class="doc-code">{{ item.productCode }}</small></span>
            <span>{{ item.pieces }} 件</span>
            <span class="v-right">{{ item.totalGrams }} g</span>
            <span class="v-right">{{ item.goldPrice ? `¥${money(item.goldPrice)}/克` : '按历史成本入账' }}</span>
            <span class="v-right">¥{{ money(item.unitCost) }}/克</span>
            <span class="v-right">¥{{ money(item.totalCost) }}</span>
            <span class="mono">{{ item.batchNo }}</span>
          </div>
        </div>
      </section>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="detailVisible = false">关闭</button>
    </template>
  </ProModal>

  <ProModal
    v-model:visible="voidVisible"
    title="确认作废"
    width="480px"
    confirm-text="确认作废"
    :confirm-loading="voiding"
    @confirm="confirmVoid"
  >
    <div class="confirm-stack">
      <p class="confirm-line">确认作废入库单 <strong class="mono">{{ voidTarget?.docNo }}</strong>？</p>
      <p class="form-tip">作废后单据状态变为「已作废」，不产生任何库存与流水变动；作废操作会记录操作人与时间。</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, paginateRows } from '../mock.js'
import { createInventoryDoc, groupProductsByCategory, INBOUND_TYPES, isPurchaseInbound, loadProductPickerContext, loadWarehouseOptions, productOptionDesc, resubmitInventoryDoc, roundMoney, voidInventoryDocument } from '../inventory-store.js'
import { submitInventoryApproval } from '../approval-store.js'
import { compressImageFiles } from '../attachment.js'


const route = useRoute()
const router = useRouter()
const { state: authState } = useAuth()
const listRef = ref(null)
const formVisible = ref(false)
const saving = ref(false)
const detailVisible = ref(false)
const activeDoc = ref(null)
const productOptions = ref([])
const supplierOptions = ref([])
const supplierList = ref([])
const warehouseOptions = ref([])
const editingDoc = ref(null)
const voidVisible = ref(false)
const voiding = ref(false)
const voidTarget = ref(null)
const latestBatchMap = ref({})
const CUSTOM_SUPPLIER = '__custom__'
const form = reactive({
  subType: '成品入库', supplierSelect: '', supplier: '', warehouse: '', remark: '',
  purchaseDate: '', purchaseOrderNo: '', attachments: [], items: [],
})

const fields = [
  { key: 'kwDocNo', label: '入库单号', placeholder: '请输入入库单号' },
  { key: 'kwProduct', label: '商品', placeholder: '商品名称 / 编号' },
  { key: 'subType', label: '入库类型', type: 'select', options: INBOUND_TYPES.map((value) => ({ label: value, value })) },
  { key: 'status', label: '单据状态', type: 'select', options: ['待财务审核', '已通过', '已驳回', '已作废'].map((value) => ({ label: value, value })) },
]
const columns = [
  { key: 'docNo', label: '入库单号', width: 150, tip: '入库单据编号，审核通过后关联生成对应批次号' },
  { key: 'subType', label: '入库类型', width: 100, tip: '成品入库为采购可售成品；金料入库为采购原料金料；期初入库为历史库存建账' },
  { key: 'supplier', label: '供应商 / 来源', minWidth: 180, tip: '成品入库、金料入库展示供应商（来自供应商档案）；期初入库展示历史库存来源' },
  { key: 'items', label: '入库明细', minWidth: 210, tip: '本次入库的商品、件数与合计克重' },
  { key: 'totalCost', label: '入库成本', width: 120, align: 'right', tip: '入库成本 = 采购金价 × 克重；待审核与已驳回单据展示提交时预估' },
  { key: 'status', label: '单据状态', width: 105, tip: '仓库提交后进入待财务审核；审核通过才真正生成批次并更新库存；驳回单据可编辑重交或作废，均不产生库存变动' },
  { key: 'submitInfo', label: '提交信息', width: 150, tip: '提交人及提交时间' },
  { key: 'auditInfo', label: '审核信息', width: 190, tip: '审核人、审核时间及审核意见' },
  { key: 'actions', label: '操作', width: 185, align: 'right' },
]

function docStatusType(status) {
  return status === '已通过' ? 'success' : status === '已驳回' ? 'danger' : status === '已作废' ? 'gray' : 'warning'
}
function totalGrams(row) {
  return roundMoney((row.items || []).reduce((sum, item) => sum + Number(item.totalGrams || 0), 0))
}
async function request(params) {
  const { page = 1, pageSize = 10, kwDocNo = '', kwProduct = '', subType = '', status = '' } = params
  const result = await mock.query('inventoryDocs', { page: 1, pageSize: 10000, docType: 'inbound' })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list
    .filter((row) =>
      (!kwDocNo || lower(row.docNo).includes(lower(kwDocNo))) &&
      (!subType || row.subType === subType) &&
      (!status || row.status === status) &&
      (!kwProduct || (row.items || []).some((item) => lower(item.productName).includes(lower(kwProduct)) || lower(item.productId).includes(lower(kwProduct))))
    )
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  return paginateRows(rows, page, pageSize)
}

const supplierLabel = computed(() => {
  if (form.subType === '期初入库') return '来源说明'
  return '供应商 / 来源'
})
/** 成品入库 / 金料入库属于采购类入库，需要供应商与采购信息 */
const purchaseInbound = computed(() => isPurchaseInbound(form.subType))
const supplierPlaceholder = computed(() => {
  if (form.subType === '期初入库') return '如：历史柜台库存'
  return '如：深圳黄金供应链有限公司'
})
const selectedSupplierInfo = computed(() =>
  supplierList.value.find((row) => row.name === form.supplierSelect) || null
)
function settlementText(supplier) {
  return supplier.settlement === '账期' ? `账期 ${supplier.accountDays || 0} 天` : supplier.settlement || '—'
}

function newItem(productId = '') {
  return { key: `row-${Date.now()}-${Math.random()}`, spuId: '', productId, pieces: 1, goldPrice: '' }
}
function productOf(item) {
  return productOptions.value.find((product) => product.id === item.productId)
}
/** 该商品最近一次入库的成本（无入库历史返回 null） */
function lastCostOf(item) {
  const latest = latestBatchMap.value[item.productId]
  const cost = latest?.costDetail
  return cost && Number(cost.goldPrice) > 0 ? cost : null
}
/** 款式按分类分组：同款多个克重共用一个 SPU，先选款式再选克重 */
const groupedSpuOptions = computed(() => groupProductsByCategory(productOptions.value).map((group) => {
  const map = new Map()
  group.items.forEach((product) => {
    const key = String(product.spuId || product.id)
    if (!map.has(key)) map.set(key, { spuId: key, name: product.name, image: product.image, items: [], availablePieces: 0, availableGrams: 0 })
    const spu = map.get(key)
    spu.items.push(product)
    spu.availablePieces += Number(product.__availablePieces || 0)
    spu.availableGrams += Number(product.__availableGrams || 0)
  })
  return {
    name: group.name,
    items: [...map.values()].map((spu) => ({
      ...spu,
      __desc: `${spu.items.length} 个规格 · 可用 ${spu.availablePieces} 件 / ${roundMoney(spu.availableGrams)} g`,
    })),
  }
}))
/** 克重选项只取当前款式下的规格，按克重升序 */
function skuOptionsOf(spuId) {
  if (!spuId) return []
  return productOptions.value
    .filter((product) => String(product.spuId || product.id) === String(spuId))
    .sort((a, b) => Number(a.grams) - Number(b.grams))
}
/** 切换款式时清空克重与成本预填，避免出现「款式 A + 规格 B」的错配 */
function onItemSpuChange(item) {
  item.productId = ''
  item.goldPrice = ''
}
function onItemProductChange(item) {
  const product = productOf(item)
  if (!product) return
  const lastCost = lastCostOf(item)
  if (lastCost) {
    // 与商品主数据衔接：自动预填上次采购金价，录入人可改
    item.goldPrice = Number(lastCost.goldPrice)
  } else if (item.goldPrice === '') {
    item.goldPrice = 590
  }
}
function itemGrams(item) {
  const product = productOf(item)
  return roundMoney(Number(item.pieces || 0) * Number(product?.grams || 0))
}
function itemTotalCost(item) {
  return roundMoney(Number(item.goldPrice || 0) * itemGrams(item))
}
function itemUnitCost(item) {
  const grams = itemGrams(item)
  return grams > 0 ? roundMoney(itemTotalCost(item) / grams) : 0
}
const formTotalPieces = computed(() => form.items.reduce((sum, item) => sum + Number(item.pieces || 0), 0))
const formTotalGrams = computed(() => roundMoney(form.items.reduce((sum, item) => sum + itemGrams(item), 0)))
const formTotalCost = computed(() => roundMoney(form.items.reduce((sum, item) => sum + itemTotalCost(item), 0)))

function addItem() { form.items.push(newItem()) }
function onSupplierSelectChange(value) {
  if (value !== CUSTOM_SUPPLIER) form.supplier = ''
}
async function onPickAttachments(event) {
  const files = event.target.files
  event.target.value = ''
  const images = await compressImageFiles(files)
  const skipped = files.length - images.length
  if (skipped > 0) showToast(`${skipped} 张图片超过 5MB 或格式不支持，已跳过`)
  form.attachments.push(...images)
}
/** 商品选项：与商品管理同一套商品口径（图 + 名称 + 规格 + 编号 + 分类 + 当前库存 + 成本参照） */
async function loadProducts() {
  const { products, stockMap, latestBatch } = await loadProductPickerContext()
  latestBatchMap.value = latestBatch
  productOptions.value = products.map((product) => ({
    ...product,
    __desc: productOptionDesc({ product, stockEntry: stockMap[product.id], latestBatch: latestBatch[product.id], stockLabel: '可用' }),
    __availablePieces: Number(stockMap[product.id]?.availablePieces || 0),
    __availableGrams: Number(stockMap[product.id]?.availableGrams || 0),
  }))
}
/** 入库供应商下拉：读「供应商管理」档案，仅展示合作中供应商 */
async function loadSupplierOptions() {
  const result = await mock.query('suppliers', { page: 1, pageSize: 10000, status: '合作中' })
  supplierList.value = result.list
  supplierOptions.value = result.list.map((row) => row.name)
}
/** 入库仓库下拉：读「仓库档案」，仅展示启用状态仓库，默认仓置顶 */
async function loadWarehouses() {
  warehouseOptions.value = await loadWarehouseOptions()
}
function today() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
function syncSupplierSelect(supplier) {
  if (!supplier) {
    form.supplierSelect = ''
    form.supplier = ''
  } else if (supplierOptions.value.includes(supplier)) {
    form.supplierSelect = supplier
    form.supplier = ''
  } else {
    form.supplierSelect = CUSTOM_SUPPLIER
    form.supplier = supplier
  }
}
async function resetForm() {
  Object.assign(form, {
    subType: '成品入库', supplierSelect: '', supplier: '', warehouse: warehouseOptions.value[0]?.value || '', remark: '',
    purchaseDate: today(), purchaseOrderNo: '', attachments: [], items: [newItem()],
  })
}
async function openCreate(productId = '') {
  await Promise.all([loadProducts(), loadSupplierOptions(), loadWarehouses()])
  editingDoc.value = null
  await resetForm()
  if (productId) {
    const product = productOptions.value.find((row) => String(row.id) === String(productId))
    form.items[0].spuId = product ? String(product.spuId || product.id) : ''
    form.items[0].productId = String(productId)
    onItemProductChange(form.items[0])
  }
  formVisible.value = true
}
/** 商品需先在商品管理建档，入库侧只做引导不做现场新建 */
function goCreateProduct() {
  formVisible.value = false
  router.push({ path: '/admin/product-list' })
}
async function openResubmit(row) {
  await Promise.all([loadProducts(), loadSupplierOptions(), loadWarehouses()])
  editingDoc.value = row
  const items = (row.items || []).map((raw) => ({
    key: `row-${Date.now()}-${Math.random()}`,
    spuId: String(productOptions.value.find((product) => String(product.id) === String(raw.productId))?.spuId || ''),
    productId: raw.productId,
    pieces: Number(raw.pieces || 1),
    goldPrice: raw.goldPrice || '',
    batchNo: raw.batchNo || '',
  }))
  Object.assign(form, {
    subType: row.subType,
    warehouse: row.warehouse || warehouseOptions.value[0]?.value || '',
    remark: row.remark || '',
    purchaseDate: row.purchaseDate || today(),
    purchaseOrderNo: row.purchaseOrderNo || '',
    attachments: [...(row.attachments || [])],
    items,
  })
  syncSupplierSelect(row.supplier || '')
  formVisible.value = true
}
async function submitForm() {
  const supplier = form.supplierSelect === CUSTOM_SUPPLIER ? form.supplier.trim() : form.supplierSelect
  if (purchaseInbound.value && !supplier) { showToast(`请选择或填写供应商`); return }
  if (!form.warehouse) { showToast('请选择入库仓库'); return }
  if (!form.items.length) { showToast('请添加入库明细'); return }
  for (const item of form.items) {
    const product = productOf(item)
    if (!product) { showToast('请为每条明细选择商品'); return }
    if (!Number.isInteger(Number(item.pieces)) || Number(item.pieces) <= 0) { showToast('入库数量须为正整数'); return }
    if (Number(item.goldPrice) < 0 || item.goldPrice === '' || Number.isNaN(Number(item.goldPrice))) { showToast('请填写有效的采购金价'); return }
  }
  saving.value = true
  try {
    const items = form.items.map((item) => {
      const product = productOf(item)
      const totalGrams = itemGrams(item)
      const payload = {
        productId: product.id,
        productName: product.name,
        productCode: product.id,
        category: product.category,
        grams: Number(product.grams),
        pieces: Number(item.pieces),
        goldPrice: Number(item.goldPrice),
        totalGrams,
        totalCost: itemTotalCost(item),
        unitCost: itemUnitCost(item),
      }
      if (item.batchNo) payload.batchNo = item.batchNo
      return payload
    })
    const payload = {
      subType: form.subType,
      supplier,
      warehouse: form.warehouse,
      remark: form.remark.trim(),
      attachments: form.attachments,
      purchaseDate: purchaseInbound.value ? form.purchaseDate : '',
      purchaseOrderNo: purchaseInbound.value ? form.purchaseOrderNo.trim() : '',
      items,
    }
    if (editingDoc.value) {
      const doc = await resubmitInventoryDoc(editingDoc.value.id, payload)
      await submitInventoryApproval(doc)
      showToast('入库单已修改并重新提交，待财务审核')
    } else {
      const doc = await createInventoryDoc({ docType: 'inbound', ...payload })
      await submitInventoryApproval(doc)
      showToast('入库单已提交，待财务审核')
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}
function openVoid(row) {
  voidTarget.value = row
  voidVisible.value = true
}
async function confirmVoid() {
  if (!voidTarget.value) return
  voiding.value = true
  try {
    await voidInventoryDocument(voidTarget.value.id, { operatorName: authState.user.name })
    voidVisible.value = false
    showToast(`入库单 ${voidTarget.value.docNo} 已作废`)
    listRef.value?.refresh()
  } finally {
    voiding.value = false
  }
}
function openDetail(row) {
  activeDoc.value = row
  detailVisible.value = true
}
onMounted(async () => {
  await loadProducts()
  const docNo = route.query?.docNo
  if (docNo) {
    const doc = await mock.get('inventoryDocs', String(docNo)).catch(() => null)
    if (doc?.docType === 'inbound') openDetail(doc)
    router.replace({ path: route.path })
    return
  }
  const productId = route.query?.productId
  if (productId && route.query?.create === '1') openCreate(String(productId))
  else loadSupplierOptions()
})
</script>

<style scoped>
.cell-main { display: flex; flex-direction: column; gap: 2px; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); }
.v-right { text-align: right; }
.mono { font-family: var(--font-mono); }
.doc-code { display: block; color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); font-weight: 400; }
.doc-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow-x: auto; }
.doc-row { display: grid; grid-template-columns: minmax(140px, 1.6fr) 50px 58px 96px 88px 80px minmax(104px, auto); gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); font-size: var(--fs-12); min-width: 760px; }
.doc-row:first-child { border-top: none; }
.doc-head { background: var(--bg-muted); color: var(--text-muted); }
.section-heading { display: flex; align-items: center; justify-content: space-between; }
.item-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow-x: auto; }
.item-row { display: grid; grid-template-columns: minmax(150px, 1.1fr) 118px 88px 132px minmax(168px, 1fr) 46px; gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); }
.item-row:first-child { border-top: none; }
.item-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.item-calc { display: flex; flex-direction: column; gap: 2px; font-size: var(--fs-12); }
.item-calc-main { font-size: var(--fs-13); font-weight: 600; font-variant-numeric: tabular-nums; }
.item-calc-sub { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.calc-item { display: inline-flex; align-items: center; gap: 2px; }
.calc-sep { color: var(--text-disabled, var(--text-muted)); }
.item-calc strong { color: var(--text-main); font-weight: 500; }
.doc-total { display: flex; align-items: center; justify-content: flex-end; gap: var(--space-md); padding: var(--space-md) var(--space-lg); background: var(--bg-muted); border-radius: var(--radius-md); font-size: var(--fs-13); }
.doc-total strong { color: var(--color-danger); }
.desc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md) var(--space-xl); }
.desc-item { display: flex; gap: var(--space-sm); font-size: var(--fs-13); }
.desc-label { flex: 0 0 78px; color: var(--text-muted); }
.desc-value { color: var(--text-main); }
.settlement-hint { display: block; color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); display: flex; align-items: center; }
.attachment-list { display: flex; flex-wrap: wrap; gap: var(--space-md); }
.attachment-thumb { width: 88px; height: 88px; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); cursor: zoom-in; }
.uploader { display: flex; flex-wrap: wrap; gap: var(--space-md); }
.uploader-item { position: relative; width: 88px; height: 88px; border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; background: var(--bg-muted); }
.uploader-item img { width: 100%; height: 100%; object-fit: cover; }
.uploader-remove { position: absolute; inset: auto 0 0; padding: 3px 0; border: none; background: rgba(0, 0, 0, 0.6); color: #fff; font-size: var(--fs-12); cursor: pointer; }
.uploader-add { display: flex; flex: 0 0 88px; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 88px; height: 88px; border: 1px dashed var(--border-color); border-radius: var(--radius-md); color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; transition: border-color 0.15s, color 0.15s; }
.uploader-add:hover { border-color: var(--color-primary); color: var(--color-primary); }
.uploader-add input { display: none; }
.uploader-plus { font-size: 22px; line-height: 1; }
.confirm-stack { display: flex; flex-direction: column; gap: var(--space-sm); }
.confirm-line { margin: 0; font-size: var(--fs-14); }
.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
.link-btn { padding: 0; border: none; background: none; color: var(--color-primary); font-size: inherit; font-family: inherit; cursor: pointer; }
.link-btn:hover { text-decoration: underline; }
</style>
