<template>
  <div>
    <ListPage
      ref="listRef"
      title="异常单"
      description="系统生成的资金与订单状态不一致记录，处理结果独立留痕"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无异常单"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('异常订单')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-amount="{ value }"><strong class="price">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ row }">
        <div class="status-cell"><StatusTag :status="row.status" /><StatusTag v-if="row.result" :status="row.result" /></div>
      </template>
      <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.status === '待处理'" v-permission="'trade:audit'" class="btn btn-text" type="button" @click="openHandle(row)">处理</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="异常单详情" width="820px" :show-footer="false">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.type }} · {{ formatDateTime(detail.createdAt) }}</span></div>
          <div class="status-cell"><StatusTag :status="detail.status" /><StatusTag v-if="detail.result" :status="detail.result" /></div>
        </div>
        <section class="detail-section">
          <h3>关联信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">关联订单</span><span class="desc-value mono">{{ detail.orderId }}</span></div>
            <div class="desc-item"><span class="desc-label">支付单号</span><span class="desc-value mono">{{ detail.payNo }}</span></div>
            <div class="desc-item"><span class="desc-label">会员</span><span class="desc-value">{{ detail.memberName }} · {{ detail.phone }}</span></div>
            <div class="desc-item"><span class="desc-label">涉及金额</span><span class="desc-value">¥{{ money(detail.amount) }}</span></div>
            <div class="desc-item"><span class="desc-label">资金流水</span><span class="desc-value mono">{{ detail.fundFlowId }}</span></div>
          </div>
          <div class="notice-box danger"><strong>不一致原因</strong><span>{{ detail.reason }}</span></div>
        </section>
        <section class="detail-section">
          <h3>处理记录</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">处理人</span><span class="desc-value">{{ detail.handler || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">处理时间</span><span class="desc-value">{{ detail.handledAt ? formatDateTime(detail.handledAt) : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">处理结果</span><span class="desc-value">{{ detail.result || '待处理' }}</span></div>
            <div class="desc-item desc-wide"><span class="desc-label">处理说明</span><span class="desc-value">{{ detail.handleRemark || '-' }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal v-model:visible="handleVisible" title="处理异常单" width="560px" :confirm-loading="saving" confirm-text="确认提交" @confirm="submitHandle">
      <div v-if="handleTarget" class="form-stack">
        <div class="notice-box">异常单处理结果为「已退回」或「已补登」，提交后异常单关闭，资金流水仅新增不修改。</div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>处理结果</label>
          <ProSelect v-model="handleForm.result" class="form-control">
            <option value="已退回">已退回</option>
            <option value="已补登">已补登</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>处理说明</label>
          <textarea v-model="handleForm.remark" class="form-control" rows="4" placeholder="请填写核对资金流水后的处理说明"></textarea>
        </div>
        <p v-if="handleError" class="fs-12 text-red">{{ handleError }}</p>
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
const fields = [
  { key: 'kwAbnormalNo', label: '异常单号', placeholder: '请输入异常单号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwPayNo', label: '支付单号', placeholder: '请输入支付单号' },
  { key: 'type', label: '异常类型', type: 'select', options: ['超时后到账', '多笔支付成功', '重复支付', '状态不一致'].map((value) => ({ label: value, value })) },
  { key: 'status', label: '处理状态', type: 'select', options: [{ label: '待处理', value: '待处理' }, { label: '已处理', value: '已处理' }] },
]
const columns = [
  { key: 'id', label: '异常单号', width: 160 },
  { key: 'type', label: '异常类型', width: 120 },
  { key: 'orderId', label: '关联订单', width: 160 },
  { key: 'memberName', label: '会员', width: 100 },
  { key: 'amount', label: '涉及金额', width: 120, align: 'right' },
  { key: 'status', label: '异常单状态', width: 150 },
  { key: 'createdAt', label: '生成时间', width: 150 },
  { key: 'actions', label: '操作', width: 130, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('abnormalOrders', { page: 1, pageSize: 10000, sorter: { field: 'createdAt', order: 'desc' } })
  const kwAbnormalNo = String(filters.kwAbnormalNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwPayNo = String(filters.kwPayNo || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.type && row.type !== filters.type) return false
    if (filters.status && row.status !== filters.status) return false
    if (kwAbnormalNo && !String(row.id ?? '').toLowerCase().includes(kwAbnormalNo)) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwPayNo && !String(row.payNo ?? '').toLowerCase().includes(kwPayNo)) return false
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

const handleVisible = ref(false)
const handleTarget = ref(null)
const handleError = ref('')
const saving = ref(false)
const handleForm = reactive({ result: '已退回', remark: '' })
function openHandle(row) {
  handleTarget.value = row
  handleForm.result = '已退回'
  handleForm.remark = ''
  handleError.value = ''
  handleVisible.value = true
}
async function submitHandle() {
  const remark = handleForm.remark.trim()
  if (!remark) {
    handleError.value = '请填写处理说明'
    return
  }
  saving.value = true
  try {
    await mock.update('abnormalOrders', handleTarget.value.id, {
      status: '已处理',
      result: handleForm.result,
      handler: '运营专员',
      handledAt: new Date().toISOString(),
      handleRemark: remark,
    })
    handleVisible.value = false
    showToast('异常单已处理')
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.price { font-variant-numeric: tabular-nums; }
.status-cell { display: flex; flex-wrap: wrap; gap: var(--space-xs); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.notice-box { margin-top: var(--space-lg); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); line-height: 1.6; }
.form-stack .notice-box { margin-top: 0; background: var(--color-info-soft); color: var(--text-secondary); }
.desc-wide { grid-column: 1 / -1; }
</style>
