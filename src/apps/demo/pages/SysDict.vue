<template>
  <ListPage
    ref="listRef"
    title="数据字典"
    description="维护平台统一使用的枚举字典与字典项"
    :fields="fields"
    :columns="columns"
    :request="request"
    empty-text="暂无符合条件的字典"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('基础数据')">导出 Excel</button>
      <button v-permission="'dict:edit'" class="btn btn-primary" type="button" @click="openCreate">新增字典</button>
    </template>

    <template #cell-name="{ row }">
      <div class="name-cell">
        <span class="text-bold">{{ row.name }}</span>
        <span class="fs-12 text-muted">{{ row.remark || '暂无说明' }}</span>
      </div>
    </template>

    <template #cell-code="{ value }">
      <code class="dict-code">{{ value }}</code>
    </template>

    <template #cell-itemCount="{ value }">
      <strong class="item-count">{{ value }}</strong><span class="fs-12 text-muted"> 项</span>
    </template>

    <template #cell-status="{ value }">
      <StatusTag :status="value" />
    </template>

    <template #cell-updatedAt="{ row }">
      <div class="update-cell">
        <span>{{ formatDateTime(row.updatedAt) }}</span>
        <span class="fs-12 text-muted">{{ row.updatedBy }}</span>
      </div>
    </template>

    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" type="button" @click="openItems(row)">
          {{ canEdit ? '字典项' : '查看字典项' }}
        </button>
        <button v-permission="'dict:edit'" class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
        <button v-permission="'dict:edit'" class="btn btn-text danger" type="button" @click="openDelete(row)">删除</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增字典' : '编辑字典'"
    :confirm-loading="saving"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>字典名称</label>
          <input v-model="form.name" class="form-control" placeholder="如 黄金成色" />
          <p v-if="errors.name" class="fs-12 text-red">{{ errors.name }}</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>字典编码</label>
          <input v-model="form.code" class="form-control" :disabled="formMode === 'edit'" placeholder="如 dict.purity" />
          <p v-if="errors.code" class="fs-12 text-red">{{ errors.code }}</p>
        </div>
      </div>

      <div class="form-item">
        <label class="form-label">字典说明</label>
        <textarea v-model="form.remark" class="form-control" rows="3" placeholder="说明该字典的使用范围（选填）"></textarea>
      </div>

      <div class="form-item">
        <label class="form-label">字典状态</label>
        <RadioGroup v-model="form.status" :options="['启用', '停用']" />
      </div>
      <p class="form-tip">停用后的字典不再支持业务选择，已有数据不受影响。</p>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="itemsVisible"
    height="min(calc(100vh - 48px), 760px)"
    title="字典项管理"
    width="900px"
    :show-footer="canEdit"
    confirm-text="保存字典项"
    :confirm-loading="itemsSaving"
    @confirm="saveItems"
  >
    <div v-if="itemsTarget" class="items-stack">
      <div class="items-head">
        <div>
          <strong>{{ itemsTarget.name }}</strong>
          <code class="dict-code">{{ itemsTarget.code }}</code>
        </div>
        <StatusTag :status="itemsTarget.status" />
      </div>

      <div class="items-toolbar">
        <span class="fs-12 text-muted">共 {{ itemDraft.length }} 个字典项，值在同一字典内需唯一。</span>
        <button v-if="canEdit" class="btn btn-sm" type="button" @click="addItem">新增字典项</button>
      </div>

      <div v-if="itemDraft.length" class="items-table">
        <div class="items-row items-header">
          <span>显示名称</span>
          <span>字典值</span>
          <span>排序</span>
          <span>字典项状态</span>
          <span>备注</span>
          <span v-if="canEdit">操作</span>
        </div>
        <div v-for="(item, index) in itemDraft" :key="item._key" class="items-row">
          <input v-model="item.label" class="form-control" :disabled="!canEdit" placeholder="如 足金 999.9" />
          <input v-model="item.value" class="form-control" :disabled="!canEdit" placeholder="如 999.9" />
          <input v-model.number="item.sort" type="number" min="1" class="form-control" :disabled="!canEdit" />
          <RadioGroup v-model="item.status" :options="['启用', '停用']" :disabled="!canEdit" />
          <input v-model="item.remark" class="form-control" :disabled="!canEdit" placeholder="选填" />
          <button v-if="canEdit" class="btn btn-text danger" type="button" @click="removeItem(index)">删除</button>
        </div>
      </div>
      <div v-else class="empty-line">该字典暂无字典项</div>

      <p v-if="itemError" class="fs-12 text-red">{{ itemError }}</p>
      <div class="callout">保存后字典项数量与列表同步更新，停用的字典值不会出现在业务选择项中。</div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="deleteVisible"
    title="删除字典"
    :confirm-loading="deleting"
    @confirm="confirmDelete"
  >
    <p class="confirm-text">
      确定删除字典 <strong>{{ deleteTarget?.name }}</strong>（{{ deleteTarget?.code }}）吗？删除后关联的字典项将一并移除。
    </p>
  </ProModal>
</template>

<script setup>
import { computed, onDeactivated, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const { hasPermission } = useAuth()
const canEdit = computed(() => hasPermission('dict:edit'))

const listRef = ref(null)

const fields = [
  { key: 'kwName', label: '字典名称', placeholder: '请输入字典名称' },
  { key: 'kwCode', label: '编码', placeholder: '请输入字典编码' },
  { key: 'kwDesc', label: '说明', placeholder: '请输入字典说明' },
  {
    key: 'status',
    label: '字典状态',
    type: 'select',
    options: [
      { label: '启用', value: '启用' },
      { label: '停用', value: '停用' },
    ],
  },
]

const columns = [
  { key: 'name', label: '字典名称', minWidth: 220 },
  { key: 'code', label: '字典编码', minWidth: 200 },
  { key: 'itemCount', label: '字典项', width: 90, align: 'right' },
  { key: 'status', label: '字典状态', width: 90 },
  { key: 'remark', label: '说明', minWidth: 200 },
  { key: 'updatedAt', label: '最近更新', width: 170 },
  { key: 'actions', label: '操作', width: 210, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', kwDesc = '', ...rest } = params
  const result = await mock.query('dictionaries', { page: 1, pageSize: 10000, ...rest })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName || lower(row.name).includes(lower(kwName))) &&
    (!kwCode || lower(row.code).includes(lower(kwCode))) &&
    (!kwDesc || lower(row.remark).includes(lower(kwDesc)))
  )
  return paginateRows(rows, page, pageSize)
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const errors = reactive({})
const form = reactive({
  id: null,
  name: '',
  code: '',
  remark: '',
  status: '启用',
})

const itemsVisible = ref(false)
const itemsTarget = ref(null)
const itemsSaving = ref(false)
const itemDraft = ref([])
const itemError = ref('')
let draftSeq = 0

const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

function draftKey() {
  draftSeq += 1
  return `draft-${draftSeq}`
}

function resetForm(row = null) {
  form.id = row?.id || null
  form.name = row?.name || ''
  form.code = row?.code || ''
  form.remark = row?.remark || ''
  form.status = row?.status || '启用'
  Object.keys(errors).forEach((key) => delete errors[key])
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

function validate() {
  Object.keys(errors).forEach((key) => delete errors[key])
  if (!form.name.trim()) errors.name = '请输入字典名称'
  if (!form.code.trim()) errors.code = '请输入字典编码'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const now = new Date().toISOString()
    const payload = {
      name: form.name.trim(),
      code: form.code.trim(),
      remark: form.remark.trim(),
      status: form.status,
      updatedAt: now,
      updatedBy: '系统管理员',
    }
    if (formMode.value === 'edit') {
      await mock.update('dictionaries', form.id, payload)
      showToast('字典已保存')
    } else {
      await mock.create('dictionaries', { ...payload, items: [], itemCount: 0 })
      showToast('字典已创建，可继续维护字典项')
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

function openItems(row) {
  itemsTarget.value = row
  itemDraft.value = (row.items || []).map((item) => ({ ...item, _key: `item-${item.id}` }))
  itemError.value = ''
  itemsVisible.value = true
}

function addItem() {
  itemDraft.value.push({
    id: null,
    label: '',
    value: '',
    sort: itemDraft.value.length + 1,
    status: '启用',
    remark: '',
    _key: draftKey(),
  })
}

function removeItem(index) {
  itemDraft.value.splice(index, 1)
}

async function saveItems() {
  if (!itemsTarget.value) return
  itemError.value = ''
  if (!itemDraft.value.length) {
    itemError.value = '请至少保留一个字典项'
    return
  }
  const values = new Set()
  for (const item of itemDraft.value) {
    if (!String(item.label || '').trim()) {
      itemError.value = '字典项显示名称不能为空'
      return
    }
    if (!String(item.value || '').trim()) {
      itemError.value = '字典项字典值不能为空'
      return
    }
    const value = String(item.value).trim()
    if (values.has(value)) {
      itemError.value = `字典值 ${value} 重复，请调整后再保存`
      return
    }
    values.add(value)
  }
  itemsSaving.value = true
  try {
    const items = itemDraft.value.map((item, index) => ({
      id: item.id || Date.now() + index,
      label: String(item.label).trim(),
      value: String(item.value).trim(),
      sort: Number(item.sort) || index + 1,
      status: item.status,
      remark: String(item.remark || '').trim(),
    }))
    await mock.update('dictionaries', itemsTarget.value.id, {
      items,
      itemCount: items.length,
      updatedAt: new Date().toISOString(),
      updatedBy: '系统管理员',
    })
    itemsVisible.value = false
    listRef.value?.refresh()
    showToast('字典项已保存')
  } finally {
    itemsSaving.value = false
  }
}

function openDelete(row) {
  deleteTarget.value = row
  deleteVisible.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await mock.remove('dictionaries', deleteTarget.value.id)
    deleteVisible.value = false
    if (itemsTarget.value?.id === deleteTarget.value.id) itemsVisible.value = false
    listRef.value?.refresh()
    showToast('字典已删除')
  } finally {
    deleting.value = false
  }
}

onDeactivated(() => {
  formVisible.value = false
  itemsVisible.value = false
  deleteVisible.value = false
})
</script>

<style scoped>
.name-cell,
.update-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dict-code {
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--fs-12);
  white-space: nowrap;
}
.item-count {
  font-variant-numeric: tabular-nums;
}
.items-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}
.items-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  padding-bottom: var(--space-md);
  border-bottom: 1px solid var(--border-light);
}
.items-head > div {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.items-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}
.items-table {
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.items-row {
  display: grid;
  grid-template-columns: minmax(120px, 1.1fr) minmax(100px, 0.9fr) 80px 100px minmax(120px, 1fr) 64px;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-sm) var(--space-md);
  border-bottom: 1px solid var(--border-lighter);
}
.items-row:last-child {
  border-bottom: none;
}
.items-header {
  background: var(--bg-muted);
  color: var(--text-muted);
  font-size: var(--fs-12);
  font-weight: 600;
}
.items-row .form-control {
  height: 32px;
  padding: 0 8px;
  font-size: var(--fs-12);
}
.empty-line {
  padding: var(--space-xl);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
  color: var(--text-muted);
  font-size: var(--fs-13);
  text-align: center;
}
.confirm-text {
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.8;
}
@media (max-width: 900px) {
  .items-row {
    grid-template-columns: 1fr 1fr;
  }
  .items-header {
    display: none;
  }
}
</style>
