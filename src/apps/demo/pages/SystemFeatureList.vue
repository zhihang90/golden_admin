<template>
  <ListPage
    ref="listRef"
    title="功能列表"
    description="已发布页面清单，路由与权限标识以菜单管理为准，只读不可编辑"
    :fields="fields"
    :columns="columns"
    :request="request"
    :page-size="20"
    empty-text="暂无页面"
  >
    <template #cell-name="{ row }">
      <div class="feature-name"><strong>{{ row.name }}</strong><span>{{ row.type }}</span></div>
    </template>
    <template #cell-path="{ value }"><span class="mono">{{ value || '-' }}</span></template>
    <template #cell-permission="{ value }">
      <span v-if="value" class="tag tag-info mono">{{ value }}</span>
      <span v-else class="text-muted">-</span>
    </template>
    <template #cell-status="{ value }"><StatusTag :status="value" /></template>
  </ListPage>
</template>

<script setup>
import { ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const fields = [
  { key: 'kwName', label: '页面名称', placeholder: '请输入页面名称' },
  { key: 'kwPath', label: '路由路径', placeholder: '请输入路由路径' },
  { key: 'kwPermission', label: '权限标识', placeholder: '请输入权限标识' },
  { key: 'status', label: '状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
]
const columns = [
  { key: 'name', label: '页面名称', minWidth: 160 },
  { key: 'parentName', label: '所属菜单', minWidth: 140 },
  { key: 'path', label: '路由路径', minWidth: 200 },
  { key: 'permission', label: '权限标识', minWidth: 170 },
  { key: 'status', label: '状态', width: 90 },
]

async function request(params) {
  const { page = 1, pageSize = 20, kwName = '', kwPath = '', kwPermission = '', ...filters } = params
  const result = await mock.query('menus', { page: 1, pageSize: 10000, sorter: { field: 'sort', order: 'asc' } })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list
    .filter((row) => row.type === '菜单')
    .filter((row) => {
      if (filters.status && row.status !== filters.status) return false
      if (kwName && !lower(row.name).includes(lower(kwName))) return false
      if (kwPath && !lower(row.path).includes(lower(kwPath))) return false
      if (kwPermission && !lower(row.permission).includes(lower(kwPermission))) return false
      return true
    })
  return paginateRows(rows, page, pageSize)
}
</script>

<style scoped>
.feature-name { display: flex; flex-direction: column; gap: 2px; }
.feature-name strong { font-size: var(--fs-13); }
.feature-name span { color: var(--text-muted); font-size: var(--fs-12); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
</style>
