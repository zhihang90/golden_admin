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
      title="风控订单"
      description="集中处置命中风控规则的销售订单，支持放行、拦截与冻结会员"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      :primary-count="5"
      empty-text="暂无风控订单"
    >
      <template #toolbar>
        <div class="summary-line">
          <span>待处理 <strong class="text-orange">{{ summary.pending }}</strong> 笔</span>
          <span>高风险待处理 <strong class="text-red">{{ summary.highPending }}</strong> 笔</span>
          <span>已拦截 <strong>{{ summary.blocked }}</strong> 笔</span>
          <span>已冻结 <strong>{{ summary.frozen }}</strong> 笔</span>
        </div>
      </template>
      <template #cell-id="{ row }">
        <div class="id-cell"><strong>{{ row.id }}</strong><span>{{ row.scene }} · {{ row.sourceOrderId }}</span></div>
      </template>
      <template #cell-memberName="{ row }">
        <div class="id-cell"><strong>{{ row.memberName }}</strong><span>{{ row.phone }}</span></div>
      </template>
      <template #cell-amount="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
      <template #cell-riskScore="{ row }">
        <div class="score-cell">
          <span class="score" :class="row.riskLevel === '高' ? 'high' : row.riskLevel === '中' ? 'mid' : 'low'">{{ row.riskScore }}</span>
          <StatusTag :status="row.riskLevel" />
        </div>
      </template>
      <template #cell-hitRules="{ row }">
        <div class="rules-cell"><span>{{ row.hitRule }}</span></div>
      </template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status === '待处理'" class="btn btn-text" type="button" @click="openHandle(row)">处理</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="风控订单详情" width="760px" :show-footer="false">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong>{{ detail.id }}</strong>
            <span>{{ detail.sourceOrderId }} · {{ formatDateTime(detail.createdAt) }}</span>
          </div>
          <StatusTag :status="detail.status" />
        </div>
        <section class="detail-section">
          <h3>订单与会员</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">触发场景</span><span class="desc-value">{{ detail.scene }}</span></div>
            <div class="desc-item"><span class="desc-label">关联单据号</span><span class="desc-value mono">{{ detail.sourceOrderId }}</span></div>
            <div class="desc-item"><span class="desc-label">订单金额</span><span class="desc-value amount">¥{{ money(detail.amount) }}</span></div>
            <div class="desc-item"><span class="desc-label">会员</span><span class="desc-value">{{ detail.memberName }}（{{ detail.memberId }}）</span></div>
            <div class="desc-item"><span class="desc-label">联系电话</span><span class="desc-value">{{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">风险评分</span><span class="desc-value">{{ detail.riskScore }} 分 · {{ detail.riskLevel }}风险</span></div>
            <div class="desc-item"><span class="desc-label">处理人</span><span class="desc-value">{{ detail.handledBy || '待处理' }}</span></div>
          </div>
        </section>
        <section class="detail-section">
          <h3>命中规则</h3>
          <ul class="rule-list">
            <li>
              <span class="rule-dot"></span>
              <div class="rule-text"><strong>{{ detail.hitRule }}</strong><span>{{ detail.hitRuleDetail }}</span></div>
            </li>
          </ul>
        </section>
        <section class="detail-section">
          <h3>处置记录</h3>
          <div class="timeline">
            <div class="timeline-item">
              <span class="timeline-dot"></span>
              <div><strong>命中风控规则</strong><span>{{ formatDateTime(detail.createdAt) }} · 系统自动检测</span></div>
            </div>
            <div v-if="detail.handledAt" class="timeline-item">
              <span class="timeline-dot done"></span>
              <div><strong>{{ detail.status }}</strong><span>{{ formatDateTime(detail.handledAt) }} · {{ detail.handledBy }}</span></div>
            </div>
          </div>
          <div v-if="detail.remark" class="notice-box">{{ detail.remark }}</div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="handleVisible"
      title="处置风控订单"
      width="580px"
      :confirm-loading="saving"
      confirm-text="确认处置"
      @confirm="submitHandle"
    >
      <div v-if="activeRow" class="form-stack">
        <div class="action-brief">
          <div><span>风控订单</span><strong>{{ activeRow.id }}</strong></div>
          <div><span>订单金额</span><strong>¥{{ money(activeRow.amount) }}</strong></div>
          <div><span>风险等级</span><strong>{{ activeRow.riskLevel }}</strong></div>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>处置结果</label>
          <div class="radio-group">
            <label v-for="option in handleOptions" :key="option.value" class="radio-item" :class="{ active: handleForm.result === option.value }">
              <input v-model="handleForm.result" type="radio" :value="option.value" />
              <span>{{ option.label }}</span>
            </label>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label"><span v-if="handleForm.result !== '已放行'" class="required">*</span>处置说明</label>
          <textarea v-model="handleForm.remark" class="form-control" rows="3" :placeholder="handlePlaceholder"></textarea>
        </div>
        <div class="notice-box" :class="{ danger: handleForm.result !== '已放行' }">{{ handleNotice }}</div>
        <p v-if="handleError" class="fs-12 text-red">{{ handleError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const tabs = [
  { label: '全部', value: '全部' },
  { label: '待处理', value: '待处理' },
  { label: '已拦截', value: '已拦截' },
  { label: '已放行', value: '已放行' },
  { label: '已冻结', value: '已冻结' },
]
const route = useRoute()
function routeStatus() {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const value = String(raw || '')
  return tabs.some((tab) => tab.value === value) ? value : ''
}
const activeTab = ref(routeStatus() || '待处理')
const counts = reactive({ 全部: 0, 待处理: 0, 已拦截: 0, 已放行: 0, 已冻结: 0 })
const summary = reactive({ pending: 0, highPending: 0, blocked: 0, frozen: 0 })

const fields = [
  { key: 'kwRiskNo', label: '风控单号', placeholder: '请输入风控单号' },
  { key: 'kwOrderNo', label: '单据号', placeholder: '请输入单据号' },
  { key: 'kwMember', label: '会员', placeholder: '请输入会员姓名或编号' },
  { key: 'scene', label: '触发场景', type: 'select', options: ['下单', '充值', '提现', '登录'].map((value) => ({ label: value, value })) },
  { key: 'riskLevel', label: '风险等级', type: 'select', options: ['高', '中', '低'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '命中时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '风控单号 / 关联单据', minWidth: 200 },
  { key: 'memberName', label: '会员', width: 130 },
  { key: 'amount', label: '订单金额', width: 130, align: 'right' },
  { key: 'riskScore', label: '风险评分', width: 140 },
  { key: 'hitRules', label: '命中规则', minWidth: 170 },
  { key: 'status', label: '状态', width: 100 },
  { key: 'createdAt', label: '命中时间', width: 150 },
  { key: 'actions', label: '操作', width: 120, align: 'right' },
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
  const result = await mock.query('riskOrders', { page: 1, pageSize: 10000 })
  counts.全部 = result.list.length
  for (const tab of tabs.slice(1)) {
    counts[tab.value] = result.list.filter((row) => row.status === tab.value).length
  }
  summary.pending = counts.待处理
  summary.highPending = result.list.filter((row) => row.status === '待处理' && row.riskLevel === '高').length
  summary.blocked = counts.已拦截
  summary.frozen = counts.已冻结

  const kwRiskNo = String(filters.kwRiskNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwMember = String(filters.kwMember || '').trim().toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
      if (filters.scene && row.scene !== filters.scene) return false
      if (filters.riskLevel && row.riskLevel !== filters.riskLevel) return false
      if (kwRiskNo && !String(row.id ?? '').toLowerCase().includes(kwRiskNo)) return false
      if (kwOrderNo && !String(row.sourceOrderId ?? '').toLowerCase().includes(kwOrderNo)) return false
      if (kwMember && !`${row.memberName ?? ''} ${row.memberId ?? ''}`.toLowerCase().includes(kwMember)) return false
      if (!inDateRange(row.createdAt, filters.createdAt)) return false
      return true
    })
    .sort((a, b) => {
      const pendingDiff = Number(b.status === '待处理') - Number(a.status === '待处理')
      return pendingDiff || String(b.createdAt).localeCompare(String(a.createdAt))
    })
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

const handleOptions = [
  { label: '放行订单', value: '已放行' },
  { label: '拦截订单', value: '已拦截' },
  { label: '冻结会员', value: '已冻结' },
]
const handleVisible = ref(false)
const saving = ref(false)
const handleError = ref('')
const activeRow = ref(null)
const handleForm = reactive({ result: '已放行', remark: '' })

const handlePlaceholder = computed(() =>
  handleForm.result === '已放行' ? '可填写放行说明（选填）' : '请填写拦截或冻结原因，将同步至操作审计'
)
const handleNotice = computed(() => {
  if (handleForm.result === '已拦截') return '拦截后订单进入已拦截状态，用户端将看到拦截提示，可联系客服申诉。'
  if (handleForm.result === '已冻结') return '冻结会员后其账号无法下单，同时生成会员冻结记录，可在「会员冻结」页解冻。'
  return '放行后订单恢复正常流转，本次风控命中记录保留用于审计。'
})

function openHandle(row) {
  activeRow.value = row
  handleForm.result = '已放行'
  handleForm.remark = ''
  handleError.value = ''
  handleVisible.value = true
}

async function submitHandle() {
  if (!activeRow.value) return
  handleError.value = ''
  if (handleForm.result !== '已放行' && !handleForm.remark.trim()) {
    handleError.value = '请填写处置说明'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('riskOrders', activeRow.value.id)
    if (current.status !== '待处理') {
      handleVisible.value = false
      showToast(`该风控单当前状态为「${current.status}」，不可重复处置`)
      await listRef.value?.refresh()
      return
    }
    const payload = {
      status: handleForm.result,
      handledAt: new Date().toISOString(),
      handledBy: '风控合规 赵磊',
      remark: handleForm.remark.trim(),
    }
    await mock.update('riskOrders', activeRow.value.id, payload)
    if (handleForm.result === '已冻结') {
      await mock.create('riskFreezeRecords', {
        id: `FR${String(Date.now()).slice(-10)}`,
        memberId: activeRow.value.memberId,
        memberName: activeRow.value.memberName,
        phone: activeRow.value.phone,
        reason: handleForm.remark.trim(),
        source: '风控订单处置',
        relatedOrderId: activeRow.value.sourceOrderId,
        riskLevel: activeRow.value.riskLevel,
        status: '冻结中',
        frozenAt: new Date().toISOString(),
        operator: '风控合规 赵磊',
        unfrozenAt: '',
        unfreezeReason: '',
        unfreezeOperator: '',
      })
      const memberRes = await mock.query('members', { page: 1, pageSize: 10000 })
      const member = memberRes.list.find((item) => item.id === activeRow.value.memberId)
      if (member) await mock.update('members', member.id, { accountStatus: 'frozen' })
    }
    handleVisible.value = false
    showToast(`已${handleForm.result === '已放行' ? '放行' : handleForm.result === '已拦截' ? '拦截' : '冻结会员'}`)
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[RiskOrder] 处置失败', error)
    handleError.value = error.message || '处置失败，请重试'
  } finally {
    saving.value = false
  }
}

onMounted(() => listRef.value?.refresh())
onActivated(() => {
  const status = routeStatus()
  if (status && status !== activeTab.value) activeTab.value = status
  listRef.value?.refresh()
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.summary-line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary-line strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
.text-red { color: var(--color-danger); }
.text-orange { color: var(--color-warning); }
.id-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.id-cell strong { font-size: var(--fs-13); }
.id-cell span { color: var(--text-muted); font-size: var(--fs-12); }
.amount { color: var(--color-primary); font-variant-numeric: tabular-nums; }
.score-cell { display: flex; align-items: center; gap: var(--space-sm); }
.score { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 22px; border-radius: var(--radius-sm); font-size: var(--fs-12); font-weight: 600; font-variant-numeric: tabular-nums; }
.score.high { background: var(--color-danger-soft); color: var(--color-danger); }
.score.mid { background: var(--color-warning-soft); color: var(--color-warning); }
.score.low { background: var(--bg-muted); color: var(--text-secondary); }
.rules-cell { display: flex; align-items: center; gap: var(--space-xs); min-width: 0; }
.rules-cell span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rules-cell .more { flex: none; color: var(--text-muted); font-size: var(--fs-12); }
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
.desc-value.amount { color: var(--color-primary); }
.rule-list { display: flex; flex-direction: column; gap: var(--space-sm); margin: 0; padding: 0; list-style: none; }
.rule-list li { display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); }
.rule-dot { width: 6px; height: 6px; margin-top: 6px; border-radius: var(--radius-full); background: currentColor; }
.rule-text { display: flex; flex-direction: column; gap: 2px; }
.rule-text span { font-size: var(--fs-12); opacity: 0.8; }
.timeline { display: flex; flex-direction: column; gap: var(--space-md); }
.timeline-item { display: flex; align-items: flex-start; gap: var(--space-md); }
.timeline-dot { width: 8px; height: 8px; margin-top: 6px; border-radius: var(--radius-full); background: var(--border-strong); }
.timeline-dot.done { background: var(--color-primary); }
.timeline-item div { display: flex; flex-direction: column; gap: 2px; }
.timeline-item strong { font-size: var(--fs-13); }
.timeline-item span { color: var(--text-muted); font-size: var(--fs-12); }
.notice-box { margin-top: var(--space-md); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.action-brief { display: flex; flex-wrap: wrap; gap: var(--space-xl); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }
.radio-group { display: flex; gap: var(--space-sm); }
.radio-item { display: inline-flex; align-items: center; gap: var(--space-xs); height: 34px; padding: 0 var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); cursor: pointer; }
.radio-item.active { border-color: var(--color-primary); background: var(--color-primary-soft); color: var(--color-primary); }
.radio-item input { display: none; }
</style>
