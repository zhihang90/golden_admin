<template>
  <div>
    <ListPage
      ref="listRef"
      title="充值单"
      description="核对渠道流水，补登到账或标记失败"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无充值单"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('充值订单')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-memberName="{ row }">
        <div class="goods-cell"><span>{{ row.memberName }}</span><span class="sub">{{ row.phone }}</span></div>
      </template>
      <template #cell-amount="{ value }"><strong class="price">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="canAudit(row)" v-permission="'wallet:audit'" class="btn btn-text" type="button" @click="openAudit(row)">核对</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="充值单详情" width="720px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.memberName }} · {{ detail.phone }}</span></div>
          <StatusTag :status="detail.status" />
        </div>
        <section class="detail-section">
          <h3>充值信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">充值金额</span><span class="desc-value price">¥{{ money(detail.amount) }}</span></div>
            <div class="desc-item"><span class="desc-label">专属收款账号</span><span class="desc-value mono">{{ detail.receiveAccount }}</span></div>
            <div class="desc-item"><span class="desc-label">渠道流水号</span><span class="desc-value mono">{{ detail.channelNo || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">创建时间</span><span class="desc-value">{{ formatDateTime(detail.createdAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">回调时间</span><span class="desc-value">{{ detail.callbackAt ? formatDateTime(detail.callbackAt) : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">核对人</span><span class="desc-value">{{ detail.operator || '-' }}</span></div>
            <div v-if="detail.abnormalId" class="desc-item"><span class="desc-label">关联异常单</span><span class="desc-value mono">{{ detail.abnormalId }}</span></div>
            <div v-if="detail.failReason" class="desc-item desc-wide"><span class="desc-label">失败原因</span><span class="desc-value">{{ detail.failReason }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal v-model:visible="auditVisible" title="充值核对" width="560px" :confirm-loading="saving" confirm-text="确认提交" @confirm="submitAudit">
      <div v-if="auditTarget" class="form-stack">
        <div class="target-card"><strong>{{ auditTarget.id }}</strong><span>¥{{ money(auditTarget.amount) }} · {{ auditTarget.memberName }}</span></div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>核对结果</label>
          <ProSelect v-model="auditForm.result" class="form-control">
            <option value="成功">补登到账</option>
            <option value="失败">标记失败</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>核对说明</label>
          <textarea v-model="auditForm.remark" class="form-control" rows="4" placeholder="请填写渠道流水核对说明"></textarea>
        </div>
        <p v-if="auditError" class="fs-12 text-red">{{ auditError }}</p>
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
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const statuses = ['待付款', '确认中', '成功', '失败', '已关闭']
const fields = [
  { key: 'kwRechargeNo', label: '充值单号', placeholder: '请输入充值单号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'status', label: '充值状态', type: 'select', options: statuses.map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '创建时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '充值单号', width: 165 },
  { key: 'memberName', label: '会员', width: 140 },
  { key: 'amount', label: '充值金额', width: 120, align: 'right' },
  { key: 'receiveAccount', label: '专属收款账号', width: 210 },
  { key: 'status', label: '充值状态', width: 95 },
  { key: 'createdAt', label: '创建时间', width: 150 },
  { key: 'actions', label: '操作', width: 140, align: 'right' },
]

function canAudit(row) {
  return row.status === '确认中' || (row.status === '失败' && Boolean(row.abnormalId))
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('rechargeOrders', { page: 1, pageSize: 10000, sorter: { field: 'createdAt', order: 'desc' } })
  const kwRechargeNo = String(filters.kwRechargeNo || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (kwRechargeNo && !String(row.id ?? '').toLowerCase().includes(kwRechargeNo)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = row
  detailVisible.value = true
}

const auditVisible = ref(false)
const auditTarget = ref(null)
const auditError = ref('')
const saving = ref(false)
const auditForm = reactive({ result: '成功', remark: '' })
function openAudit(row) {
  auditTarget.value = row
  auditForm.result = '成功'
  auditForm.remark = ''
  auditError.value = ''
  auditVisible.value = true
}
async function submitAudit() {
  if (!auditForm.remark.trim()) {
    auditError.value = '请填写核对说明'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('rechargeOrders', auditTarget.value.id)
    if (!canAudit(current)) {
      auditVisible.value = false
      showToast(`该充值单当前状态为「${current.status}」，不可重复核对`)
      await listRef.value?.refresh()
      return
    }
    await mock.update('rechargeOrders', auditTarget.value.id, {
      status: auditForm.result,
      confirmedAt: new Date().toISOString(),
      operator: '财务结算 李静',
      failReason: auditForm.result === '失败' ? auditForm.remark.trim() : '',
    })
    auditVisible.value = false
    showToast(auditForm.result === '成功' ? '充值已补登到账' : '充值单已标记失败')
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.price { font-variant-numeric: tabular-nums; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.target-card { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.desc-wide { grid-column: 1 / -1; }
</style>
