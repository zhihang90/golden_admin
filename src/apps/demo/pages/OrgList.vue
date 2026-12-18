<template>
  <ListPage
    ref="listRef"
    title="组织管理"
    description="维护企业组织架构、部门负责人与数据归属"
    :fields="fields"
    :columns="columns"
    :request="request"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('部门')">导出 Excel</button>
      <button v-permission="'org:create'" class="btn btn-primary" @click="openCreate()">新增部门</button>
    </template>

    <template #cell-name="{ row }">
      <span class="tree-name" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span v-if="row.level > 1" class="tree-branch"></span>
        <span>{{ row.name }}</span>
      </span>
    </template>

    <template #cell-type="{ value }">
      <span class="tag" :class="value === '公司' ? 'tag-info' : 'tag-gray'">{{ value }}</span>
    </template>

    <template #cell-status="{ value }">
      <StatusTag :status="value" />
    </template>

    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button v-permission="'org:create'" class="btn btn-text" @click="openCreate(row)">新增子部门</button>
        <button v-permission="'org:edit'" class="btn btn-text" @click="openEdit(row)">编辑</button>
        <button v-permission="'org:delete'" class="btn btn-text danger" @click="openDelete(row)">删除</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增部门' : '编辑部门'"
    :confirm-loading="saving"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>组织名称</label>
        <input v-model="form.name" class="form-control" placeholder="请输入组织名称" />
        <p v-if="errors.name" class="fs-12 text-red">{{ errors.name }}</p>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>组织编码</label>
          <input v-model="form.code" class="form-control" placeholder="如 ASH-DEPT" />
          <p v-if="errors.code" class="fs-12 text-red">{{ errors.code }}</p>
        </div>
        <div class="form-item">
          <label class="form-label">组织类型</label>
          <ProSelect v-model="form.type" class="form-control">
            <option value="部门">部门</option>
            <option value="公司">公司</option>
          </ProSelect>
        </div>
      </div>

      <div class="form-item">
        <label class="form-label">上级组织</label>
        <ProSelect v-model="form.parentId" class="form-control">
          <option :value="0">无（作为顶级组织）</option>
          <option v-for="item in formParentOptions" :key="item.id" :value="item.id">{{ item.name }}</option>
        </ProSelect>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">负责人</label>
          <input v-model="form.leader" class="form-control" placeholder="请输入负责人姓名" />
        </div>
        <div class="form-item">
          <label class="form-label">排序</label>
          <input v-model.number="form.sort" type="number" min="1" class="form-control" />
        </div>
      </div>

      <div class="form-item">
        <label class="form-label">组织状态</label>
        <RadioGroup v-model="form.status" :options="['启用', '停用']" />
      </div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="deleteVisible"
    title="删除部门"
    :confirm-loading="deleting"
    @confirm="confirmDelete"
  >
    <p class="delete-text">
      确定删除部门 <strong>{{ deleteTarget?.name }}</strong> 吗？存在下级部门或成员时不可删除。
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
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const parentOptions = ref([])
const formParentOptions = computed(() =>
  parentOptions.value.filter((item) => item.id !== form.id)
)

const fields = [
  { key: 'kwName', label: '组织名称', placeholder: '请输入组织名称' },
  { key: 'kwCode', label: '编码', placeholder: '请输入组织编码' },
  { key: 'kwManager', label: '负责人', placeholder: '请输入负责人' },
  {
    key: 'type',
    label: '类型',
    type: 'select',
    options: [
      { label: '公司', value: '公司' },
      { label: '部门', value: '部门' },
    ],
  },
  {
    key: 'status',
    label: '组织状态',
    type: 'select',
    options: [
      { label: '启用', value: '启用' },
      { label: '停用', value: '停用' },
    ],
  },
]

const columns = [
  { key: 'name', label: '组织名称', minWidth: 220 },
  { key: 'code', label: '组织编码', width: 140 },
  { key: 'type', label: '类型', width: 90 },
  { key: 'parentName', label: '上级组织', minWidth: 160 },
  { key: 'leader', label: '负责人', width: 100 },
  { key: 'memberCount', label: '成员数', width: 80, align: 'right' },
  { key: 'sort', label: '排序', width: 70, align: 'center' },
  { key: 'status', label: '组织状态', width: 90 },
  { key: 'createdAt', label: '创建时间', width: 150, formatter: (value) => formatDateTime(value) },
  { key: 'actions', label: '操作', width: 230, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', kwManager = '', ...rest } = params
  const result = await mock.query('organizations', { page: 1, pageSize: 10000, ...rest })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName || lower(row.name).includes(lower(kwName))) &&
    (!kwCode || lower(row.code).includes(lower(kwCode))) &&
    (!kwManager || lower(row.leader).includes(lower(kwManager)))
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
  type: '部门',
  parentId: 0,
  leader: '',
  sort: 1,
  status: '启用',
})

const deleteVisible = ref(false)
const deleting = ref(false)
const deleteTarget = ref(null)

async function loadParentOptions() {
  const result = await mock.query('organizations', { page: 1, pageSize: 100 })
  parentOptions.value = result.list
}

function resetForm(row = null, parent = null) {
  form.id = row?.id || null
  form.name = row?.name || ''
  form.code = row?.code || ''
  form.type = row?.type || '部门'
  form.parentId = row ? row.parentId || 0 : parent?.id || 0
  form.leader = row?.leader === '-' ? '' : row?.leader || ''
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
  if (!form.name.trim()) errors.name = '请输入组织名称'
  if (!form.code.trim()) errors.code = '请输入组织编码'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const parent = parentOptions.value.find((item) => item.id === Number(form.parentId))
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      type: form.type,
      parentId: parent?.id || 0,
      parentName: parent?.name || '-',
      level: parent ? (parent.level || 1) + 1 : 1,
      leader: form.leader.trim() || '-',
      sort: Number(form.sort) || 1,
      status: form.status,
    }
    if (formMode.value === 'edit') {
      await mock.update('organizations', form.id, payload)
    } else {
      await mock.create('organizations', { memberCount: 0, ...payload })
    }
    formVisible.value = false
    await loadParentOptions()
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

function openDelete(row) {
  deleteTarget.value = row
  deleteVisible.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  const result = await mock.query('organizations', { page: 1, pageSize: 10000 })
  const hasChildren = result.list.some((item) => String(item.parentId) === String(deleteTarget.value.id))
  if (hasChildren || Number(deleteTarget.value.memberCount || 0) > 0) {
    deleteVisible.value = false
    showToast('该组织存在下级部门或成员，需先迁移成员、清空下级后再删除')
    return
  }
  deleting.value = true
  try {
    await mock.remove('organizations', deleteTarget.value.id)
    deleteVisible.value = false
    await loadParentOptions()
    listRef.value?.refresh()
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
.delete-text {
  font-size: var(--fs-13);
  line-height: 1.7;
  color: var(--text-secondary);
}
</style>
