<template>
  <div class="member-verify-page">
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
      title="实名认证核验"
      description="查看实名核验结果，人工复核失败记录"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="20"
      :primary-count="3"
      empty-text="暂无符合条件的实名核验记录"
    >
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-memberId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-phone="{ value }">{{ maskMemberPhone(value) }}</template>
      <template #cell-name="{ value }">{{ maskMemberName(value) }}</template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-failureReason="{ row }"><span class="reason-text">{{ displayFailureReason(row) }}</span></template>
      <template #cell-submittedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-reviewedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button class="btn btn-text" type="button" @click="goMember(row)">查看会员</button>
          <template v-if="row.status === '失败'">
            <button class="btn btn-text" type="button" @click="openAction('approve', row)">通过</button>
            <button class="btn btn-text danger" type="button" @click="openAction('reject', row)">驳回</button>
          </template>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="实名核验详情" width="960px" :show-footer="false">
      <div v-if="detailLoading" class="state-card"><span class="spinner"></span>正在加载核验详情…</div>
      <div v-else-if="detailError" class="state-card error-card">
        <p class="text-red">{{ detailError }}</p>
        <button class="btn" type="button" @click="loadDetail(detailId)">重新加载</button>
      </div>
      <div v-else-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="detail-heading">
            <div>
              <strong>{{ detail.id }}</strong>
              <span>{{ detail.memberId }} · {{ maskMemberName(detail.name) }} · {{ maskMemberPhone(detail.phone) }}</span>
              <span>提交于 {{ formatDateTime(detail.submittedAt) }}</span>
            </div>
            <div class="status-cell"><StatusTag :status="detail.status" /><StatusTag :status="detailRealNameStatus" /></div>
          </div>
          <div class="detail-actions">
            <button class="btn btn-sm" type="button" @click="goMember(detail)">查看会员</button>
            <template v-if="detail.status === '失败'">
              <button class="btn btn-sm btn-primary" type="button" @click="openAction('approve', detail)">人工通过</button>
              <button class="btn btn-sm btn-danger" type="button" @click="openAction('reject', detail)">人工驳回</button>
            </template>
          </div>
        </div>

        <section class="detail-section">
          <h3>脱敏核验资料</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">记录 ID</span><span class="desc-value mono">{{ detail.id }}</span></div>
            <div class="desc-item"><span class="desc-label">会员 ID</span><span class="desc-value mono">{{ detail.memberId }}</span></div>
            <div class="desc-item"><span class="desc-label">手机号</span><span class="desc-value">{{ maskMemberPhone(detail.phone) }}</span></div>
            <div class="desc-item"><span class="desc-label">真实姓名</span><span class="desc-value">{{ maskMemberName(detail.name) }}</span></div>
            <div class="desc-item"><span class="desc-label">身份证号</span><span class="desc-value mono">{{ maskMemberIdNo(detail.idNo) }}</span></div>
            <div class="desc-item"><span class="desc-label">核验渠道</span><span class="desc-value">{{ detail.channel || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">核验状态</span><span class="desc-value"><StatusTag :status="detail.status" /></span></div>
            <div class="desc-item"><span class="desc-label">会员实名</span><span class="desc-value"><StatusTag :status="detailRealNameStatus" /></span></div>
            <div class="desc-item"><span class="desc-label">提交时间</span><span class="desc-value">{{ formatDateTime(detail.submittedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">审核时间</span><span class="desc-value">{{ formatDateTime(detail.reviewedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">认证时间</span><span class="desc-value">{{ formatDateTime(detail.verifiedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">操作人员</span><span class="desc-value">{{ detail.operator || '-' }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">审核说明</span><span class="desc-value">{{ detail.reviewRemark || '-' }}</span></div>
          </div>
          <div v-if="showFailureReason(detail)" class="notice-box danger"><strong>失败 / 驳回原因</strong><span>{{ detail.failureReason }}</span></div>
        </section>

        <section class="detail-section">
          <div class="section-title-row"><h3>该会员全部核验记录</h3><span>共 {{ detailHistory.length }} 条</span></div>
          <div v-if="detailHistory.length" class="history-list">
            <article v-for="record in detailHistory" :key="record.id" class="history-item" :class="{ current: record.id === detail.id }">
              <div class="history-heading">
                <div><strong class="mono">{{ record.id }}</strong><span v-if="record.id === detail.id" class="current-label">当前记录</span></div>
                <StatusTag :status="record.status" />
              </div>
              <div class="history-meta"><span>{{ record.channel || '-' }}</span><span>提交 {{ formatDateTime(record.submittedAt) }}</span><span>审核 {{ formatDateTime(record.reviewedAt) }}</span></div>
              <p v-if="showFailureReason(record)" class="history-reason">失败 / 驳回原因：{{ record.failureReason }}</p>
              <p>审核说明：{{ record.reviewRemark || '-' }}</p>
              <small>操作人员：{{ record.operator || '-' }}<template v-if="record.verifiedAt"> · 认证 {{ formatDateTime(record.verifiedAt) }}</template></small>
            </article>
          </div>
          <div v-else class="empty-line">暂无历史核验记录</div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="actionVisible"
      :title="actionConfig.title"
      width="580px"
      :confirm-text="actionConfig.confirmText"
      :confirm-loading="saving"
      @confirm="submitAction"
    >
      <div v-if="actionTarget" class="form-stack">
        <div class="action-target">
          <div><strong>{{ actionTarget.id }}</strong><span>{{ actionTarget.memberId }} · {{ maskMemberName(actionTarget.name) }} · {{ maskMemberPhone(actionTarget.phone) }}</span></div>
          <StatusTag :status="actionTarget.status" />
        </div>
        <div class="notice-box" :class="{ danger: actionType === 'reject' }">
          <span v-if="actionType === 'approve'">通过后当前记录转为已通过，并将会员实名人、身份证号与认证时间同步到会员档案。</span>
          <span v-else>驳回后当前记录转为已驳回，会员实名状态回到未实名，可由用户后续重新提交。</span>
        </div>
        <div class="form-item">
          <label class="form-label"><span v-if="actionType === 'reject'" class="required">*</span>{{ actionConfig.reasonLabel }}</label>
          <textarea v-model="reviewRemark" class="form-control action-reason" rows="4" :placeholder="actionConfig.placeholder"></textarea>
        </div>
        <p v-if="actionError" class="fs-12 text-red">{{ actionError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import {
  addTradeLog,
  getMemberRealNameStatus,
  maskMemberIdNo,
  maskMemberName,
  maskMemberPhone,
  mock,
  paginateRows,
} from '../mock.js'

const router = useRouter()
const route = useRoute()
const listRef = ref(null)
const statusTabs = ['全部', '审核中', '失败', '已通过', '已驳回']
const channels = ['公安二要素 + 人脸比对', '身份证二要素核验']
function routeStatus() {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const value = String(raw || '')
  return statusTabs.includes(value) && value !== '全部' ? value : ''
}
const initialStatus = routeStatus()
const activeTab = ref(initialStatus || '全部')
const counts = reactive(Object.fromEntries(statusTabs.map((tab) => [tab, 0])))
let latestFilters = initialStatus ? { status: initialStatus } : {}

const fields = [
  { key: 'keyword', label: '关键词', placeholder: '会员 ID / 手机号' },
  { key: 'status', label: '核验状态', type: 'select', options: statusTabs.slice(1).map((value) => ({ label: value, value })) },
  { key: 'channel', label: '核验渠道', type: 'select', options: channels.map((value) => ({ label: value, value })) },
  { key: 'submittedAt', label: '提交时间', type: 'dateRange', width: 330 },
]
const columns = [
  { key: 'id', label: '记录 ID', width: 125 },
  { key: 'memberId', label: '会员', width: 115 },
  { key: 'phone', label: '手机号', width: 140 },
  { key: 'name', label: '姓名', width: 90 },
  { key: 'channel', label: '核验渠道', minWidth: 190 },
  { key: 'status', label: '状态', width: 95 },
  { key: 'failureReason', label: '失败原因', minWidth: 190 },
  { key: 'submittedAt', label: '提交时间', width: 150 },
  { key: 'reviewedAt', label: '审核时间', width: 150 },
  { key: 'actions', label: '操作', width: 265, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
function showFailureReason(record) {
  return ['失败', '已驳回'].includes(record?.status) && Boolean(record?.failureReason)
}
function displayFailureReason(record) {
  return showFailureReason(record) ? record.failureReason : '-'
}

async function request(params) {
  const { page = 1, pageSize = 20, ...filters } = params
  latestFilters = { ...filters }
  activeTab.value = filters.status || '全部'
  const result = await mock.query('memberVerifyRecords', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'submittedAt', order: 'desc' },
  })
  const keyword = String(filters.keyword || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (filters.channel && row.channel !== filters.channel) return false
    if (keyword && !`${row.id} ${row.memberId} ${row.phone}`.toLowerCase().includes(keyword)) return false
    if (!inDateRange(row.submittedAt, filters.submittedAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('memberVerifyRecords', { page: 1, pageSize: 10000 })
    const next = { 全部: result.list.length }
    for (const status of statusTabs.slice(1)) next[status] = result.list.filter((row) => row.status === status).length
    Object.assign(counts, next)
  } catch (error) {
    console.error('[MemberVerify] 状态统计加载失败', error)
    showToast('实名核验状态数量加载失败，请重试')
  }
}
function refreshPage() {
  return Promise.all([listRef.value?.refresh(), loadCounts()])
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
    console.error('[MemberVerify] 状态筛选失败', error)
    showToast('实名核验筛选失败，请重试')
  }
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailId = ref('')
const detail = ref(null)
const detailMember = ref(null)
const detailHistory = ref([])
let detailRequestId = 0
const detailRealNameStatus = computed(() => detailMember.value
  ? getMemberRealNameStatus(detailMember.value, detailHistory.value)
  : '未实名')

async function loadDetail(id) {
  if (!id) return
  const requestId = ++detailRequestId
  detailId.value = id
  detailLoading.value = true
  detailError.value = ''
  try {
    const current = await mock.get('memberVerifyRecords', id)
    const [member, history] = await Promise.all([
      mock.get('members', current.memberId),
      mock.query('memberVerifyRecords', { page: 1, pageSize: 10000, memberId: current.memberId, sorter: { field: 'submittedAt', order: 'desc' } }),
    ])
    if (requestId !== detailRequestId) return
    detail.value = current
    detailMember.value = member
    detailHistory.value = history.list
  } catch (error) {
    console.error('[MemberVerify] 核验详情加载失败', error)
    if (requestId === detailRequestId) detailError.value = error.message || '核验详情加载失败，请重试'
  } finally {
    if (requestId === detailRequestId) detailLoading.value = false
  }
}
function openDetail(row) {
  detailId.value = row.id
  detail.value = null
  detailMember.value = null
  detailHistory.value = []
  detailVisible.value = true
  return loadDetail(row.id)
}

async function goMember(row) {
  try {
    await router.push({ path: '/admin/member-list', query: { memberId: row.memberId } })
  } catch (error) {
    console.error('[MemberVerify] 会员页面跳转失败', error)
    showToast('会员页面跳转失败，请重试')
  }
}

const actionVisible = ref(false)
const actionType = ref('approve')
const actionTarget = ref(null)
const reviewRemark = ref('')
const actionError = ref('')
const saving = ref(false)
const actionConfig = computed(() => actionType.value === 'approve'
  ? { title: '人工通过实名认证', confirmText: '确认通过', reasonLabel: '通过说明（选填）', placeholder: '可填写人工复核说明' }
  : { title: '人工驳回实名认证', confirmText: '确认驳回', reasonLabel: '驳回原因', placeholder: '请填写驳回的具体原因' })

function openAction(type, row) {
  actionType.value = type
  actionTarget.value = row
  reviewRemark.value = ''
  actionError.value = ''
  actionVisible.value = true
}

async function refreshAfterMutation(recordId) {
  const jobs = [listRef.value?.refresh(), loadCounts()]
  if (detailVisible.value && detailId.value === recordId) jobs.push(loadDetail(recordId))
  await Promise.all(jobs)
}

async function submitAction() {
  if (!actionTarget.value) return
  actionError.value = ''
  const remark = reviewRemark.value.trim()
  if (actionType.value === 'reject' && !remark) {
    actionError.value = '请填写驳回原因'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('memberVerifyRecords', actionTarget.value.id)
    if (current.status !== '失败') {
      throw new Error(`核验记录当前为“${current.status}”，仅失败记录可人工复核`)
    }
    const member = await mock.get('members', current.memberId)
    const approved = actionType.value === 'approve'
    const now = new Date().toISOString()
    const nextStatus = approved ? '已通过' : '已驳回'
    const nextRemark = approved ? remark || '人工复核通过' : remark
    await mock.update('memberVerifyRecords', current.id, {
      status: nextStatus,
      reviewedAt: now,
      verifiedAt: approved ? now : '',
      operator: '系统管理员',
      reviewRemark: nextRemark,
      ...(!approved ? { failureReason: remark } : {}),
    })
    await mock.update('members', member.id, {
      realNameAuth: approved ? { name: current.name, idNo: current.idNo, verifiedAt: now } : null,
    })
    await addTradeLog({
      bizType: '会员',
      bizId: member.id,
      action: approved ? '实名核验人工通过' : '实名核验人工驳回',
      beforeStatus: current.status,
      afterStatus: nextStatus,
      reason: nextRemark,
    })
    actionVisible.value = false
    showToast(approved ? '实名核验已通过，会员实名资料已同步' : '实名核验已驳回，会员已回到未实名状态')
    await refreshAfterMutation(current.id)
  } catch (error) {
    console.error('[MemberVerify] 人工复核失败', error)
    actionError.value = error.message || '人工复核失败，请重试'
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
  const status = routeStatus()
  if (status && status !== activeTab.value) {
    activeTab.value = status
    latestFilters = { ...latestFilters, status }
    listRef.value?.search(latestFilters)
    loadCounts()
  } else {
    refreshPage()
  }
  if (detailVisible.value && detailId.value) loadDetail(detailId.value)
})
onMounted(() => {
  loadCounts()
  if (initialStatus) listRef.value?.search({ status: initialStatus })
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.status-tabs .tabs-item { display: inline-flex; flex: 0 0 auto; align-items: center; white-space: nowrap; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.reason-text { display: block; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-hero { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-heading { display: flex; align-items: flex-start; justify-content: space-between; flex: 1; gap: var(--space-lg); }
.detail-heading > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-heading strong { font-family: var(--font-mono); font-size: var(--fs-20); }
.detail-heading span { color: var(--text-muted); font-size: var(--fs-12); }
.status-cell, .detail-actions { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-sm); }
.detail-section { padding-top: var(--space-lg); border-top: 1px solid var(--border-lighter); }
.detail-section h3 { margin: 0 0 var(--space-lg); color: var(--text-main); font-size: var(--fs-14); font-weight: 600; }
.desc-wide { grid-column: 1 / -1; }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); margin-top: var(--space-lg); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.section-title-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.section-title-row > span { color: var(--text-muted); font-size: var(--fs-12); }
.history-list { display: flex; flex-direction: column; gap: var(--space-md); }
.history-item { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.history-item.current { border-color: var(--color-primary); background: var(--color-primary-soft); }
.history-heading { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.history-heading > div { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-sm); }
.current-label { padding: 2px 7px; border-radius: var(--radius-full); background: var(--color-primary-soft); color: var(--color-primary); font-size: var(--fs-12); }
.history-item.current .current-label { background: var(--bg-card); }
.history-meta { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-sm) var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.history-item p { color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.history-item .history-reason { color: var(--color-danger); }
.history-item small { color: var(--text-muted); font-size: var(--fs-12); }
.empty-line { padding: var(--space-xl); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-13); text-align: center; }
.error-card { flex-direction: column; }
.action-target { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-target > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.action-target strong { font-family: var(--font-mono); }
.action-target span { color: var(--text-muted); font-size: var(--fs-12); }
.action-reason { min-height: 96px; resize: vertical; }
@media (max-width: 768px) {
  .detail-hero, .detail-heading { flex-direction: column; }
  .desc-wide { grid-column: auto; }
  .history-meta { align-items: flex-start; flex-direction: column; }
}
</style>
