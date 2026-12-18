<template>
  <div>
    <div class="tabs-bar status-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tabs-item"
        :class="{ active: activeTab === tab.value }"
        type="button"
        @click="changeTab(tab.value)"
      >
        {{ tab.label }}<span class="tab-count">{{ counts[tab.value] || 0 }}</span>
      </button>
    </div>

    <ListPage
      ref="listRef"
      :title="title"
      :description="description"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      :empty-text="emptyText"
    >
      <template #actions>
        <button class="btn" type="button" @click="exportExcel('操作日志')">导出 Excel</button>
      </template>
      <template #toolbar>
        <div class="summary-line">
          <span>日志记录 <strong>{{ summary.total }}</strong> 条</span>
          <span>失败操作 <strong class="text-red">{{ summary.failed }}</strong> 条</span>
          <span>涉及模块 <strong>{{ summary.modules }}</strong> 个</span>
        </div>
      </template>
      <template #cell-time="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-operator="{ row }">
        <div class="id-cell"><strong>{{ row.operator }}</strong><span>{{ row.role }}</span></div>
      </template>
      <template #cell-module="{ value }"><span class="module-chip">{{ value }}</span></template>
      <template #cell-target="{ value }">
        <span class="target-text" :title="value">{{ value }}</span>
      </template>
      <template #cell-result="{ value }"><StatusTag :status="value" /></template>
      <template #cell-ip="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-actions="{ row }">
        <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" :title="`${title}详情`" width="640px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="hero-main">
            <strong>{{ detail.action }}</strong>
            <span>{{ detail.module }} · {{ formatDateTime(detail.time) }}</span>
          </div>
          <StatusTag :status="detail.result" />
        </div>
        <section class="detail-section">
          <h3>操作信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">操作人</span><span class="desc-value">{{ detail.operator }}</span></div>
            <div class="desc-item"><span class="desc-label">角色</span><span class="desc-value">{{ detail.role }}</span></div>
            <div class="desc-item"><span class="desc-label">所属模块</span><span class="desc-value">{{ detail.module }}</span></div>
            <div class="desc-item"><span class="desc-label">操作时间</span><span class="desc-value">{{ formatDateTime(detail.time) }}</span></div>
            <div class="desc-item"><span class="desc-label">来源 IP</span><span class="desc-value mono">{{ detail.ip }}</span></div>
            <div class="desc-item"><span class="desc-label">执行结果</span><span class="desc-value">{{ detail.result }}</span></div>
          </div>
        </section>
        <section class="detail-section">
          <h3>操作对象</h3>
          <div class="notice-box">{{ detail.target }}</div>
        </section>
        <section v-if="detail.beforeValue || detail.afterValue" class="detail-section">
          <h3>变更对比</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">变更前</span><span class="desc-value">{{ detail.beforeValue || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">变更后</span><span class="desc-value">{{ detail.afterValue || '-' }}</span></div>
          </div>
        </section>
        <section class="detail-section">
          <h3>说明</h3>
          <div class="notice-box" :class="{ danger: detail.result === '失败' }">{{ detail.detail }}</div>
        </section>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { onActivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../page-templates/ListPage.vue'
import ProModal from './ProModal.vue'
import StatusTag from './StatusTag.vue'
import { formatDateTime } from '../utils/datetime.js'
import { mock, paginateRows } from '../../apps/demo/mock.js'
import { exportExcel } from '../utils/export.js'

defineProps({
  title: { type: String, default: '操作日志' },
  description: { type: String, default: '记录管理端写操作的时间、操作人、对象与结果' },
  emptyText: { type: String, default: '暂无操作日志' },
})

const listRef = ref(null)
const modules = ['商品与定价', '交易中心', '客户管理', '资金与财务', '运营中心', '风控中心', '系统管理']
const tabs = [
  { label: '全部', value: '全部' },
  { label: '成功', value: '成功' },
  { label: '失败', value: '失败' },
]
const activeTab = ref('全部')
const counts = reactive({ 全部: 0, 成功: 0, 失败: 0 })
const summary = reactive({ total: 0, failed: 0, modules: 0 })

const fields = [
  { key: 'keyword', label: '关键词', placeholder: '操作人 / 对象编号 / 动作' },
  { key: 'module', label: '所属模块', type: 'select', options: modules.map((value) => ({ label: value, value })) },
  { key: 'time', label: '操作时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'time', label: '操作时间', width: 160 },
  { key: 'operator', label: '操作人', width: 150 },
  { key: 'module', label: '模块', width: 110 },
  { key: 'action', label: '动作', width: 130 },
  { key: 'target', label: '对象', minWidth: 230 },
  { key: 'result', label: '结果', width: 90 },
  { key: 'ip', label: '来源 IP', width: 130 },
  { key: 'actions', label: '操作', width: 90, align: 'right' },
]

function dateOnly(value) {
  return String(value || '').slice(0, 10)
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = dateOnly(value)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('riskAuditLogs', { page: 1, pageSize: 10000 })
  counts.全部 = result.list.length
  counts.成功 = result.list.filter((row) => row.result === '成功').length
  counts.失败 = result.list.filter((row) => row.result === '失败').length
  summary.total = counts.全部
  summary.failed = counts.失败
  summary.modules = new Set(result.list.map((row) => row.module)).size

  const keyword = String(filters.keyword || '').trim().toLowerCase()
  const rows = result.list
    .filter((row) => {
      if (activeTab.value !== '全部' && row.result !== activeTab.value) return false
      if (filters.module && row.module !== filters.module) return false
      if (keyword && !`${row.operator} ${row.target} ${row.action} ${row.ip}`.toLowerCase().includes(keyword)) return false
      if (!inDateRange(row.time, filters.time)) return false
      return true
    })
    .sort((a, b) => String(b.time).localeCompare(String(a.time)))
  return paginateRows(rows, page, pageSize)
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  await listRef.value?.search({})
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = { ...row }
  detailVisible.value = true
}

onMounted(() => listRef.value?.refresh())
onActivated(() => listRef.value?.refresh())
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.summary-line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.summary-line strong { color: var(--text-main); font-variant-numeric: tabular-nums; }
.summary-line strong.text-red { color: var(--color-danger); }
.id-cell { display: flex; flex-direction: column; gap: 2px; }
.id-cell strong { font-size: var(--fs-13); }
.id-cell span { color: var(--text-muted); font-size: var(--fs-12); }
.module-chip { display: inline-flex; align-items: center; height: 22px; padding: 0 var(--space-sm); border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-12); }
.target-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-secondary); font-size: var(--fs-13); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.detail-hero { display: flex; align-items: center; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-lighter); }
.hero-main { display: flex; flex-direction: column; gap: var(--space-xs); }
.hero-main strong { font-size: var(--fs-16); }
.hero-main span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section { padding-top: var(--space-lg); border-top: 1px solid var(--border-lighter); }
.detail-section:first-of-type { padding-top: 0; border-top: 0; }
.detail-section h3 { margin: 0 0 var(--space-md); font-size: var(--fs-14); }
.desc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md) var(--space-lg); }
.desc-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.desc-label { flex: 0 0 auto; color: var(--text-muted); font-size: var(--fs-12); }
.desc-value { flex: 0 0 auto; font-size: var(--fs-13); word-break: break-all; }
.desc-value.mono { font-family: var(--font-mono); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; word-break: break-all; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
</style>
