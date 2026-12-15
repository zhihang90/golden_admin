<template>
  <div>
    <div v-if="!scoped" class="tabs-bar status-tabs">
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
      :title="pageTitle"
      :description="pageDescription"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无销售对账记录"
    >
      <template #toolbar>
        <div class="summary-line">
          <span>当前 <strong>{{ summary.count }}</strong> 笔</span>
          <span>订单金额 <strong>¥{{ money(summary.goods) }}</strong></span>
          <span>退款 <strong class="text-red">¥{{ money(summary.refund) }}</strong></span>
          <span>应结合计 <strong>¥{{ money(summary.settle) }}</strong></span>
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
      <template #cell-goodsAmount="{ value }"><span>¥{{ money(value) }}</span></template>
      <template #cell-refundAmount="{ value }">
        <span :class="Number(value) > 0 ? 'text-red' : 'text-muted'">¥{{ money(value) }}</span>
      </template>
      <template #cell-platformFee="{ value }"><span class="text-muted">-¥{{ money(value) }}</span></template>
      <template #cell-settleAmount="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ row }">
        <div class="status-cell">
          <StatusTag :status="row.status" />
          <span v-if="row.status === '有差异' && Number(row.diffAmount) !== 0" class="diff-flag">差 ¥{{ money(row.diffAmount) }}</span>
        </div>
      </template>
      <template #cell-paidAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status !== '已结算'" class="btn btn-text" type="button" @click="openAction('settle', row)">确认结算</button>
          <button v-if="row.status === '待对账'" class="btn btn-text danger" type="button" @click="openAction('diff', row)">标记差异</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="销售对账详情" width="860px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong>{{ detail.id }}</strong>
            <span>订单 {{ detail.orderId }} · 支付于 {{ formatDateTime(detail.paidAt) }}</span>
          </div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>金额明细</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">订单金额</span><span class="desc-value">¥{{ money(detail.goodsAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">运费</span><span class="desc-value">¥{{ money(detail.freightAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">退款金额</span><span class="desc-value text-red">¥{{ money(detail.refundAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">平台服务费</span><span class="desc-value">-¥{{ money(detail.platformFee) }}</span></div>
            <div class="desc-item"><span class="desc-label">应结金额</span><span class="desc-value amount">¥{{ money(detail.settleAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">支付方式</span><span class="desc-value">{{ detail.channel }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>客户与结算信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">客户</span><span class="desc-value">{{ detail.userName }} · {{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">会员编号</span><span class="desc-value mono">{{ detail.memberId }}</span></div>
            <div class="desc-item"><span class="desc-label">结算批次</span><span class="desc-value">{{ detail.settleBatch || '未结算' }}</span></div>
            <div class="desc-item"><span class="desc-label">结算时间</span><span class="desc-value">{{ formatDateTime(detail.settledAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">对账人</span><span class="desc-value">{{ detail.operator || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">备注</span><span class="desc-value">{{ detail.remark || '无' }}</span></div>
          </div>
        </section>

        <section v-if="detail.status === '有差异'" class="detail-section">
          <h3>差异信息</h3>
          <div class="notice-box danger">
            <strong>差异金额 ¥{{ money(detail.diffAmount) }}</strong>
            <span>{{ detail.diffReason || '暂无差异说明' }}</span>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="actionVisible"
      :title="actionMode === 'settle' ? '确认结算' : '标记差异'"
      width="560px"
      :confirm-loading="saving"
      :confirm-text="actionMode === 'settle' ? '确认结算' : '提交差异'"
      @confirm="submitAction"
    >
      <div v-if="activeRow" class="form-stack">
        <div class="action-brief">
          <div><span>对账编号</span><strong>{{ activeRow.id }}</strong></div>
          <div><span>应结金额</span><strong class="amount">¥{{ money(activeRow.settleAmount) }}</strong></div>
        </div>
        <div v-if="actionMode === 'diff'" class="form-item">
          <label class="form-label"><span class="required">*</span>差异金额（元）</label>
          <input v-model.number="actionForm.diffAmount" class="form-control" type="number" min="0" step="0.01" />
        </div>
        <div class="form-item">
          <label class="form-label"><span v-if="actionMode === 'diff'" class="required">*</span>{{ actionMode === 'settle' ? '结算备注' : '差异原因' }}</label>
          <textarea v-model="actionForm.remark" class="form-control" rows="3" :placeholder="actionMode === 'settle' ? '可填写结算说明（选填）' : '请说明差异原因，便于后续复核'"></textarea>
        </div>
        <div class="notice-box">
          <span>{{ actionMode === 'settle' ? '确认结算后，该笔对账将进入结算批次并标记为「已结算」，请确保金额已核对无误。' : '标记差异后，该笔对账状态将变更为「有差异」，需复核后再次确认结算。' }}</span>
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
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { loadDictOptions } from '../dicts.js'

const props = defineProps({
  statusScope: { type: String, default: '' },
  pageTitle: { type: String, default: '销售对账' },
  pageDescription: { type: String, default: '核对销售订单收款、退款与平台服务费，确认应结金额' },
})
const scoped = computed(() => Boolean(props.statusScope))

const listRef = ref(null)
const channelOptions = ref([])
const tabs = [
  { label: '全部', value: '全部' },
  { label: '待对账', value: '待对账' },
  { label: '有差异', value: '有差异' },
  { label: '已结算', value: '已结算' },
]
const route = useRoute()
function routeStatus() {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const value = String(raw || '')
  return tabs.some((tab) => tab.value === value) ? value : ''
}
const activeTab = ref(props.statusScope || routeStatus() || '全部')
const counts = reactive({ 全部: 0, 待对账: 0, 有差异: 0, 已结算: 0 })
const summary = reactive({ count: 0, goods: 0, refund: 0, settle: 0 })

const fields = computed(() => [
  { key: 'kwReconcileNo', label: '对账编号', placeholder: '请输入对账编号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwCustomer', label: '客户', placeholder: '请输入客户姓名或手机号' },
  { key: 'channel', label: '支付方式', type: 'select', options: channelOptions.value },
  { key: 'paidAt', label: '支付时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'id', label: '对账编号 / 订单号', minWidth: 190 },
  { key: 'userName', label: '客户', width: 130 },
  { key: 'channel', label: '支付方式', width: 100 },
  { key: 'goodsAmount', label: '订单金额', width: 120, align: 'right' },
  { key: 'refundAmount', label: '退款金额', width: 110, align: 'right' },
  { key: 'platformFee', label: '平台服务费', width: 110, align: 'right' },
  { key: 'settleAmount', label: '应结金额', width: 120, align: 'right' },
  { key: 'status', label: '对账状态', width: 130 },
  { key: 'paidAt', label: '支付时间', width: 150 },
  { key: 'actions', label: '操作', width: 165, align: 'right' },
]

function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
function batchNo() {
  return `B${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('saleReconciles', { page: 1, pageSize: 10000 })
  const kwReconcileNo = String(filters.kwReconcileNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwCustomer = String(filters.kwCustomer || '').trim().toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
      if (filters.channel && row.channel !== filters.channel) return false
      if (kwReconcileNo && !String(row.id ?? '').toLowerCase().includes(kwReconcileNo)) return false
      if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
      if (kwCustomer && !`${row.userName ?? ''} ${row.phone ?? ''}`.toLowerCase().includes(kwCustomer)) return false
      if (!inDateRange(row.paidAt, filters.paidAt)) return false
      return true
    })
    .sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)))
  summary.count = rows.length
  summary.goods = rows.reduce((sum, row) => sum + Number(row.goodsAmount || 0), 0)
  summary.refund = rows.reduce((sum, row) => sum + Number(row.refundAmount || 0), 0)
  summary.settle = rows.reduce((sum, row) => sum + Number(row.settleAmount || 0), 0)
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('saleReconciles', { page: 1, pageSize: 10000 })
    counts.全部 = result.list.length
    for (const tab of tabs.slice(1)) {
      counts[tab.value] = result.list.filter((row) => row.status === tab.value).length
    }
  } catch (error) {
    console.error('[FinanceSaleReconcile] 对账数量加载失败', error)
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

const actionVisible = ref(false)
const actionMode = ref('settle')
const activeRow = ref(null)
const actionError = ref('')
const saving = ref(false)
const actionForm = reactive({ remark: '', diffAmount: 0 })

function openAction(mode, row) {
  actionMode.value = mode
  activeRow.value = row
  actionError.value = ''
  actionForm.remark = mode === 'settle' ? '' : row.diffReason || ''
  actionForm.diffAmount = Number(row.diffAmount || 0)
  actionVisible.value = true
}

async function submitAction() {
  if (!activeRow.value) return
  actionError.value = ''
  if (actionMode.value === 'diff' && !actionForm.remark.trim()) {
    actionError.value = '请填写差异原因'
    return
  }
  saving.value = true
  try {
    const payload = actionMode.value === 'settle'
      ? {
          status: '已结算',
          settleBatch: batchNo(),
          settledAt: new Date().toISOString(),
          operator: '财务结算 李静',
          remark: actionForm.remark.trim(),
        }
      : {
          status: '有差异',
          diffAmount: Number(actionForm.diffAmount) || 0,
          diffReason: actionForm.remark.trim(),
          operator: '财务结算 李静',
          remark: actionForm.remark.trim(),
        }
    await mock.update('saleReconciles', activeRow.value.id, payload)
    if (detail.value?.id === activeRow.value.id) detail.value = { ...detail.value, ...payload }
    actionVisible.value = false
    showToast(actionMode.value === 'settle' ? '已确认结算' : '已标记差异')
    await refreshAll()
  } catch (error) {
    console.error('[FinanceSaleReconcile] 操作失败', error)
    actionError.value = error.message || '操作失败，请重试'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadDictOptions('dict.pay_method').then((options) => { channelOptions.value = options })
  if (!scoped.value) loadCounts()
})
onActivated(() => {
  if (!scoped.value) {
    const status = routeStatus()
    if (status && status !== activeTab.value) activeTab.value = status
  }
  listRef.value?.refresh()
  if (!scoped.value) loadCounts()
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
.diff-flag { color: var(--color-danger); font-size: var(--fs-12); }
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
.desc-label { color: var(--text-muted); font-size: var(--fs-12); }
.desc-value { font-size: var(--fs-13); word-break: break-all; }
.desc-value.mono { font-family: var(--font-mono); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.action-brief { display: flex; gap: var(--space-xl); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }
</style>
