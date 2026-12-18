<template>
  <div>
    <ListPage
      ref="listRef"
      title="发票管理"
      description="核对开票申请、上传发票文件并手动维护开票状态"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无发票申请"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('发票')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-title="{ row }">
        <div class="goods-cell"><span>{{ row.title }}</span><span class="sub">{{ row.titleType }} · {{ row.bizType }}</span></div>
      </template>
      <template #cell-amount="{ value }"><strong class="price">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-appliedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="goDetail(row)">详情</button>
          <button v-if="row.status === '开票中'" v-permission="'invoice:upload'" class="btn btn-text" type="button" @click="openUpload(row)">上传发票</button>
          <button v-if="row.status === '开票中' && row.invoiceFile" v-permission="'invoice:update'" class="btn btn-text" type="button" @click="openUpdate(row)">更新状态</button>
          <button v-if="row.status === '已开票'" v-permission="'invoice:redflush'" class="btn btn-text danger" type="button" @click="openRed(row)">红冲登记</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="uploadVisible" title="上传发票文件" width="560px" :confirm-loading="saving" confirm-text="确认上传" @confirm="submitUpload">
      <div v-if="target" class="form-stack">
        <div class="target-card"><strong>{{ target.id }}</strong><span>{{ target.title }} · ¥{{ money(target.amount) }}</span></div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>发票文件</label>
          <input class="form-control" type="file" accept=".pdf,.jpg,.jpeg,.png" @change="onFileChange" />
          <p class="form-tip">支持 PDF、JPG、PNG，单文件不超过 10MB</p>
        </div>
        <div class="form-item">
          <label class="form-label">上传备注</label>
          <textarea v-model="form.remark" class="form-control" rows="3" placeholder="可填写发票版本或补充说明"></textarea>
        </div>
        <p v-if="error" class="fs-12 text-red">{{ error }}</p>
      </div>
    </ProModal>

    <ProModal v-model:visible="updateVisible" title="更新开票状态" width="520px" :confirm-loading="saving" confirm-text="确认更新" @confirm="submitUpdate">
      <div v-if="target" class="form-stack">
        <div class="notice-box">将发票状态由「开票中」更新为「已开票」，系统未与发票系统直连，状态由财务手动维护。</div>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">发票文件</span><span class="desc-value">{{ target.invoiceFile }}</span></div>
          <div class="desc-item"><span class="desc-label">开票金额</span><span class="desc-value">¥{{ money(target.amount) }}</span></div>
        </div>
      </div>
    </ProModal>

    <ProModal v-model:visible="redVisible" title="红冲登记" width="560px" :confirm-loading="saving" confirm-text="确认红冲" @confirm="submitRed">
      <div v-if="target" class="form-stack">
        <div class="notice-box danger">红冲后不可恢复，用户端可重新申请开票，管理端不自动重开。</div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>红冲原因</label>
          <textarea v-model="form.reason" class="form-control" rows="4" placeholder="请填写红冲原因"></textarea>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>红冲凭证</label>
          <input class="form-control" type="file" accept=".pdf,.jpg,.jpeg,.png" @change="onFileChange" />
        </div>
        <p v-if="error" class="fs-12 text-red">{{ error }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const router = useRouter()
const listRef = ref(null)
const fields = [
  { key: 'kwInvoiceNo', label: '发票编号', placeholder: '请输入发票编号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwTitle', label: '抬头', placeholder: '请输入抬头' },
  { key: 'status', label: '发票状态', type: 'select', options: ['开票中', '已开票', '已红冲'].map((value) => ({ label: value, value })) },
  { key: 'titleType', label: '抬头类型', type: 'select', options: [{ label: '个人', value: '个人' }, { label: '企业', value: '企业' }] },
  { key: 'appliedAt', label: '申请时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '发票编号', width: 160 },
  { key: 'orderId', label: '关联订单', width: 160 },
  { key: 'title', label: '发票抬头', minWidth: 220 },
  { key: 'amount', label: '开票金额', width: 120, align: 'right' },
  { key: 'type', label: '发票类型', width: 100 },
  { key: 'status', label: '开票状态', width: 90 },
  { key: 'appliedAt', label: '申请时间', width: 150 },
  { key: 'actions', label: '操作', width: 260, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('invoices', { page: 1, pageSize: 10000, sorter: { field: 'appliedAt', order: 'desc' } })
  const kwInvoiceNo = String(filters.kwInvoiceNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwTitle = String(filters.kwTitle || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (filters.titleType && row.titleType !== filters.titleType) return false
    if (kwInvoiceNo && !String(row.id ?? '').toLowerCase().includes(kwInvoiceNo)) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwTitle && !String(row.title ?? '').toLowerCase().includes(kwTitle)) return false
    if (!inDateRange(row.appliedAt, filters.appliedAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

function goDetail(row) {
  router.push(`/admin/invoice-detail/${row.id}`)
}

const target = ref(null)
const uploadVisible = ref(false)
const updateVisible = ref(false)
const redVisible = ref(false)
const saving = ref(false)
const error = ref('')
const form = reactive({ remark: '', reason: '', fileName: '' })
const operator = '财务结算 李静'

function resetForm() {
  form.remark = ''
  form.reason = ''
  form.fileName = ''
  error.value = ''
}
function onFileChange(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    error.value = '文件超过 10MB，请重新选择'
    event.target.value = ''
    return
  }
  form.fileName = file.name
}
function openUpload(row) {
  target.value = row
  resetForm()
  uploadVisible.value = true
}
function openUpdate(row) {
  target.value = row
  resetForm()
  updateVisible.value = true
}
function openRed(row) {
  target.value = row
  resetForm()
  redVisible.value = true
}

async function submitUpload() {
  if (!form.fileName) {
    error.value = '请选择发票文件'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('invoices', target.value.id)
    const now = new Date().toISOString()
    await mock.update('invoices', current.id, {
      invoiceFile: form.fileName,
      fileUploadedBy: operator,
      fileUploadedAt: now,
      updatedBy: operator,
      updatedAt: now,
      statusLogs: [
        ...(current.statusLogs || []),
        { before: current.status, after: current.status, operator, time: now, remark: `上传发票文件：${form.fileName}` },
      ],
    })
    uploadVisible.value = false
    showToast('发票文件已上传，请更新开票状态')
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

async function submitUpdate() {
  saving.value = true
  try {
    const current = await mock.get('invoices', target.value.id)
    if (!current.invoiceFile) throw new Error('请先上传发票文件')
    const now = new Date().toISOString()
    await mock.update('invoices', current.id, {
      status: '已开票',
      invoiceNo: `031002${String(900000 + Number(current.id.slice(-3)))}`,
      issuedAt: now,
      updatedBy: operator,
      updatedAt: now,
      statusLogs: [
        ...(current.statusLogs || []),
        { before: '开票中', after: '已开票', operator, time: now, remark: '上传发票文件后手动更新开票状态' },
      ],
    })
    updateVisible.value = false
    showToast('开票状态已更新为已开票')
    listRef.value?.refresh()
  } catch (submitError) {
    error.value = submitError.message
    showToast(submitError.message)
  } finally {
    saving.value = false
  }
}

async function submitRed() {
  if (!form.reason.trim()) {
    error.value = '请填写红冲原因'
    return
  }
  if (!form.fileName) {
    error.value = '请上传红冲凭证'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('invoices', target.value.id)
    const now = new Date().toISOString()
    await mock.update('invoices', current.id, {
      status: '已红冲',
      redReason: form.reason.trim(),
      redFile: form.fileName,
      redOperator: operator,
      redAt: now,
      updatedBy: operator,
      updatedAt: now,
      statusLogs: [
        ...(current.statusLogs || []),
        { before: '已开票', after: '已红冲', operator, time: now, remark: form.reason.trim() },
      ],
    })
    redVisible.value = false
    showToast('红冲已登记')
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
.target-card { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
</style>
