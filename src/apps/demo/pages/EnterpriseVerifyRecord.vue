<template>
  <ListPage
    ref="listRef"
    title="核销记录"
    description="企业订单提货核销流水，展示核销人、门店与异常标记"
    :fields="fields"
    :columns="columns"
    :request="request"
    :page-size="10"
    empty-text="暂无核销记录"
  >
    <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
    <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
    <template #cell-enterpriseName="{ value }"><span class="ellipsis">{{ value }}</span></template>
    <template #cell-grams="{ value }"><strong>{{ value }}g</strong></template>
    <template #cell-status="{ value }"><StatusTag :status="value" /></template>
    <template #cell-verifiedAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }">
      <div class="cell-actions"><button class="btn btn-text" type="button" @click="openDetail(row)">详情</button></div>
    </template>
  </ListPage>

  <ProModal v-model:visible="detailVisible" title="核销详情" width="700px" :show-footer="false">
    <div v-if="detail" class="detail-stack">
      <div class="detail-title">
        <div><strong>{{ detail.id }}</strong><span>{{ detail.enterpriseName }}</span></div>
        <StatusTag :status="detail.status" />
      </div>
      <section class="detail-section">
        <h3>核销信息</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">订单号</span><span class="desc-value mono">{{ detail.orderId }}</span></div>
          <div class="desc-item"><span class="desc-label">核销门店</span><span class="desc-value">{{ detail.store }}</span></div>
          <div class="desc-item"><span class="desc-label">核销人</span><span class="desc-value">{{ detail.operator }}</span></div>
          <div class="desc-item"><span class="desc-label">核销时间</span><span class="desc-value">{{ formatDateTime(detail.verifiedAt) }}</span></div>
          <div class="desc-item"><span class="desc-label">克重</span><span class="desc-value">{{ detail.grams }}g</span></div>
          <div class="desc-item"><span class="desc-label">实付金额</span><span class="desc-value">¥{{ money(detail.amount) }}</span></div>
        </div>
      </section>
      <section v-if="detail.misReason" class="detail-section">
        <h3>误核销登记</h3>
        <div class="notice-box danger"><strong>登记原因</strong><span>{{ detail.misReason }}</span><small>{{ detail.misHandler }} · {{ formatDateTime(detail.misRegisteredAt) }}</small></div>
      </section>
    </div>
  </ProModal>
</template>

<script setup>
import { ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const stores = ['上海南京东路旗舰店', '北京国贸商城店', '深圳福田中心店', '杭州武林银泰店', '成都春熙路店', '南京新街口店']
const fields = [
  { key: 'kwVerifyNo', label: '核销单号', placeholder: '请输入核销单号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwEnterprise', label: '企业名称', placeholder: '请输入企业名称' },
  { key: 'store', label: '门店', type: 'select', options: stores.map((value) => ({ label: value, value })) },
  { key: 'status', label: '核销状态', type: 'select', options: [{ label: '正常', value: '正常' }, { label: '误核销', value: '误核销' }] },
  { key: 'verifiedAt', label: '核销时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '核销单号', width: 165 },
  { key: 'orderId', label: '订单号', width: 165 },
  { key: 'enterpriseName', label: '企业', minWidth: 220 },
  { key: 'store', label: '门店', width: 170 },
  { key: 'operator', label: '核销人', width: 140 },
  { key: 'grams', label: '克重', width: 80 },
  { key: 'status', label: '状态', width: 90 },
  { key: 'verifiedAt', label: '核销时间', width: 150 },
  { key: 'actions', label: '操作', width: 80, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('enterpriseVerifications', { page: 1, pageSize: 10000, sorter: { field: 'verifiedAt', order: 'desc' } })
  const kwVerifyNo = String(filters.kwVerifyNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwEnterprise = String(filters.kwEnterprise || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.store && row.store !== filters.store) return false
    if (filters.status && row.status !== filters.status) return false
    if (kwVerifyNo && !String(row.id ?? '').toLowerCase().includes(kwVerifyNo)) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwEnterprise && !String(row.enterpriseName ?? '').toLowerCase().includes(kwEnterprise)) return false
    if (!inDateRange(row.verifiedAt, filters.verifiedAt)) return false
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
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.ellipsis { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); line-height: 1.6; }
.notice-box small { color: var(--text-muted); }
</style>
