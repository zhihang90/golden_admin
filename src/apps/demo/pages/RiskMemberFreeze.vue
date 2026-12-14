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
      title="会员冻结"
      description="管理因风控命中的会员冻结记录，支持人工冻结、解冻与全流程追溯"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无会员冻结记录"
    >
      <template #toolbar>
        <div class="summary-line">
          <span>冻结中 <strong class="text-red">{{ summary.frozen }}</strong> 人</span>
          <span>高风险 <strong class="text-red">{{ summary.high }}</strong> 人</span>
          <span>已解冻 <strong>{{ summary.unfrozen }}</strong> 人</span>
        </div>
        <button class="btn btn-sm btn-primary" type="button" @click="openFreeze">冻结会员</button>
      </template>
      <template #cell-memberName="{ row }">
        <div class="id-cell">
          <strong>{{ row.memberName }}</strong>
          <span>{{ row.phone }} · {{ row.memberId }}</span>
        </div>
      </template>
      <template #cell-reason="{ value }">
        <span class="reason-text" :title="value">{{ value }}</span>
      </template>
      <template #cell-source="{ value }"><span class="source-chip">{{ value }}</span></template>
      <template #cell-riskLevel="{ value }"><StatusTag :status="value" /></template>
      <template #cell-frozenAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status === '冻结中'" class="btn btn-text" type="button" @click="openUnfreeze(row)">解冻</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="会员冻结详情" width="720px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong>{{ detail.memberName }}（{{ detail.memberId }}）</strong>
            <span>{{ detail.phone }} · 冻结于 {{ formatDateTime(detail.frozenAt) }}</span>
          </div>
          <StatusTag :status="detail.status" />
        </div>
        <section class="detail-section">
          <h3>冻结信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">冻结单号</span><span class="desc-value mono">{{ detail.id }}</span></div>
            <div class="desc-item"><span class="desc-label">冻结来源</span><span class="desc-value">{{ detail.source }}</span></div>
            <div class="desc-item"><span class="desc-label">风险等级</span><span class="desc-value">{{ detail.riskLevel }}</span></div>
            <div class="desc-item"><span class="desc-label">关联订单</span><span class="desc-value mono">{{ detail.relatedOrderId }}</span></div>
            <div class="desc-item"><span class="desc-label">操作人</span><span class="desc-value">{{ detail.operator }}</span></div>
            <div class="desc-item"><span class="desc-label">冻结时间</span><span class="desc-value">{{ formatDateTime(detail.frozenAt) }}</span></div>
          </div>
        </section>
        <section class="detail-section">
          <h3>冻结原因</h3>
          <div class="notice-box danger">{{ detail.reason }}</div>
        </section>
        <section v-if="detail.status === '已解冻'" class="detail-section">
          <h3>解冻信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">解冻时间</span><span class="desc-value">{{ formatDateTime(detail.unfrozenAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">操作人</span><span class="desc-value">{{ detail.unfreezeOperator }}</span></div>
            <div class="desc-item"><span class="desc-label">解冻说明</span><span class="desc-value">{{ detail.unfreezeReason }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="freezeVisible"
      title="冻结会员"
      width="600px"
      :confirm-loading="saving"
      confirm-text="确认冻结"
      @confirm="submitFreeze"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>选择会员</label>
          <ProSelect v-model="freezeForm.memberId" class="form-control">
            <option value="">请选择需要冻结的会员</option>
            <option v-for="member in freezableMembers" :key="member.id" :value="member.id">
              {{ member.name }} · {{ maskPhone(member.phone) }} · {{ member.id }}
            </option>
          </ProSelect>
        </div>
        <div class="form-grid">
          <div class="form-item">
            <label class="form-label">冻结来源</label>
            <ProSelect v-model="freezeForm.source" class="form-control">
              <option value="人工冻结">人工冻结</option>
              <option value="风险举报">风险举报</option>
              <option value="客服工单">客服工单</option>
            </ProSelect>
          </div>
          <div class="form-item">
            <label class="form-label">风险等级</label>
            <ProSelect v-model="freezeForm.riskLevel" class="form-control">
              <option value="高">高</option>
              <option value="中">中</option>
              <option value="低">低</option>
            </ProSelect>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>冻结原因</label>
          <textarea v-model="freezeForm.reason" class="form-control" rows="3" placeholder="请填写冻结原因，将同步至操作审计"></textarea>
        </div>
        <div class="notice-box danger">冻结后该会员无法下单与提现，已有订单不受影响；可在列表操作中解冻。</div>
        <p v-if="errorMessage" class="fs-12 text-red">{{ errorMessage }}</p>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="unfreezeVisible"
      title="解冻会员"
      width="540px"
      :confirm-loading="saving"
      confirm-text="确认解冻"
      @confirm="submitUnfreeze"
    >
      <div v-if="activeRow" class="form-stack">
        <div class="action-brief">
          <div><span>会员</span><strong>{{ activeRow.memberName }}（{{ activeRow.memberId }}）</strong></div>
          <div><span>冻结时间</span><strong>{{ formatDateTime(activeRow.frozenAt) }}</strong></div>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>解冻说明</label>
          <textarea v-model="unfreezeReason" class="form-control" rows="3" placeholder="请填写解冻原因或复核结论"></textarea>
        </div>
        <div class="notice-box">解冻后会员可恢复下单，本次冻结记录会保留在审计日志中。</div>
        <p v-if="errorMessage" class="fs-12 text-red">{{ errorMessage }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { onActivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const sources = ['风控规则自动触发', '异常登录检测', '人工冻结', '风控订单处置', '风险举报', '客服工单']
const tabs = [
  { label: '全部', value: '全部' },
  { label: '冻结中', value: '冻结中' },
  { label: '已解冻', value: '已解冻' },
]
const activeTab = ref('全部')
const counts = reactive({ 全部: 0, 冻结中: 0, 已解冻: 0 })
const summary = reactive({ frozen: 0, high: 0, unfrozen: 0 })

const fields = [
  { key: 'kwMember', label: '会员', placeholder: '请输入会员姓名或编号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'kwReason', label: '冻结原因', placeholder: '请输入冻结原因' },
  { key: 'source', label: '冻结来源', type: 'select', options: sources.map((value) => ({ label: value, value })) },
  { key: 'riskLevel', label: '风险等级', type: 'select', options: ['高', '中', '低'].map((value) => ({ label: value, value })) },
  { key: 'frozenAt', label: '冻结时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'memberName', label: '会员 / 手机号', minWidth: 200 },
  { key: 'reason', label: '冻结原因', minWidth: 220 },
  { key: 'source', label: '冻结来源', width: 140 },
  { key: 'relatedOrderId', label: '关联订单', width: 160 },
  { key: 'riskLevel', label: '风险等级', width: 100, align: 'center' },
  { key: 'frozenAt', label: '冻结时间', width: 150 },
  { key: 'operator', label: '操作人', width: 140 },
  { key: 'status', label: '状态', width: 90 },
  { key: 'actions', label: '操作', width: 110, align: 'right' },
]

function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
function maskPhone(value) {
  const phone = String(value || '')
  return /^\d{11}$/.test(phone) ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone
}
function maskName(value) {
  const name = String(value || '')
  if (!name || name.includes('*') || name.length <= 1) return name
  return `${name.slice(0, 1)}${'*'.repeat(name.length - 1)}`
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('riskFreezeRecords', { page: 1, pageSize: 10000 })
  counts.全部 = result.list.length
  counts.冻结中 = result.list.filter((row) => row.status === '冻结中').length
  counts.已解冻 = result.list.filter((row) => row.status === '已解冻').length
  summary.frozen = counts.冻结中
  summary.high = result.list.filter((row) => row.status === '冻结中' && row.riskLevel === '高').length
  summary.unfrozen = counts.已解冻

  const kwMember = String(filters.kwMember || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const kwReason = String(filters.kwReason || '').trim().toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
      if (filters.source && row.source !== filters.source) return false
      if (filters.riskLevel && row.riskLevel !== filters.riskLevel) return false
      if (kwMember && !`${row.memberName ?? ''} ${row.memberId ?? ''}`.toLowerCase().includes(kwMember)) return false
      if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
      if (kwReason && !String(row.reason ?? '').toLowerCase().includes(kwReason)) return false
      if (!inDateRange(row.frozenAt, filters.frozenAt)) return false
      return true
    })
    .sort((a, b) => String(b.frozenAt).localeCompare(String(a.frozenAt)))
  return paginateRows(rows, page, pageSize)
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  await listRef.value?.search({})
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = { ...row }
  detailVisible.value = true
}

const saving = ref(false)
const errorMessage = ref('')
const freezableMembers = ref([])

async function loadMembers() {
  try {
    const result = await mock.query('members', { page: 1, pageSize: 10000 })
    freezableMembers.value = result.list
      .filter((member) => member.accountStatus !== 'frozen')
      .map((member) => ({ id: member.id, name: maskName(member.name), phone: member.phone }))
  } catch (error) {
    console.error('[RiskMemberFreeze] 会员加载失败', error)
  }
}

const freezeVisible = ref(false)
const freezeForm = reactive({ memberId: '', source: '人工冻结', riskLevel: '高', reason: '' })
function openFreeze() {
  freezeForm.memberId = ''
  freezeForm.source = '人工冻结'
  freezeForm.riskLevel = '高'
  freezeForm.reason = ''
  errorMessage.value = ''
  freezeVisible.value = true
}

async function submitFreeze() {
  errorMessage.value = ''
  if (!freezeForm.memberId) {
    errorMessage.value = '请选择需要冻结的会员'
    return
  }
  if (!freezeForm.reason.trim()) {
    errorMessage.value = '请填写冻结原因'
    return
  }
  saving.value = true
  try {
    const records = await mock.query('riskFreezeRecords', { page: 1, pageSize: 10000 })
    if (records.list.some((row) => row.memberId === freezeForm.memberId && row.status === '冻结中')) {
      errorMessage.value = '该会员已冻结'
      return
    }
    const member = freezableMembers.value.find((item) => item.id === freezeForm.memberId)
    await mock.create('riskFreezeRecords', {
      id: `FR${String(Date.now()).slice(-10)}`,
      memberId: freezeForm.memberId,
      memberName: member ? member.name : freezeForm.memberId,
      phone: member ? maskPhone(member.phone) : '',
      reason: freezeForm.reason.trim(),
      source: freezeForm.source,
      relatedOrderId: '-',
      riskLevel: freezeForm.riskLevel,
      status: '冻结中',
      frozenAt: new Date().toISOString(),
      operator: '系统管理员',
      unfrozenAt: '',
      unfreezeReason: '',
      unfreezeOperator: '',
    })
    await mock.update('members', freezeForm.memberId, { accountStatus: 'frozen' })
    freezeVisible.value = false
    showToast('会员已冻结')
    await Promise.all([listRef.value?.refresh(), loadMembers()])
  } catch (error) {
    console.error('[RiskMemberFreeze] 冻结失败', error)
    errorMessage.value = error.message || '冻结失败，请重试'
  } finally {
    saving.value = false
  }
}

const unfreezeVisible = ref(false)
const activeRow = ref(null)
const unfreezeReason = ref('')
function openUnfreeze(row) {
  activeRow.value = row
  unfreezeReason.value = ''
  errorMessage.value = ''
  unfreezeVisible.value = true
}

async function submitUnfreeze() {
  if (!activeRow.value) return
  errorMessage.value = ''
  if (!unfreezeReason.value.trim()) {
    errorMessage.value = '请填写解冻说明'
    return
  }
  saving.value = true
  try {
    await mock.update('riskFreezeRecords', activeRow.value.id, {
      status: '已解冻',
      unfrozenAt: new Date().toISOString(),
      unfreezeReason: unfreezeReason.value.trim(),
      unfreezeOperator: '系统管理员',
    })
    const memberRes = await mock.query('members', { page: 1, pageSize: 10000 })
    const member = memberRes.list.find((item) => item.id === activeRow.value.memberId)
    if (member) await mock.update('members', member.id, { accountStatus: 'normal' })
    unfreezeVisible.value = false
    showToast('会员已解冻')
    await Promise.all([listRef.value?.refresh(), loadMembers()])
  } catch (error) {
    console.error('[RiskMemberFreeze] 解冻失败', error)
    errorMessage.value = error.message || '解冻失败，请重试'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  listRef.value?.refresh()
  loadMembers()
})
onActivated(() => {
  listRef.value?.refresh()
  loadMembers()
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.summary-line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary-line strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
.text-red { color: var(--color-danger); }
.id-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.id-cell strong { font-size: var(--fs-13); }
.id-cell span { color: var(--text-muted); font-size: var(--fs-12); }
.reason-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-secondary); font-size: var(--fs-13); }
.source-chip { display: inline-flex; align-items: center; height: 22px; padding: 0 var(--space-sm); border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-12); }
.mono { font-family: var(--font-mono); }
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
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.action-brief { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }
</style>
