<template>
  <div class="portal" :class="{ 'is-embedded': embedded }">
    <main class="portal-main">
      <header class="portal-header">
        <div class="header-text">
          <h1>首页</h1>
          <span class="today-chip">今天 · {{ todayText }}</span>
        </div>
        <div class="header-side">
          <div class="range-tabs">
            <button v-for="item in rangeOptions" :key="item.value" :class="{ active: range === item.value }" type="button" @click="changeRange(item.value)">
              {{ item.label }}
            </button>
          </div>
          <span class="update-time">{{ updatedText }}</span>
          <button class="refresh-btn" type="button" :disabled="loading" @click="refreshAll">
            <span class="refresh-icon" :class="{ spinning: loading }">↻</span>
            {{ loading ? '统计中' : '刷新' }}
          </button>
        </div>
      </header>

      <section class="metric-row">
        <MetricCard
          v-for="item in metrics"
          :key="item.label"
          :label="item.label"
          :value="item.value"
          :unit="item.unit"
          :trend="item.trend"
          hint="较上一周期"
        />
      </section>

      <section class="summary-band">
        <div class="summary-main">
          <span class="summary-label">待办总数</span>
          <strong class="summary-value">{{ totalText }}</strong>
          <span class="summary-unit">项</span>
        </div>
      </section>

      <div class="todo-groups">
        <div v-if="visibleItems.length" class="card-grid">
          <button
            v-for="item in visibleItems"
            :key="item.key"
            class="todo-card"
            :class="`domain-${item.domain}`"
            type="button"
            @click="openItem(item)"
          >
            <strong class="card-count" :class="{ 'is-zero': !loading && counts[item.key] === 0 }">
              {{ countText(counts[item.key]) }}
            </strong>
            <span class="card-label">{{ item.label }}</span>
          </button>
        </div>

        <div v-else class="portal-empty">
          <strong>暂无可处理事项</strong>
          <span>当前账号没有可见的待办项，或所有业务数据为空。</span>
        </div>
      </div>

      <div class="dashboard-grid">
        <section class="card trend-card">
          <div class="card-head">
            <div>
              <span class="card-title">销售趋势</span>
              <span class="card-caption">按日汇总，单位万元</span>
            </div>
            <div class="legend">
              <span><i class="dot sale"></i>销售金额</span>
            </div>
          </div>
          <div class="card-body">
            <div class="chart-wrap">
              <svg :viewBox="`0 0 ${chart.width} ${chart.height}`" role="img" aria-label="销售金额趋势图">
                <defs>
                  <linearGradient id="saleArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" class="area-start" />
                    <stop offset="100%" class="area-end" />
                  </linearGradient>
                </defs>
                <g v-for="line in chart.grid" :key="line.y">
                  <line class="grid-line" :x1="chart.padLeft" :x2="chart.width - chart.padRight" :y1="line.y" :y2="line.y" />
                  <text class="axis-value" :x="chart.padLeft - 8" :y="line.y + 4" text-anchor="end">{{ line.label }}</text>
                </g>
                <path :d="chart.areaPath" fill="url(#saleArea)" />
                <polyline class="line-sale" :points="chart.salePoints" />
                <g v-for="label in chart.labels" :key="label.text">
                  <text v-if="label.show" class="axis-label" :x="label.x" y="252" text-anchor="middle">{{ label.text }}</text>
                </g>
              </svg>
            </div>
          </div>
        </section>

        <aside class="card rank-card">
          <div class="card-head">
            <span class="card-title">热销商品 Top 5</span>
            <span class="card-caption">按实付金额</span>
          </div>
          <div class="card-body rank-body">
            <div v-for="(item, index) in topProducts" :key="item.name" class="rank-item">
              <span class="rank-no" :class="{ top: index < 3 }">{{ index + 1 }}</span>
              <div class="rank-info">
                <strong>{{ item.name }}</strong>
                <span>{{ item.quantity }} 件 · {{ item.orders }} 单</span>
              </div>
              <strong class="rank-amount">¥{{ money(item.amount) }}</strong>
            </div>
            <div v-if="!topProducts.length" class="rank-empty">暂无成交商品</div>
          </div>
        </aside>
      </div>

      <div class="dist-grid">
        <section class="card dist-card">
          <div class="card-head">
            <span class="card-title">支付渠道结构</span>
            <span class="card-caption">净销售额占比</span>
          </div>
          <div class="card-body">
            <div v-for="item in channelDist" :key="item.channel" class="bar-row">
              <div class="bar-head"><span>{{ item.channel }}</span><strong>¥{{ money(item.amount) }}</strong></div>
              <div class="bar-track"><span class="bar-fill" :style="{ width: `${item.percent}%` }"></span></div>
              <span class="bar-percent">{{ item.percent }}%</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>

<script setup>
/**
 * 首页：先回答「今天做了什么、有多少待办、分别在哪里」。
 * 结构固定为三块：页头 → 经营指标 → 待办总览与待办卡片（单行横向滚动）。
 * 待办卡片不设分组标题，业务域靠「顶部色带 + 数值同色」与排列顺序区分。
 * 销售趋势、热销商品、支付渠道等周期分析已并入本页；
 * 运营报表仅保留销售报表、销售对账与退款流水。
 */
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../permission/auth.js'
import { showToast } from '../utils/toast.js'
import MetricCard from '../components/MetricCard.vue'
import { formatMoney as money } from '../utils/money.js'
import { mock } from '../../apps/demo/mock.js'

const props = defineProps({
  nav: { type: Object, required: true },
  basePath: { type: String, required: true },
  embedded: { type: Boolean, default: true },
})

const TODO_GROUPS = [
  {
    key: 'trade',
    label: '交易与履约',
    items: [
      { key: 'delivery', label: '待发货订单', dataset: 'salesOrders', status: '待发货', page: 'delivery-pending', permission: 'logistics:view' },
      { key: 'aftersale', label: '待审核售后', dataset: 'afterSales', status: '待审核', page: 'sale-aftersale', permission: 'trade:view' },
    ],
  },
  {
    key: 'finance',
    label: '财务结算',
    items: [
      { key: 'saleReconcilePending', label: '待对账销售单', dataset: 'saleReconciles', status: '待对账', page: 'finance-sale-reconcile', permission: 'finance:view' },
      { key: 'saleReconcileDiff', label: '销售对账差异', dataset: 'saleReconciles', status: '有差异', page: 'finance-sale-reconcile', permission: 'finance:view' },
      { key: 'refund', label: '待处理退款', dataset: 'refundFlows', status: '待处理', page: 'finance-refund', permission: 'finance:view' },
    ],
  },
  {
    key: 'risk',
    label: '风控与会员',
    items: [
      { key: 'riskOrder', label: '待处理风控订单', dataset: 'riskOrders', status: '待处理', page: 'risk-order', permission: 'risk:view' },
      { key: 'memberVerify', label: '认证中会员', dataset: 'memberVerifyRecords', status: '认证中', page: 'member-verify', permission: 'member:view' },
    ],
  },
]

const router = useRouter()
const { hasPermission } = useAuth()

const counts = reactive({})
const loading = ref(true)
const updatedAt = ref('')
const rangeOptions = [
  { label: '近 7 天', value: 7 },
  { label: '近 30 天', value: 30 },
]
const range = ref(30)
const daily = ref([])
const saleDaily = ref([])
const saleOrders = ref([])

const todayText = computed(() => {
  const now = new Date()
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()]
  return `${now.getMonth() + 1}月${now.getDate()}日 ${weekday}`
})

const visibleGroups = computed(() =>
  TODO_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasPermission(item.permission)),
    }))
    .filter((group) => group.items.length)
)

// 扁平化为单一网格，仍按原业务域顺序排列（交易与履约 → 财务结算 → 风控与会员），
// 并把业务域 key 带在每张卡上，用于着色
const visibleItems = computed(() =>
  visibleGroups.value.flatMap((group) => group.items.map((item) => ({ ...item, domain: group.key })))
)

function formatClock() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `更新于 ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}
const updatedText = computed(() => updatedAt.value || '正在统计数据')

function sumRows(rows, key) {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0)
}

function calcTrend(current, previous) {
  if (!previous) return null
  return Number((((current - previous) / previous) * 100).toFixed(1))
}

const rangeRows = computed(() => daily.value.slice(-range.value))
const prevRows = computed(() => daily.value.slice(-range.value * 2, -range.value))

const metrics = computed(() => {
  const rows = rangeRows.value
  const previous = prevRows.value
  const sale = sumRows(rows, 'saleAmount')
  const orders = sumRows(rows, 'saleOrders')
  const profit = sumRows(rows, 'grossProfit')
  return [
    { label: '销售金额', value: (sale / 10000).toFixed(1), unit: '万元', trend: calcTrend(sale, sumRows(previous, 'saleAmount')) },
    { label: '订单总量', value: orders.toLocaleString('zh-CN'), unit: '笔', trend: calcTrend(orders, sumRows(previous, 'saleOrders')) },
    { label: '毛利额', value: (profit / 10000).toFixed(1), unit: '万元', trend: calcTrend(profit, sumRows(previous, 'grossProfit')) },
  ]
})

const chart = computed(() => {
  const rows = rangeRows.value
  const width = 760
  const height = 260
  const padLeft = 58
  const padRight = 18
  const padTop = 16
  const padBottom = 32
  const innerWidth = width - padLeft - padRight
  const innerHeight = height - padTop - padBottom
  const maxValue = Math.max(...rows.map((row) => row.saleAmount), 1)
  const xAt = (index) => padLeft + (rows.length <= 1 ? innerWidth / 2 : (index / (rows.length - 1)) * innerWidth)
  const yAt = (value) => padTop + innerHeight - (value / maxValue) * innerHeight
  const toPoints = (key) => rows.map((row, index) => `${xAt(index).toFixed(1)},${yAt(row[key]).toFixed(1)}`).join(' ')
  const areaPath = rows.length
    ? `M ${xAt(0).toFixed(1)} ${(padTop + innerHeight).toFixed(1)} L ${rows.map((row, index) => `${xAt(index).toFixed(1)} ${yAt(row.saleAmount).toFixed(1)}`).join(' L ')} L ${xAt(rows.length - 1).toFixed(1)} ${(padTop + innerHeight).toFixed(1)} Z`
    : ''
  const grid = [1, 0.75, 0.5, 0.25, 0].map((ratio) => ({
    y: padTop + innerHeight * (1 - ratio),
    label: `${((maxValue * ratio) / 10000).toFixed(0)}万`,
  }))
  const step = Math.max(1, Math.ceil(rows.length / 6))
  const labels = rows.map((row, index) => ({
    x: xAt(index),
    text: row.date.slice(5),
    show: index % step === 0 || index === rows.length - 1,
  }))
  return { width, height, padLeft, padRight, salePoints: toPoints('saleAmount'), areaPath, grid, labels }
})

const rangeDates = computed(() => new Set(rangeRows.value.map((row) => row.date)))

function distribute(rows, key, labelKey) {
  const totals = new Map()
  rows.forEach((row) => {
    if (!rangeDates.value.has(row.date)) return
    totals.set(row[labelKey], (totals.get(row[labelKey]) || 0) + Number(row[key] || 0))
  })
  const list = Array.from(totals, ([label, amount]) => ({ label, amount }))
  const total = list.reduce((acc, item) => acc + item.amount, 0) || 1
  return list
    .sort((a, b) => b.amount - a.amount)
    .map((item) => ({ [labelKey]: item.label, amount: Math.round(item.amount), percent: Number(((item.amount / total) * 100).toFixed(1)) }))
}

const channelDist = computed(() => distribute(saleDaily.value, 'netAmount', 'channel'))

const topProducts = computed(() => {
  const map = new Map()
  saleOrders.value
    .filter((order) => order.paidAt && order.status !== '已取消')
    .forEach((order) => {
      ;(order.items || []).forEach((item) => {
        const current = map.get(item.productName) || { name: item.productName, quantity: 0, amount: 0, orders: 0 }
        current.quantity += Number(item.quantity || 0)
        current.amount += Number(item.price || 0) * Number(item.quantity || 0)
        current.orders += 1
        map.set(item.productName, current)
      })
    })
  return Array.from(map.values()).sort((a, b) => b.amount - a.amount).slice(0, 5)
})

function changeRange(value) {
  if (range.value === value) return
  range.value = value
}

function countText(value) {
  if (loading.value) return '—'
  if (value === null || value === undefined) return '—'
  return String(value)
}

const totalText = computed(() => {
  if (loading.value) return '—'
  let sum = 0
  for (const group of visibleGroups.value) {
    for (const item of group.items) {
      const value = counts[item.key]
      if (value === null || value === undefined) return '—'
      sum += value
    }
  }
  return String(sum)
})

async function loadData() {
  try {
    const [dailyRes, saleRes, orderRes] = await Promise.all([
      mock.query('dashboardDaily', { page: 1, pageSize: 10000 }),
      mock.query('saleReportDaily', { page: 1, pageSize: 10000 }),
      mock.query('salesOrders', { page: 1, pageSize: 10000 }),
    ])
    daily.value = [...dailyRes.list].sort((a, b) => a.date.localeCompare(b.date))
    saleDaily.value = saleRes.list
    saleOrders.value = orderRes.list
  } catch (error) {
    console.error('[Home] 经营数据加载失败', error)
  }
}

async function loadCounts(manual = false) {
  const items = visibleGroups.value.flatMap((group) => group.items)
  if (!items.length) {
    loading.value = false
    updatedAt.value = formatClock()
    return
  }
  loading.value = true
  const datasets = new Set(items.map((item) => item.dataset))
  const tables = {}
  await Promise.all([...datasets].map(async (name) => {
    try {
      const result = await mock.query(name, { page: 1, pageSize: 10000 })
      tables[name] = result.list
    } catch (error) {
      console.error('[Workspace] 待办数量加载失败', name, error)
      tables[name] = null
    }
  }))
  for (const item of items) {
    const rows = tables[item.dataset]
    counts[item.key] = rows
      ? rows.filter((row) => row.status === item.status).length
      : null
  }
  loading.value = false
  updatedAt.value = formatClock()
  if (manual) showToast('待办数量已刷新')
}

function openItem(item) {
  router.push({
    path: `${props.basePath}/${item.page}`,
    query: item.status ? { status: item.status } : {},
  })
}

function refreshAll() {
  loadData()
  loadCounts(true)
}

let firstActivation = true
onMounted(() => {
  loadData()
  loadCounts()
})
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  loadData()
  loadCounts()
})
</script>

<style scoped>
.portal {
  background: var(--bg-page);
  min-height: 100%;
}
.portal.is-embedded {
  height: 100%;
  overflow-y: auto;
}
.portal-main {
  max-width: 1080px;
  margin: 0 auto;
  padding: var(--space-xl) var(--space-xl) 48px;
}
.portal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-lg);
  flex-wrap: wrap;
}
.header-text {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  flex-wrap: wrap;
}
.header-text h1 {
  margin: 0;
  font-size: var(--fs-24);
  font-weight: 600;
  color: var(--text-main);
}
.today-chip {
  padding: 3px var(--space-sm);
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: var(--fs-12);
  font-variant-numeric: tabular-nums;
}
.header-side {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}
.update-time {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  height: 30px;
  padding: 0 var(--space-md);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: var(--fs-12);
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}
.refresh-btn:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.refresh-btn:disabled {
  cursor: progress;
  color: var(--text-muted);
}
.refresh-icon {
  display: inline-block;
  font-size: var(--fs-14);
  line-height: 1;
}
.refresh-icon.spinning {
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.metric-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-md);
  margin-top: var(--space-lg);
}

.summary-band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xl);
  flex-wrap: wrap;
  margin-top: var(--space-lg);
  padding: var(--space-lg) var(--space-xl);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.summary-main {
  display: flex;
  align-items: baseline;
  gap: var(--space-sm);
}
.summary-label {
  color: var(--text-muted);
  font-size: var(--fs-13);
}
.summary-value {
  color: var(--color-primary);
  font-size: 32px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.summary-unit {
  color: var(--text-muted);
  font-size: var(--fs-12);
}

.todo-groups {
  margin-top: var(--space-2xl);
}
.group-title {
  margin: 0 0 var(--space-md);
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--text-main);
}
.card-grid {
  display: flex;
  gap: var(--space-md);
  overflow-x: auto;
  padding-bottom: var(--space-xs);
}
.todo-card {
  position: relative;
  overflow: hidden;
  flex: 1 0 132px;
  min-width: 132px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  min-height: 96px;
  padding: var(--space-lg) var(--space-md);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  text-align: center;
  cursor: pointer;
  transition: border-color 0.2s;
}
/* 业务域色带：卡片顶部 3px 色条 + 数值同色。
   使用固定的 info / success / warning 语义色，不跟随可切换的品牌主色，避免撞色 */
.todo-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 3px;
  background: var(--domain-color);
}
.domain-trade { --domain-color: var(--color-info); }
.domain-finance { --domain-color: var(--color-success); }
.domain-risk { --domain-color: var(--color-warning); }
.todo-card:hover {
  border-color: var(--domain-color);
}
.card-label {
  color: var(--text-secondary);
  font-size: var(--fs-13);
}
.todo-card:hover .card-label {
  color: var(--domain-color);
}
.card-count {
  color: var(--domain-color);
  font-size: 28px;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.card-count.is-zero {
  color: var(--text-muted);
}
.portal-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-sm);
  padding: 48px var(--space-xl);
  border: 1px dashed var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
}
.portal-empty strong {
  color: var(--text-main);
  font-size: var(--fs-16);
}
.portal-empty span {
  color: var(--text-muted);
  font-size: var(--fs-13);
}

.range-tabs {
  display: flex;
  padding: 2px;
  border-radius: var(--radius-md);
  background: var(--bg-muted);
}
.range-tabs button {
  height: 30px;
  padding: 0 var(--space-md);
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--fs-12);
  cursor: pointer;
}
.range-tabs button.active {
  background: var(--bg-card);
  color: var(--color-primary);
  box-shadow: var(--shadow-sm);
}

.dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: var(--space-md);
  margin-top: var(--space-2xl);
}
.card-caption {
  display: block;
  margin-top: var(--space-xs);
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.legend {
  display: flex;
  gap: var(--space-lg);
  color: var(--text-secondary);
  font-size: var(--fs-12);
}
.legend span { display: inline-flex; align-items: center; gap: var(--space-xs); }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: var(--radius-full); }
.dot.sale { background: var(--color-primary); }
.chart-wrap { width: 100%; overflow-x: auto; }
.chart-wrap svg { display: block; width: 100%; min-width: 620px; }
.grid-line { stroke: var(--border-light); stroke-width: 1; stroke-dasharray: 4 4; }
.axis-value, .axis-label { fill: var(--text-muted); font-size: 11px; font-family: var(--font-base); }
.line-sale { fill: none; stroke: var(--color-primary); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
.area-start { stop-color: var(--color-primary); stop-opacity: 0.18; }
.area-end { stop-color: var(--color-primary); stop-opacity: 0.01; }
.rank-body { display: flex; flex-direction: column; gap: var(--space-sm); }
.rank-item { display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-sm) 0; border-bottom: 1px solid var(--border-lighter); }
.rank-item:last-child { border-bottom: 0; }
.rank-no { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 600; }
.rank-no.top { background: var(--color-primary-soft); color: var(--color-primary); }
.rank-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.rank-info strong { font-size: var(--fs-13); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rank-info span { color: var(--text-muted); font-size: var(--fs-12); }
.rank-amount { font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.rank-empty { padding: var(--space-xl) 0; color: var(--text-muted); font-size: var(--fs-13); text-align: center; }
.dist-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-md); margin-top: var(--space-md); }
.bar-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'head head' 'track percent'; align-items: center; gap: var(--space-sm); padding: var(--space-sm) 0; }
.bar-head { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); font-size: var(--fs-13); }
.bar-head strong { font-variant-numeric: tabular-nums; }
.bar-track { grid-area: track; height: 8px; border-radius: var(--radius-full); background: var(--bg-muted); overflow: hidden; }
.bar-fill { display: block; height: 100%; border-radius: var(--radius-full); background: var(--color-primary); }
.bar-percent { grid-area: percent; min-width: 44px; color: var(--text-muted); font-size: var(--fs-12); text-align: right; }

@media (max-width: 1200px) {
  .dashboard-grid { grid-template-columns: 1fr; }
}
@media (max-width: 720px) {
  .portal-main { padding: var(--space-lg) var(--space-md) 32px; }
  .summary-band { padding: var(--space-md) var(--space-lg); }
}
</style>
