<template>
  <div class="sale-order-page">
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
      ref="listRef"
      title="销售订单"
      description="查看订单履约状态、支付信息与售后进展"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="20"
    >
      <template #cell-id="{ row }">
        <div class="info-cell">
          <div class="info-line"><span class="info-label">订单号</span><strong class="info-mono">{{ row.id }}</strong></div>
          <div class="info-line"><span class="info-label">订单金额</span><span class="price-text">¥{{ money(row.totalAmount) }}</span></div>
          <div class="info-line"><span class="info-label">下单时间</span><span>{{ formatDateTime(row.createdAt) }}</span></div>
          <div class="info-line remark-line">
            <span class="info-label">订单备注</span>
            <span class="remark-text" :title="row.internalRemark || ''">{{ row.internalRemark || '-' }}</span>
            <button v-permission="'trade:edit'" class="remark-btn" type="button" title="编辑订单备注" @click="openAction('remark', row)"><Pencil class="remark-icon" /></button>
          </div>
        </div>
      </template>
      <template #cell-items="{ row }">
        <div class="product-cell">
          <img v-if="row.items[0]?.image" class="product-thumb" :src="row.items[0].image" :alt="row.items[0].productName" />
          <div class="goods-cell">
            <span class="goods-name text-bold">{{ row.items[0]?.productName }}</span>
            <span class="goods-sku">{{ row.items[0]?.variantLabel }} × {{ row.items[0]?.quantity }}</span>
            <span v-if="row.items.length > 1" class="text-muted">等 {{ row.items.length }} 件商品</span>
          </div>
        </div>
      </template>
      <template #cell-user="{ row }">
        <div class="goods-cell"><span>{{ row.userName }}</span><span class="goods-sku">{{ row.phone }}</span></div>
      </template>
      <template #cell-payMethod="{ row }">
        <div class="info-cell">
          <div class="info-line"><span class="info-label">支付状态</span><span>{{ row.paidAt ? '已支付' : '未支付' }}</span></div>
          <div class="info-line"><span class="info-label">支付金额</span><span class="price-text">¥{{ money(row.totalAmount) }}</span></div>
          <div class="info-line"><span class="info-label">支付时间</span><span>{{ formatDateTime(row.paidAt) }}</span></div>
          <div class="info-line"><span class="info-label">支付方式</span><span>{{ row.payMethod }}</span></div>
        </div>
      </template>
      <template #cell-logistics="{ row }">
        <div class="info-cell">
          <div class="info-line"><span class="info-label">物流状态</span><span>{{ row.logistics ? '已发货' : '未发货' }}</span></div>
          <div class="info-line"><span class="info-label">物流公司</span><span>{{ row.logistics?.carrier || '-' }}</span></div>
          <div class="info-line"><span class="info-label">物流单号</span><span class="info-mono">{{ row.logistics?.trackingNo || '-' }}</span></div>
        </div>
      </template>
      <template #cell-status="{ row }">
        <div class="status-cell"><StatusTag :status="row.status" /><StatusTag v-if="row.aftersaleStatus && row.aftersaleStatus !== '无'" :status="row.aftersaleStatus" /></div>
      </template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="!row.paidAt && row.status !== '已取消'" v-permission="'trade:edit'" class="btn btn-text" type="button" @click="simulatePay(row)">模拟支付·锁库存</button>
          <button v-if="row.status === '待发货' && row.paidAt" v-permission="'trade:edit'" class="btn btn-text primary" type="button" @click="simulateShip(row)">确认发货·自动出库</button>
          <button v-permission="'trade:edit'" class="btn btn-text" type="button" @click="openAction('remark', row)">备注</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="销售订单详情" width="920px" height="76vh" :show-footer="false">
      <div v-if="detail" ref="detailPanelRef" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>下单于 {{ formatDateTime(detail.createdAt) }}</span></div>
          <div class="status-cell"><StatusTag :status="detail.status" /><StatusTag v-if="detail.aftersaleStatus && detail.aftersaleStatus !== '无'" :status="detail.aftersaleStatus" /></div>
        </div>

        <div class="tabs-bar detail-tabs">
          <button
            v-for="tab in detailTabs"
            :key="tab"
            class="tabs-item"
            :class="{ active: detailTab === tab }"
            type="button"
            @click="selectDetailTab(tab)"
          >
            {{ tab }}<span v-if="tab === '支付流水'" class="tab-count">{{ detailPayments.length }}</span>
          </button>
        </div>

        <div v-if="detailTab === '订单信息'" class="detail-panel">
          <section class="detail-section">
            <h3>商品明细</h3>
            <div class="goods-list">
              <div v-for="item in detail.items" :key="item.variantId" class="goods-detail-row">
                <img v-if="item.image" :src="item.image" :alt="item.productName" />
                <div class="goods-detail-info"><strong>{{ item.productName }}</strong><span>{{ item.variantLabel }} · {{ item.variantId }}</span></div>
                <span>¥{{ money(item.price) }} × {{ item.quantity }}</span>
                <strong>¥{{ money(item.price * item.quantity) }}</strong>
              </div>
            </div>
            <div class="amount-summary">
              <span>商品金额 ¥{{ money(detail.goodsAmount) }}</span>
              <span>运费 ¥{{ money(detail.freightAmount) }}</span>
              <strong>实付金额 ¥{{ money(detail.totalAmount) }}</strong>
            </div>
          </section>

          <section class="detail-section">
            <h3>支付信息</h3>
            <div class="desc-grid">
              <div class="desc-item"><span class="desc-label">支付方式</span><span class="desc-value">{{ detail.payMethod }}</span></div>
              <div class="desc-item"><span class="desc-label">支付状态</span><span class="desc-value">{{ detail.paidAt ? '已支付' : '未支付' }}</span></div>
              <div class="desc-item"><span class="desc-label">支付时间</span><span class="desc-value">{{ formatDateTime(detail.paidAt) }}</span></div>
            </div>
          </section>

          <section v-if="detail.cancelReason" class="detail-section">
            <h3>取消信息</h3>
            <div class="notice-box"><strong>取消原因</strong><span>{{ detail.cancelReason }}</span><small>{{ formatDateTime(detail.cancelledAt) }}</small></div>
          </section>

          <section class="detail-section">
            <h3>订单日志</h3>
            <div v-if="detailLoading" class="inline-loading"><span class="spinner"></span>正在加载日志</div>
            <p v-else-if="detailError" class="fs-12 text-red">{{ detailError }}</p>
            <div v-else-if="detailLogs.length" class="log-list">
              <div v-for="log in detailLogs" :key="log.id" class="log-item">
                <div><strong>{{ log.action }}</strong><span>{{ formatDateTime(log.createdAt) }} · {{ log.operator }}</span></div>
                <span class="log-status">{{ log.beforeStatus || '-' }} → {{ log.afterStatus || '-' }}</span>
                <p>{{ log.reason || '无补充说明' }}</p>
              </div>
            </div>
            <div v-else class="empty-log">暂无交易日志</div>
          </section>
        </div>

        <div v-else-if="detailTab === '支付流水'" class="detail-panel">
          <section class="detail-section">
            <p class="section-tip">同一订单可多次发起支付，每次发起都会生成一条流水记录，仅「支付成功」的流水计入实付金额。</p>
            <div v-if="detailPayments.length" class="pay-table">
              <div class="pay-row pay-head">
                <span>流水号</span>
                <span>支付方式</span>
                <span class="align-right">支付金额</span>
                <span>支付状态</span>
                <span>发起时间</span>
                <span>完成时间</span>
                <span>说明</span>
              </div>
              <div v-for="pay in detailPayments" :key="pay.id" class="pay-row">
                <span class="mono">{{ pay.id }}</span>
                <span>{{ pay.payChannel }}</span>
                <span class="align-right pay-amount">¥{{ money(pay.amount) }}</span>
                <span><StatusTag :status="pay.status" /></span>
                <span class="pay-time">{{ formatDateTime(pay.requestedAt) }}</span>
                <span class="pay-time">{{ formatDateTime(pay.finishedAt) }}</span>
                <span class="pay-reason">{{ pay.reason }}</span>
              </div>
            </div>
            <div v-else class="empty-log">该订单暂无支付流水</div>
          </section>
        </div>

        <div v-else-if="detailTab === '购买人信息'" class="detail-panel">
          <section class="detail-section">
            <div class="desc-grid">
              <div class="desc-item"><span class="desc-label">会员 ID</span><span class="desc-value mono">{{ detail.memberId || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">用户</span><span class="desc-value">{{ detail.userName }}</span></div>
              <div class="desc-item"><span class="desc-label">手机号</span><span class="desc-value">{{ detail.phone }}</span></div>
              <div class="desc-item"><span class="desc-label">收货人</span><span class="desc-value">{{ detail.receiver }}</span></div>
              <div class="desc-item desc-wide"><span class="desc-label">收货地址</span><span class="desc-value">{{ detail.address }}</span></div>
              <div class="desc-item desc-wide"><span class="desc-label">用户备注</span><span class="desc-value">{{ detail.remark || '无' }}</span></div>
              <div class="desc-item desc-wide"><span class="desc-label">内部备注</span><span class="desc-value">{{ detail.internalRemark || '无' }}</span></div>
            </div>
          </section>
        </div>

        <div v-else-if="detailTab === '物流信息'" class="detail-panel">
          <section class="detail-section">
            <div v-if="detail.logistics" class="desc-grid">
              <div class="desc-item"><span class="desc-label">物流状态</span><span class="desc-value">已发货</span></div>
              <div class="desc-item"><span class="desc-label">物流公司</span><span class="desc-value">{{ detail.logistics.carrier }}</span></div>
              <div class="desc-item"><span class="desc-label">物流单号</span><span class="desc-value mono">{{ detail.logistics.trackingNo }}</span></div>
              <div class="desc-item"><span class="desc-label">发货时间</span><span class="desc-value">{{ formatDateTime(detail.logistics.shippedAt) }}</span></div>
            </div>
            <div v-else class="empty-log">订单尚未发货，暂无物流信息</div>
          </section>

          <section v-if="detail.logistics" class="detail-section">
            <h3>物流轨迹</h3>
            <div v-if="detailTracks.length" class="timeline">
              <div v-for="node in detailTracks" :key="node.id" class="timeline-item">
                <span class="dot"></span>
                <div class="timeline-body">
                  <div><strong>{{ node.status }}</strong><span>{{ formatDateTime(node.occurredAt) }}</span></div>
                  <p>{{ node.description }}</p>
                </div>
              </div>
            </div>
            <div v-else class="timeline-empty">承运商暂未回传轨迹，暂无轨迹节点</div>
          </section>
        </div>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="actionVisible"
      :title="actionTitle"
      width="600px"
      :confirm-loading="saving"
      :confirm-text="actionConfirmText"
      @confirm="submitAction"
    >
      <div v-if="actionTarget" class="form-stack">
        <div class="target-card">
          <div><strong>{{ actionTarget.id }}</strong><span>{{ actionTarget.userName }} · {{ actionTarget.phone }}</span></div>
          <div class="target-amount"><StatusTag :status="actionTarget.status" /><strong>¥{{ money(actionTarget.totalAmount) }}</strong></div>
        </div>
        <div v-if="actionType === 'remark'" class="form-item">
          <label class="form-label">内部备注</label>
          <textarea v-model="actionForm.internalRemark" class="form-control" rows="5" placeholder="仅内部工作人员可见，可留空以清空备注"></textarea>
        </div>
        <p v-if="actionError" class="fs-12 text-red">{{ actionError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { Pencil } from 'lucide-vue-next'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { addTradeLog, mock, paginateRows } from '../mock.js'
import { loadDictOptions } from '../dicts.js'
import { lockInventoryForOrder, shipSalesOrder } from '../inventory-store.js'
import { useAuth } from '../../../framework/permission/auth.js'

const route = useRoute()
const { state: authState } = useAuth()
const listRef = ref(null)
const statusTabs = ['全部', '待支付', '待发货', '待收货', '已完成', '已取消']
const activeTab = ref('全部')
const counts = reactive({})
const payMethodOptions = ref([])
let latestFilters = {}

/** 模拟支付 → 锁库存 → 状态变待发货（真实场景由支付回调触发） */
async function simulatePay(row) {
  const now = new Date().toISOString()
  try {
    const locked = await lockInventoryForOrder(row)
    await mock.update('salesOrders', row.id, { status: '待发货', paidAt: now })
    await addTradeLog({ bizType: '销售订单', bizId: row.id, action: '支付成功', detail: `客户 ${row.userName} 支付 ¥${money(row.totalAmount)}，锁定 ${locked.lockCount || 0} 条批次库存`, operator: authState.user.name })
    showToast(`订单 ${row.id} 已支付，系统自动锁定库存`)
    await refreshPage()
  } catch (error) {
    showToast(error.message || '支付失败')
  }
}

/** 确认发货 → shipSalesOrder 自动生成销售出库单 → 状态变已发货 */
async function simulateShip(row) {
  try {
    const res = await shipSalesOrder(row, { operatorName: authState.user.name })
    await mock.update('salesOrders', row.id, {
      status: '已发货',
      logistics: { carrier: '安盛华配送', trackingNo: `AS${Date.now()}` },
    })
    await addTradeLog({ bizType: '销售订单', bizId: row.id, action: '确认发货', detail: `系统自动生成销售出库单 ${res.docNo}，批次库存已扣减`, operator: authState.user.name })
    showToast(`订单 ${row.id} 已发货，销售出库单 ${res.docNo} 已自动生成`)
    await refreshPage()
  } catch (error) {
    showToast(error.message || '发货失败')
  }
}

const fields = computed(() => [
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'status', label: '订单状态', type: 'select', options: statusTabs.slice(1).map((value) => ({ label: value, value })) },
  { key: 'payMethod', label: '支付方式', type: 'select', options: payMethodOptions.value },
  { key: 'createdAt', label: '下单时间', type: 'dateRange', width: 330 },
  { key: 'minAmount', label: '最低金额', type: 'number', placeholder: '请输入最低金额' },
  { key: 'maxAmount', label: '最高金额', type: 'number', placeholder: '请输入最高金额' },
])
const columns = [
  { key: 'id', label: '订单信息', width: 230 },
  { key: 'items', label: '商品信息', minWidth: 240 },
  { key: 'user', label: '购买人信息', width: 120 },
  { key: 'payMethod', label: '支付信息', width: 200 },
  { key: 'logistics', label: '物流信息', width: 200 },
  { key: 'status', label: '订单状态', width: 100 },
  { key: 'actions', label: '操作', width: 220, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 20, ...filters } = params
  latestFilters = { ...filters }
  activeTab.value = filters.status || '全部'
  const result = await mock.query('salesOrders', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'createdAt', order: 'desc' },
  })
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
    if (filters.status && row.status !== filters.status) return false
    if (filters.payMethod && row.payMethod !== filters.payMethod) return false
    if (kwOrderNo && !String(row.id ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    if (filters.minAmount !== '' && filters.minAmount !== undefined && Number.isFinite(Number(filters.minAmount)) && Number(row.totalAmount) < Number(filters.minAmount)) return false
    if (filters.maxAmount !== '' && filters.maxAmount !== undefined && Number.isFinite(Number(filters.maxAmount)) && Number(row.totalAmount) > Number(filters.maxAmount)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('salesOrders', { page: 1, pageSize: 10000 })
    const next = { 全部: result.total }
    for (const status of statusTabs.slice(1)) next[status] = result.list.filter((row) => row.status === status).length
    Object.assign(counts, next)
  } catch (error) {
    console.error('[SaleOrderList] 状态统计加载失败', error)
    showToast('订单状态数量加载失败，请重试')
  }
}
async function refreshPage() {
  try {
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[SaleOrderList] 刷新失败', error)
    showToast('订单刷新失败，请重试')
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
    console.error('[SaleOrderList] 状态筛选失败', error)
    showToast('订单筛选失败，请重试')
  }
}

const detailVisible = ref(false)
const detail = ref(null)
const detailTabs = ['订单信息', '支付流水', '物流信息', '购买人信息']
const detailTab = ref('订单信息')
const detailPanelRef = ref(null)

/** 切换页签时把弹层内容区滚回顶部，避免沿用上一页签的滚动位置 */
function selectDetailTab(tab) {
  if (detailTab.value === tab) return
  detailTab.value = tab
  const scroller = detailPanelRef.value?.closest('.modal-body')
  if (scroller) scroller.scrollTop = 0
}
const detailLogs = ref([])
const detailPayments = ref([])
const detailTracks = ref([])
const detailLoading = ref(false)
const detailError = ref('')
let detailRequestId = 0
async function openDetail(row) {
  const requestId = ++detailRequestId
  detail.value = row
  detailTab.value = '订单信息'
  detailLogs.value = []
  detailPayments.value = []
  detailTracks.value = []
  detailError.value = ''
  detailLoading.value = true
  detailVisible.value = true
  try {
    const trackingNo = row.logistics?.trackingNo
    const [current, logs, payments, tracks] = await Promise.all([
      mock.get('salesOrders', row.id),
      mock.query('tradeLogs', { page: 1, pageSize: 1000, bizType: '销售订单', bizId: row.id, sorter: { field: 'createdAt', order: 'asc' } }),
      mock.query('salePayments', { page: 1, pageSize: 1000, orderId: row.id, sorter: { field: 'requestedAt', order: 'desc' } }),
      trackingNo
        ? mock.query('trackingEvents', { page: 1, pageSize: 1000, trackingNo, sorter: { field: 'occurredAt', order: 'desc' } })
        : Promise.resolve({ list: [] }),
    ])
    if (requestId !== detailRequestId) return
    detail.value = current
    detailLogs.value = logs.list
    detailPayments.value = payments.list
    detailTracks.value = tracks.list
  } catch (error) {
    console.error('[SaleOrderList] 详情加载失败', error)
    if (requestId === detailRequestId) detailError.value = error.message || '订单详情加载失败，请重试'
  } finally {
    if (requestId === detailRequestId) detailLoading.value = false
  }
}

const actionVisible = ref(false)
const actionType = ref('remark')
const actionTarget = ref(null)
const actionError = ref('')
const saving = ref(false)
const actionForm = reactive({ internalRemark: '' })
const actionTitle = computed(() => '编辑内部备注')
const actionConfirmText = computed(() => '保存备注')
function openAction(type, row) {
  actionType.value = type
  actionTarget.value = row
  actionForm.internalRemark = row.internalRemark || ''
  actionError.value = ''
  actionVisible.value = true
}

async function submitAction() {
  actionError.value = ''
  saving.value = true
  try {
    const current = await mock.get('salesOrders', actionTarget.value.id)
    const internalRemark = actionForm.internalRemark.trim()
    await Promise.all([
      mock.update('salesOrders', current.id, { internalRemark }),
      addTradeLog({ bizType: '销售订单', bizId: current.id, action: '编辑内部备注', beforeStatus: current.status, afterStatus: current.status, reason: internalRemark ? `内部备注：${internalRemark}` : '清空内部备注' }),
    ])
    actionVisible.value = false
    showToast('内部备注已保存')
    await refreshPage()
  } catch (error) {
    console.error('[SaleOrderList] 订单操作失败', error)
    actionError.value = error.message || '订单操作失败，请重试'
  } finally {
    saving.value = false
  }
}

function openOrderFromRoute() {
  const query = route.query.orderId
  const orderId = Array.isArray(query) ? query[0] : query
  if (orderId) return openDetail({ id: orderId })
  return null
}

let firstActivation = true
onDeactivated(() => {
  detailVisible.value = false
  actionVisible.value = false
})
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  refreshPage()
  openOrderFromRoute()
})
onMounted(() => {
  loadDictOptions('dict.pay_method').then((options) => { payMethodOptions.value = options })
  loadCounts()
  openOrderFromRoute()
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.info-cell { display: flex; flex-direction: column; gap: 4px; }
.info-line { display: flex; align-items: baseline; gap: 8px; font-size: var(--fs-12); line-height: 1.6; }
.info-label { flex: 0 0 52px; color: var(--text-muted); }
.info-line > span:last-child, .info-line > strong { color: var(--text-secondary); }
.info-mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.remark-line { align-items: center; }
.remark-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.remark-btn { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; padding: 2px; border: none; border-radius: var(--radius-sm); background: transparent; color: var(--text-muted); cursor: pointer; }
.remark-btn:hover { color: var(--color-primary); background: var(--color-primary-soft); }
.remark-icon { width: 13px; height: 13px; }
.product-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.product-thumb { flex: 0 0 42px; width: 42px; height: 42px; object-fit: cover; border-radius: var(--radius-md); background: var(--bg-muted); }
.goods-name { max-width: 230px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.goods-sku { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.price-text { font-variant-numeric: tabular-nums; }
.status-cell { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-xs); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.detail-tabs { margin-bottom: 0; overflow-x: auto; }
.detail-tabs .tabs-item { flex: 0 0 auto; white-space: nowrap; }
.detail-panel { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.goods-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.goods-detail-row { display: grid; grid-template-columns: 48px minmax(180px, 1fr) auto auto; align-items: center; gap: var(--space-md); padding: var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); font-size: var(--fs-13); }
.goods-detail-row img { width: 48px; height: 48px; object-fit: cover; border-radius: var(--radius-sm); }
.goods-detail-info { display: flex; flex-direction: column; gap: var(--space-xs); }
.goods-detail-info span { color: var(--text-muted); font-size: var(--fs-12); }
.amount-summary { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: var(--space-lg); margin-top: var(--space-md); font-size: var(--fs-13); }
.amount-summary strong { color: var(--color-danger); }
.desc-wide { grid-column: 1 / -1; }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box small { color: var(--text-muted); }
.log-list { display: flex; flex-direction: column; }
.log-item { display: block; position: relative; padding: 0 0 var(--space-xl) var(--space-lg); border-left: 1px solid var(--border-color); border-bottom: none; }
.log-item:last-child { padding-bottom: 0; border-left-color: transparent; }
.log-item::before { content: ''; position: absolute; top: 5px; left: -4px; width: 7px; height: 7px; border-radius: var(--radius-full); background: var(--color-primary); }
.log-item > div { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-lg); }
.log-item > div strong { font-size: var(--fs-13); font-weight: 600; }
.log-item > div span { flex: 0 0 auto; color: var(--text-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; white-space: nowrap; }
.log-item p { margin: var(--space-sm) 0 0; color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.log-status { display: inline-flex; margin-top: var(--space-sm); padding: 2px 8px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.6; white-space: nowrap; }
.section-tip { margin: 0 0 var(--space-md); color: var(--text-muted); font-size: var(--fs-12); line-height: 1.7; }
.pay-table { display: flex; flex-direction: column; border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; }
.pay-row { display: grid; grid-template-columns: 122px 82px 94px 76px 132px 132px minmax(110px, 1fr); align-items: center; gap: 12px; padding: 14px 16px; font-size: var(--fs-13); }
.pay-row + .pay-row { border-top: 1px solid var(--border-lighter); }
.pay-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.pay-amount { font-variant-numeric: tabular-nums; font-weight: 600; }
.pay-time { color: var(--text-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.pay-reason { color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.6; }
.inline-loading { display: flex; align-items: center; justify-content: center; gap: var(--space-sm); padding: var(--space-lg); color: var(--text-muted); font-size: var(--fs-13); }
.empty-log { padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-muted); text-align: center; font-size: var(--fs-13); }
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
.target-card { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div:first-child, .target-amount { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.target-amount { align-items: flex-end; }
.target-amount strong { color: var(--text-main); font-size: var(--fs-16); }
@media (max-width: 720px) { .goods-detail-row { grid-template-columns: 42px minmax(140px, 1fr); } .goods-detail-row > span, .goods-detail-row > strong { grid-column: 2; } .desc-wide { grid-column: auto; } }
</style>
