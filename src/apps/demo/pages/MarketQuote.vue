<template>
  <div class="market-page">
    <section class="quote-hero">
      <div class="hero-main">
        <div class="hero-title">{{ hero.name }}（{{ hero.code }}）· {{ hero.channel }}</div>
        <div class="hero-price">
          <strong>{{ money(hero.price) }}</strong>
          <span>元/克</span>
        </div>
      </div>
      <div class="hero-meta">
        <div class="meta-line">
          <span>涨跌值：{{ signed(hero.changeValue) }}</span>
          <span>涨跌幅：{{ signedPercent(hero.changePercent) }}</span>
        </div>
        <div class="meta-line">
          <span>更新时间：{{ formatSeconds(hero.updatedAt) }}</span>
          <span class="meta-status">状态：<span class="tag tag-success">{{ hero.status }}</span></span>
        </div>
      </div>
    </section>

    <section class="card toolbar-card">
      <div class="toolbar-left">
        <span class="toolbar-label">行情渠道</span>
        <select v-model="channel" class="form-control channel-select">
          <option v-for="item in channels" :key="item" :value="item">{{ item }}</option>
        </select>
        <button class="btn btn-primary" type="button" @click="manualRefresh">查询</button>
      </div>
      <div class="toolbar-right">
        <label class="switch-wrap">
          <input v-model="autoRefresh" type="checkbox" class="switch-input" />
          <span class="switch-track"><span class="switch-thumb"></span></span>
          <span>自动刷新：{{ autoRefresh ? '开' : '关' }}</span>
        </label>
        <span class="refresh-note">3分钟内，每2秒刷新</span>
      </div>
    </section>

    <section class="card">
      <div class="card-head quote-head">
        <span class="quote-title">渠道原始报价</span>
      </div>
      <div class="table-wrap">
        <table class="data-table quote-table">
          <thead>
            <tr>
              <th>渠道</th>
              <th>合约代码</th>
              <th>合约名称</th>
              <th>渠道原始报价</th>
              <th>涨跌幅</th>
              <th>涨跌值</th>
              <th>更新时间</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in quotes" :key="row.code">
              <td>{{ row.channel }}</td>
              <td class="col-monospaced">{{ row.code }}</td>
              <td>
                <button v-if="row.code === 'HDI-AU9999'" class="btn-text quote-link" type="button">{{ row.name }}</button>
                <span v-else>{{ row.name }}</span>
              </td>
              <td class="col-monospaced price-cell">{{ money(row.price) }}</td>
              <td :class="changeClass(row.changePercent)">{{ signedPercent(row.changePercent) }}</td>
              <td :class="changeClass(row.changeValue)">{{ signed(row.changeValue) }}</td>
              <td class="col-monospaced">{{ formatSeconds(row.updatedAt) }}</td>
              <td><span class="tag tag-success">{{ row.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'

const channels = ['上海黄金交易所', '伦敦金银市场', '纽约商品交易所']
const channel = ref('上海黄金交易所')
const autoRefresh = ref(true)

const quotes = ref([
  {
    channel: '上海黄金交易所',
    code: 'HDI-AU9999',
    name: '厚德金',
    price: 760.24,
    changePercent: 0,
    changeValue: 0,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
  {
    channel: '上海黄金交易所',
    code: 'AU9999',
    name: '金9999',
    price: 759.80,
    changePercent: 0.12,
    changeValue: 0.91,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
  {
    channel: '上海黄金交易所',
    code: 'AU9995',
    name: '金9995',
    price: 759.55,
    changePercent: 0.10,
    changeValue: 0.76,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
  {
    channel: '伦敦金银市场',
    code: 'XAU/USD',
    name: '伦敦金',
    price: 2412.60,
    changePercent: -0.08,
    changeValue: -1.93,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
  {
    channel: '纽约商品交易所',
    code: 'GC',
    name: '纽约黄金',
    price: 2428.10,
    changePercent: 0.05,
    changeValue: 1.21,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
])

const hero = computed(() => quotes.value.find((item) => item.code === 'HDI-AU9999') || quotes.value[0])

function pad(value) {
  return String(value).padStart(2, '0')
}

function formatSeconds(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function round2(value) {
  return Math.round(value * 100) / 100
}

function signed(value) {
  const number = Number(value || 0)
  if (number > 0) return `+${money(number)}`
  if (number < 0) return `-${money(Math.abs(number))}`
  return '0'
}

function signedPercent(value) {
  const number = Number(value || 0)
  if (number > 0) return `+${money(number)}%`
  if (number < 0) return `-${money(Math.abs(number))}%`
  return '0'
}

function changeClass(value) {
  const number = Number(value || 0)
  if (number > 0) return 'change-up'
  if (number < 0) return 'change-down'
  return 'change-flat'
}

function tickQuotes() {
  const now = new Date().toISOString()
  quotes.value = quotes.value.map((item) => {
    const delta = round2((Math.random() * 0.24 + 0.02) * (Math.random() < 0.5 ? -1 : 1))
    const price = Math.max(1, round2(Number(item.price) + delta))
    const changeValue = round2(Number(item.changeValue) + delta)
    const base = price - changeValue
    const changePercent = base > 0 ? round2((changeValue / base) * 100) : 0
    return { ...item, price, changeValue, changePercent, updatedAt: now }
  })
}

function manualRefresh() {
  tickQuotes()
  showToast('行情已刷新')
}

let timer = null
let deadline = 0
function stopAuto() {
  if (timer) {
    window.clearInterval(timer)
    timer = null
  }
}
function startAuto() {
  stopAuto()
  deadline = Date.now() + 3 * 60 * 1000
  timer = window.setInterval(() => {
    if (Date.now() >= deadline) {
      autoRefresh.value = false
      stopAuto()
      return
    }
    tickQuotes()
  }, 2000)
}

watch(autoRefresh, (value) => {
  if (value) startAuto()
  else stopAuto()
})

onMounted(() => {
  if (autoRefresh.value) startAuto()
})
onBeforeUnmount(stopAuto)
</script>

<style scoped>
.market-page { display: flex; flex-direction: column; gap: var(--space-md); }
.quote-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-xl);
  padding: var(--space-2xl) var(--space-3xl);
  border-radius: var(--radius-lg);
  color: var(--text-inverse);
  background: linear-gradient(135deg, #17365d 0%, #0e2440 100%);
  box-shadow: var(--shadow-md);
}
.hero-title { font-size: var(--fs-13); opacity: 0.82; }
.hero-price { display: flex; align-items: baseline; gap: var(--space-sm); margin-top: var(--space-sm); }
.hero-price strong { font-size: 34px; line-height: 1; font-weight: 700; letter-spacing: 0.5px; }
.hero-price span { font-size: var(--fs-13); opacity: 0.78; }
.hero-meta { display: flex; flex-direction: column; align-items: flex-end; gap: var(--space-sm); font-size: var(--fs-12); opacity: 0.92; white-space: nowrap; }
.meta-line { display: flex; align-items: center; gap: var(--space-md); }
.meta-status { display: inline-flex; align-items: center; gap: 4px; }
.toolbar-card { padding: var(--space-md) var(--content-gutter); display: flex; align-items: center; justify-content: space-between; gap: var(--space-xl); }
.toolbar-left { display: flex; align-items: center; gap: var(--space-md); }
.toolbar-label { color: var(--text-secondary); font-size: var(--fs-13); white-space: nowrap; }
.channel-select { width: 180px; }
.toolbar-right { display: flex; align-items: center; gap: var(--space-lg); color: var(--text-secondary); font-size: var(--fs-13); white-space: nowrap; }
.switch-wrap { display: inline-flex; align-items: center; gap: var(--space-sm); cursor: pointer; }
.switch-input { position: absolute; opacity: 0; width: 0; height: 0; }
.switch-track { position: relative; display: inline-flex; width: 38px; height: 20px; border-radius: var(--radius-full); background: var(--border-color); transition: background 0.2s; }
.switch-thumb { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: var(--radius-full); background: var(--bg-card); box-shadow: var(--shadow-sm); transition: transform 0.2s; }
.switch-input:checked + .switch-track { background: var(--color-primary); }
.switch-input:checked + .switch-track .switch-thumb { transform: translateX(18px); }
.refresh-note { color: var(--text-muted); font-size: var(--fs-12); }
.quote-head { padding-top: var(--space-lg); padding-bottom: var(--space-md); border-bottom: 0; }
.quote-title { position: relative; padding-left: 10px; font-size: var(--fs-14); font-weight: 600; }
.quote-title::before { content: ''; position: absolute; left: 0; top: 2px; bottom: 2px; width: 3px; border-radius: var(--radius-full); background: var(--color-info); }
.quote-table th:nth-child(4),
.quote-table td:nth-child(4),
.quote-table th:nth-child(5),
.quote-table td:nth-child(5),
.quote-table th:nth-child(6),
.quote-table td:nth-child(6) { text-align: right; }
.price-cell { font-weight: 600; }
.quote-link { padding: 0; font-size: var(--fs-13); }
.change-up { color: var(--color-danger); font-variant-numeric: tabular-nums; }
.change-down { color: var(--color-success); font-variant-numeric: tabular-nums; }
.change-flat { color: var(--text-secondary); font-variant-numeric: tabular-nums; }
@media (max-width: 960px) {
  .quote-hero, .toolbar-card { flex-direction: column; align-items: stretch; }
  .hero-meta { align-items: flex-start; }
  .toolbar-right { justify-content: space-between; }
}
</style>
