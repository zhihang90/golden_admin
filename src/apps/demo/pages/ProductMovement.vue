<template>
  <div class="flow-notice">
    <span class="notice-main">库存流水不可变</span>
    <span class="notice-sub">流水由系统在单据审核通过、订单锁定 / 释放或发货出库时自动生成，不支持修改与删除；若与实物不符，请通过库存盘点修正，并在批次变动记录中逐行核对结余</span>
  </div>

  <ListPage ref="listRef" title="库存流水" description="全部库存变动的不可篡改流水，按单据与批次追溯成本结转" :fields="fields" :columns="columns" :request="request">
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('库存流水')">导出 Excel</button>
    </template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-doc="{ row }">
      <div class="cell-main">
        <button class="link-text mono" type="button" :title="`查看单据 ${row.docNo} 详情`" @click="goDoc(row)">{{ row.docNo }}</button>
        <small>{{ row.docType }}</small>
      </div>
    </template>
    <template #cell-operatorInfo="{ row }">
      <div class="cell-main">
        <span>{{ row.operator }}</span>
        <small>{{ row.reason || '—' }}</small>
      </div>
    </template>
    <template #cell-product="{ row }">
      <div class="cell-main">
        <strong>{{ row.productName }}</strong>
        <span>{{ row.productCode }} · {{ row.grams }}克</span>
      </div>
    </template>
    <template #cell-quantity="{ row }">
      <div v-if="row.holdPieces !== undefined" class="cell-main">
        <strong class="text-orange">{{ row.movementType === '订单锁定' ? '锁定' : '释放' }} {{ row.holdPieces }} 件</strong>
        <span>{{ row.holdGrams }} 克</span>
      </div>
      <div v-else class="cell-main">
        <strong :class="row.changePieces > 0 ? 'text-green' : 'text-red'">{{ row.changePieces > 0 ? '+' : '' }}{{ row.changePieces }} 件</strong>
        <span>{{ row.changeGrams > 0 ? '+' : '' }}{{ row.changeGrams }} 克</span>
      </div>
    </template>
    <template #cell-stockChange="{ row }">
      <div class="stock-change">
        <span class="text-muted">{{ row.beforePieces }}</span>
        <span class="change-arrow">→</span>
        <strong>{{ row.afterPieces }}</strong>
        <small>件</small>
      </div>
      <small class="stock-grams">{{ row.beforeGrams }} 克 → {{ row.afterGrams }} 克</small>
    </template>
    <template #cell-unitCost="{ value }">¥{{ money(value) }}/克</template>
    <template #cell-amount="{ value }"><span :class="value < 0 ? 'text-red' : 'text-green'">¥{{ money(value) }}</span></template>
    <template #cell-balanceAmount="{ value }">¥{{ money(value || 0) }}</template>
  </ListPage>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const router = useRouter()
const listRef = ref(null)
const fields = [
  { key: 'kwProduct', label: '商品', placeholder: '商品名称 / 编号' },
  { key: 'kwDocNo', label: '单据号', placeholder: '请输入单据号 / 流水号' },
  { key: 'kwBatch', label: '批次号', placeholder: '请输入批次号' },
  { key: 'movementType', label: '变动类型', type: 'select', options: ['成品入库', '金料入库', '期初入库', '销售出库', '人工出库', '损耗出库', '盘盈入库', '盘亏出库', '订单锁定', '订单释放'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '变动时间', type: 'dateRange' },
]
const columns = [
  { key: 'id', label: '流水号', width: 140, tip: '库存变动流水唯一编号，流水生成后不可修改' },
  { key: 'createdAt', label: '变动时间', width: 145, tip: '库存实际变动时间，按时间倒序排列' },
  { key: 'doc', label: '单据信息', width: 145, tip: '产生该笔变动的业务单据编号与单据类型，点击单据号可查看单据详情' },
  { key: 'movementType', label: '变动类型', width: 100, tip: '入库、销售出库、人工出库、损耗出库、盘盈、盘亏等业务来源' },
  { key: 'product', label: '商品信息', minWidth: 180 },
  { key: 'batchNo', label: '批次号', width: 135, tip: '发生变动的库存批次；同一单据跨批次扣减时会拆成多行流水' },
  { key: 'quantity', label: '变动数量', width: 105, tip: '同时记录变动件数与克重；入库为正数，出库为负数' },
  { key: 'stockChange', label: '变动前后库存', width: 150, tip: '该商品变动前后的在库件数与克重，可用于核对库存连续性' },
  { key: 'unitCost', label: '单位成本', width: 105, align: 'right', tip: '本次变动对应批次的单位成本（元/克）' },
  { key: 'amount', label: '变动金额', width: 115, align: 'right', tip: '按批次单位成本 × 变动克重计算，入库为正、出库为负' },
  { key: 'balanceAmount', label: '结存金额', width: 115, align: 'right', tip: '该商品截至本笔流水的库存成本余额（历史各笔变动金额累加）' },
  { key: 'operatorInfo', label: '操作信息', minWidth: 170, tip: '操作人及本次业务变动原因' },
]

/** 按单据号跳转到对应单据页面并自动打开详情 */
function goDoc(row) {
  const path = {
    入库单: '/admin/product-inbound',
    期初入库: '/admin/product-inbound',
    出库单: '/admin/product-outbound',
    盘点单: '/admin/product-stocktake',
  }[row.docType]
  if (!path) return
  router.push({ path, query: { docNo: row.docNo } })
}

async function request(params) {
  const { page = 1, pageSize = 10, kwProduct = '', kwDocNo = '', kwBatch = '', movementType = '', createdAt = '' } = params
  const result = await mock.query('inventoryMovements', { page: 1, pageSize: 10000, movementType, sorter: { field: 'createdAt', order: 'desc' } })
  const lower = (value) => String(value ?? '').toLowerCase()
  const range = String(createdAt || '').split(/[,~|]/).map((item) => item.trim()).filter(Boolean)
  const rows = result.list
    .filter((row) => {
      if (kwProduct && !lower(row.productName).includes(lower(kwProduct)) && !lower(row.productCode).includes(lower(kwProduct))) return false
      if (kwDocNo && !lower(row.docNo).includes(lower(kwDocNo)) && !lower(row.id).includes(lower(kwDocNo))) return false
      if (kwBatch && !lower(row.batchNo).includes(lower(kwBatch))) return false
      if (range.length === 2) {
        const time = String(row.createdAt || '').slice(0, 10)
        if (internDate(time) < internDate(range[0]) || internDate(time) > internDate(range[1])) return false
      }
      return true
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  return paginateRows(rows, page, pageSize)
}

function internDate(value) {
  return String(value || '').replace(/-/g, '')
}
</script>

<style scoped>
.flow-notice { display: flex; align-items: baseline; gap: var(--space-md); padding: 10px var(--space-lg); background: var(--bg-muted); border-radius: var(--radius-md); }
.notice-main { color: var(--text-main); font-weight: 500; font-size: var(--fs-13); white-space: nowrap; }
.notice-sub { color: var(--text-muted); font-size: var(--fs-12); }
.cell-main { display: flex; flex-direction: column; gap: 2px; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); }
.cell-main span { font-size: var(--fs-12); color: var(--text-secondary); }
.change-arrow { margin: 0 var(--space-xs); color: var(--text-muted); }
.mono { font-family: var(--font-mono); }
.cell-main .mono { color: var(--text-main); }
.link-text { padding: 0; border: none; background: none; color: var(--color-primary); font-family: var(--font-mono); font-size: var(--fs-13); cursor: pointer; }
.link-text:hover { text-decoration: underline; }
.stock-change { display: inline-flex; align-items: baseline; font-size: var(--fs-12); }
.stock-change small { margin-left: 2px; color: var(--text-muted); }
.stock-grams { display: block; margin-top: 2px; color: var(--text-muted); font-size: var(--fs-12); }
</style>
