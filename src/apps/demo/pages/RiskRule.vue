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
      title="风控规则"
      description="配置交易、账户与资金场景的实时拦截与审核规则"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      :primary-count="5"
      empty-text="暂无风控规则"
    >
      <template #toolbar>
        <div class="summary-line">
          <span>已启用 <strong>{{ summary.enabled }}</strong> 条</span>
          <span>今日命中 <strong>{{ summary.hits }}</strong> 次</span>
          <span>高风险规则 <strong class="text-red">{{ summary.high }}</strong> 条</span>
        </div>
        <button class="btn btn-sm btn-primary" type="button" @click="openCreate">新增规则</button>
      </template>
      <template #cell-id="{ row }">
        <div class="id-cell"><strong>{{ row.id }}</strong><span>{{ row.scene }}</span></div>
      </template>
      <template #cell-name="{ row }">
        <div class="name-cell"><strong>{{ row.name }}</strong><span>{{ row.condition }}</span></div>
      </template>
      <template #cell-action="{ value }"><span class="action-chip">{{ value }}</span></template>
      <template #cell-priority="{ value }"><strong>{{ value }}</strong></template>
      <template #cell-hitCount="{ value }">{{ value }} 次</template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
          <button class="btn btn-text" :class="{ danger: row.status === '启用' }" type="button" @click="toggleRule(row)">
            {{ row.status === '启用' ? '停用' : '启用' }}
          </button>
        </div>
      </template>
    </ListPage>

    <ProModal
      v-model:visible="editVisible"
      :title="isCreate ? '新增风控规则' : '编辑风控规则'"
      width="680px"
      :confirm-loading="saving"
      @confirm="submitRule"
    >
      <div class="form-stack">
        <div class="form-grid">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>规则名称</label>
            <input v-model="form.name" class="form-control" type="text" placeholder="例如：大额订单人工复核" />
          </div>
          <div class="form-item">
            <label class="form-label">触发场景</label>
            <select v-model="form.scene" class="form-control">
              <option v-for="scene in ruleScenes" :key="scene" :value="scene">{{ scene }}</option>
            </select>
          </div>
          <div class="form-item">
            <label class="form-label">触发条件</label>
            <input v-model="form.condition" class="form-control" type="text" placeholder="描述规则触发条件" />
          </div>
          <div class="form-item">
            <label class="form-label">处置动作</label>
            <select v-model="form.action" class="form-control">
              <option v-for="action in ruleActions" :key="action" :value="action">{{ action }}</option>
            </select>
          </div>
          <div class="form-item">
            <label class="form-label">优先级</label>
            <input v-model.number="form.priority" class="form-control" type="number" min="1" step="1" placeholder="数值越大越优先" />
          </div>
          <div class="form-item">
            <label class="form-label">状态</label>
            <select v-model="form.status" class="form-control">
              <option value="启用">启用</option>
              <option value="停用">停用</option>
            </select>
          </div>
        </div>
        <div class="notice-box">
          <span>规则启用后实时生效；命中记录会进入「风控订单」，高频规则请结合命中量评估误伤。</span>
        </div>
        <p v-if="editError" class="fs-12 text-red">{{ editError }}</p>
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
const ruleScenes = ['下单', '充值', '提现', '登录']
const ruleActions = ['拦截', '人工审核', '冻结']
const tabs = [
  { label: '全部', value: '全部' },
  { label: '启用', value: '启用' },
  { label: '停用', value: '停用' },
]
const activeTab = ref('全部')
const counts = reactive({ 全部: 0, 启用: 0, 停用: 0 })
const summary = reactive({ enabled: 0, hits: 0, high: 0 })

const fields = [
  { key: 'kwRuleNo', label: '规则编号', placeholder: '请输入规则编号' },
  { key: 'kwRuleName', label: '规则名称', placeholder: '请输入规则名称' },
  { key: 'kwCondition', label: '触发条件', placeholder: '请输入触发条件' },
  { key: 'scene', label: '触发场景', type: 'select', options: ruleScenes.map((value) => ({ label: value, value })) },
]
const columns = [
  { key: 'id', label: '规则编号 / 触发场景', width: 150 },
  { key: 'name', label: '规则名称 / 触发条件', minWidth: 280 },
  { key: 'action', label: '处置动作', width: 110 },
  { key: 'priority', label: '优先级', width: 90, align: 'center' },
  { key: 'hitCount', label: '命中次数', width: 100, align: 'right' },
  { key: 'status', label: '状态', width: 90 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 140, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('riskRules', { page: 1, pageSize: 10000 })
  counts.全部 = result.list.length
  counts.启用 = result.list.filter((row) => row.status === '启用').length
  counts.停用 = result.list.filter((row) => row.status === '停用').length
  summary.enabled = counts.启用
  summary.hits = result.list.reduce((total, row) => total + Number(row.hitCount || 0), 0)
  summary.high = result.list.filter((row) => Number(row.priority) >= 90 && row.status === '启用').length

  const kwRuleNo = String(filters.kwRuleNo || '').trim().toLowerCase()
  const kwRuleName = String(filters.kwRuleName || '').trim().toLowerCase()
  const kwCondition = String(filters.kwCondition || '').trim().toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
      if (filters.scene && row.scene !== filters.scene) return false
      if (kwRuleNo && !String(row.id ?? '').toLowerCase().includes(kwRuleNo)) return false
      if (kwRuleName && !String(row.name ?? '').toLowerCase().includes(kwRuleName)) return false
      if (kwCondition && !String(row.condition ?? '').toLowerCase().includes(kwCondition)) return false
      return true
    })
    .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0) || String(b.updatedAt).localeCompare(String(a.updatedAt)))
  return paginateRows(rows, page, pageSize)
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  await listRef.value?.search({})
}

const editVisible = ref(false)
const isCreate = ref(false)
const saving = ref(false)
const editError = ref('')
const editingId = ref('')
const form = reactive({ name: '', scene: ruleScenes[0], condition: '', action: ruleActions[0], priority: 50, status: '启用' })

function openCreate() {
  isCreate.value = true
  editingId.value = ''
  Object.assign(form, { name: '', scene: ruleScenes[0], condition: '', action: ruleActions[0], priority: 50, status: '启用' })
  editError.value = ''
  editVisible.value = true
}

function openEdit(row) {
  isCreate.value = false
  editingId.value = row.id
  Object.assign(form, {
    name: row.name,
    scene: row.scene,
    condition: row.condition,
    action: row.action,
    priority: row.priority,
    status: row.status,
  })
  editError.value = ''
  editVisible.value = true
}

async function submitRule() {
  editError.value = ''
  if (!form.name.trim()) {
    editError.value = '请填写规则名称'
    return
  }
  if (!form.condition.trim()) {
    editError.value = '请填写触发条件'
    return
  }
  if (!Number(form.priority) || Number(form.priority) <= 0) {
    editError.value = '请填写大于 0 的优先级数值'
    return
  }
  saving.value = true
  try {
    if (isCreate.value) {
      await mock.create('riskRules', {
        id: `RR${String(Date.now()).slice(-5)}`,
        ...form,
        name: form.name.trim(),
        condition: form.condition.trim(),
        hitCount: 0,
        updatedAt: new Date().toISOString(),
        updatedBy: '系统管理员',
      })
      showToast('风控规则已创建')
    } else {
      await mock.update('riskRules', editingId.value, {
        ...form,
        name: form.name.trim(),
        condition: form.condition.trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: '系统管理员',
      })
      showToast('风控规则已更新')
    }
    editVisible.value = false
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[RiskRule] 保存失败', error)
    editError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function toggleRule(row) {
  const next = row.status === '启用' ? '停用' : '启用'
  try {
    await mock.update('riskRules', row.id, { status: next, updatedAt: new Date().toISOString(), updatedBy: '系统管理员' })
    showToast(next === '启用' ? '规则已启用' : '规则已停用')
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[RiskRule] 状态切换失败', error)
  }
}

onMounted(() => listRef.value?.refresh())
onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.summary-line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary-line strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
.summary-line strong.text-red { color: var(--color-danger); }
.id-cell, .name-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.id-cell strong, .name-cell strong { font-size: var(--fs-13); }
.id-cell span, .name-cell span { color: var(--text-muted); font-size: var(--fs-12); }
.name-cell span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.action-chip { display: inline-flex; align-items: center; height: 22px; padding: 0 var(--space-sm); border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-12); }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
</style>
