<template>
  <ListPage
    ref="listRef"
    title="角色管理"
    description="定义平台角色、数据范围与功能权限"
    :fields="fields"
    :columns="columns"
    :request="request"
  >
    <template #actions>
      <button v-permission="'role:create'" class="btn btn-primary" @click="openCreate">新增角色</button>
    </template>

    <template #cell-status="{ value }">
      <StatusTag :status="value" />
    </template>

    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button v-permission="'role:edit'" class="btn btn-text" @click="openPermissions(row)">权限配置</button>
        <button v-permission="'role:edit'" class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button
          v-if="!row.builtin"
          v-permission="'role:delete'"
          class="btn btn-text danger"
          @click="openDelete(row)"
        >删除</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增角色' : '编辑角色'"
    :confirm-loading="saving"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>角色名称</label>
          <input v-model="form.name" class="form-control" placeholder="如 平台运营" />
          <p v-if="errors.name" class="fs-12 text-red">{{ errors.name }}</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>角色编码</label>
          <input v-model="form.code" class="form-control" placeholder="如 operator" />
          <p v-if="errors.code" class="fs-12 text-red">{{ errors.code }}</p>
        </div>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">数据范围</label>
          <select v-model="form.dataScope" class="form-control">
            <option v-for="item in dataScopes" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
        <div class="form-item">
          <label class="form-label">状态</label>
          <select v-model="form.status" class="form-control">
            <option value="启用">启用</option>
            <option value="停用">停用</option>
          </select>
        </div>
      </div>

      <div class="form-item">
        <label class="form-label">角色说明</label>
        <textarea v-model="form.description" class="form-control" placeholder="简要描述该角色的职责范围"></textarea>
      </div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="permVisible"
    title="权限配置"
    width="720"
    confirm-text="保存权限"
    :confirm-loading="permSaving"
    @confirm="savePermissions"
  >
    <div class="perm-head">
      <span class="fs-13 text-secondary">正在配置角色：</span>
      <strong class="fs-13">{{ permTarget?.name }}</strong>
      <span class="fs-12 text-muted">（{{ permTarget?.code }}）</span>
    </div>

    <div class="perm-all">
      <label class="form-check">
        <input
          type="checkbox"
          :checked="isAllSelected"
          :indeterminate.prop="permSelection.length > 0 && !isAllSelected"
          @change="toggleAll($event.target.checked)"
        />
        <span class="text-bold">全部权限</span>
      </label>
      <span class="fs-12 text-muted">已选 {{ permSelection.length }} / {{ allCodes.length }} 项</span>
    </div>

    <div class="perm-groups">
      <section v-for="group in permissionGroups" :key="group.label" class="perm-group">
        <div class="perm-group-head">
          <label class="form-check">
            <input
              type="checkbox"
              :checked="isGroupChecked(group)"
              :indeterminate.prop="isGroupPartial(group)"
              @change="toggleGroup(group, $event.target.checked)"
            />
            <span class="perm-group-title">{{ group.label }}</span>
          </label>
        </div>
        <div class="form-check-group">
          <label v-for="item in group.items" :key="item.code" class="form-check">
            <input v-model="permSelection" type="checkbox" :value="item.code" />
            <span>{{ item.label }}</span>
          </label>
        </div>
      </section>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="deleteVisible"
    title="删除角色"
    :confirm-loading="deleting"
    @confirm="confirmDelete"
  >
    <p class="delete-text">
      确定删除角色 <strong>{{ deleteTarget?.name }}</strong> 吗？已绑定该角色的用户将失去对应权限。
    </p>
  </ProModal>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { mock, paginateRows } from '../mock.js'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'

const permissionGroups = [
  {
    label: '业务模块',
    items: [
      { code: 'product:view', label: '商品与金价查看' },
      { code: 'trade:view', label: '订单查看' },
      { code: 'trade:edit', label: '订单操作' },
      { code: 'trade:audit', label: '售后审核' },
      { code: 'logistics:view', label: '物流查看' },
      { code: 'logistics:ship', label: '订单发货' },
      { code: 'member:view', label: '会员查看' },
      { code: 'member:freeze', label: '会员冻结' },
      { code: 'enterprise:view', label: '企业订单查看' },
      { code: 'enterprise:verify', label: '企业认证审核' },
      { code: 'enterprise:misverify', label: '误核销登记' },
      { code: 'wallet:view', label: '充值提现查看' },
      { code: 'wallet:audit', label: '资金核对' },
      { code: 'invoice:view', label: '发票查看' },
      { code: 'invoice:upload', label: '上传发票' },
      { code: 'invoice:update', label: '更新开票状态' },
      { code: 'invoice:redflush', label: '红冲登记' },
      { code: 'marketing:view', label: '营销内容查看' },
      { code: 'market:view', label: '行情与提醒查看' },
      { code: 'market:edit', label: '金价提醒配置' },
      { code: 'risk:view', label: '风控查看' },
    ],
  },
  {
    label: '组织与用户',
    items: [
      { code: 'org:view', label: '组织查看' },
      { code: 'org:create', label: '组织新增' },
      { code: 'org:edit', label: '组织编辑' },
      { code: 'org:delete', label: '组织删除' },
      { code: 'user:view', label: '用户查看' },
      { code: 'user:create', label: '用户新增' },
      { code: 'user:edit', label: '用户编辑' },
      { code: 'user:delete', label: '用户删除' },
    ],
  },
  {
    label: '角色与平台',
    items: [
      { code: 'role:view', label: '角色查看' },
      { code: 'role:create', label: '角色新增' },
      { code: 'role:edit', label: '角色编辑' },
      { code: 'role:delete', label: '角色删除' },
      { code: 'menu:view', label: '菜单查看' },
      { code: 'menu:create', label: '菜单新增' },
      { code: 'menu:edit', label: '菜单编辑' },
      { code: 'menu:delete', label: '菜单删除' },
      { code: 'components:view', label: '组件示例' },
      { code: 'features:view', label: '功能列表' },
    ],
  },
  {
    label: '平台配置',
    items: [
      { code: 'agreement:view', label: '协议查看' },
      { code: 'agreement:edit', label: '协议编辑' },
      { code: 'agreement:publish', label: '协议发布/下线' },
      { code: 'dict:view', label: '字典查看' },
      { code: 'dict:edit', label: '字典与字典项编辑' },
      { code: 'notice:view', label: '通知查看' },
      { code: 'notice:create', label: '通知新建' },
      { code: 'notice:edit', label: '通知编辑' },
      { code: 'notice:send', label: '通知发送/撤回' },
    ],
  },
]

const dataScopes = ['全部数据', '本部门及下级', '本部门', '仅本人']

const listRef = ref(null)
const allCodes = permissionGroups.flatMap((group) => group.items.map((item) => item.code))

const fields = [
  { key: 'kwName', label: '角色名称', placeholder: '请输入角色名称' },
  { key: 'kwCode', label: '编码', placeholder: '请输入角色编码' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '启用', value: '启用' },
      { label: '停用', value: '停用' },
    ],
  },
]

const columns = [
  { key: 'name', label: '角色名称', width: 140 },
  { key: 'code', label: '角色编码', width: 160 },
  { key: 'dataScope', label: '数据范围', width: 140 },
  {
    key: 'permissions',
    label: '权限数',
    width: 100,
    align: 'right',
    formatter: (value) => (value?.includes('*') ? '全部' : `${value?.length || 0} 项`),
  },
  { key: 'memberCount', label: '成员数', width: 80, align: 'right' },
  { key: 'status', label: '状态', width: 90 },
  { key: 'createdAt', label: '创建时间', width: 150, formatter: (value) => formatDateTime(value) },
  { key: 'actions', label: '操作', width: 220, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', ...rest } = params
  const result = await mock.query('roles', { page: 1, pageSize: 10000, ...rest })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName || lower(row.name).includes(lower(kwName))) &&
    (!kwCode || lower(row.code).includes(lower(kwCode)))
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
  dataScope: '仅本人',
  description: '',
  status: '启用',
})

const permVisible = ref(false)
const permSaving = ref(false)
const permTarget = ref(null)
const permSelection = ref([])

const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

const isAllSelected = computed(
  () => allCodes.length > 0 && allCodes.every((code) => permSelection.value.includes(code))
)

function resetForm(row = null) {
  form.id = row?.id || null
  form.name = row?.name || ''
  form.code = row?.code || ''
  form.dataScope = row?.dataScope || '仅本人'
  form.description = row?.description || ''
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
  if (!form.name.trim()) errors.name = '请输入角色名称'
  if (!form.code.trim()) errors.code = '请输入角色编码'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      code: form.code.trim(),
      dataScope: form.dataScope,
      description: form.description.trim(),
      status: form.status,
    }
    if (formMode.value === 'edit') {
      await mock.update('roles', form.id, payload)
    } else {
      await mock.create('roles', {
        ...payload,
        permissions: [],
        memberCount: 0,
        createdAt: new Date().toISOString(),
      })
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

function openPermissions(row) {
  permTarget.value = row
  permSelection.value = row.permissions?.includes('*') ? [...allCodes] : [...(row.permissions || [])]
  permVisible.value = true
}

function isGroupChecked(group) {
  return group.items.every((item) => permSelection.value.includes(item.code))
}

function isGroupPartial(group) {
  const count = group.items.filter((item) => permSelection.value.includes(item.code)).length
  return count > 0 && count < group.items.length
}

function toggleGroup(group, checked) {
  const codes = group.items.map((item) => item.code)
  if (checked) {
    permSelection.value = [...new Set([...permSelection.value, ...codes])]
  } else {
    permSelection.value = permSelection.value.filter((code) => !codes.includes(code))
  }
}

function toggleAll(checked) {
  permSelection.value = checked ? [...allCodes] : []
}

async function savePermissions() {
  if (!permTarget.value) return
  permSaving.value = true
  try {
    await mock.update('roles', permTarget.value.id, {
      permissions: isAllSelected.value ? ['*'] : [...permSelection.value],
    })
    permVisible.value = false
    listRef.value?.refresh()
  } finally {
    permSaving.value = false
  }
}

function openDelete(row) {
  deleteTarget.value = row
  deleteVisible.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  if (deleteTarget.value.builtin) {
    deleteVisible.value = false
    showToast('内置角色不可删除')
    return
  }
  const users = await mock.query('users', { page: 1, pageSize: 10000 })
  if (users.list.some((item) => item.roles?.includes(deleteTarget.value.name))) {
    deleteVisible.value = false
    showToast('该角色存在关联账号，请先调整账号角色后再删除')
    return
  }
  deleting.value = true
  try {
    await mock.remove('roles', deleteTarget.value.id)
    deleteVisible.value = false
    listRef.value?.refresh()
  } finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.perm-head {
  display: flex;
  align-items: baseline;
  gap: var(--space-xs);
  margin-bottom: var(--space-md);
}
.perm-all {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  padding: var(--space-sm) var(--space-md);
  background: var(--bg-muted);
  border-radius: var(--radius-md);
}
.perm-groups {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  margin-top: var(--space-md);
}
.perm-group {
  padding: var(--space-md);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
}
.perm-group-head {
  margin-bottom: var(--space-sm);
  padding-bottom: var(--space-sm);
  border-bottom: 1px dashed var(--border-light);
}
.perm-group-title {
  font-weight: 600;
  color: var(--text-main);
}
.delete-text {
  font-size: var(--fs-13);
  line-height: 1.7;
  color: var(--text-secondary);
}
</style>
