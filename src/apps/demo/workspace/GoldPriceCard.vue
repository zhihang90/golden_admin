<template>
  <aside class="price-card" aria-label="实时金价">
    <div class="price-head">
      <span class="price-live"><i aria-hidden="true"></i>实时金价</span>
      <span class="price-time">{{ updatedText }}</span>
    </div>
    <div class="price-value">
      <strong>{{ priceText }}</strong>
      <span>元/克</span>
    </div>
    <div class="price-change" :class="up ? 'up' : 'down'">
      <span>{{ up ? '▲' : '▼' }} {{ changeText }}</span>
      <span>{{ percentText }}</span>
    </div>
    <p class="price-source">{{ rate?.name || '销售基础金价' }} · {{ rate?.source || '上海黄金交易所 Au99.99' }}</p>
    <div v-if="spark.points" class="price-spark">
      <svg viewBox="0 0 280 72" role="img" aria-label="今日金价走势">
        <polyline :points="spark.points" />
        <circle :cx="spark.last.x" :cy="spark.last.y" r="3" />
      </svg>
    </div>
    <div class="price-range">
      <span>今日最高 <b>{{ range.high }}</b></span>
      <span>今日最低 <b>{{ range.low }}</b></span>
    </div>
    <p class="price-note">行情数据仅供参考，成交价以交易页面为准。</p>
  </aside>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  rates: { type: Array, default: () => [] },
  points: { type: Array, default: () => [] },
})

const rate = computed(() => props.rates.find((row) => row.rateType === 'sale') || null)
const priceText = computed(() => (rate.value ? Number(rate.value.price).toFixed(2) : '—'))
const changeValue = computed(() => Number(rate.value?.change || 0))
const up = computed(() => changeValue.value >= 0)
const changeText = computed(() => `${up.value ? '+' : ''}${changeValue.value.toFixed(2)}`)
const percentText = computed(() => {
  const percent = Number(rate.value?.changePercent || 0)
  return `${percent >= 0 ? '+' : ''}${percent.toFixed(2)}%`
})
const updatedText = computed(() => {
  const time = new Date(rate.value?.updatedAt || '')
  if (!rate.value?.updatedAt || Number.isNaN(time.getTime())) return '—'
  return `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')} 更新`
})

const todayPoints = computed(() =>
  props.points
    .filter((row) => row.rateType === 'sale' && row.period === 'today')
    .sort((a, b) => Number(a.sequence) - Number(b.sequence)),
)

const range = computed(() => {
  const prices = todayPoints.value.map((row) => Number(row.price)).filter((value) => Number.isFinite(value))
  if (!prices.length) return { high: '—', low: '—' }
  return { high: Math.max(...prices).toFixed(2), low: Math.min(...prices).toFixed(2) }
})

const spark = computed(() => {
  const prices = todayPoints.value.map((row) => Number(row.price)).filter((value) => Number.isFinite(value))
  if (prices.length < 2) return { points: '', last: { x: 0, y: 0 } }
  const width = 280
  const height = 72
  const pad = 4
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const span = max - min || 1
  const list = prices.map((price, index) => ({
    x: pad + (index / (prices.length - 1)) * (width - pad * 2),
    y: height - pad - ((price - min) / span) * (height - pad * 2),
  }))
  return {
    points: list.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' '),
    last: list[list.length - 1],
  }
})
</script>

<style scoped>
.price-card {
  display: flex;
  flex-direction: column;
  padding: var(--space-lg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: linear-gradient(160deg, var(--color-primary-soft), var(--bg-card) 68%);
  box-shadow: var(--shadow-sm);
}
.price-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); }
.price-live { display: inline-flex; align-items: center; gap: 6px; color: var(--text-main); font-size: var(--fs-13); font-weight: 600; }
.price-live i { width: 6px; height: 6px; border-radius: var(--radius-full); background: var(--color-success); }
.price-time { color: var(--text-muted); font-size: 11px; }
.price-value { display: flex; align-items: baseline; gap: 6px; margin-top: var(--space-lg); }
.price-value strong { color: var(--text-main); font-size: 34px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.price-value span { color: var(--text-muted); font-size: var(--fs-12); }
.price-change { display: flex; align-items: center; gap: var(--space-sm); margin-top: var(--space-sm); font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.price-change.up { color: var(--color-danger); }
.price-change.down { color: var(--color-success); }
.price-source { margin: var(--space-sm) 0 0; color: var(--text-muted); font-size: 11px; line-height: 1.5; }
.price-spark { margin-top: var(--space-md); }
.price-spark svg { display: block; width: 100%; height: 72px; }
.price-spark polyline { fill: none; stroke: var(--role-accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.price-spark circle { fill: var(--role-accent); }
.price-range { display: flex; justify-content: space-between; gap: var(--space-sm); margin-top: var(--space-sm); color: var(--text-muted); font-size: 11px; }
.price-range b { color: var(--text-main); font-weight: 500; font-variant-numeric: tabular-nums; }
.price-note { margin: auto 0 0; padding-top: var(--space-md); color: var(--text-muted); font-size: 11px; line-height: 1.6; }
</style>
