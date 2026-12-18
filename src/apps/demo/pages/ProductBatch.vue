<template>
  <SummaryBar :items="summaryItems" />

  <ListPage ref="listRef" title="批次库存" description="按入库批次管理库存数量与批次成本，计价默认 FIFO 先进先出" :fields="fields" :columns="columns" :request="request">
    <template #cell-product="{ row }">
      <div class="cell-main">
        <strong>{{ row.productName }}</strong>
        <span>{{ row.productCode }} · {{ row.grams }}g</span>
      </div>
    </template>
    <template #cell-source="{ row }">
      <div class="cell-main">
        <span>{{ row.sourceType }}<template v-if="row.sourceDocNo"> · </template><button v-if="row.sourceDocNo" class="link-text mono" type="button" @click="goDoc(row.sourceDocNo)">{{ row.sourceDocNo }}</button></span>
        <small>{{ row.supplier || '—' }} · {{ row.warehouse }}</small>
      </div>
    </template>
    <template #cell-inDate="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-init="{ row }">
      <div class="cell-main">
        <span>{{ row.initPieces }} 件 / {{ row.initGrams }} g</span>
      </div>
    </template>
    <template #cell-remaining="{ row }">
      <div class="cell-main">
        <span><strong>{{ row.remainingPieces }}</strong> 件 / {{ row.remainingGrams }} g</span>
        <button v-if="Number(row.lockedPieces) > 0" class="lock-link" type="button" title="查看订单占用明细" @click="openLocks(row)">锁定 {{ row.lockedPieces }} 件 / {{ row.lockedGrams }} g</button>
        <StatusTag :status="batchStatus(row)" :type="statusType(row)" />
      </div>
    </template>
    <template #cell-cost="{ row }">
      <div class="cell-main">
        <span>¥{{ money(row.unitCost) }}/克</span>
        <small>批次成本 ¥{{ money(row.remainingCost) }}</small>
      </div>
    </template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" @click="openDetail(row)">查看明细</button>
        <button v-if="Number(row.remainingPieces) - Number(row.lockedPieces || 0) > 0" v-permission="'product:edit'" class="btn btn-text" @click="goOutboundByBatch(row)">按此批次出库</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="detailVisible" title="批次明细" width="900px" height="min(calc(100vh - 48px), 760px)">
    <div v-if="activeBatch" class="detail-stack">
      <div class="desc-grid">
        <div class="desc-item"><span class="desc-label">批次号</span><span class="desc-value">{{ activeBatch.batchNo }}</span></div>
        <div class="desc-item"><span class="desc-label">商品信息</span><span class="desc-value">{{ activeBatch.productName }}（{{ activeBatch.productCode }} · {{ activeBatch.grams }}g）</span></div>
        <div class="desc-item">
          <span class="desc-label">来源</span>
          <span class="desc-value">
            {{ activeBatch.sourceType }} · {{ activeBatch.supplier || '—' }}
            <button v-if="activeBatch.sourceDocNo" class="link-text mono" type="button" @click="goDoc(activeBatch.sourceDocNo)">{{ activeBatch.sourceDocNo }}</button>
          </span>
        </div>
        <div class="desc-item"><span class="desc-label">仓库</span><span class="desc-value">{{ activeBatch.warehouse }}</span></div>
        <div class="desc-item"><span class="desc-label">入库时间</span><span class="desc-value">{{ formatDateTime(activeBatch.inDate) }}</span></div>
        <div class="desc-item"><span class="desc-label">入库数量</span><span class="desc-value">{{ activeBatch.initPieces }} 件 / {{ activeBatch.initGrams }} g</span></div>
        <div class="desc-item"><span class="desc-label">当前剩余</span><span class="desc-value">{{ activeBatch.remainingPieces }} 件 / {{ activeBatch.remainingGrams }} g<template v-if="Number(activeBatch.lockedPieces) > 0">（锁定 {{ activeBatch.lockedPieces }} 件）</template></span></div>
        <div class="desc-item"><span class="desc-label">单位成本</span><span class="desc-value">¥{{ money(activeBatch.unitCost) }}/克 · 批次成本 ¥{{ money(Number(activeBatch.remainingGrams) * Number(activeBatch.unitCost)) }}</span></div>
        <div class="desc-item">
          <span class="desc-label">成本构成</span>
          <span class="desc-value">
            <template v-if="activeBatch.costDetail">
              金价 ¥{{ money(activeBatch.costDetail.goldPrice) }}/克 · 工费 ¥{{ money(activeBatch.costDetail.craftFee) }}/克<template v-if="Number(activeBatch.costDetail.otherCost) > 0"> · 其他 ¥{{ money(activeBatch.costDetail.otherCost) }}（约 ¥{{ money(Number(activeBatch.costDetail.otherCost) / Math.max(1, Number(activeBatch.initGrams || 1))) }}/克）</template>
            </template>
            <template v-else>按批次单位成本入账</template>
          </span>
        </div>
      </div>
      <section class="detail-section">
        <h3>批次变动记录<InfoTip text="逐行累计变动数量可核对到「变动后结余」，结余应等于上方当前剩余库存；订单锁定/释放不改变数量，仅占用可用性" /></h3>
        <div class="movement-table">
          <div class="movement-row movement-head">
            <span>时间</span><span>单据号</span><span>变动类型</span><span class="v-right">变动数量</span><span class="v-right">变动后结余</span><span class="v-right">变动金额</span><span>操作人</span>
          </div>
          <div v-for="row in batchMovements" :key="row.id" class="movement-row">
            <span>{{ formatDateTime(row.createdAt) }}</span>
            <span class="mono"><button class="link-text" type="button" @click="goDoc(row.docNo)">{{ row.docNo }}</button></span>
            <span>{{ row.movementType }}</span>
            <span class="v-right">
              <strong v-if="row.holdPieces !== undefined" class="text-orange">{{ row.movementType === '订单锁定' ? '锁定' : '释放' }} {{ row.holdPieces }} 件 / {{ row.holdGrams }} g</strong>
              <strong v-else :class="row.changePieces > 0 ? 'text-green' : 'text-red'">{{ row.changePieces > 0 ? '+' : '' }}{{ row.changePieces }} 件 / {{ row.changeGrams > 0 ? '+' : '' }}{{ row.changeGrams }} g</strong>
            </span>
            <span class="v-right">{{ row.afterPieces }} 件 / {{ row.afterGrams }} g</span>
            <span class="v-right"><span :class="Number(row.amount) < 0 ? 'text-red' : 'text-green'">¥{{ money(row.amount) }}</span></span>
            <span>{{ row.operator }}</span>
          </div>
          <div v-if="!batchMovements.length" class="movement-empty">暂无变动记录</div>
        </div>
      </section>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="detailVisible = false">关闭</button>
    </template>
  </ProModal>

  <LockDetailModal v-model:visible="lockVisible" :locks="activeLocks" scope-label="批次" />
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import LockDetailModal from './LockDetailModal.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'
import { batchStatus, roundGram } from '../inventory-store.js'

const route = useRoute()
const router = useRouter()
const listRef = ref(null)
const detailVisible = ref(false)
const activeBatch = ref(null)
const batchMovements = ref([])
const lockVisible = ref(false)
const activeLocks = ref([])
const summary = reactive({ total: 0, active: 0, pieces: 0, grams: 0, cost: 0 })
const summaryItems = computed(() => [
  { label: '批次总数', value: summary.total, tip: '全部入库批次的合计数量，含已售罄批次' },
  { label: '在库批次', value: summary.active, tip: '仍有剩余库存的批次数量（含部分锁定）' },
  { label: '库存总量', value: `${summary.pieces} 件 / ${summary.grams} g`, tip: '全部批次剩余件数与克重合计，已扣除已售出部分' },
  { label: '库存成本总额', value: `¥${money(summary.cost)}`, tip: '全部批次剩余克重 × 批次单位成本合计，按历史采购成本口径' },
])

const fields = [
  { key: 'kwProduct', label: '商品', placeholder: '商品名称 / 编号' },
  { key: 'batchNo', label: '批次号', placeholder: '请输入批次号' },
  { key: 'status', label: '批次状态', type: 'select', options: ['在库', '部分锁定', '已售罄'].map((value) => ({ label: value, value })) },
]
const columns = [
  { key: 'batchNo', label: '批次号', width: 150, tip: '每次入库形成独立批次，用于按批次追踪库存数量与成本' },
  { key: 'product', label: '商品信息', minWidth: 210 },
  { key: 'source', label: '来源 / 仓库', minWidth: 200, tip: '批次来源与来源单据，点击单据号可查看单据详情' },
  { key: 'inDate', label: '入库时间', width: 150, tip: '批次入账时间，FIFO 先进先出按该时间从早到晚扣减' },
  { key: 'init', label: '入库数量', width: 130, tip: '该批次建账时的初始件数与克重' },
  { key: 'remaining', label: '剩余库存', width: 180, tip: '当前在库数量；锁定为其中已被订单占用、尚未出库的数量，点击可查看占用订单明细' },
  { key: 'cost', label: '批次成本', width: 150, tip: '单位成本为该批次入库金价、工费与其他费用折算的每克成本；批次成本为剩余克重 × 单位成本' },
  { key: 'actions', label: '操作', width: 175, align: 'right' },
]

function statusType(row) {
  const status = batchStatus(row)
  return status === '已售罄' ? 'danger' : status === '部分锁定' ? 'warning' : 'success'
}

async function request(params) {
  const { page = 1, pageSize = 10, kwProduct = '', batchNo = '', status = '' } = params
  const result = await mock.query('inventoryBatches', { page: 1, pageSize: 10000 })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list
    .filter((row) =>
      (!kwProduct || lower(row.productName).includes(lower(kwProduct)) || lower(row.productCode).includes(lower(kwProduct))) &&
      (!batchNo || lower(row.batchNo || row.id).includes(lower(batchNo))) &&
      (!status || batchStatus(row) === status)
    )
    .map((row) => ({
      ...row,
      remainingCost: Number(row.remainingGrams) * Number(row.unitCost || 0),
    }))
    .sort((a, b) => String(b.inDate).localeCompare(String(a.inDate)) || String(b.id).localeCompare(String(a.id)))
  return paginateRows(rows, page, pageSize)
}

async function openDetail(row) {
  activeBatch.value = row
  const result = await mock.query('inventoryMovements', { page: 1, pageSize: 1000, sorter: { field: 'createdAt', order: 'desc' } })
  // 按时间正序逐行累计变动数量，得到「变动后结余」，与当前剩余库存逐行核对
  let accPieces = 0
  let accGrams = 0
  batchMovements.value = result.list
    .filter((item) => item.batchId === row.id)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)))
    .map((item) => {
      accPieces += Number(item.changePieces || 0)
      accGrams += Number(item.changeGrams || 0)
      return { ...item, afterPieces: accPieces, afterGrams: roundGram(accGrams) }
    })
  detailVisible.value = true
}

async function openLocks(row) {
  const result = await mock.query('inventoryLocks', { page: 1, pageSize: 1000 })
  activeLocks.value = result.list.filter((item) => item.batchId === row.id || (!item.batchId && item.productId === row.productId))
  lockVisible.value = true
}

/** 跳转到来源单据页面并自动打开详情 */
async function goDoc(docNo) {
  const doc = await mock.get('inventoryDocs', String(docNo)).catch(() => null)
  const path = {
    inbound: '/admin/product-inbound',
    outbound: '/admin/product-outbound',
    stocktake: '/admin/product-stocktake',
  }[doc?.docType]
  if (!path) return
  router.push({ path, query: { docNo } })
}

function goOutboundByBatch(row) {
  router.push({ path: '/admin/product-outbound', query: { batchId: row.id, create: '1' } })
}

async function loadSummary() {
  const batches = await loadBatchesAll()
  summary.total = batches.length
  summary.active = batches.filter((row) => Number(row.remainingPieces) > 0).length
  summary.pieces = batches.reduce((sum, row) => sum + Number(row.remainingPieces || 0), 0)
  summary.grams = batches.reduce((sum, row) => sum + Number(row.remainingGrams || 0), 0)
  summary.cost = batches.reduce((sum, row) => sum + Number(row.remainingGrams || 0) * Number(row.unitCost || 0), 0)
}
async function loadBatchesAll() {
  const result = await mock.query('inventoryBatches', { page: 1, pageSize: 10000 })
  return result.list
}

onMounted(() => {
  loadSummary()
  const productId = route.query?.productId
  if (productId) listRef.value?.search({ kwProduct: String(productId) })
})
</script>

<style scoped>
.cell-main { display: flex; flex-direction: column; gap: 2px; align-items: flex-start; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); }
.lock-link { padding: 0; border: none; background: none; color: var(--color-primary); font-size: var(--fs-12); cursor: pointer; }
.lock-link:hover { text-decoration: underline; }
.link-text { padding: 0; border: none; background: none; color: var(--color-primary); font-family: var(--font-mono); font-size: var(--fs-12); cursor: pointer; }
.link-text:hover { text-decoration: underline; }
.desc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md) var(--space-xl); }
.desc-item { display: flex; gap: var(--space-sm); font-size: var(--fs-13); }
.desc-label { flex: 0 0 72px; color: var(--text-muted); }
.desc-value { color: var(--text-main); }
.detail-section h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); }
.movement-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; }
.movement-row { display: grid; grid-template-columns: 145px 118px 88px 135px 115px 108px 85px; gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); font-size: var(--fs-12); }
.movement-row:first-child { border-top: none; }
.movement-head { background: var(--bg-muted); color: var(--text-muted); }
.movement-empty { padding: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); text-align: center; }
.v-right { text-align: right; }
.mono { font-family: var(--font-mono); }
.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
</style>
