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
      :primary-count="3"
    >
      <template #cell-id="{ row }">
        <div class="order-number">
          <strong>{{ row.id }}</strong>
          <span v-if="row.abnormal" class="text-red">异常订单</span>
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
        <div class="goods-cell"><span>{{ row.userName }}</span><span class="goods-sku">{{ maskPhone(row.phone) }}</span></div>
      </template>
      <template #cell-totalAmount="{ value }"><strong class="price-text">¥{{ money(value) }}</strong></template>
      <template #cell-payMethod="{ row }">
        <div class="goods-cell"><span>{{ row.payMethod }}</span><span v-if="row.paidAt" class="goods-sku">已支付</span></div>
      </template>
      <template #cell-status="{ row }">
        <div class="status-cell"><StatusTag :status="row.status" /><StatusTag v-if="row.abnormal" status="异常" /></div>
      </template>
      <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status === '待付款'" class="btn btn-text" type="button" @click="openAction('paid', row)">标记已收款</button>
          <button v-if="row.status === '待付款'" class="btn btn-text danger" type="button" @click="openAction('cancel', row)">取消</button>
          <button class="btn btn-text" type="button" @click="openAction('remark', row)">备注</button>
          <button class="btn btn-text" :class="{ danger: row.abnormal }" type="button" @click="openAction('abnormal', row)">{{ row.abnormal ? '解除异常' : '标记异常' }}</button>
          <button v-if="row.status === '售后中'" class="btn btn-text" type="button" @click="goAftersale(row)">售后</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="销售订单详情" width="920px" :show-footer="false">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>下单于 {{ formatDateTime(detail.createdAt) }}</span></div>
          <div class="status-cell"><StatusTag :status="detail.status" /><StatusTag v-if="detail.abnormal" status="异常" /></div>
        </div>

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
          <h3>客户与收货信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">用户</span><span class="desc-value">{{ detail.userName }} · {{ maskPhone(detail.phone) }}</span></div>
            <div class="desc-item"><span class="desc-label">收货人</span><span class="desc-value">{{ detail.receiver }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">收货地址</span><span class="desc-value">{{ detail.address }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">用户备注</span><span class="desc-value">{{ detail.remark || '无' }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">内部备注</span><span class="desc-value">{{ detail.internalRemark || '无' }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>支付与物流快照</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">支付方式</span><span class="desc-value">{{ detail.payMethod }}</span></div>
            <div class="desc-item"><span class="desc-label">支付时间</span><span class="desc-value">{{ formatDateTime(detail.paidAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">物流公司</span><span class="desc-value">{{ detail.logistics?.carrier || '暂未发货' }}</span></div>
            <div class="desc-item"><span class="desc-label">物流单号</span><span class="desc-value">{{ detail.logistics?.trackingNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">发货时间</span><span class="desc-value">{{ formatDateTime(detail.logistics?.shippedAt) }}</span></div>
          </div>
        </section>

        <section v-if="detail.abnormal || detail.cancelReason" class="detail-section">
          <h3>异常与取消信息</h3>
          <div v-if="detail.abnormal" class="notice-box danger"><strong>异常原因</strong><span>{{ detail.abnormalReason }}</span></div>
          <div v-if="detail.cancelReason" class="notice-box"><strong>取消原因</strong><span>{{ detail.cancelReason }}</span><small>{{ formatDateTime(detail.cancelledAt) }}</small></div>
        </section>

        <section class="detail-section">
          <h3>交易日志</h3>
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
          <div><strong>{{ actionTarget.id }}</strong><span>{{ actionTarget.userName }} · {{ maskPhone(actionTarget.phone) }}</span></div>
          <div class="target-amount"><StatusTag :status="actionTarget.status" /><strong>¥{{ money(actionTarget.totalAmount) }}</strong></div>
        </div>
        <div v-if="actionType === 'paid'" class="notice-box">
          <span>确认已将订单标记为已收款并转为待发货，仅补录支付时间与交易日志，不生成财务流水。</span>
        </div>
        <div v-if="actionType === 'cancel'" class="notice-box danger">
          <span>取消后将按每个商品明细回补锁定库存，并同步商品、规格库存与库存流水。</span>
        </div>
        <div v-if="actionType === 'cancel' || actionType === 'abnormal'" class="form-item">
          <label class="form-label"><span class="required">*</span>{{ actionType === 'cancel' ? '取消原因' : actionTarget.abnormal ? '解除异常原因' : '异常原因' }}</label>
          <textarea v-model="actionForm.reason" class="form-control" rows="4" :placeholder="actionType === 'cancel' ? '请填写取消订单的具体原因' : '请填写处理原因，将写入交易日志'"></textarea>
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
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { addTradeLog, mock, paginateRows, summarizeProduct } from '../mock.js'

const route = useRoute()
const router = useRouter()
const listRef = ref(null)
const statusTabs = ['全部', '待付款', '待发货', '待收货', '已完成', '售后中', '已取消']
const activeTab = ref('全部')
const counts = reactive({})
let latestFilters = {}

const fields = [
  { key: 'keyword', label: '关键词', placeholder: '订单号 / 手机号' },
  { key: 'status', label: '订单状态', type: 'select', options: statusTabs.slice(1).map((value) => ({ label: value, value })) },
  { key: 'payMethod', label: '支付方式', type: 'select', options: ['微信支付', '支付宝', '银行转账'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '下单时间', type: 'dateRange', width: 330 },
  { key: 'minAmount', label: '最低金额', type: 'number', placeholder: '请输入最低金额' },
  { key: 'maxAmount', label: '最高金额', type: 'number', placeholder: '请输入最高金额' },
]
const columns = [
  { key: 'id', label: '订单号', width: 165 },
  { key: 'items', label: '商品快照', minWidth: 280 },
  { key: 'user', label: '用户', width: 135 },
  { key: 'totalAmount', label: '订单金额', width: 120, align: 'right' },
  { key: 'payMethod', label: '支付', width: 100 },
  { key: 'status', label: '状态', width: 105 },
  { key: 'createdAt', label: '下单时间', width: 150 },
  { key: 'actions', label: '操作', width: 370, align: 'right' },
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
  const result = await mock.query('salesOrders', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'createdAt', order: 'desc' },
  })
  const keyword = String(filters.keyword || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
    if (filters.status && row.status !== filters.status) return false
    if (filters.payMethod && row.payMethod !== filters.payMethod) return false
    if (keyword && !`${row.id} ${row.phone}`.toLowerCase().includes(keyword)) return false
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
const detailLogs = ref([])
const detailLoading = ref(false)
const detailError = ref('')
let detailRequestId = 0
async function openDetail(row) {
  const requestId = ++detailRequestId
  detail.value = row
  detailLogs.value = []
  detailError.value = ''
  detailLoading.value = true
  detailVisible.value = true
  try {
    const [current, logs] = await Promise.all([
      mock.get('salesOrders', row.id),
      mock.query('tradeLogs', { page: 1, pageSize: 1000, bizType: '销售订单', bizId: row.id, sorter: { field: 'createdAt', order: 'desc' } }),
    ])
    if (requestId !== detailRequestId) return
    detail.value = current
    detailLogs.value = logs.list
  } catch (error) {
    console.error('[SaleOrderList] 详情加载失败', error)
    if (requestId === detailRequestId) detailError.value = error.message || '订单详情加载失败，请重试'
  } finally {
    if (requestId === detailRequestId) detailLoading.value = false
  }
}

const actionVisible = ref(false)
const actionType = ref('paid')
const actionTarget = ref(null)
const actionError = ref('')
const saving = ref(false)
const actionForm = reactive({ reason: '', internalRemark: '' })
const actionTitle = computed(() => {
  if (actionType.value === 'paid') return '标记已收款'
  if (actionType.value === 'cancel') return '取消销售订单'
  if (actionType.value === 'remark') return '编辑内部备注'
  return actionTarget.value?.abnormal ? '解除订单异常' : '标记订单异常'
})
const actionConfirmText = computed(() => {
  if (actionType.value === 'paid') return '确认已收款'
  if (actionType.value === 'cancel') return '确认取消'
  if (actionType.value === 'remark') return '保存备注'
  return actionTarget.value?.abnormal ? '确认解除' : '确认标记'
})
function openAction(type, row) {
  actionType.value = type
  actionTarget.value = row
  actionForm.reason = ''
  actionForm.internalRemark = row.internalRemark || ''
  actionError.value = ''
  actionVisible.value = true
}

async function restoreOrderStock(order, reason, now) {
  for (const [index, item] of order.items.entries()) {
    const variant = await mock.get('productVariants', item.variantId)
    const product = await mock.get('products', item.productId)
    const beforeStock = Number(variant.stock || 0)
    const quantity = Number(item.quantity || 0)
    const afterStock = beforeStock + quantity
    const variants = product.variants.map((entry) => entry.id === item.variantId ? { ...entry, stock: afterStock, updatedAt: now } : entry)
    const nextProduct = summarizeProduct({ ...product, updatedAt: now }, variants)
    await Promise.all([
      mock.update('productVariants', item.variantId, { stock: afterStock, updatedAt: now }),
      mock.update('products', product.id, nextProduct),
      mock.create('stockRecords', {
        id: `STK${Date.now()}${index}${Math.floor(Math.random() * 1000)}`,
        variantId: item.variantId,
        productName: item.productName,
        variantLabel: item.variantLabel,
        changeType: '取消回补',
        beforeStock,
        changeQuantity: quantity,
        afterStock,
        reason: `订单 ${order.id} 取消：${reason}`,
        operator: '系统管理员',
        createdAt: now,
      }),
    ])
  }
}

async function submitAction() {
  actionError.value = ''
  const reason = actionForm.reason.trim()
  if ((actionType.value === 'cancel' || actionType.value === 'abnormal') && !reason) {
    actionError.value = actionType.value === 'cancel' ? '请填写取消原因' : '请填写异常处理原因'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('salesOrders', actionTarget.value.id)
    const now = new Date().toISOString()
    let message = '订单信息已更新'
    if (actionType.value === 'paid') {
      if (current.status !== '待付款') throw new Error('订单状态已变化，仅待付款订单可标记已收款')
      if (current.memberId) {
        const member = await mock.get('members', current.memberId)
        if (member.accountStatus === 'frozen') throw new Error('会员已冻结，该待付款订单保留但禁止支付')
        if (member.accountStatus === 'cancelled') throw new Error('会员已注销，该待付款订单禁止支付')
      }
      await Promise.all([
        mock.update('salesOrders', current.id, { status: '待发货', paidAt: now }),
        addTradeLog({ bizType: '销售订单', bizId: current.id, action: '标记已收款', beforeStatus: '待付款', afterStatus: '待发货', reason: '人工确认收款，仅更新订单状态，不生成财务流水' }),
      ])
      message = '订单已标记为已收款，状态转为待发货'
    } else if (actionType.value === 'cancel') {
      if (current.status !== '待付款') throw new Error('订单状态已变化，仅待付款订单可取消')
      await restoreOrderStock(current, reason, now)
      await Promise.all([
        mock.update('salesOrders', current.id, { status: '已取消', cancelReason: reason, cancelledAt: now }),
        addTradeLog({ bizType: '销售订单', bizId: current.id, action: '取消订单并回补库存', beforeStatus: '待付款', afterStatus: '已取消', reason }),
      ])
      message = '订单已取消，锁定库存已回补'
    } else if (actionType.value === 'remark') {
      const internalRemark = actionForm.internalRemark.trim()
      await Promise.all([
        mock.update('salesOrders', current.id, { internalRemark }),
        addTradeLog({ bizType: '销售订单', bizId: current.id, action: '编辑内部备注', beforeStatus: current.status, afterStatus: current.status, reason: internalRemark ? `内部备注：${internalRemark}` : '清空内部备注' }),
      ])
      message = '内部备注已保存'
    } else {
      const abnormal = !current.abnormal
      await Promise.all([
        mock.update('salesOrders', current.id, { abnormal, abnormalReason: abnormal ? reason : '' }),
        addTradeLog({ bizType: '销售订单', bizId: current.id, action: abnormal ? '标记订单异常' : '解除订单异常', beforeStatus: current.status, afterStatus: current.status, reason }),
      ])
      message = abnormal ? '订单已标记为异常' : '订单异常已解除'
    }
    actionVisible.value = false
    showToast(message)
    await refreshPage()
  } catch (error) {
    console.error('[SaleOrderList] 订单操作失败', error)
    actionError.value = error.message || '订单操作失败，请重试'
  } finally {
    saving.value = false
  }
}

async function goAftersale(row) {
  try {
    await router.push({ path: '/admin/sale-aftersale', query: { orderId: row.id } })
  } catch (error) {
    console.error('[SaleOrderList] 售后页面跳转失败', error)
    showToast('售后页面跳转失败，请重试')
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
  loadCounts()
  openOrderFromRoute()
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.order-number { display: flex; flex-direction: column; gap: var(--space-xs); font-family: var(--font-mono); font-size: var(--fs-12); }
.product-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.product-thumb { flex: 0 0 42px; width: 42px; height: 42px; object-fit: cover; border-radius: var(--radius-md); background: var(--bg-muted); }
.goods-name { max-width: 230px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.goods-sku { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.price-text { font-variant-numeric: tabular-nums; }
.status-cell { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-xs); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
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
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.notice-box small { color: var(--text-muted); }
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
.target-card > div:first-child, .target-amount { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.target-amount { align-items: flex-end; }
.target-amount strong { color: var(--text-main); font-size: var(--fs-16); }
@media (max-width: 720px) { .goods-detail-row { grid-template-columns: 42px minmax(140px, 1fr); } .goods-detail-row > span, .goods-detail-row > strong { grid-column: 2; } .desc-wide { grid-column: auto; } }
</style>
