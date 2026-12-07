<template>
  <div class="alert-overview">
    <div class="metric-row">
      <MetricCard label="有效订阅用户" :value="metrics.activeSubscriptions" unit="人" hint="不含已取消订阅" />
      <MetricCard label="待触发提醒" :value="metrics.pending" unit="条" hint="目标价提醒" />
      <MetricCard label="今日触达" :value="metrics.todayDelivered" unit="次" :hint="`推送成功率 ${metrics.successRate}%`" />
      <MetricCard label="今日推送异常" :value="metrics.todayIssues" unit="条" hint="失败 + 未授权" />
    </div>

    <section class="card trend-card">
      <div class="card-head">
        <div>
          <span class="card-title">近 7 天触发与触达</span>
          <span class="card-caption">按日汇总，单位次</span>
        </div>
        <div class="legend">
          <span><i class="dot trigger"></i>触发</span>
          <span><i class="dot success"></i>推送成功</span>
        </div>
      </div>
      <div class="card-body">
        <div class="trend-chart">
          <div v-for="item in dailyStats" :key="item.date" class="trend-col">
            <div class="trend-bars">
              <span class="bar trigger" :style="{ height: `${barHeight(item.triggered)}%` }"></span>
              <span class="bar success" :style="{ height: `${barHeight(item.success)}%` }"></span>
            </div>
            <span class="trend-date">{{ item.date.slice(5) }}</span>
          </div>
        </div>
      </div>
    </section>

    <div class="overview-grid">
      <section class="card">
        <div class="card-head">
          <span class="card-title">触达来源结构</span>
          <span class="card-caption">按推送次数</span>
        </div>
        <div class="card-body">
          <div v-for="item in sourceDist" :key="item.source" class="bar-row">
            <div class="bar-head"><span>{{ item.source }}</span><strong>{{ item.count }} 次</strong></div>
            <div class="bar-track"><span class="bar-fill" :style="{ width: `${item.percent}%` }"></span></div>
            <span class="bar-percent">{{ item.percent }}%</span>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <span class="card-title">最近推送异常</span>
          <span class="card-caption">失败与未授权</span>
        </div>
        <div class="card-body issue-body">
          <div v-for="item in recentIssues" :key="item.id" class="issue-row">
            <div class="issue-main">
              <strong>{{ item.memberName }} · {{ item.source }}</strong>
              <span>{{ item.failReason }}</span>
            </div>
            <span class="issue-time">{{ formatDateTime(item.triggeredAt) }}</span>
          </div>
          <div v-if="!recentIssues.length" class="rank-empty">暂无推送异常</div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import MetricCard from '../../../framework/components/MetricCard.vue'
import { formatDate, formatDateTime } from '../../../framework/utils/datetime.js'
import { mock } from '../mock.js'

const subscriptions = ref([])
const deliveries = ref([])
const dailyStats = ref([])

function todayKey() {
  return formatDate(new Date())
}

const metrics = computed(() => {
  const activeSubscriptions = subscriptions.value.filter((item) => item.status !== '已取消').length
  const pending = subscriptions.value.filter((item) => item.status === '待触发').length
  const today = deliveries.value.filter((item) => formatDate(item.triggeredAt) === todayKey())
  const success = today.filter((item) => item.status === '成功').length
  const issues = today.filter((item) => item.status !== '成功').length
  return {
    activeSubscriptions,
    pending,
    todayDelivered: today.length,
    todayIssues: issues,
    successRate: today.length ? ((success / today.length) * 100).toFixed(1) : '0.0',
  }
})

const sourceDist = computed(() => {
  const map = new Map()
  deliveries.value.forEach((item) => {
    map.set(item.source, (map.get(item.source) || 0) + 1)
  })
  const total = deliveries.value.length || 1
  return Array.from(map, ([source, count]) => ({
    source,
    count,
    percent: Number(((count / total) * 100).toFixed(1)),
  })).sort((a, b) => b.count - a.count)
})

const recentIssues = computed(() =>
  deliveries.value.filter((item) => item.status !== '成功').slice(0, 6)
)

const maxDaily = computed(() =>
  Math.max(...dailyStats.value.map((item) => Math.max(item.triggered, item.success)), 1)
)
function barHeight(value) {
  return Math.max(4, Math.round((Number(value || 0) / maxDaily.value) * 100))
}

async function load() {
  const [subscriptionRes, deliveryRes, dailyRes] = await Promise.all([
    mock.query('priceAlertSubscriptions', { page: 1, pageSize: 10000 }),
    mock.query('priceAlertDeliveries', { page: 1, pageSize: 10000, sorter: { field: 'triggeredAt', order: 'desc' } }),
    mock.query('priceAlertDailyStats', { page: 1, pageSize: 10000 }),
  ])
  subscriptions.value = subscriptionRes.list
  deliveries.value = deliveryRes.list
  dailyStats.value = [...dailyRes.list].sort((a, b) => a.date.localeCompare(b.date))
}

onMounted(load)
</script>

<style scoped>
.alert-overview { display: flex; flex-direction: column; gap: var(--space-md); }
.metric-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-md); }
.trend-card .card-body { padding-top: 0; }
.card-caption { display: block; margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.legend { display: flex; gap: var(--space-lg); color: var(--text-secondary); font-size: var(--fs-12); }
.legend span { display: inline-flex; align-items: center; gap: var(--space-xs); }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: var(--radius-full); }
.dot.trigger { background: var(--color-info); }
.dot.success { background: var(--color-success); }
.trend-chart { display: flex; align-items: flex-end; gap: var(--space-lg); height: 180px; padding-top: var(--space-md); }
.trend-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: var(--space-sm); height: 100%; }
.trend-bars { flex: 1; display: flex; align-items: flex-end; justify-content: center; gap: 6px; width: 100%; }
.bar { display: block; width: 16px; min-height: 4px; border-radius: var(--radius-sm) var(--radius-sm) 0 0; }
.bar.trigger { background: var(--color-info); }
.bar.success { background: var(--color-success); }
.trend-date { color: var(--text-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.overview-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-md); }
.bar-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'head head' 'track percent'; align-items: center; gap: var(--space-sm); padding: var(--space-sm) 0; }
.bar-head { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); font-size: var(--fs-13); }
.bar-head strong { font-variant-numeric: tabular-nums; }
.bar-track { grid-area: track; height: 8px; border-radius: var(--radius-full); background: var(--bg-muted); overflow: hidden; }
.bar-fill { display: block; height: 100%; border-radius: var(--radius-full); background: var(--color-info); }
.bar-percent { grid-area: percent; min-width: 44px; color: var(--text-muted); font-size: var(--fs-12); text-align: right; }
.issue-body { display: flex; flex-direction: column; gap: var(--space-sm); }
.issue-row { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding: var(--space-sm) 0; border-bottom: 1px solid var(--border-lighter); }
.issue-row:last-child { border-bottom: 0; }
.issue-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.issue-main strong { font-size: var(--fs-13); }
.issue-main span { color: var(--color-danger); font-size: var(--fs-12); }
.issue-time { flex: 0 0 auto; color: var(--text-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.rank-empty { padding: var(--space-xl) 0; color: var(--text-muted); font-size: var(--fs-13); text-align: center; }
@media (max-width: 1200px) {
  .metric-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .overview-grid { grid-template-columns: 1fr; }
}
</style>
