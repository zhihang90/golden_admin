<template>
  <ListPage
    ref="listRef"
    title="购销信息台账"
    description="会员单位投资性实物黄金购销信息台账，一条购金记录可对应多条产成品明细"
    :fields="fields"
    :columns="columns"
    :request="request"
    expandable
    :page-size="10"
    empty-text="暂无购销信息台账数据"
  >
    <template #actions>
      <button class="btn btn-primary" type="button" @click="openCreate">新增台账</button>
      <button class="btn" type="button" @click="exportReport">导出 Excel</button>
    </template>
    <template #cell-index="{ index }">{{ index + 1 }}</template>
    <template #cell-purchaseTime="{ value }">{{ fmtTime(value) }}</template>
    <template #cell-withdrawTime="{ value }">{{ fmtTime(value) }}</template>
    <template #cell-amount="{ value }">¥{{ money(value) }}</template>
    <template #cell-taxReportDate="{ value }">{{ value || '-' }}</template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
        <button class="btn btn-text danger" type="button" @click="askDelete(row)">删除</button>
      </div>
    </template>

    <template #expanded="{ row }">
      <div class="detail-panel">
        <div class="detail-panel-head">
          <strong>产成品明细</strong>
          <span class="detail-panel-tip">共 {{ row.details?.length || 0 }} 条产成品记录，与上方购金记录为多对一关系</span>
        </div>
        <div class="detail-table-wrap">
          <table class="data-table detail-table">
            <thead>
              <tr>
                <th>产成品名称</th>
                <th class="num-cell">实际耗用黄金数量（公斤）</th>
                <th class="num-cell">剩余黄金数量（公斤）</th>
                <th class="num-cell">产成品数量（公斤）</th>
                <th>销售发票号码</th>
                <th>销售对象</th>
                <th>销售时间</th>
                <th>备注</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in row.details || []" :key="index">
                <td>{{ item.productName || '-' }}</td>
                <td class="num-cell">{{ fmtKg(item.goldUsedKg) }}</td>
                <td class="num-cell">{{ fmtKg(item.remainingGoldKg) }}</td>
                <td class="num-cell">{{ fmtKg(item.productQtyKg) }}</td>
                <td class="mono">{{ item.salesInvoiceNo || '-' }}</td>
                <td>{{ item.buyer || '-' }}</td>
                <td>{{ fmtTime(item.salesTime) }}</td>
                <td>{{ item.remark || '-' }}</td>
              </tr>
              <tr v-if="!(row.details || []).length">
                <td colspan="8" class="detail-empty">暂无产成品明细</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增购销信息' : '编辑购销信息'"
    width="1080px"
    :confirm-loading="saving"
    confirm-text="保存"
    height="min(calc(100vh - 48px), 800px)"
    @confirm="save"
  >
    <div class="form-stack ledger-form">
      <div class="form-section-title">购金信息</div>
      <div class="form-row ledger-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>购金时间</label>
          <input v-model="form.purchaseTime" type="datetime-local" class="form-control" />
        </div>
        <div class="form-item">
          <label class="form-label">提金出库时间</label>
          <input v-model="form.withdrawTime" type="datetime-local" class="form-control" />
        </div>
      </div>
      <div class="form-row ledger-row">
        <div class="form-item">
          <label class="form-label">标准黄金编号</label>
          <input v-model="form.standardGoldNo" class="form-control" placeholder="请输入标准黄金编号" />
        </div>
        <div class="form-item">
          <label class="form-label">牌号</label>
          <input v-model="form.brandMark" class="form-control" placeholder="请输入牌号" />
        </div>
      </div>
      <div class="form-row ledger-row">
        <div class="form-item">
          <label class="form-label">规格</label>
          <input v-model="form.spec" class="form-control" placeholder="例如：1000克" />
        </div>
        <div class="form-item">
          <label class="form-label">成色</label>
          <input v-model="form.fineness" class="form-control" placeholder="例如：Au99.99" />
        </div>
      </div>
      <div class="form-row ledger-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>金额（元）</label>
          <input v-model.number="form.amount" type="number" min="0" step="0.01" class="form-control" placeholder="请输入购金金额" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>提金人姓名</label>
          <input v-model="form.withdrawerName" class="form-control" placeholder="请输入提金人姓名" />
        </div>
      </div>
      <div class="form-row ledger-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>提金人身份证号码</label>
          <input v-model="form.withdrawerIdNo" class="form-control" maxlength="18" placeholder="请输入18位身份证号码" />
        </div>
        <div class="form-item">
          <label class="form-label">购金发票号码</label>
          <input v-model="form.purchaseInvoiceNo" class="form-control" placeholder="请输入购金发票号码" />
        </div>
      </div>
      <div class="form-row ledger-row">
        <div class="form-item">
          <label class="form-label">申报用途</label>
          <input v-model="form.declaredPurpose" class="form-control" placeholder="请输入申报用途" />
        </div>
        <div class="form-item">
          <label class="form-label">实际用途</label>
          <input v-model="form.actualPurpose" class="form-control" placeholder="请输入实际用途" />
        </div>
      </div>
      <div class="form-row ledger-row">
        <div class="form-item">
          <label class="form-label">实际用途改变记录</label>
          <textarea v-model="form.purposeChangeLog" class="form-control" rows="2" placeholder="用途未变更可留空"></textarea>
        </div>
        <div class="form-item">
          <label class="form-label">改变用途向税务机关报告日</label>
          <input v-model="form.taxReportDate" type="date" class="form-control" />
        </div>
      </div>

      <div class="detail-section-head">
        <div>
          <span class="form-section-title detail-section-title">产成品明细</span>
          <p class="form-tip">一条购金记录可对应多条产成品明细，请逐条填写产成品的耗用、剩余与销售信息</p>
        </div>
        <button class="btn btn-sm" type="button" @click="addDetail">添加产成品</button>
      </div>

      <div v-for="(item, index) in form.details" :key="item._key" class="detail-card">
        <div class="detail-card-head">
          <strong>产成品 {{ index + 1 }}</strong>
          <button
            class="btn btn-text danger"
            type="button"
            :disabled="form.details.length <= 1"
            :title="form.details.length <= 1 ? '至少保留一条产成品明细' : ''"
            @click="removeDetail(index)"
          >删除</button>
        </div>
        <div class="form-row detail-grid">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>产成品名称</label>
            <input v-model="item.productName" class="form-control" placeholder="请输入产成品名称" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>产成品数量（公斤）</label>
            <input v-model.number="item.productQtyKg" type="number" min="0" step="0.001" class="form-control" placeholder="请输入产成品数量" />
          </div>
        </div>
        <div class="form-row detail-grid">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>实际耗用黄金数量（公斤）</label>
            <input v-model.number="item.goldUsedKg" type="number" min="0" step="0.001" class="form-control" placeholder="请输入实际耗用数量" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>剩余黄金数量（公斤）</label>
            <input v-model.number="item.remainingGoldKg" type="number" min="0" step="0.001" class="form-control" placeholder="请输入剩余黄金数量" />
          </div>
        </div>
        <div class="form-row detail-grid">
          <div class="form-item">
            <label class="form-label">销售发票号码</label>
            <input v-model="item.salesInvoiceNo" class="form-control" placeholder="请输入销售发票号码" />
          </div>
          <div class="form-item">
            <label class="form-label">销售对象</label>
            <input v-model="item.buyer" class="form-control" placeholder="请输入销售对象" />
          </div>
        </div>
        <div class="form-row detail-grid">
          <div class="form-item">
            <label class="form-label">销售时间</label>
            <input v-model="item.salesTime" type="datetime-local" class="form-control" />
          </div>
          <div class="form-item">
            <label class="form-label">备注</label>
            <input v-model="item.remark" class="form-control" placeholder="选填" />
          </div>
        </div>
      </div>
    </div>
  </ProModal>

  <ProModal v-model:visible="deleteVisible" title="删除台账记录" width="420px" :confirm-loading="deleting" confirm-text="确认删除" @confirm="confirmDelete">
    <p class="fs-13">确定删除提金人「{{ deleteTarget?.withdrawerName }}」的这条购销信息台账吗？其对应的 {{ deleteTarget?.details?.length || 0 }} 条产成品明细将一并删除，且不可恢复。</p>
  </ProModal>
</template>

<script setup>
import { onActivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const exportStats = ref({ records: 0, details: 0 })

const fields = [
  { key: 'purchaseTime', label: '购金时间', type: 'dateRange', width: 320 },
  { key: 'withdrawerName', label: '提金人姓名', placeholder: '请输入提金人姓名' },
  { key: 'standardGoldNo', label: '标准黄金编号', placeholder: '请输入标准黄金编号' },
  { key: 'purchaseInvoiceNo', label: '购金发票号码', placeholder: '请输入购金发票号码' },
]

const columns = [
  { key: 'index', label: '序号', width: 64, align: 'center' },
  { key: 'purchaseTime', label: '购金时间', width: 150 },
  { key: 'withdrawTime', label: '提金出库时间', width: 150, tip: '提金人实际办理黄金出库的时间。' },
  { key: 'standardGoldNo', label: '标准黄金编号', width: 160, tip: '本次购金对应的标准黄金唯一编号，例如上金所仓单编号或出库单编号。' },
  { key: 'brandMark', label: '牌号', width: 90, tip: '标准黄金的注册商标或品牌标识。' },
  { key: 'spec', label: '规格', width: 100, tip: '单块标准黄金的重量规格。' },
  { key: 'fineness', label: '成色', width: 96, tip: '黄金的纯度标识，例如 Au99.99。' },
  { key: 'amount', label: '金额（元）', width: 130, align: 'right', tip: '本次购金对应的含税总金额，单位为元。' },
  { key: 'withdrawerName', label: '提金人姓名', width: 110 },
  { key: 'withdrawerIdNo', label: '提金人身份证号码', width: 180, tip: '提金人有效身份证件号码，用于税务与合规核查。' },
  { key: 'declaredPurpose', label: '申报用途', width: 120 },
  { key: 'purchaseInvoiceNo', label: '购金发票号码', width: 150 },
  { key: 'actualPurpose', label: '实际用途', width: 120, tip: '黄金实际用于加工、销售或投资收藏等用途。' },
  { key: 'purposeChangeLog', label: '实际用途改变记录', width: 200, tip: '实际用途与申报用途不一致时，记录变更情况；未变更可留空。' },
  { key: 'taxReportDate', label: '改变用途向税务机关报告日', width: 170, tip: '实际用途发生改变后向税务机关报告的日期；未发生改变可留空。' },
  { key: 'actions', label: '操作', width: 120, align: 'right', fixed: 'right' },
]

function fmtTime(value) {
  return value ? String(value).replace('T', ' ') : '-'
}
function fmtKg(value) {
  if (value === '' || value === null || value === undefined) return '-'
  return Number(value).toFixed(3)
}
function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('purchaseSalesLedger', { page: 1, pageSize: 10000 })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (filters.withdrawerName && !lower(row.withdrawerName).includes(lower(filters.withdrawerName))) return false
      if (filters.standardGoldNo && !lower(row.standardGoldNo).includes(lower(filters.standardGoldNo))) return false
      if (filters.purchaseInvoiceNo && !lower(row.purchaseInvoiceNo).includes(lower(filters.purchaseInvoiceNo))) return false
      if (!inDateRange(row.purchaseTime, filters.purchaseTime)) return false
      return true
    })
    .sort((a, b) => String(b.purchaseTime || '').localeCompare(String(a.purchaseTime || '')))

  exportStats.value = {
    records: rows.length,
    details: rows.reduce((sum, row) => sum + (row.details?.length || 0), 0),
  }
  const maxPage = Math.max(1, Math.ceil(rows.length / pageSize))
  return paginateRows(rows, Math.min(page, maxPage), pageSize)
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
let detailUid = 0

function blankDetail() {
  detailUid += 1
  return {
    _key: `d${detailUid}`,
    productName: '',
    goldUsedKg: '',
    remainingGoldKg: '',
    productQtyKg: '',
    salesInvoiceNo: '',
    buyer: '',
    salesTime: '',
    remark: '',
  }
}

const form = reactive({
  id: null,
  purchaseTime: '',
  withdrawTime: '',
  standardGoldNo: '',
  brandMark: '',
  spec: '',
  fineness: '',
  amount: '',
  withdrawerName: '',
  withdrawerIdNo: '',
  declaredPurpose: '',
  purchaseInvoiceNo: '',
  actualPurpose: '',
  purposeChangeLog: '',
  taxReportDate: '',
  details: [],
})

function resetForm(row = null) {
  Object.assign(form, {
    id: row?.id || null,
    purchaseTime: row?.purchaseTime || '',
    withdrawTime: row?.withdrawTime || '',
    standardGoldNo: row?.standardGoldNo || '',
    brandMark: row?.brandMark || '',
    spec: row?.spec || '',
    fineness: row?.fineness || '',
    amount: row?.amount ?? '',
    withdrawerName: row?.withdrawerName || '',
    withdrawerIdNo: row?.withdrawerIdNo || '',
    declaredPurpose: row?.declaredPurpose || '',
    purchaseInvoiceNo: row?.purchaseInvoiceNo || '',
    actualPurpose: row?.actualPurpose || '',
    purposeChangeLog: row?.purposeChangeLog || '',
    taxReportDate: row?.taxReportDate || '',
    details: row?.details?.length
      ? row.details.map((item) => ({ ...blankDetail(), ...item }))
      : [blankDetail()],
  })
}
function openCreate() {
  formMode.value = 'create'
  resetForm()
  formVisible.value = true
}
function openEdit(row) {
  formMode.value = 'edit'
  resetForm(row)
  formVisible.value = true
}
function addDetail() {
  form.details.push(blankDetail())
}
function removeDetail(index) {
  if (form.details.length <= 1) return
  form.details.splice(index, 1)
}

function isInvalidNumber(value) {
  return value === '' || value === null || value === undefined || Number.isNaN(Number(value)) || Number(value) < 0
}

async function save() {
  if (!form.purchaseTime) return showToast('请填写购金时间')
  if (!String(form.withdrawerName || '').trim()) return showToast('请填写提金人姓名')
  const idNo = String(form.withdrawerIdNo || '').trim()
  if (!idNo) return showToast('请填写提金人身份证号码')
  if (!/^(\d{15}|\d{17}[\dXx])$/.test(idNo)) return showToast('提金人身份证号码格式不正确，请输入15位或18位身份证号码')
  if (form.amount === '' || form.amount === null || form.amount === undefined || Number.isNaN(Number(form.amount)) || Number(form.amount) <= 0) {
    return showToast('请填写正确的购金金额')
  }
  if (!form.details.length) return showToast('请至少添加一条产成品明细')
  for (let i = 0; i < form.details.length; i += 1) {
    const item = form.details[i]
    const prefix = `第 ${i + 1} 条产成品：`
    if (!String(item.productName || '').trim()) return showToast(`${prefix}请填写产成品名称`)
    if (isInvalidNumber(item.productQtyKg)) return showToast(`${prefix}产成品数量需为不小于 0 的数字`)
    if (isInvalidNumber(item.goldUsedKg)) return showToast(`${prefix}实际耗用黄金数量需为不小于 0 的数字`)
    if (isInvalidNumber(item.remainingGoldKg)) return showToast(`${prefix}剩余黄金数量需为不小于 0 的数字`)
  }

  const payload = {
    purchaseTime: form.purchaseTime,
    withdrawTime: form.withdrawTime || '',
    standardGoldNo: String(form.standardGoldNo || '').trim(),
    brandMark: String(form.brandMark || '').trim(),
    spec: String(form.spec || '').trim(),
    fineness: String(form.fineness || '').trim(),
    amount: Number(form.amount),
    withdrawerName: String(form.withdrawerName).trim(),
    withdrawerIdNo: idNo,
    declaredPurpose: String(form.declaredPurpose || '').trim(),
    purchaseInvoiceNo: String(form.purchaseInvoiceNo || '').trim(),
    actualPurpose: String(form.actualPurpose || '').trim(),
    purposeChangeLog: String(form.purposeChangeLog || '').trim(),
    taxReportDate: form.taxReportDate || '',
    details: form.details.map((item) => ({
      productName: String(item.productName || '').trim(),
      goldUsedKg: Number(item.goldUsedKg),
      remainingGoldKg: Number(item.remainingGoldKg),
      productQtyKg: Number(item.productQtyKg),
      salesInvoiceNo: String(item.salesInvoiceNo || '').trim(),
      buyer: String(item.buyer || '').trim(),
      salesTime: item.salesTime || '',
      remark: String(item.remark || '').trim(),
    })),
    updatedAt: new Date().toISOString(),
  }

  saving.value = true
  try {
    if (formMode.value === 'edit') {
      await mock.update('purchaseSalesLedger', form.id, payload)
      showToast('台账记录已更新')
    } else {
      await mock.create('purchaseSalesLedger', payload)
      showToast('台账记录已新增')
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

function askDelete(row) {
  deleteTarget.value = row
  deleteVisible.value = true
}
async function confirmDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await mock.remove('purchaseSalesLedger', deleteTarget.value.id)
    deleteVisible.value = false
    showToast('台账记录已删除')
    listRef.value?.refresh()
  } finally {
    deleting.value = false
  }
}

function exportReport() {
  if (!exportStats.value.records) {
    showToast('当前筛选条件下没有可导出的台账记录')
    return
  }
  showToast(`已导出当前筛选范围的购销信息台账，共 ${exportStats.value.records} 条购金记录、${exportStats.value.details} 条产成品明细`)
}

onMounted(() => listRef.value?.refresh())
onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.mono { font-variant-numeric: tabular-nums; }
.cell-actions { display: flex; justify-content: flex-end; gap: var(--space-xs); }
.detail-panel { padding: var(--space-md) var(--space-lg); }
.detail-panel-head { display: flex; align-items: baseline; gap: var(--space-md); padding-bottom: var(--space-sm); }
.detail-panel-head strong { font-size: var(--fs-13); color: var(--text-main); }
.detail-panel-tip { color: var(--text-muted); font-size: var(--fs-12); }
.detail-table-wrap { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: auto; background: var(--bg-card); }
.detail-table { min-width: 1120px; margin: 0; }
.detail-table th,
.detail-table td { padding: 10px var(--space-md); font-size: var(--fs-13); }
.detail-table .num-cell { text-align: right; font-variant-numeric: tabular-nums; }
.detail-empty { text-align: center; color: var(--text-muted); }

.ledger-row .form-item { grid-template-columns: 132px minmax(0, 1fr); }
.detail-section-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); margin-top: var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); }
.detail-section-title { margin: 0 0 4px; padding: 0; border: none; }
.detail-card { padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); display: flex; flex-direction: column; gap: var(--space-md); }
.detail-card-head { display: flex; align-items: center; justify-content: space-between; }
.detail-card-head strong { font-size: var(--fs-13); color: var(--text-main); }
.detail-grid { gap: var(--space-md) var(--space-lg); }
.detail-grid .form-item { grid-template-columns: 172px minmax(0, 1fr); }
</style>
