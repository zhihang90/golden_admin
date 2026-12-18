<template>
  <ListPage
    ref="listRef"
    title="菜单管理"
    description="维护导航目录、页面菜单与按钮权限标识"
    :fields="fields"
    :columns="columns"
    :request="request"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('菜单')">导出 Excel</button>
      <button v-permission="'menu:create'" class="btn btn-primary" @click="openCreate()">新增菜单</button>
    </template>

    <template #cell-name="{ row }">
      <span class="tree-name" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span v-if="row.level > 1" class="tree-branch"></span>
        <span>{{ row.name }}</span>
      </span>
    </template>

    <template #cell-type="{ value }">
      <span class="tag" :class="typeTagClass(value)">{{ value }}</span>
    </template>

    <template #cell-permission="{ value }">
      <code v-if="value" class="perm-code">{{ value }}</code>
      <span v-else class="text-muted">-</span>
    </template>

    <template #cell-status="{ value }">
      <StatusTag :status="value" />
    </template>

    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button
          v-if="row.type !== '按钮'"
          v-permission="'menu:create'"
          class="btn btn-text"
          @click="openCreate(row)"
        >新增子项</button>
        <button v-permission="'menu:edit'" class="btn btn-text" :class="{ danger: row.status === '启用' }" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
        <button v-permission="'menu:edit'" class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button v-permission="'menu:delete'" class="btn btn-text danger" @click="openDelete(row)">删除</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增菜单' : '编辑菜单'"
    :confirm-loading="saving"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>菜单名称</label>
          <input v-model="form.name" class="form-control" placeholder="请输入菜单名称" />
          <p v-if="errors.name" class="fs-12 text-red">{{ errors.name }}</p>
        </div>
        <div class="form-item">
          <label class="form-label">菜单类型</label>
          <ProSelect v-model="form.type" class="form-control">
            <option value="目录">目录</option>
            <option value="菜单">菜单</option>
            <option value="按钮">按钮</option>
          </ProSelect>
        </div>
      </div>

      <div class="form-item">
        <label class="form-label">上级菜单</label>
        <ProSelect v-model="form.parentId" class="form-control">
          <option :value="0">无（顶级目录）</option>
          <option v-for="item in formParentOptions" :key="item.id" :value="item.id">
            {{ item.name }}（{{ item.type }}）
          </option>
        </ProSelect>
        <p v-if="errors.parentId" class="fs-12 text-red">{{ errors.parentId }}</p>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">权限标识</label>
          <input v-model="form.permission" class="form-control" :disabled="form.type === '目录'" placeholder="如 user:view" />
          <p v-if="errors.permission" class="fs-12 text-red">{{ errors.permission }}</p>
        </div>
        <div class="form-item">
          <label class="form-label">路由路径</label>
          <input v-model="form.path" class="form-control" :disabled="form.type !== '菜单'" placeholder="如 /admin/user-list" />
          <p v-if="errors.path" class="fs-12 text-red">{{ errors.path }}</p>
        </div>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">排序</label>
          <input v-model.number="form.sort" type="number" min="1" class="form-control" />
        </div>
        <div class="form-item">
          <label class="form-label">菜单状态</label>
          <RadioGroup v-model="form.status" :options="['启用', '停用']" />
        </div>
      </div>

      <p class="form-tip">按钮类型用于页面内的操作权限，不需要配置路由路径。</p>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="deleteVisible"
    title="删除菜单"
    :confirm-loading="deleting"
    @confirm="confirmDelete"
  >
    <p class="delete-text">
      确定删除菜单 <strong>{{ deleteTarget?.name }}</strong> 吗？删除后对应入口将从导航中移除。
    </p>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { mock, paginateRows } from '../mock.js'
import { reloadMenus } from '../menu-data.js'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const parentOptions = ref([])
const formParentOptions = computed(() =>
  parentOptions.value.filter((item) => item.id !== form.id)
)

const fields = [
  { key: 'kwName', label: '菜单名称', placeholder: '请输入菜单名称' },
  { key: 'kwPermission', label: '权限标识', placeholder: '请输入权限标识' },
  {
    key: 'type',
    label: '类型',
    type: 'select',
    options: [
      { label: '目录', value: '目录' },
      { label: '菜单', value: '菜单' },
      { label: '按钮', value: '按钮' },
    ],
  },
  {
    key: 'status',
    label: '菜单状态',
    type: 'select',
    options: [
      { label: '启用', value: '启用' },
      { label: '停用', value: '停用' },
    ],
  },
]

const columns = [
  { key: 'name', label: '菜单名称', minWidth: 220 },
  { key: 'type', label: '类型', width: 90 },
  { key: 'permission', label: '权限标识', minWidth: 160 },
  { key: 'path', label: '路由路径', minWidth: 160 },
  { key: 'sort', label: '排序', width: 70, align: 'center' },
  { key: 'status', label: '菜单状态', width: 90 },
  { key: 'createdAt', label: '创建时间', width: 150, formatter: (value) => formatDateTime(value) },
  { key: 'actions', label: '操作', width: 220, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwPermission = '', ...rest } = params
  const result = await mock.query('menus', { page: 1, pageSize: 10000, ...rest })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName || lower(row.name).includes(lower(kwName))) &&
    (!kwPermission || lower(row.permission).includes(lower(kwPermission)))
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
  type: '菜单',
  parentId: 0,
  permission: '',
  path: '',
  sort: 1,
  status: '启用',
})

const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

function typeTagClass(type) {
  if (type === '目录') return 'tag-info'
  if (type === '菜单') return 'tag-success'
  return 'tag-gray'
}

async function loadParentOptions() {
  const result = await mock.query('menus', { page: 1, pageSize: 100 })
  parentOptions.value = result.list.filter((item) => item.type !== '按钮')
}

function resetForm(row = null, parent = null) {
  form.id = row?.id || null
  form.name = row?.name || ''
  form.type = row?.type || '菜单'
  form.parentId = row ? row.parentId || 0 : parent?.id || 0
  form.permission = row?.permission || ''
  form.path = row?.path || ''
  form.sort = row?.sort ?? 1
  form.status = row?.status || '启用'
  Object.keys(errors).forEach((key) => delete errors[key])
}

function openCreate(parent = null) {
  formMode.value = 'create'
  resetForm(null, parent)
  formVisible.value = true
}

function openEdit(row) {
  formMode.value = 'edit'
  resetForm(row)
  formVisible.value = true
}

function validate() {
  Object.keys(errors).forEach((key) => delete errors[key])
  if (!form.name.trim()) errors.name = '请输入菜单名称'
  if (form.type === '菜单' && !form.path.trim()) errors.path = '请输入路由路径'
  if (form.type === '按钮' && !form.parentId) errors.parentId = '按钮必须挂在菜单或目录下'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const parent = parentOptions.value.find((item) => String(item.id) === String(form.parentId))
    const current = parentOptions.value.find((item) => String(item.id) === String(form.id))
    const path = form.type === '菜单' ? form.path.trim() : ''
    const permission = form.type === '目录' ? '' : form.permission.trim()
    const allMenus = await mock.query('menus', { page: 1, pageSize: 10000 })
    if (path && allMenus.list.some((item) => String(item.id) !== String(form.id) && item.type === '菜单' && item.path === path)) {
      errors.path = '路由路径已存在'
      return
    }
    if (permission && allMenus.list.some((item) => String(item.id) !== String(form.id) && item.permission === permission)) {
      errors.permission = '权限标识已存在'
      return
    }
    const payload = {
      name: form.name.trim(),
      type: form.type,
      parentId: parent?.id || 0,
      parentName: parent?.name || '-',
      level: parent ? (parent.level || 1) + 1 : 1,
      permission,
      path,
      code: current?.code || (form.type === '菜单' && path ? path.replace('/admin/', '') : `menu-${Date.now()}`),
      sort: Number(form.sort) || 1,
      status: form.status,
    }
    if (formMode.value === 'edit') {
      await mock.update('menus', form.id, payload)
    } else {
      await mock.create('menus', { ...payload, createdAt: new Date().toISOString() })
    }
    formVisible.value = false
    await afterChange()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  const next = row.status === '启用' ? '停用' : '启用'
  await mock.update('menus', row.id, { status: next })
  await afterChange()
  showToast(next === '启用' ? `已启用「${row.name}」，导航已同步` : `已停用「${row.name}」，导航已同步`)
}

async function afterChange() {
  await loadParentOptions()
  await reloadMenus()
  listRef.value?.refresh()
}

function openDelete(row) {
  deleteTarget.value = row
  deleteVisible.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await mock.remove('menus', deleteTarget.value.id)
    deleteVisible.value = false
    await afterChange()
  } finally {
    deleting.value = false
  }
}

onMounted(loadParentOptions)
</script>

<style scoped>
.tree-name {
  display: inline-flex;
  align-items: center;
}
.tree-branch {
  width: 12px;
  height: 1px;
  margin-right: 6px;
  background: var(--border-color);
}
.perm-code {
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--fs-12);
}
.delete-text {
  font-size: var(--fs-13);
  line-height: 1.7;
  color: var(--text-secondary);
}
</style>
