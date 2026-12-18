<template>
  <div>
    <ListPage
      ref="listRef"
      title="优惠券"
      description="配置满减、立减与折扣券，跟踪领取与核销情况"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无优惠券"
    >
      <template #actions>
      <button class="btn" type="button" @click="exportExcel('优惠券')">导出 Excel</button>
        <button class="btn btn-primary" type="button" @click="openEditor()">新建优惠券</button>
      </template>
      <template #cell-name="{ row }">
        <div class="name-cell">
          <strong>{{ row.name }}</strong>
          <span><span class="tag tag-info">{{ row.type }}</span><span class="coupon-id">{{ row.id }}</span></span>
        </div>
      </template>
      <template #cell-rule="{ row }"><strong class="rule-text">{{ ruleText(row) }}</strong></template>
      <template #cell-progress="{ row }">
        <div class="progress-cell">
          <div class="progress-line"><span :style="{ width: percent(row) }"></span></div>
          <span class="text-muted">{{ row.claimed }} / {{ row.total }} 领取 · {{ row.used }} 已用</span>
        </div>
      </template>
      <template #cell-validity="{ row }">
        <div class="validity-cell">
          <span>{{ dateOnly(row.startAt) }}</span>
          <span class="text-muted">至 {{ dateOnly(row.endAt) }}</span>
        </div>
      </template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openEditor(row)">编辑</button>
          <button class="btn btn-text" type="button" @click="toggleStatus(row)">{{ row.status === '停用' ? '启用' : '停用' }}</button>
        </div>
      </template>
    </ListPage>

    <ProModal
      v-model:visible="editorVisible"
      height="min(calc(100vh - 48px), 680px)"
      :title="editorId ? '编辑优惠券' : '新建优惠券'"
      width="760px"
      :confirm-loading="saving"
      confirm-text="保存"
      @confirm="submitEditor"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>券名称</label>
          <input v-model="form.name" class="form-control" type="text" placeholder="如：全场满 5000 减 100" maxlength="30" />
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label">券类型</label>
            <ProSelect v-model="form.type" class="form-control">
              <option v-for="type in couponTypes" :key="type" :value="type">{{ type }}</option>
            </ProSelect>
          </div>
          <div class="form-item">
            <label class="form-label">适用范围</label>
            <ProSelect v-model="form.scope" class="form-control">
              <option v-for="scope in scopes" :key="scope" :value="scope">{{ scope }}</option>
            </ProSelect>
          </div>
        </div>

        <div class="form-row" :class="{ 'is-single': form.type !== '满减券' }">
          <div v-if="form.type === '满减券'" class="form-item">
            <label class="form-label"><span class="required">*</span>使用门槛</label>
            <UnitInput v-model="form.threshold" unit="元" :min="0" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>{{ form.type === '折扣券' ? '折扣' : '优惠金额' }}</label>
            <UnitInput v-model="form.value" :unit="form.type === '折扣券' ? '折' : '元'" :min="0" :step="0.1" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-item">
            <label class="form-label">发放总量</label>
            <input v-model.number="form.total" class="form-control" type="number" min="1" />
          </div>
          <div class="form-item">
            <label class="form-label">优惠券状态</label>
            <RadioGroup v-model="form.enabled" :options="statusOptions" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>开始日期</label>
            <input v-model="form.startDate" class="form-control" type="date" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>结束日期</label>
            <input v-model="form.endDate" class="form-control" type="date" />
          </div>
        </div>

        <p v-if="editorError" class="fs-12 text-red">{{ editorError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { onActivated, onDeactivated, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { showToast } from '../../../framework/utils/toast.js'
import { formatMoney } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const couponTypes = ['满减券', '立减券', '折扣券']
const scopes = ['全场通用', '投资金条', '生肖金条']

const fields = [
  { key: 'kwName', label: '券名称', placeholder: '请输入券名称' },
  { key: 'kwCouponNo', label: '券编号', placeholder: '请输入券编号' },
  { key: 'type', label: '券类型', type: 'select', options: couponTypes.map((value) => ({ label: value, value })) },
  { key: 'scope', label: '适用范围', type: 'select', options: scopes.map((value) => ({ label: value, value })) },
  { key: 'startAt', label: '开始时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'name', label: '优惠券', minWidth: 230 },
  { key: 'rule', label: '优惠规则', width: 170 },
  { key: 'scope', label: '适用范围', width: 110 },
  { key: 'progress', label: '领取 / 核销', width: 190 },
  { key: 'validity', label: '有效期', width: 150 },
  { key: 'status', label: '优惠券状态', width: 90 },
  { key: 'actions', label: '操作', width: 120, align: 'right' },
]

// 券面额与门槛为整数展示：不补零，最多两位小数
const COUPON_AMOUNT = { minDigits: 0, maxDigits: 2 }
function ruleText(row) {
  if (!row) return '-'
  if (row.type === '折扣券') return `${row.threshold ? `满 ${formatMoney(row.threshold, COUPON_AMOUNT)} 享 ` : '享 '}${row.value} 折`
  if (row.type === '立减券') return `立减 ${formatMoney(row.value, COUPON_AMOUNT)} 元`
  return `满 ${formatMoney(row.threshold, COUPON_AMOUNT)} 减 ${formatMoney(row.value, COUPON_AMOUNT)}`
}
function percent(row) {
  const total = Number(row.total || 0)
  if (!total) return '0%'
  return `${Math.min(100, Math.round((Number(row.claimed || 0) / total) * 100))}%`
}
function dateOnly(value) {
  return String(value || '').slice(0, 10) || '-'
}
function dateToInput(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCouponNo = '', ...filters } = params
  const result = await mock.query('coupons', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'createdAt', order: 'desc' },
  })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.type && row.type !== filters.type) return false
    if (filters.scope && row.scope !== filters.scope) return false
    if (kwName && !lower(row.name).includes(lower(kwName))) return false
    if (kwCouponNo && !lower(row.id).includes(lower(kwCouponNo))) return false
    if (!inDateRange(row.startAt, filters.startAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const editorVisible = ref(false)
const editorId = ref('')
const editorError = ref('')
const saving = ref(false)
const statusOptions = [{ label: '启用', value: true }, { label: '停用', value: false }]
const form = reactive({ name: '', type: '满减券', scope: '全场通用', total: 1000, threshold: 5000, value: 100, enabled: true, startDate: '', endDate: '' })

function todayInput(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function openEditor(row = null) {
  editorId.value = row?.id || ''
  editorError.value = ''
  form.name = row?.name || ''
  form.type = row?.type || '满减券'
  form.scope = row?.scope || '全场通用'
  form.total = row?.total ?? 1000
  form.threshold = row?.threshold ?? 5000
  form.value = row?.value ?? 100
  form.enabled = row ? row.status !== '停用' : true
  form.startDate = row ? dateToInput(row.startAt) : todayInput(0)
  form.endDate = row ? dateToInput(row.endAt) : todayInput(30)
  editorVisible.value = true
}

async function submitEditor() {
  editorError.value = ''
  if (!form.name.trim()) {
    editorError.value = '请填写券名称'
    return
  }
  if (form.type === '满减券' && (!Number(form.threshold) || Number(form.threshold) <= 0)) {
    editorError.value = '满减券需填写大于 0 的使用门槛'
    return
  }
  if (!Number(form.value) || Number(form.value) <= 0) {
    editorError.value = '请填写大于 0 的优惠力度'
    return
  }
  if (!Number(form.total) || Number(form.total) <= 0) {
    editorError.value = '发放总量需大于 0'
    return
  }
  if (!form.startDate || !form.endDate) {
    editorError.value = '请选择有效期'
    return
  }
  if (form.startDate > form.endDate) {
    editorError.value = '开始日期不能晚于结束日期'
    return
  }
  saving.value = true
  try {
    const startAt = new Date(`${form.startDate}T00:00:00`).toISOString()
    const endAt = new Date(`${form.endDate}T23:59:59`).toISOString()
    const payload = {
      name: form.name.trim(),
      type: form.type,
      scope: form.scope,
      total: Number(form.total),
      threshold: Number(form.threshold) || 0,
      value: Number(form.value),
      status: form.enabled ? '启用' : '停用',
      startAt,
      endAt,
    }
    if (editorId.value) {
      await mock.update('coupons', editorId.value, payload)
    } else {
      await mock.create('coupons', { ...payload, id: `CP${Date.now()}`, claimed: 0, used: 0, createdAt: new Date().toISOString() })
    }
    editorVisible.value = false
    showToast(editorId.value ? '优惠券已更新' : '优惠券已创建')
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[MarketingCoupon] 保存优惠券失败', error)
    editorError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  try {
    const status = row.status === '停用' ? '启用' : '停用'
    await mock.update('coupons', row.id, { status })
    showToast(status === '停用' ? '优惠券已停用' : '优惠券已启用')
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[MarketingCoupon] 切换状态失败', error)
    showToast('操作失败，请重试')
  }
}

onActivated(() => {
  listRef.value?.refresh()
})
onDeactivated(() => {
  editorVisible.value = false
})
</script>

<style scoped>
.name-cell { display: flex; flex-direction: column; gap: var(--space-xs); min-width: 0; }
.name-cell strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name-cell > span { display: flex; align-items: center; gap: var(--space-sm); }
.coupon-id { color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.rule-text { color: var(--color-primary); font-size: var(--fs-13); }
.progress-cell { display: flex; flex-direction: column; gap: var(--space-xs); }
.progress-line { height: 6px; overflow: hidden; border-radius: var(--radius-full); background: var(--bg-muted); }
.progress-line span { display: block; height: 100%; border-radius: var(--radius-full); background: var(--color-primary); }
.progress-cell .text-muted { font-size: var(--fs-12); }
.validity-cell { display: flex; flex-direction: column; gap: var(--space-xs); font-size: var(--fs-12); }
.form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-lg); }
.form-row.is-single { grid-template-columns: minmax(0, 1fr); }
.form-item { display: flex; align-items: center; gap: var(--space-sm); }
.form-item .form-label { flex-shrink: 0; white-space: nowrap; }
.form-item .form-control { flex: 1; min-width: 0; }
</style>
