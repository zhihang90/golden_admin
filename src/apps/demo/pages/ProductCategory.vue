<template>
  <ListPage ref="listRef" title="商品分类" description="维护多级商品分类、展示顺序与启停状态" :fields="fields" :columns="columns" :request="request">
    <template #actions><button v-permission="'product:create'" class="btn btn-primary" @click="openCreate()">新增分类</button></template>
    <template #cell-name="{ row }">
      <span class="tree-name" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span v-if="row.level > 1" class="tree-branch"></span>
        <span>{{ row.name }}</span>
      </span>
    </template>
    <template #cell-description="{ value }"><span class="text-muted">{{ value || '-' }}</span></template>
    <template #cell-sort="{ value }"><span class="sort-value">{{ value }}</span></template>
    <template #cell-productCount="{ value }"><span class="tag tag-info">{{ value }} 个商品</span></template>
    <template #cell-status="{ value }"><StatusTag :status="value" /></template>
    <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button v-permission="'product:create'" class="btn btn-text" @click="openCreate(row)">新增子项</button>
        <button class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button class="btn btn-text" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增分类' : '编辑分类'" :confirm-loading="saving" @confirm="save">
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类名称</label><input v-model="form.name" class="form-control" placeholder="例如：金条" /></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类编码</label><input v-model="form.code" class="form-control" :disabled="formMode === 'edit'" placeholder="例如：bar" /></div>
      </div>
      <div class="form-item">
        <label class="form-label">上级分类</label>
        <ProSelect v-model="form.parentId" class="form-control">
          <option :value="0">无（顶级分类）</option>
          <option v-for="item in formParentOptions" :key="item.id" :value="item.id">{{ item.label }}</option>
        </ProSelect>
      </div>
      <div class="form-item"><label class="form-label">分类说明</label><textarea v-model="form.description" class="form-control" placeholder="说明该分类包含的商品范围"></textarea></div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">展示排序</label><input v-model.number="form.sort" type="number" min="1" step="1" class="form-control" /></div>
        <div class="form-item"><label class="form-label">分类状态</label><RadioGroup v-model="form.status" :options="['启用', '停用']" /></div>
      </div>
      <p v-if="error" class="fs-12 text-red">{{ error }}</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const parentOptions = ref([])
const fields = [
  { key: 'kwName', label: '分类名称', placeholder: '请输入分类名称' },
  { key: 'kwCode', label: '分类编码', placeholder: '请输入分类编码' },
  { key: 'kwDesc', label: '说明', placeholder: '请输入说明关键词' },
  { key: 'status', label: '分类状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
]
const columns = [
  { key: 'name', label: '分类名称', minWidth: 200 },
  { key: 'description', label: '分类说明', minWidth: 260 },
  { key: 'code', label: '分类编码', width: 130 },
  { key: 'sort', label: '排序', width: 80, align: 'center' },
  { key: 'productCount', label: '关联商品', width: 120 },
  { key: 'status', label: '分类状态', width: 90 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 210, align: 'right' },
]

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const error = ref('')
const form = reactive({ id: null, name: '', code: '', description: '', parentId: 0, sort: 1, status: '启用' })
const formParentOptions = computed(() => {
  const excluded = new Set()
  if (form.id) {
    excluded.add(String(form.id))
    const walk = (id) => {
      parentOptions.value
        .filter((item) => String(item.parentId || 0) === String(id))
        .forEach((item) => {
          excluded.add(String(item.id))
          walk(item.id)
        })
    }
    walk(form.id)
  }
  return parentOptions.value
    .filter((item) => !excluded.has(String(item.id)))
    .map((item) => ({ ...item, label: `${'　'.repeat(Math.max(0, (item.level || 1) - 1))}${item.name}` }))
})

/** 按上级关系展开为树形顺序，level 为展示层级；父级被筛掉时子级按顶级兜底展示 */
function flattenCategories(list) {
  const ordered = []
  const visited = new Set()
  const walk = (parentId, level) => {
    list
      .filter((item) => String(item.parentId || 0) === String(parentId))
      .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
      .forEach((item) => {
        visited.add(String(item.id))
        ordered.push({ ...item, level })
        walk(item.id, level + 1)
      })
  }
  walk(0, 1)
  list.filter((item) => !visited.has(String(item.id))).forEach((item) => ordered.push({ ...item, level: 1 }))
  return ordered
}

async function loadParentOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 10000 })
  parentOptions.value = flattenCategories(result.list)
}

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', kwDesc = '', ...filters } = params
  const [result, productResult] = await Promise.all([
    mock.query('productCategories', { ...filters, page: 1, pageSize: 10000 }),
    mock.query('products', { page: 1, pageSize: 1000 }),
  ])
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = flattenCategories(result.list).filter((item) =>
    (!kwName || lower(item.name).includes(lower(kwName))) &&
    (!kwCode || lower(item.code).includes(lower(kwCode))) &&
    (!kwDesc || lower(item.description).includes(lower(kwDesc)))
  )
  const paged = paginateRows(rows, page, pageSize)
  return { ...paged, list: paged.list.map((item) => ({ ...item, productCount: productResult.list.filter((product) => product.category === item.code).length })) }
}

function resetForm(row = null, parent = null) {
  Object.assign(form, {
    id: row?.id || null,
    name: row?.name || '',
    code: row?.code || '',
    description: row?.description || '',
    parentId: row ? row.parentId || 0 : parent?.id || 0,
    sort: row?.sort || 1,
    status: row?.status || '启用',
  })
  error.value = ''
}
function openCreate(parent = null) { formMode.value = 'create'; resetForm(null, parent); formVisible.value = true }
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
    const parent = parentOptions.value.find((item) => String(item.id) === String(form.parentId))
    const payload = {
      id: form.code,
      name: form.name.trim(),
      code: form.code.trim(),
      description: form.description.trim(),
      parentId: parent?.id || 0,
      parentName: parent?.name || '-',
      level: parent ? (parent.level || 1) + 1 : 1,
      sort: Number(form.sort) || 1,
      status: form.status,
      updatedAt: new Date().toISOString(),
    }
    if (formMode.value === 'edit') await mock.update('productCategories', form.id, payload)
    else await mock.create('productCategories', payload)
    formVisible.value = false
    showToast('商品分类已保存')
    await loadParentOptions()
    listRef.value?.refresh()
  } finally { saving.value = false }
}

async function toggleStatus(row) {
  await mock.update('productCategories', row.id, { status: row.status === '启用' ? '停用' : '启用', updatedAt: new Date().toISOString() })
  showToast(row.status === '启用' ? '分类已停用，用户端筛选将隐藏该分类' : '分类已启用')
  listRef.value?.refresh()
}

onMounted(loadParentOptions)
</script>

<style scoped>
.tree-name { display: inline-flex; align-items: center; }
.tree-branch { width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.sort-value { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 24px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); }
</style>
