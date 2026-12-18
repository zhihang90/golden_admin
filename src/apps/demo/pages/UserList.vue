<template>
  <ListPage
    ref="listRef"
    title="员工列表"
    description="管理员工账号、所属组织与角色权限"
    :fields="fields"
    :columns="columns"
    :request="request"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('员工列表')">导出 Excel</button>
      <button v-permission="'user:create'" class="btn btn-primary" @click="openCreate">新增账号</button>
    </template>

    <template #cell-roles="{ value }">
      <span v-if="value?.length" class="role-tags">
        <span v-for="item in value" :key="item" class="tag tag-info">{{ item }}</span>
      </span>
      <span v-else class="text-muted">-</span>
    </template>

    <template #cell-status="{ value }">
      <StatusTag :status="value" />
    </template>

    <template #cell-lastLoginAt="{ value }">
      {{ value ? formatDateTime(value) : '从未登录' }}
    </template>

    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button v-permission="'user:edit'" class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button v-permission="'user:edit'" class="btn btn-text" @click="toggleStatus(row)">
          {{ row.status === '启用' ? '停用' : '启用' }}
        </button>
        <button v-permission="'user:delete'" class="btn btn-text danger" @click="openDelete(row)">删除</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增账号' : '编辑账号'"
    :confirm-loading="saving"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>用户姓名</label>
          <input v-model="form.name" class="form-control" :disabled="formMode === 'edit'" placeholder="请输入真实姓名" />
          <p v-if="errors.name" class="fs-12 text-red">{{ errors.name }}</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>登录账号</label>
          <input v-model="form.account" class="form-control" :disabled="formMode === 'edit'" placeholder="字母或数字组合" />
          <p v-if="errors.account" class="fs-12 text-red">{{ errors.account }}</p>
        </div>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">手机号</label>
          <input v-model="form.phone" class="form-control" :disabled="formMode === 'edit'" placeholder="请输入手机号" />
        </div>
        <div class="form-item">
          <label class="form-label">邮箱</label>
          <input v-model="form.email" class="form-control" :disabled="formMode === 'edit'" placeholder="请输入企业邮箱" />
        </div>
      </div>
      <p v-if="formMode === 'edit'" class="form-tip">编辑仅支持调整所属部门、角色与状态，姓名、账号、手机号、邮箱不可修改。</p>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>所属部门</label>
          <ProSelect v-model="form.deptName" class="form-control">
            <option value="">请选择所属部门</option>
            <option v-for="item in deptOptions" :key="item.id" :value="item.name">{{ item.name }}</option>
          </ProSelect>
          <p v-if="errors.deptName" class="fs-12 text-red">{{ errors.deptName }}</p>
        </div>
        <div class="form-item">
          <label class="form-label">账号状态</label>
          <RadioGroup v-model="form.status" :options="['启用', '停用']" />
        </div>
      </div>

      <div class="form-item">
        <label class="form-label"><span class="required">*</span>分配角色</label>
        <div class="form-check-group">
          <label v-for="item in roleOptions" :key="item.id" class="form-check">
            <input v-model="form.roles" type="checkbox" :value="item.name" />
            <span>{{ item.name }}</span>
          </label>
        </div>
        <p v-if="!roleOptions.length" class="form-tip">暂无可用角色</p>
        <p v-if="errors.roles" class="fs-12 text-red">{{ errors.roles }}</p>
      </div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="deleteVisible"
    title="删除用户"
    :confirm-loading="deleting"
    @confirm="confirmDelete"
  >
    <p class="delete-text">
      确定删除用户 <strong>{{ deleteTarget?.name }}</strong>（{{ deleteTarget?.account }}）吗？删除后该账号将无法登录。
    </p>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { mock, paginateRows } from '../mock.js'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const route = useRoute()
const roleOptions = ref([])
const deptOptions = ref([])

const fields = computed(() => [
  { key: 'kwName', label: '姓名', placeholder: '请输入姓名' },
  { key: 'kwAccount', label: '账号', placeholder: '请输入登录账号' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  {
    key: 'deptName',
    label: '所属部门',
    type: 'select',
    options: deptOptions.value.map((item) => ({ label: item.name, value: item.name })),
  },
  {
    key: 'roleName',
    label: '所属角色',
    type: 'select',
    options: roleOptions.value.map((item) => ({ label: item.name, value: item.name })),
  },
  {
    key: 'status',
    label: '账号状态',
    type: 'select',
    options: [
      { label: '启用', value: '启用' },
      { label: '停用', value: '停用' },
    ],
  },
])

const columns = [
  { key: 'name', label: '用户姓名', width: 110 },
  { key: 'account', label: '登录账号', width: 130 },
  { key: 'phone', label: '手机号', width: 130 },
  { key: 'deptName', label: '所属部门', minWidth: 160 },
  { key: 'roles', label: '角色', minWidth: 160 },
  { key: 'status', label: '账号状态', width: 90 },
  { key: 'lastLoginAt', label: '最近登录', width: 150 },
  { key: 'actions', label: '操作', width: 180, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwAccount = '', kwPhone = '', roleName = '', ...rest } = params
  const result = await mock.query('users', { page: 1, pageSize: 10000, ...rest })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName || lower(row.name).includes(lower(kwName))) &&
    (!kwAccount || lower(row.account).includes(lower(kwAccount))) &&
    (!kwPhone || lower(row.phone).includes(lower(kwPhone))) &&
    (!roleName || row.roles?.includes(roleName))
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
  account: '',
  phone: '',
  email: '',
  deptName: '',
  roles: [],
  status: '启用',
})

const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

async function loadOptions() {
  const [roleResult, deptResult] = await Promise.all([
    mock.query('roles', { page: 1, pageSize: 100 }),
    mock.query('organizations', { page: 1, pageSize: 100 }),
  ])
  roleOptions.value = roleResult.list.filter((item) => item.status === '启用')
  deptOptions.value = deptResult.list.filter((item) => item.status === '启用')
}

function resetForm(row = null) {
  form.id = row?.id || null
  form.name = row?.name || ''
  form.account = row?.account || ''
  form.phone = row?.phone || ''
  form.email = row?.email || ''
  form.deptName = row?.deptName || ''
  form.roles = [...(row?.roles || [])]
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
  if (!form.name.trim()) errors.name = '请输入用户姓名'
  if (!form.account.trim()) errors.account = '请输入登录账号'
  if (!form.deptName) errors.deptName = '请选择所属部门'
  if (!form.roles.length) errors.roles = '请至少分配一个角色'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const result = await mock.query('users', { page: 1, pageSize: 10000 })
    const duplicated = result.list.some(
      (item) => String(item.id) !== String(form.id) && (
        item.account === form.account.trim() ||
        (form.phone.trim() && item.phone === form.phone.trim())
      )
    )
    if (duplicated) {
      errors.account = '该账号或手机号已存在'
      return
    }
    const payload = {
      name: form.name.trim(),
      account: form.account.trim(),
      phone: form.phone.trim() || '-',
      email: form.email.trim() || '-',
      deptName: form.deptName,
      roles: [...form.roles],
      status: form.status,
    }
    if (formMode.value === 'edit') {
      await mock.update('users', form.id, payload)
    } else {
      await mock.create('users', { ...payload, lastLoginAt: '', createdAt: new Date().toISOString() })
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  if (row.status === '启用' && row.roles?.includes('超级管理员')) {
    const result = await mock.query('users', { page: 1, pageSize: 10000 })
    const enabledSuperAdmins = result.list.filter((item) => item.status === '启用' && item.roles?.includes('超级管理员'))
    if (enabledSuperAdmins.length <= 1) {
      showToast('至少保留一个启用的超级管理员')
      return
    }
  }
  await mock.update('users', row.id, { status: row.status === '启用' ? '停用' : '启用' })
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
    await mock.remove('users', deleteTarget.value.id)
    deleteVisible.value = false
    listRef.value?.refresh()
  } finally {
    deleting.value = false
  }
}

function applyRouteQuery() {
  const role = String(route.query.role || '')
  listRef.value?.search(role ? { roleName: role } : {})
  if (route.query.action === 'create') {
    openCreate()
    if (role) form.roles = [role]
  }
}

onMounted(async () => {
  await loadOptions()
  applyRouteQuery()
})
watch(() => route.fullPath, () => {
  if (route.path === '/admin/user-list') applyRouteQuery()
})
</script>

<style scoped>
.role-tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
}
.delete-text {
  font-size: var(--fs-13);
  line-height: 1.7;
  color: var(--text-secondary);
}
</style>
