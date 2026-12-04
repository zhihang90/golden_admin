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
      title="优惠券"
      description="配置满减、立减与折扣券，跟踪领取与核销情况"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      :primary-count="5"
      empty-text="暂无优惠券"
    >
      <template #actions>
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
          <button class="btn btn-text" type="button" @click="toggleStatus(row)">{{ row.status === '已停用' ? '启用' : '停用' }}</button>
          <button class="btn btn-text" type="button" @click="copyCoupon(row)">复制</button>
        </div>
      </template>
    </ListPage>

    <ProModal
      v-model:visible="editorVisible"
      :title="editorId ? '编辑优惠券' : '新建优惠券'"
      width="720px"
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
            <select v-model="form.type" class="form-control">
              <option v-for="type in couponTypes" :key="type" :value="type">{{ type }}</option>
            </select>
          </div>
          <div class="form-item">
            <label class="form-label">适用范围</label>
            <select v-model="form.scope" class="form-control">
              <option v-for="scope in scopes" :key="scope" :value="scope">{{ scope }}</option>
            </select>
          </div>
          <div class="form-item">
            <label class="form-label">发放总量</label>
            <input v-model.number="form.total" class="form-control" type="number" min="1" />
          </div>
        </div>
        <div class="form-row">
          <div v-if="form.type === '满减券'" class="form-item">
            <label class="form-label"><span class="required">*</span>使用门槛（元）</label>
            <input v-model.number="form.threshold" class="form-control" type="number" min="0" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>{{ form.type === '折扣券' ? '折扣（如 9.5）' : '优惠金额（元）' }}</label>
            <input v-model.number="form.value" class="form-control" type="number" min="0" step="0.1" />
          </div>
          <div class="form-item">
            <label class="form-label">状态</label>
            <select v-model="form.status" class="form-control">
              <option v-for="status in statuses" :key="status" :value="status">{{ status }}</option>
            </select>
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
        <div class="notice-box">
          <span>优惠力度预览：<strong>{{ ruleText(form) }}</strong>，适用「{{ form.scope }}」，有效期 {{ form.startDate || '-' }} 至 {{ form.endDate || '-' }}。</span>
        </div>
        <p v-if="editorError" class="fs-12 text-red">{{ editorError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { onActivated, onDeactivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import { showToast } from '../../../framework/utils/toast.js'
import { formatMoney } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const couponTypes = ['满减券', '立减券', '折扣券']
const scopes = ['全场通用', '投资金条', '生肖金条']
const statuses = ['进行中', '未开始', '已结束', '已停用']
const tabs = [
  { label: '全部', value: '全部' },
  { label: '进行中', value: '进行中' },
  { label: '未开始', value: '未开始' },
  { label: '已结束', value: '已结束' },
  { label: '已停用', value: '已停用' },
]
const activeTab = ref('全部')
const counts = reactive({ 全部: 0, 进行中: 0, 未开始: 0, 已结束: 0, 已停用: 0 })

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
  { key: 'status', label: '状态', width: 90 },
  { key: 'actions', label: '操作', width: 165, align: 'right' },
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
    if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
    if (filters.type && row.type !== filters.type) return false
    if (filters.scope && row.scope !== filters.scope) return false
    if (kwName && !lower(row.name).includes(lower(kwName))) return false
    if (kwCouponNo && !lower(row.id).includes(lower(kwCouponNo))) return false
    if (!inDateRange(row.startAt, filters.startAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('coupons', { page: 1, pageSize: 10000 })
    counts.全部 = result.list.length
    for (const status of statuses) {
      counts[status] = result.list.filter((row) => row.status === status).length
    }
  } catch (error) {
    console.error('[MarketingCoupon] 优惠券数量加载失败', error)
  }
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  await listRef.value?.search({})
}

function computeStatus(startAt, endAt, fallback) {
  if (fallback === '已停用') return '已停用'
  const now = Date.now()
  if (new Date(startAt).getTime() > now) return '未开始'
  if (new Date(endAt).getTime() < now) return '已结束'
  return '进行中'
}

const editorVisible = ref(false)
const editorId = ref('')
const editorError = ref('')
const saving = ref(false)
const form = reactive({ name: '', type: '满减券', scope: '全场通用', total: 1000, threshold: 5000, value: 100, status: '进行中', startDate: '', endDate: '' })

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
  form.status = row?.status || '进行中'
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
      status: form.status === '已停用' ? '已停用' : computeStatus(startAt, endAt, form.status),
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
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingCoupon] 保存优惠券失败', error)
    editorError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  try {
    const status = row.status === '已停用'
      ? computeStatus(row.startAt, row.endAt, '进行中')
      : '已停用'
    await mock.update('coupons', row.id, { status })
    showToast(status === '已停用' ? '优惠券已停用' : '优惠券已启用')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingCoupon] 切换状态失败', error)
    showToast('操作失败，请重试')
  }
}

async function copyCoupon(row) {
  try {
    await mock.create('coupons', {
      ...row,
      id: `CP${Date.now()}`,
      name: `${row.name}（副本）`,
      claimed: 0,
      used: 0,
      status: computeStatus(row.startAt, row.endAt, '进行中'),
      createdAt: new Date().toISOString(),
    })
    showToast('优惠券已复制')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingCoupon] 复制优惠券失败', error)
    showToast('复制失败，请重试')
  }
}

onMounted(() => {
  loadCounts()
})
onActivated(() => {
  listRef.value?.refresh()
  loadCounts()
})
onDeactivated(() => {
  editorVisible.value = false
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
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
.form-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
</style>
