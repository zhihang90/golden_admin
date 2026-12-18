<template>
  <ListPage ref="listRef" title="仓库档案" :fields="fields" :columns="columns" :request="request">
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('仓库档案')">导出 Excel</button>
      <button v-permission="'product:edit'" class="btn btn-primary" type="button" @click="openCreate">新增仓库</button>
    </template>
    <template #cell-name="{ row }">
      <div class="name-line">
        <strong>{{ row.name }}</strong>
        <span v-if="row.isDefault" class="tag tag-info">默认仓</span>
      </div>
    </template>
    <template #cell-address="{ row }"><span class="cell-text">{{ row.address || '—' }}</span></template>
    <template #cell-manager="{ row }">
      <div class="cell-main">
        <span>{{ row.manager || '—' }}</span>
        <small class="mono">{{ row.phone || '—' }}</small>
      </div>
    </template>
    <template #cell-stock="{ row }">
      <div class="cell-main align-right">
        <span>{{ row.batchCount }} 个批次</span>
        <small>{{ money(row.remainGrams) }} 克 在库</small>
      </div>
    </template>
    <template #cell-status="{ value }"><StatusTag :status="value" :type="value === '启用' ? 'success' : 'gray'" /></template>
    <template #cell-updatedAt="{ value }">
      <span v-if="value">{{ formatDateTime(value) }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button v-permission="'product:edit'" class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
        <button
          v-if="!row.isDefault && row.status === '启用'"
          v-permission="'product:edit'"
          class="btn btn-text"
          type="button"
          @click="setDefault(row)"
        >设为默认</button>
        <button v-permission="'product:edit'" class="btn btn-text" type="button" @click="openToggle(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="editingId ? '编辑仓库' : '新增仓库'" width="680px">
    <div class="form-stack">
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>仓库名称</label>
        <input v-model="form.name" class="form-control" placeholder="如：安盛华深圳仓" />
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>仓库地址</label>
        <input v-model="form.address" class="form-control" placeholder="请输入仓库详细地址" />
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>负责人</label>
          <input v-model="form.manager" class="form-control" placeholder="请输入负责人姓名" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>联系电话</label>
          <input v-model="form.phone" class="form-control" placeholder="请输入 11 位手机号" />
        </div>
      </div>
      <div class="form-item">
        <label class="form-label">仓库状态</label>
        <div class="form-field">
          <RadioGroup v-model="form.status" :options="['启用', '停用']" />
          <InfoTip text="停用后不可被新入库单与盘点选择；历史单据与在库批次保留" />
        </div>
      </div>
      <div class="form-item">
        <label class="form-label">备注</label>
        <input v-model="form.remark" class="form-control" placeholder="可填写仓库用途说明" />
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitForm">{{ saving ? '保存中…' : '保存' }}</button>
    </template>
  </ProModal>

  <ProModal
    v-model:visible="toggleVisible"
    :title="toggleTarget?.status === '启用' ? '停用仓库' : '启用仓库'"
    width="480px"
    :confirm-text="toggleTarget?.status === '启用' ? '确认停用' : '确认启用'"
    :confirm-loading="toggling"
    @confirm="confirmToggle"
  >
    <div class="confirm-stack">
      <p class="confirm-line">确认{{ toggleTarget?.status === '启用' ? '停用' : '启用' }}仓库 <strong>{{ toggleTarget?.name }}</strong>？</p>
      <p class="form-tip" v-if="toggleTarget?.status === '启用'">停用后该仓库不再出现在入库单与盘点的仓库下拉中；已有库存与历史单据不受影响，重新启用后恢复可选。</p>
      <p class="form-tip" v-else>启用后该仓库可重新被入库单与盘点选择。</p>
    </div>
  </ProModal>
</template>

<script setup>
import { reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const formVisible = ref(false)
const saving = ref(false)
const editingId = ref(null)
const toggleVisible = ref(false)
const toggling = ref(false)
const toggleTarget = ref(null)

const fields = [
  { key: 'kwWarehouse', label: '仓库', placeholder: '编号 / 名称 / 地址 / 负责人' },
  { key: 'status', label: '状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
]
const columns = [
  { key: 'code', label: '仓库编号', width: 110, tip: '仓库唯一编码，新建时自动生成，单据与批次按该编号归属仓库' },
  { key: 'name', label: '仓库名称', minWidth: 230, tip: '仓库名称；默认仓为未指定仓库时的落库仓' },
  { key: 'address', label: '仓库地址', minWidth: 230, tip: '仓库实际存放地址，用于发货地与盘点范围展示' },
  { key: 'manager', label: '负责人 / 电话', width: 130, tip: '仓库负责人及联系电话，库存异常时对接人' },
  { key: 'stock', label: '在库库存', width: 168, align: 'right', tip: '该仓库仍有剩余库存的批次数与在库克重合计，按批次仓库归属统计' },
  { key: 'status', label: '状态', width: 90, tip: '启用可被单据选择；停用后不可选，库存保留' },
  { key: 'updatedAt', label: '更新时间', width: 150, tip: '档案最近一次修改时间' },
  { key: 'actions', label: '操作', width: 160, align: 'right' },
]

/** 按仓库名称汇总在库批次与在库克重，未标注仓库的批次归入默认仓 */
function buildStockMap(batches, defaultName) {
  const map = {}
  batches.forEach((batch) => {
    const grams = Number(batch.remainingGrams || 0)
    const pieces = Number(batch.remainingPieces || 0)
    if (!(grams > 0) && !(pieces > 0)) return
    const key = batch.warehouse || defaultName
    const entry = map[key] || { batchCount: 0, remainGrams: 0 }
    entry.batchCount += 1
    entry.remainGrams = Math.round((entry.remainGrams + grams) * 100) / 100
    map[key] = entry
  })
  return map
}

async function request(params = {}) {
  const { page = 1, pageSize = 10, kwWarehouse = '', status = '' } = params
  const [warehouseRes, batchRes] = await Promise.all([
    mock.query('warehouses', { page: 1, pageSize: 1000, sorter: { field: 'code', order: 'asc' } }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
  ])
  const defaultName = warehouseRes.list.find((item) => item.isDefault)?.name || warehouseRes.list[0]?.name || ''
  const stockMap = buildStockMap(batchRes.list, defaultName)
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = warehouseRes.list
    .map((row) => ({
      ...row,
      batchCount: stockMap[row.name]?.batchCount || 0,
      remainGrams: stockMap[row.name]?.remainGrams || 0,
    }))
    .filter((row) =>
      (!kwWarehouse
        || lower(row.code).includes(lower(kwWarehouse))
        || lower(row.name).includes(lower(kwWarehouse))
        || lower(row.address).includes(lower(kwWarehouse))
        || lower(row.manager).includes(lower(kwWarehouse)))
      && (!status || row.status === status)
    )
  return paginateRows(rows, page, pageSize)
}

const form = reactive({ name: '', address: '', manager: '', phone: '', status: '启用', remark: '' })

function nextWarehouseCode(existing = []) {
  let max = 0
  existing.forEach((code) => {
    const match = String(code).match(/-(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  })
  return `WH-SZ-${String(max + 1).padStart(2, '0')}`
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { name: '', address: '', manager: '', phone: '', status: '启用', remark: '' })
  formVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    name: row.name || '',
    address: row.address || '',
    manager: row.manager || '',
    phone: row.phone || '',
    status: row.status || '启用',
    remark: row.remark || '',
  })
  formVisible.value = true
}

async function submitForm() {
  if (!form.name.trim()) { showToast('请填写仓库名称'); return }
  if (!form.address.trim()) { showToast('请填写仓库地址'); return }
  if (!form.manager.trim()) { showToast('请填写负责人'); return }
  if (!/^1\d{10}$/.test(String(form.phone).trim())) { showToast('联系电话须为 11 位手机号'); return }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const payload = {
      name: form.name.trim(),
      address: form.address.trim(),
      manager: form.manager.trim(),
      phone: String(form.phone).trim(),
      status: form.status,
      remark: form.remark.trim(),
      updatedAt: now,
      operator: '系统管理员',
    }
    const all = await mock.query('warehouses', { page: 1, pageSize: 1000 })
    const duplicated = all.list.some((row) => row.name === payload.name && row.id !== editingId.value)
    if (duplicated) { showToast('已存在同名仓库，请更换名称'); return }
    if (editingId.value) {
      await mock.update('warehouses', editingId.value, payload)
      showToast(`仓库 ${payload.name} 已更新`)
    } else {
      await mock.create('warehouses', {
        code: nextWarehouseCode(all.list.map((row) => row.code)),
        isDefault: false,
        createdAt: now,
        ...payload,
      })
      showToast(`仓库 ${payload.name} 已创建，可在入库单中选择该仓`)
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

/** 默认仓唯一：切换时把其他仓库的默认标记清除，未指定仓库的单据统一落默认仓 */
async function setDefault(row) {
  const all = await mock.query('warehouses', { page: 1, pageSize: 1000 })
  const now = new Date().toISOString()
  for (const item of all.list) {
    if (item.isDefault === Boolean(item.id === row.id)) continue
    await mock.update('warehouses', item.id, { isDefault: item.id === row.id, updatedAt: now, operator: '系统管理员' })
  }
  showToast(`${row.name} 已设为默认仓`)
  listRef.value?.refresh()
}

function openToggle(row) {
  toggleTarget.value = row
  toggleVisible.value = true
}

async function confirmToggle() {
  if (!toggleTarget.value) return
  toggling.value = true
  try {
    const disabling = toggleTarget.value.status === '启用'
    if (disabling && toggleTarget.value.isDefault) {
      showToast('默认仓不可停用，请先将其他仓库设为默认仓')
      toggling.value = false
      return
    }
    await mock.update('warehouses', toggleTarget.value.id, {
      status: disabling ? '停用' : '启用',
      updatedAt: new Date().toISOString(),
      operator: '系统管理员',
    })
    toggleVisible.value = false
    showToast(disabling ? `仓库 ${toggleTarget.value.name} 已停用` : `仓库 ${toggleTarget.value.name} 已启用`)
    listRef.value?.refresh()
  } finally {
    toggling.value = false
  }
}

</script>

<style scoped>
.cell-main { display: flex; flex-direction: column; gap: 2px; align-items: flex-start; }
.cell-main.align-right { align-items: flex-end; }
.cell-main small { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.name-line { display: flex; align-items: center; gap: var(--space-sm); }
.cell-text { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.text-muted { color: var(--text-muted); }
.mono { font-family: var(--font-mono); }
.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
.confirm-stack { display: flex; flex-direction: column; gap: var(--space-sm); }
.confirm-line { margin: 0; font-size: var(--fs-14); }
.form-tip { margin: 0; color: var(--text-muted); font-size: var(--fs-12); }
</style>
