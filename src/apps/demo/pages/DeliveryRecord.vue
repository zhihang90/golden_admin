<template>
  <div>
    <ListPage
      ref="listRef"
      title="发货记录"
      description="查看销售订单发货记录、承运商与签收状态"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无发货记录"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('物流记录')">导出 Excel</button>
    </template>
      <template #cell-trackingNo="{ row }">
        <div class="tracking-cell">
          <button class="mono link-text" type="button" @click="openTrack(row)">{{ row.trackingNo }}</button>
          <span class="text-muted">{{ row.carrier }}</span>
        </div>
      </template>
      <template #cell-orderId="{ row }">
        <span class="mono">{{ row.orderId }}</span>
      </template>
      <template #cell-receiver="{ row }">
        <div class="goods-cell"><span>{{ row.receiver }}</span><span class="goods-sku">{{ row.phone }}</span></div>
      </template>
      <template #cell-address="{ row }">
        <span class="address-text" :title="row.address">{{ row.address }}</span>
      </template>
      <template #cell-shippedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-expectedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-status="{ row }">
        <div class="status-cell"><StatusTag :status="row.status" /><span v-if="row.abnormal" class="text-muted fs-12">已超时</span></div>
      </template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button class="btn btn-text" type="button" @click="openTrack(row)">查看轨迹</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="发货记录详情" width="900px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.trackingNo }}</strong><span>{{ detail.carrier }} · 发货于 {{ formatDateTime(detail.shippedAt) }}</span></div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>运单信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">运单号</span><span class="desc-value mono">{{ detail.trackingNo }}</span></div>
            <div class="desc-item"><span class="desc-label">销售订单号</span><span class="desc-value mono">{{ detail.orderId }}</span></div>
            <div class="desc-item"><span class="desc-label">承运商</span><span class="desc-value">{{ detail.carrier }}</span></div>
            <div class="desc-item"><span class="desc-label">发货人</span><span class="desc-value">{{ detail.operator }}</span></div>
            <div class="desc-item"><span class="desc-label">发货时间</span><span class="desc-value">{{ formatDateTime(detail.shippedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">预计送达</span><span class="desc-value">{{ formatDateTime(detail.expectedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">签收时间</span><span class="desc-value">{{ formatDateTime(detail.signedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">签收人</span><span class="desc-value">{{ detail.signer || '-' }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>收货信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">收货人</span><span class="desc-value">{{ detail.receiver }} · {{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">商品件数</span><span class="desc-value">{{ detail.itemCount }} 件</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">收货地址</span><span class="desc-value">{{ detail.address }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">商品快照</span><span class="desc-value">{{ detail.itemSummary }}</span></div>
            <div v-if="detail.remark" class="desc-item desc-wide"><span class="desc-label">发货备注</span><span class="desc-value">{{ detail.remark }}</span></div>
          </div>
        </section>

        <section v-if="detail.abnormal" class="detail-section">
          <h3>异常信息</h3>
          <div class="notice-box danger"><strong>异常原因</strong><span>{{ detail.abnormalReason }}</span></div>
        </section>

        <div class="detail-footer">
          <button class="btn" type="button" @click="detailVisible = false">关闭</button>
          <button class="btn btn-primary" type="button" @click="openTrack(detail)">查看物流轨迹</button>
        </div>
      </div>
    </ProModal>

    <ProModal v-model:visible="trackVisible" title="物流轨迹" width="880px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="track" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ track.trackingNo }}</strong><span>{{ track.carrier }} · {{ track.orderId }}</span></div>
          <StatusTag :status="track.status" />
        </div>

        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">收货人</span><span class="desc-value">{{ track.receiver }} · {{ track.phone }}</span></div>
          <div class="desc-item"><span class="desc-label">发货时间</span><span class="desc-value">{{ formatDateTime(track.shippedAt) }}</span></div>
          <div class="desc-item"><span class="desc-label">预计送达</span><span class="desc-value">{{ formatDateTime(track.expectedAt) }}</span></div>
          <div class="desc-item"><span class="desc-label">收货地址</span><span class="desc-value">{{ track.address }}</span></div>
        </div>

        <div class="timeline">
          <div v-for="node in trackEvents" :key="node.id" class="timeline-item">
            <span class="dot"></span>
            <div class="timeline-body">
              <div><strong>{{ node.status }}</strong><span>{{ formatDateTime(node.occurredAt) }}</span></div>
              <p>{{ node.description }}</p>
            </div>
          </div>
          <div v-if="!trackEvents.length" class="timeline-empty">承运商暂未回传轨迹，暂无轨迹节点</div>
        </div>

        <div class="detail-footer">
          <button class="btn" type="button" @click="trackVisible = false">关闭</button>
        </div>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { nextTick, onActivated, onDeactivated, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const route = useRoute()
const listRef = ref(null)
const carriers = ['顺丰速运', '京东物流', '中国邮政']
const statuses = ['运输中', '派送中', '已签收', '异常']

const fields = [
  { key: 'kwTrackingNo', label: '运单号', placeholder: '请输入运单号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'carrier', label: '承运商', type: 'select', options: carriers.map((value) => ({ label: value, value })) },
  { key: 'status', label: '物流状态', type: 'select', options: statuses.map((value) => ({ label: value, value })) },
  { key: 'shippedAt', label: '发货时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'trackingNo', label: '运单号', width: 175 },
  { key: 'orderId', label: '订单号', width: 160 },
  { key: 'receiver', label: '收货人', width: 130 },
  { key: 'address', label: '收货地址', minWidth: 220 },
  { key: 'shippedAt', label: '发货时间', width: 150 },
  { key: 'expectedAt', label: '预计送达', width: 150 },
  { key: 'status', label: '物流状态', width: 95 },
  { key: 'actions', label: '操作', width: 170, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('deliveries', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'shippedAt', order: 'desc' },
  })
  const kwTrackingNo = String(filters.kwTrackingNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.carrier && row.carrier !== filters.carrier) return false
    if (filters.status && row.status !== filters.status) return false
    if (kwTrackingNo && !String(row.trackingNo ?? '').toLowerCase().includes(kwTrackingNo)) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (!inDateRange(row.shippedAt, filters.shippedAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
async function openDetail(row) {
  detail.value = row
  detailVisible.value = true
  try {
    detail.value = await mock.get('deliveries', row.id)
  } catch (error) {
    console.error('[DeliveryRecord] 发货记录详情加载失败', error)
  }
}

const trackVisible = ref(false)
const track = ref(null)
const trackEvents = ref([])
async function openTrack(row) {
  detailVisible.value = false
  track.value = row
  trackEvents.value = []
  trackVisible.value = true
  try {
    const [record, eventResult] = await Promise.all([
      mock.get('deliveries', row.id),
      mock.query('trackingEvents', {
        page: 1,
        pageSize: 1000,
        trackingNo: row.trackingNo,
        sorter: { field: 'occurredAt', order: 'desc' },
      }),
    ])
    track.value = record
    trackEvents.value = eventResult.list
  } catch (error) {
    console.error('[DeliveryRecord] 物流轨迹加载失败', error)
  }
}

onMounted(async () => {
  const status = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  if (!status) return
  await nextTick()
  listRef.value?.search({ status })
})
onActivated(() => {
  listRef.value?.refresh()
})
onDeactivated(() => {
  detailVisible.value = false
  trackVisible.value = false
})
</script>

<style scoped>
.mono { font-family: var(--font-mono); }
.tracking-cell { display: flex; flex-direction: column; gap: var(--space-xs); }
.tracking-cell .text-muted { font-size: var(--fs-12); }
.link-text { padding: 0; border: 0; background: none; color: var(--color-primary); font-size: inherit; cursor: pointer; text-align: left; }
.link-text:hover { text-decoration: underline; }
.address-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-secondary); }
.goods-sku { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.status-cell { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); line-height: 1.6; }
.detail-footer { display: flex; justify-content: flex-end; gap: var(--space-md); padding-top: var(--space-lg); border-top: 1px solid var(--border-light); }
.timeline { padding-top: var(--space-xs); }
.timeline-item { position: relative; display: flex; gap: var(--space-md); padding-bottom: var(--space-lg); }
.timeline-item::before { content: ''; position: absolute; top: 12px; bottom: 0; left: 4px; width: 1px; background: var(--border-color); }
.timeline-item:last-child::before { display: none; }
.dot { position: relative; z-index: 1; flex: 0 0 9px; width: 9px; height: 9px; margin-top: 5px; border-radius: 50%; background: var(--color-primary); }
.timeline-body { flex: 1; }
.timeline-body > div { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.timeline-body strong { font-size: var(--fs-13); }
.timeline-body span { color: var(--text-muted); font-size: var(--fs-12); }
.timeline-body p { margin: var(--space-xs) 0 0; color: var(--text-secondary); font-size: var(--fs-13); }
.timeline-empty { padding: var(--space-lg); color: var(--text-muted); text-align: center; font-size: var(--fs-13); }
</style>
