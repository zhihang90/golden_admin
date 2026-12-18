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
      empty-text="暂无对账批次"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('对账批次')">导出 Excel</button>
    </template>
      <template #toolbar>
        <div class="summary-line">
          <span>当前 <strong>{{ summary.count }}</strong> 个批次</span>
          <span>支付金额 <strong>¥{{ money(summary.goods) }}</strong></span>
          <span>退款 <strong class="text-red">¥{{ money(summary.refund) }}</strong></span>
          <span>应结合计 <strong>¥{{ money(summary.settle) }}</strong></span>
        </div>
      </template>
      <template #cell-id="{ row }">
        <strong class="id-text">{{ row.id }}</strong>
      </template>
      <template #cell-channel="{ row }">{{ channelLabel(row) }}</template>
      <template #cell-cycle="{ row }">{{ cycleText(row) }}</template>
      <template #cell-orderCount="{ value }"><span class="text-muted">{{ value }} 笔</span></template>
      <template #cell-goodsAmount="{ value }"><span>¥{{ money(value) }}</span></template>
      <template #cell-refundAmount="{ value }">
        <span :class="Number(value) > 0 ? 'text-red' : 'text-muted'">¥{{ money(value) }}</span>
      </template>
      <template #cell-platformFee="{ value }"><span class="text-muted">-¥{{ money(value) }}</span></template>
      <template #cell-settleAmount="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ row }">
        <div class="status-cell">
          <StatusTag :status="row.status" />
          <span v-if="row.status === '有差异' && Number(row.diffAmount) !== 0" class="diff-flag">差 {{ signedMoney(row.diffAmount) }}</span>
        </div>
      </template>
      <template #cell-settledAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status !== '已核对'" class="btn btn-text" type="button" @click="openAction('settle', row)">核对无误</button>
          <button v-if="row.status === '待对账'" class="btn btn-text danger" type="button" @click="openAction('diff', row)">标记差异</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="对账批次详情" width="900px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong>{{ detail.id }}</strong>
            <span>{{ channelLabel(detail) }} · {{ cycleText(detail) }} · 结算日 {{ detail.settleDate }}</span>
          </div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>金额汇总</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">支付金额</span><span class="desc-value">¥{{ money(detail.goodsAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">退款金额</span><span class="desc-value text-red">¥{{ money(detail.refundAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">交易手续费</span><span class="desc-value">-¥{{ money(detail.platformFee) }}</span></div>
            <div class="desc-item"><span class="desc-label">平台应结金额</span><span class="desc-value amount">¥{{ money(detail.settleAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">渠道结算金额</span><span class="desc-value">¥{{ money(detail.channelSettleAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">差异金额</span><span class="desc-value" :class="Number(detail.diffAmount) !== 0 ? 'text-red' : ''">¥{{ money(detail.diffAmount) }}</span></div>
            <div class="desc-item"><span class="desc-label">交易笔数</span><span class="desc-value">{{ detail.orderCount }} 笔</span></div>
            <div class="desc-item"><span class="desc-label">交易区间</span><span class="desc-value">{{ detail.tradeRange }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>对账信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">结算周期</span><span class="desc-value">{{ cycleText(detail) }}</span></div>
            <div class="desc-item"><span class="desc-label">结算日</span><span class="desc-value">{{ detail.settleDate }}</span></div>
            <div class="desc-item"><span class="desc-label">渠道结算批次</span><span class="desc-value">{{ detail.settleBatch || '待生成' }}</span></div>
            <div class="desc-item"><span class="desc-label">对账时间</span><span class="desc-value">{{ formatDateTime(detail.settledAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">对账人</span><span class="desc-value">{{ detail.operator || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">备注</span><span class="desc-value">{{ detail.remark || '无' }}</span></div>
          </div>
        </section>

        <section v-if="detail.status === '有差异'" class="detail-section">
          <h3>差异信息</h3>
          <div class="notice-box danger">
            <strong>差异金额 {{ signedMoney(detail.diffAmount) }}</strong>
            <span>{{ detail.diffReason || '暂无差异说明' }}</span>
          </div>
        </section>

        <section class="detail-section">
          <h3>流水比对<span class="section-sub">平台共 {{ detail.orderCount }} 笔交易</span></h3>
          <div class="mini-table-wrap">
            <table class="mini-table">
              <thead>
                <tr>
                  <th>序号</th>
                  <th>平台流水号</th>
                  <th>订单号</th>
                  <th>交易类型</th>
                  <th class="align-right">平台金额</th>
                  <th class="align-right">渠道金额</th>
                  <th class="align-right">差异</th>
                  <th>说明</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, index) in detail.flows" :key="`${item.platformFlowId}-${index}`">
                  <td class="text-muted">{{ index + 1 }}</td>
                  <td class="mono">{{ item.platformFlowId || '—' }}</td>
                  <td class="mono">{{ item.orderId }}</td>
                  <td>{{ item.tradeType }}</td>
                  <td class="align-right">{{ item.platformAmount === null ? '—' : signedMoney(item.platformAmount) }}</td>
                  <td class="align-right">{{ item.channelAmount === null ? '—' : signedMoney(item.channelAmount) }}</td>
                  <td class="align-right" :class="Number(item.diffAmount) !== 0 ? 'text-red' : 'text-muted'">{{ signedMoney(item.diffAmount) }}</td>
                  <td>{{ item.diffType || '无差异' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="actionVisible"
      :title="actionMode === 'settle' ? '核对无误' : '标记差异'"
      width="560px"
      :confirm-loading="saving"
      :confirm-text="actionMode === 'settle' ? '核对无误' : '提交差异'"
      @confirm="submitAction"
    >
      <div v-if="activeRow" class="form-stack">
        <div class="action-brief">
          <div><span>对账编号</span><strong>{{ activeRow.id }}</strong></div>
          <div><span>支付方式 · 结算日</span><strong>{{ channelLabel(activeRow) }} · {{ activeRow.settleDate }}</strong></div>
          <div><span>应结金额</span><strong class="amount">¥{{ money(activeRow.settleAmount) }}</strong></div>
        </div>
        <div v-if="actionMode === 'diff'" class="form-item">
          <label class="form-label"><span class="required">*</span>差异金额</label>
          <UnitInput v-model="actionForm.diffAmount" unit="元" :min="0" :step="0.01" />
        </div>
        <div class="form-item">
          <label class="form-label"><span v-if="actionMode === 'diff'" class="required">*</span>{{ actionMode === 'settle' ? '对账备注' : '差异原因' }}</label>
          <textarea v-model="actionForm.remark" class="form-control" rows="3" :placeholder="actionMode === 'settle' ? '可填写对账说明（选填）' : '请说明差异原因，便于后续复核'"></textarea>
        </div>
        <div class="notice-box">
          <span>{{ actionMode === 'settle' ? '核对无误后，该批次将标记为「已核对」并归档到对账记录。平台仅核对交易与结算金额是否正确，实际清结算由支付机构完成。' : '标记差异后，该批次状态将变更为「有差异」，需复核后重新核对。' }}</span>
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
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const props = defineProps({
  statusScope: { type: String, default: '' },
  pageTitle: { type: String, default: '销售对账' },
  pageDescription: { type: String, default: '核对各支付方式结算批次的收款、退款与交易手续费，确认应结金额是否正确' },
})
const scoped = computed(() => Boolean(props.statusScope))

const listRef = ref(null)
// 钱包支付的对账单独进行，不纳入本模块的批次与筛选
const channelOptions = ref([
  { label: '微信支付', value: 'wechat' },
  { label: '支付宝', value: 'alipay' },
  { label: '云闪付', value: 'unionpay' },
])
const CHANNEL_LABELS = {
  wechat: '微信支付',
  alipay: '支付宝',
  unionpay: '云闪付',
  ewallet: '钱包支付',
  bank_card: '银行卡',
}
const tabs = [
  { label: '全部', value: '全部' },
  { label: '待对账', value: '待对账' },
  { label: '有差异', value: '有差异' },
  { label: '已核对', value: '已核对' },
]
const route = useRoute()
function routeStatus() {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const value = String(raw || '')
  return tabs.some((tab) => tab.value === value) ? value : ''
}
const activeTab = ref(props.statusScope || routeStatus() || '全部')
const counts = reactive({ 全部: 0, 待对账: 0, 有差异: 0, 已核对: 0 })
const summary = reactive({ count: 0, goods: 0, refund: 0, settle: 0 })

const fields = computed(() => [
  { key: 'kwReconcileNo', label: '对账编号', placeholder: '请输入对账编号' },
  { key: 'channel', label: '支付方式', type: 'select', options: channelOptions.value },
  { key: 'settleDate', label: '结算日期', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'id', label: '对账编号', minWidth: 170 },
  { key: 'tradeRange', label: '交易区间', width: 210 },
  { key: 'channel', label: '支付方式', width: 100 },
  { key: 'cycle', label: '结算周期', width: 150 },
  { key: 'settleDate', label: '结算日', width: 110 },
  { key: 'orderCount', label: '交易笔数', width: 90, align: 'right' },
  { key: 'goodsAmount', label: '支付金额', width: 120, align: 'right' },
  { key: 'refundAmount', label: '退款金额', width: 110, align: 'right' },
  { key: 'platformFee', label: '交易手续费', width: 110, align: 'right' },
  { key: 'settleAmount', label: '应结金额', width: 120, align: 'right' },
  { key: 'status', label: '对账状态', width: 130 },
  { key: 'settledAt', label: '对账时间', width: 150 },
  { key: 'actions', label: '操作', width: 165, align: 'right' },
]

function channelLabel(row) {
  return CHANNEL_LABELS[row?.channel] || row?.channel || '-'
}
function cycleText(row) {
  if (!row?.cycle) return '-'
  return row.cycle === '手动提现' ? '手动提现（实时到账）' : row.cycle
}
function signedMoney(value) {
  const amount = Number(value || 0)
  return `${amount < 0 ? '-' : ''}¥${money(Math.abs(amount))}`
}
function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
function settleBatchNo(row) {
  return `B${String(row?.settleDate || dateOnly(new Date().toISOString())).replace(/-/g, '')}`
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('saleReconciles', { page: 1, pageSize: 10000 })
  const kwReconcileNo = String(filters.kwReconcileNo || '').trim().toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
      if (filters.channel && row.channel !== filters.channel) return false
      if (kwReconcileNo && !String(row.id ?? '').toLowerCase().includes(kwReconcileNo)) return false
      if (!inDateRange(row.settleDate, filters.settleDate)) return false
      return true
    })
    .sort((a, b) => String(b.settleDate).localeCompare(String(a.settleDate)) || String(b.id).localeCompare(String(a.id)))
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
          status: '已核对',
          settleBatch: settleBatchNo(activeRow.value),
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
    showToast(actionMode.value === 'settle' ? '已核对无误' : '已标记差异')
    await refreshAll()
  } catch (error) {
    console.error('[FinanceSaleReconcile] 操作失败', error)
    actionError.value = error.message || '操作失败，请重试'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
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
.id-text { font-size: var(--fs-13); }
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
.section-sub { margin-left: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.desc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md) var(--space-lg); }
.desc-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.desc-label { flex: 0 0 auto; color: var(--text-muted); font-size: var(--fs-12); }
.desc-value { flex: 0 0 auto; font-size: var(--fs-13); word-break: break-all; }
.desc-value.mono { font-family: var(--font-mono); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.action-brief { display: flex; flex-wrap: wrap; gap: var(--space-xl); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }
.mini-table-wrap { max-height: 280px; overflow: auto; border: 1px solid var(--border-lighter); border-radius: var(--radius-md); }
.mini-table { width: 100%; border-collapse: collapse; font-size: var(--fs-12); }
.mini-table th { position: sticky; top: 0; padding: var(--space-sm) var(--space-md); background: var(--bg-muted); color: var(--text-muted); font-weight: 500; text-align: left; white-space: nowrap; }
.mini-table td { padding: var(--space-sm) var(--space-md); border-top: 1px solid var(--border-lighter); color: var(--text-secondary); white-space: nowrap; }
.mini-table .align-right { text-align: right; font-variant-numeric: tabular-nums; }
.mini-table .mono { font-family: var(--font-mono); }
</style>
