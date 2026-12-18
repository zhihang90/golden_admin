<template>
  <div class="employee-role-page">
    <section class="employee-tip">
      <Info :size="18" />
      <p>根据员工的职能选择角色，然后新增账号。可以自定义角色，进行权限配置。</p>
      <button v-permission="'user:view'" class="btn btn-primary employee-list-btn" type="button" @click="openEmployeeList()">员工列表</button>
    </section>

    <div v-if="loading" class="role-loading">正在加载角色与账号数据…</div>

    <div v-else class="role-card-grid">
      <article v-for="row in roleRows" :key="row.id" class="role-card">
        <button v-permission="'role:edit'" class="config-link" type="button" @click="openPermissions(row)">
          配置权限<Settings :size="14" />
        </button>

        <div class="role-icon" :class="`icon-${row.code}`">
          <component :is="roleIcon(row.code)" :size="38" :stroke-width="1.6" />
        </div>

        <div class="role-title">
          <h2>{{ row.name }}</h2>
          <span v-if="row.status === '停用'" class="disabled-tag">已停用</span>
        </div>
        <p class="role-description">{{ row.description || '暂未填写角色说明。' }}</p>
        <p class="account-count">该角色目前已配置 <strong>{{ accountCount(row) }}</strong> 个账号。</p>

        <div class="permission-links">
          <button type="button" @click="openViewPermissions(row)">查看权限</button>
          <button v-if="!row.builtin" v-permission="'role:delete'" class="danger-link" type="button" @click="openDelete(row)">删除</button>
        </div>

        <div class="role-actions">
          <button v-permission="'user:create'" type="button" @click="goCreateAccount(row)">新增账号</button>
          <button v-permission="'user:view'" type="button" @click="openEmployeeList(row.name)">管理账号</button>
        </div>
      </article>

      <article class="role-card custom-role-card">
        <div class="role-icon custom-icon"><Plus :size="42" :stroke-width="1.5" /></div>
        <div class="role-title"><h2>自定义</h2></div>
        <p class="role-description">配置自定义角色，并在该角色下配置员工账号，灵活管理平台权限。</p>
        <button v-permission="'role:create'" class="btn btn-primary create-role-btn" type="button" @click="openCreate">新增角色</button>
      </article>
    </div>

    <ProModal
      v-model:visible="formVisible"
      title="新增角色"
      width="900px"
      confirm-text="确定"
      :confirm-loading="saving"
      @confirm="save"
    >
      <div class="role-form">
        <div class="role-form-row">
          <label class="role-form-label"><span class="required">*</span>角色名称</label>
          <div class="role-name-field">
            <input v-model="form.name" class="form-control" placeholder="请输入角色名称" @input="errors.name = ''" />
            <p v-if="errors.name" class="fs-12 text-red">{{ errors.name }}</p>
          </div>
        </div>
        <div class="role-form-row">
          <label class="role-form-label">角色说明</label>
          <div class="role-name-field">
            <textarea v-model="form.description" class="form-control" rows="3" maxlength="120" placeholder="请输入角色说明" />
          </div>
        </div>
        <div class="role-form-row">
          <label class="role-form-label">选择权限</label>
          <PermissionTree v-model="permSelection" :groups="permissionGroups" />
        </div>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="permVisible"
      height="min(calc(100vh - 48px), 760px)"
      :title="permMode === 'view' ? '查看角色权限' : '角色权限配置'"
      width="900px"
      confirm-text="确定"
      :confirm-loading="permSaving"
      :show-footer="permMode === 'edit'"
      @confirm="savePermissions"
    >
      <div class="perm-head">
        <span class="perm-label">角色名称</span>
        <strong>{{ permTarget?.name }}</strong>
        <button
          v-if="permMode === 'edit' && permTarget && !permTarget.builtin"
          class="delete-role-link"
          type="button"
          @click="deleteFromPermissions"
        >删除该角色</button>
      </div>
      <div class="perm-desc-row">
        <label class="perm-label">角色说明</label>
        <textarea v-model="permDescription" class="form-control" rows="2" maxlength="120" :disabled="permMode === 'view'" placeholder="请输入角色说明" />
      </div>
      <PermissionTree v-model="permSelection" :groups="permissionGroups" :disabled="permMode === 'view'" />
    </ProModal>

    <ProModal
      v-model:visible="employeeVisible"
      height="min(calc(100vh - 48px), 760px)"
      title="员工列表"
      width="1000px"
      :show-footer="false"
    >
      <div class="employee-panel">
        <div class="employee-toolbar">
          <input v-model="employeeKeyword" class="form-control employee-search" placeholder="请输入登录帐号或员工姓名" />
          <button class="btn btn-primary" type="button" @click="goCreateEmployee">
            <Plus :size="15" /> 新增员工账号
          </button>
        </div>

        <div class="employee-table-wrap">
          <table class="employee-table">
            <thead>
              <tr>
                <th class="col-check"><input type="checkbox" :checked="allSelected" :indeterminate.prop="someSelected" @change="toggleAllEmployees($event.target.checked)" /></th>
                <th>序号</th>
                <th>员工姓名</th>
                <th>登录帐号</th>
                <th>绑定微信号</th>
                <th>角色权限</th>
                <th>新增时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in employeeRows" :key="row.id">
                <td class="col-check"><input type="checkbox" :checked="selectedEmployees.includes(row.id)" @change="toggleEmployee(row.id, $event.target.checked)" /></td>
                <td class="col-index">{{ index + 1 }}</td>
                <td>
                  <span class="employee-name">{{ row.name }}</span>
                  <button class="eye-btn" type="button" title="查看员工信息" @click="viewEmployee(row)"><Eye :size="14" /></button>
                </td>
                <td class="mono">{{ row.account }}</td>
                <td>
                  <template v-if="row.wechat">
                    {{ row.wechat }}
                    <button class="link-action" type="button" @click="unbindWechat(row)">解绑</button>
                  </template>
                  <span v-else class="text-muted">未绑定</span>
                </td>
                <td>
                  <div class="role-tags">
                    <span v-for="role in row.roles" :key="role" class="tag tag-info">{{ role }}</span>
                  </div>
                </td>
                <td>{{ formatDateTime(row.createdAt) }}</td>
                <td>
                  <div class="employee-actions">
                    <button class="link-action" type="button" @click="resetPassword(row)">修改密码</button>
                    <button class="link-action" type="button" @click="editEmployee(row)">修改信息</button>
                    <button class="link-action" type="button" @click="openRoleEdit(row)">修改角色</button>
                    <button class="link-action danger" type="button" @click="removeEmployee(row)">删除帐号</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!employeeRows.length">
                <td colspan="8" class="employee-empty">暂无员工账号</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="employee-footer">
          <label class="form-check">
            <input type="checkbox" :checked="allSelected" @change="toggleAllEmployees($event.target.checked)" />
            <span>全选</span>
          </label>
          <button class="btn" type="button" :disabled="!selectedEmployees.length" @click="removeEmployee()">批量删除帐号</button>
          <button class="btn" type="button" :disabled="!selectedEmployees.length" @click="openRoleEdit()">批量修改角色</button>
        </div>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="roleEditVisible"
      title="修改角色"
      :confirm-loading="roleSaving"
      @confirm="saveRoleEdit"
    >
      <p class="role-edit-tip">为 <strong>{{ roleEditTargets.length }}</strong> 个员工账号分配角色</p>
      <div class="form-check-group role-edit-group">
        <label v-for="role in roleRows" :key="role.id" class="form-check">
          <input v-model="roleEditSelection" type="checkbox" :value="role.name" />
          <span>{{ role.name }}</span>
        </label>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="employeeDeleteVisible"
      title="删除员工帐号"
      :confirm-loading="employeeDeleting"
      @confirm="confirmEmployeeDelete"
    >
      <p class="delete-text">
        确定删除选中的 <strong>{{ employeeDeleteTargets.length }}</strong> 个员工帐号吗？删除后这些账号将无法登录。
      </p>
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
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Briefcase, Eye, Headphones, Info, Plus, Settings, ShieldCheck, Store, UserRound, Users, WalletCards, Warehouse } from 'lucide-vue-next'
import ProModal from '../../../framework/components/ProModal.vue'
import PermissionTree from '../../../framework/components/PermissionTree.vue'
import { mock } from '../mock.js'
import { showToast } from '../../../framework/utils/toast.js'
import { formatDateTime } from '../../../framework/utils/datetime.js'

const router = useRouter()
const loading = ref(true)
const roleRows = ref([])
const accountRows = ref([])

const menuRows = ref([])

/** 权限树直接取自菜单管理：一级目录 → 二级分组 → 菜单/按钮权限 */
function buildPermissionGroups(rows) {
  const enabled = rows.filter((row) => row.status === '启用')
  const tabs = enabled.filter((row) => row.type === '目录' && Number(row.level) === 1)
  return tabs.flatMap((tab) => {
    const dirs = enabled.filter(
      (row) => row.type === '目录' && Number(row.level) === 2 && String(row.parentId) === String(tab.id),
    )
    return dirs
      .map((dir) => {
        const menus = enabled.filter((row) => row.type === '菜单' && String(row.parentId) === String(dir.id))
        const menuIds = new Set(menus.map((menu) => String(menu.id)))
        const buttons = enabled.filter((row) => row.type === '按钮' && menuIds.has(String(row.parentId)))
        const seen = new Map()
        ;[...menus, ...buttons].forEach((node) => {
          if (!node.permission || seen.has(node.permission)) return
          const label = node.type === '按钮' ? `${node.parentName}·${node.name}` : node.name
          seen.set(node.permission, label)
        })
        return {
          label: `${tab.name} / ${dir.name}`,
          items: [...seen].map(([code, label]) => ({ code, label })),
        }
      })
      .filter((group) => group.items.length)
  })
}

const permissionGroups = computed(() => buildPermissionGroups(menuRows.value))
const allCodes = computed(() => permissionGroups.value.flatMap((group) => group.items.map((item) => item.code)))

const formVisible = ref(false)
const saving = ref(false)
const errors = reactive({})
const form = reactive({ name: '', description: '' })

const permVisible = ref(false)
const permSaving = ref(false)
const permTarget = ref(null)
const permSelection = ref([])
const permDescription = ref('')
const permMode = ref('edit')

const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

const employeeVisible = ref(false)
const employeeKeyword = ref('')
const employeeList = ref([])
const selectedEmployees = ref([])
const roleEditVisible = ref(false)
const roleSaving = ref(false)
const roleEditTargets = ref([])
const roleEditSelection = ref([])
const employeeDeleteVisible = ref(false)
const employeeDeleting = ref(false)
const employeeDeleteTargets = ref([])

const employeeRows = computed(() => {
  const keyword = employeeKeyword.value.trim().toLowerCase()
  if (!keyword) return employeeList.value
  return employeeList.value.filter(
    (row) =>
      String(row.name || '').toLowerCase().includes(keyword) ||
      String(row.account || '').toLowerCase().includes(keyword) ||
      (row.roles || []).some((role) => String(role).toLowerCase().includes(keyword)),
  )
})
const allSelected = computed(() => employeeRows.value.length > 0 && employeeRows.value.every((row) => selectedEmployees.value.includes(row.id)))
const someSelected = computed(() => selectedEmployees.value.length > 0 && !allSelected.value)

function roleIcon(code) {
  return {
    super_admin: ShieldCheck,
    operations: UserRound,
    service: Headphones,
    finance: WalletCards,
    risk: ShieldCheck,
    store: Store,
    warehouse: Warehouse,
    management: Briefcase,
  }[code] || Users
}

function accountCount(role) {
  return accountRows.value.filter((row) => row.roles?.includes(role.name)).length
}

async function loadRoles() {
  loading.value = true
  try {
    const [roleResult, userResult, menuResult] = await Promise.all([
      mock.query('roles', { page: 1, pageSize: 10000 }),
      mock.query('users', { page: 1, pageSize: 10000 }),
      mock.query('menus', { page: 1, pageSize: 10000 }),
    ])
    roleRows.value = [...roleResult.list].sort((a, b) => Number(a.id) - Number(b.id))
    accountRows.value = userResult.list
    menuRows.value = menuResult.list
  } finally {
    loading.value = false
  }
}

function goCreateAccount(row) {
  router.push({ path: '/admin/user-list', query: { action: 'create', role: row.name } })
}

function openCreate() {
  form.name = ''
  form.description = ''
  permSelection.value = []
  Object.keys(errors).forEach((key) => delete errors[key])
  formVisible.value = true
}

function validate() {
  Object.keys(errors).forEach((key) => delete errors[key])
  const name = form.name.trim()
  if (!name) errors.name = '请输入角色名称'
  else if (roleRows.value.some((row) => row.name === name)) errors.name = '角色名已存在'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    await mock.create('roles', {
      name: form.name.trim(),
      code: `role_${Date.now().toString(36)}`,
      dataScope: '全部数据',
      description: form.description.trim(),
      status: '启用',
      permissions: [...permSelection.value],
      memberCount: 0,
      createdAt: new Date().toISOString(),
    })
    formVisible.value = false
    await loadRoles()
  } finally {
    saving.value = false
  }
}

function setPermissionTarget(row, mode) {
  permTarget.value = row
  permMode.value = mode
  permSelection.value = row.permissions?.includes('*') ? [...allCodes.value] : [...(row.permissions || [])]
  permDescription.value = row.description || ''
  permVisible.value = true
}

function openPermissions(row) {
  setPermissionTarget(row, 'edit')
}

function openViewPermissions(row) {
  setPermissionTarget(row, 'view')
}

async function savePermissions() {
  if (!permTarget.value || permMode.value !== 'edit') return
  permSaving.value = true
  try {
    await mock.update('roles', permTarget.value.id, {
      permissions: [...permSelection.value],
      description: permDescription.value.trim(),
    })
    permVisible.value = false
    await loadRoles()
  } finally {
    permSaving.value = false
  }
}

function deleteFromPermissions() {
  const row = permTarget.value
  permVisible.value = false
  if (row) openDelete(row)
}

async function loadEmployees() {
  const result = await mock.query('users', { page: 1, pageSize: 10000 })
  employeeList.value = result.list
}

async function openEmployeeList(roleName = '') {
  employeeKeyword.value = roleName
  selectedEmployees.value = []
  await loadEmployees()
  employeeVisible.value = true
}

function toggleEmployee(id, checked) {
  selectedEmployees.value = checked
    ? [...new Set([...selectedEmployees.value, id])]
    : selectedEmployees.value.filter((item) => item !== id)
}

function toggleAllEmployees(checked) {
  selectedEmployees.value = checked ? employeeRows.value.map((row) => row.id) : []
}

function goCreateEmployee() {
  employeeVisible.value = false
  router.push({ path: '/admin/user-list', query: { action: 'create' } })
}

function viewEmployee(row) {
  showToast(`${row.name} · ${row.deptName || '未分配部门'} · ${(row.roles || []).join('、') || '未分配角色'}`)
}

async function unbindWechat(row) {
  await mock.update('users', row.id, { wechat: '' })
  await loadEmployees()
  showToast('已解除微信绑定')
}

function resetPassword(row) {
  showToast(`已向 ${row.name} 发送密码重置通知`)
}

function editEmployee(row) {
  employeeVisible.value = false
  router.push({ path: '/admin/user-list', query: { role: row.roles?.[0] || '' } })
}

function openRoleEdit(row) {
  const targets = row ? [row] : employeeList.value.filter((item) => selectedEmployees.value.includes(item.id))
  if (!targets.length) return
  roleEditTargets.value = targets
  roleEditSelection.value = [...new Set(targets.flatMap((item) => item.roles || []))]
  roleEditVisible.value = true
}

async function saveRoleEdit() {
  if (!roleEditSelection.value.length) {
    showToast('请至少选择一个角色')
    return
  }
  roleSaving.value = true
  try {
    await Promise.all(roleEditTargets.value.map((row) =>
      mock.update('users', row.id, { roles: [...roleEditSelection.value] }),
    ))
    roleEditVisible.value = false
    await loadEmployees()
    await loadRoles()
    showToast('角色已更新')
  } finally {
    roleSaving.value = false
  }
}

function removeEmployee(row) {
  const targets = row ? [row] : employeeList.value.filter((item) => selectedEmployees.value.includes(item.id))
  if (!targets.length) return
  employeeDeleteTargets.value = targets
  employeeDeleteVisible.value = true
}

async function confirmEmployeeDelete() {
  employeeDeleting.value = true
  try {
    await Promise.all(employeeDeleteTargets.value.map((row) => mock.remove('users', row.id)))
    employeeDeleteVisible.value = false
    selectedEmployees.value = []
    await loadEmployees()
    await loadRoles()
    showToast('员工帐号已删除')
  } finally {
    employeeDeleting.value = false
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
  if (accountRows.value.some((item) => item.roles?.includes(deleteTarget.value.name))) {
    deleteVisible.value = false
    showToast('该角色存在关联账号，请先调整账号角色后再删除')
    return
  }
  deleting.value = true
  try {
    await mock.remove('roles', deleteTarget.value.id)
    deleteVisible.value = false
    await loadRoles()
  } finally {
    deleting.value = false
  }
}

let firstActivation = true
onMounted(loadRoles)
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  loadRoles()
})
</script>

<style scoped>
.employee-role-page { padding-bottom: var(--space-xl); }
.employee-tip {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin: var(--space-xl) 0;
  color: var(--color-info);
}
.employee-tip p { flex: 1; margin: 0; color: var(--text-secondary); font-size: var(--fs-13); }
.employee-list-btn { min-width: 132px; }
.role-loading { padding: 72px 0; color: var(--text-muted); text-align: center; }
.role-card-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-lg); }
.role-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 360px;
  padding: var(--space-xl);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
  text-align: center;
}
.config-link {
  position: absolute;
  top: var(--space-md);
  right: var(--space-md);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  font-size: var(--fs-12);
  cursor: pointer;
}
.config-link:hover { color: var(--color-primary); }
.role-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 82px;
  height: 82px;
  margin-top: var(--space-lg);
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  color: var(--text-muted);
}
.role-title { display: flex; align-items: center; justify-content: center; gap: var(--space-sm); margin-top: var(--space-md); }
.role-title h2 { margin: 0; color: var(--text-main); font-size: 17px; }
.disabled-tag { padding: 2px 6px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-muted); font-size: 11px; }
.role-description { max-width: 260px; margin: var(--space-md) 0 var(--space-sm); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.65; }
.account-count { margin: 0; color: var(--text-secondary); font-size: var(--fs-12); }
.account-count strong { color: var(--color-danger); }
.permission-links { display: flex; align-items: center; gap: var(--space-md); margin-top: var(--space-sm); }
.permission-links button { padding: 0; border: 0; background: transparent; color: var(--color-primary); font-size: var(--fs-12); cursor: pointer; }
.permission-links .danger-link { color: var(--color-danger); }
.role-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-md); width: 100%; margin-top: auto; padding-top: var(--space-xl); }
.role-actions button {
  min-width: 112px;
  padding: 10px var(--space-lg);
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--bg-muted);
  color: var(--text-main);
  font-size: var(--fs-13);
  cursor: pointer;
}
.role-actions button:hover { background: var(--color-primary-soft); color: var(--color-primary); }
.custom-role-card { border-style: dashed; }
.custom-icon { color: var(--text-muted); }
.create-role-btn { margin-top: auto; min-width: 124px; }
.role-form { display: flex; flex-direction: column; gap: var(--space-lg); }
.role-form-row { display: flex; align-items: flex-start; gap: var(--space-lg); }
.role-form-label { flex-shrink: 0; width: 84px; padding-top: 8px; color: var(--text-main); font-size: var(--fs-13); }
.role-name-field { flex: 1; max-width: 420px; }
.perm-head { display: flex; align-items: center; gap: var(--space-sm); margin-bottom: var(--space-md); }
.perm-desc-row { display: flex; align-items: flex-start; gap: var(--space-sm); margin-bottom: var(--space-md); }
.perm-desc-row .perm-label { flex-shrink: 0; padding-top: 8px; width: 84px; }
.perm-label { color: var(--text-main); font-size: var(--fs-13); }
.perm-head strong { color: var(--text-main); font-size: var(--fs-13); }
.delete-role-link { margin-left: auto; padding: 0; border: 0; background: transparent; color: var(--color-danger); font-size: var(--fs-12); cursor: pointer; }
.delete-text { color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.employee-panel { display: flex; flex-direction: column; gap: var(--space-md); }
.employee-toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.employee-search { max-width: 320px; }
.employee-table-wrap { max-height: 420px; overflow: auto; border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.employee-table { width: 100%; border-collapse: collapse; font-size: var(--fs-13); }
.employee-table th { padding: 10px 12px; background: var(--bg-muted); color: var(--text-secondary); font-weight: 500; text-align: left; white-space: nowrap; }
.employee-table td { padding: 12px; border-top: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: top; }
.employee-table .col-check { width: 44px; }
.employee-table .col-index { width: 56px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.employee-name { color: var(--text-main); }
.eye-btn { margin-left: 4px; padding: 0; border: 0; background: transparent; color: var(--text-muted); vertical-align: middle; cursor: pointer; }
.employee-actions { display: grid; grid-template-columns: repeat(2, auto); gap: 6px 10px; }
.link-action { padding: 0; border: 0; background: transparent; color: var(--color-primary); font-size: var(--fs-12); cursor: pointer; }
.link-action.danger { color: var(--color-danger); }
.employee-footer { display: flex; align-items: center; gap: var(--space-md); padding-top: var(--space-xs); }
.employee-footer .form-check:first-child { margin-right: auto; }
.employee-footer .btn { height: 34px; padding: 0 14px; font-size: var(--fs-12); }
.employee-footer .btn:disabled { color: var(--text-disabled); cursor: not-allowed; }
.employee-empty { padding: 48px 0; color: var(--text-muted); text-align: center; }
.role-edit-tip { margin: 0 0 var(--space-md); color: var(--text-secondary); font-size: var(--fs-13); }
.role-edit-group { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-sm) var(--space-md); }
.role-tags { display: flex; flex-wrap: wrap; gap: 4px; }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
@media (max-width: 1100px) { .role-card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 680px) {
  .employee-tip { align-items: flex-start; flex-wrap: wrap; }
  .employee-tip p { flex-basis: calc(100% - 30px); }
  .employee-list-btn { margin-left: 26px; }
  .role-card-grid { grid-template-columns: 1fr; }
}
</style>
