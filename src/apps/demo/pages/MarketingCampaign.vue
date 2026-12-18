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
      title="活动"
      description="管理满赠、直降与秒杀活动，跟踪参与与转化"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无活动"
    >
      <template #actions>
      <button class="btn" type="button" @click="exportExcel('营销活动')">导出 Excel</button>
        <button class="btn btn-primary" type="button" @click="openEditor()">新建活动</button>
      </template>
      <template #cell-name="{ row }">
        <div class="name-cell">
          <strong>{{ row.name }}</strong>
          <span class="campaign-id">{{ row.id }}</span>
        </div>
      </template>
      <template #cell-type="{ value }"><span class="tag tag-info">{{ value }}</span></template>
      <template #cell-ruleText="{ value }"><span class="rule-text">{{ value }}</span></template>
      <template #cell-period="{ row }">
        <div class="validity-cell">
          <span>{{ dateOnly(row.startAt) }}</span>
          <span class="text-muted">至 {{ dateOnly(row.endAt) }}</span>
        </div>
      </template>
      <template #cell-effect="{ row }">
        <div class="goods-cell"><span>{{ row.joined.toLocaleString('zh-CN') }} 人参与</span><span class="goods-sku">{{ row.orders }} 单成交</span></div>
      </template>
      <template #cell-priority="{ value }"><span class="priority-badge">{{ value }}</span></template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openEditor(row)">编辑</button>
          <button v-if="row.status === '已下线'" class="btn btn-text" type="button" @click="toggleOnline(row, true)">上线</button>
          <button v-else-if="row.status !== '已结束'" class="btn btn-text" type="button" @click="toggleOnline(row, false)">下线</button>
          <button class="btn btn-text danger" type="button" @click="askDelete(row)">删除</button>
        </div>
      </template>
    </ListPage>

    <ProModal
      v-model:visible="editorVisible"
      :title="editorId ? '编辑活动' : '新建活动'"
      width="720px"
      :confirm-loading="saving"
      confirm-text="保存"
      @confirm="submitEditor"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>活动名称</label>
          <input v-model="form.name" class="form-control" type="text" placeholder="如：双十二黄金专场" maxlength="30" />
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label">活动类型</label>
            <ProSelect v-model="form.type" class="form-control">
              <option v-for="type in campaignTypes" :key="type" :value="type">{{ type }}</option>
            </ProSelect>
          </div>
          <div class="form-item">
            <label class="form-label">适用范围</label>
            <ProSelect v-model="form.scope" class="form-control">
              <option v-for="scope in scopes" :key="scope" :value="scope">{{ scope }}</option>
            </ProSelect>
          </div>
          <div class="form-item">
            <label class="form-label">优先级</label>
            <input v-model.number="form.priority" class="form-control" type="number" min="1" max="9" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>优惠内容</label>
          <textarea v-model="form.ruleText" class="form-control" rows="3" placeholder="如：满 10000 赠生肖金片，满 30000 赠红绳手链"></textarea>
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
        <p class="form-tip">活动状态将根据当前时间与起止日期自动计算，已下线的历史活动不会被自动恢复。</p>
        <p v-if="editorError" class="fs-12 text-red">{{ editorError }}</p>
      </div>
    </ProModal>

    <ProModal v-model:visible="deleteVisible" title="删除活动" width="420px" :confirm-loading="deleting" confirm-text="确认删除" @confirm="confirmDelete">
      <p class="fs-13">确定删除「{{ deleteTarget?.name }}」？删除后不可恢复。</p>
    </ProModal>
  </div>
</template>

<script setup>
import { onActivated, onDeactivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const campaignTypes = ['满赠', '直降', '秒杀', '新人礼']
const scopes = ['全场通用', '投资金条', '生肖金条']
const tabs = [
  { label: '全部', value: '全部' },
  { label: '进行中', value: '进行中' },
  { label: '未开始', value: '未开始' },
  { label: '已结束', value: '已结束' },
  { label: '已下线', value: '已下线' },
]
const activeTab = ref('全部')
const counts = reactive({ 全部: 0, 进行中: 0, 未开始: 0, 已结束: 0, 已下线: 0 })

const fields = [
  { key: 'kwName', label: '活动名称', placeholder: '请输入活动名称' },
  { key: 'kwCampaignNo', label: '活动编号', placeholder: '请输入活动编号' },
  { key: 'type', label: '活动类型', type: 'select', options: campaignTypes.map((value) => ({ label: value, value })) },
  { key: 'scope', label: '适用范围', type: 'select', options: scopes.map((value) => ({ label: value, value })) },
  { key: 'startAt', label: '开始时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'name', label: '活动', minWidth: 190 },
  { key: 'type', label: '类型', width: 85 },
  { key: 'ruleText', label: '优惠内容', minWidth: 240 },
  { key: 'scope', label: '适用范围', width: 110 },
  { key: 'period', label: '活动时间', width: 150 },
  { key: 'effect', label: '活动效果', width: 130 },
  { key: 'priority', label: '优先级', width: 80, align: 'center' },
  { key: 'status', label: '活动状态', width: 90 },
  { key: 'actions', label: '操作', width: 185, align: 'right' },
]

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
function computeStatus(startAt, endAt) {
  const now = Date.now()
  if (new Date(startAt).getTime() > now) return '未开始'
  if (new Date(endAt).getTime() < now) return '已结束'
  return '进行中'
}

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCampaignNo = '', ...filters } = params
  const result = await mock.query('campaigns', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'priority', order: 'asc' },
  })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
    if (filters.type && row.type !== filters.type) return false
    if (filters.scope && row.scope !== filters.scope) return false
    if (kwName && !lower(row.name).includes(lower(kwName))) return false
    if (kwCampaignNo && !lower(row.id).includes(lower(kwCampaignNo))) return false
    if (!inDateRange(row.startAt, filters.startAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('campaigns', { page: 1, pageSize: 10000 })
    counts.全部 = result.list.length
    for (const status of ['进行中', '未开始', '已结束', '已下线']) {
      counts[status] = result.list.filter((row) => row.status === status).length
    }
  } catch (error) {
    console.error('[MarketingCampaign] 活动数量加载失败', error)
  }
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  await listRef.value?.search({})
}

const editorVisible = ref(false)
const editorId = ref('')
const editorError = ref('')
const saving = ref(false)
const form = reactive({ name: '', type: '满赠', scope: '全场通用', ruleText: '', startDate: '', endDate: '', priority: 3 })

function todayInput(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function openEditor(row = null) {
  editorId.value = row?.id || ''
  editorError.value = ''
  form.name = row?.name || ''
  form.type = row?.type || '满赠'
  form.scope = row?.scope || '全场通用'
  form.ruleText = row?.ruleText || ''
  form.startDate = row ? dateToInput(row.startAt) : todayInput(0)
  form.endDate = row ? dateToInput(row.endAt) : todayInput(14)
  form.priority = row?.priority ?? 3
  editorVisible.value = true
}

async function submitEditor() {
  editorError.value = ''
  if (!form.name.trim()) {
    editorError.value = '请填写活动名称'
    return
  }
  if (!form.ruleText.trim()) {
    editorError.value = '请填写优惠内容'
    return
  }
  if (!form.startDate || !form.endDate) {
    editorError.value = '请选择活动时间'
    return
  }
  if (form.startDate > form.endDate) {
    editorError.value = '开始日期不能晚于结束日期'
    return
  }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const startAt = new Date(`${form.startDate}T00:00:00`).toISOString()
    const endAt = new Date(`${form.endDate}T23:59:59`).toISOString()
    const payload = {
      name: form.name.trim(),
      type: form.type,
      scope: form.scope,
      ruleText: form.ruleText.trim(),
      startAt,
      endAt,
      priority: Number(form.priority) || 3,
      status: computeStatus(startAt, endAt),
      updatedAt: now,
    }
    if (editorId.value) {
      const current = await mock.get('campaigns', editorId.value)
      if (current.status === '已下线') payload.status = '已下线'
      await mock.update('campaigns', editorId.value, payload)
    } else {
      await mock.create('campaigns', { ...payload, id: `CMP${Date.now()}`, joined: 0, orders: 0, createdAt: now })
    }
    editorVisible.value = false
    showToast(editorId.value ? '活动已更新' : '活动已创建')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingCampaign] 保存活动失败', error)
    editorError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function toggleOnline(row, online) {
  try {
    const status = online ? computeStatus(row.startAt, row.endAt) : '已下线'
    await mock.update('campaigns', row.id, { status, updatedAt: new Date().toISOString() })
    showToast(online ? '活动已上线' : '活动已下线')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingCampaign] 更新活动状态失败', error)
    showToast('操作失败，请重试')
  }
}

const deleteVisible = ref(false)
const deleteTarget = ref(null)
const deleting = ref(false)
function askDelete(row) {
  deleteTarget.value = row
  deleteVisible.value = true
}
async function confirmDelete() {
  deleting.value = true
  try {
    await mock.remove('campaigns', deleteTarget.value.id)
    deleteVisible.value = false
    showToast('活动已删除')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingCampaign] 删除活动失败', error)
    showToast('删除失败，请重试')
  } finally {
    deleting.value = false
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
  deleteVisible.value = false
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.name-cell { display: flex; flex-direction: column; gap: var(--space-xs); min-width: 0; }
.name-cell strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.campaign-id { color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.rule-text { display: block; color: var(--text-secondary); line-height: 1.6; }
.validity-cell { display: flex; flex-direction: column; gap: var(--space-xs); font-size: var(--fs-12); }
.goods-sku { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.priority-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 22px; padding: 0 6px; border-radius: var(--radius-sm); background: var(--bg-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.form-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); }
</style>
