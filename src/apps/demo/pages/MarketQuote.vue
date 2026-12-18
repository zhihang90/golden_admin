<template>
  <div class="market-page">
    <div class="quote-grid">
      <section class="card">
        <div class="card-head quote-head">
          <span class="quote-title">市场行情</span>
          <span class="quote-updated">更新时间：{{ tableUpdatedAt }}</span>
        </div>
        <div class="base-rate-bar">
          <div class="base-rate-main">
            <span class="base-rate-label">基础金价</span>
            <strong class="base-rate-price">¥{{ money(baseRatePrice) }}<em>/克</em></strong>
            <span class="tag" :class="baseRateTagClass">{{ baseRateSourceLabel }}</span>
          </div>
          <button class="btn btn-text btn-sm" type="button" @click="goBaseRateStrategy">管理基础金价</button>
        </div>
        <div class="quote-list">
          <div class="quote-list-head quote-row">
            <span class="row-channel">渠道</span>
            <span>合约名称</span>
            <span class="num">实时报价</span>
            <span class="num">涨跌值</span>
            <span class="num">涨跌幅</span>
            <span class="num hl-head"><span>高</span><span>低</span></span>
            <span class="num">交易状态</span>
          </div>
          <div v-for="group in quoteGroups" :key="group.key" class="quote-group">
            <div class="row-channel quote-group-label" :class="{ spanned: group.rows.length > 1 }">
              <span>{{ group.channel }}</span>
            </div>
            <div class="quote-group-rows">
              <div v-for="(row, index) in group.rows" :key="row.code" class="quote-row" :class="{ 'row-alt': index % 2 === 0 }">
                <span class="name-cell">{{ row.name }}</span>
                <span class="num price-cell">{{ fmt(row, row.price) }}</span>
                <span class="num" :class="changeClass(row.changeValue)">{{ signed(row.changeValue, row.decimals) }}</span>
                <span class="num" :class="changeClass(row.changePercent)">{{ signedPercent(row.changePercent) }}</span>
                <span class="num">
                  <span class="high-low">
                    <span class="change-up">{{ fmt(row, row.high) }}</span>
                    <span class="change-down">{{ fmt(row, row.low) }}</span>
                  </span>
                </span>
                <span class="num"><span class="tag tag-success">{{ row.status }}</span></span>
              </div>
            </div>
          </div>
        </div>
        <p class="quote-foot">数据来源：上海黄金交易所、伦敦金银市场协会（LBMA）；报价每 2 秒刷新</p>
      </section>

      <section class="card trend-section">
      <div class="card-head trend-head">
        <div class="trend-title-wrap">
          <span class="quote-title">金价走势</span>
          <span class="live-badge">实时</span>
        </div>
        <span class="trend-time">{{ nowText }} 开盘中</span>
      </div>

      <div class="category-row">
        <button
          v-for="item in categories"
          :key="item.key"
          class="category-item"
          :class="{ active: trendCategory === item.key }"
          type="button"
          @click="selectCategory(item.key)"
        >
          <span class="category-name">{{ item.label }}</span>
          <strong class="category-price" :class="changeClass(item.changePercent)">{{ money(item.price) }}</strong>
          <span v-if="item.changePercent !== null" class="category-change" :class="changeClass(item.changePercent)">{{ signedPercent(item.changePercent) }}</span>
          <span v-else class="category-change category-sub">{{ item.sub }}</span>
        </button>
      </div>

      <!-- 国内 / 国际金价：走势图 -->
      <div v-if="trendCategory !== 'physical'" class="chart-card">
        <div class="chart-card-head">
          <strong class="stat-tip" tabindex="0" :aria-label="currentSymbol.name">{{ currentSymbol.name }}
            <span class="stat-tip-pop">{{ currentSymbol.tip }}</span>
          </strong>
          <span class="chart-unit">{{ currentSymbol.unit }}</span>
        </div>
        <div class="chart-open">
          <span>今开：{{ money(currentSymbol.open) }}</span>
          <span>昨收：{{ money(currentSymbol.prevClose) }}</span>
        </div>
        <div class="chart-wrap">
          <svg :viewBox="`0 0 ${chartBox.width} ${chartBox.height}`" role="img" :aria-label="`${currentSymbol.name}走势图`">
            <g v-for="line in chartBox.grid" :key="line.y">
              <line class="grid-line" :x1="chartBox.padLeft" :x2="chartBox.width - chartBox.padRight" :y1="line.y" :y2="line.y" />
              <text class="axis-value" :x="chartBox.padLeft - 8" :y="line.y + 4" text-anchor="end">{{ line.label }}</text>
            </g>
            <template v-if="chartBox.baselineY !== null">
              <line class="baseline-line" :x1="chartBox.padLeft" :x2="chartBox.width - chartBox.padRight" :y1="chartBox.baselineY" :y2="chartBox.baselineY" />
              <text class="baseline-label" :x="chartBox.width - chartBox.padRight" :y="chartBox.baselineLabelY" text-anchor="end">昨收</text>
            </template>
            <polyline class="trend-line" :points="chartBox.points" />
            <text
              v-for="label in chartBox.xLabels"
              :key="label.text"
              class="axis-label"
              :x="label.x"
              :y="chartBox.height - 8"
              :text-anchor="label.anchor"
            >{{ label.text }}</text>
          </svg>
        </div>
        <div class="range-tabs">
          <button
            v-for="tab in rangeTabs"
            :key="tab"
            type="button"
            class="range-tab"
            :class="{ active: trendRange === tab }"
            @click="selectRange(tab)"
          >{{ tab }}</button>
        </div>
      </div>

      <!-- 黄金实物：投资金条报价 -->
      <div v-else class="physical-card">
        <div class="physical-head">
          <strong>投资金条</strong>
          <span>实时金价参考上海黄金交易所金价</span>
        </div>
        <div class="physical-table">
          <div class="physical-row physical-thead">
            <span>克重</span><span>实时金价</span><span>工费/克</span><span>销售价（元）</span>
          </div>
          <div v-for="row in physicalBars" :key="row.grams" class="physical-row">
            <span>{{ row.grams }}</span>
            <span>{{ money(physicalPrice) }}</span>
            <span class="fee">{{ row.fee }}</span>
            <span class="sale">{{ money((physicalPrice + row.fee) * row.grams) }}</span>
          </div>
        </div>
      </div>
    </section>
    </div>

    <section class="card news-card">
      <div class="card-head news-head">
        <div class="news-head-left">
          <span class="quote-title">资讯与快讯</span>
          <span class="news-hint">用户端「资讯」栏目展示内容，上架后即时生效</span>
        </div>
        <div class="news-head-right">
          <div class="news-filter">
            <button
              v-for="item in newsFilters"
              :key="item.value"
              type="button"
              class="news-filter-btn"
              :class="{ active: newsFilter === item.value }"
              @click="selectNewsFilter(item.value)"
            >{{ item.label }}<span class="news-filter-count">{{ countByKind(item.value) }}</span></button>
          </div>
          <button class="btn btn-primary btn-sm" type="button" @click="openNewsEditor()">新增资讯</button>
        </div>
      </div>

      <div class="news-body">
        <ProTable
          :columns="newsColumns"
          :data="pagedNews"
          :page="newsPage"
          :page-size="newsPageSize"
          :page-sizes="[5, 10, 20]"
          :total="filteredNews.length"
          :column-setting="false"
          empty-text="暂无资讯内容"
          @update:page="newsPage = $event"
          @update:page-size="changeNewsPageSize"
        >
          <template #cell-title="{ row }">
            <div class="news-cell">
              <span class="news-cover">
                <img v-if="row.cover" :src="row.cover" :alt="row.title" />
                <span v-else class="news-cover-fallback">{{ row.kind === '快讯' ? '快' : '资' }}</span>
              </span>
              <span class="news-title-wrap">
                <strong class="news-title">{{ row.title }}</strong>
                <span class="news-meta">{{ row.source || '—' }} · {{ formatDateTime(row.publishAt) }}</span>
              </span>
            </div>
          </template>
          <template #cell-kind="{ value }">
            <span class="tag" :class="value === '快讯' ? 'tag-warning' : 'tag-info'">{{ value }}</span>
          </template>
          <template #cell-status="{ value }">
            <span class="tag" :class="value === '已上架' ? 'tag-success' : 'tag-gray'">{{ value }}</span>
          </template>
          <template #cell-actions="{ row }">
            <div class="cell-actions">
              <button class="btn btn-text btn-sm" type="button" @click="openNewsEditor(row)">编辑</button>
              <button
                v-if="row.status === '已上架'"
                class="btn btn-text btn-sm danger"
                type="button"
                @click="toggleNewsStatus(row)"
              >下架</button>
              <button v-else class="btn btn-text btn-sm" type="button" @click="toggleNewsStatus(row)">上架</button>
            </div>
          </template>
        </ProTable>
      </div>
    </section>

    <ProModal
      v-model:visible="newsEditorVisible"
      height="min(calc(100vh - 48px), 800px)"
      :title="newsEditingId ? '编辑资讯' : '新增资讯'"
      width="820px"
      :confirm-loading="newsSaving"
      confirm-text="保存"
      @confirm="submitNews"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>标题</label>
          <input v-model="newsForm.title" class="form-control" type="text" maxlength="60" placeholder="请输入资讯标题" />
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label">内容类型</label>
            <ProSelect v-model="newsForm.kind" class="form-control">
              <option value="资讯">资讯</option>
              <option value="快讯">快讯</option>
            </ProSelect>
          </div>
          <div class="form-item">
            <label class="form-label">来源</label>
            <input v-model="newsForm.source" class="form-control" type="text" maxlength="20" placeholder="如：证券时报网" />
          </div>
          <div class="form-item">
            <label class="form-label">发布时间</label>
            <input v-model="newsForm.publishAt" class="form-control" type="datetime-local" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">封面图</label>
          <div class="cover-uploader">
            <button v-if="newsForm.cover" class="cover-box" type="button" @click="pickNewsCover">
              <img :src="newsForm.cover" alt="封面预览" />
              <span class="cover-mask">更换图片</span>
            </button>
            <button v-else class="cover-empty" type="button" @click="pickNewsCover">
              <span class="cover-plus">+</span>
              <span>上传封面图</span>
            </button>
            <div class="cover-hint">
              <span>用于用户端列表右侧缩略图，建议尺寸 800×600，单张不超过 5MB</span>
              <button v-if="newsForm.cover" class="btn btn-text danger" type="button" @click="newsForm.cover = ''">移除图片</button>
            </div>
            <input ref="newsCoverInput" class="cover-file" type="file" accept="image/*" @change="onNewsCoverChange" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>正文</label>
          <RichTextEditor v-model="newsForm.content" placeholder="请输入资讯正文，支持小标题、列表、加粗、表格与图片" />
        </div>
        <p v-if="newsError" class="fs-12 text-red">{{ newsError }}</p>
      </div>
    </ProModal>

    <BaseRateStrategy v-model:visible="baseRateModalVisible" @saved="loadBaseRate" />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import BaseRateStrategy from './BaseRateStrategy.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProTable from '../../../framework/components/ProTable.vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { isEmptyHtml } from '../../../framework/utils/richText.js'
import { mock } from '../mock.js'

const RichTextEditor = defineAsyncComponent(() => import('../../../framework/components/RichTextEditor.vue'))

const quotes = ref([
  {
    channel: '国内行情',
    code: 'AU9999',
    name: '黄金9999',
    price: 759.80,
    high: 761.30,
    low: 758.64,
    changePercent: 0.12,
    changeValue: 0.91,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
  {
    channel: '国际行情',
    code: 'XAU/USD',
    name: '伦敦金',
    price: 2412.60,
    high: 2418.20,
    low: 2409.69,
    changePercent: -0.08,
    changeValue: -1.93,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
  {
    channel: '国际行情',
    code: 'GC',
    name: '纽约黄金',
    price: 2428.10,
    high: 2432.50,
    low: 2422.30,
    changePercent: 0.05,
    changeValue: 1.21,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
  {
    channel: '国际行情',
    code: 'USDCNH',
    name: '离岸美金人民币',
    price: 7.0892,
    high: 7.1021,
    low: 7.0718,
    decimals: 4,
    step: 0.0025,
    changePercent: -0.05,
    changeValue: -0.0035,
    updatedAt: new Date().toISOString(),
    status: '开盘',
  },
])

// 实物黄金 = 国内行情（上海黄金交易所）+ 8 元/克
const PHYSICAL_MARKUP = 8
const physicalQuote = computed(() => {
  const domestic = quotes.value.find((item) => item.code === 'AU9999') || quotes.value[0]
  return {
    channel: '实物黄金',
    code: 'AU9999-PHYSICAL',
    name: '黄金9999',
    price: round2(Number(domestic.price) + PHYSICAL_MARKUP),
    high: round2(Number(domestic.high) + PHYSICAL_MARKUP),
    low: round2(Number(domestic.low) + PHYSICAL_MARKUP),
    changePercent: domestic.changePercent,
    changeValue: domestic.changeValue,
    status: domestic.status,
  }
})
const quoteGroups = computed(() => {
  const intl = quotes.value.filter((item) => item.channel === '国际行情')
  const domestic = quotes.value.find((item) => item.code === 'AU9999') || quotes.value[0]
  return [
    { key: 'physical', channel: physicalQuote.value.channel, rows: [physicalQuote.value] },
    { key: 'domestic', channel: domestic.channel, rows: [domestic] },
    { key: 'intl', channel: '国际行情', rows: intl },
  ]
})

const tableUpdatedAt = ref(formatClock(new Date()))

const trendCategory = ref('domestic')
const trendRange = ref('分时')
const rangeTabs = ['分时', '近1月', '近3月', '近6月', '近1年']

const domesticQuote = computed(() => quotes.value.find((item) => item.code === 'AU9999') || quotes.value[0])
const globalQuote = computed(() => quotes.value.find((item) => item.code === 'XAU/USD') || quotes.value[3])

// 黄金实物 = 国内金价 + 品牌溢价
const PHYSICAL_PREMIUM = 41
const physicalPrice = computed(() => round2(Number(domesticQuote.value.price) + PHYSICAL_PREMIUM))

const categories = computed(() => [
  { key: 'domestic', label: '国内金价', price: domesticQuote.value.price, changePercent: domesticQuote.value.changePercent },
  { key: 'global', label: '国际金价', price: globalQuote.value.price, changePercent: globalQuote.value.changePercent },
  { key: 'physical', label: '投资金条', price: physicalPrice.value, changePercent: domesticQuote.value.changePercent, sub: '安盛华' },
])

const SYMBOLS = {
  domestic: { name: '黄金9999', unit: '元/克', tip: '以上海黄金交易所 AU9999 合约为准', base: () => Number(domesticQuote.value.price) },
  global: { name: '伦敦金', unit: '美元/盎司', tip: '以伦敦金银市场 XAU/USD 现货报价为准', base: () => Number(globalQuote.value.price) },
}
const currentSymbol = computed(() => {
  const symbol = SYMBOLS[trendCategory.value]
  const base = symbol.base()
  return {
    ...symbol,
    open: round2(base * 0.998),
    prevClose: round2(base * 0.9975),
  }
})

const physicalBars = [
  { grams: 100, fee: 4 },
  { grams: 200, fee: 3 },
  { grams: 500, fee: 3 },
  { grams: 1000, fee: 2 },
]

// 走势图数据：随机游走生成，分时跟随实时价滚动
const seriesMap = ref({})
const POINTS = 48

function makeSeries(base, volatility) {
  const points = []
  let value = base * (0.996 + Math.random() * 0.004)
  for (let index = 0; index < POINTS; index += 1) {
    value = Math.max(1, round2(value + (Math.random() - 0.48) * volatility))
    points.push(value)
  }
  points[POINTS - 1] = round2(base)
  return points
}

function ensureSeries(category, range) {
  const key = `${category}:${range}`
  if (!seriesMap.value[key]) {
    const volatility = range === '分时' ? 1.6 : range === '近1月' ? 6 : 14
    seriesMap.value = { ...seriesMap.value, [key]: makeSeries(SYMBOLS[category].base(), volatility) }
  }
  return seriesMap.value[key]
}

function selectCategory(key) {
  trendCategory.value = key
  if (key !== 'physical') ensureSeries(key, trendRange.value)
}

function selectRange(tab) {
  trendRange.value = tab
  ensureSeries(trendCategory.value, tab)
}

const chartBox = computed(() => {
  const series = ensureSeries(trendCategory.value, trendRange.value)
  const width = 720
  const height = 240
  const padLeft = 64
  const padRight = 16
  const padTop = 12
  const padBottom = 28
  const innerWidth = width - padLeft - padRight
  const innerHeight = height - padTop - padBottom
  const prevClose = Number(currentSymbol.value.prevClose)
  // 纵轴区间纳入昨收，保证基准线始终可见
  const min = Math.min(...series, prevClose)
  const max = Math.max(...series, prevClose)
  const span = max - min || 1
  const yAt = (value) => padTop + innerHeight - ((value - min) / span) * innerHeight
  const points = series.map((value, index) => `${(padLeft + (index / (series.length - 1)) * innerWidth).toFixed(1)},${yAt(value).toFixed(1)}`).join(' ')
  // 刻度自上而下由高到低
  const grid = [1, 0.75, 0.5, 0.25, 0].map((ratio) => ({
    y: padTop + innerHeight * (1 - ratio),
    label: money(round2(min + span * ratio)),
  }))
  const baselineY = yAt(prevClose)
  const baselineLabelY = baselineY < padTop + 16 ? baselineY + 13 : baselineY - 5
  const xLabels = axisLabels().map((text, index) => ({
    text,
    x: index === 0 ? padLeft : index === 1 ? padLeft + innerWidth / 2 : width - padRight,
    anchor: index === 0 ? 'start' : index === 1 ? 'middle' : 'end',
  }))
  return { width, height, padLeft, padRight, points, grid, baselineY, baselineLabelY, xLabels }
})

// x 轴刻度：分时显示交易时刻，其它区间显示对应日期范围
const INTRADAY_LABELS = ['09:30', '12:50', '16:00']
const RANGE_DAYS = { 近1月: 30, 近3月: 90, 近6月: 182, 近1年: 365 }

function axisLabels() {
  const days = RANGE_DAYS[trendRange.value]
  if (!days) return INTRADAY_LABELS
  const now = new Date()
  const withYear = days > 200
  const at = (offset) => new Date(now.getTime() - offset * 24 * 60 * 60 * 1000)
  const format = (date) => withYear
    ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
    : `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return [format(at(days)), format(at(days / 2)), format(now)]
}

const nowText = ref(formatClock(new Date()))
// 用于判断当前是否处于交易时段，随报价刷新同步更新
const clock = ref(new Date())

function pad(value) {
  return String(value).padStart(2, '0')
}

function formatClock(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function round2(value) {
  return Math.round(value * 100) / 100
}

function fmt(row, value) {
  const decimals = Number(row?.decimals || 0)
  return decimals > 0 ? Number(value || 0).toFixed(decimals) : money(value)
}

function signed(value, decimals = 0) {
  const number = Number(value || 0)
  const text = decimals > 0 ? Math.abs(number).toFixed(decimals) : money(Math.abs(number))
  if (number > 0) return `+${text}`
  if (number < 0) return `-${text}`
  return decimals > 0 ? Number(0).toFixed(decimals) : '0'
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
  nowText.value = formatClock(new Date())
  clock.value = new Date()
  tableUpdatedAt.value = nowText.value
  quotes.value = quotes.value.map((item) => {
    const decimals = Number(item.decimals || 0)
    const step = Number(item.step || 0.26)
    const delta = decimals > 0
      ? Number(((Math.random() * step * 2 - step) * 0.4).toFixed(decimals))
      : round2((Math.random() * 0.24 + 0.02) * (Math.random() < 0.5 ? -1 : 1))
    const price = Math.max(0.0001, decimals > 0 ? Number((Number(item.price) + delta).toFixed(decimals)) : Math.max(1, round2(Number(item.price) + delta)))
    const changeValue = decimals > 0 ? Number((Number(item.changeValue) + delta).toFixed(decimals)) : round2(Number(item.changeValue) + delta)
    const base = price - changeValue
    const changePercent = base > 0 ? round2((changeValue / base) * 100) : 0
    return {
      ...item,
      price,
      changeValue,
      changePercent,
      high: decimals > 0 ? Number(Math.max(Number(item.high || price), price).toFixed(decimals)) : round2(Math.max(Number(item.high || price), price)),
      low: decimals > 0 ? Number(Math.min(Number(item.low || price), price).toFixed(decimals)) : round2(Math.min(Number(item.low || price), price)),
      updatedAt: now,
    }
  })
  // 分时图跟随最新价滚动
  const key = `${trendCategory.value}:分时`
  const series = seriesMap.value[key]
  if (series) {
    const next = [...series.slice(1), round2(SYMBOLS[trendCategory.value].base())]
    seriesMap.value = { ...seriesMap.value, [key]: next }
  }
}

let timer = null
onMounted(() => {
  ensureSeries('domestic', '分时')
  ensureSeries('global', '分时')
  timer = window.setInterval(tickQuotes, 2000)
  loadBaseRate()
  loadNews()
})
onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer)
})

/* ---------- 基础金价（交易时段跟随 / 休盘兜底 / 临时锁价） ---------- */

const baseRateConfig = ref(null)
const baseRateStrategies = ref([])

async function loadBaseRate() {
  try {
    const [config, rules] = await Promise.all([
      mock.get('baseRateConfig', 'global'),
      mock.query('baseRateStrategies', { page: 1, pageSize: 100, sorter: { field: 'priority', order: 'asc' } }),
    ])
    baseRateConfig.value = config
    baseRateStrategies.value = rules.list
  } catch (error) {
    console.error('[MarketQuote] 基础金价加载失败', error)
  }
}

function minutesOf(text) {
  const [hour, minute] = String(text || '').split(':').map(Number)
  return (Number(hour) || 0) * 60 + (Number(minute) || 0)
}

const tradingNow = computed(() => {
  const schedule = baseRateConfig.value?.schedule
  if (!schedule) return false
  const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  const now = clock.value
  const current = now.getHours() * 60 + now.getMinutes()
  const today = schedule[WEEKDAY_KEYS[now.getDay()]] || []
  const prev = schedule[WEEKDAY_KEYS[(now.getDay() + 6) % 7]] || []
  const inToday = today.some((item) => {
    const start = minutesOf(item.start)
    const end = minutesOf(item.end)
    return end > start ? current >= start && current < end : current >= start
  })
  // 昨日跨天时段（夜盘）延续到今天凌晨的部分
  const inPrevOvernight = prev.some((item) => minutesOf(item.end) <= minutesOf(item.start) && current < minutesOf(item.end))
  return inToday || inPrevOvernight
})

// 交易时段取实时价（可按比例 / 金额浮动），休盘与接口异常共用「兜底」策略
// 各场景按实时市价命中的价格区间取规则；仅在勾选（启用）的规则中匹配
function ruleEnabled(rule) {
  return Number(rule.enabled) !== 0
}
function ruleInRange(rule, price) {
  if (rule.isDefault || !ruleEnabled(rule)) return false
  const min = rule.rangeMin === '' || rule.rangeMin === null || rule.rangeMin === undefined ? Number.NEGATIVE_INFINITY : Number(rule.rangeMin)
  const max = rule.rangeMax === '' || rule.rangeMax === null || rule.rangeMax === undefined ? Number.POSITIVE_INFINITY : Number(rule.rangeMax)
  return price > min && price <= max
}
function matchStrategy(sceneType, price) {
  const list = baseRateStrategies.value.filter((item) => item.triggerType === sceneType && ruleEnabled(item))
  return list.find((item) => ruleInRange(item, price)) || list.find((item) => item.isDefault) || null
}
const tradingRule = computed(() => matchStrategy('trading', Number(domesticQuote.value.price)))
const fallbackRule = computed(() => matchStrategy('closed', Number(domesticQuote.value.price)))

const RATIO_MODES = ['realtimeRatio', 'recentRatio']
const OFFSET_MODES = ['realtimeOffset', 'recentOffset', 'offset']

function rulePrice(rule, live, last) {
  if (!rule) return round2(live)
  const mode = rule.valueMode || 'realtime'
  const base = mode.startsWith('realtime') ? live : last
  if (mode === 'fixed') return round2(Number(rule.fixedPrice) > 0 ? Number(rule.fixedPrice) : base)
  if (RATIO_MODES.includes(mode)) return round2(base * (1 + Number(rule.ratio || 0) / 100))
  if (OFFSET_MODES.includes(mode)) return round2(base + Number(rule.offset || 0))
  return round2(base)
}

// 临时锁价只在有效时间内生效，到期自动回到场景规则
const lockedNow = computed(() => {
  const config = baseRateConfig.value
  if (!config || config.currentSource !== 'locked' || !(Number(config.lockedPrice) > 0)) return false
  const now = clock.value.getTime()
  const start = config.lockStartAt ? new Date(config.lockStartAt).getTime() : 0
  const end = config.lockUntil ? new Date(config.lockUntil).getTime() : Number.POSITIVE_INFINITY
  return now >= start && now <= end
})
const baseRateSource = computed(() => {
  if (lockedNow.value) return 'locked'
  return tradingNow.value ? 'market' : 'fallback'
})

const baseRatePrice = computed(() => {
  const config = baseRateConfig.value
  const live = Number(domesticQuote.value.price)
  if (!config) return live
  if (baseRateSource.value === 'locked') return Number(config.lockedPrice)
  const last = Number(config.lastPrice || live)
  if (baseRateSource.value === 'market') return rulePrice(tradingRule.value, live, last)
  return rulePrice(fallbackRule.value, live, last)
})

const baseRateSourceLabel = computed(() => {
  if (baseRateSource.value === 'locked') return '人工锁价'
  return baseRateSource.value === 'market' ? '交易时段' : '休盘时段'
})

const baseRateTagClass = computed(() => (
  baseRateSource.value === 'market' && (tradingRule.value?.valueMode || 'realtime') === 'realtime'
    ? 'tag-success'
    : 'tag-warning'
))

// 基础金价策略内容较多，统一用弹层管理，行情页只做状态展示
const baseRateModalVisible = ref(false)

function goBaseRateStrategy() {
  baseRateModalVisible.value = true
}

/* ---------- 资讯与快讯 ---------- */

const newsRows = ref([])
const newsFilter = ref('全部')
const newsFilters = [
  { label: '全部', value: '全部' },
  { label: '资讯', value: '资讯' },
  { label: '快讯', value: '快讯' },
]
const newsColumns = [
  { key: 'title', label: '标题', minWidth: 380 },
  { key: 'kind', label: '类型', width: 90 },
  { key: 'status', label: '资讯状态', width: 100 },
  { key: 'actions', label: '操作', width: 130, align: 'right' },
]

const filteredNews = computed(() => newsFilter.value === '全部'
  ? newsRows.value
  : newsRows.value.filter((row) => row.kind === newsFilter.value))

const newsPage = ref(1)
const newsPageSize = ref(5)

const pagedNews = computed(() => {
  const start = (newsPage.value - 1) * newsPageSize.value
  return filteredNews.value.slice(start, start + newsPageSize.value)
})

function selectNewsFilter(value) {
  newsFilter.value = value
  newsPage.value = 1
}

function changeNewsPageSize(size) {
  newsPageSize.value = Number(size) || 5
  newsPage.value = 1
}

/** 数据变化后页码越界时回落到最后一页 */
function clampNewsPage() {
  const maxPage = Math.max(1, Math.ceil(filteredNews.value.length / newsPageSize.value))
  if (newsPage.value > maxPage) newsPage.value = maxPage
}

function countByKind(kind) {
  if (kind === '全部') return newsRows.value.length
  return newsRows.value.filter((row) => row.kind === kind).length
}

async function loadNews() {
  try {
    const result = await mock.query('newsArticles', {
      page: 1,
      pageSize: 1000,
      sorter: { field: 'publishAt', order: 'desc' },
    })
    newsRows.value = result.list
    clampNewsPage()
  } catch (error) {
    console.error('[MarketQuote] 资讯加载失败', error)
  }
}

const newsEditorVisible = ref(false)
const newsEditingId = ref('')
const newsSaving = ref(false)
const newsError = ref('')
const newsCoverInput = ref(null)
const newsForm = reactive({ title: '', kind: '资讯', source: '', cover: '', content: '', publishAt: '' })

/** ISO 时间 → datetime-local 输入值 */
function toLocalInput(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function openNewsEditor(row = null) {
  newsEditingId.value = row?.id || ''
  newsError.value = ''
  newsForm.title = row?.title || ''
  newsForm.kind = row?.kind || '资讯'
  newsForm.source = row?.source || ''
  newsForm.cover = row?.cover || ''
  newsForm.content = row?.content || ''
  newsForm.publishAt = toLocalInput(row?.publishAt)
  newsEditorVisible.value = true
}

function pickNewsCover() {
  newsCoverInput.value?.click()
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function compressImage(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 800 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}

async function onNewsCoverChange(event) {
  const [file] = event.target.files || []
  event.target.value = ''
  if (!file || !file.type.startsWith('image/')) return
  if (file.size > 5 * 1024 * 1024) {
    newsError.value = '封面图超过 5MB，请压缩后重试'
    return
  }
  newsError.value = ''
  newsForm.cover = await compressImage(await readImageFile(file))
}

async function submitNews() {
  newsError.value = ''
  if (!newsForm.title.trim()) {
    newsError.value = '请填写标题'
    return
  }
  const content = isEmptyHtml(newsForm.content) ? '' : newsForm.content.trim()
  if (!content) {
    newsError.value = '请填写正文内容'
    return
  }
  newsSaving.value = true
  try {
    const now = new Date().toISOString()
    const payload = {
      title: newsForm.title.trim(),
      kind: newsForm.kind,
      source: newsForm.source.trim(),
      cover: newsForm.cover.trim(),
      content,
      publishAt: newsForm.publishAt ? new Date(newsForm.publishAt).toISOString() : now,
      updatedAt: now,
    }
    if (newsEditingId.value) {
      await mock.update('newsArticles', newsEditingId.value, payload)
    } else {
      await mock.create('newsArticles', {
        ...payload,
        id: `NA${Date.now()}`,
        status: '已下架',
        createdAt: now,
      })
    }
    newsEditorVisible.value = false
    // 新增内容按发布时间倒序排在首页，保存后回到第一页
    if (!newsEditingId.value) newsPage.value = 1
    await loadNews()
  } catch (error) {
    console.error('[MarketQuote] 保存资讯失败', error)
    newsError.value = error.message || '保存失败，请重试'
  } finally {
    newsSaving.value = false
  }
}

async function toggleNewsStatus(row) {
  const status = row.status === '已上架' ? '已下架' : '已上架'
  try {
    await mock.update('newsArticles', row.id, { status, updatedAt: new Date().toISOString() })
    await loadNews()
  } catch (error) {
    console.error('[MarketQuote] 更新资讯状态失败', error)
  }
}
</script>

<style scoped>
.market-page { display: flex; flex-direction: column; gap: var(--space-md); }
.quote-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); align-items: stretch; }
.quote-grid > section { display: flex; flex-direction: column; min-height: 0; }
.trend-section { min-width: 0; overflow-y: auto; }
.quote-head { padding-top: var(--space-lg); padding-bottom: var(--space-md); border-bottom: 0; display: flex; align-items: center; justify-content: space-between; gap: var(--space-lg); }
.quote-title { position: relative; padding-left: 10px; font-size: var(--fs-14); font-weight: 600; }
.quote-title::before { content: ''; position: absolute; left: 0; top: 2px; bottom: 2px; width: 3px; border-radius: var(--radius-full); background: var(--color-info); }
.quote-updated { color: var(--text-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }

/* 基础金价状态条 */
.base-rate-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-sm) var(--space-lg); padding: var(--space-md) var(--content-gutter); border-bottom: 1px solid var(--border-light); background: var(--bg-muted); }
.base-rate-main { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-sm); min-width: 0; }
.base-rate-label { color: var(--text-muted); font-size: var(--fs-12); }
.base-rate-price { color: var(--text-main); font-size: 20px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
.base-rate-price em { margin-left: 3px; color: var(--text-muted); font-size: var(--fs-12); font-style: normal; font-weight: 400; }

/* 资讯与快讯 */
.news-card { min-width: 0; }
.news-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-md); padding-top: var(--space-lg); padding-bottom: var(--space-md); }
.news-head-left { display: flex; align-items: baseline; gap: var(--space-md); }
.news-hint { color: var(--text-muted); font-size: var(--fs-12); }
.news-head-right { display: flex; align-items: center; gap: var(--space-md); }
.news-filter { display: inline-flex; gap: 2px; padding: 2px; border-radius: var(--radius-full); background: var(--bg-muted); }
.news-filter-btn { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 12px; border: 0; border-radius: var(--radius-full); background: transparent; color: var(--text-secondary); font-family: inherit; font-size: var(--fs-12); cursor: pointer; }
.news-filter-btn.active { background: var(--bg-card); color: var(--text-main); font-weight: 600; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08); }
.news-filter-count { color: var(--text-muted); font-variant-numeric: tabular-nums; }
.news-body { padding: 0 var(--content-gutter) var(--space-md); }
.news-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.news-cover { flex: 0 0 84px; width: 84px; height: 56px; overflow: hidden; border-radius: var(--radius-sm); background: var(--bg-muted); }
.news-cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
.news-cover-fallback { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; color: var(--text-muted); font-size: var(--fs-12); }
.news-title-wrap { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.news-title { overflow: hidden; color: var(--text-main); font-size: var(--fs-13); font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.news-meta { color: var(--text-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }

/* 封面上传（与内容管理同款） */
.cover-uploader { display: flex; align-items: flex-start; gap: var(--space-md); }
.cover-box { position: relative; flex: 0 0 168px; width: 168px; height: 104px; padding: 0; overflow: hidden; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); cursor: pointer; }
.cover-box img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cover-mask { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.45); color: #fff; font-size: var(--fs-12); opacity: 0; transition: opacity 0.15s; }
.cover-box:hover .cover-mask { opacity: 1; }
.cover-empty { display: flex; flex: 0 0 168px; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-xs); width: 168px; height: 104px; border: 1px dashed var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; }
.cover-empty:hover { border-color: var(--color-primary); color: var(--color-primary); }
.cover-plus { font-size: 22px; line-height: 1; }
.cover-hint { display: flex; flex-direction: column; gap: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.cover-file { display: none; }
/* 市场行情：分组列表（渠道为左侧纵向分组标签，多行渠道自然纵向合并） */
.quote-list {
  /* 表头与数据行共用列宽，渠道列宽度与左侧分组标签一致；左右留白对齐卡片标题 */
  --quote-channel-w: 84px;
  --quote-num-cols: 84px 64px 64px 70px 52px;
  flex: 1; min-height: 0; overflow: auto; padding: 0 var(--content-gutter) var(--space-md);
  /* 分组在可用高度内均匀分布，避免内容顶到上方、底部大片留白 */
  display: flex; flex-direction: column; justify-content: space-between;
}
.quote-list > * { flex: 0 0 auto; }
.quote-row { display: grid; grid-template-columns: minmax(110px, 1fr) var(--quote-num-cols); align-items: center; gap: var(--space-md); margin: 0 calc(-1 * var(--space-md)); padding: var(--space-md); border-bottom: 1px dashed var(--border-lighter); }
.quote-row .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; font-family: var(--font-mono); font-size: var(--fs-13); }
.quote-row .num:not(.price-cell) { font-family: var(--font-base); }
.quote-row .name-cell { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.quote-list-head { grid-template-columns: var(--quote-channel-w) minmax(110px, 1fr) var(--quote-num-cols); color: var(--text-muted); font-size: var(--fs-12); border-bottom: 1px solid var(--border-light); }
.quote-list-head > span { white-space: nowrap; }
.quote-list-head .num { font-family: var(--font-base); }
.hl-head { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; line-height: 1.2; }
.quote-group { display: flex; align-items: stretch; gap: var(--space-md); margin: 0 calc(-1 * var(--space-md)); padding: 0 var(--space-md); border-bottom: 1px solid var(--border-light); }
.quote-group:last-child { border-bottom: 0; }
.quote-group-label { flex: 0 0 var(--quote-channel-w); width: var(--quote-channel-w); display: flex; align-items: center; padding: var(--space-md) 0; color: var(--text-main); font-size: var(--fs-13); }
.quote-group-label.spanned { position: relative; }
.quote-group-rows { flex: 1; min-width: 0; }
.quote-group-rows .quote-row { border-bottom: 1px dashed var(--border-lighter); }
.quote-group-rows .quote-row:last-child { border-bottom: 0; }
.quote-group-rows .quote-row.row-alt { background: var(--bg-muted); border-radius: var(--radius-sm); }
.quote-foot { margin: 0; padding: var(--space-md) var(--content-gutter); border-top: 1px solid var(--border-lighter); color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.price-cell { font-weight: 600; }
.high-low { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; line-height: 1.2; }
.change-up { color: var(--color-danger); font-variant-numeric: tabular-nums; }
.change-down { color: var(--color-success); font-variant-numeric: tabular-nums; }
.change-flat { color: var(--text-secondary); font-variant-numeric: tabular-nums; }

/* 实时金价走势 */
.trend-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-lg); padding-top: var(--space-lg); }
.trend-title-wrap { display: flex; align-items: center; gap: var(--space-sm); }
.live-badge { padding: 1px 8px; border-radius: var(--radius-full); background: var(--color-primary-soft); color: var(--color-primary); font-size: var(--fs-12); }
.trend-time { color: var(--text-muted); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.category-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-sm); padding: 0 var(--content-gutter); margin-top: var(--space-md); }
.category-item { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); text-align: left; cursor: pointer; transition: background 0.15s, border-color 0.15s; }
.category-item:hover { border-color: var(--color-primary); background: var(--bg-muted); }
.category-item.active { background: var(--color-primary-soft); border-color: var(--color-primary); }
.category-name { color: var(--text-secondary); font-size: var(--fs-13); }
.category-price { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.category-change { font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.category-sub { color: var(--text-muted); }

/* 走势图卡 */
.chart-card { margin: var(--space-md) 0 0; padding: var(--space-md) var(--content-gutter) var(--space-lg); border-top: 1px solid var(--border-light); }
.chart-card-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.chart-card-head strong { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-15); }
.chart-unit { color: var(--text-muted); font-size: var(--fs-12); }
.chart-open { display: flex; justify-content: flex-start; gap: var(--space-xl); margin-top: var(--space-sm); color: var(--text-secondary); font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.chart-wrap { margin-top: var(--space-sm); overflow-x: auto; }
.chart-wrap svg { display: block; width: 100%; min-width: 560px; }
.grid-line { stroke: var(--border-light); stroke-width: 1; stroke-dasharray: 4 4; }
.baseline-line { stroke: var(--border-color); stroke-width: 1; stroke-dasharray: 2 4; }
.baseline-label { fill: var(--text-muted); font-size: 10px; font-family: var(--font-base); }
.axis-value, .axis-label { fill: var(--text-muted); font-size: 11px; font-family: var(--font-base); }
.trend-line { fill: none; stroke: var(--color-primary); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.range-tabs { display: flex; gap: var(--space-sm); margin-top: var(--space-md); }
.range-tab { height: 28px; padding: 0 var(--space-md); border: 1px solid var(--border-lighter); border-radius: var(--radius-full); background: var(--bg-card); color: var(--text-secondary); font-size: var(--fs-12); cursor: pointer; }
.range-tab.active { border-color: var(--color-primary); background: var(--color-primary-soft); color: var(--color-primary); font-weight: 500; }

/* tips（与会员详情持仓卡同款样式） */
.stat-tip { position: relative; cursor: help; }
/* 小号说明图标：贴在指标名后，弱化存在感 */
.stat-tip::after {
  content: 'i';
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  margin-left: 3px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--text-muted);
  opacity: 0.45;
  font-size: 9px;
  font-style: normal;
  font-weight: 500;
  line-height: 1;
  vertical-align: 1px;
  transition: opacity 0.15s ease, color 0.15s ease;
}
.stat-tip:hover::after { color: var(--color-primary); opacity: 1; }
.stat-tip-pop { display: none; position: absolute; bottom: calc(100% + 8px); left: 0; width: 260px; padding: 10px 12px; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); box-shadow: var(--shadow-md); color: var(--text-secondary); font-size: var(--fs-12); font-weight: 400; line-height: 1.8; text-align: left; white-space: normal; z-index: 10; }
.stat-tip:hover .stat-tip-pop, .stat-tip:focus .stat-tip-pop { display: block; }

/* 投资金条 */
.physical-card { margin: var(--space-md) 0 0; padding: var(--space-md) var(--content-gutter) var(--space-lg); border-top: 1px solid var(--border-light); }
.physical-head { display: flex; align-items: baseline; gap: var(--space-lg); }
.physical-head strong { font-size: var(--fs-15); }
.physical-head span { color: var(--text-muted); font-size: var(--fs-12); }
.physical-table { margin-top: var(--space-md); }
.physical-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: var(--space-sm) 0; border-bottom: 1px solid var(--border-lighter); color: var(--text-main); font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.physical-row:last-child { border-bottom: 0; }
.physical-row span:not(:first-child) { text-align: right; }
.physical-thead { color: var(--text-muted); font-size: var(--fs-12); }
.physical-row .fee { color: var(--color-danger); }
.physical-row .sale { font-weight: 600; }

@media (max-width: 1400px) {
  .quote-grid { grid-template-columns: 1fr; }
}
@media (max-width: 960px) {
  .category-row { grid-template-columns: 1fr; }
  .physical-row { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: var(--space-xs); }
}
</style>
