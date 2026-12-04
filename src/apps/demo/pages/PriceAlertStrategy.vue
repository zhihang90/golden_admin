<template>
  <div class="alert-page">
    <div class="tabs-bar">
      <button v-for="tab in tabs" :key="tab.key" class="tabs-item" :class="{ active: activeTab === tab.key }" type="button" @click="activeTab = tab.key">
        {{ tab.label }}
      </button>
    </div>

    <ListPage
      v-if="activeTab === 'strategy'"
      ref="listRef"
      title="金价提醒策略"
      description="按方向与目标价配置用户端到价提醒，不接算法模型"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无提醒策略"
    >
      <template #actions>
        <button v-permission="'market:edit'" class="btn btn-primary" type="button" @click="openCreate">新增策略</button>
      </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-direction="{ value }"><span class="tag" :class="value === '涨破' ? 'tag-danger' : 'tag-success'">{{ value }}</span></template>
      <template #cell-targetPrice="{ value }"><strong>{{ money(value) }}</strong> 元/克</template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-lastHitAt="{ value }">{{ value ? formatDateTime(value) : '-' }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button v-permission="'market:edit'" class="btn btn-text" type="button" @click="toggle(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
          <button v-permission="'market:edit'" class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
        </div>
      </template>
    </ListPage>

    <ListPage
      v-else
      ref="hitListRef"
      title="命中记录"
      description="策略命中流水，展示触发金价、推送人数与结果"
      :fields="hitFields"
      :columns="hitColumns"
      :request="hitRequest"
      :page-size="10"
      empty-text="暂无命中记录"
    >
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-triggerPrice="{ value }"><strong>{{ money(value) }}</strong> 元/克</template>
      <template #cell-result="{ value }"><StatusTag :status="value" /></template>
      <template #cell-hitAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <button v-if="row.failCount > 0 && !row.resent" class="btn btn-text" type="button" @click="resendHit(row)">重发失败</button>
        <span v-else class="text-muted fs-12">{{ row.resent ? '已重发' : '-' }}</span>
      </template>
    </ListPage>

    <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增提醒策略' : '编辑提醒策略'" width="620px" :confirm-loading="saving" @confirm="save">
      <div class="form-stack">
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>策略名称</label>
            <input v-model="form.name" class="form-control" placeholder="如 金价涨破625元提醒" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>提醒方向</label>
            <select v-model="form.direction" class="form-control">
              <option value="涨破">涨破</option>
              <option value="跌破">跌破</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>目标价（元/克）</label>
            <input v-model.number="form.targetPrice" type="number" step="0.01" class="form-control" placeholder="请输入目标价" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>推送对象</label>
            <select v-model="form.pushTarget" class="form-control">
              <option value="全部实名会员">全部实名会员</option>
              <option value="已订阅提醒会员">已订阅提醒会员</option>
              <option value="指定会员等级">指定会员等级</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>生效时段</label>
            <input v-model="form.effectiveTime" class="form-control" placeholder="如 交易日 09:00-18:00" />
          </div>
          <div class="form-item">
            <label class="form-label">状态</label>
            <select v-model="form.status" class="form-control">
              <option value="启用">启用</option>
              <option value="停用">停用</option>
            </select>
          </div>
        </div>
        <p class="form-tip">当前销售基础金价 {{ money(currentPrice) }} 元/克；涨破要求目标价高于当前金价，跌破要求低于当前金价。</p>
        <p v-if="error" class="fs-12 text-red">{{ error }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const tabs = [
  { key: 'strategy', label: '策略配置' },
  { key: 'hits', label: '命中记录' },
]
const activeTab = ref('strategy')
const currentPrice = ref(608)
const listRef = ref(null)
const hitListRef = ref(null)

const fields = [
  { key: 'kwStrategyNo', label: '策略编号', placeholder: '请输入策略编号' },
  { key: 'kwStrategyName', label: '策略名称', placeholder: '请输入策略名称' },
  { key: 'direction', label: '提醒方向', type: 'select', options: [{ label: '涨破', value: '涨破' }, { label: '跌破', value: '跌破' }] },
  { key: 'status', label: '策略状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
]
const columns = [
  { key: 'id', label: '策略编号', width: 160 },
  { key: 'name', label: '策略名称', minWidth: 220 },
  { key: 'direction', label: '方向', width: 80 },
  { key: 'targetPrice', label: '目标价', width: 120 },
  { key: 'pushTarget', label: '推送对象', width: 150 },
  { key: 'effectiveTime', label: '生效时段', width: 160 },
  { key: 'status', label: '状态', width: 90 },
  { key: 'lastHitAt', label: '最近命中', width: 150 },
  { key: 'hitCount', label: '命中次数', width: 90, align: 'center' },
  { key: 'actions', label: '操作', width: 150, align: 'right' },
]

const hitFields = [
  { key: 'kwRecordStrategy', label: '策略名称', placeholder: '请输入策略名称' },
  { key: 'result', label: '推送结果', type: 'select', options: ['推送成功', '部分失败', '推送失败'].map((value) => ({ label: value, value })) },
]
const hitColumns = [
  { key: 'id', label: '记录编号', width: 160 },
  { key: 'strategyName', label: '策略', minWidth: 200 },
  { key: 'triggerPrice', label: '触发金价', width: 120 },
  { key: 'hitAt', label: '触发时间', width: 150 },
  { key: 'pushCount', label: '推送人数', width: 100, align: 'right' },
  { key: 'successCount', label: '成功', width: 80, align: 'right' },
  { key: 'failCount', label: '失败', width: 80, align: 'right' },
  { key: 'result', label: '结果', width: 100 },
  { key: 'actions', label: '操作', width: 100, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwStrategyNo = '', kwStrategyName = '', ...filters } = params
  const result = await mock.query('priceAlertStrategies', { page: 1, pageSize: 10000 })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.direction && row.direction !== filters.direction) return false
    if (filters.status && row.status !== filters.status) return false
    if (kwStrategyNo && !lower(row.id).includes(lower(kwStrategyNo))) return false
    if (kwStrategyName && !lower(row.name).includes(lower(kwStrategyName))) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function hitRequest(params) {
  const { page = 1, pageSize = 10, kwRecordStrategy = '', ...filters } = params
  const result = await mock.query('priceAlertHits', { page: 1, pageSize: 10000, sorter: { field: 'hitAt', order: 'desc' } })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.result && row.result !== filters.result) return false
    if (kwRecordStrategy && !lower(row.strategyName).includes(lower(kwRecordStrategy))) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const error = ref('')
const form = reactive({
  id: '', name: '', direction: '涨破', targetPrice: null,
  pushTarget: '已订阅提醒会员', effectiveTime: '交易日 09:00-18:00', status: '启用',
})

async function openCreate() {
  formMode.value = 'create'
  Object.assign(form, { id: '', name: '', direction: '涨破', targetPrice: null, pushTarget: '已订阅提醒会员', effectiveTime: '交易日 09:00-18:00', status: '启用' })
  error.value = ''
  const rate = await mock.query('goldRates', { page: 1, pageSize: 10 })
  currentPrice.value = rate.list[0]?.price || 608
  formVisible.value = true
}
function openEdit(row) {
  formMode.value = 'edit'
  Object.assign(form, {
    id: row.id, name: row.name, direction: row.direction, targetPrice: row.targetPrice,
    pushTarget: row.pushTarget, effectiveTime: row.effectiveTime, status: row.status,
  })
  error.value = ''
  formVisible.value = true
}

async function save() {
  if (!form.name.trim()) {
    error.value = '请填写策略名称'
    return
  }
  if (!form.targetPrice) {
    error.value = '请填写目标价'
    return
  }
  if (form.direction === '涨破' && Number(form.targetPrice) <= Number(currentPrice.value)) {
    error.value = '涨破目标价需高于当前金价'
    return
  }
  if (form.direction === '跌破' && Number(form.targetPrice) >= Number(currentPrice.value)) {
    error.value = '跌破目标价需低于当前金价'
    return
  }
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      direction: form.direction,
      targetPrice: Number(form.targetPrice),
      pushTarget: form.pushTarget,
      effectiveTime: form.effectiveTime,
      status: form.status,
      updatedBy: '运营专员',
      updatedAt: new Date().toISOString(),
    }
    if (formMode.value === 'edit') {
      await mock.update('priceAlertStrategies', form.id, payload)
    } else {
      await mock.create('priceAlertStrategies', {
        ...payload,
        id: `PA${Date.now()}`,
        hitCount: 0,
        lastHitAt: '',
        createdAt: new Date().toISOString(),
      })
    }
    formVisible.value = false
    showToast(formMode.value === 'edit' ? '策略已更新' : '策略已创建')
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

async function toggle(row) {
  const next = row.status === '启用' ? '停用' : '启用'
  await mock.update('priceAlertStrategies', row.id, { status: next })
  showToast(next === '启用' ? '策略已启用' : '策略已停用，不再命中')
  listRef.value?.refresh()
}

async function resendHit(row) {
  try {
    await mock.update('priceAlertHits', row.id, {
      successCount: Number(row.pushCount || 0),
      failCount: 0,
      result: '推送成功',
      failReason: '',
      resent: true,
    })
    showToast('失败用户已重发')
    hitListRef.value?.refresh()
  } catch (error) {
    console.error('[PriceAlertStrategy] 重发失败', error)
    showToast('重发失败，请重试')
  }
}
</script>

<style scoped>
.alert-page { display: flex; flex-direction: column; gap: var(--space-md); }
.tabs-bar { overflow-x: auto; }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
</style>
