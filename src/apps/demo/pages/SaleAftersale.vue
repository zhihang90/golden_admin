<template>
  <div class="sale-aftersale-page">
    <div v-if="linkedOrderId" class="linked-notice">当前仅显示销售订单 <strong>{{ linkedOrderId }}</strong> 的售后记录</div>
    <div class="tabs-bar status-tabs">
      <button
        v-for="tab in statusTabs"
        :key="tab"
        class="tabs-item"
        :class="{ active: activeTab === tab }"
        type="button"
        @click="changeTab(tab)"
      >
        {{ tab }}<span class="tab-count">{{ counts[tab] || 0 }}</span>
      </button>
    </div>

    <ListPage
      :key="listKey"
      ref="listRef"
      title="销售售后"
      description="审核用户售后申请并跟踪关联订单状态"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="20"
    >
      <template #cell-id="{ row }"><span class="mono-text text-bold">{{ row.id }}</span></template>
      <template #cell-orderId="{ value }"><span class="mono-text">{{ value }}</span></template>
      <template #cell-user="{ row }"><div class="goods-cell"><span>{{ row.userName }}</span><span class="goods-sku">{{ maskPhone(row.phone) }}</span></div></template>
      <template #cell-type="{ value }"><span class="tag tag-info">{{ value }}</span></template>
      <template #cell-reason="{ row }"><div class="goods-cell"><span class="text-bold">{{ row.reason }}</span><span class="goods-sku reason-preview">{{ row.description }}</span></div></template>
      <template #cell-applyAmount="{ value }"><strong class="price-text">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-appliedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status === '待审核'" v-permission="'trade:audit'" class="btn btn-text" type="button" @click="openReview('approve', row)">同意</button>
          <button v-if="row.status === '待审核'" v-permission="'trade:audit'" class="btn btn-text danger" type="button" @click="openReview('reject', row)">拒绝</button>
          <button v-if="row.status === '处理中'" v-permission="'trade:audit'" class="btn btn-text" type="button" @click="openFinish(row)">完成处理</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="售后申请详情" width="860px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>申请于 {{ formatDateTime(detail.appliedAt) }}</span></div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>申请信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">关联订单</span><span class="desc-value mono-text">{{ detail.orderId }}</span></div>
            <div class="desc-item"><span class="desc-label">申请用户</span><span class="desc-value">{{ detail.userName }} · {{ maskPhone(detail.phone) }}</span></div>
            <div class="desc-item"><span class="desc-label">售后类型</span><span class="desc-value">{{ detail.type }}</span></div>
            <div class="desc-item"><span class="desc-label">申请金额</span><span class="desc-value">¥{{ money(detail.applyAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">售后原因</span><span class="desc-value">{{ detail.reason }}</span></div>
            <div class="desc-item"><span class="desc-label">申请时间</span><span class="desc-value">{{ formatDateTime(detail.appliedAt) }}</span></div>
          </div>
          <div class="description-block"><span>售后描述</span><p>{{ detail.description || '无' }}</p></div>
          <div class="evidence-list"><span>凭证文件</span><div><span v-for="file in detail.evidences" :key="file" class="file-tag">{{ file }}</span></div></div>
        </section>

        <section class="detail-section">
          <h3>关联订单商品快照</h3>
          <div v-if="detailLoading && !detailOrder" class="inline-loading"><span class="spinner"></span>正在加载订单快照</div>
          <template v-else-if="detailOrder">
            <div class="order-snapshot-meta"><span>订单状态</span><StatusTag :status="detailOrder.status" /><span>订单金额 <strong>¥{{ money(detailOrder.totalAmount) }}</strong></span></div>
            <div class="goods-list">
              <div v-for="item in detailOrder.items" :key="item.variantId" class="goods-detail-row">
                <img v-if="item.image" :src="item.image" :alt="item.productName" />
                <div class="goods-detail-info"><strong>{{ item.productName }}</strong><span>{{ item.variantLabel }} · {{ item.variantId }}</span></div>
                <span>¥{{ money(item.price) }} × {{ item.quantity }}</span>
                <strong>¥{{ money(item.price * item.quantity) }}</strong>
              </div>
            </div>
          </template>
          <p v-else class="fs-12 text-red">{{ detailError || '关联订单快照加载失败' }}</p>
        </section>

        <section class="detail-section">
          <h3>审核信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">审核状态</span><span class="desc-value"><StatusTag :status="detail.status" /></span></div>
            <div class="desc-item"><span class="desc-label">审核时间</span><span class="desc-value">{{ formatDateTime(detail.reviewedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">处理结果</span><span class="desc-value">{{ detail.result || '-' }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">审核备注</span><span class="desc-value">{{ detail.reviewRemark || '尚未审核' }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>售后日志</h3>
          <div v-if="detailLoading" class="inline-loading"><span class="spinner"></span>正在加载日志</div>
          <p v-else-if="detailError" class="fs-12 text-red">{{ detailError }}</p>
          <div v-else-if="detailLogs.length" class="log-list">
            <div v-for="log in detailLogs" :key="log.id" class="log-item">
              <div><strong>{{ log.action }}</strong><span>{{ formatDateTime(log.createdAt) }} · {{ log.operator }}</span></div>
              <span class="log-status">{{ log.beforeStatus || '-' }} → {{ log.afterStatus || '-' }}</span>
              <p>{{ log.reason || '无补充说明' }}</p>
            </div>
          </div>
          <div v-else class="empty-log">暂无售后日志</div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="reviewVisible"
      :title="reviewType === 'approve' ? '同意售后申请' : '拒绝售后申请'"
      width="600px"
      :confirm-loading="saving"
      :confirm-text="reviewType === 'approve' ? '确认同意' : '确认拒绝'"
      @confirm="submitReview"
    >
      <div v-if="reviewTarget" class="form-stack">
        <div class="target-card">
          <div><strong>{{ reviewTarget.id }}</strong><span>{{ reviewTarget.orderId }} · {{ reviewTarget.type }}</span></div>
          <strong>¥{{ money(reviewTarget.applyAmount) }}</strong>
        </div>
        <div class="notice-box" :class="{ danger: reviewType === 'reject' }">
          <span v-if="reviewType === 'approve'">仅退款同意后直接完成，关联订单售后标识清除；退货退款同意后转处理中，等待买家寄回并登记检测结论。</span>
          <span v-else>拒绝后售后单转为已完成，处理结果为拒绝；关联销售订单恢复至申请售后前状态，不执行退款、退货签收或库存回补。</span>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>审核备注</label>
          <textarea v-model="reviewRemark" class="form-control" rows="5" :placeholder="reviewType === 'approve' ? '请填写同意原因及后续处理说明' : '请填写拒绝原因，将向用户展示'"></textarea>
        </div>
        <p v-if="reviewError" class="fs-12 text-red">{{ reviewError }}</p>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="finishVisible"
      title="完成售后处理"
      width="600px"
      :confirm-loading="saving"
      confirm-text="确认完成"
      @confirm="submitFinish"
    >
      <div v-if="finishTarget" class="form-stack">
        <div class="target-card">
          <div><strong>{{ finishTarget.id }}</strong><span>{{ finishTarget.orderId }} · {{ finishTarget.type }}</span></div>
          <strong>¥{{ money(finishTarget.applyAmount) }}</strong>
        </div>
        <div class="notice-box">完成后售后单转「已完成」，关联订单的售后标识清除；退款由财务按原路退回。</div>
        <div class="form-item">
          <label class="form-label">处理说明</label>
          <textarea v-model="finishRemark" class="form-control" rows="4" placeholder="可填写退款完成、退货验收等处理结果"></textarea>
        </div>
        <p v-if="finishError" class="fs-12 text-red">{{ finishError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { onActivated, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { addTradeLog, mock, paginateRows } from '../mock.js'

const route = useRoute()
const listRef = ref(null)
const listKey = ref(0)
const linkedOrderId = ref(String(route.query.orderId || ''))
const statusTabs = ['全部', '待审核', '处理中', '已完成', '已撤销']
function routeStatus() {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const value = String(raw || '')
  return statusTabs.includes(value) && value !== '全部' ? value : ''
}
const initialStatus = routeStatus()
const activeTab = ref(initialStatus || '全部')
const counts = reactive({})
let latestFilters = initialStatus ? { status: initialStatus } : {}

const fields = [
  { key: 'kwAftersaleNo', label: '售后单号', placeholder: '请输入售后单号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'type', label: '售后类型', type: 'select', options: ['仅退款', '退货退款'].map((value) => ({ label: value, value })) },
  { key: 'status', label: '售后状态', type: 'select', options: statusTabs.slice(1).map((value) => ({ label: value, value })) },
  { key: 'appliedAt', label: '申请时间', type: 'dateRange', width: 330 },
]
const columns = [
  { key: 'id', label: '售后单号', width: 165 },
  { key: 'orderId', label: '关联订单', width: 165 },
  { key: 'user', label: '用户', width: 135 },
  { key: 'type', label: '类型', width: 100 },
  { key: 'reason', label: '售后原因', minWidth: 220 },
  { key: 'applyAmount', label: '申请金额', width: 120, align: 'right' },
  { key: 'status', label: '状态', width: 90 },
  { key: 'appliedAt', label: '申请时间', width: 150 },
  { key: 'actions', label: '操作', width: 170, align: 'right' },
]

function maskPhone(value) {
  const phone = String(value || '')
  return /^\d{11}$/.test(phone) ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 20, ...filters } = params
  latestFilters = { ...filters }
  activeTab.value = filters.status || '全部'
  const result = await mock.query('afterSales', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'appliedAt', order: 'desc' },
  })
  const kwAftersaleNo = String(filters.kwAftersaleNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (linkedOrderId.value && row.orderId !== linkedOrderId.value) return false
    if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
    if (filters.status && row.status !== filters.status) return false
    if (filters.type && row.type !== filters.type) return false
    if (kwAftersaleNo && !String(row.id ?? '').toLowerCase().includes(kwAftersaleNo)) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (!inDateRange(row.appliedAt, filters.appliedAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('afterSales', { page: 1, pageSize: 10000 })
    const rows = linkedOrderId.value ? result.list.filter((row) => row.orderId === linkedOrderId.value) : result.list
    const next = { 全部: rows.length }
    for (const status of statusTabs.slice(1)) next[status] = rows.filter((row) => row.status === status).length
    Object.assign(counts, next)
  } catch (error) {
    console.error('[SaleAftersale] 状态统计加载失败', error)
    showToast('售后状态数量加载失败，请重试')
  }
}
async function refreshPage() {
  try {
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[SaleAftersale] 刷新失败', error)
    showToast('售后列表刷新失败，请重试')
  }
}
async function changeTab(tab) {
  if (activeTab.value === tab) return
  const next = { ...latestFilters }
  if (tab === '全部') delete next.status
  else next.status = tab
  latestFilters = next
  activeTab.value = tab
  try {
    await listRef.value?.search(next)
  } catch (error) {
    console.error('[SaleAftersale] 状态筛选失败', error)
    showToast('售后筛选失败，请重试')
  }
}

const detailVisible = ref(false)
const detail = ref(null)
const detailOrder = ref(null)
const detailLogs = ref([])
const detailLoading = ref(false)
const detailError = ref('')
let detailRequestId = 0
async function openDetail(row) {
  const requestId = ++detailRequestId
  detail.value = row
  detailOrder.value = null
  detailLogs.value = []
  detailError.value = ''
  detailLoading.value = true
  detailVisible.value = true
  try {
    const [current, order, logs] = await Promise.all([
      mock.get('afterSales', row.id),
      mock.get('salesOrders', row.orderId),
      mock.query('tradeLogs', { page: 1, pageSize: 1000, bizType: '售后单', bizId: row.id, sorter: { field: 'createdAt', order: 'desc' } }),
    ])
    if (requestId !== detailRequestId) return
    detail.value = current
    detailOrder.value = order
    detailLogs.value = logs.list
  } catch (error) {
    console.error('[SaleAftersale] 详情加载失败', error)
    if (requestId === detailRequestId) detailError.value = error.message || '售后详情加载失败，请重试'
  } finally {
    if (requestId === detailRequestId) detailLoading.value = false
  }
}

const reviewVisible = ref(false)
const reviewType = ref('approve')
const reviewTarget = ref(null)
const reviewRemark = ref('')
const reviewError = ref('')
const saving = ref(false)
function openReview(type, row) {
  reviewType.value = type
  reviewTarget.value = row
  reviewRemark.value = ''
  reviewError.value = ''
  reviewVisible.value = true
}
async function submitReview() {
  reviewError.value = ''
  const remark = reviewRemark.value.trim()
  if (!remark) {
    reviewError.value = '请填写审核备注'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('afterSales', reviewTarget.value.id)
    if (current.status !== '待审核') throw new Error('售后状态已变化，仅待审核申请可执行审核')
    const order = await mock.get('salesOrders', current.orderId)
    const approved = reviewType.value === 'approve'
    const onlyRefund = approved && current.type === '仅退款'
    const nextStatus = approved && !onlyRefund ? '处理中' : '已完成'
    const reviewedAt = new Date().toISOString()
    await Promise.all([
      mock.update('afterSales', current.id, {
        status: nextStatus,
        method: approved ? current.type : '拒绝',
        result: approved ? '同意' : '拒绝',
        reviewedAt,
        reviewRemark: remark,
        completedAt: nextStatus === '已完成' ? reviewedAt : '',
      }),
      mock.update('salesOrders', order.id, { aftersaleStatus: nextStatus === '处理中' ? '售后中' : '无' }),
      addTradeLog({ bizType: '售后单', bizId: current.id, action: approved ? '审核同意' : '审核拒绝', beforeStatus: '待审核', afterStatus: nextStatus, reason: remark }),
    ])
    reviewVisible.value = false
    showToast(approved ? (onlyRefund ? '仅退款售后已完成' : '售后申请已同意，进入处理中') : '售后申请已完成，处理结果为拒绝')
    await refreshPage()
  } catch (error) {
    console.error('[SaleAftersale] 售后审核失败', error)
    reviewError.value = error.message || '售后审核失败，请重试'
  } finally {
    saving.value = false
  }
}

const finishVisible = ref(false)
const finishTarget = ref(null)
const finishRemark = ref('')
const finishError = ref('')
function openFinish(row) {
  finishTarget.value = row
  finishRemark.value = ''
  finishError.value = ''
  finishVisible.value = true
}
async function submitFinish() {
  finishError.value = ''
  saving.value = true
  try {
    const current = await mock.get('afterSales', finishTarget.value.id)
    if (current.status !== '处理中') throw new Error('售后退款状态已变化，仅处理中可完成')
    const order = await mock.get('salesOrders', current.orderId)
    const now = new Date().toISOString()
    await Promise.all([
      mock.update('afterSales', current.id, { status: '已完成', result: '同意', completedAt: now, finishRemark: finishRemark.value.trim() }),
      mock.update('salesOrders', order.id, { aftersaleStatus: '无' }),
      addTradeLog({ bizType: '售后单', bizId: current.id, action: '完成售后处理', beforeStatus: '处理中', afterStatus: '已完成', reason: finishRemark.value.trim() || '售后处理完成' }),
    ])
    finishVisible.value = false
    showToast('售后处理已完成')
    await refreshPage()
  } catch (error) {
    console.error('[SaleAftersale] 完成售后失败', error)
    finishError.value = error.message || '完成售后失败，请重试'
  } finally {
    saving.value = false
  }
}
let firstActivation = true
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  const orderId = String(route.query.orderId || '')
  linkedOrderId.value = orderId
  const status = routeStatus()
  if (orderId) {
    activeTab.value = status || '全部'
    latestFilters = status ? { status } : {}
    listKey.value += 1
    loadCounts()
    return
  }
  if (status && status !== activeTab.value) {
    activeTab.value = status
    latestFilters = { ...latestFilters, status }
    listRef.value?.search(latestFilters)
    loadCounts()
    return
  }
  refreshPage()
})
onMounted(() => {
  loadCounts()
  if (initialStatus) listRef.value?.search({ status: initialStatus })
})
</script>

<style scoped>
.linked-notice { margin-bottom: var(--space-md); padding: var(--space-md) var(--space-lg); border: 1px solid var(--color-primary-soft); border-radius: var(--radius-md); background: var(--color-primary-soft); color: var(--text-secondary); font-size: var(--fs-13); }
.linked-notice strong { margin-left: var(--space-xs); color: var(--color-primary); font-family: var(--font-mono); }
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.mono-text { font-family: var(--font-mono); font-size: var(--fs-12); }
.goods-sku { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.reason-preview { display: block; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.price-text { font-variant-numeric: tabular-nums; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.desc-wide { grid-column: 1 / -1; }
.description-block, .evidence-list { margin-top: var(--space-lg); }
.description-block > span, .evidence-list > span { color: var(--text-muted); font-size: var(--fs-12); }
.description-block p { margin: var(--space-sm) 0 0; padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.evidence-list > div { display: flex; flex-wrap: wrap; gap: var(--space-sm); margin-top: var(--space-sm); }
.file-tag { display: inline-flex; align-items: center; padding: var(--space-sm) var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); color: var(--text-secondary); font-size: var(--fs-12); }
.order-snapshot-meta { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-md); margin-bottom: var(--space-md); color: var(--text-muted); font-size: var(--fs-13); }
.order-snapshot-meta > span:last-child { margin-left: auto; }
.order-snapshot-meta strong { color: var(--text-main); }
.goods-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.goods-detail-row { display: grid; grid-template-columns: 48px minmax(180px, 1fr) auto auto; align-items: center; gap: var(--space-md); padding: var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); font-size: var(--fs-13); }
.goods-detail-row img { width: 48px; height: 48px; object-fit: cover; border-radius: var(--radius-sm); }
.goods-detail-info { display: flex; flex-direction: column; gap: var(--space-xs); }
.goods-detail-info span { color: var(--text-muted); font-size: var(--fs-12); }
.log-list { display: flex; flex-direction: column; }
.log-item { position: relative; padding: 0 0 var(--space-lg) var(--space-lg); border-left: 1px solid var(--border-color); }
.log-item:last-child { padding-bottom: 0; border-left-color: transparent; }
.log-item::before { content: ''; position: absolute; top: 4px; left: -4px; width: 7px; height: 7px; border-radius: var(--radius-full); background: var(--color-primary); }
.log-item > div { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.log-item > div span, .log-item p { color: var(--text-muted); font-size: var(--fs-12); }
.log-item p { margin: var(--space-xs) 0 0; line-height: 1.6; }
.log-status { display: inline-block; margin-top: var(--space-xs); color: var(--text-secondary); font-size: var(--fs-12); }
.inline-loading { display: flex; align-items: center; justify-content: center; gap: var(--space-sm); padding: var(--space-lg); color: var(--text-muted); font-size: var(--fs-13); }
.empty-log { padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-muted); text-align: center; font-size: var(--fs-13); }
.target-card { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
@media (max-width: 720px) { .goods-detail-row { grid-template-columns: 42px minmax(140px, 1fr); } .goods-detail-row > span, .goods-detail-row > strong { grid-column: 2; } .desc-wide { grid-column: auto; } .order-snapshot-meta > span:last-child { margin-left: 0; } }
</style>
