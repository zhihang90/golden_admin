<template>
  <div>
    <div class="notice">误核销登记仅做标记与留痕，不回退企业订单状态，资金与发票由线下协商处理。</div>
    <ListPage
      ref="listRef"
      title="误核销登记"
      description="对已提货订单登记误核销原因与处理说明"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无核销记录"
    >
      <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-enterpriseName="{ value }"><span class="ellipsis">{{ value }}</span></template>
      <template #cell-grams="{ value }"><strong>{{ value }}g</strong></template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-verifiedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button v-if="row.status === '正常'" v-permission="'enterprise:misverify'" class="btn btn-text danger" type="button" @click="openRegister(row)">登记误核销</button>
          <span v-else class="text-muted fs-12">{{ row.misHandler }} 已登记</span>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="registerVisible" title="登记误核销" width="600px" :confirm-loading="saving" confirm-text="确认登记" @confirm="submitRegister">
      <div v-if="registerTarget" class="form-stack">
        <div class="target-card">
          <div><strong>{{ registerTarget.orderId }}</strong><span>{{ registerTarget.enterpriseName }} · {{ registerTarget.store }}</span></div>
          <span>{{ registerTarget.grams }}g</span>
        </div>
        <div class="notice-box danger">登记后核销记录标记为误核销，订单状态保持已提货，不可回退。</div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>误核销原因</label>
          <textarea v-model="registerForm.reason" class="form-control" rows="4" placeholder="请填写误核销的具体原因"></textarea>
        </div>
        <p v-if="registerError" class="fs-12 text-red">{{ registerError }}</p>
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
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const fields = [
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwEnterprise', label: '企业名称', placeholder: '请输入企业名称' },
  { key: 'kwOperator', label: '核销人', placeholder: '请输入核销人' },
  { key: 'status', label: '核销状态', type: 'select', options: [{ label: '正常', value: '正常' }, { label: '误核销', value: '误核销' }] },
]
const columns = [
  { key: 'orderId', label: '订单号', width: 165 },
  { key: 'enterpriseName', label: '企业', minWidth: 220 },
  { key: 'store', label: '门店', width: 170 },
  { key: 'operator', label: '核销人', width: 140 },
  { key: 'grams', label: '克重', width: 80 },
  { key: 'status', label: '状态', width: 90 },
  { key: 'verifiedAt', label: '核销时间', width: 150 },
  { key: 'actions', label: '操作', width: 140, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('enterpriseVerifications', { page: 1, pageSize: 10000, sorter: { field: 'verifiedAt', order: 'desc' } })
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwEnterprise = String(filters.kwEnterprise || '').trim().toLowerCase()
  const kwOperator = String(filters.kwOperator || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwEnterprise && !String(row.enterpriseName ?? '').toLowerCase().includes(kwEnterprise)) return false
    if (kwOperator && !String(row.operator ?? '').toLowerCase().includes(kwOperator)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const registerVisible = ref(false)
const registerTarget = ref(null)
const registerError = ref('')
const saving = ref(false)
const registerForm = reactive({ reason: '' })
function openRegister(row) {
  registerTarget.value = row
  registerForm.reason = ''
  registerError.value = ''
  registerVisible.value = true
}
async function submitRegister() {
  const reason = registerForm.reason.trim()
  if (!reason) {
    registerError.value = '请填写误核销原因'
    return
  }
  saving.value = true
  try {
    await mock.update('enterpriseVerifications', registerTarget.value.id, {
      status: '误核销',
      misReason: reason,
      misHandler: '运营专员',
      misRegisteredAt: new Date().toISOString(),
    })
    registerVisible.value = false
    showToast('误核销已登记，订单状态保持不变')
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.notice { margin-bottom: var(--space-md); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.ellipsis { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.target-card { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
</style>
