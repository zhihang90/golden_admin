<template>
  <SummaryBar :items="summaryItems" />

  <div class="notice-strip">
    <span class="notice-main">盘点治理规则</span>
    <span class="notice-sub">盘点结果经财务审核通过后才生效；盘盈按盘盈成本新建批次入账，盘亏按批次成本 FIFO 扣减；盘亏金额超过 ¥10,000 的单据须填写差异说明并经复核</span>
  </div>

  <ListPage ref="listRef" title="库存盘点" description="按商品核对账面库存与实盘数量，盘盈盘亏经财务审核后生成批次与流水" :fields="fields" :columns="columns" :request="request">
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('盘点单')">导出 Excel</button>
      <button v-permission="'product:edit'" class="btn btn-primary" @click="openCreate">新建盘点单</button>
    </template>
    <template #cell-items="{ row }">
      <div class="cell-main">
        <span>{{ row.items?.[0]?.productName || '—' }}<template v-if="(row.items?.length || 0) > 1"> 等 {{ row.items.length }} 种商品</template></span>
        <small>{{ row.stocktakeType || '抽盘' }} · 共 {{ row.items?.length || 0 }} 条盘点明细</small>
      </div>
    </template>
    <template #cell-diff="{ row }">
      <div class="cell-main">
        <span v-for="(item, index) in row.items" :key="index">
          {{ item.productName }}：<strong :class="item.diffPieces > 0 ? 'text-green' : item.diffPieces < 0 ? 'text-red' : ''">{{ item.diffPieces > 0 ? '盘盈 ' : item.diffPieces < 0 ? '盘亏 ' : '无差异 ' }}{{ item.diffPieces !== 0 ? `${Math.abs(item.diffPieces)} 件 / ${roundMoney(Math.abs(diffGramsOf(item)))} 克` : '' }}</strong>
        </span>
      </div>
    </template>
    <template #cell-costImpact="{ row }">
      <div class="cell-main">
        <span class="impact-line">¥{{ money(costImpactTotal(row)) }} <StatusTag v-if="isDiffOverLimit(row)" status="差异超限" type="warning" /></span>
        <small v-if="row.status !== '已通过' && costImpactTotal(row) !== 0">预估</small>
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

  <ProModal v-model:visible="formVisible" :title="editingDoc ? '修改并重新提交盘点单' : '新建盘点单'" width="1040px">
    <div class="form-stack">
      <div class="form-section-title">单据信息</div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>盘点类型<InfoTip text="抽盘为抽查部分商品；全仓盘点自动带入全部在库商品逐一核对" /></label>
          <ProSelect v-model="form.stocktakeType" class="form-control" @change="onStocktakeTypeChange">
            <option v-for="item in STOCKTAKE_TYPES" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">盘点仓库</label>
          <input class="form-control" :value="WAREHOUSE_NAME" disabled />
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>盘点原因<InfoTip text="按盘点计划选择原因，将记录到库存流水便于追溯" /></label>
          <ProSelect v-model="form.reason" class="form-control">
            <option v-for="item in STOCKTAKE_REASONS" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">备注<InfoTip text="补充说明盘点安排或特殊情况" /></label>
          <input v-model="form.remark" class="form-control" placeholder="可填写补充说明" />
        </div>
        <div class="form-item">
          <label class="form-label">差异说明<InfoTip text="预估盘亏金额超过 ¥10,000 时必填；说明差异原因与处理方式，随单据送财务复核" /></label>
          <input v-model="form.diffNote" class="form-control" placeholder="如：实盘短少原因与处理方式" />
        </div>
      </div>
      <div class="section-heading">
        <div class="form-section-title">盘点明细</div>
        <button class="btn btn-sm" type="button" :disabled="form.stocktakeType === '全仓盘点'" @click="addItem">{{ form.stocktakeType === '全仓盘点' ? '全仓盘点已自动带入在库商品' : '添加盘点商品' }}</button>
      </div>
      <div class="item-table">
        <div class="item-row item-head">
          <span>商品</span><span>账面库存<InfoTip text="当前批次汇总后的在库件数与克重，不含待审核单据的影响" /></span><span>实盘件数<InfoTip text="仓库实地盘点得到的实际件数，须为非负整数" /></span><span>差异<InfoTip text="实盘件数 - 账面件数；正数为盘盈，负数为盘亏" /></span><span>盘盈成本（元/克）<InfoTip text="盘盈部分新建批次时使用的单位成本，默认取当前批次加权成本；盘亏按 FIFO 扣减批次成本" /></span><span></span>
        </div>
        <div v-for="(item, index) in form.items" :key="item.key" class="item-row">
          <ProSelect v-model="item.productId" class="form-control" placeholder="选择商品" @change="onItemProductChange(item)">
            <option value="">请选择商品</option>
            <template v-for="group in groupedProductOptions" :key="group.name">
              <option value="" disabled data-group>{{ group.name }} · {{ group.items.length }} 个商品</option>
              <option v-for="product in group.items" :key="product.id" :value="product.id" :data-depth="1" :data-img="product.image" :data-desc="product.__desc">{{ product.name }} · {{ product.grams }}克</option>
            </template>
          </ProSelect>
          <div class="static-cell">
            <span v-if="item.productId">{{ bookOf(item).pieces }} 件 / {{ bookOf(item).grams }} 克</span>
            <span v-else class="text-muted">—</span>
          </div>
          <input v-model.number="item.actualPieces" class="form-control" type="number" min="0" step="1" placeholder="实盘件数" />
          <div class="static-cell">
            <span v-if="!item.productId" class="text-muted">请先选择商品</span>
            <strong v-else-if="diffOf(item) > 0" class="text-green">盘盈 {{ diffOf(item) }} 件</strong>
            <strong v-else-if="diffOf(item) < 0" class="text-red">盘亏 {{ Math.abs(diffOf(item)) }} 件</strong>
            <span v-else>无差异</span>
          </div>
          <input v-model.number="item.unitCost" class="form-control" type="number" min="0" step="0.01" :disabled="diffOf(item) <= 0" placeholder="盘盈入库成本" />
          <button class="btn btn-text danger" type="button" :disabled="form.items.length === 1" @click="form.items.splice(index, 1)">移除</button>
        </div>
      </div>
      <p class="form-tip">差异按提交时的账面库存快照计算；审核通过时若库存已变动，将按提交时快照进行调整。</p>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitForm">{{ saving ? '提交中…' : (editingDoc ? '重新提交审核' : '提交审核') }}</button>
    </template>
  </ProModal>

  <ProModal v-model:visible="detailVisible" title="盘点单详情" width="880px" height="min(calc(100vh - 48px), 760px)">
    <div v-if="activeDoc" class="detail-stack">
      <div class="desc-grid">
        <div class="desc-item"><span class="desc-label">盘点单号</span><span class="desc-value">{{ activeDoc.docNo }}</span></div>
        <div class="desc-item"><span class="desc-label">盘点类型</span><span class="desc-value">{{ activeDoc.stocktakeType || '抽盘' }}</span></div>
        <div class="desc-item"><span class="desc-label">盘点仓库</span><span class="desc-value">{{ activeDoc.warehouse }}</span></div>
        <div class="desc-item"><span class="desc-label">单据状态</span><span class="desc-value"><StatusTag :status="activeDoc.status" :type="docStatusType(activeDoc.status)" /></span></div>
        <div class="desc-item"><span class="desc-label">提交人</span><span class="desc-value">{{ activeDoc.createdByName }} · {{ formatDateTime(activeDoc.createdAt) }}</span></div>
        <div class="desc-item"><span class="desc-label">审核人</span><span class="desc-value">{{ activeDoc.auditedByName || '—' }}<template v-if="activeDoc.auditedAt"> · {{ formatDateTime(activeDoc.auditedAt) }}</template></span></div>
        <div class="desc-item"><span class="desc-label">审核意见</span><span class="desc-value">{{ activeDoc.auditOpinion || '—' }}</span></div>
        <div class="desc-item"><span class="desc-label">盘点原因</span><span class="desc-value">{{ activeDoc.reason || '—' }}</span></div>
        <div class="desc-item"><span class="desc-label">备注</span><span class="desc-value">{{ activeDoc.remark || '—' }}</span></div>
        <div class="desc-item"><span class="desc-label">差异说明</span><span class="desc-value">{{ activeDoc.diffNote || '—' }}</span></div>
      </div>
      <section class="detail-section">
        <h3>盘点明细<InfoTip text="差异按提交时的账面库存快照计算；审核通过时按快照调整批次与库存；盘点后结存 = 账面 + 差异，可与库存流水核对" /></h3>
        <div class="doc-table">
          <div class="doc-row doc-head">
            <span>商品</span><span class="v-right">账面数量</span><span class="v-right">实盘数量</span><span class="v-right">差异</span><span class="v-right">盘点后结存</span><span class="v-right">成本影响</span><span>批次号</span>
          </div>
          <div v-for="(item, index) in activeDoc.items" :key="index" class="doc-row">
            <span>{{ item.productName }} · {{ item.grams }}克</span>
            <span class="v-right">{{ item.bookPieces }} 件 / {{ roundMoney(Number(item.bookPieces) * Number(item.grams || 0)) }} 克</span>
            <span class="v-right">{{ item.actualPieces }} 件</span>
            <span class="v-right"><strong :class="item.diffPieces > 0 ? 'text-green' : item.diffPieces < 0 ? 'text-red' : ''">{{ item.diffPieces > 0 ? '+' : '' }}{{ item.diffPieces }} 件 / {{ diffGramsOf(item) > 0 ? '+' : '' }}{{ roundMoney(diffGramsOf(item)) }} 克</strong></span>
            <span class="v-right">{{ Number(item.bookPieces || 0) + Number(item.diffPieces || 0) }} 件</span>
            <span class="v-right">
              ¥{{ money(item.costAmount ?? roundMoney(Number(item.diffPieces || 0) * Number(item.grams || 0) * Number(item.unitCost || 0))) }}
              <small v-if="activeDoc.status !== '已通过'" class="text-muted">（预估）</small>
            </span>
            <span class="mono">{{ item.batchNo || '—' }}</span>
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
      <p class="confirm-line">确认作废盘点单 <strong class="mono">{{ voidTarget?.docNo }}</strong>？</p>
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
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, paginateRows } from '../mock.js'
import { aggregateBatches, createInventoryDoc, groupProductsByCategory, loadProductPickerContext, productOptionDesc, resubmitInventoryDoc, roundMoney, voidInventoryDocument, WAREHOUSE_NAME } from '../inventory-store.js'
import { submitInventoryApproval } from '../approval-store.js'
import { exportExcel } from '../../../framework/utils/export.js'

const route = useRoute()
const router = useRouter()
const { state: authState } = useAuth()

const STOCKTAKE_TYPES = ['抽盘', '全仓盘点']
const STOCKTAKE_REASONS = ['月度盘点', '季度盘点', '临时抽盘', '其他']
/** 差异治理阈值：盘亏成本金额超过该值的盘点单须填写差异说明并复核 */
const STOCKDIFF_LIMIT = 10000

const listRef = ref(null)
const formVisible = ref(false)
const saving = ref(false)
const detailVisible = ref(false)
const activeDoc = ref(null)
const productOptions = ref([])
const batches = ref([])
const editingDoc = ref(null)
const voidVisible = ref(false)
const voiding = ref(false)
const voidTarget = ref(null)
const form = reactive({ stocktakeType: '抽盘', reason: '月度盘点', remark: '', diffNote: '', items: [] })
const summary = reactive({ monthCount: 0, gainPieces: 0, gainAmount: 0, lossPieces: 0, lossAmount: 0, overLimit: 0 })

const summaryItems = computed(() => [
  { label: '本月盘点单', value: `${summary.monthCount} 张`, tip: '本月创建的盘点单数量（含待审核与已驳回）' },
  { label: '累计盘盈', value: `${summary.gainPieces} 件 / ¥${money(summary.gainAmount)}`, tip: '已审核通过的盘点单盘盈合计（件数与成本金额）' },
  { label: '累计盘亏', value: `${summary.lossPieces} 件 / ¥${money(summary.lossAmount)}`, tip: '已审核通过的盘点单盘亏合计（件数与成本金额）' },
  { label: '差异超限', value: `${summary.overLimit} 张`, tip: `盘亏金额超过 ¥${money(STOCKDIFF_LIMIT)} 的盘点单数量，须填写差异说明并经财务复核` },
])

const fields = [
  { key: 'kwDocNo', label: '盘点单号', placeholder: '请输入盘点单号' },
  { key: 'kwProduct', label: '商品', placeholder: '商品名称 / 编号' },
  { key: 'status', label: '单据状态', type: 'select', options: ['待财务审核', '已通过', '已驳回', '已作废'].map((value) => ({ label: value, value })) },
]
const columns = [
  { key: 'docNo', label: '盘点单号', width: 150, tip: '盘点单据编号，审核通过后盘盈生成新批次、盘亏按 FIFO 扣减批次' },
  { key: 'warehouse', label: '盘点仓库', width: 130 },
  { key: 'items', label: '盘点商品', minWidth: 190, tip: '本次盘点涉及的商品清单与盘点类型' },
  { key: 'diff', label: '盘盈 / 盘亏', minWidth: 210, tip: '实盘数量与账面库存的差异（件 + 克）；盘盈生成盘盈入库批次，盘亏按 FIFO 扣减批次并结转成本' },
  { key: 'costImpact', label: '成本影响', width: 120, align: 'right', tip: '盘盈按盘盈成本计增、盘亏按批次成本计减；待审核与已驳回单据展示提交时预估' },
  { key: 'status', label: '单据状态', width: 105, tip: '仓库提交后进入待财务审核；审核通过才真正调整批次与库存；驳回单据可编辑重交或作废，均不产生库存变动' },
  { key: 'submitInfo', label: '提交信息', width: 150, tip: '提交人及提交时间' },
  { key: 'auditInfo', label: '审核信息', width: 190, tip: '审核人、审核时间及审核意见' },
  { key: 'actions', label: '操作', width: 185, align: 'right' },
]

function docStatusType(status) {
  return status === '已通过' ? 'success' : status === '已驳回' ? 'danger' : status === '已作废' ? 'gray' : 'warning'
}
async function request(params) {
  const { page = 1, pageSize = 10, kwDocNo = '', kwProduct = '', status = '' } = params
  const result = await mock.query('inventoryDocs', { page: 1, pageSize: 10000, docType: 'stocktake' })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list
    .filter((row) =>
      (!kwDocNo || lower(row.docNo).includes(lower(kwDocNo))) &&
      (!status || row.status === status) &&
      (!kwProduct || (row.items || []).some((item) => lower(item.productName).includes(lower(kwProduct)) || lower(item.productId).includes(lower(kwProduct))))
    )
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  return paginateRows(rows, page, pageSize)
}

function diffGramsOf(item) {
  if (item.diffGrams !== undefined && item.diffGrams !== null) return Number(item.diffGrams)
  return roundMoney(Number(item.diffPieces || 0) * Number(item.grams || 0))
}
function costImpactOf(item) {
  if (Number(item.costAmount || 0) !== 0) return Number(item.costAmount)
  return roundMoney(Number(item.diffPieces || 0) * Number(item.grams || 0) * Number(item.unitCost || 0))
}
function costImpactTotal(row) {
  return roundMoney((row.items || []).reduce((sum, item) => sum + costImpactOf(item), 0))
}
/** 盘亏成本金额合计（不含盘盈） */
function lossTotalOf(row) {
  return roundMoney((row.items || []).reduce((sum, item) => {
    const impact = costImpactOf(item)
    return impact < 0 ? sum + Math.abs(impact) : sum
  }, 0))
}
function isDiffOverLimit(row) {
  return row.status !== '已作废' && lossTotalOf(row) > STOCKDIFF_LIMIT
}
/** 表单中预估盘亏金额合计，用于差异说明必填校验 */
function formLossAmount() {
  return roundMoney(form.items.reduce((sum, item) => {
    const product = productOf(item)
    const diff = diffOf(item)
    if (!product || diff >= 0) return sum
    return sum + Math.abs(roundMoney(diff * Number(product.grams || 0) * Number(item.unitCost || 0)))
  }, 0))
}

async function loadSummary() {
  const result = await mock.query('inventoryDocs', { page: 1, pageSize: 10000, docType: 'stocktake' })
  const docs = result.list
  const month = new Date().toISOString().slice(0, 7)
  summary.monthCount = docs.filter((row) => row.status !== '已作废' && String(row.createdAt || '').slice(0, 7) === month).length
  const gain = { pieces: 0, amount: 0 }
  const loss = { pieces: 0, amount: 0 }
  docs.filter((row) => row.status === '已通过').forEach((row) => {
    ;(row.items || []).forEach((item) => {
      const impact = costImpactOf(item)
      const diff = Number(item.diffPieces || 0)
      if (impact > 0) {
        gain.pieces += diff
        gain.amount = roundMoney(gain.amount + impact)
      } else if (impact < 0) {
        loss.pieces += Math.abs(diff)
        loss.amount = roundMoney(loss.amount + Math.abs(impact))
      }
    })
  })
  summary.gainPieces = gain.pieces
  summary.gainAmount = gain.amount
  summary.lossPieces = loss.pieces
  summary.lossAmount = loss.amount
  summary.overLimit = docs.filter((row) => row.status !== '已作废' && lossTotalOf(row) > STOCKDIFF_LIMIT).length
}

const stockMap = computed(() => aggregateBatches(batches.value))
/** 商品下拉按分类分组，减少同名多规格商品间的误选 */
const groupedProductOptions = computed(() => groupProductsByCategory(productOptions.value))
function newItem() {
  return { key: `row-${Date.now()}-${Math.random()}`, productId: '', actualPieces: 0, unitCost: '' }
}
function productOf(item) {
  return productOptions.value.find((product) => product.id === item.productId)
}
function bookOf(item) {
  const entry = stockMap.value[item.productId]
  return { pieces: entry?.pieces || 0, grams: entry?.grams || 0, unitCost: entry?.unitCost || 0 }
}
function diffOf(item) {
  return Number(item.actualPieces || 0) - Number(bookOf(item).pieces || 0)
}
function onItemProductChange(item) {
  const entry = stockMap.value[item.productId] || { pieces: 0 }
  item.actualPieces = entry.pieces || 0
  item.unitCost = entry.unitCost || 590
}
function onStocktakeTypeChange(value) {
  if (value !== '全仓盘点') return
  const inStock = productOptions.value.filter((product) => (stockMap.value[product.id]?.pieces || 0) > 0)
  if (!inStock.length) { showToast('当前无在库商品，请改用抽盘'); form.stocktakeType = '抽盘'; return }
  form.items = inStock.map((product) => {
    const entry = stockMap.value[product.id]
    return {
      key: `row-${Date.now()}-${Math.random()}`,
      productId: product.id,
      actualPieces: entry.pieces,
      unitCost: entry.unitCost || 590,
    }
  })
  showToast(`已带入 ${inStock.length} 个在库商品，请逐一核对实盘数量`)
}

function addItem() { form.items.push(newItem()) }
async function refreshData() {
  const { products, batches: batchesList, stockMap, latestBatch } = await loadProductPickerContext()
  batches.value = batchesList
  productOptions.value = products.map((product) => ({
    ...product,
    __desc: productOptionDesc({ product, stockEntry: stockMap[product.id], latestBatch: latestBatch[product.id], stockLabel: '在库' }),
  }))
}
function resetForm() {
  Object.assign(form, { stocktakeType: '抽盘', reason: '月度盘点', remark: '', diffNote: '', items: [newItem()] })
}
async function openCreate() {
  await refreshData()
  editingDoc.value = null
  resetForm()
  formVisible.value = true
}
async function openResubmit(row) {
  await refreshData()
  editingDoc.value = row
  const items = (row.items || []).map((raw) => {
    const entry = stockMap.value[raw.productId] || { pieces: raw.bookPieces, unitCost: raw.unitCost || 590 }
    return {
      key: `row-${Date.now()}-${Math.random()}`,
      productId: raw.productId,
      actualPieces: Number(raw.actualPieces || 0),
      unitCost: Number(raw.unitCost || entry.unitCost || 590),
    }
  })
  Object.assign(form, {
    stocktakeType: row.stocktakeType || '抽盘',
    reason: row.reason || '月度盘点',
    remark: row.remark || '',
    diffNote: row.diffNote || '',
    items,
  })
  formVisible.value = true
}
async function submitForm() {
  if (!form.items.length) { showToast('请添加盘点商品'); return }
  for (const item of form.items) {
    const product = productOf(item)
    if (!product) { showToast('请为每条明细选择商品'); return }
    if (!Number.isInteger(Number(item.actualPieces)) || Number(item.actualPieces) < 0) { showToast('实盘件数须为非负整数'); return }
    if (diffOf(item) > 0 && (item.unitCost === '' || Number(item.unitCost) < 0 || Number.isNaN(Number(item.unitCost)))) { showToast('盘盈时请填写有效的盘盈成本'); return }
  }
  if (formLossAmount() > STOCKDIFF_LIMIT && !form.diffNote.trim()) {
    showToast(`盘亏金额超过 ¥${money(STOCKDIFF_LIMIT)}，请填写差异说明`)
    return
  }
  saving.value = true
  try {
    const items = form.items.map((item) => {
      const product = productOf(item)
      const book = bookOf(item)
      const actualPieces = Number(item.actualPieces)
      return {
        productId: product.id,
        productName: product.name,
        productCode: product.id,
        category: product.category,
        grams: Number(product.grams),
        bookPieces: book.pieces,
        actualPieces,
        diffPieces: actualPieces - book.pieces,
        unitCost: Number(item.unitCost || book.unitCost || 0),
      }
    })
    const payload = { subType: '库存盘点', stocktakeType: form.stocktakeType, reason: form.reason, remark: form.remark.trim(), diffNote: form.diffNote.trim(), items }
    if (editingDoc.value) {
      const doc = await resubmitInventoryDoc(editingDoc.value.id, payload)
      await submitInventoryApproval(doc)
      showToast('盘点单已修改并重新提交，待财务审核')
    } else {
      const doc = await createInventoryDoc({ docType: 'stocktake', ...payload })
      await submitInventoryApproval(doc)
      showToast('盘点单已提交，待财务审核')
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
    showToast(`盘点单 ${voidTarget.value.docNo} 已作废`)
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
  loadSummary()
  const docNo = route.query?.docNo
  if (docNo) {
    await refreshData()
    const doc = await mock.get('inventoryDocs', String(docNo)).catch(() => null)
    if (doc?.docType === 'stocktake') openDetail(doc)
    router.replace({ path: route.path })
    return
  }
  refreshData()
})
</script>

<style scoped>
.notice-strip { display: flex; align-items: baseline; gap: var(--space-md); padding: 10px var(--space-lg); background: var(--bg-muted); border-radius: var(--radius-md); }
.notice-main { color: var(--text-main); font-weight: 500; font-size: var(--fs-13); white-space: nowrap; }
.notice-sub { color: var(--text-muted); font-size: var(--fs-12); }
.impact-line { display: inline-flex; align-items: center; gap: 6px; }
.cell-main { display: flex; flex-direction: column; gap: 2px; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); }
.section-heading { display: flex; align-items: center; justify-content: space-between; }
.item-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow-x: auto; }
.item-row { display: grid; grid-template-columns: minmax(200px, 1.4fr) 150px 100px 110px 150px 56px; gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); font-size: var(--fs-12); }
.item-row:first-child { border-top: none; }
.item-head { background: var(--bg-muted); color: var(--text-muted); }
.static-cell { color: var(--text-secondary); }
.desc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md) var(--space-xl); }
.desc-item { display: flex; gap: var(--space-sm); font-size: var(--fs-13); }
.desc-label { flex: 0 0 78px; color: var(--text-muted); }
.desc-value { color: var(--text-main); }
.detail-section h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); display: flex; align-items: center; }
.doc-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow-x: auto; }
.doc-row { display: grid; grid-template-columns: minmax(160px, 1.4fr) 120px 90px 120px 100px 120px 110px; gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); font-size: var(--fs-12); min-width: 820px; }
.doc-row:first-child { border-top: none; }
.doc-head { background: var(--bg-muted); color: var(--text-muted); }
.v-right { text-align: right; }
.mono { font-family: var(--font-mono); }
.confirm-stack { display: flex; flex-direction: column; gap: var(--space-sm); }
.confirm-line { margin: 0; font-size: var(--fs-14); }
.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
</style>
