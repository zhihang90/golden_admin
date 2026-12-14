<template>
  <div class="business-analytics">
    <div class="dashboard-grid">
      <section class="card rank-card">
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
      </section>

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
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, ref } from 'vue'
import { formatMoney as money } from '../utils/money.js'
import { mock } from '../../apps/demo/mock.js'

const range = ref(30)
const daily = ref([])
const saleDaily = ref([])
const saleOrders = ref([])

const rangeRows = computed(() => daily.value.slice(-range.value))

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
    console.error('[BusinessAnalytics] 经营数据加载失败', error)
  }
}

let firstActivation = true
onMounted(loadData)
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  loadData()
})
</script>

<style scoped>
.business-analytics {
  min-width: 0;
}
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
  margin-top: var(--space-lg);
}
.card-caption {
  display: block;
  margin-top: var(--space-xs);
  color: var(--text-muted);
  font-size: var(--fs-12);
}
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
.bar-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'head head' 'track percent'; align-items: center; gap: var(--space-sm); padding: var(--space-sm) 0; }
.bar-head { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); font-size: var(--fs-13); }
.bar-head strong { font-variant-numeric: tabular-nums; }
.bar-track { grid-area: track; height: 8px; border-radius: var(--radius-full); background: var(--bg-muted); overflow: hidden; }
.bar-fill { display: block; height: 100%; border-radius: var(--radius-full); background: var(--color-primary); }
.bar-percent { grid-area: percent; min-width: 44px; color: var(--text-muted); font-size: var(--fs-12); text-align: right; }

@media (max-width: 1200px) {
  .dashboard-grid { grid-template-columns: 1fr; }
}
</style>
