<template>
  <div>
    <ListPage
      ref="listRef"
      title="待发货"
      description="处理已付款待发货订单，登记承运商与运单号"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      selectable
      empty-text="暂无待发货订单"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('待发货订单')">导出 Excel</button>
    </template>
      <template #batch="{ rows, clear }">
        <button v-permission="'logistics:ship'" class="btn btn-sm btn-primary" type="button" @click="openShip(rows, clear)">批量发货（{{ rows.length }}）</button>
      </template>
      <template #cell-id="{ row }">
        <div class="order-number"><strong>{{ row.id }}</strong></div>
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
      <template #cell-receiver="{ row }">
        <div class="goods-cell"><span>{{ row.receiver }}</span><span class="goods-sku">{{ row.phone }}</span></div>
      </template>
      <template #cell-totalAmount="{ value }"><strong class="price-text">¥{{ money(value) }}</strong></template>
      <template #cell-paidAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-permission="'logistics:ship'" class="btn btn-text primary" type="button" @click="openShip([row])">发货</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="待发货订单详情" width="880px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>付款于 {{ formatDateTime(detail.paidAt) }}</span></div>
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
        </section>

        <section class="detail-section">
          <h3>收货信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">用户</span><span class="desc-value">{{ detail.userName }} · {{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">收货人</span><span class="desc-value">{{ detail.receiver }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">收货地址</span><span class="desc-value">{{ detail.address }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">用户备注</span><span class="desc-value">{{ detail.remark || '无' }}</span></div>
          </div>
        </section>

        <section v-if="detail.abnormal" class="detail-section">
          <h3>异常信息</h3>
          <div class="notice-box danger"><strong>异常原因</strong><span>{{ detail.abnormalReason }}</span></div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="shipVisible"
      :title="shipTargets.length > 1 ? `批量发货（${shipTargets.length} 单）` : '订单发货'"
      width="620px"
      :confirm-loading="saving"
      :confirm-text="shipTargets.length > 1 ? '确认批量发货' : '确认发货'"
      @confirm="submitShip"
    >
      <div class="form-stack">
        <div v-if="shipTargets.length === 1" class="target-card">
          <div><strong>{{ shipTargets[0].id }}</strong><span>{{ shipTargets[0].receiver }} · {{ shipTargets[0].phone }}</span></div>
          <div class="target-amount"><StatusTag :status="shipTargets[0].status" /><strong>¥{{ money(shipTargets[0].totalAmount) }}</strong></div>
        </div>
        <div v-else class="notice-box">
          <span>已选择 {{ shipTargets.length }} 个订单，将使用同一承运商批量发货，并按规则自动生成运单号。</span>
        </div>

        <div class="form-item">
          <label class="form-label"><span class="required">*</span>承运商</label>
          <ProSelect v-model="shipForm.carrier" class="form-control">
            <option v-for="carrier in carriers" :key="carrier" :value="carrier">{{ carrier }}</option>
          </ProSelect>
        </div>
        <div v-if="shipTargets.length === 1" class="form-item">
          <label class="form-label"><span class="required">*</span>运单号</label>
          <input v-model="shipForm.trackingNo" class="form-control" type="text" placeholder="请输入承运商运单号" />
        </div>
        <div v-else class="form-item">
          <label class="form-label">运单号</label>
          <input class="form-control" type="text" :value="batchTrackingPreview" disabled />
          <p class="form-tip">批量发货按「承运商前缀 + 时间戳 + 序号」生成，可在发货记录中查看。</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>预计送达</label>
          <input v-model="shipForm.expectedAt" class="form-control" type="date" />
        </div>
        <div class="form-item">
          <label class="form-label">发货备注</label>
          <textarea v-model="shipForm.remark" class="form-control" rows="3" placeholder="选填，将写入发货记录与订单日志"></textarea>
        </div>
        <p v-if="shipError" class="fs-12 text-red">{{ shipError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { addTradeLog, mock, paginateRows } from '../mock.js'
import { loadDictOptions } from '../dicts.js'
import { exportExcel } from '../../../framework/utils/export.js'

const carriers = ['顺丰速运', '京东物流', '中国邮政']
const carrierPrefix = { 顺丰速运: 'SF', 京东物流: 'JD', 中国邮政: 'EMS' }
const payMethodOptions = ref([])
const listRef = ref(null)

const fields = computed(() => [
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'kwReceiver', label: '收货人', placeholder: '请输入收货人' },
  { key: 'payMethod', label: '支付方式', type: 'select', options: payMethodOptions.value },
  { key: 'createdAt', label: '下单时间', type: 'dateRange', width: 320 },
  { key: 'abnormal', label: '异常订单', type: 'select', options: [{ label: '仅看异常订单', value: '1' }] },
])
const columns = [
  { key: 'id', label: '订单号', width: 165 },
  { key: 'items', label: '商品快照', minWidth: 260 },
  { key: 'receiver', label: '收货人', width: 130 },
  { key: 'totalAmount', label: '订单金额', width: 120, align: 'right' },
  { key: 'paidAt', label: '付款时间', width: 150 },
  { key: 'actions', label: '操作', width: 130, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
function defaultExpectedAt() {
  return new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}
function makeTrackingNo(carrier, index) {
  return `${carrierPrefix[carrier] || 'SF'}${String(Date.now()).slice(-10)}${String(index + 1).padStart(2, '0')}`
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('salesOrders', {
    page: 1,
    pageSize: 10000,
    status: '待发货',
    sorter: { field: 'createdAt', order: 'asc' },
  })
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const kwReceiver = String(filters.kwReceiver || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.payMethod && row.payMethod !== filters.payMethod) return false
    if (filters.abnormal === '1' && !row.abnormal) return false
    if (kwOrderNo && !String(row.id ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (kwReceiver && !String(row.receiver ?? '').toLowerCase().includes(kwReceiver)) return false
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

const shipVisible = ref(false)
const shipTargets = ref([])
const shipError = ref('')
const saving = ref(false)
const shipForm = reactive({ carrier: carriers[0], trackingNo: '', expectedAt: defaultExpectedAt(), remark: '' })
let shipClear = null
const batchTrackingPreview = computed(() => `${carrierPrefix[shipForm.carrier] || 'SF'}${String(Date.now()).slice(-10)}XX`)

function openShip(rows, clear = null) {
  const list = (Array.isArray(rows) ? rows : [rows]).filter(Boolean)
  if (!list.length) return
  shipTargets.value = list
  shipClear = clear
  shipForm.carrier = carriers[0]
  shipForm.trackingNo = ''
  shipForm.expectedAt = defaultExpectedAt()
  shipForm.remark = ''
  shipError.value = ''
  shipVisible.value = true
}

async function submitShip() {
  shipError.value = ''
  if (!shipForm.carrier) {
    shipError.value = '请选择承运商'
    return
  }
  if (shipTargets.value.length === 1 && !shipForm.trackingNo.trim()) {
    shipError.value = '请填写运单号'
    return
  }
  if (!shipForm.expectedAt) {
    shipError.value = '请选择预计送达日期'
    return
  }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const expectedAt = new Date(`${shipForm.expectedAt}T12:00:00`).toISOString()
    for (const [index, target] of shipTargets.value.entries()) {
      const order = await mock.get('salesOrders', target.id)
      if (order.status !== '待发货') throw new Error(`订单 ${order.id} 状态已变化，无法发货`)
      const trackingNo = shipTargets.value.length === 1 ? shipForm.trackingNo.trim() : makeTrackingNo(shipForm.carrier, index)
      const first = order.items[0]
      await Promise.all([
        mock.update('salesOrders', order.id, {
          status: '待收货',
          logistics: { carrier: shipForm.carrier, trackingNo, shippedAt: now, expectedAt },
        }),
        mock.create('deliveries', {
          id: `DL${Date.now()}${index}`,
          orderId: order.id,
          carrier: shipForm.carrier,
          trackingNo,
          receiver: order.receiver,
          phone: order.phone,
          address: order.address,
          itemSummary: `${first.productName} · ${first.variantLabel} × ${first.quantity}`,
          itemCount: order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
          totalAmount: order.totalAmount,
          status: '运输中',
          shippedAt: now,
          expectedAt,
          signedAt: '',
          signer: '',
          operator: '系统管理员',
          remark: shipForm.remark.trim(),
          abnormal: false,
          abnormalReason: '',
        }),
        mock.create('trackingEvents', {
          id: `TE${Date.now()}${index}1`,
          bizType: '销售发货',
          bizId: order.id,
          trackingNo,
          status: '已揽收',
          description: `快件已由${shipForm.carrier}接收，等待揽收扫描`,
          occurredAt: now,
        }),
        mock.create('trackingEvents', {
          id: `TE${Date.now()}${index}2`,
          bizType: '销售发货',
          bizId: order.id,
          trackingNo,
          status: '运输中',
          description: `快件已进入${shipForm.carrier}上海转运中心`,
          occurredAt: new Date(Date.now() + 60 * 1000).toISOString(),
        }),
        addTradeLog({
          bizType: '销售订单',
          bizId: order.id,
          action: '订单发货',
          beforeStatus: '待发货',
          afterStatus: '待收货',
          reason: `${shipForm.carrier} ${trackingNo}${shipForm.remark.trim() ? `：${shipForm.remark.trim()}` : ''}`,
        }),
      ])
    }
    shipVisible.value = false
    shipClear?.()
    showToast(shipTargets.value.length > 1 ? `已批量发货 ${shipTargets.value.length} 单` : '订单已发货，状态转为待收货')
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[DeliveryPending] 发货失败', error)
    shipError.value = error.message || '发货失败，请重试'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadDictOptions('dict.pay_method').then((options) => { payMethodOptions.value = options })
})
onActivated(() => {
  listRef.value?.refresh()
})
onDeactivated(() => {
  detailVisible.value = false
  shipVisible.value = false
})
</script>

<style scoped>
.order-number { display: flex; flex-direction: column; gap: var(--space-xs); font-family: var(--font-mono); font-size: var(--fs-12); }
.product-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.product-thumb { flex: 0 0 42px; width: 42px; height: 42px; object-fit: cover; border-radius: var(--radius-md); background: var(--bg-muted); }
.goods-name { max-width: 210px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.goods-sku { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.price-text { font-variant-numeric: tabular-nums; }
.status-cell { display: flex; align-items: center; gap: var(--space-xs); }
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
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.target-card { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.target-amount { align-items: flex-end; }
</style>
