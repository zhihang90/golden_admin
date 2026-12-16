<template>
  <div>
    <div class="tabs-bar status-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tabs-item"
        :class="{ active: activeTab === tab.value }"
        type="button"
        @click="changeTab(tab.value)"
      >
        {{ tab.label }}<span class="tab-count">{{ counts[tab.value] || 0 }}</span>
      </button>
    </div>

    <ListPage
      ref="listRef"
      title="退款流水"
      description="跟踪售后退款审核、支付方式退款进度与失败重试"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无退款流水"
    >
      <template #toolbar>
        <div class="summary-line">
          <span>当前 <strong>{{ summary.count }}</strong> 笔</span>
          <span>申请金额 <strong>¥{{ money(summary.apply) }}</strong></span>
          <span>已退款 <strong>¥{{ money(summary.refunded) }}</strong></span>
          <span>待处理 <strong class="text-red">{{ summary.pending }}</strong> 笔</span>
        </div>
      </template>
      <template #cell-id="{ row }">
        <div class="id-cell">
          <strong>{{ row.id }}</strong>
          <span>{{ row.orderId }}</span>
        </div>
      </template>
      <template #cell-userName="{ row }">
        <div class="id-cell"><span class="text-bold">{{ row.userName }}</span><span>{{ row.phone }}</span></div>
      </template>
      <template #cell-type="{ value }"><span class="tag tag-info">{{ value }}</span></template>
      <template #cell-amount="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ row }">
        <div class="status-cell">
          <StatusTag :status="row.status" />
          <span v-if="row.status === '已失败'" class="fail-flag">原路退回</span>
        </div>
      </template>
      <template #cell-applyAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status === '待处理'" class="btn btn-text" type="button" @click="openAction('approve', row)">审核通过</button>
          <button v-if="row.status === '待处理'" class="btn btn-text danger" type="button" @click="openAction('reject', row)">驳回</button>
          <button v-if="row.status === '处理中'" class="btn btn-text" type="button" @click="openAction('confirm', row)">确认退款</button>
          <button v-if="row.status === '已失败'" class="btn btn-text" type="button" @click="openAction('retry', row)">重试退款</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="退款流水详情" width="860px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong>{{ detail.id }}</strong>
            <span>订单 {{ detail.orderId }} · 申请于 {{ formatDateTime(detail.applyAt) }}</span>
          </div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>退款信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">退款金额</span><span class="desc-value amount">¥{{ money(detail.amount) }}</span></div>
            <div class="desc-item"><span class="desc-label">退款类型</span><span class="desc-value">{{ detail.type }}</span></div>
            <div class="desc-item"><span class="desc-label">原支付方式</span><span class="desc-value">{{ detail.channel }}</span></div>
            <div class="desc-item"><span class="desc-label">退款单号</span><span class="desc-value mono">{{ detail.refundNo || '尚未生成' }}</span></div>
            <div class="desc-item"><span class="desc-label">退款时间</span><span class="desc-value">{{ formatDateTime(detail.refundedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">处理人</span><span class="desc-value">{{ detail.operator || '-' }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>客户与关联单据</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">客户</span><span class="desc-value">{{ detail.userName }} · {{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">售后单号</span><span class="desc-value mono">{{ detail.afterSaleId || '无（财务直接退款）' }}</span></div>
            <div class="desc-item"><span class="desc-label">申请时间</span><span class="desc-value">{{ formatDateTime(detail.applyAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">退款原因</span><span class="desc-value">{{ detail.reason }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">情况说明</span><span class="desc-value">{{ detail.description || '无' }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">处理备注</span><span class="desc-value">{{ detail.remark || '无' }}</span></div>
          </div>
        </section>

        <section v-if="detail.failReason" class="detail-section">
          <h3>失败原因</h3>
          <div class="notice-box danger"><span>{{ detail.failReason }}</span></div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="actionVisible"
      :title="actionTitle"
      width="560px"
      :confirm-loading="saving"
      :confirm-text="actionConfirmText"
      @confirm="submitAction"
    >
      <div v-if="activeRow" class="form-stack">
        <div class="action-brief">
          <div><span>退款单号</span><strong>{{ activeRow.id }}</strong></div>
          <div><span>退款金额</span><strong class="amount">¥{{ money(activeRow.amount) }}</strong></div>
          <div><span>当前状态</span><strong>{{ activeRow.status }}</strong></div>
        </div>
        <div class="form-item">
          <label class="form-label"><span v-if="actionConfig.required" class="required">*</span>{{ actionConfig.remarkLabel }}</label>
          <textarea v-model="actionForm.remark" class="form-control" rows="3" :placeholder="actionConfig.placeholder"></textarea>
        </div>
        <div class="notice-box"><span>{{ actionConfig.notice }}</span></div>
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
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { loadDictOptions } from '../dicts.js'

const listRef = ref(null)
const types = ['仅退款', '退货退款', '取消退款']
const channelOptions = ref([])
const tabs = [
  { label: '全部', value: '全部' },
  { label: '待处理', value: '待处理' },
  { label: '处理中', value: '处理中' },
  { label: '已退款', value: '已退款' },
  { label: '已失败', value: '已失败' },
  { label: '已关闭', value: '已关闭' },
]
const route = useRoute()
function routeStatus() {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const value = String(raw || '')
  return tabs.some((tab) => tab.value === value) ? value : ''
}
const activeTab = ref(routeStatus() || '全部')
const counts = reactive({ 全部: 0, 待处理: 0, 处理中: 0, 已退款: 0, 已失败: 0, 已关闭: 0 })
const summary = reactive({ count: 0, apply: 0, refunded: 0, pending: 0 })

const fields = computed(() => [
  { key: 'kwRefundNo', label: '退款单号', placeholder: '请输入退款单号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwCustomer', label: '客户', placeholder: '请输入客户姓名或手机号' },
  { key: 'type', label: '退款类型', type: 'select', options: types.map((value) => ({ label: value, value })) },
  { key: 'channel', label: '原支付方式', type: 'select', options: channelOptions.value },
  { key: 'applyAt', label: '申请时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'id', label: '退款单号 / 订单号', minWidth: 190 },
  { key: 'userName', label: '客户', width: 130 },
  { key: 'type', label: '退款类型', width: 100 },
  { key: 'amount', label: '退款金额', width: 120, align: 'right' },
  { key: 'channel', label: '原支付方式', width: 110 },
  { key: 'status', label: '退款状态', width: 110 },
  { key: 'applyAt', label: '申请时间', width: 150 },
  { key: 'actions', label: '操作', width: 180, align: 'right' },
]

function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('refundFlows', { page: 1, pageSize: 10000 })
  const kwRefundNo = String(filters.kwRefundNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwCustomer = String(filters.kwCustomer || '').trim().toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
      if (filters.type && row.type !== filters.type) return false
      if (filters.channel && row.channel !== filters.channel) return false
      if (kwRefundNo && !String(row.id ?? '').toLowerCase().includes(kwRefundNo)) return false
      if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
      if (kwCustomer && !`${row.userName ?? ''} ${row.phone ?? ''}`.toLowerCase().includes(kwCustomer)) return false
      if (!inDateRange(row.applyAt, filters.applyAt)) return false
      return true
    })
    .sort((a, b) => String(b.applyAt).localeCompare(String(a.applyAt)))
  summary.count = rows.length
  summary.apply = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0)
  summary.refunded = rows.filter((row) => row.status === '已退款').reduce((sum, row) => sum + Number(row.amount || 0), 0)
  summary.pending = rows.filter((row) => row.status === '待处理').length
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('refundFlows', { page: 1, pageSize: 10000 })
    counts.全部 = result.list.length
    for (const tab of tabs.slice(1)) {
      counts[tab.value] = result.list.filter((row) => row.status === tab.value).length
    }
  } catch (error) {
    console.error('[FinanceRefund] 退款数量加载失败', error)
  }
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  await listRef.value?.search({})
}
async function refreshAll() {
  await Promise.all([listRef.value?.refresh(), loadCounts()])
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = { ...row }
  detailVisible.value = true
}

const ACTION_CONFIG = {
  approve: { title: '审核通过', confirmText: '审核通过', success: '已审核通过', next: '处理中', required: false, remarkLabel: '审核备注', placeholder: '可填写审核说明（选填）', notice: '审核通过后退款进入处理队列，待财务确认退款到账。' },
  confirm: { title: '确认退款', confirmText: '确认退款', success: '已确认退款', next: '已退款', required: false, remarkLabel: '退款备注', placeholder: '可填写退款说明（选填）', notice: '确认后系统将生成退款单号并标记为「已退款」，请确保支付平台已受理。' },
  reject: { title: '驳回退款', confirmText: '确认驳回', success: '已驳回退款', next: '已关闭', required: true, remarkLabel: '驳回原因', placeholder: '请填写驳回原因', notice: '驳回后该退款流水将关闭，售后单需由客服继续跟进。' },
  retry: { title: '重新发起退款', confirmText: '重新发起', success: '已重新发起退款', next: '处理中', required: false, remarkLabel: '重试说明', placeholder: '可填写重试说明（选填）', notice: '重新发起后状态回到「处理中」，原失败原因将保留在详情中。' },
}
const actionVisible = ref(false)
const actionMode = ref('approve')
const activeRow = ref(null)
const actionError = ref('')
const saving = ref(false)
const actionForm = reactive({ remark: '' })
const actionConfig = computed(() => ACTION_CONFIG[actionMode.value] || ACTION_CONFIG.approve)
const actionTitle = computed(() => actionConfig.value.title)
const actionConfirmText = computed(() => actionConfig.value.confirmText)

function openAction(mode, row) {
  actionMode.value = mode
  activeRow.value = row
  actionError.value = ''
  actionForm.remark = ''
  actionVisible.value = true
}

async function submitAction() {
  if (!activeRow.value) return
  actionError.value = ''
  if (actionConfig.value.required && !actionForm.remark.trim()) {
    actionError.value = `请填写${actionConfig.value.remarkLabel}`
    return
  }
  saving.value = true
  try {
    const next = actionConfig.value.next
    const payload = { status: next, operator: '财务结算 李静' }
    if (next === '已退款') {
      payload.refundedAt = new Date().toISOString()
      payload.refundNo = activeRow.value.refundNo || `RFN${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${String(Date.now()).slice(-4)}`
    }
    if (actionMode.value === 'retry') {
      payload.failReason = ''
      payload.operator = '财务结算 李静'
    }
    if (actionMode.value === 'reject') payload.remark = actionForm.remark.trim()
    else if (actionMode.value === 'confirm' && actionForm.remark.trim()) payload.remark = actionForm.remark.trim()
    await mock.update('refundFlows', activeRow.value.id, payload)
    if (detail.value?.id === activeRow.value.id) detail.value = { ...detail.value, ...payload }
    actionVisible.value = false
    showToast(actionConfig.value.success)
    await refreshAll()
  } catch (error) {
    console.error('[FinanceRefund] 操作失败', error)
    actionError.value = error.message || '操作失败，请重试'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadDictOptions('dict.pay_method').then((options) => { channelOptions.value = options })
  loadCounts()
})
onActivated(() => {
  const status = routeStatus()
  if (status && status !== activeTab.value) activeTab.value = status
  listRef.value?.refresh()
  loadCounts()
})
onDeactivated(() => {
  detailVisible.value = false
  actionVisible.value = false
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.summary-line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary-line strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
.summary-line strong.text-red { color: var(--color-danger); }
.id-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.id-cell strong { font-size: var(--fs-13); }
.id-cell span { color: var(--text-muted); font-size: var(--fs-12); }
.amount { color: var(--color-primary); font-variant-numeric: tabular-nums; }
.status-cell { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
.fail-flag { color: var(--color-danger); font-size: var(--fs-12); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.detail-hero { display: flex; align-items: center; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-lighter); }
.hero-main { display: flex; flex-direction: column; gap: var(--space-xs); }
.hero-main strong { font-size: var(--fs-16); }
.hero-main span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section { padding-top: var(--space-lg); border-top: 1px solid var(--border-lighter); }
.detail-section:first-of-type { padding-top: 0; border-top: 0; }
.detail-section h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); }
.desc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md) var(--space-lg); }
.desc-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.desc-item.desc-wide { grid-column: span 3; }
.desc-label { flex: 0 0 auto; color: var(--text-muted); font-size: var(--fs-12); }
.desc-value { flex: 0 0 auto; font-size: var(--fs-13); word-break: break-all; }
.desc-value.mono { font-family: var(--font-mono); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.action-brief { display: flex; gap: var(--space-xl); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }
</style>
