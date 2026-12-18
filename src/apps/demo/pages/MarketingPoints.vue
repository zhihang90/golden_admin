<template>
  <div>
    <div class="tabs-bar">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tabs-item"
        :class="{ active: activeTab === tab.value }"
        type="button"
        @click="changeTab(tab.value)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div v-if="activeTab === 'rules'" class="rules-panel">
      <div class="rules-head">
        <div>
          <strong>积分规则</strong>
          <span>规则调整后实时生效，已在途订单按原规则结算</span>
        </div>
        <span class="text-muted fs-12">共 {{ rules.length }} 条 · 启用 {{ enabledCount }} 条</span>
      </div>

      <div v-if="rules.length" class="rule-grid">
        <article v-for="rule in rules" :key="rule.id" class="rule-card">
          <div class="rule-card-head">
            <div>
              <strong>{{ rule.name }}</strong>
              <span class="rule-code">{{ rule.code }}</span>
            </div>
            <StatusTag :status="rule.enabled ? '启用' : '停用'" />
          </div>
          <div class="rule-points">{{ rule.pointsLabel }}</div>
          <p class="rule-desc">{{ rule.description }}</p>
          <div class="rule-card-foot">
            <span class="text-muted fs-12">{{ rule.updatedBy }} · {{ formatDateTime(rule.updatedAt) }}</span>
            <div class="cell-actions">
              <button class="btn btn-text" type="button" @click="openEditor(rule)">编辑</button>
              <button class="btn btn-text" :class="{ danger: rule.enabled }" type="button" @click="toggleRule(rule)">{{ rule.enabled ? '停用' : '启用' }}</button>
            </div>
          </div>
        </article>
      </div>
      <div v-else class="empty-panel">暂无积分规则</div>

      <div class="notice-box">
        <strong>说明</strong>
        <span>积分发放与扣回会写入积分流水；积分抵现比例调整需同步财务侧结算口径。</span>
      </div>
    </div>

    <ListPage
      v-else
      ref="listRef"
      title="积分流水"
      description="查看会员积分获取与消耗明细"
      :fields="logFields"
      :columns="logColumns"
      :request="logRequest"
      :page-size="10"
      empty-text="暂无积分流水"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('积分记录')">导出 Excel</button>
    </template>
      <template #cell-member="{ row }">
        <div class="goods-cell"><span>{{ row.memberName }}</span><span class="goods-sku">{{ row.phone }}</span></div>
      </template>
      <template #cell-type="{ value }">
        <span class="tag" :class="value === '获得' ? 'tag-success' : 'tag-warning'">{{ value }}</span>
      </template>
      <template #cell-points="{ row }">
        <strong :class="row.points >= 0 ? 'points-gain' : 'points-loss'">{{ row.points >= 0 ? '+' : '' }}{{ row.points }}</strong>
      </template>
      <template #cell-balance="{ value }">{{ Number(value || 0).toLocaleString('zh-CN') }}</template>
      <template #cell-orderId="{ value }"><span class="mono">{{ value || '-' }}</span></template>
      <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
    </ListPage>

    <ProModal
      v-model:visible="editorVisible"
      title="编辑积分规则"
      width="560px"
      :confirm-loading="saving"
      confirm-text="保存"
      @confirm="submitEditor"
    >
      <div v-if="editorTarget" class="form-stack">
        <div class="target-card">
          <div><strong>{{ editorTarget.name }}</strong><span>{{ editorTarget.code }}</span></div>
          <StatusTag :status="editorTarget.enabled ? '启用' : '停用'" />
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>积分值</label>
            <input v-model.number="form.points" class="form-control" type="number" min="0" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>规则展示文案</label>
            <input v-model="form.pointsLabel" class="form-control" type="text" placeholder="如：1 元 = 1 积分" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">规则说明</label>
          <textarea v-model="form.description" class="form-control" rows="4"></textarea>
        </div>
        <p v-if="editorError" class="fs-12 text-red">{{ editorError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const tabs = [
  { label: '规则设置', value: 'rules' },
  { label: '积分流水', value: 'logs' },
]
const activeTab = ref('rules')
const listRef = ref(null)
const rules = ref([])
const enabledCount = computed(() => rules.value.filter((rule) => rule.enabled).length)

const logFields = [
  { key: 'kwMember', label: '会员', placeholder: '请输入会员名称' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'type', label: '变动类型', type: 'select', options: [{ label: '获得', value: '获得' }, { label: '消耗', value: '消耗' }] },
  { key: 'createdAt', label: '变动时间', type: 'dateRange', width: 320 },
]
const logColumns = [
  { key: 'member', label: '会员', width: 140 },
  { key: 'type', label: '类型', width: 85 },
  { key: 'source', label: '变动来源', minWidth: 170 },
  { key: 'points', label: '积分变动', width: 110, align: 'right' },
  { key: 'balance', label: '积分余额', width: 110, align: 'right' },
  { key: 'orderId', label: '关联订单', width: 160 },
  { key: 'createdAt', label: '变动时间', width: 150 },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function loadRules() {
  try {
    const result = await mock.query('pointRules', { page: 1, pageSize: 100 })
    rules.value = result.list
  } catch (error) {
    console.error('[MarketingPoints] 积分规则加载失败', error)
  }
}

async function logRequest(params) {
  const { page = 1, pageSize = 10, kwMember = '', kwPhone = '', kwOrderNo = '', ...filters } = params
  const result = await mock.query('pointLogs', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'createdAt', order: 'desc' },
  })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.type && row.type !== filters.type) return false
    if (kwMember && !lower(row.memberName).includes(lower(kwMember))) return false
    if (kwPhone && !lower(row.phone).includes(lower(kwPhone))) return false
    if (kwOrderNo && !lower(row.orderId).includes(lower(kwOrderNo))) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  if (tab === 'rules') {
    await loadRules()
  } else {
    await listRef.value?.search({})
  }
}

const editorVisible = ref(false)
const editorTarget = ref(null)
const editorError = ref('')
const saving = ref(false)
const form = reactive({ points: 0, pointsLabel: '', description: '' })

function openEditor(rule) {
  editorTarget.value = rule
  editorError.value = ''
  form.points = rule.points
  form.pointsLabel = rule.pointsLabel
  form.description = rule.description
  editorVisible.value = true
}

async function submitEditor() {
  editorError.value = ''
  if (!form.pointsLabel.trim()) {
    editorError.value = '请填写规则展示文案'
    return
  }
  if (Number(form.points) < 0) {
    editorError.value = '积分值不能为负数'
    return
  }
  saving.value = true
  try {
    await mock.update('pointRules', editorTarget.value.id, {
      points: Number(form.points),
      pointsLabel: form.pointsLabel.trim(),
      description: form.description.trim(),
      updatedBy: '平台运营 林晓',
      updatedAt: new Date().toISOString(),
    })
    editorVisible.value = false
    showToast('积分规则已更新')
    await loadRules()
  } catch (error) {
    console.error('[MarketingPoints] 保存积分规则失败', error)
    editorError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function toggleRule(rule) {
  try {
    await mock.update('pointRules', rule.id, {
      enabled: !rule.enabled,
      updatedBy: '平台运营 林晓',
      updatedAt: new Date().toISOString(),
    })
    showToast(rule.enabled ? '规则已停用' : '规则已启用')
    await loadRules()
  } catch (error) {
    console.error('[MarketingPoints] 切换积分规则失败', error)
    showToast('操作失败，请重试')
  }
}

onMounted(() => {
  loadRules()
})
onActivated(() => {
  if (activeTab.value === 'rules') loadRules()
  else listRef.value?.refresh()
})
onDeactivated(() => {
  editorVisible.value = false
})
</script>

<style scoped>
.rules-panel { display: flex; flex-direction: column; gap: var(--space-lg); }
.rules-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-md); }
.rules-head > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.rules-head strong { font-size: var(--fs-15); }
.rules-head span { color: var(--text-muted); font-size: var(--fs-12); }
.rule-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: var(--space-lg); }
.rule-card { display: flex; flex-direction: column; gap: var(--space-md); padding: var(--space-lg) var(--space-xl); border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-surface); }
.rule-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); }
.rule-card-head > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.rule-code { color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.rule-points { color: var(--color-primary); font-size: var(--fs-24); font-weight: 600; font-variant-numeric: tabular-nums; }
.rule-desc { margin: 0; color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.rule-card-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding-top: var(--space-md); border-top: 1px solid var(--border-lighter); }
.empty-panel { padding: var(--space-3xl); border: 1px dashed var(--border-light); border-radius: var(--radius-lg); color: var(--text-muted); text-align: center; font-size: var(--fs-13); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.goods-sku { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.points-gain { color: var(--color-success); }
.points-loss { color: var(--color-danger); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-lg); }
.target-card { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
</style>
