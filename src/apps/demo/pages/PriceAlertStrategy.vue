<template>
  <div class="alert-page">
    <section class="smart-card">
      <div class="smart-main">
        <span class="tag" :class="smart.enabled ? 'tag-success' : 'tag-gray'">{{ smart.enabled ? '已启用' : '已停用' }}</span>
        <div class="smart-text">
          <strong>智能涨跌提醒</strong>
          <p>
            波动 ≥ {{ smart.thresholdPct }}% 触发 · 每日最多 {{ smart.dailyLimit }} 次 · 冷却
            {{ smart.cooldownMinutes }} 分钟 · {{ smart.effectiveTime }}
          </p>
          <p class="smart-tip">基于平台策略智能触发，与用户目标价提醒相互独立；最近更新 {{ formatDateTime(smart.updatedAt) }}。</p>
        </div>
      </div>
      <button v-permission="'market:edit'" class="btn" type="button" @click="openSmart">智能提醒设置</button>
    </section>

    <ListPage
      ref="listRef"
      title="提醒策略"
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
            <RadioGroup v-model="form.status" :options="['启用', '停用']" />
          </div>
        </div>
        <p class="form-tip">当前销售基础金价 {{ money(liveGold.price) }} 元/克；涨破要求目标价高于当前金价，跌破要求低于当前金价。</p>
        <p v-if="error" class="fs-12 text-red">{{ error }}</p>
      </div>
    </ProModal>

    <ProModal v-model:visible="smartVisible" title="智能涨跌提醒设置" width="560px" :confirm-loading="smartSaving" @confirm="saveSmart">
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label">提醒状态</label>
          <RadioGroup v-model="smartForm.enabled" :options="[{ label: '启用', value: true }, { label: '停用', value: false }]" />
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>触发幅度（%）</label>
            <input v-model.number="smartForm.thresholdPct" type="number" step="0.1" min="0.1" class="form-control" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>每日最多触发（次）</label>
            <input v-model.number="smartForm.dailyLimit" type="number" step="1" min="1" class="form-control" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>冷却时间（分钟）</label>
            <input v-model.number="smartForm.cooldownMinutes" type="number" step="5" min="0" class="form-control" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>生效时段</label>
            <input v-model="smartForm.effectiveTime" class="form-control" placeholder="如 交易日 09:00-18:00" />
          </div>
        </div>
        <p class="form-tip">智能提醒按平台策略触发，每个交易日最多推送 {{ smartForm.dailyLimit }} 次；停用后不再触发，用户已有目标价订阅不受影响。</p>
        <p v-if="smartError" class="fs-12 text-red">{{ smartError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { liveGold } from '../liveGold.js'

const listRef = ref(null)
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
  if (form.direction === '涨破' && Number(form.targetPrice) <= Number(liveGold.price)) {
    error.value = '涨破目标价需高于当前金价'
    return
  }
  if (form.direction === '跌破' && Number(form.targetPrice) >= Number(liveGold.price)) {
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

const smart = reactive({
  id: '',
  enabled: true,
  thresholdPct: 1.2,
  dailyLimit: 3,
  cooldownMinutes: 30,
  effectiveTime: '',
  updatedBy: '',
  updatedAt: '',
})
const smartVisible = ref(false)
const smartSaving = ref(false)
const smartError = ref('')
const smartForm = reactive({
  enabled: true,
  thresholdPct: 1.2,
  dailyLimit: 3,
  cooldownMinutes: 30,
  effectiveTime: '',
})

async function loadSmart() {
  const result = await mock.query('priceAlertSmartConfig', { page: 1, pageSize: 1 })
  const config = result.list[0]
  if (!config) return
  Object.assign(smart, config)
}

function openSmart() {
  Object.assign(smartForm, {
    enabled: smart.enabled,
    thresholdPct: smart.thresholdPct,
    dailyLimit: smart.dailyLimit,
    cooldownMinutes: smart.cooldownMinutes,
    effectiveTime: smart.effectiveTime,
  })
  smartError.value = ''
  smartVisible.value = true
}

async function saveSmart() {
  if (!smart.id) {
    smartError.value = '配置加载中，请稍后重试'
    return
  }
  if (!smartForm.thresholdPct || Number(smartForm.thresholdPct) <= 0) {
    smartError.value = '触发幅度需大于 0'
    return
  }
  if (!smartForm.dailyLimit || Number(smartForm.dailyLimit) < 1) {
    smartError.value = '每日最多触发次数至少为 1'
    return
  }
  if (smartForm.cooldownMinutes === '' || Number(smartForm.cooldownMinutes) < 0) {
    smartError.value = '冷却时间不能小于 0'
    return
  }
  if (!smartForm.effectiveTime.trim()) {
    smartError.value = '请填写生效时段'
    return
  }
  smartSaving.value = true
  try {
    const payload = {
      enabled: smartForm.enabled,
      thresholdPct: Number(smartForm.thresholdPct),
      dailyLimit: Number(smartForm.dailyLimit),
      cooldownMinutes: Number(smartForm.cooldownMinutes),
      effectiveTime: smartForm.effectiveTime.trim(),
      updatedBy: '运营专员',
      updatedAt: new Date().toISOString(),
    }
    await mock.update('priceAlertSmartConfig', smart.id, payload)
    Object.assign(smart, payload)
    smartVisible.value = false
    showToast('智能提醒设置已保存')
  } finally {
    smartSaving.value = false
  }
}

onMounted(loadSmart)
</script>

<style scoped>
.alert-page { display: flex; flex-direction: column; gap: var(--space-md); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.smart-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-lg);
  padding: var(--space-md) var(--content-gutter);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.smart-main { display: flex; align-items: flex-start; gap: var(--space-md); min-width: 0; }
.smart-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.smart-text strong { font-size: var(--fs-14); color: var(--text-main); }
.smart-text p { margin: 0; color: var(--text-secondary); font-size: var(--fs-12); }
.smart-text .smart-tip { color: var(--text-muted); }
</style>
