<template>
  <div>
    <StatusTabs :tabs="tabItems" v-model="activeTab" @change="changeTab" />

    <ListPage
      ref="listRef"
      title="企业认证审核"
      description="企业资料初审通过后，由运营发起对公打款；金额验证通过后自动完成认证"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无企业认证记录"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('企业客户认证')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-enterpriseName="{ row }">
        <div class="goods-cell">
          <span>{{ row.enterpriseName }}</span>
          <span class="sub">{{ row.creditCode }}<em v-if="row.creditConflict" class="conflict">该企业已被其他账号认证</em></span>
        </div>
      </template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-paymentStatus="{ value }"><StatusTag :status="value" /></template>
      <template #cell-submittedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status === '待初审'" v-permission="'enterprise:verify'" class="btn btn-text" type="button" @click="openAction('accept', row)">受理</button>
          <button v-if="row.status === '初审中'" v-permission="'enterprise:verify'" class="btn btn-text" type="button" @click="openReview('approve', row)">初审通过</button>
          <button v-if="row.status === '初审中'" v-permission="'enterprise:verify'" class="btn btn-text danger" type="button" @click="openReview('reject', row)">初审驳回</button>
          <button v-if="canStartPayment(row)" v-permission="'enterprise:verify'" class="btn btn-text" type="button" @click="openAction('pay', row)">发起打款</button>
          <button v-if="canReStartPayment(row)" v-permission="'enterprise:verify'" class="btn btn-text" type="button" @click="openAction('repay', row)">重新发起打款</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="企业认证详情" width="860px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.enterpriseName }}</span></div>
          <div class="status-cell"><StatusTag :status="detail.status" /><StatusTag :status="detail.paymentStatus" /></div>
        </div>

        <section class="detail-section">
          <h3>企业资料</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">企业名称</span><span class="desc-value">{{ detail.enterpriseName }}</span></div>
            <div class="desc-item"><span class="desc-label">统一社会信用代码</span><span class="desc-value mono">{{ detail.creditCode }}</span></div>
            <div class="desc-item"><span class="desc-label">法人</span><span class="desc-value">{{ detail.legalPerson }}</span></div>
            <div class="desc-item"><span class="desc-label">法人证件号</span><span class="desc-value mono">{{ detail.legalIdNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">人脸核验</span><span class="desc-value">{{ detail.faceResult || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">联系人</span><span class="desc-value">{{ detail.contact }} · {{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">对公开户行</span><span class="desc-value">{{ detail.bankName }}</span></div>
            <div class="desc-item"><span class="desc-label">对公账号</span><span class="desc-value mono">{{ detail.bankAccount }}</span></div>
            <div class="desc-item"><span class="desc-label">协议签署</span><span class="desc-value">{{ detail.agreementSigned ? '已签署' : '未签署' }}</span></div>
            <div class="desc-item"><span class="desc-label">提交时间</span><span class="desc-value">{{ formatDateTime(detail.submittedAt) }}</span></div>
          </div>
          <div v-if="detail.creditConflict" class="notice-box danger">该企业统一社会信用代码已被其他账号认证，当前认证单不可初审通过。</div>
        </section>

        <section class="detail-section">
          <h3>初审记录</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">受理人</span><span class="desc-value">{{ detail.reviewer || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">受理时间</span><span class="desc-value">{{ detail.reviewedAt ? formatDateTime(detail.reviewedAt) : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">初审通过时间</span><span class="desc-value">{{ detail.approvedAt ? formatDateTime(detail.approvedAt) : '-' }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">驳回问题类别</span><span class="desc-value">{{ rejectCategoryText(detail.rejectCategories) }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">驳回原因</span><span class="desc-value">{{ detail.rejectReason || '-' }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>对公打款记录</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">打款状态</span><span class="desc-value"><StatusTag :status="detail.paymentStatus" /></span></div>
            <div class="desc-item"><span class="desc-label">打款金额</span><span class="desc-value">{{ detail.paymentAmount ? `¥${money(detail.paymentAmount)}` : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">发起人</span><span class="desc-value">{{ detail.paymentBy || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">发起时间</span><span class="desc-value">{{ detail.paymentAt ? formatDateTime(detail.paymentAt) : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">渠道流水号</span><span class="desc-value mono">{{ detail.channelNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">用户回填金额</span><span class="desc-value">{{ detail.userAmount !== '' ? `¥${money(detail.userAmount)}` : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">回填时间</span><span class="desc-value">{{ detail.userPaidAt ? formatDateTime(detail.userPaidAt) : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">错误次数</span><span class="desc-value">{{ detail.errorCount || 0 }}</span></div>
            <div v-if="detail.paymentFailReason" class="desc-item desc-wide"><span class="desc-label">失败原因</span><span class="desc-value text-red">{{ detail.paymentFailReason }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="actionVisible"
      :title="actionTitle"
      width="540px"
      :confirm-text="actionConfirmText"
      :confirm-loading="saving"
      @confirm="submitAction"
    >
      <div v-if="actionTarget" class="form-stack">
        <div class="target-card"><strong>{{ actionTarget.enterpriseName }}</strong><span>{{ actionTarget.creditCode }}</span></div>
        <div class="notice-box">{{ actionNotice }}</div>
        <p v-if="actionError" class="fs-12 text-red">{{ actionError }}</p>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="reviewVisible"
      :title="reviewType === 'approve' ? '初审通过' : '初审驳回'"
      width="560px"
      :confirm-loading="saving"
      :confirm-text="reviewType === 'approve' ? '确认通过' : '确认驳回'"
      @confirm="submitReview"
    >
      <div v-if="reviewTarget" class="form-stack">
        <div class="target-card"><strong>{{ reviewTarget.enterpriseName }}</strong><span>{{ reviewTarget.creditCode }}</span></div>
        <div class="notice-box" :class="{ danger: reviewType === 'reject' }">
          <span v-if="reviewType === 'approve'">初审通过后进入「待打款验证」，不会直接完成企业认证；需运营发起打款并由用户回填金额。</span>
          <span v-else>驳回后企业认证转「已驳回」，企业端按问题类别修改后重新提交；驳回不限次数。</span>
        </div>
        <div v-if="reviewType === 'reject'" class="form-item">
          <label class="form-label"><span class="required">*</span>驳回问题类别</label>
          <div class="category-options">
            <label v-for="option in rejectCategoryOptions" :key="option.value" class="category-option">
              <input v-model="reviewCategories" type="checkbox" :value="option.value" />
              <span>{{ option.label }}</span>
            </label>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label"><span v-if="reviewType === 'reject'" class="required">*</span>审核说明</label>
          <textarea v-model="reviewRemark" class="form-control" rows="4" :placeholder="reviewType === 'approve' ? '可填写初审通过说明' : '请填写驳回原因，将通知企业'"></textarea>
        </div>
        <p v-if="reviewError" class="fs-12 text-red">{{ reviewError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import StatusTabs from '../../../framework/components/StatusTabs.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { addTradeLog, mock, paginateRows, roundMoney } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const statusTabs = ['全部', '草稿', '待初审', '初审中', '待打款验证', '已驳回', '已通过']
const counts = reactive(Object.fromEntries(statusTabs.map((tab) => [tab, 0])))
const tabItems = computed(() => statusTabs.map((tab) => ({ label: tab, value: tab, count: counts[tab] })))
const activeTab = ref('全部')
let latestFilters = {}

const fields = [
  { key: 'kwEnterprise', label: '企业名称', placeholder: '请输入企业名称' },
  { key: 'kwCreditCode', label: '信用代码', placeholder: '请输入统一社会信用代码' },
  { key: 'status', label: '认证状态', type: 'select', options: statusTabs.slice(1).map((value) => ({ label: value, value })) },
]
const columns = [
  { key: 'id', label: '认证单号', width: 165 },
  { key: 'enterpriseName', label: '企业', minWidth: 250 },
  { key: 'legalPerson', label: '法人', width: 90 },
  { key: 'status', label: '认证状态', width: 110 },
  { key: 'paymentStatus', label: '打款状态', width: 100 },
  { key: 'submittedAt', label: '提交时间', width: 150 },
  { key: 'actions', label: '操作', width: 300, align: 'right' },
]

function money(value) {
  return Number(value || 0).toFixed(2)
}
function canStartPayment(row) {
  return row.status === '待打款验证' && row.paymentStatus === '待发起'
}
function canReStartPayment(row) {
  return row.status === '待打款验证' && row.paymentStatus === '已失败'
}
const rejectCategoryOptions = [
  { value: 'base-info', label: '企业基本信息' },
  { value: 'bank', label: '对公账户' },
]
function rejectCategoryText(categories) {
  if (!Array.isArray(categories) || categories.length === 0) return '-'
  return categories
    .map((value) => rejectCategoryOptions.find((option) => option.value === value)?.label || value)
    .join('、')
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  latestFilters = { ...filters }
  const result = await mock.query('enterpriseVerifyRecords', { page: 1, pageSize: 10000, sorter: { field: 'submittedAt', order: 'desc' } })
  counts.全部 = result.list.length
  for (const status of statusTabs.slice(1)) counts[status] = result.list.filter((row) => row.status === status).length
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (filters.kwEnterprise && !lower(row.enterpriseName).includes(lower(filters.kwEnterprise))) return false
    if (filters.kwCreditCode && !lower(row.creditCode).includes(lower(filters.kwCreditCode))) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function changeTab(tab) {
  const next = { ...latestFilters }
  if (tab === '全部') delete next.status
  else next.status = tab
  latestFilters = next
  activeTab.value = tab
  await listRef.value?.search(next)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = { ...row }
  detailVisible.value = true
}

const actionVisible = ref(false)
const actionType = ref('accept')
const actionTarget = ref(null)
const actionError = ref('')
const saving = ref(false)
const actionTitle = computed(() => ({ accept: '受理企业认证', pay: '发起对公打款', repay: '重新发起对公打款' }[actionType.value] || '企业认证操作'))
const actionConfirmText = computed(() => ({ accept: '确认受理', pay: '确认打款', repay: '确认重新打款' }[actionType.value] || '确认'))
const actionNotice = computed(() => ({
  accept: '受理后认证单进入「初审中」，由当前运营负责初审。',
  pay: `系统将向企业对公账户发起随机金额打款，本次金额为 ¥${money(paymentPreview.value)}，运营不可修改。`,
  repay: `重新发起将生成新的随机金额 ¥${money(paymentPreview.value)}，并重置用户回填次数。`,
}[actionType.value] || ''))
const paymentPreview = ref(0)

function randomAmount() {
  return roundMoney(0.01 + Math.random() * 0.99)
}
function openAction(type, row) {
  actionType.value = type
  actionTarget.value = row
  actionError.value = ''
  paymentPreview.value = type === 'accept' ? 0 : randomAmount()
  actionVisible.value = true
}

async function submitAction() {
  if (!actionTarget.value) return
  saving.value = true
  actionError.value = ''
  try {
    const current = await mock.get('enterpriseVerifyRecords', actionTarget.value.id)
    const now = new Date().toISOString()
    if (actionType.value === 'accept') {
      if (current.status !== '待初审') throw new Error(`当前状态为「${current.status}」，仅待初审可受理`)
      await mock.update('enterpriseVerifyRecords', current.id, { status: '初审中', reviewer: '运营专员', reviewedAt: now })
      await addTradeLog({ bizType: '认证单', bizId: current.id, action: '受理企业认证', beforeStatus: '待初审', afterStatus: '初审中', reason: '运营受理' })
      showToast('已受理')
    } else {
      if (current.status !== '待打款验证') throw new Error(`当前状态为「${current.status}」，仅待打款验证可发起打款`)
      if (actionType.value === 'pay' && current.paymentStatus !== '待发起') throw new Error('当前打款状态不可发起')
      if (actionType.value === 'repay' && current.paymentStatus !== '已失败') throw new Error('仅打款失败可重新发起')
      await mock.update('enterpriseVerifyRecords', current.id, {
        paymentStatus: '待验证',
        paymentAmount: paymentPreview.value,
        paymentAt: now,
        paymentBy: '运营专员',
        channelNo: `CH${Date.now()}`,
        errorCount: 0,
        paymentFailReason: '',
        userAmount: '',
        userPaidAt: '',
      })
      await addTradeLog({ bizType: '认证单', bizId: current.id, action: actionType.value === 'pay' ? '发起对公打款' : '重新发起对公打款', beforeStatus: '待打款验证', afterStatus: '待打款验证', reason: `打款金额 ¥${money(paymentPreview.value)}` })
      showToast(actionType.value === 'pay' ? '已发起打款，等待用户回填' : '已重新发起打款')
    }
    actionVisible.value = false
    await listRef.value?.refresh()
    if (detail.value?.id === current.id) detail.value = { ...(await mock.get('enterpriseVerifyRecords', current.id)) }
  } catch (error) {
    actionError.value = error.message || '操作失败，请重试'
  } finally {
    saving.value = false
  }
}

const reviewVisible = ref(false)
const reviewType = ref('approve')
const reviewTarget = ref(null)
const reviewRemark = ref('')
const reviewCategories = ref([])
const reviewError = ref('')
function openReview(type, row) {
  reviewType.value = type
  reviewTarget.value = row
  reviewRemark.value = ''
  reviewCategories.value = []
  reviewError.value = ''
  reviewVisible.value = true
}
async function submitReview() {
  const remark = reviewRemark.value.trim()
  if (reviewType.value === 'reject' && !remark) {
    reviewError.value = '请填写驳回原因'
    return
  }
  if (reviewType.value === 'reject' && reviewCategories.value.length === 0) {
    reviewError.value = '请选择驳回问题类别'
    return
  }
  saving.value = true
  reviewError.value = ''
  try {
    const current = await mock.get('enterpriseVerifyRecords', reviewTarget.value.id)
    if (current.status !== '初审中') throw new Error(`当前状态为「${current.status}」，仅初审中可操作`)
    if (reviewType.value === 'approve' && current.creditConflict) throw new Error('该企业信用代码已被其他账号认证，不可初审通过')
    const now = new Date().toISOString()
    await mock.update('enterpriseVerifyRecords', current.id, reviewType.value === 'approve'
      ? { status: '待打款验证', approvedAt: now, paymentStatus: '待发起', rejectReason: '', rejectCategories: [] }
      : { status: '已驳回', rejectReason: remark, rejectCategories: [...reviewCategories.value], approvedAt: '' })
    await addTradeLog({ bizType: '认证单', bizId: current.id, action: reviewType.value === 'approve' ? '企业认证初审通过' : '企业认证初审驳回', beforeStatus: '初审中', afterStatus: reviewType.value === 'approve' ? '待打款验证' : '已驳回', reason: remark || '初审通过' })
    reviewVisible.value = false
    showToast(reviewType.value === 'approve' ? '初审已通过，等待发起打款' : '已驳回')
    await listRef.value?.refresh()
    if (detail.value?.id === current.id) detail.value = { ...(await mock.get('enterpriseVerifyRecords', current.id)) }
  } catch (error) {
    reviewError.value = error.message || '操作失败，请重试'
  } finally {
    saving.value = false
  }
}

onMounted(() => listRef.value?.refresh())
onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.category-options { display: flex; flex-wrap: wrap; gap: var(--space-lg); padding-top: var(--space-xs); }
.category-option { display: inline-flex; align-items: center; gap: var(--space-xs); font-size: var(--fs-13); cursor: pointer; }
.sub { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-xs); margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.conflict { padding: 1px 6px; border-radius: var(--radius-full); background: var(--color-danger-soft); color: var(--color-danger); font-style: normal; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.status-cell { display: flex; flex-direction: row; align-items: center; gap: var(--space-sm); }
.target-card { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.desc-wide { grid-column: 1 / -1; }
</style>
