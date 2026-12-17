<template>
  <PortalPage v-if="!config" :base-path="basePath" :embedded="embedded" />

  <div v-else class="role-workspace" :class="`role-${auth.state.role}`">
    <main class="workspace-main">
      <nav class="quick-links" aria-label="快捷入口">
        <span class="quick-label">快捷入口</span>
        <button v-for="item in config.quickLinks" :key="item.page" type="button" @click="openPage(item)">{{ item.label }}</button>
      </nav>

      <div v-if="errorMessage" class="workspace-error" role="alert">
        <span>{{ errorMessage }}</span>
        <button type="button" @click="loadData">重新加载</button>
      </div>

      <div class="workspace-body">
        <div class="workspace-main-col">
          <section class="overview-card">
            <div class="overview-section">
              <SectionHead title="核心指标" />
              <MetricStrip :items="metricViews" :columns="metricColumns" />
            </div>

            <div v-if="auth.state.role !== 'management'" class="overview-section">
              <TodoBoard
                :items="realtimeTodos"
                :summary="todoSummary"
                :loading="loading && !lastUpdated"
                :columns="todoColumns"
                @open="openPage"
              />
            </div>

            <div v-else class="overview-section">
              <EmployeeBacklog :items="backlogViews" />
            </div>
          </section>

          <BusinessAnalytics v-if="auth.state.role === 'management'" class="management-analytics" />

          <section v-if="!isOperationsWorkspace" class="workspace-section analysis-section">
        <SectionHead title="高频分析" tip="趋势和分布可下钻到对应业务页面">
          <div class="range-control">
            <button v-for="option in rangeOptions" :key="option.value" type="button" :class="{ active: rangeMode === option.value }" @click="rangeMode = option.value">{{ option.label }}</button>
          </div>
        </SectionHead>

        <div v-if="rangeMode === 'custom'" class="custom-range">
          <label>开始日期<input v-model="customStart" type="date" /></label>
          <label>结束日期<input v-model="customEnd" type="date" /></label>
        </div>

        <div class="analysis-grid">
          <section class="analysis-card">
            <div class="analysis-head">
              <div><h3>{{ config.trendTitle }}</h3><p>{{ config.trendCaption }}</p></div>
              <span>{{ config.trendValueLabel }}合计 <strong>{{ trendTotal }}</strong></span>
            </div>
            <div v-if="chart.rows.length" class="trend-chart">
              <svg :viewBox="`0 0 ${chart.width} ${chart.height}`" role="img" :aria-label="config.trendTitle">
                <defs>
                  <linearGradient id="roleTrendArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" class="area-start" />
                    <stop offset="100%" class="area-end" />
                  </linearGradient>
                </defs>
                <g v-for="line in chart.grid" :key="line.y">
                  <line class="grid-line" :x1="chart.padLeft" :x2="chart.width - chart.padRight" :y1="line.y" :y2="line.y" />
                  <text class="axis-value" :x="chart.padLeft - 8" :y="line.y + 4" text-anchor="end">{{ line.label }}</text>
                </g>
                <path :d="chart.areaPath" fill="url(#roleTrendArea)" />
                <polyline class="trend-line" :points="chart.points" />
                <g v-for="point in chart.pointsList" :key="`${point.x}-${point.y}`">
                  <circle class="trend-point" :cx="point.x" :cy="point.y" r="3.5" />
                </g>
                <g v-for="label in chart.labels" :key="label.text">
                  <text v-if="label.show" class="axis-label" :x="label.x" y="226" text-anchor="middle">{{ label.text }}</text>
                </g>
              </svg>
            </div>
            <div v-else class="analysis-empty">当前统计周期暂无数据</div>
          </section>

          <section class="analysis-card">
            <div class="analysis-head">
              <div><h3>{{ config.distributionTitle }}</h3><p>{{ config.distributionCaption }}</p></div>
            </div>
            <div v-if="distributionViews.length" class="distribution-list">
              <button v-for="item in distributionViews" :key="item.name" type="button" @click="openPage({ page: config.distributionPage })">
                <span class="distribution-head"><span>{{ item.name }}</span><strong>{{ item.displayValue }}</strong></span>
                <span class="distribution-track"><span :style="{ width: `${item.percent}%` }"></span></span>
              </button>
            </div>
            <div v-else class="analysis-empty">暂无分布数据</div>
          </section>
        </div>
          </section>

          <OperationsCharts v-if="isOperationsWorkspace" :data="data" />
        </div>

        <aside class="workspace-rail">
          <SiteMessagePanel />
        </aside>
      </div>
    </main>
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PortalPage from '../../../framework/layout/PortalPage.vue'
import BusinessAnalytics from '../../../framework/layout/BusinessAnalytics.vue'
import OperationsCharts from '../workspace/OperationsCharts.vue'
import MetricStrip from '../workspace/MetricStrip.vue'
import TodoBoard from '../workspace/TodoBoard.vue'
import EmployeeBacklog from '../workspace/EmployeeBacklog.vue'
import SectionHead from '../workspace/SectionHead.vue'
import SiteMessagePanel from '../workspace/SiteMessagePanel.vue'
import { useAuth } from '../../../framework/permission/auth.js'
import { formatMoney } from '../../../framework/utils/money.js'
import { mock } from '../mock.js'
import { ROLE_WORKSPACES, WORKSPACE_DATASETS } from '../workbench.js'

const props = defineProps({
  basePath: { type: String, required: true },
  embedded: { type: Boolean, default: true },
})

const router = useRouter()
const auth = useAuth()
const data = reactive({})
const loading = ref(true)
const errorMessage = ref('')
const lastUpdated = ref('')
const rangeMode = ref('week')
const customStart = ref('')
const customEnd = ref('')
const rangeOptions = [
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '自定义', value: 'custom' },
]

const config = computed(() => {
  if (auth.state.role === 'super_admin') return ROLE_WORKSPACES.operations
  return ROLE_WORKSPACES[auth.state.role] || null
})
const isOperationsWorkspace = computed(() => ['operations', 'super_admin'].includes(auth.state.role))

function selectedRows(item) {
  if (!config.value) return []
  try {
    return item.select(data) || []
  } catch {
    return []
  }
}

function waitHours(row, field) {
  const time = new Date(row?.[field] || '').getTime()
  if (!Number.isFinite(time)) return 0
  return Math.max(0, (Date.now() - time) / 3600000)
}

function waitingText(rows, field) {
  if (!rows.length) return '—'
  const hours = Math.max(...rows.map((row) => waitHours(row, field)))
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} 分钟`
  if (hours < 24) return `${hours.toFixed(1)} 小时`
  return `${(hours / 24).toFixed(1)} 天`
}

function decorateTodo(item) {
  const count = selectedRows(item).length
  return {
    ...item,
    count,
    countText: loading.value && !lastUpdated.value ? '—' : String(count),
  }
}

const todoViews = computed(() => config.value ? config.value.todos.map(decorateTodo) : [])
const realtimeTodos = todoViews
const totalCount = computed(() => todoViews.value.reduce((total, item) => total + item.count, 0))

const metricViews = computed(() => {
  if (!config.value) return []
  return config.value.metrics.map((item) => {
    let value = loading.value && !lastUpdated.value ? '—' : item.value(data)
    if (value !== '—') {
      value = item.format === 'money' ? formatMoney(value) : Number(value).toLocaleString('zh-CN')
    }
    return { ...item, value }
  })
})

const backlogViews = computed(() => {
  if (!config.value?.roleBacklog) return []
  return config.value.roleBacklog(data).map((item) => ({
    label: item.label,
    count: loading.value && !lastUpdated.value ? '—' : item.rows.length,
    overdue: item.rows.filter((row) => waitHours(row, item.dateField) >= 24).length,
    waitingText: waitingText(item.rows, item.dateField),
  }))
})

const todoSummary = computed(() => ({
  total: loading.value && !lastUpdated.value ? '—' : totalCount.value,
}))

const metricColumns = computed(() => {
  const count = metricViews.value.length
  if (count <= 3) return Math.max(1, count)
  if (count === 4) return 4
  return 3
})

const todoColumns = computed(() => {
  const count = realtimeTodos.value.length
  return count <= 5 ? Math.max(1, count) : 3
})

function inSelectedRange(row) {
  const date = String(row.date || '').slice(0, 10)
  if (!date) return false
  if (rangeMode.value === 'custom') {
    return (!customStart.value || date >= customStart.value) && (!customEnd.value || date <= customEnd.value)
  }
  const now = new Date()
  if (rangeMode.value === 'month') {
    return date.slice(0, 7) === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  }
  const start = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10)
  return date >= start && date <= now.toISOString().slice(0, 10)
}

const trendRows = computed(() => {
  if (!config.value) return []
  return config.value.trend(data).filter(inSelectedRange).sort((a, b) => a.date.localeCompare(b.date))
})

function compactValue(value, unit) {
  const number = Number(value || 0)
  if (unit === '元') {
    if (Math.abs(number) >= 10000) return `${(number / 10000).toFixed(1)}万`
    return formatMoney(number)
  }
  return number.toLocaleString('zh-CN')
}

const trendTotal = computed(() => {
  const total = trendRows.value.reduce((sum, row) => sum + Number(row.value || 0), 0)
  return `${compactValue(total, config.value?.trendUnit)} ${config.value?.trendUnit || ''}`
})

const chart = computed(() => {
  const rows = trendRows.value
  const width = 720
  const height = 240
  const padLeft = 58
  const padRight = 18
  const padTop = 18
  const innerWidth = width - padLeft - padRight
  const innerHeight = 176
  const maxValue = Math.max(...rows.map((row) => Number(row.value || 0)), 1)
  const xAt = (index) => padLeft + (rows.length <= 1 ? innerWidth / 2 : (index / (rows.length - 1)) * innerWidth)
  const yAt = (value) => padTop + innerHeight - (Number(value || 0) / maxValue) * innerHeight
  const pointsList = rows.map((row, index) => ({ x: xAt(index), y: yAt(row.value) }))
  const points = pointsList.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')
  const areaPath = rows.length
    ? `M ${xAt(0).toFixed(1)} ${padTop + innerHeight} L ${pointsList.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' L ')} L ${xAt(rows.length - 1).toFixed(1)} ${padTop + innerHeight} Z`
    : ''
  const grid = [1, 0.75, 0.5, 0.25, 0].map((ratio) => ({
    y: padTop + innerHeight * (1 - ratio),
    label: compactValue(maxValue * ratio, config.value?.trendUnit),
  }))
  const step = Math.max(1, Math.ceil(rows.length / 6))
  const labels = rows.map((row, index) => ({
    x: xAt(index), text: row.date.slice(5), show: index % step === 0 || index === rows.length - 1,
  }))
  return { rows, width, height, padLeft, padRight, points, pointsList, areaPath, grid, labels }
})

const distributionViews = computed(() => {
  if (!config.value) return []
  const list = config.value.distribution(data) || []
  const max = Math.max(...list.map((item) => Number(item.value || 0)), 1)
  return list.map((item) => ({
    ...item,
    percent: Math.max(3, Math.round((Number(item.value || 0) / max) * 100)),
    displayValue: `${compactValue(item.value, config.value.distributionUnit)} ${config.value.distributionUnit}`,
  }))
})

function openPage(item) {
  if (!item?.page) return
  router.push({ path: `${props.basePath}/${item.page}`, query: item.query || {} })
}

async function loadData() {
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await Promise.all(WORKSPACE_DATASETS.map(async (name) => {
      const response = await mock.query(name, { page: 1, pageSize: 10000 })
      return [name, response.list]
    }))
    result.forEach(([name, list]) => { data[name] = list })
    lastUpdated.value = new Date().toISOString()
  } catch (error) {
    console.error('[RoleWorkspace] 数据加载失败', error)
    errorMessage.value = lastUpdated.value ? '部分数据刷新失败，当前仍显示上次成功加载的数据。' : '工作台数据加载失败，请重新加载。'
  } finally {
    loading.value = false
  }
}

watch(() => auth.state.role, () => {
  if (config.value) loadData()
})

let firstActivation = true
onMounted(() => { if (config.value) loadData() })
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  if (config.value) loadData()
})
</script>

<style scoped>
.role-workspace {
  min-height: 100%;
  height: 100%;
  overflow-y: auto;
  background: var(--bg-page);
  --role-accent: var(--color-primary);
}
.role-finance { --role-accent: var(--color-success); }
.role-risk { --role-accent: var(--color-warning); }
.role-store { --role-accent: var(--color-info); }
.role-warehouse { --role-accent: var(--color-success); }
.role-management { --role-accent: var(--color-primary); }
.workspace-main {
  max-width: 1240px;
  margin: 0 auto;
  padding: var(--space-xl) var(--space-xl) 48px;
}
.quick-links {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex-wrap: wrap;
  margin-top: 0;
}
.quick-label {
  margin-right: var(--space-xs);
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.quick-links button {
  padding: 7px 13px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-full);
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: var(--fs-12);
  cursor: pointer;
}
.quick-links button:hover {
  border-color: var(--role-accent);
  color: var(--role-accent);
}
.workspace-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  margin-top: var(--space-md);
  padding: var(--space-md) var(--space-lg);
  border-radius: var(--radius-md);
  background: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: var(--fs-13);
}
.workspace-error button {
  border: 0;
  background: transparent;
  color: inherit;
  text-decoration: underline;
  cursor: pointer;
}
.workspace-section {
  margin-top: var(--space-xl);
}
.workspace-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: var(--space-lg);
  align-items: start;
  margin-top: var(--space-lg);
}
.workspace-main-col {
  min-width: 0;
  container-type: inline-size;
}
.workspace-rail {
  min-width: 0;
}
.management-analytics {
  margin-top: var(--space-xl);
}
.overview-card {
  padding: var(--space-xl);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.overview-section + .overview-section {
  margin-top: var(--space-lg);
  padding-top: var(--space-lg);
  border-top: 1px solid var(--border-light);
}
.overview-card .workspace-section {
  margin-top: 0;
}
.range-control {
  display: flex;
  padding: 2px;
  border-radius: var(--radius-md);
  background: var(--bg-muted);
}
.range-control button {
  height: 30px;
  padding: 0 var(--space-md);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--fs-12);
  cursor: pointer;
}
.range-control button.active {
  background: var(--bg-card);
  color: var(--role-accent);
  box-shadow: var(--shadow-sm);
}
.custom-range {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-md);
  margin-bottom: var(--space-md);
}
.custom-range label {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.custom-range input {
  height: 32px;
  padding: 0 var(--space-sm);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  background: var(--bg-card);
  color: var(--text-main);
}
.analysis-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr);
  gap: var(--space-md);
}
.analysis-card {
  min-width: 0;
  padding: var(--space-lg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.analysis-head {
  display: flex;
  justify-content: space-between;
  gap: var(--space-md);
  margin-bottom: var(--space-lg);
}
.analysis-head h3 { margin: 0; color: var(--text-main); font-size: var(--fs-14); }
.analysis-head p { margin: var(--space-xs) 0 0; color: var(--text-muted); font-size: var(--fs-12); }
.analysis-head > span { flex-shrink: 0; color: var(--text-muted); font-size: var(--fs-12); }
.analysis-head > span strong { color: var(--role-accent); }
.trend-chart { width: 100%; overflow-x: auto; }
.trend-chart svg { display: block; width: 100%; min-width: 500px; }
.grid-line { stroke: var(--border-light); stroke-width: 1; stroke-dasharray: 4 4; }
.axis-value, .axis-label { fill: var(--text-muted); font-family: var(--font-base); font-size: 11px; }
.trend-line { fill: none; stroke: var(--role-accent); stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
.trend-point { fill: var(--bg-card); stroke: var(--role-accent); stroke-width: 2; }
.area-start { stop-color: var(--role-accent); stop-opacity: 0.18; }
.area-end { stop-color: var(--role-accent); stop-opacity: 0.01; }
.analysis-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 210px;
  color: var(--text-muted);
  font-size: var(--fs-13);
}
.distribution-list { display: flex; flex-direction: column; gap: var(--space-md); }
.distribution-list button {
  display: block;
  width: 100%;
  padding: var(--space-xs) 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.distribution-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  margin-bottom: var(--space-xs);
  color: var(--text-secondary);
  font-size: var(--fs-12);
}
.distribution-head > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.distribution-head strong { flex-shrink: 0; color: var(--text-main); font-variant-numeric: tabular-nums; }
.distribution-track {
  display: block;
  height: 8px;
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
}
.distribution-track > span {
  display: block;
  height: 100%;
  border-radius: var(--radius-full);
  background: var(--role-accent);
}

@container (max-width: 820px) {
  .analysis-grid { grid-template-columns: 1fr; }
}
@media (max-width: 1180px) {
  .workspace-body { display: flex; flex-direction: column; align-items: stretch; gap: var(--space-lg); }
  .workspace-main-col { display: contents; }
  .workspace-main-col > * { order: 3; margin-top: 0; }
  .workspace-main-col > .overview-card { order: 1; }
  .workspace-rail { order: 2; }
  .analysis-grid { grid-template-columns: 1fr; }
}
@media (max-width: 760px) {
  .workspace-main { padding: var(--space-lg) var(--space-md) 32px; }
  .custom-range { justify-content: flex-start; flex-wrap: wrap; }
}
</style>
