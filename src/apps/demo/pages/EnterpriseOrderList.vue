<template>
  <ListPage
    ref="listRef"
    title="企业订单"
    description="查看企业买金订单、锁价与提货核销信息"
    :fields="fields"
    :columns="columns"
    :request="request"
    :page-size="10"
    empty-text="暂无企业订单"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('企业订单')">导出 Excel</button>
    </template>
    <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
    <template #cell-enterpriseName="{ row }">
      <div class="goods-cell"><span>{{ row.enterpriseName }}</span><span class="sub">{{ row.contact }} · {{ row.phone }}</span></div>
    </template>
    <template #cell-grams="{ value }"><strong>{{ value }}克</strong></template>
    <template #cell-totalAmount="{ value }"><strong class="price">¥{{ money(value) }}</strong></template>
    <template #cell-status="{ value }"><StatusTag :status="value" /></template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="detailVisible" title="企业订单详情" width="760px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
    <div v-if="detail" class="detail-stack">
      <div class="detail-title">
        <div><strong>{{ detail.id }}</strong><span>{{ detail.enterpriseName }}</span></div>
        <StatusTag :status="detail.status" />
      </div>
      <section class="detail-section">
        <h3>订单信息</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">商品</span><span class="desc-value">{{ detail.goodsName }}</span></div>
          <div class="desc-item"><span class="desc-label">克重</span><span class="desc-value">{{ detail.grams }}克</span></div>
          <div class="desc-item"><span class="desc-label">锁价单价</span><span class="desc-value">¥{{ money(detail.unitPrice) }}/克</span></div>
          <div class="desc-item"><span class="desc-label">工费</span><span class="desc-value">¥{{ money(detail.laborFee) }}/克</span></div>
          <div class="desc-item"><span class="desc-label">应付金额</span><span class="desc-value">¥{{ money(detail.totalAmount) }}</span></div>
          <div class="desc-item"><span class="desc-label">下单时间</span><span class="desc-value">{{ formatDateTime(detail.createdAt) }}</span></div>
        </div>
      </section>
      <section class="detail-section">
        <h3>锁价与支付</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">锁价时间</span><span class="desc-value">{{ formatDateTime(detail.lockedAt) }}</span></div>
          <div class="desc-item"><span class="desc-label">锁价有效期</span><span class="desc-value">{{ formatDateTime(detail.lockExpiresAt) }}</span></div>
          <div class="desc-item"><span class="desc-label">支付时间</span><span class="desc-value">{{ detail.paidAt ? formatDateTime(detail.paidAt) : '未支付' }}</span></div>
          <div v-if="detail.cancelledReason" class="desc-item desc-wide"><span class="desc-label">取消原因</span><span class="desc-value">{{ detail.cancelledReason }}</span></div>
        </div>
      </section>
      <section class="detail-section">
        <h3>提货与核销</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">提货码状态</span><span class="desc-value"><StatusTag :status="pickState(detail)" /></span></div>
          <div class="desc-item"><span class="desc-label">提货码</span><span class="desc-value mono">{{ detail.pickCode || '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">提货码有效期</span><span class="desc-value">{{ detail.pickExpiresAt ? formatDateTime(detail.pickExpiresAt) : '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">预约门店</span><span class="desc-value">{{ detail.appointmentStore }}</span></div>
          <div class="desc-item"><span class="desc-label">预约日期</span><span class="desc-value">{{ detail.appointmentDate }}</span></div>
          <div class="desc-item"><span class="desc-label">预约时段</span><span class="desc-value">{{ detail.appointmentTime || '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">核销时间</span><span class="desc-value">{{ detail.verifiedAt ? formatDateTime(detail.verifiedAt) : '-' }}</span></div>
        </div>
      </section>
      <div class="detail-footer">
        <button class="btn" type="button" @click="detailVisible = false">关闭</button>
        <button class="btn btn-primary" type="button" @click="goDetail(detail)">打开完整详情</button>
      </div>
    </div>
  </ProModal>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const router = useRouter()
const listRef = ref(null)
const fields = [
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwEnterprise', label: '企业名称', placeholder: '请输入企业名称' },
  { key: 'status', label: '订单状态', type: 'select', options: ['待支付', '待提货', '已提货', '已取消'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '下单时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '订单号', width: 165 },
  { key: 'enterpriseName', label: '企业', minWidth: 240 },
  { key: 'grams', label: '克重', width: 90 },
  { key: 'totalAmount', label: '金额', width: 120, align: 'right' },
  { key: 'status', label: '订单状态', width: 100 },
  { key: 'createdAt', label: '下单时间', width: 150 },
  { key: 'actions', label: '操作', width: 90, align: 'right' },
]

function pickState(order) {
  if (!order) return '未生成'
  if (order.status === '待提货') return '有效'
  if (order.status === '已提货') return '已使用'
  if (order.status === '已取消') return '已失效'
  return '未生成'
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('enterpriseOrders', { page: 1, pageSize: 10000, sorter: { field: 'createdAt', order: 'desc' } })
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwEnterprise = String(filters.kwEnterprise || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (kwOrderNo && !String(row.id ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwEnterprise && !String(row.enterpriseName ?? '').toLowerCase().includes(kwEnterprise)) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = row
  detailVisible.value = true
}
function goDetail(row) {
  detailVisible.value = false
  router.push(`/admin/enterprise-order-detail/${row.id}`)
}
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.price { font-variant-numeric: tabular-nums; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.detail-footer { display: flex; justify-content: flex-end; gap: var(--space-md); padding-top: var(--space-lg); border-top: 1px solid var(--border-light); }
.desc-wide { grid-column: 1 / -1; }
</style>
