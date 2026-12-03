<template>
  <DashboardPage title="经营看板" description="销售核心经营指标、趋势与结构分布">
    <template #actions>
      <div class="range-tabs">
        <button v-for="item in rangeOptions" :key="item.value" :class="{ active: range === item.value }" type="button" @click="changeRange(item.value)">
          {{ item.label }}
        </button>
      </div>
      <button class="btn btn-sm" type="button" :disabled="loading" @click="loadData">{{ loading ? '刷新中…' : '刷新数据' }}</button>
    </template>

    <template #metrics>
      <MetricCard
        v-for="item in metrics"
        :key="item.label"
        :label="item.label"
        :value="item.value"
        :unit="item.unit"
        :trend="item.trend"
        :hint="item.hint"
      />
    </template>

    <div v-if="loading && !daily.length" class="card state-card"><span class="spinner"></span>正在汇总经营数据</div>
    <template v-else>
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
    </template>
  </DashboardPage>
</template>

<script setup>
import { computed, onActivated, onMounted, ref } from 'vue'
import DashboardPage from '../../../framework/page-templates/DashboardPage.vue'
import MetricCard from '../../../framework/components/MetricCard.vue'
import { mock } from '../mock.js'
import { formatMoney as money } from '../../../framework/utils/money.js'

const rangeOptions = [
  { label: '近 7 天', value: 7 },
  { label: '近 30 天', value: 30 },
]
const range = ref(30)
const loading = ref(false)
const daily = ref([])
const saleDaily = ref([])
const saleOrders = ref([])

const rangeRows = computed(() => daily.value.slice(-range.value))
const prevRows = computed(() => daily.value.slice(-range.value * 2, -range.value))

function sum(rows, key) {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0)
}
function trend(current, previous) {
  if (!previous) return null
  return Number((((current - previous) / previous) * 100).toFixed(1))
}

const metrics = computed(() => {
  const current = rangeRows.value
  const previous = prevRows.value
  const sale = sum(current, 'saleAmount')
  const prevSale = sum(previous, 'saleAmount')
  const orders = sum(current, 'saleOrders')
  const prevOrders = sum(previous, 'saleOrders')
  const profit = sum(current, 'grossProfit')
  const prevProfit = sum(previous, 'grossProfit')
  return [
    { label: '销售金额', value: (sale / 10000).toFixed(1), unit: '万元', trend: trend(sale, prevSale), hint: '较上一周期' },
    { label: '订单总量', value: orders.toLocaleString('zh-CN'), unit: '笔', trend: trend(orders, prevOrders), hint: '较上一周期' },
    { label: '毛利额', value: (profit / 10000).toFixed(1), unit: '万元', trend: trend(profit, prevProfit), hint: '较上一周期' },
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

async function loadData() {
  loading.value = true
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
    console.error('[DataDashboard] 经营数据加载失败', error)
  } finally {
    loading.value = false
  }
}

function changeRange(value) {
  if (range.value === value) return
  range.value = value
}

onMounted(loadData)
onActivated(loadData)
</script>

<style scoped>
.range-tabs { display: flex; padding: 2px; border-radius: var(--radius-md); background: var(--bg-muted); }
.range-tabs button { height: 30px; padding: 0 var(--space-md); border: none; border-radius: var(--radius-sm); background: transparent; color: var(--text-secondary); font-size: var(--fs-12); cursor: pointer; }
.range-tabs button.active { background: var(--bg-card); color: var(--color-primary); box-shadow: var(--shadow-sm); }
.dashboard-grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: var(--space-md); }
.card-caption { display: block; margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.legend { display: flex; gap: var(--space-lg); color: var(--text-secondary); font-size: var(--fs-12); }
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
.dist-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-md); }
.bar-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'head head' 'track percent'; align-items: center; gap: var(--space-sm); padding: var(--space-sm) 0; }
.bar-head { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); font-size: var(--fs-13); }
.bar-head strong { font-variant-numeric: tabular-nums; }
.bar-track { grid-area: track; height: 8px; border-radius: var(--radius-full); background: var(--bg-muted); overflow: hidden; }
.bar-fill { display: block; height: 100%; border-radius: var(--radius-full); background: var(--color-primary); }
.bar-percent { grid-area: percent; min-width: 44px; color: var(--text-muted); font-size: var(--fs-12); text-align: right; }
@media (max-width: 1200px) {
  .dashboard-grid, .dist-grid { grid-template-columns: 1fr; }
}
</style>
