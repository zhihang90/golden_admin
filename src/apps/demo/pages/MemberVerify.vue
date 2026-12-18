<template>
  <div class="member-verify-page">
    <StatusTabs :tabs="tabItems" v-model="activeTab" @change="changeTab" />

    <ListPage
      ref="listRef"
      title="实名认证核验"
      description="查看系统自动核验结果，管理端只读"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="20"
      empty-text="暂无符合条件的实名核验记录"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('个人客户认证')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-memberId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-phone="{ value }">{{ value }}</template>
      <template #cell-name="{ value }">{{ value }}</template>
      <template #cell-idNo="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-faceStatus="{ value }"><StatusTag :status="value" /></template>
      <template #cell-eSignStatus="{ value }"><StatusTag :status="value" /></template>
      <template #cell-submittedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-verifiedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button class="btn btn-text" type="button" @click="goMember(row)">查看会员</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="实名核验详情" width="860px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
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
              <span>{{ detail.memberId }} · {{ detail.name }} · {{ detail.phone }}</span>
              <span>提交于 {{ formatDateTime(detail.submittedAt) }}</span>
            </div>
            <StatusTag :status="detail.status" />
          </div>
          <button class="btn btn-sm" type="button" @click="goMember(detail)">查看会员</button>
        </div>

        <section class="detail-section">
          <h3>核验资料</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">记录编号</span><span class="desc-value mono">{{ detail.id }}</span></div>
            <div class="desc-item"><span class="desc-label">会员编号</span><span class="desc-value mono">{{ detail.memberId }}</span></div>
            <div class="desc-item"><span class="desc-label">手机号</span><span class="desc-value">{{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">姓名</span><span class="desc-value">{{ detail.name }}</span></div>
            <div class="desc-item"><span class="desc-label">身份证号</span><span class="desc-value mono">{{ detail.idNo }}</span></div>
            <div class="desc-item"><span class="desc-label">实名状态</span><span class="desc-value"><StatusTag :status="detail.status" /></span></div>
            <div class="desc-item"><span class="desc-label">人脸核验</span><span class="desc-value"><StatusTag :status="detail.faceStatus" /></span></div>
            <div class="desc-item"><span class="desc-label">电子签</span><span class="desc-value"><StatusTag :status="detail.eSignStatus" /></span></div>
            <div class="desc-item"><span class="desc-label">提交时间</span><span class="desc-value">{{ formatDateTime(detail.submittedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">认证时间</span><span class="desc-value">{{ formatDateTime(detail.verifiedAt) }}</span></div>
          </div>
        </section>

        <section class="detail-section">
          <div class="section-title-row"><h3>该会员全部核验记录</h3><span>共 {{ detailHistory.length }} 条</span></div>
          <div v-if="detailHistory.length" class="history-list">
            <article v-for="record in detailHistory" :key="record.id" class="history-item" :class="{ current: record.id === detail.id }">
              <div class="history-heading">
                <div><strong class="mono">{{ record.id }}</strong><span v-if="record.id === detail.id" class="current-label">当前记录</span></div>
                <StatusTag :status="record.status" />
              </div>
              <div class="history-meta">
                <span>人脸 {{ record.faceStatus }}</span>
                <span>电子签 {{ record.eSignStatus }}</span>
                <span>提交 {{ formatDateTime(record.submittedAt) }}</span>
                <span>认证 {{ formatDateTime(record.verifiedAt) }}</span>
              </div>
            </article>
          </div>
          <div v-else class="empty-line">暂无历史核验记录</div>
        </section>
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
import StatusTabs from '../../../framework/components/StatusTabs.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const router = useRouter()
const route = useRoute()
const listRef = ref(null)
const statusTabs = ['全部', '认证中', '已认证']
const counts = reactive(Object.fromEntries(statusTabs.map((tab) => [tab, 0])))
const tabItems = computed(() => statusTabs.map((tab) => ({ label: tab, value: tab, count: counts[tab] })))

function routeStatus() {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const value = String(raw || '')
  return statusTabs.includes(value) && value !== '全部' ? value : ''
}
const initialStatus = routeStatus()
const activeTab = ref(initialStatus || '全部')
let latestFilters = initialStatus ? { status: initialStatus } : {}

const fields = [
  { key: 'kwMemberNo', label: '会员编号', placeholder: '请输入会员编号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'kwName', label: '姓名', placeholder: '请输入姓名' },
  { key: 'status', label: '实名状态', type: 'select', options: statusTabs.slice(1).map((value) => ({ label: value, value })) },
  { key: 'submittedAt', label: '提交时间', type: 'dateRange', width: 330 },
]
const columns = [
  { key: 'id', label: '记录编号', width: 125 },
  { key: 'memberId', label: '会员编号', width: 115 },
  { key: 'phone', label: '手机号', width: 140 },
  { key: 'name', label: '姓名', width: 90 },
  { key: 'idNo', label: '身份证号', minWidth: 170 },
  { key: 'status', label: '实名状态', width: 100 },
  { key: 'faceStatus', label: '人脸核验', width: 100 },
  { key: 'eSignStatus', label: '电子签', width: 100 },
  { key: 'submittedAt', label: '提交时间', width: 150 },
  { key: 'verifiedAt', label: '认证时间', width: 150 },
  { key: 'actions', label: '操作', width: 160, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 20, ...filters } = params
  latestFilters = { ...filters }
  const result = await mock.query('memberVerifyRecords', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'submittedAt', order: 'desc' },
  })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (filters.kwMemberNo && !lower(row.memberId).includes(lower(filters.kwMemberNo))) return false
    if (filters.kwPhone && !lower(row.phone).includes(lower(filters.kwPhone))) return false
    if (filters.kwName && !lower(row.name).includes(lower(filters.kwName))) return false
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
const detailHistory = ref([])
let detailRequestId = 0

async function loadDetail(id) {
  if (!id) return
  const requestId = ++detailRequestId
  detailId.value = id
  detailLoading.value = true
  detailError.value = ''
  try {
    const current = await mock.get('memberVerifyRecords', id)
    const history = await mock.query('memberVerifyRecords', {
      page: 1,
      pageSize: 10000,
      memberId: current.memberId,
      sorter: { field: 'submittedAt', order: 'desc' },
    })
    if (requestId !== detailRequestId) return
    detail.value = current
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
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-hero { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-heading { display: flex; align-items: flex-start; justify-content: space-between; flex: 1; gap: var(--space-lg); }
.detail-heading > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-heading strong { font-family: var(--font-mono); font-size: var(--fs-20); }
.detail-heading span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section { padding-top: var(--space-lg); border-top: 1px solid var(--border-lighter); }
.detail-section h3 { margin: 0 0 var(--space-lg); color: var(--text-main); font-size: var(--fs-14); font-weight: 600; }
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
.empty-line { padding: var(--space-xl); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-13); text-align: center; }
.error-card { flex-direction: column; }
@media (max-width: 768px) {
  .detail-hero, .detail-heading { flex-direction: column; }
  .history-meta { align-items: flex-start; flex-direction: column; }
}
</style>
