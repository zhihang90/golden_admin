<template>
  <div class="rate-grid mb-16">
    <div v-for="rate in rates" :key="rate.id" class="card rate-card">
      <div class="rate-head"><span>{{ rate.name }}</span><StatusTag :status="rate.status" :type="rate.status === '正常' ? 'success' : 'warning'" /></div>
      <div class="rate-price"><strong>{{ money(rate.price) }}</strong><span>元 / 克</span></div>
      <div class="rate-meta"><span>{{ rate.source }}</span><span>更新于 {{ formatDateTime(rate.updatedAt) }}</span></div>
      <div class="rate-footer"><span><i class="live-dot"></i>交易时段 · 每 {{ rate.fetchIntervalMin }} 分钟拉取</span><button class="btn btn-sm" @click="openAdjust(rate)">人工调价</button></div>
    </div>
  </div>

  <div class="market-layout mb-16">
    <section class="card trend-card">
      <div class="card-head trend-head">
        <div><span class="card-title">金价走势</span><span class="trend-caption">末点与当前有效金价对齐</span></div>
        <div class="chart-controls">
          <div class="period-tabs"><button v-for="item in periods" :key="item.key" :class="{ active: period === item.key }" @click="period = item.key; loadChart()">{{ item.label }}</button></div>
        </div>
      </div>
      <div class="card-body">
        <div class="trend-summary"><div><span>区间涨跌</span><strong :class="changeInfo.value >= 0 ? 'text-red' : 'text-green'">{{ changeInfo.value >= 0 ? '+' : '' }}{{ changeInfo.value.toFixed(2) }} 元/g</strong></div><div><span>涨跌幅</span><strong :class="changeInfo.value >= 0 ? 'text-red' : 'text-green'">{{ changeInfo.value >= 0 ? '+' : '' }}{{ changeInfo.percent.toFixed(2) }}%</strong></div><div><span>采样点</span><strong>{{ chartPoints.length }} 个</strong></div></div>
        <div v-if="chartPoints.length" class="chart-wrap">
          <svg viewBox="0 0 760 270" role="img" aria-label="金价历史走势图">
            <defs><linearGradient id="rateArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" class="area-start" /><stop offset="100%" class="area-end" /></linearGradient></defs>
            <g v-for="line in gridLines" :key="line.y"><line class="grid-line" x1="54" x2="742" :y1="line.y" :y2="line.y" /><text class="axis-value" x="46" :y="line.y + 4" text-anchor="end">{{ line.value.toFixed(1) }}</text></g>
            <path :d="areaPath" fill="url(#rateArea)" />
            <polyline class="rate-line" :points="linePoints" />
            <g v-for="(point, index) in plottedPoints" :key="point.label"><circle class="rate-point" :class="{ last: index === plottedPoints.length - 1 }" :cx="point.x" :cy="point.y" :r="index === plottedPoints.length - 1 ? 5 : 3"><title>{{ point.label }}：{{ point.price }} 元/克</title></circle><text class="axis-label" :x="point.x" y="254" text-anchor="middle">{{ point.label }}</text></g>
          </svg>
        </div>
        <div v-else class="state-card"><span class="spinner"></span>正在读取金价采样</div>
      </div>
    </section>

    <aside class="card source-card">
      <div class="card-head"><span class="card-title">数据源与异常兜底</span></div>
      <div class="card-body source-body">
        <div class="source-logo">Au<span>99.99</span></div>
        <strong>上海黄金交易所</strong><span class="text-muted">主数据源 · 当前连接正常</span>
        <div class="source-list"><div><span>拉取频率</span><strong>30 分钟</strong></div><div><span>跳变告警阈值</span><strong>±2%</strong></div><div><span>备用策略</span><strong>最近有效价</strong></div><div><span>联动商品</span><strong>{{ linkedCount }} 个</strong></div></div>
        <div class="callout callout-ok">数据源异常或停盘时保留最近有效金价，并同步标注来源、更新时间与有效状态。</div>
        <button class="btn btn-block" :disabled="refreshing" @click="refreshRates">{{ refreshing ? '正在刷新…' : '立即刷新金价' }}</button>
      </div>
    </aside>
  </div>

  <ListPage ref="historyRef" title="金价变更记录" description="自动拉取与人工调价的只读审计记录" :fields="historyFields" :columns="historyColumns" :request="historyRequest">
    <template #cell-priceChange="{ row }"><span class="text-muted">{{ money(row.oldPrice) }}</span><span class="change-arrow">→</span><strong>{{ money(row.newPrice) }}</strong></template>
    <template #cell-changeType="{ value }"><StatusTag :status="value" :type="value === '人工调价' ? 'warning' : 'info'" /></template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
  </ListPage>

  <ProModal v-model:visible="adjustVisible" title="人工调整基础金价" :confirm-loading="saving" confirm-text="确认生效" @confirm="saveAdjustment">
    <div v-if="target" class="form-stack">
      <div class="adjust-target"><span>{{ target.name }}</span><div><span>当前有效价</span><strong>¥{{ money(target.price) }}/g</strong></div></div>
      <div class="form-item"><label class="form-label"><span class="required">*</span>新金价（元/克）</label><input v-model.number="adjustForm.newPrice" type="number" min="0.01" step="0.01" class="form-control" /></div>
      <div class="form-item"><label class="form-label"><span class="required">*</span>调价原因</label><textarea v-model="adjustForm.reason" class="form-control" placeholder="请说明人工干预原因，记录将进入审计流水"></textarea></div>
      <div v-if="target.rateType === 'sale'" class="callout">保存后将立即重算 {{ linkedCount }} 个「按金价联动」商品的全部规格售价，已提交订单价格不受影响。</div>
      <div v-if="Math.abs(changePercent) > target.spikeThreshold" class="callout callout-warn">本次调价为 {{ changePercent > 0 ? '+' : '' }}{{ changePercent.toFixed(2) }}%，超过 ±{{ target.spikeThreshold }}% 跳变告警阈值，请再次确认。</div>
      <p v-if="error" class="fs-12 text-red">{{ error }}</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows, summarizeProduct, roundMoney } from '../mock.js'

const rates = ref([])
const historyRef = ref(null)
const linkedCount = ref(0)
const refreshing = ref(false)
const period = ref('today')
const periods = [{ key: 'today', label: '今日' }, { key: 'week', label: '近一周' }, { key: 'month', label: '近一月' }, { key: 'year', label: '近一年' }]
const chartPoints = ref([])
const historyFields = [
  { key: 'kwFlowNo', label: '流水号', placeholder: '请输入流水号' },
  { key: 'kwSource', label: '来源', placeholder: '请输入来源' },
  { key: 'kwReason', label: '调价原因', placeholder: '请输入调价原因' },
  { key: 'changeType', label: '变更方式', type: 'select', options: [{ label: '自动拉取', value: '自动拉取' }, { label: '人工调价', value: '人工调价' }] },
  { key: 'createdAt', label: '变更时间', type: 'dateRange' },
]
const historyColumns = [
  { key: 'id', label: '流水号', width: 170 },
  { key: 'priceChange', label: '变动前后（元/g）', width: 170 },
  { key: 'changeType', label: '变更方式', width: 100 },
  { key: 'source', label: '数据来源', minWidth: 200 },
  { key: 'reason', label: '变更原因', minWidth: 240 },
  { key: 'operator', label: '操作人', width: 100 },
  { key: 'createdAt', label: '变更时间', width: 150 },
]
async function historyRequest(params) {
  const { page = 1, pageSize = 10, kwFlowNo = '', kwSource = '', kwReason = '', ...filters } = params
  const result = await mock.query('goldRateRecords', { page: 1, pageSize: 10000, ...filters, sorter: { field: 'createdAt', order: 'desc' } })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwFlowNo || lower(row.id).includes(lower(kwFlowNo))) &&
    (!kwSource || lower(row.source).includes(lower(kwSource))) &&
    (!kwReason || lower(row.reason).includes(lower(kwReason)))
  )
  return paginateRows(rows, page, pageSize)
}
async function loadRates() {
  const [rateResult, productResult] = await Promise.all([mock.query('goldRates', { page: 1, pageSize: 10 }), mock.query('products', { pricingMethod: '按金价联动', page: 1, pageSize: 1000 })])
  rates.value = rateResult.list
  linkedCount.value = productResult.total
}
async function loadChart() {
  chartPoints.value = []
  const result = await mock.query('goldRatePoints', { rateType: 'sale', period: period.value, page: 1, pageSize: 100, sorter: { field: 'sequence', order: 'asc' } })
  chartPoints.value = result.list
}

const chartLayout = computed(() => {
  const values = chartPoints.value.map((item) => Number(item.price))
  const rawMin = values.length ? Math.min(...values) : 0
  const rawMax = values.length ? Math.max(...values) : 1
  const padding = Math.max((rawMax - rawMin) * 0.15, 0.5)
  return { min: rawMin - padding, max: rawMax + padding, left: 54, right: 742, top: 20, bottom: 228 }
})
const plottedPoints = computed(() => {
  const layout = chartLayout.value
  const count = chartPoints.value.length
  return chartPoints.value.map((item, index) => ({
    ...item,
    x: count <= 1 ? (layout.left + layout.right) / 2 : layout.left + index * (layout.right - layout.left) / (count - 1),
    y: layout.bottom - (Number(item.price) - layout.min) / (layout.max - layout.min) * (layout.bottom - layout.top),
  }))
})
const linePoints = computed(() => plottedPoints.value.map((item) => `${item.x},${item.y}`).join(' '))
const areaPath = computed(() => {
  const points = plottedPoints.value
  if (!points.length) return ''
  return `M ${points[0].x} 228 L ${points.map((item) => `${item.x} ${item.y}`).join(' L ')} L ${points[points.length - 1].x} 228 Z`
})
const gridLines = computed(() => Array.from({ length: 5 }, (_, index) => {
  const layout = chartLayout.value
  const ratio = index / 4
  return { y: layout.top + ratio * (layout.bottom - layout.top), value: layout.max - ratio * (layout.max - layout.min) }
}))
const changeInfo = computed(() => {
  const first = Number(chartPoints.value[0]?.price || 0)
  const last = Number(chartPoints.value[chartPoints.value.length - 1]?.price || 0)
  return { value: last - first, percent: first ? (last - first) / first * 100 : 0 }
})

const adjustVisible = ref(false)
const saving = ref(false)
const target = ref(null)
const error = ref('')
const adjustForm = reactive({ newPrice: null, reason: '' })
const changePercent = computed(() => target.value?.price ? (Number(adjustForm.newPrice || 0) - target.value.price) / target.value.price * 100 : 0)
function openAdjust(rate) { target.value = rate; Object.assign(adjustForm, { newPrice: rate.price, reason: '' }); error.value = ''; adjustVisible.value = true }

async function recalculateLinkedProducts(newPrice, now) {
  const [productResult, ruleResult] = await Promise.all([mock.query('products', { pricingMethod: '按金价联动', page: 1, pageSize: 1000 }), mock.query('salePremiumRules', { status: '启用', page: 1, pageSize: 100 })])
  for (const product of productResult.list) {
    const rule = ruleResult.list.find((item) => item.category === product.category)
    if (!rule) continue
    const variants = product.variants.map((item) => ({ ...item, price: roundMoney(newPrice * item.grams * (1 + rule.premiumRate) + rule.craftFee * item.grams) }))
    const changed = variants.filter((item) => item.price !== product.variants.find((old) => old.id === item.id)?.price)
    await mock.update('products', product.id, summarizeProduct({ ...product, updatedAt: now }, variants))
    await Promise.all(variants.map((item) => mock.update('productVariants', item.id, { price: item.price, updatedAt: now })))
    await Promise.all(changed.map((item) => {
      const old = product.variants.find((variant) => variant.id === item.id)
      return mock.create('priceRecords', { id: `PRC${Date.now()}${item.grams}`, productId: product.id, productName: product.name, variantLabel: item.label, pricingMethod: '按金价联动', oldPrice: old.price, newPrice: item.price, reason: '人工调整基础金价自动重算', operator: '系统管理员', createdAt: now })
    }))
  }
}

async function saveAdjustment() {
  error.value = ''
  if (!(Number(adjustForm.newPrice) > 0)) { error.value = '请输入大于 0 的有效金价'; return }
  if (!adjustForm.reason.trim()) { error.value = '请填写人工调价原因'; return }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const oldPrice = target.value.price
    const newPrice = Number(adjustForm.newPrice)
    await mock.update('goldRates', target.value.id, { price: newPrice, source: '人工干预', status: '人工干预', updatedAt: now })
    await mock.create('goldRateRecords', { id: `GR${Date.now()}`, rateType: target.value.rateType, rateName: target.value.name, changeType: '人工调价', oldPrice, newPrice, source: '人工干预', reason: adjustForm.reason.trim(), operator: '系统管理员', createdAt: now })
    if (target.value.rateType === 'sale') await recalculateLinkedProducts(newPrice, now)
    const points = await mock.query('goldRatePoints', { rateType: target.value.rateType, page: 1, pageSize: 1000 })
    const byPeriod = Object.groupBy ? Object.groupBy(points.list, (item) => item.period) : points.list.reduce((groups, item) => { (groups[item.period] ||= []).push(item); return groups }, {})
    await Promise.all(Object.values(byPeriod).map((items) => {
      const last = items.sort((a, b) => a.sequence - b.sequence).at(-1)
      return mock.update('goldRatePoints', last.id, { price: newPrice })
    }))
    adjustVisible.value = false
    showToast('金价已更新并写入审计记录')
    await Promise.all([loadRates(), loadChart()])
    historyRef.value?.refresh()
  } finally { saving.value = false }
}

async function refreshRates() {
  refreshing.value = true
  try {
    const now = new Date().toISOString()
    await Promise.all(rates.value.map((rate) => mock.update('goldRates', rate.id, { source: '上海黄金交易所 Au99.99', status: '正常', updatedAt: now })))
    await loadRates()
    showToast('已获取最新有效金价，当前价格无变化')
  } finally { refreshing.value = false }
}
onMounted(() => { loadRates(); loadChart() })
</script>

<style scoped>
.rate-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-lg); }
.rate-card { padding: var(--content-gutter); }
.rate-head, .rate-footer { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); color: var(--text-secondary); font-size: var(--fs-13); }
.rate-price { display: flex; align-items: baseline; gap: var(--space-sm); margin: var(--space-lg) 0 var(--space-md); }
.rate-price strong { font-size: 36px; line-height: 1; font-variant-numeric: tabular-nums; }
.rate-price span { color: var(--text-muted); font-size: var(--fs-13); }
.rate-meta { display: flex; flex-direction: column; gap: var(--space-xs); padding-bottom: var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.rate-footer { padding-top: var(--space-md); border-top: 1px solid var(--border-light); }
.live-dot { display: inline-block; width: 6px; height: 6px; margin-right: var(--space-xs); border-radius: var(--radius-full); background: var(--color-success); }
.market-layout { display: grid; grid-template-columns: minmax(0, 1fr) 290px; gap: var(--space-lg); }
.trend-head { align-items: flex-start; }
.trend-caption { display: block; margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.chart-controls { display: flex; align-items: center; gap: var(--space-md); }
.period-tabs { display: flex; padding: 2px; border-radius: var(--radius-md); background: var(--bg-muted); }
.period-tabs button { height: 28px; padding: 0 var(--space-md); border: none; border-radius: var(--radius-sm); background: transparent; color: var(--text-secondary); font-size: var(--fs-12); cursor: pointer; }
.period-tabs button.active { background: var(--bg-card); color: var(--color-primary); box-shadow: var(--shadow-sm); }
.trend-summary { display: flex; gap: var(--space-3xl); margin-bottom: var(--space-lg); }
.trend-summary > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.trend-summary span { color: var(--text-muted); font-size: var(--fs-12); }
.trend-summary strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.chart-wrap { width: 100%; overflow-x: auto; }
.chart-wrap svg { display: block; width: 100%; min-width: 620px; }
.grid-line { stroke: var(--border-light); stroke-width: 1; stroke-dasharray: 4 4; }
.axis-value, .axis-label { fill: var(--text-muted); font-size: 11px; font-family: var(--font-base); }
.rate-line { fill: none; stroke: var(--color-primary); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
.rate-point { fill: var(--bg-card); stroke: var(--color-primary); stroke-width: 2; }
.rate-point.last { fill: var(--color-primary); stroke: var(--color-primary-soft); stroke-width: 5; }
.area-start { stop-color: var(--color-primary); stop-opacity: 0.18; }
.area-end { stop-color: var(--color-primary); stop-opacity: 0.01; }
.source-body { display: flex; flex-direction: column; align-items: center; gap: var(--space-sm); }
.source-logo { display: flex; align-items: baseline; justify-content: center; width: 86px; height: 58px; padding-top: 15px; border-radius: var(--radius-lg); background: var(--color-primary-soft); color: var(--color-primary); font-size: var(--fs-24); font-weight: 600; }
.source-logo span { font-size: var(--fs-12); }
.source-list { width: 100%; margin: var(--space-md) 0; }
.source-list > div { display: flex; align-items: center; justify-content: space-between; padding: var(--space-md) 0; border-bottom: 1px solid var(--border-lighter); color: var(--text-secondary); font-size: var(--fs-12); }
.source-list strong { color: var(--text-main); font-weight: 500; }
.source-body .callout { margin-bottom: var(--space-md); font-size: var(--fs-12); }
.change-arrow { margin: 0 var(--space-sm); color: var(--text-muted); }
.adjust-target { display: flex; align-items: center; justify-content: space-between; padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-secondary); }
.adjust-target > div { display: flex; align-items: baseline; gap: var(--space-sm); }
.adjust-target strong { color: var(--text-main); font-size: var(--fs-20); }
@media (max-width: 1200px) { .market-layout { grid-template-columns: 1fr; } }
</style>
