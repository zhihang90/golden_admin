<template>
  <ListPage ref="listRef" title="出库管理" description="销售、人工与损耗出库，默认按 FIFO 先进先出扣减批次，提交后需财务审核" :fields="fields" :columns="columns" :request="request">
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('出库单')">导出 Excel</button>
      <button v-permission="'product:edit'" class="btn btn-primary" @click="openCreate()">新建出库单</button>
    </template>
    <template #cell-items="{ row }">
      <div class="cell-main">
        <span>{{ row.items?.[0]?.productName || '—' }}<template v-if="(row.items?.length || 0) > 1"> 等 {{ row.items.length }} 种商品</template></span>
        <small>共 {{ row.items?.reduce((sum, item) => sum + Number(item.pieces || 0), 0) || 0 }} 件 / {{ row.items?.reduce((sum, item) => sum + Number(item.totalGrams || Number(item.pieces || 0) * Number(item.grams || 0)), 0) }} 克</small>
      </div>
    </template>
    <template #cell-totalCost="{ row }">
      <div class="cell-main">
        <span>¥{{ money(row.items?.reduce((sum, item) => sum + Number(item.totalCost || 0), 0) || 0) }}</span>
        <small v-if="row.status !== '已通过' && row.items?.some((item) => Number(item.totalCost || 0) > 0)">预估</small>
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
        <template v-if="row.status === '已驳回' && row.subType !== '销售出库'">
          <button v-permission="'product:edit'" class="btn btn-text" @click="openResubmit(row)">编辑重交</button>
          <button v-permission="'product:edit'" class="btn btn-text danger" @click="openVoid(row)">作废</button>
        </template>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="editingDoc ? '修改并重新提交出库单' : '新建出库单'" width="1060px">
    <div class="form-stack">
      <div class="form-section-title">单据信息</div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>出库类型<InfoTip text="销售出库由销售订单确认发货后系统自动生成；仓库仅处理人工出库（样品/赠品/领用）与损耗出库（破损/报废）两类例外场景" /></label>
          <ProSelect v-model="form.subType" class="form-control">
            <option v-for="item in MANUAL_OUTBOUND_TYPES" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">出库仓库</label>
          <input class="form-control" :value="WAREHOUSE_NAME" disabled />
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span v-if="form.subType === '损耗出库'" class="required">*</span>出库原因<InfoTip text="说明本次出库的业务原因，将记录到库存流水便于追溯" /></label>
          <input v-model="form.reason" class="form-control" :placeholder="reasonPlaceholder" />
          <p v-if="form.subType === '损耗出库'" class="form-tip">损耗出库须说明具体原因，便于财务核对损耗责任与账务处理</p>
        </div>
        <div class="form-item">
          <label class="form-label">备注</label>
          <input v-model="form.remark" class="form-control" placeholder="可填写补充说明" />
        </div>
      </div>
      <div v-if="form.subType === '损耗出库'" class="form-item">
        <label class="form-label"><span class="required">*</span>附件凭证<InfoTip text="损耗出库必须上传凭证（如破损照片、盘点记录），便于财务审核损耗真实性" /></label>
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
        <p class="form-tip">支持一次上传多张，单张不超过 5MB。</p>
      </div>
      <div class="section-heading">
        <div class="form-section-title">出库明细</div>
        <button class="btn btn-sm" type="button" @click="addItem">添加出库明细</button>
      </div>
      <div class="item-list">
        <div v-for="(item, index) in form.items" :key="item.key" class="item-block">
          <div class="item-row item-head">
            <span>商品</span><span>批次方式<InfoTip text="按商品的计价方法确定：加权平均商品按 FIFO 先进先出整批扣减；个别计价商品须指定批次，按该批次成本单独结转" /></span><span>指定批次</span><span>出库件数<InfoTip text="本次出库的件数，不能超过所选批次的可用库存" /></span><span>成本预估<InfoTip text="按拟扣减批次的单位成本 × 克重预估的结转成本，实际以审核通过时的批次库存为准" /></span><span></span>
          </div>
          <div class="item-row">
            <ProSelect v-model="item.productId" class="form-control" placeholder="选择商品" @change="onItemProductChange(item)">
              <option value="">请选择商品</option>
              <template v-for="group in groupedProductOptions" :key="group.name">
                <option value="" disabled data-group>{{ group.name }} · {{ group.items.length }} 个商品</option>
                <option v-for="product in group.items" :key="product.id" :value="product.id" :data-depth="1" :data-img="product.image" :data-desc="product.__desc">{{ product.name }} · {{ product.grams }}克</option>
              </template>
            </ProSelect>
            <div class="static-cell">{{ item.batchMode === '指定批次' ? (productOf(item)?.pricingMethod === '个别计价' ? '指定批次（个别计价）' : '指定批次') : 'FIFO先进先出' }}</div>
            <ProSelect v-if="item.batchMode === '指定批次'" v-model="item.batchId" class="form-control">
              <option value="">选择批次</option>
              <option v-for="batch in availableBatches(item.productId)" :key="batch.id" :value="batch.id">
                {{ batch.batchNo }} · 余{{ batch.remainingPieces }}件 · ¥{{ money(batch.unitCost) }}/克
              </option>
            </ProSelect>
            <div v-else class="static-cell">按入库时间自动分配</div>
            <input v-model.number="item.pieces" class="form-control" type="number" min="1" step="1" placeholder="件数" />
            <div class="item-calc">
              <strong v-if="previewOf(item).allocations.length">¥{{ money(previewOf(item).totalCost) }}</strong>
              <span v-else>—</span>
              <small v-if="previewOf(item).shortfall > 0" class="text-red">库存不足</small>
            </div>
            <button class="btn btn-text danger" type="button" :disabled="form.items.length === 1" @click="form.items.splice(index, 1)">移除</button>
          </div>
          <div v-if="previewOf(item).allocations.length" class="item-preview">
            <span v-for="alloc in previewOf(item).allocations" :key="alloc.batchId" class="preview-chip">
              {{ alloc.batchNo }}：扣 {{ alloc.pieces }} 件 / {{ alloc.grams }}克 · ¥{{ money(alloc.unitCost) }}/克 · 成本 ¥{{ money(alloc.costAmount) }}
            </span>
          </div>
        </div>
      </div>
      <div class="doc-total">
        <span>出库合计</span>
        <strong>{{ formTotalPieces }} 件 / {{ formTotalGrams }} 克 · 成本 ¥{{ money(formTotalCost) }}</strong>
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitForm">{{ saving ? '提交中…' : (editingDoc ? '重新提交审核' : '提交审核') }}</button>
    </template>
  </ProModal>

  <ProModal v-model:visible="detailVisible" title="出库单详情" width="920px" height="min(calc(100vh - 48px), 760px)">
    <div v-if="activeDoc" class="detail-stack">
      <div class="desc-grid">
        <div class="desc-item"><span class="desc-label">出库单号</span><span class="desc-value">{{ activeDoc.docNo }}</span></div>
        <div class="desc-item"><span class="desc-label">出库类型</span><span class="desc-value">{{ activeDoc.subType }}</span></div>
        <div class="desc-item">
          <span class="desc-label">关联订单号</span>
          <span class="desc-value">
            <button v-if="canOpenOrder(activeDoc)" class="link-text mono" type="button" @click="goOrder(activeDoc.relatedOrderNo)">{{ activeDoc.relatedOrderNo }}</button>
            <template v-else>{{ activeDoc.relatedOrderNo || '—' }}</template>
          </span>
        </div>
        <div class="desc-item"><span class="desc-label">出库仓库</span><span class="desc-value">{{ activeDoc.warehouse }}</span></div>
        <div class="desc-item"><span class="desc-label">单据状态</span><span class="desc-value"><StatusTag :status="activeDoc.status" :type="docStatusType(activeDoc.status)" /></span></div>
        <div class="desc-item"><span class="desc-label">提交人</span><span class="desc-value">{{ activeDoc.createdByName }} · {{ formatDateTime(activeDoc.createdAt) }}</span></div>
        <div class="desc-item"><span class="desc-label">审核人</span><span class="desc-value">{{ activeDoc.auditedByName || '—' }}<template v-if="activeDoc.auditedAt"> · {{ formatDateTime(activeDoc.auditedAt) }}</template></span></div>
        <div class="desc-item"><span class="desc-label">审核意见</span><span class="desc-value">{{ activeDoc.auditOpinion || '—' }}</span></div>
        <div class="desc-item"><span class="desc-label">出库原因</span><span class="desc-value">{{ activeDoc.reason || '—' }}</span></div>
        <div class="desc-item"><span class="desc-label">备注</span><span class="desc-value">{{ activeDoc.remark || '—' }}</span></div>
      </div>
      <section v-if="activeDoc.attachments?.length" class="detail-section">
        <h3>附件凭证</h3>
        <div class="attachment-list">
          <img v-for="(image, index) in activeDoc.attachments" :key="index" class="attachment-thumb" :src="image" alt="附件凭证" />
        </div>
      </section>
      <section class="detail-section">
        <h3>出库明细与批次成本<InfoTip text="待审核 / 已驳回单据展示按提交时批次快照预估的成本；审核通过后按实际扣减批次结转" /></h3>
        <div class="detail-items">
          <div v-for="(item, index) in activeDoc.items" :key="index" class="detail-item-card">
            <div class="detail-item-head">
              <strong>{{ item.productName }} · {{ item.grams }}克<small class="doc-code">{{ item.productCode }}</small></strong>
              <span>{{ item.pieces }} 件 · {{ item.totalGrams || (Number(item.pieces) * Number(item.grams)) }} 克 · 成本 ¥{{ money(item.totalCost) }}<template v-if="item.unitCost">（¥{{ money(item.unitCost) }}/克）</template></span>
              <span class="tag tag-gray">{{ item.batchMode }}</span>
              <span v-if="activeDoc.status !== '已通过' && Number(item.totalCost || 0) > 0" class="tag tag-warning">成本预估</span>
            </div>
            <div v-if="item.allocations?.length" class="allocation-list">
              <span v-for="alloc in item.allocations" :key="alloc.batchId" class="preview-chip">
                {{ alloc.batchNo }}：{{ alloc.pieces }} 件 / {{ alloc.grams }}克 · ¥{{ money(alloc.unitCost) }}/克 · ¥{{ money(alloc.costAmount) }}
              </span>
            </div>
            <div v-else class="text-muted detail-empty">审核通过后扣减库存并写入批次成本结转流水</div>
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
      <p class="confirm-line">确认作废出库单 <strong class="mono">{{ voidTarget?.docNo }}</strong>？</p>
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
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, paginateRows } from '../mock.js'
import {
  allocateFIFO, aggregateBatches, createInventoryDoc, groupProductsByCategory, loadProductPickerContext, MANUAL_OUTBOUND_TYPES,
  productOptionDesc, resubmitInventoryDoc, roundMoney, voidInventoryDocument, WAREHOUSE_NAME,
} from '../inventory-store.js'
import { submitInventoryApproval } from '../approval-store.js'
import { compressImageFiles } from '../attachment.js'
import { exportExcel } from '../../../framework/utils/export.js'

const route = useRoute()
const router = useRouter()
const { state: authState } = useAuth()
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
const form = reactive({
  subType: '人工出库', reason: '', remark: '', attachments: [], items: [],
})

const SUB_TYPE_OPTIONS = ['销售出库', '人工出库', '损耗出库']
const fields = [
  { key: 'kwDocNo', label: '出库单号', placeholder: '请输入出库单号' },
  { key: 'kwProduct', label: '商品', placeholder: '商品名称 / 编号' },
  { key: 'subType', label: '出库类型', type: 'select', options: SUB_TYPE_OPTIONS.map((value) => ({ label: value, value })) },
  { key: 'status', label: '单据状态', type: 'select', options: ['待财务审核', '已通过', '已驳回', '已作废'].map((value) => ({ label: value, value })) },
]
const columns = [
  { key: 'docNo', label: '出库单号', width: 150, tip: '出库单据编号；销售出库由销售订单确认发货后系统自动生成，人工/损耗出库由仓库手动发起' },
  { key: 'subType', label: '出库类型', width: 100, tip: '销售出库 = 销售订单自动触发；人工出库 = 样品/赠品/领用；损耗出库 = 破损/报废（须上传凭证）' },
  { key: 'relatedOrderNo', label: '关联订单号', width: 140, tip: '仅销售出库会关联来源订单，仓库手动发起的人工 / 损耗出库不关联订单' },
  { key: 'items', label: '出库明细', minWidth: 210, tip: '本次出库的商品、件数与合计克重' },
  { key: 'totalCost', label: '出库成本', width: 120, align: 'right', tip: '按实际扣减批次的单位成本 × 克重结转的出库成本；待审核与已驳回单据展示提交时预估' },
  { key: 'status', label: '单据状态', width: 105, tip: '仓库手动发起的单据需财务审核；系统自动生成的销售出库单状态直接为已通过；驳回单据可编辑重交或作废（仅限人工/损耗出库），均不产生库存变动' },
  { key: 'submitInfo', label: '提交信息', width: 150, tip: '提交人及提交时间；系统自动生成的销售出库单提交人为"系统"' },
  { key: 'auditInfo', label: '审核信息', width: 190, tip: '审核人、审核时间及审核意见' },
  { key: 'actions', label: '操作', width: 185, align: 'right' },
]

function docStatusType(status) {
  return status === '已通过' ? 'success' : status === '已驳回' ? 'danger' : status === '已作废' ? 'gray' : 'warning'
}
async function request(params) {
  const { page = 1, pageSize = 10, kwDocNo = '', kwProduct = '', subType = '', status = '' } = params
  const result = await mock.query('inventoryDocs', { page: 1, pageSize: 10000, docType: 'outbound' })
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

const stockMap = computed(() => aggregateBatches(batches.value))
/** 商品下拉按分类分组，减少同名多规格商品间的误选 */
const groupedProductOptions = computed(() => groupProductsByCategory(productOptions.value))
function stockPieces(productId) {
  return stockMap.value[productId]?.availablePieces || 0
}
function availableBatches(productId) {
  if (!productId) return []
  return batches.value
    .filter((batch) => batch.productId === productId && Number(batch.remainingPieces) - Number(batch.lockedPieces || 0) > 0)
    .sort((a, b) => String(a.inDate).localeCompare(String(b.inDate)))
}
function productOf(item) {
  return productOptions.value.find((row) => row.id === item.productId)
}
function batchModeOf(item) {
  return productOf(item)?.pricingMethod === '个别计价' ? '指定批次' : 'FIFO先进先出'
}
const reasonPlaceholder = computed(() => {
  if (form.subType === '损耗出库') return '必填，如：包装破损报废、展示品氧化降级'
  return '如：门店样品领用、活动赠品出库'
})
function newItem() {
  return { key: `row-${Date.now()}-${Math.random()}`, productId: '', batchMode: 'FIFO先进先出', batchId: '', pieces: 1 }
}
const previewMap = computed(() => {
  const map = {}
  form.items.forEach((item) => {
    const pieces = Number(item.pieces || 0)
    if (!item.productId || pieces <= 0) { map[item.key] = { allocations: [], shortfall: 0, totalCost: 0, totalGrams: 0 }; return }
    if (item.batchMode === '指定批次') {
      const batch = batches.value.find((row) => row.id === item.batchId)
      if (!batch) { map[item.key] = { allocations: [], shortfall: pieces, totalCost: 0, totalGrams: 0 }; return }
      const available = Number(batch.remainingPieces) - Number(batch.lockedPieces || 0)
      if (available < pieces) { map[item.key] = { allocations: [], shortfall: pieces - Math.max(0, available), totalCost: 0, totalGrams: 0 }; return }
      const grams = roundMoney(pieces * Number(batch.grams || 0))
      const alloc = { batchId: batch.id, batchNo: batch.batchNo || batch.id, pieces, grams, unitCost: batch.unitCost, costAmount: roundMoney(grams * Number(batch.unitCost || 0)) }
      map[item.key] = { allocations: [alloc], shortfall: 0, totalCost: alloc.costAmount, totalGrams: grams }
      return
    }
    const result = allocateFIFO(batches.value, item.productId, pieces)
    map[item.key] = {
      allocations: result.allocations,
      shortfall: result.shortfall,
      totalCost: roundMoney(result.allocations.reduce((sum, alloc) => sum + alloc.costAmount, 0)),
      totalGrams: roundMoney(result.allocations.reduce((sum, alloc) => sum + alloc.grams, 0)),
    }
  })
  return map
})
function previewOf(item) { return previewMap.value[item.key] || { allocations: [], shortfall: 0, totalCost: 0, totalGrams: 0 } }
const formTotalPieces = computed(() => form.items.reduce((sum, item) => sum + Number(item.pieces || 0), 0))
const formTotalGrams = computed(() => roundMoney(form.items.reduce((sum, item) => sum + previewOf(item).totalGrams, 0)))
const formTotalCost = computed(() => roundMoney(form.items.reduce((sum, item) => sum + previewOf(item).totalCost, 0)))

function addItem() { form.items.push(newItem()) }
function onItemProductChange(item) {
  item.batchMode = batchModeOf(item)
  if (item.batchMode === 'FIFO先进先出') item.batchId = ''
}
async function onPickAttachments(event) {
  const files = event.target.files
  event.target.value = ''
  const images = await compressImageFiles(files)
  const skipped = files.length - images.length
  if (skipped > 0) showToast(`${skipped} 张图片超过 5MB 或格式不支持，已跳过`)
  form.attachments.push(...images)
}
async function refreshData() {
  const ctx = await loadProductPickerContext()
  batches.value = ctx.batches
  productOptions.value = ctx.products.map((product) => ({
    ...product,
    __desc: productOptionDesc({ product, stockEntry: ctx.stockMap[product.id], latestBatch: ctx.latestBatch[product.id], stockLabel: '可用' }),
  }))
}
async function resetForm() {
  Object.assign(form, { subType: '人工出库', reason: '', remark: '', attachments: [], items: [newItem()] })
}
async function openCreate(prefill = null) {
  await refreshData()
  editingDoc.value = null
  await resetForm()
  if (prefill?.batchId) {
    const batch = batches.value.find((row) => row.id === prefill.batchId)
    if (batch) {
      const item = form.items[0]
      item.productId = batch.productId
      item.batchMode = batchModeOf(item)
      item.batchId = batch.id
    }
  }
  formVisible.value = true
}
async function openResubmit(row) {
  if (row.subType === '销售出库') {
    showToast('销售出库由系统自动生成，不可手动修改')
    return
  }
  await refreshData()
  editingDoc.value = row
  const items = (row.items || []).map((raw) => {
    const item = {
      key: `row-${Date.now()}-${Math.random()}`,
      productId: raw.productId,
      pieces: Number(raw.pieces || 1),
      batchMode: raw.batchMode || 'FIFO先进先出',
      batchId: raw.batchId || '',
    }
    if (!item.batchMode || item.batchMode === 'FIFO先进先出') item.batchMode = batchModeOf(item)
    return item
  })
  Object.assign(form, {
    subType: row.subType,
    reason: row.reason || '',
    remark: row.remark || '',
    attachments: [...(row.attachments || [])],
    items,
  })
  formVisible.value = true
}
async function submitForm() {
  if (!form.items.length) { showToast('请添加出库明细'); return }
  if (form.subType === '损耗出库') {
    if (!form.reason.trim()) { showToast('损耗出库请填写具体损耗原因'); return }
    if (!form.attachments.length) { showToast('损耗出库请上传附件凭证（如破损照片）'); return }
  }
  for (const item of form.items) {
    const product = productOf(item)
    if (!product) { showToast('请为每条明细选择商品'); return }
    if (!Number.isInteger(Number(item.pieces)) || Number(item.pieces) <= 0) { showToast('出库件数须为正整数'); return }
    if (item.batchMode === '指定批次' && !item.batchId) { showToast('个别计价商品出库必须指定批次'); return }
    if (previewOf(item).shortfall > 0) { showToast(`${product.name} 可用库存不足`); return }
  }
  saving.value = true
  try {
    const items = form.items.map((item) => {
      const product = productOf(item)
      const preview = previewOf(item)
      return {
        productId: product.id,
        productName: product.name,
        productCode: product.id,
        category: product.category,
        grams: Number(product.grams),
        pieces: Number(item.pieces),
        batchMode: item.batchMode,
        batchId: item.batchMode === '指定批次' ? item.batchId : '',
        allocations: preview.allocations,
        totalGrams: preview.totalGrams,
        totalCost: preview.totalCost,
        unitCost: preview.totalGrams > 0 ? roundMoney(preview.totalCost / preview.totalGrams) : 0,
      }
    })
    const payload = {
      subType: form.subType,
      relatedOrderNo: '',
      reason: form.reason.trim(),
      remark: form.remark.trim(),
      attachments: form.attachments,
      items,
    }
    if (editingDoc.value) {
      const doc = await resubmitInventoryDoc(editingDoc.value.id, payload)
      await submitInventoryApproval(doc)
      showToast('出库单已修改并重新提交，待财务审核')
    } else {
      const doc = await createInventoryDoc({ docType: 'outbound', ...payload })
      await submitInventoryApproval(doc)
      showToast('出库单已提交，待财务审核')
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}
function openVoid(row) {
  if (row.subType === '销售出库') {
    showToast('销售出库由系统自动生成，不允许作废')
    return
  }
  voidTarget.value = row
  voidVisible.value = true
}
async function confirmVoid() {
  if (!voidTarget.value) return
  voiding.value = true
  try {
    await voidInventoryDocument(voidTarget.value.id, { operatorName: authState.user.name })
    voidVisible.value = false
    showToast(`出库单 ${voidTarget.value.docNo} 已作废`)
    listRef.value?.refresh()
  } finally {
    voiding.value = false
  }
}
function canOpenOrder(doc) {
  return doc.status === '已通过' && doc.subType === '销售出库' && doc.relatedOrderNo
}
function goOrder(orderId) {
  router.push({ path: '/admin/sale-order-list', query: { orderId } })
}
function openDetail(row) {
  activeDoc.value = row
  detailVisible.value = true
}
onMounted(async () => {
  const docNo = route.query?.docNo
  if (docNo) {
    const doc = await mock.get('inventoryDocs', String(docNo)).catch(() => null)
    if (doc?.docType === 'outbound') openDetail(doc)
    router.replace({ path: route.path })
    return
  }
  const batchId = route.query?.batchId
  if (batchId && route.query?.create === '1') {
    openCreate({ batchId: String(batchId) })
    router.replace({ path: route.path })
  } else {
    refreshData()
  }
})
</script>

<style scoped>
.cell-main { display: flex; flex-direction: column; gap: 2px; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); }
.section-heading { display: flex; align-items: center; justify-content: space-between; }
.item-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.item-block { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; }
.item-row { display: grid; grid-template-columns: minmax(190px, 1.6fr) 140px 150px 90px 110px 56px; gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); }
.item-row:first-child { border-top: none; }
.item-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.static-cell { color: var(--text-muted); font-size: var(--fs-12); }
.item-calc { display: flex; flex-direction: column; gap: 2px; font-size: var(--fs-12); }
.item-calc strong { color: var(--text-main); font-weight: 500; }
.item-preview { display: flex; flex-wrap: wrap; gap: var(--space-sm); padding: 8px var(--space-md); background: var(--bg-muted); border-top: 1px dashed var(--border-light); }
.preview-chip { display: inline-flex; padding: 2px 8px; border-radius: var(--radius-sm); background: var(--bg-card); color: var(--text-secondary); font-size: var(--fs-12); }
.doc-total { display: flex; align-items: center; justify-content: flex-end; gap: var(--space-md); padding: var(--space-md) var(--space-lg); background: var(--bg-muted); border-radius: var(--radius-md); font-size: var(--fs-13); }
.doc-total strong { color: var(--color-danger); }
.desc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md) var(--space-xl); }
.desc-item { display: flex; gap: var(--space-sm); font-size: var(--fs-13); }
.desc-label { flex: 0 0 78px; color: var(--text-muted); }
.desc-value { color: var(--text-main); }
.link-text { padding: 0; border: none; background: none; color: var(--color-primary); font-family: var(--font-mono); font-size: var(--fs-13); cursor: pointer; }
.link-text:hover { text-decoration: underline; }
.detail-section h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); display: flex; align-items: center; }
.detail-items { display: flex; flex-direction: column; gap: var(--space-md); }
.detail-item-card { padding: var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.detail-item-head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-md); font-size: var(--fs-13); }
.detail-item-head span { color: var(--text-secondary); }
.allocation-list { display: flex; flex-wrap: wrap; gap: var(--space-sm); margin-top: var(--space-sm); }
.detail-empty { margin-top: var(--space-sm); font-size: var(--fs-12); }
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
.mono { font-family: var(--font-mono); }
.doc-code { display: block; color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); font-weight: 400; }
.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
</style>
