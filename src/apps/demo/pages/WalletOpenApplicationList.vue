<template>
  <div>
    <SummaryBar :items="summaryItems" />

    <ListPage
      ref="listRef"
      title="个人开通申请"
      description="查询个人钱包开户进度，同步机构最新处理结果"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无个人开通申请"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('钱包开通审核')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-memberName="{ row }">
        <div class="goods-cell"><span>{{ row.memberName }}</span><span class="sub">{{ row.memberId }} · {{ row.phone }}</span></div>
      </template>
      <template #cell-openingStatusText="{ value }"><StatusTag :status="value" :type="openingType(value)" /></template>
      <template #cell-institutionApplicationNo="{ value }"><span class="mono">{{ value || '-' }}</span></template>
      <template #cell-failReason="{ value }"><span :class="{ 'text-red': value }">{{ value || '-' }}</span></template>
      <template #cell-appliedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button class="btn btn-text" type="button" :disabled="syncingId === row.id" @click="syncResult(row)">{{ syncingId === row.id ? '同步中' : '同步结果' }}</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="个人开通申请详情" width="760px" :show-footer="false">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.memberName }} · {{ detail.phone }}</span></div>
          <StatusTag :status="detail.openingStatusText" :type="openingType(detail.openingStatusText)" />
        </div>
        <section class="detail-section">
          <h3>申请进度</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">会员编号</span><span class="desc-value mono">{{ detail.memberId }}</span></div>
            <div class="desc-item"><span class="desc-label">详细状态</span><span class="desc-value">{{ detail.openingStatusText }}</span></div>
            <div class="desc-item"><span class="desc-label">当前步骤</span><span class="desc-value">{{ detail.currentStep }}</span></div>
            <div class="desc-item"><span class="desc-label">机构申请号</span><span class="desc-value mono">{{ detail.institutionApplicationNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">申请时间</span><span class="desc-value">{{ formatDateTime(detail.appliedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">最近同步时间</span><span class="desc-value">{{ formatDateTime(detail.lastSyncedAt) }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">最近同步结果</span><span class="desc-value">{{ detail.lastSyncResult || '-' }}</span></div>
            <div v-if="detail.failReason" class="desc-item desc-wide"><span class="desc-label">失败原因</span><span class="desc-value text-red">{{ detail.failReason }}</span></div>
          </div>
        </section>
        <section class="detail-section">
          <h3>开户资料</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">实名姓名</span><span class="desc-value">{{ detail.memberName }}</span></div>
            <div class="desc-item"><span class="desc-label">证件号码</span><span class="desc-value mono">{{ detail.idNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">开户银行</span><span class="desc-value">{{ detail.bankName || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">银行卡号</span><span class="desc-value mono">{{ detail.bankCardNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">机构客户号</span><span class="desc-value mono">{{ detail.institutionCustomerNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">开通时间</span><span class="desc-value">{{ formatDateTime(detail.openedAt) }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { getWalletOpeningView, mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const summary = reactive({ total: 0, processing: 0, failed: 0, opened: 0 })
const summaryItems = computed(() => [
  { label: '申请总数', value: summary.total },
  { label: '开通中', value: summary.processing },
  { label: '开通失败', value: summary.failed, tone: summary.failed ? 'danger' : '' },
  { label: '开通成功', value: summary.opened },
])
const statusOptions = [
  { label: '身份确认中', value: 'identity' },
  { label: '银行卡绑定中', value: 'bank-binding' },
  { label: '签约中', value: 'signing' },
  { label: '人脸核验中', value: 'face-verifying' },
  { label: '开通失败', value: 'failed' },
  { label: '开通成功', value: 'opened' },
]
const fields = [
  { key: 'kwApplicationNo', label: '申请编号', placeholder: '请输入申请编号' },
  { key: 'kwMember', label: '会员', placeholder: '请输入会员姓名或编号' },
  { key: 'openingStatus', label: '详细状态', type: 'select', options: statusOptions },
]
const columns = [
  { key: 'id', label: '申请编号', width: 165 },
  { key: 'memberName', label: '会员', minWidth: 200 },
  { key: 'openingStatusText', label: '详细状态', width: 125 },
  { key: 'currentStep', label: '当前步骤', width: 110 },
  { key: 'institutionApplicationNo', label: '机构申请号', width: 175 },
  { key: 'failReason', label: '失败原因', minWidth: 220 },
  { key: 'appliedAt', label: '申请时间', width: 150 },
  { key: 'actions', label: '操作', width: 150, align: 'right' },
]

function openingType(status) {
  return {
    身份确认中: 'info',
    银行卡绑定中: 'info',
    签约中: 'warning',
    人脸核验中: 'warning',
    开通失败: 'danger',
    开通成功: 'success',
  }[status] || 'gray'
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('walletOpenApplications', { page: 1, pageSize: 10000, sorter: { field: 'appliedAt', order: 'desc' } })
  summary.total = result.list.length
  summary.processing = result.list.filter((row) => row.openingSummary === 'processing').length
  summary.failed = result.list.filter((row) => row.openingStatus === 'failed').length
  summary.opened = result.list.filter((row) => row.openingStatus === 'opened').length

  const kwApplicationNo = String(filters.kwApplicationNo || '').trim().toLowerCase()
  const kwMember = String(filters.kwMember || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.openingStatus && row.openingStatus !== filters.openingStatus) return false
    if (kwApplicationNo && !String(row.id || '').toLowerCase().includes(kwApplicationNo)) return false
    if (kwMember && ![row.memberName, row.memberId].some((value) => String(value || '').toLowerCase().includes(kwMember))) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = { ...row }
  detailVisible.value = true
}

const syncingId = ref('')
async function syncResult(row) {
  if (syncingId.value) return
  syncingId.value = row.id
  try {
    const current = await mock.get('walletOpenApplications', row.id)
    const nextStatus = current.institutionStatus
    const nextView = getWalletOpeningView(nextStatus)
    const changed = nextStatus !== current.openingStatus
    const now = new Date().toISOString()
    const openedAt = nextStatus === 'opened' ? current.openedAt || now : ''
    const institutionCustomerNo = nextStatus === 'opened'
      ? current.institutionResultCustomerNo || current.institutionCustomerNo
      : ''
    const lastSyncResult = changed ? `已读取机构最新结果：${nextView.openingStatusText}` : `机构最新结果仍为：${nextView.openingStatusText}`
    const updated = await mock.update('walletOpenApplications', current.id, {
      ...nextView,
      failReason: nextStatus === 'failed' ? current.institutionFailReason || current.failReason : '',
      institutionCustomerNo,
      openedAt,
      updatedAt: now,
      lastSyncedAt: now,
      lastSyncResult,
      syncCount: Number(current.syncCount || 0) + 1,
    })
    const accountPatch = {
      ...nextView,
      balance: nextStatus === 'opened' ? Number(current.balance || 0) : 0,
      institutionCustomerNo,
      openedAt,
      updatedAt: now,
    }
    if (nextStatus === 'opened' && current.openingStatus !== 'opened') {
      accountPatch.usageStatus = 'normal'
      accountPatch.frozenReason = ''
    } else if (nextStatus !== 'opened') {
      accountPatch.usageStatus = ''
      accountPatch.frozenReason = ''
    }
    await mock.update('walletAccounts', current.accountId, accountPatch)
    await mock.create('riskAuditLogs', {
      id: `AL${Date.now()}`,
      time: now,
      operator: '财务结算 李静',
      role: '财务专员',
      module: '资金与财务',
      action: '同步钱包开通结果',
      target: `开通申请 ${current.id}`,
      result: '成功',
      ip: '203.0.113.10',
      beforeValue: current.openingStatusText,
      afterValue: nextView.openingStatusText,
      detail: lastSyncResult,
    })
    if (detail.value?.id === current.id) detail.value = { ...updated }
    showToast(lastSyncResult)
    await listRef.value?.refresh()
  } catch (error) {
    showToast(error.message || '机构结果同步失败，请重试')
  } finally {
    syncingId.value = ''
  }
}

onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.desc-wide { grid-column: 1 / -1; }
</style>
