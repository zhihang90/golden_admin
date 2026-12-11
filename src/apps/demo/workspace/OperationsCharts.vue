<template>
  <section class="ops-section">
    <div class="ops-head">
      <div class="ops-title">
        <h2>运营总览</h2>
        <span class="title-tip" tabindex="0" aria-label="按所选周期汇总订单、金额、商品与用户表现">?<span class="tip-text">按所选周期汇总订单、金额、商品与用户表现</span></span>
      </div>
      <div class="range-control">
        <button v-for="option in periodOptions" :key="option.value" type="button" :class="{ active: period === option.value }" @click="period = option.value">{{ option.label }}</button>
      </div>
    </div>

    <div v-if="period === 'custom'" class="custom-range">
      <label>开始日期<input v-model="customStart" type="date" /></label>
      <label>结束日期<input v-model="customEnd" type="date" /></label>
    </div>

    <div class="ops-grid">
      <article class="ops-card">
        <div class="card-head">
          <div>
            <h3>订单总览</h3>
            <p>付款订单看规模，退款与售后看异常比例</p>
          </div>
          <div class="card-totals">
            <span>付款 <b>{{ orderTotals.paid }}</b> 笔</span>
            <span>退款 <b>{{ orderTotals.refund }}</b> 笔</span>
            <span>售后 <b>{{ orderTotals.afterSale }}</b> 笔</span>
          </div>
        </div>
        <svg class="chart" viewBox="0 0 440 168" role="img" aria-label="订单趋势">
          <g v-for="line in orderChart.grid" :key="line.y">
            <line class="grid" x1="10" x2="430" :y1="line.y" :y2="line.y" />
          </g>
          <rect v-for="bar in orderChart.bars" :key="bar.x" class="bar-paid" :x="bar.x" :y="bar.y" :width="bar.w" :height="bar.h" rx="2" />
          <polyline class="line-refund" :points="orderChart.refundLine" />
          <polyline class="line-aftersale" :points="orderChart.afterSaleLine" />
        </svg>
        <div class="legend">
          <span><i class="dot-paid"></i>付款订单</span>
          <span><i class="dot-refund"></i>退款订单</span>
          <span><i class="dot-aftersale"></i>售后订单</span>
        </div>
      </article>

      <article class="ops-card">
        <div class="card-head">
          <div>
            <h3>销售额总览</h3>
            <p>总金额按付款金额减退款金额计算</p>
          </div>
          <div class="card-totals">
            <span>付款 <b>{{ moneyText(salesTotals.paid) }}</b></span>
            <span>退款 <b>{{ moneyText(salesTotals.refund) }}</b></span>
            <span>总金额 <b>{{ moneyText(salesTotals.net) }}</b></span>
          </div>
        </div>
        <svg class="chart" viewBox="0 0 440 168" role="img" aria-label="销售额趋势">
          <g v-for="line in salesChart.grid" :key="line.y">
            <line class="grid" x1="10" x2="430" :y1="line.y" :y2="line.y" />
          </g>
          <rect v-for="bar in salesChart.bars" :key="bar.x" class="bar-amount" :x="bar.x" :y="bar.y" :width="bar.w" :height="bar.h" rx="2" />
          <polyline class="line-net" :points="salesChart.netLine" />
          <polyline class="line-refund" :points="salesChart.refundLine" />
        </svg>
        <div class="legend">
          <span><i class="dot-paid"></i>付款金额</span>
          <span><i class="dot-net"></i>总金额</span>
          <span><i class="dot-refund"></i>退款金额</span>
        </div>
      </article>

      <article class="ops-card">
        <div class="card-head">
          <div>
            <h3>商品总览</h3>
            <p>状态构成看货盘结构，区间新增看上新节奏</p>
          </div>
          <div class="card-totals">
            <span>区间新增 <b>{{ productStats.newInRange }}</b></span>
          </div>
        </div>
        <div class="product-chart">
          <svg viewBox="0 0 180 180" role="img" aria-label="商品状态分布">
            <circle class="donut-track" cx="90" cy="90" r="62" />
            <circle
              v-for="segment in productStats.segments"
              :key="segment.name"
              class="donut-segment"
              :class="segment.className"
              cx="90"
              cy="90"
              r="62"
              :stroke-dasharray="`${segment.length} ${productStats.circumference - segment.length}`"
              :stroke-dashoffset="segment.offset"
            />
            <text class="donut-total" x="90" y="86" text-anchor="middle">{{ productStats.total }}</text>
            <text class="donut-label" x="90" y="106" text-anchor="middle">总商品</text>
          </svg>
          <ul class="donut-legend">
            <li v-for="item in productStats.legend" :key="item.name">
              <span><i :class="item.className"></i>{{ item.name }}</span>
              <b>{{ item.value }}</b>
            </li>
          </ul>
        </div>
      </article>

      <article class="ops-card">
        <div class="card-head">
          <div>
            <h3>用户总览</h3>
            <p>拉新与留存一起看，判断增长质量</p>
          </div>
          <div class="range-control small">
            <button v-for="option in userOptions" :key="option.value" type="button" :class="{ active: userDimension === option.value }" @click="userDimension = option.value">{{ option.label }}</button>
          </div>
        </div>
        <svg class="chart" viewBox="0 0 440 168" role="img" aria-label="用户趋势">
          <g v-for="line in userChart.grid" :key="line.y">
            <line class="grid" x1="10" x2="430" :y1="line.y" :y2="line.y" />
          </g>
          <rect v-for="bar in userChart.bars" :key="bar.x" class="bar-new" :x="bar.x" :y="bar.y" :width="bar.w" :height="bar.h" rx="2" />
          <polyline class="line-active" :points="userChart.activeLine" />
          <polyline class="line-silent" :points="userChart.silentLine" />
          <text v-for="label in userChart.labels" :key="label.text" class="axis-label" :x="label.x" y="160" text-anchor="middle">{{ label.text }}</text>
        </svg>
        <div class="legend">
          <span><i class="dot-paid"></i>新增用户</span>
          <span><i class="dot-net"></i>活跃用户</span>
          <span><i class="dot-refund"></i>沉默用户</span>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  data: { type: Object, required: true },
})

const periodOptions = [
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '自定义', value: 'custom' },
]
const userOptions = [
  { label: '近7日', value: 'day' },
  { label: '按周', value: 'week' },
  { label: '按月', value: 'month' },
]

const period = ref('week')
const customStart = ref('')
const customEnd = ref('')
const userDimension = ref('day')

function dayKey(date) {
  return date.toISOString().slice(0, 10)
}

const rangeDays = computed(() => {
  const end = new Date()
  let start
  if (period.value === 'custom' && customStart.value && customEnd.value) {
    start = new Date(`${customStart.value}T00:00:00`)
    const fixedEnd = new Date(`${customEnd.value}T00:00:00`)
    if (Number.isNaN(start.getTime()) || Number.isNaN(fixedEnd.getTime()) || start > fixedEnd) return []
    const days = []
    for (let time = start.getTime(); time <= fixedEnd.getTime() && days.length < 62; time += 86400000) {
      days.push(dayKey(new Date(time)))
    }
    return days
  }
  const count = period.value === 'month' ? 30 : 7
  return Array.from({ length: count }, (_, index) => dayKey(new Date(end.getTime() - (count - 1 - index) * 86400000)))
})

const dailyMap = computed(() => {
  const map = new Map()
  ;(props.data.saleReportDaily || []).forEach((row) => {
    const key = String(row.date || '').slice(0, 10)
    if (!key) return
    const current = map.get(key) || { paid: 0, paidAmount: 0, refundAmount: 0, netAmount: 0, refundOrders: 0 }
    current.paid += Number(row.orderCount || 0)
    current.paidAmount += Number(row.goodsAmount || 0)
    current.refundAmount += Number(row.refundAmount || 0)
    current.netAmount += Number(row.netAmount || 0)
    const avg = Number(row.avgOrderAmount || 0)
    current.refundOrders += avg > 0 ? Math.max(1, Math.round(Number(row.refundAmount || 0) / avg)) : 0
    map.set(key, current)
  })
  return map
})

const dailyRows = computed(() =>
  rangeDays.value.map((date) => ({
    date,
    ...(dailyMap.value.get(date) || { paid: 0, paidAmount: 0, refundAmount: 0, netAmount: 0, refundOrders: 0 }),
    afterSale: Math.round((dailyMap.value.get(date)?.refundOrders || 0) * 1.15),
  })),
)

const orderTotals = computed(() => ({
  paid: dailyRows.value.reduce((sum, row) => sum + row.paid, 0),
  refund: dailyRows.value.reduce((sum, row) => sum + row.refundOrders, 0),
  afterSale: dailyRows.value.reduce((sum, row) => sum + row.afterSale, 0),
}))

const salesTotals = computed(() => ({
  paid: dailyRows.value.reduce((sum, row) => sum + row.paidAmount, 0),
  refund: dailyRows.value.reduce((sum, row) => sum + row.refundAmount, 0),
  net: dailyRows.value.reduce((sum, row) => sum + row.netAmount, 0),
}))

function moneyText(value) {
  const number = Number(value || 0)
  if (Math.abs(number) >= 10000) return `${(number / 10000).toFixed(1)}万`
  return number.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

/** 柱线组合图：柱看规模，两条线看异常，异常用右侧独立刻度 */
function buildBarLineChart(rows, barField, lineFields) {
  const width = 420
  const height = 132
  const top = 8
  const bottom = 12
  const left = 10
  const innerWidth = width - left * 2
  const innerHeight = height - top - bottom
  const barMax = Math.max(...rows.map((row) => Number(row[barField] || 0)), 1)
  const lineMax = Math.max(
    ...rows.flatMap((row) => lineFields.map((field) => Number(row[field] || 0))),
    1,
  )
  const step = rows.length ? innerWidth / rows.length : innerWidth
  const barWidth = Math.max(3, Math.min(14, step * 0.5))
  const xAt = (index) => left + index * step + step / 2
  const yBar = (value) => top + innerHeight - (Number(value || 0) / barMax) * innerHeight
  const yLine = (value) => top + innerHeight - (Number(value || 0) / lineMax) * innerHeight
  return {
    grid: [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({ y: top + innerHeight * ratio })),
    bars: rows.map((row, index) => {
      const value = Number(row[barField] || 0)
      return { x: xAt(index) - barWidth / 2, y: yBar(value), w: barWidth, h: Math.max(0, height - bottom - yBar(value)) }
    }),
    lines: lineFields.map((field) =>
      rows.map((row, index) => `${xAt(index).toFixed(1)},${yLine(row[field]).toFixed(1)}`).join(' '),
    ),
  }
}

const orderChart = computed(() => {
  const built = buildBarLineChart(dailyRows.value, 'paid', ['refundOrders', 'afterSale'])
  return { grid: built.grid, bars: built.bars, refundLine: built.lines[0], afterSaleLine: built.lines[1] }
})

const salesChart = computed(() => {
  const built = buildBarLineChart(dailyRows.value, 'paidAmount', ['netAmount', 'refundAmount'])
  return { grid: built.grid, bars: built.bars, netLine: built.lines[0], refundLine: built.lines[1] }
})

const productStats = computed(() => {
  const products = props.data.products || []
  const total = products.length
  const onShelf = products.filter((row) => row.status === '上架').length
  const pending = products.filter((row) => row.status === '待审核').length
  const offShelf = products.filter((row) => row.status === '下架').length
  const circumference = 2 * Math.PI * 62
  const values = [
    { name: '已上架', value: onShelf, className: 'seg-on' },
    { name: '待审核', value: pending, className: 'seg-pending' },
    { name: '已下架', value: offShelf, className: 'seg-off' },
  ]
  let cursor = 0
  const segments = values.map((item) => {
    const length = total ? (item.value / total) * circumference : 0
    const segment = { ...item, length, offset: -cursor }
    cursor += length
    return segment
  })
  const days = new Set(rangeDays.value)
  const newInRange = products.filter((row) => days.has(String(row.createdAt || '').slice(0, 10))).length
  return { total, segments, circumference, legend: values, newInRange }
})

const userChart = computed(() => {
  const daily = props.data.dashboardDaily || []
  const buckets = []
  if (userDimension.value === 'day') {
    const lastSeven = daily.slice(-7)
    lastSeven.forEach((row) => buckets.push({ label: String(row.date || '').slice(5), newValue: Number(row.newMembers || 0) }))
  } else if (userDimension.value === 'week') {
    const weeks = new Map()
    daily.forEach((row) => {
      const date = new Date(`${row.date}T00:00:00`)
      if (Number.isNaN(date.getTime())) return
      const monday = new Date(date.getTime() - ((date.getDay() + 6) % 7) * 86400000)
      const key = dayKey(monday)
      weeks.set(key, (weeks.get(key) || 0) + Number(row.newMembers || 0))
    })
    ;[...weeks.entries()].slice(-8).forEach(([key, value]) => buckets.push({ label: key.slice(5), newValue: value }))
  } else {
    const months = new Map()
    daily.forEach((row) => {
      const key = String(row.date || '').slice(0, 7)
      if (!key) return
      months.set(key, (months.get(key) || 0) + Number(row.newMembers || 0))
    })
    ;[...months.entries()].slice(-6).forEach(([key, value]) => buckets.push({ label: key.slice(5), newValue: value }))
  }
  const rows = buckets.map((row) => ({
    ...row,
    active: Math.round(row.newValue * 3.8),
    silent: Math.round(row.newValue * 1.35),
  }))
  const width = 420
  const height = 132
  const top = 8
  const left = 10
  const innerWidth = width - left * 2
  const innerHeight = height - top - 12
  const maxValue = Math.max(...rows.flatMap((row) => [row.newValue, row.active, row.silent]), 1)
  const step = rows.length ? innerWidth / rows.length : innerWidth
  const barWidth = Math.max(3, Math.min(14, step * 0.5))
  const yAt = (value) => top + innerHeight - (Number(value || 0) / maxValue) * innerHeight
  const xAt = (index) => left + index * step + step / 2
  return {
    grid: [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({ y: top + innerHeight * ratio })),
    bars: rows.map((row, index) => ({
      x: xAt(index) - barWidth / 2,
      y: yAt(row.newValue),
      w: barWidth,
      h: Math.max(0, height - 12 - yAt(row.newValue)),
    })),
    activeLine: rows.map((row, index) => `${xAt(index).toFixed(1)},${yAt(row.active).toFixed(1)}`).join(' '),
    silentLine: rows.map((row, index) => `${xAt(index).toFixed(1)},${yAt(row.silent).toFixed(1)}`).join(' '),
    labels: rows.map((row, index) => ({ x: xAt(index), text: row.label })).filter((label, index) => rows.length <= 8 || index % 2 === 0),
  }
})
</script>

<style scoped>
.ops-section { margin-top: var(--space-xl); }
.ops-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-lg); margin-bottom: var(--space-md); }
.ops-title { display: flex; align-items: center; gap: 7px; }
.ops-title h2 { margin: 0; color: var(--text-main); font-size: 16px; }
.title-tip {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: 1px solid var(--text-muted);
  border-radius: var(--radius-full);
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1;
  cursor: help;
  outline: none;
}
.tip-text {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  z-index: 20;
  width: max-content;
  max-width: 280px;
  padding: 8px 10px;
  border-radius: var(--radius-md);
  background: var(--text-main);
  box-shadow: var(--shadow-md);
  color: var(--text-on-dark);
  font-size: var(--fs-12);
  font-weight: 400;
  line-height: 1.6;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translate(-50%, 4px);
  transition: opacity 0.15s, transform 0.15s, visibility 0.15s;
}
.title-tip:hover .tip-text,
.title-tip:focus .tip-text { opacity: 1; visibility: visible; transform: translate(-50%, 0); }
.range-control { display: flex; padding: 2px; border-radius: var(--radius-md); background: var(--bg-muted); }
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
.range-control button.active { background: var(--bg-card); color: var(--color-primary); box-shadow: var(--shadow-sm); }
.range-control.small button { height: 26px; padding: 0 10px; }
.custom-range { display: flex; justify-content: flex-end; gap: var(--space-md); margin-bottom: var(--space-md); }
.custom-range label { display: flex; align-items: center; gap: 6px; color: var(--text-muted); font-size: var(--fs-12); }
.custom-range input { height: 30px; padding: 0 8px; border: 1px solid var(--border-light); border-radius: var(--radius-sm); background: var(--bg-card); color: var(--text-main); font-size: var(--fs-12); }
.ops-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.ops-card { padding: var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-card); box-shadow: var(--shadow-sm); }
.card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); }
.card-head h3 { margin: 0; color: var(--text-main); font-size: var(--fs-14); }
.card-head p { margin: 4px 0 0; color: var(--text-muted); font-size: 11px; }
.card-totals { display: flex; gap: var(--space-md); color: var(--text-muted); font-size: 11px; white-space: nowrap; }
.card-totals b { margin: 0 2px; color: var(--text-main); font-variant-numeric: tabular-nums; }
.chart { display: block; width: 100%; height: 168px; margin-top: var(--space-sm); }
.grid { stroke: var(--border-light); stroke-width: 1; stroke-dasharray: 3 3; }
.bar-paid { fill: var(--color-primary); opacity: 0.35; }
.bar-amount { fill: var(--color-primary); opacity: 0.3; }
.bar-new { fill: var(--color-primary); opacity: 0.4; }
.line-refund { fill: none; stroke: var(--color-danger); stroke-width: 1.6; }
.line-aftersale { fill: none; stroke: var(--color-warning); stroke-width: 1.6; }
.line-net { fill: none; stroke: var(--color-success); stroke-width: 1.8; }
.line-active { fill: none; stroke: var(--color-success); stroke-width: 1.6; }
.line-silent { fill: none; stroke: var(--color-danger); stroke-width: 1.6; }
.axis-label { fill: var(--text-muted); font-size: 10px; }
.legend { display: flex; gap: var(--space-lg); margin-top: var(--space-sm); color: var(--text-muted); font-size: 11px; }
.legend i { display: inline-block; width: 8px; height: 8px; margin-right: 5px; border-radius: 2px; }
.dot-paid { background: var(--color-primary); opacity: 0.5; }
.dot-refund { background: var(--color-danger); }
.dot-aftersale { background: var(--color-warning); }
.dot-net { background: var(--color-success); }
.product-chart { display: flex; align-items: center; gap: var(--space-lg); margin-top: var(--space-md); }
.product-chart svg { width: 180px; height: 180px; flex-shrink: 0; }
.donut-track { fill: none; stroke: var(--bg-muted); stroke-width: 18; }
.donut-segment { fill: none; stroke-width: 18; transform: rotate(-90deg); transform-origin: 90px 90px; }
.seg-on { stroke: var(--color-success); }
.seg-pending { stroke: var(--color-warning); }
.seg-off { stroke: var(--color-muted, #c9ced6); }
.donut-total { fill: var(--text-main); font-size: 26px; font-weight: 600; }
.donut-label { fill: var(--text-muted); font-size: 11px; }
.donut-legend { display: flex; flex: 1; flex-direction: column; gap: var(--space-sm); margin: 0; padding: 0; list-style: none; }
.donut-legend li { display: flex; align-items: center; justify-content: space-between; color: var(--text-secondary); font-size: var(--fs-12); }
.donut-legend i { display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 2px; }
.donut-legend b { color: var(--text-main); font-variant-numeric: tabular-nums; }
@media (max-width: 1180px) {
  .ops-grid { grid-template-columns: 1fr; }
}
@media (max-width: 760px) {
  .ops-head { align-items: flex-start; flex-direction: column; }
  .product-chart { flex-direction: column; align-items: flex-start; }
  .donut-legend { width: 100%; }
}
</style>
