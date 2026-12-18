<template>
  <div>
    <SummaryBar :items="summaryItems" />

    <ListPage
      ref="listRef"
      title="客户钱包账户"
      description="查询个人与企业钱包开通状态、使用状态及账户资金"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无钱包账户"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('客户钱包账户')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-customerTypeText="{ value, row }">
        <span class="tag" :class="row.customerType === 'personal' ? 'tag-info' : 'tag-warning'">{{ value }}</span>
      </template>
      <template #cell-subjectName="{ row }">
        <div class="goods-cell"><span>{{ row.subjectName }}</span><span class="sub">{{ row.phone }}</span></div>
      </template>
      <template #cell-openingSummaryText="{ row }">
        <div class="status-stack">
          <StatusTag :status="row.openingSummaryText" :type="openingType(row.openingSummaryText)" />
          <span v-if="row.openingStatusText !== row.openingSummaryText" class="sub">{{ row.openingStatusText }}</span>
        </div>
      </template>
      <template #cell-usageStatus="{ value }"><StatusTag v-if="value" :status="usageText(value)" /><span v-else>-</span></template>
      <template #cell-balance="{ value }"><strong class="price">¥{{ money(value) }}</strong></template>
      <template #cell-institutionCustomerNo="{ value }"><span class="mono">{{ value || '-' }}</span></template>
      <template #cell-openedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions"><button class="btn btn-text" type="button" @click="openDetail(row)">详情</button></div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="钱包账户详情" width="860px" :show-footer="false">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.subjectName }} · {{ detail.phone }}</span></div>
          <div class="status-cell">
            <StatusTag :status="detail.openingSummaryText" :type="openingType(detail.openingSummaryText)" />
            <StatusTag v-if="detail.usageStatus" :status="usageText(detail.usageStatus)" />
          </div>
        </div>

        <section class="detail-section">
          <h3>账户信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">客户类型</span><span class="desc-value">{{ detail.customerTypeText }}</span></div>
            <div class="desc-item"><span class="desc-label">主体编号</span><span class="desc-value mono">{{ detail.subjectId }}</span></div>
            <div class="desc-item"><span class="desc-label">详细开通状态</span><span class="desc-value"><StatusTag :status="detail.openingStatusText" :type="openingType(detail.openingStatusText)" /></span></div>
            <div class="desc-item"><span class="desc-label">缩略开通状态</span><span class="desc-value">{{ detail.openingSummaryText }}</span></div>
            <div class="desc-item"><span class="desc-label">使用状态</span><span class="desc-value">{{ detail.usageStatus ? usageText(detail.usageStatus) : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">可用余额</span><span class="desc-value price">¥{{ money(detail.balance) }}</span></div>
            <div class="desc-item"><span class="desc-label">机构客户号</span><span class="desc-value mono">{{ detail.institutionCustomerNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">开通时间</span><span class="desc-value">{{ formatDateTime(detail.openedAt) }}</span></div>
            <div v-if="detail.frozenReason" class="desc-item desc-wide"><span class="desc-label">冻结原因</span><span class="desc-value text-red">{{ detail.frozenReason }}</span></div>
          </div>
        </section>

        <section v-if="detail.customerType === 'personal' && detail.application" class="detail-section">
          <h3>开户资料与申请进度</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">申请编号</span><span class="desc-value mono">{{ detail.application.id }}</span></div>
            <div class="desc-item"><span class="desc-label">当前步骤</span><span class="desc-value">{{ detail.application.currentStep }}</span></div>
            <div class="desc-item"><span class="desc-label">机构申请号</span><span class="desc-value mono">{{ detail.application.institutionApplicationNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">申请时间</span><span class="desc-value">{{ formatDateTime(detail.application.appliedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">实名证件号</span><span class="desc-value mono">{{ detail.application.idNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">开户银行</span><span class="desc-value">{{ detail.application.bankName || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">银行卡号</span><span class="desc-value mono">{{ detail.application.bankCardNo || '-' }}</span></div>
            <div v-if="detail.application.failReason" class="desc-item desc-wide"><span class="desc-label">失败原因</span><span class="desc-value text-red">{{ detail.application.failReason }}</span></div>
          </div>
        </section>
        <div v-else-if="detail.customerType === 'personal'" class="notice-box">尚未发起个人钱包开通申请。</div>

        <template v-if="detail.customerType === 'enterprise' && detail.enterprise">
          <section class="detail-section">
            <h3>原企业认证信息</h3>
            <div class="desc-grid">
              <div class="desc-item"><span class="desc-label">认证单号</span><span class="desc-value mono">{{ detail.enterprise.id }}</span></div>
              <div class="desc-item"><span class="desc-label">认证状态</span><span class="desc-value"><StatusTag :status="detail.enterprise.status" /></span></div>
              <div class="desc-item"><span class="desc-label">企业名称</span><span class="desc-value">{{ detail.enterprise.enterpriseName }}</span></div>
              <div class="desc-item"><span class="desc-label">信用代码</span><span class="desc-value mono">{{ detail.enterprise.creditCode }}</span></div>
              <div class="desc-item"><span class="desc-label">法人</span><span class="desc-value">{{ detail.enterprise.legalPerson }}</span></div>
              <div class="desc-item"><span class="desc-label">人脸核验</span><span class="desc-value">{{ detail.enterprise.faceResult }}</span></div>
              <div class="desc-item"><span class="desc-label">对公开户行</span><span class="desc-value">{{ detail.enterprise.bankName }}</span></div>
              <div class="desc-item"><span class="desc-label">对公账号</span><span class="desc-value mono">{{ detail.enterprise.bankAccount }}</span></div>
              <div class="desc-item"><span class="desc-label">协议签署</span><span class="desc-value">{{ detail.enterprise.agreementSigned ? '已签署' : '未签署' }}</span></div>
              <div class="desc-item"><span class="desc-label">提交时间</span><span class="desc-value">{{ formatDateTime(detail.enterprise.submittedAt) }}</span></div>
              <div v-if="detail.enterprise.rejectReason" class="desc-item desc-wide"><span class="desc-label">驳回原因</span><span class="desc-value text-red">{{ detail.enterprise.rejectReason }}</span></div>
            </div>
          </section>
          <section class="detail-section">
            <h3>对公打款记录</h3>
            <div class="desc-grid">
              <div class="desc-item"><span class="desc-label">打款状态</span><span class="desc-value"><StatusTag :status="detail.enterprise.paymentStatus" /></span></div>
              <div class="desc-item"><span class="desc-label">打款金额</span><span class="desc-value">{{ detail.enterprise.paymentAmount ? `¥${money(detail.enterprise.paymentAmount)}` : '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">渠道流水号</span><span class="desc-value mono">{{ detail.enterprise.channelNo || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">发起人</span><span class="desc-value">{{ detail.enterprise.paymentBy || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">发起时间</span><span class="desc-value">{{ formatDateTime(detail.enterprise.paymentAt) }}</span></div>
              <div class="desc-item"><span class="desc-label">用户回填金额</span><span class="desc-value">{{ detail.enterprise.userAmount !== '' ? `¥${money(detail.enterprise.userAmount)}` : '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">回填时间</span><span class="desc-value">{{ formatDateTime(detail.enterprise.userPaidAt) }}</span></div>
              <div v-if="detail.enterprise.paymentFailReason" class="desc-item desc-wide"><span class="desc-label">失败原因</span><span class="desc-value text-red">{{ detail.enterprise.paymentFailReason }}</span></div>
            </div>
          </section>
        </template>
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
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mapEnterpriseWalletAccount, mock, paginateRows, roundMoney } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const summary = reactive({ total: 0, opened: 0, frozen: 0, balance: 0 })
const summaryItems = computed(() => [
  { label: '账户总数', value: summary.total },
  { label: '已开通', value: summary.opened },
  { label: '冻结账户', value: summary.frozen, tone: summary.frozen ? 'danger' : '' },
  { label: '可用余额合计', value: `¥${money(summary.balance)}` },
])
const fields = [
  { key: 'customerType', label: '客户类型', type: 'select', options: [{ label: '个人', value: 'personal' }, { label: '企业', value: 'enterprise' }] },
  { key: 'openingSummary', label: '开通状态', type: 'select', options: ['未开通', '开通中', '开通失败', '开通成功'].map((label) => ({ label, value: { 未开通: 'unopened', 开通中: 'processing', 开通失败: 'failed', 开通成功: 'opened' }[label] })) },
  { key: 'usageStatus', label: '使用状态', type: 'select', options: [{ label: '正常', value: 'normal' }, { label: '冻结', value: 'frozen' }] },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
]
const columns = [
  { key: 'id', label: '账户编号', width: 160 },
  { key: 'customerTypeText', label: '客户类型', width: 90 },
  { key: 'subjectName', label: '主体', minWidth: 220 },
  { key: 'openingSummaryText', label: '开通状态', width: 130 },
  { key: 'usageStatus', label: '使用状态', width: 90 },
  { key: 'balance', label: '可用余额', width: 130, align: 'right' },
  { key: 'institutionCustomerNo', label: '机构客户号', width: 175 },
  { key: 'openedAt', label: '开通时间', width: 150 },
  { key: 'actions', label: '操作', width: 80, align: 'right' },
]

function usageText(status) {
  return status === 'frozen' ? '冻结' : '正常'
}

function openingType(status) {
  return {
    未开通: 'gray',
    开通中: 'info',
    身份确认中: 'info',
    银行卡绑定中: 'info',
    签约中: 'warning',
    人脸核验中: 'warning',
    开通失败: 'danger',
    开通成功: 'success',
  }[status] || ''
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const [accountResult, verificationResult] = await Promise.all([
    mock.query('walletAccounts', { page: 1, pageSize: 10000, sorter: { field: 'updatedAt', order: 'desc' } }),
    mock.query('enterpriseVerifyRecords', { page: 1, pageSize: 10000 }),
  ])
  const verificationMap = new Map(verificationResult.list.map((row) => [row.id, row]))
  const accounts = accountResult.list.map((row) => row.customerType === 'enterprise'
    ? mapEnterpriseWalletAccount(row, verificationMap.get(row.enterpriseVerifyId))
    : row)
  summary.total = accounts.length
  summary.opened = accounts.filter((row) => row.openingSummary === 'opened').length
  summary.frozen = accounts.filter((row) => row.usageStatus === 'frozen').length
  summary.balance = roundMoney(accounts.reduce((sum, row) => sum + Number(row.balance || 0), 0))

  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const rows = accounts.filter((row) => {
    if (filters.customerType && row.customerType !== filters.customerType) return false
    if (filters.openingSummary && row.openingSummary !== filters.openingSummary) return false
    if (filters.usageStatus && row.usageStatus !== filters.usageStatus) return false
    if (kwPhone && !String(row.phone || '').toLowerCase().includes(kwPhone)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
async function openDetail(row) {
  const next = { ...row }
  if (row.customerType === 'personal' && row.applicationId) {
    next.application = await mock.get('walletOpenApplications', row.applicationId)
  }
  if (row.customerType === 'enterprise') {
    next.enterprise = await mock.get('enterpriseVerifyRecords', row.enterpriseVerifyId)
  }
  detail.value = next
  detailVisible.value = true
}

onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.price { font-variant-numeric: tabular-nums; }
.status-stack { display: flex; flex-direction: column; align-items: flex-start; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.status-cell { display: flex; flex-direction: row !important; align-items: center; gap: var(--space-sm); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-13); }
.desc-wide { grid-column: 1 / -1; }
</style>
