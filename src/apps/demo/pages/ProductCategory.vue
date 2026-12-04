<template>
  <div class="page-notice">
    <span class="notice-badge">联动说明</span>
    <div class="notice-content">
      <span class="notice-line">分类名称、排序和启用状态驱动用户端买金页分类筛选；停用分类不会删除其下历史商品。</span>
    </div>
  </div>

  <ListPage ref="listRef" title="商品分类" description="维护投资金商品分类与前台展示顺序" :fields="fields" :columns="columns" :request="request">
    <template #actions><button v-permission="'product:create'" class="btn btn-primary" @click="openCreate">新增分类</button></template>
    <template #cell-name="{ row }"><div class="goods-cell"><span class="goods-name text-bold">{{ row.name }}</span><span class="goods-sku">{{ row.description }}</span></div></template>
    <template #cell-sort="{ value }"><span class="sort-value">{{ value }}</span></template>
    <template #cell-productCount="{ value }"><span class="tag tag-info">{{ value }} 个商品</span></template>
    <template #cell-status="{ value }"><StatusTag :status="value" /></template>
    <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button class="btn btn-text" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
        <button class="btn btn-text danger" @click="openDelete(row)">删除</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增分类' : '编辑分类'" :confirm-loading="saving" @confirm="save">
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类名称</label><input v-model="form.name" class="form-control" placeholder="例如：金条" /></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类编码</label><input v-model="form.code" class="form-control" :disabled="formMode === 'edit'" placeholder="例如：bar" /></div>
      </div>
      <div class="form-item"><label class="form-label">分类说明</label><textarea v-model="form.description" class="form-control" placeholder="说明该分类包含的商品范围"></textarea></div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">展示排序</label><input v-model.number="form.sort" type="number" min="1" step="1" class="form-control" /></div>
        <div class="form-item"><label class="form-label">分类状态</label><select v-model="form.status" class="form-control"><option value="启用">启用</option><option value="停用">停用</option></select></div>
      </div>
      <p v-if="error" class="fs-12 text-red">{{ error }}</p>
    </div>
  </ProModal>

  <ProModal v-model:visible="deleteVisible" title="删除商品分类" :confirm-loading="deleting" @confirm="confirmDelete">
    <p class="delete-text">确定删除分类 <strong>{{ deleteTarget?.name }}</strong> 吗？仅无关联商品的分类可删除，此操作不可恢复。</p>
  </ProModal>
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
  { key: 'kwName', label: '分类名称', placeholder: '请输入分类名称' },
  { key: 'kwCode', label: '分类编码', placeholder: '请输入分类编码' },
  { key: 'kwDesc', label: '说明', placeholder: '请输入说明关键词' },
  { key: 'status', label: '状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
]
const columns = [
  { key: 'name', label: '分类信息', minWidth: 280 },
  { key: 'code', label: '分类编码', width: 130 },
  { key: 'sort', label: '排序', width: 80, align: 'center' },
  { key: 'productCount', label: '关联商品', width: 120 },
  { key: 'status', label: '状态', width: 90 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 190, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', kwDesc = '', ...filters } = params
  const [result, productResult] = await Promise.all([
    mock.query('productCategories', { ...filters, page: 1, pageSize: 10000, sorter: { field: 'sort', order: 'asc' } }),
    mock.query('products', { page: 1, pageSize: 1000 }),
  ])
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((item) =>
    (!kwName || lower(item.name).includes(lower(kwName))) &&
    (!kwCode || lower(item.code).includes(lower(kwCode))) &&
    (!kwDesc || lower(item.description).includes(lower(kwDesc)))
  )
  const paged = paginateRows(rows, page, pageSize)
  return { ...paged, list: paged.list.map((item) => ({ ...item, productCount: productResult.list.filter((product) => product.category === item.code).length })) }
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const error = ref('')
const form = reactive({ id: null, name: '', code: '', description: '', sort: 1, status: '启用' })
const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

function resetForm(row = null) {
  Object.assign(form, { id: row?.id || null, name: row?.name || '', code: row?.code || '', description: row?.description || '', sort: row?.sort || 1, status: row?.status || '启用' })
  error.value = ''
}
function openCreate() { formMode.value = 'create'; resetForm(); formVisible.value = true }
function openEdit(row) { formMode.value = 'edit'; resetForm(row); formVisible.value = true }

async function save() {
  error.value = ''
  if (!form.name.trim() || !form.code.trim()) { error.value = '请填写分类名称和分类编码'; return }
  if (!/^[a-z][a-z0-9-]*$/.test(form.code)) { error.value = '分类编码需以小写字母开头，仅含小写字母、数字和短横线'; return }
  if (formMode.value === 'create') {
    const existing = await mock.query('productCategories', { code: form.code, page: 1, pageSize: 1 })
    if (existing.total) { error.value = '分类编码已存在'; return }
  }
  saving.value = true
  try {
    const payload = { id: form.code, name: form.name.trim(), code: form.code.trim(), description: form.description.trim(), sort: Number(form.sort), status: form.status, updatedAt: new Date().toISOString() }
    if (formMode.value === 'edit') await mock.update('productCategories', form.id, payload)
    else await mock.create('productCategories', payload)
    formVisible.value = false
    showToast('商品分类已保存')
    listRef.value?.refresh()
  } finally { saving.value = false }
}

async function toggleStatus(row) {
  await mock.update('productCategories', row.id, { status: row.status === '启用' ? '停用' : '启用', updatedAt: new Date().toISOString() })
  showToast(row.status === '启用' ? '分类已停用，用户端筛选将隐藏该分类' : '分类已启用')
  listRef.value?.refresh()
}

function openDelete(row) {
  if (row.productCount > 0) { showToast(`该分类下仍有 ${row.productCount} 个商品，不可删除`); return }
  deleteTarget.value = row
  deleteVisible.value = true
}
async function confirmDelete() {
  deleting.value = true
  try { await mock.remove('productCategories', deleteTarget.value.id); deleteVisible.value = false; showToast('分类已删除'); listRef.value?.refresh() }
  finally { deleting.value = false }
}
</script>

<style scoped>
.sort-value { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 24px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); }
.delete-text { color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
</style>
