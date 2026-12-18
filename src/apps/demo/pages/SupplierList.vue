<template>
  <SummaryBar :items="summaryItems" />

  <div class="notice-strip">
    仅「合作中」供应商可选为入库供应商；供应商停用后不再出现在入库单下拉，历史入库单与批次不受影响
  </div>

  <ListPage ref="listRef" title="供应商管理" :fields="fields" :columns="columns" :request="request">
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('供应商')">导出 Excel</button>
      <button v-permission="'product:edit'" class="btn btn-primary" @click="openCreate">新增供应商</button>
    </template>
    <template #cell-name="{ row }">
      <div class="cell-main">
        <strong>{{ row.name }}</strong>
        <small v-if="row.remark">{{ row.remark }}</small>
      </div>
    </template>
    <template #cell-contact="{ row }">
      <div class="cell-main">
        <span>{{ row.contact }}</span>
        <small class="mono">{{ row.phone }}</small>
      </div>
    </template>
    <template #cell-settlement="{ row }">
      <div class="cell-main">
        <span>{{ row.settlement }}<template v-if="row.settlement === '账期'"> {{ row.accountDays }} 天</template></span>
        <small>{{ row.location || '—' }}</small>
      </div>
    </template>
    <template #cell-status="{ value }"><StatusTag :status="value" :type="supplierStatusType(value)" /></template>
    <template #cell-skuCount="{ row }">
      <span v-if="Number(row.skuCount) > 0">{{ row.skuCount }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-qualification="{ row }">
      <div class="cell-main">
        <span class="mono">{{ row.sgeMemberNo || '未登记' }}</span>
        <small>有效期至 {{ row.qualificationExpiry || '—' }}</small>
        <StatusTag :status="qualStatus(row)" :type="qualType(row)" />
      </div>
    </template>
    <template #cell-lastInbound="{ row }">
      <span v-if="row.lastInbound">{{ formatDateTime(row.lastInbound).slice(0, 10) }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button v-permission="'product:edit'" class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button v-if="row.status === '合作中'" v-permission="'product:edit'" class="btn btn-text danger" @click="openToggle(row)">停用</button>
        <button v-else-if="row.status === '暂停'" v-permission="'product:edit'" class="btn btn-text" @click="openToggle(row)">启用</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="editingId ? '编辑供应商' : '新增供应商'" width="640px">
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>供应商名称</label>
          <input v-model="form.name" class="form-control" placeholder="如：深圳黄金供应链有限公司" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>供应商类型</label>
          <div class="form-field">
            <ProSelect v-model="form.type" class="form-control">
              <option v-for="item in SUPPLIER_TYPES" :key="item" :value="item">{{ item }}</option>
            </ProSelect>
            <InfoTip text="精炼厂为原料加工方；上金所会员单位为交易所会员；贸易商为贸易渠道" />
          </div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>联系人</label>
          <input v-model="form.contact" class="form-control" placeholder="请输入联系人姓名" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>联系电话</label>
          <input v-model="form.phone" class="form-control" placeholder="请输入 11 位手机号" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">所在地</label>
          <input v-model="form.location" class="form-control" placeholder="如：广东·深圳" />
        </div>
        <div class="form-item">
          <label class="form-label">结算方式</label>
          <div class="form-field">
            <ProSelect v-model="form.settlement" class="form-control">
              <option v-for="item in SETTLEMENT_TYPES" :key="item" :value="item">{{ item }}</option>
            </ProSelect>
            <InfoTip text="入库单选择该供应商时会提示此处结算方式，便于财务核对" />
          </div>
        </div>
      </div>
      <div class="form-row" v-if="form.settlement === '账期'">
        <div class="form-item">
          <label class="form-label">账期天数</label>
          <input v-model.number="form.accountDays" class="form-control" type="number" min="1" step="1" placeholder="如：30" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">上金所会员编号</label>
          <div class="form-field">
            <input v-model="form.sgeMemberNo" class="form-control" placeholder="如：SGE-M0668" />
            <InfoTip text="上金所会员单位填写会员编号，入库资质核验时展示" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">资质有效期至</label>
          <input v-model="form.qualificationExpiry" class="form-control" type="date" />
        </div>
      </div>
      <div class="form-item">
        <label class="form-label">备注</label>
        <input v-model="form.remark" class="form-control" placeholder="可填写合作范围或特殊约定" />
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitForm">{{ saving ? '保存中…' : '保存' }}</button>
    </template>
  </ProModal>

  <ProModal
    v-model:visible="toggleVisible"
    :title="toggleTarget?.status === '合作中' ? '确认停用' : '确认启用'"
    width="480px"
    :confirm-text="toggleTarget?.status === '合作中' ? '确认停用' : '确认启用'"
    :confirm-loading="toggling"
    @confirm="confirmToggle"
  >
    <div class="confirm-stack">
      <template v-if="toggleTarget?.status === '合作中'">
        <p class="confirm-line">确认停用供应商 <strong>{{ toggleTarget?.name }}</strong>？</p>
        <p class="form-tip">停用后该供应商不再出现在入库单的供应商下拉中；历史入库单与批次记录不受影响。</p>
      </template>
      <template v-else>
        <p class="confirm-line">确认启用供应商 <strong>{{ toggleTarget?.name }}</strong>？</p>
        <p class="form-tip">启用后状态变为「合作中」，可重新在入库单中选择该供应商。</p>
      </template>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const SUPPLIER_TYPES = ['精炼厂', '上金所会员单位', '贸易商']
const SETTLEMENT_TYPES = ['款到发货', '货到付款', '账期']
const SUPPLIER_STATUSES = ['合作中', '暂停', '终止']

const listRef = ref(null)
const formVisible = ref(false)
const saving = ref(false)
const editingId = ref(null)
const toggleVisible = ref(false)
const toggling = ref(false)
const toggleTarget = ref(null)
const summary = reactive({ total: 0, active: 0, qualAttention: 0, skuCount: 0 })

const summaryItems = computed(() => [
  { label: '供应商总数', value: summary.total, tip: '供应商档案总数量，含各合作状态' },
  { label: '合作中', value: `${summary.active} 家`, tip: '合作中供应商可被入库单选择；停用后从入库下拉隐藏' },
  { label: '资质提醒', value: `${summary.qualAttention} 家`, tip: '资质即将到期（30 天内）或已过期的供应商数量，建议尽快完成年审' },
  { label: '供应 SKU 数', value: summary.skuCount, tip: '全部供应商批次覆盖的去重商品数量' },
])

const fields = [
  { key: 'kwSupplier', label: '供应商', placeholder: '名称 / 编码 / 联系人' },
  { key: 'type', label: '供应商类型', type: 'select', options: SUPPLIER_TYPES.map((value) => ({ label: value, value })) },
  { key: 'status', label: '合作状态', type: 'select', options: SUPPLIER_STATUSES.map((value) => ({ label: value, value })) },
]
const columns = [
  { key: 'code', label: '编码', width: 85, tip: '供应商档案编码，新建时自动生成' },
  { key: 'name', label: '供应商名称', minWidth: 215, tip: '供应商全称，与入库单、批次中的供应商名称一致' },
  { key: 'type', label: '类型', width: 115, tip: '精炼厂 / 上金所会员单位 / 贸易商' },
  { key: 'contact', label: '联系人 / 电话', width: 140, tip: '业务联系人及联系电话' },
  { key: 'settlement', label: '结算方式', width: 120, tip: '款到发货 / 货到付款 / 账期；账期展示约定天数' },
  { key: 'status', label: '合作状态', width: 90, tip: '合作中可被入库单选择；暂停暂不可选；终止为结束合作' },
  { key: 'skuCount', label: '供应SKU数', width: 95, tip: '该供应商批次覆盖的去重商品数量，按历史入库批次统计' },
  { key: 'qualification', label: '资质信息', minWidth: 190, tip: '上金所会员编号与资质有效期；30 天内到期提示即将到期，过期后建议暂停合作' },
  { key: 'lastInbound', label: '最近入库', width: 100, tip: '该供应商最近一次入库单的提交日期' },
  { key: 'actions', label: '操作', width: 120, align: 'right' },
]

function supplierStatusType(status) {
  return status === '合作中' ? 'success' : status === '暂停' ? 'warning' : 'danger'
}
function qualStatus(row) {
  if (!row.qualificationExpiry) return '未登记'
  const today = new Date().toISOString().slice(0, 10)
  if (String(row.qualificationExpiry) < today) return '已过期'
  const diffDays = Math.round((new Date(`${row.qualificationExpiry}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000)
  return diffDays <= 30 ? '即将到期' : '有效'
}
function qualType(row) {
  const status = qualStatus(row)
  return status === '已过期' ? 'danger' : status === '即将到期' ? 'warning' : status === '有效' ? 'success' : 'gray'
}

/** 统计供应 SKU 数与最近入库时间：按供应商名称关联批次与入库单 */
function buildStats(batches, inboundDocs) {
  const skuMap = {}
  const lastInboundMap = {}
  batches.forEach((batch) => {
    if (!batch.supplier) return
    const set = skuMap[batch.supplier] || new Set()
    set.add(batch.productId)
    skuMap[batch.supplier] = set
  })
  inboundDocs.forEach((doc) => {
    if (!doc.supplier) return
    const cur = lastInboundMap[doc.supplier]
    if (!cur || String(doc.createdAt) > String(cur)) lastInboundMap[doc.supplier] = doc.createdAt
  })
  return { skuMap, lastInboundMap }
}

async function request(params) {
  const { page = 1, pageSize = 10, kwSupplier = '', type = '', status = '' } = params
  const [suppliersRes, batchesRes, docsRes] = await Promise.all([
    mock.query('suppliers', { page: 1, pageSize: 10000 }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
    mock.query('inventoryDocs', { page: 1, pageSize: 10000, docType: 'inbound' }),
  ])
  const { skuMap, lastInboundMap } = buildStats(batchesRes.list, docsRes.list)
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = suppliersRes.list
    .map((row) => ({ ...row, skuCount: skuMap[row.name]?.size || 0, lastInbound: lastInboundMap[row.name] || '' }))
    .filter((row) =>
      (!kwSupplier || lower(row.name).includes(lower(kwSupplier)) || lower(row.code).includes(lower(kwSupplier)) || lower(row.contact).includes(lower(kwSupplier))) &&
      (!type || row.type === type) &&
      (!status || row.status === status)
    )
    .sort((a, b) => String(a.code).localeCompare(String(b.code)))
  return paginateRows(rows, page, pageSize)
}

async function loadSummary() {
  const [suppliersRes, batchesRes, docsRes] = await Promise.all([
    mock.query('suppliers', { page: 1, pageSize: 10000 }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
    mock.query('inventoryDocs', { page: 1, pageSize: 10000, docType: 'inbound' }),
  ])
  const list = suppliersRes.list
  const { skuMap } = buildStats(batchesRes.list, docsRes.list)
  summary.total = list.length
  summary.active = list.filter((row) => row.status === '合作中').length
  summary.qualAttention = list.filter((row) => ['即将到期', '已过期'].includes(qualStatus(row))).length
  summary.skuCount = new Set(Object.values(skuMap).flatMap((set) => [...set])).size
}

const form = reactive({
  name: '', type: '精炼厂', contact: '', phone: '', location: '',
  settlement: '款到发货', accountDays: '', sgeMemberNo: '', qualificationExpiry: '', remark: '',
})

function nextSupplierCode(existing = []) {
  let max = 0
  existing.forEach((code) => {
    const match = String(code).match(/^SUP-(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  })
  return `SUP-${String(max + 1).padStart(3, '0')}`
}

async function openCreate() {
  editingId.value = null
  Object.assign(form, {
    name: '', type: '精炼厂', contact: '', phone: '', location: '',
    settlement: '款到发货', accountDays: '', sgeMemberNo: '', qualificationExpiry: '', remark: '',
  })
  formVisible.value = true
}

async function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    name: row.name || '', type: row.type || '精炼厂', contact: row.contact || '', phone: row.phone || '',
    location: row.location || '', settlement: row.settlement || '款到发货', accountDays: row.accountDays || '',
    sgeMemberNo: row.sgeMemberNo || '', qualificationExpiry: row.qualificationExpiry || '', remark: row.remark || '',
  })
  formVisible.value = true
}

async function submitForm() {
  if (!form.name.trim()) { showToast('请填写供应商名称'); return }
  if (!form.contact.trim()) { showToast('请填写联系人'); return }
  if (!/^1\d{10}$/.test(String(form.phone).trim())) { showToast('联系电话须为 11 位手机号'); return }
  if (form.settlement === '账期' && (!Number.isInteger(Number(form.accountDays)) || Number(form.accountDays) <= 0 || Number(form.accountDays) > 365)) {
    showToast('账期天数须为 1~365 的整数'); return
  }
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      type: form.type,
      contact: form.contact.trim(),
      phone: String(form.phone).trim(),
      location: form.location.trim(),
      settlement: form.settlement,
      accountDays: form.settlement === '账期' ? Number(form.accountDays) : 0,
      sgeMemberNo: form.sgeMemberNo.trim(),
      qualificationExpiry: form.qualificationExpiry,
      remark: form.remark.trim(),
    }
    if (editingId.value) {
      await mock.update('suppliers', editingId.value, payload)
      showToast(`供应商 ${payload.name} 已更新`)
    } else {
      const all = await mock.query('suppliers', { page: 1, pageSize: 10000 })
      await mock.create('suppliers', { code: nextSupplierCode(all.list.map((row) => row.code)), status: '合作中', ...payload })
      showToast(`供应商 ${payload.name} 已创建`)
    }
    formVisible.value = false
    loadSummary()
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

function openToggle(row) {
  toggleTarget.value = row
  toggleVisible.value = true
}

async function confirmToggle() {
  if (!toggleTarget.value) return
  toggling.value = true
  try {
    const disabling = toggleTarget.value.status === '合作中'
    const nextStatus = disabling ? '暂停' : '合作中'
    await mock.update('suppliers', toggleTarget.value.id, { status: nextStatus })
    toggleVisible.value = false
    showToast(disabling ? `供应商 ${toggleTarget.value.name} 已停用` : `供应商 ${toggleTarget.value.name} 已启用`)
    loadSummary()
    listRef.value?.refresh()
  } finally {
    toggling.value = false
  }
}

onMounted(() => {
  loadSummary()
})
</script>

<style scoped>
.notice-strip { padding: 10px var(--space-lg); background: var(--bg-muted); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); }
.cell-main { display: flex; flex-direction: column; gap: 2px; align-items: flex-start; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); }
.text-muted { color: var(--text-muted); }
.mono { font-family: var(--font-mono); }
.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
.confirm-stack { display: flex; flex-direction: column; gap: var(--space-sm); }
.confirm-line { margin: 0; font-size: var(--fs-14); }
.form-tip { margin: 0; color: var(--text-muted); font-size: var(--fs-12); }
</style>
