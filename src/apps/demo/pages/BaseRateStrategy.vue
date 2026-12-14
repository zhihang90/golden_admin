<template>
  <div class="base-rate-page">
    <!-- 运行状态：只读，滚动时吸顶 -->
    <section class="card status-card">
      <div class="card-head">
        <div class="head-main">
          <span class="card-title">基础金价运行状态</span>
          <span class="card-hint">平台销售金价 = 基础金价 + 溢价 + 工费</span>
        </div>
        <div class="head-actions">
          <button v-if="config.currentSource === 'locked'" class="btn btn-sm" type="button" @click="endLock">结束锁价</button>
          <button class="btn btn-primary btn-sm" type="button" @click="openRateModal">临时锁价</button>
        </div>
      </div>
      <div class="card-body">
        <div class="rate-strip">
          <div class="rate-item">
            <span class="rate-label">当前基础金价</span>
            <strong class="rate-price">¥{{ money(basePrice) }}<em>/克</em></strong>
          </div>
          <div class="rate-item">
            <span class="rate-label">取值来源</span>
            <span class="tag" :class="sourceTagClass">{{ sourceLabel }}</span>
          </div>
          <div class="rate-item">
            <span class="rate-label">最近有效价</span>
            <span class="rate-value">¥{{ money(config.lastPrice) }}<i>{{ formatDateTime(config.lastPriceAt) }}</i></span>
          </div>
          <div class="rate-item">
            <span class="rate-label">下次切换</span>
            <span class="rate-value">{{ nextSwitchText }}</span>
          </div>
          <div v-if="lockedNow" class="rate-item">
            <span class="rate-label">有效时间</span>
            <span class="rate-value">{{ formatDateTime(config.lockStartAt) }} 至 {{ formatDateTime(config.lockUntil) }}</span>
          </div>
        </div>
        <p v-for="item in statusAlerts" :key="item" class="status-alert">{{ item }}</p>
      </div>
    </section>

    <!-- 配置 -->
    <section class="card">
      <div class="card-head">
        <div class="head-main">
          <span class="card-title">开盘交易与兜底配置</span>
          <span class="card-hint">生效范围固定为全局：个人 / 企业、全部渠道商品</span>
        </div>
        <div class="head-actions">
          <span class="saved-tip" :class="{ dirty: !savedAt }">{{ savedAt ? `已保存 ${savedAt}` : '有未保存的修改' }}</span>
          <button class="btn btn-primary btn-sm" type="button" :disabled="configSaving" @click="saveConfig">
            {{ configSaving ? '保存中…' : '保存配置' }}
          </button>
        </div>
      </div>
      <div class="card-body" @input="savedAt = ''" @change="savedAt = ''">
        <div class="section-head">
          <span class="form-section-title">开盘交易时段</span>
          <span class="section-tip-inline">按天设置，未勾选的日期按休盘处理；结束时间早于开始时间表示跨天（如 21:00 至 02:30 为次日凌晨）。</span>
        </div>
        <div class="schedule-list">
          <div v-for="day in WEEKDAYS" :key="day.value" class="schedule-row">
            <label class="form-check schedule-day">
              <input
                type="checkbox"
                :checked="config.schedule[day.value].length > 0"
                @change="toggleDay(day.value, $event.target.checked)"
              />{{ day.label }}
            </label>
            <div v-if="config.schedule[day.value].length" class="schedule-windows">
              <div v-for="(item, index) in config.schedule[day.value]" :key="index" class="window-row">
                <input v-model="item.start" class="form-control window-time" type="time" />
                <span class="window-sep">至</span>
                <input v-model="item.end" class="form-control window-time" type="time" />
                <span v-if="isOvernight(item)" class="overnight-tag">次日</span>
                <button v-if="index >= 2" class="btn btn-text btn-sm danger" type="button" @click="removeWindow(day.value, index)">删除</button>
              </div>
              <button class="btn btn-text btn-sm" type="button" @click="addWindow(day.value)">添加时段</button>
            </div>
            <span v-else class="schedule-rest">休盘</span>
          </div>
        </div>

        <div class="section-head">
          <span class="form-section-title">各场景取值</span>
          <span class="section-tip-inline">「最近有效价」指最近一次成功获取到的上金所金价；比例与金额均支持负数。</span>
        </div>
        <div class="scene-list">
          <div v-for="scene in SCENES" :key="scene.key" class="scene-row">
            <span class="scene-name">{{ scene.name }}</span>
            <ProSelect v-model="sceneRules[scene.key].mode" class="form-control scene-select">
              <option v-for="item in scene.modes" :key="item.value" :value="item.value">{{ item.label }}</option>
            </ProSelect>
            <span v-if="needsValue(sceneRules[scene.key].mode)" class="scene-value">
              <input
                v-model.number="sceneRules[scene.key][valueKey(sceneRules[scene.key].mode)]"
                class="form-control scene-input"
                type="number"
                step="0.01"
                :placeholder="valuePlaceholder(sceneRules[scene.key].mode)"
              />
              <em class="unit">{{ valueUnit(sceneRules[scene.key].mode) }}</em>
            </span>
            <span class="scene-hint">{{ sceneHint(sceneRules[scene.key]) }}</span>
            <span v-if="sceneRules[scene.key].mode !== 'suspend'" class="scene-preview">折算 ¥{{ money(scenePrice(sceneRules[scene.key])) }}/克</span>
            <span
              v-if="activeSceneKey === scene.key"
              class="tag"
              :class="scene.key === 'trading' && sceneRules.trading.mode === 'realtime' ? 'tag-success' : 'tag-warning'"
            >当前生效</span>
          </div>
        </div>

        <div class="section-head">
          <span class="form-section-title">兜底与调价限制</span>
          <span class="section-tip-inline">设置自动兜底价的最长使用时长与价差提醒，以及临时锁价的单次调整上限。</span>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label">兜底价最长使用</label>
            <div class="input-unit">
              <input v-model.number="config.fallbackMaxHours" class="form-control" type="number" min="1" max="72" step="1" />
              <span class="unit">小时</span>
            </div>
            <p class="form-tip">超过该时长仍未取到实时金价，页面顶部会提醒检查行情接口</p>
          </div>
          <div class="form-item">
            <label class="form-label">价差提醒</label>
            <div class="input-unit">
              <input v-model.number="config.deviationAlert" class="form-control" type="number" min="0" step="0.01" />
              <span class="unit">元/克</span>
            </div>
            <p class="form-tip">兜底价与最近一次有效金价相差超过该金额时提醒，填 0 表示不提醒</p>
          </div>
          <div class="form-item">
            <label class="form-label">单次调价上限</label>
            <div class="input-unit">
              <input v-model.number="config.maxAdjust" class="form-control" type="number" min="1" step="1" />
              <span class="unit">元/克</span>
            </div>
            <p class="form-tip">临时锁价一次最多调整的金额，超出会被直接阻断</p>
          </div>
        </div>
        <p v-if="configError" class="fs-12 text-red">{{ configError }}</p>
      </div>
    </section>

    <!-- 变更记录 -->
    <section class="card">
      <div class="card-head">
        <div class="head-main">
          <span class="card-title">基础金价变更记录</span>
          <span class="card-hint">自动跟随、兜底生效、临时锁价与配置调整均留痕</span>
        </div>
      </div>
      <div class="card-body">
        <ProTable
          :columns="logColumns"
          :data="pagedEvents"
          :page="logPage"
          :page-size="logPageSize"
          :page-sizes="[5, 10, 20]"
          :total="events.length"
          :column-setting="false"
          empty-text="暂无变更记录"
          @update:page="logPage = $event"
          @update:page-size="changeLogPageSize"
        >
          <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
          <template #cell-changeType="{ value }">
            <span class="tag" :class="value === '临时锁价' ? 'tag-warning' : 'tag-info'">{{ value }}</span>
          </template>
          <template #cell-price="{ row }">
            <span v-if="row.changeType === '配置调整'" class="text-muted">—</span>
            <span v-else class="price-change">¥{{ money(row.oldPrice) }} → <strong>¥{{ money(row.newPrice) }}</strong></span>
          </template>
          <template #cell-reason="{ value }">{{ value || '—' }}</template>
        </ProTable>
      </div>
    </section>

    <ProModal
      v-model:visible="rateModalVisible"
      title="临时锁价"
      width="600px"
      :confirm-loading="rateSaving"
      confirm-text="确认锁价"
      @confirm="submitRate"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>锁定价</label>
          <input v-model.number="rateForm.price" class="form-control" type="number" min="0" step="0.01" placeholder="元/克" />
          <p class="form-tip">当前基础金价 ¥{{ money(basePrice) }}/克，单次调整不得超过 {{ config.maxAdjust }} 元/克</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>有效时间</label>
          <div class="time-range">
            <input v-model="rateForm.start" class="form-control" type="datetime-local" />
            <span class="time-range-sep">至</span>
            <input v-model="rateForm.end" class="form-control" type="datetime-local" />
          </div>
          <p class="form-tip">生效时间与失效时间均必填，到期自动恢复按场景规则取值，无需人工操作</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>锁价原因</label>
          <textarea v-model="rateForm.reason" class="form-control" rows="3" placeholder="如：行情接口异常，临时锁价保障销售"></textarea>
        </div>
        <p v-if="rateError" class="fs-12 text-red">{{ rateError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProTable from '../../../framework/components/ProTable.vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { mock } from '../mock.js'

const WEEKDAYS = [
  { value: 'mon', label: '周一' },
  { value: 'tue', label: '周二' },
  { value: 'wed', label: '周三' },
  { value: 'thu', label: '周四' },
  { value: 'fri', label: '周五' },
  { value: 'sat', label: '周六' },
  { value: 'sun', label: '周日' },
]
const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

// A 股时段：周一至周五 09:30–11:30、13:00–15:00，周末休盘
const DEFAULT_SCHEDULE = {
  mon: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
  tue: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
  wed: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
  thu: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
  fri: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
  sat: [],
  sun: [],
}

const TRADING_MODES = [
  { value: 'realtime', label: '上金所实时价' },
  { value: 'realtimeRatio', label: '上金所实时价 ± 比例' },
  { value: 'realtimeOffset', label: '上金所实时价 ± 金额' },
  { value: 'fixed', label: '固定价' },
]
const CLOSED_MODES = [
  { value: 'recent', label: '最近有效价' },
  { value: 'recentRatio', label: '最近有效价 ± 比例' },
  { value: 'recentOffset', label: '最近有效价 ± 金额' },
  { value: 'fixed', label: '固定价' },
]
const ERROR_MODES = [
  ...CLOSED_MODES,
  { value: 'suspend', label: '停售（不使用兜底价）' },
]
const SCENES = [
  { key: 'trading', name: '交易时段', modes: TRADING_MODES },
  { key: 'closed', name: '休盘时段', modes: CLOSED_MODES },
  { key: 'error', name: '接口异常', modes: ERROR_MODES },
]
const SCENE_HINTS = {
  realtime: '行情正常时直接取 Au99.99 实时价',
  realtimeRatio: '按实时价上下浮动百分比，如 -2 表示实时价下调 2%',
  realtimeOffset: '按实时价加减金额，如 -2 表示低于实时价 2 元/克',
  recent: '直接沿用最近一次有效的基础金价',
  recentRatio: '按最近有效价上下浮动百分比，如 -2 表示下调 2%',
  recentOffset: '按最近有效价加减金额，如 -2 表示低于最近有效价 2 元/克',
  fixed: '固定价长期沿用会偏离实时行情，请关注运行状态告警',
  suspend: '接口异常时不使用兜底价，前台商品置为不可购买',
}
const MODE_LABELS = [...TRADING_MODES, ...CLOSED_MODES].reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

const RATIO_MODES = ['realtimeRatio', 'recentRatio']
const OFFSET_MODES = ['realtimeOffset', 'recentOffset', 'offset']

function isRatioMode(mode) {
  return RATIO_MODES.includes(mode)
}
function needsValue(mode) {
  return isRatioMode(mode) || OFFSET_MODES.includes(mode) || mode === 'fixed'
}
function valueKey(mode) {
  if (isRatioMode(mode)) return 'ratio'
  return mode === 'fixed' ? 'fixedPrice' : 'offset'
}
function valueUnit(mode) {
  return isRatioMode(mode) ? '%' : '元/克'
}
function valuePlaceholder(mode) {
  if (isRatioMode(mode)) return '比例'
  return mode === 'fixed' ? '固定价' : '金额'
}

function cloneSchedule(source = DEFAULT_SCHEDULE) {
  const result = {}
  for (const day of WEEKDAYS) {
    result[day.value] = (source[day.value] || []).map((item) => ({ ...item }))
  }
  return result
}

const config = reactive({
  id: 'global',
  scope: '全局',
  schedule: cloneSchedule(),
  maxAdjust: 100,
  fallbackMaxHours: 2,
  deviationAlert: 10,
  lastPrice: 0,
  lastPriceAt: '',
  currentPrice: 0,
  currentSource: 'market',
  lockedPrice: 0,
  lockStartAt: '',
  lockUntil: '',
  updatedAt: '',
  operator: '',
})

const sceneRules = reactive({
  trading: { id: '', mode: 'realtime', ratio: 0, offset: 0, fixedPrice: 0 },
  closed: { id: '', mode: 'recentOffset', ratio: 0, offset: 0, fixedPrice: 0 },
  error: { id: '', mode: 'recentOffset', ratio: 0, offset: 0, fixedPrice: 0 },
})

const clock = ref(new Date())
let clockTimer = null

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}
function minutesOf(text) {
  const [hour, minute] = String(text || '').split(':').map(Number)
  return (Number(hour) || 0) * 60 + (Number(minute) || 0)
}
function pad(value) {
  return String(value).padStart(2, '0')
}
function formatClock(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function isOvernight(item) {
  return Boolean(item.start && item.end && item.end <= item.start)
}
// 当天时段生效判断：结束早于开始视为跨天，仅计到 24:00
function hitToday(item, current) {
  const start = minutesOf(item.start)
  const end = minutesOf(item.end)
  if (!item.start || !item.end) return false
  return end > start ? current >= start && current < end : current >= start
}
// 昨日跨天时段延续到今天的部分
function hitPrevDay(item, current) {
  const start = minutesOf(item.start)
  const end = minutesOf(item.end)
  if (!item.start || !item.end) return false
  return end <= start && current < end
}

const isTradingNow = computed(() => {
  const now = clock.value
  const current = now.getHours() * 60 + now.getMinutes()
  const today = config.schedule[WEEKDAY_KEYS[now.getDay()]] || []
  const prev = config.schedule[WEEKDAY_KEYS[(now.getDay() + 6) % 7]] || []
  return today.some((item) => hitToday(item, current)) || prev.some((item) => hitPrevDay(item, current))
})

const lockedNow = computed(() => {
  if (config.currentSource !== 'locked' || !(Number(config.lockedPrice) > 0)) return false
  const now = clock.value.getTime()
  const start = config.lockStartAt ? new Date(config.lockStartAt).getTime() : 0
  const end = config.lockUntil ? new Date(config.lockUntil).getTime() : Number.POSITIVE_INFINITY
  return now >= start && now <= end
})

const effectiveSource = computed(() => {
  if (lockedNow.value) return 'locked'
  return isTradingNow.value ? 'market' : 'fallback'
})

const basePrice = computed(() => {
  if (effectiveSource.value === 'locked') return Number(config.lockedPrice)
  if (effectiveSource.value === 'market') return scenePrice(sceneRules.trading)
  return scenePrice(sceneRules.closed)
})

const sourceLabel = computed(() => {
  if (effectiveSource.value === 'locked') return '临时锁价'
  if (effectiveSource.value === 'fallback') return '自动兜底价'
  return MODE_LABELS[sceneRules.trading.mode] || '上金所实时价'
})
const sourceTagClass = computed(() => (
  effectiveSource.value === 'market' && sceneRules.trading.mode === 'realtime' ? 'tag-success' : 'tag-warning'
))

const activeSceneKey = computed(() => {
  if (effectiveSource.value === 'locked') return ''
  return effectiveSource.value === 'market' ? 'trading' : 'closed'
})

const nextSwitchText = computed(() => {
  const now = clock.value
  let best = null
  for (let offset = 0; offset < 8; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    const windows = config.schedule[WEEKDAY_KEYS[day.getDay()]] || []
    for (const item of windows) {
      if (!item.start || !item.end) continue
      const start = new Date(day.getTime())
      start.setHours(Math.floor(minutesOf(item.start) / 60), minutesOf(item.start) % 60, 0, 0)
      let end = new Date(day.getTime())
      end.setHours(Math.floor(minutesOf(item.end) / 60), minutesOf(item.end) % 60, 0, 0)
      if (end <= start) end = new Date(end.getTime() + 24 * 60 * 60 * 1000)
      for (const [label, time] of [['开盘', start], ['休盘', end]]) {
        if (time > now && (!best || time < best.time)) best = { time, label, offset }
      }
    }
  }
  if (!best) return '—'
  const dayLabel = best.offset === 0 ? '今日' : best.offset === 1 ? '明日' : `${best.time.getMonth() + 1}-${pad(best.time.getDate())}`
  return `${dayLabel} ${pad(best.time.getHours())}:${pad(best.time.getMinutes())} ${best.label}`
})

const statusAlerts = computed(() => {
  const alerts = []
  if (config.currentSource === 'locked' && !lockedNow.value) {
    alerts.push('临时锁价已到期，当前按场景规则取值')
  }
  if (lockedNow.value && config.lockUntil) {
    const remain = new Date(config.lockUntil).getTime() - clock.value.getTime()
    if (remain > 0 && remain <= 30 * 60 * 1000) {
      alerts.push(`临时锁价将在 ${Math.ceil(remain / 60000)} 分钟后失效`)
    }
  }
  if (effectiveSource.value === 'fallback') {
    const usedHours = config.lastPriceAt ? (clock.value.getTime() - new Date(config.lastPriceAt).getTime()) / 3600000 : 0
    if (usedHours > Number(config.fallbackMaxHours || 0)) {
      alerts.push(`已连续使用兜底价 ${round2(usedHours)} 小时，超过设定的 ${config.fallbackMaxHours} 小时，请检查行情接口`)
    }
    const deviation = round2(Math.abs(Number(basePrice.value) - Number(config.lastPrice)))
    if (deviation > Number(config.deviationAlert || 0)) {
      alerts.push(`兜底价与最近一次有效金价相差 ${money(deviation)} 元/克，超过提醒值 ${money(config.deviationAlert)} 元/克`)
    }
  }
  return alerts
})

function sceneHint(rule) {
  return SCENE_HINTS[rule.mode] || ''
}

// 上金所实时价取最近一次成功拉取到的行情，避免临时锁价期间折算价被锁定价带偏
function livePrice() {
  return Number(config.lastPrice || 0)
}

function scenePrice(rule) {
  const base = String(rule.mode || '').startsWith('realtime') ? livePrice() : Number(config.lastPrice || 0)
  if (rule.mode === 'fixed') return round2(Number(rule.fixedPrice) > 0 ? Number(rule.fixedPrice) : base)
  if (isRatioMode(rule.mode)) return round2(base * (1 + Number(rule.ratio || 0) / 100))
  if (OFFSET_MODES.includes(rule.mode)) return round2(base + Number(rule.offset || 0))
  return round2(base)
}

/* ---------- 数据加载与保存 ---------- */

async function loadConfig() {
  const row = await mock.get('baseRateConfig', 'global')
  Object.assign(config, { ...row, schedule: cloneSchedule(row.schedule || DEFAULT_SCHEDULE) })
  const saved = new Date(row.updatedAt)
  if (!Number.isNaN(saved.getTime())) savedAt.value = formatClock(saved)
}

async function loadSceneRules() {
  const result = await mock.query('baseRateStrategies', { page: 1, pageSize: 10 })
  for (const rule of result.list) {
    const key = rule.triggerType === 'trading' ? 'trading' : rule.triggerType
    if (!sceneRules[key]) continue
    Object.assign(sceneRules[key], {
      id: rule.id,
      // 历史数据的 offset 表示按金额加减，统一归到新的「± 金额」模式
      mode: rule.valueMode === 'offset' ? 'recentOffset' : (rule.valueMode || 'realtime'),
      ratio: Number(rule.ratio || 0),
      offset: Number(rule.offset || 0),
      fixedPrice: Number(rule.fixedPrice || 0),
    })
  }
}

const configSaving = ref(false)
const configError = ref('')
const savedAt = ref('')

function toggleDay(day, checked) {
  config.schedule[day] = checked ? [{ start: '09:30', end: '15:00' }] : []
}
function addWindow(day) {
  config.schedule[day].push({ start: '', end: '' })
}
function removeWindow(day, index) {
  config.schedule[day].splice(index, 1)
}

function validateConfig() {
  let dayCount = 0
  for (const day of WEEKDAYS) {
    const windows = config.schedule[day.value]
    if (!windows.length) continue
    dayCount += 1
    const ranges = []
    for (const item of windows) {
      if (!item.start || !item.end) return `请补全${day.label}的交易时段`
      const start = minutesOf(item.start)
      let end = minutesOf(item.end)
      if (end <= start) end += 1440
      ranges.push([start, end])
    }
    ranges.sort((a, b) => a[0] - b[0])
    for (let index = 1; index < ranges.length; index += 1) {
      if (ranges[index][0] < ranges[index - 1][1]) return `${day.label}的交易时段存在重叠，请调整后再保存`
    }
  }
  if (!dayCount) return '请至少选择一天并配置交易时段'
  if (!(Number(config.fallbackMaxHours) > 0)) return '兜底价最长使用时长需大于 0 小时'
  if (!(Number(config.deviationAlert) >= 0)) return '价差提醒金额不能小于 0'
  if (!(Number(config.maxAdjust) > 0)) return '单次调价上限需大于 0'
  for (const scene of SCENES) {
    const rule = sceneRules[scene.key]
    if (rule.mode === 'suspend') continue
    if (isRatioMode(rule.mode) && !Number.isFinite(Number(rule.ratio))) return `请填写${scene.name}的有效比例`
    if (OFFSET_MODES.includes(rule.mode) && !Number.isFinite(Number(rule.offset))) return `请填写${scene.name}的有效金额`
    if (rule.mode === 'fixed' && !(Number(rule.fixedPrice) > 0)) return `请填写${scene.name}大于 0 的固定价`
  }
  return ''
}

async function saveConfig() {
  configError.value = validateConfig()
  if (configError.value) return
  configSaving.value = true
  try {
    const now = new Date().toISOString()
    const schedule = cloneSchedule(config.schedule)
    const dayLabels = WEEKDAYS.filter((day) => schedule[day.value].length).map((day) => day.label).join('、')
    const patch = {
      schedule,
      fallbackMaxHours: Number(config.fallbackMaxHours),
      deviationAlert: Number(config.deviationAlert),
      maxAdjust: Number(config.maxAdjust),
      updatedAt: now,
      operator: '林晓',
    }
    await mock.update('baseRateConfig', 'global', patch)
    for (const scene of SCENES) {
      const rule = sceneRules[scene.key]
      if (!rule.id) continue
      await mock.update('baseRateStrategies', rule.id, {
        valueMode: rule.mode,
        ratio: isRatioMode(rule.mode) ? Number(rule.ratio) : 0,
        offset: OFFSET_MODES.includes(rule.mode) ? Number(rule.offset) : 0,
        fixedPrice: rule.mode === 'fixed' ? Number(rule.fixedPrice) : 0,
        updatedAt: now,
        operator: '林晓',
      })
    }
    await mock.create('baseRateEvents', {
      id: `BRE${Date.now()}`,
      changeType: '配置调整',
      triggerType: '全局',
      oldPrice: 0,
      newPrice: 0,
      valueText: `生效日 ${dayLabels || '无'}`,
      reason: '更新开盘交易时段与兜底配置',
      operator: '林晓',
      createdAt: now,
    })
    Object.assign(config, patch)
    savedAt.value = formatClock(new Date())
    await loadEvents()
  } catch (error) {
    console.error('[BaseRateStrategy] 保存配置失败', error)
    configError.value = error.message || '保存失败，请重试'
  } finally {
    configSaving.value = false
  }
}

/* ---------- 临时应急锁价 ---------- */

const rateModalVisible = ref(false)
const rateSaving = ref(false)
const rateError = ref('')
const rateForm = reactive({ price: '', start: '', end: '', reason: '' })

function toLocalInput(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function openRateModal() {
  rateError.value = ''
  rateForm.price = round2(lockedNow.value ? Number(config.lockedPrice) : basePrice.value)
  rateForm.start = toLocalInput(lockedNow.value ? config.lockStartAt : new Date().toISOString())
  rateForm.end = toLocalInput(config.lockUntil && new Date(config.lockUntil) > new Date()
    ? config.lockUntil
    : new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString())
  rateForm.reason = ''
  rateModalVisible.value = true
}

async function submitRate() {
  rateError.value = ''
  const target = round2(Number(rateForm.price))
  if (!(target > 0)) {
    rateError.value = '请填写大于 0 的锁定价'
    return
  }
  if (!rateForm.start) {
    rateError.value = '请填写锁价生效时间'
    return
  }
  if (!rateForm.end) {
    rateError.value = '请填写锁价失效时间'
    return
  }
  if (new Date(rateForm.end).getTime() <= new Date(rateForm.start).getTime()) {
    rateError.value = '失效时间需晚于生效时间'
    return
  }
  const change = round2(Math.abs(target - Number(basePrice.value)))
  if (change > Number(config.maxAdjust)) {
    rateError.value = `本次调价 ${money(change)} 元/克，超过单次调价上限 ${config.maxAdjust} 元/克，已阻断提交`
    return
  }
  if (!rateForm.reason.trim()) {
    rateError.value = '请填写锁价原因'
    return
  }
  rateSaving.value = true
  try {
    const now = new Date().toISOString()
    const oldPrice = Number(basePrice.value)
    const patch = {
      currentSource: 'locked',
      lockedPrice: target,
      lockStartAt: new Date(rateForm.start).toISOString(),
      lockUntil: new Date(rateForm.end).toISOString(),
      currentPrice: target,
    }
    await mock.update('baseRateConfig', 'global', { ...patch, updatedAt: now, operator: '林晓' })
    await mock.create('baseRateEvents', {
      id: `BRE${Date.now()}`,
      changeType: '临时锁价',
      triggerType: '人工锁定',
      oldPrice,
      newPrice: target,
      valueText: '临时锁价',
      reason: rateForm.reason.trim(),
      operator: '林晓',
      createdAt: now,
    })
    Object.assign(config, patch)
    rateModalVisible.value = false
    savedAt.value = formatClock(new Date())
    await loadEvents()
  } catch (error) {
    console.error('[BaseRateStrategy] 临时锁价失败', error)
    rateError.value = error.message || '锁价失败，请重试'
  } finally {
    rateSaving.value = false
  }
}

async function endLock() {
  const now = new Date().toISOString()
  const oldPrice = Number(config.lockedPrice || basePrice.value)
  const patch = { currentSource: 'market', lockedPrice: 0, lockStartAt: '', lockUntil: '', currentPrice: Number(config.lastPrice) }
  await mock.update('baseRateConfig', 'global', { ...patch, updatedAt: now, operator: '林晓' })
  await mock.create('baseRateEvents', {
    id: `BRE${Date.now()}`,
    changeType: '恢复跟随',
    triggerType: '人工锁定',
    oldPrice,
    newPrice: Number(config.lastPrice),
    valueText: '上金所实时价',
    reason: '运营结束临时锁价，恢复按场景规则取值',
    operator: '林晓',
    createdAt: now,
  })
  Object.assign(config, patch)
  savedAt.value = formatClock(new Date())
  await loadEvents()
}

/* ---------- 变更记录 ---------- */

const events = ref([])
const logPage = ref(1)
const logPageSize = ref(5)
const logColumns = [
  { key: 'createdAt', label: '时间', width: 160 },
  { key: 'changeType', label: '变更类型', width: 100 },
  { key: 'triggerType', label: '触发场景', width: 150 },
  { key: 'price', label: '价格变化（元/克）', minWidth: 190 },
  { key: 'valueText', label: '取值', minWidth: 220 },
  { key: 'reason', label: '说明', minWidth: 200 },
  { key: 'operator', label: '操作人', width: 88 },
]

const pagedEvents = computed(() => {
  const start = (logPage.value - 1) * logPageSize.value
  return events.value.slice(start, start + logPageSize.value)
})

function changeLogPageSize(size) {
  logPageSize.value = Number(size) || 5
  logPage.value = 1
}

async function loadEvents() {
  const result = await mock.query('baseRateEvents', {
    page: 1,
    pageSize: 1000,
    sorter: { field: 'createdAt', order: 'desc' },
  })
  events.value = result.list
  const maxPage = Math.max(1, Math.ceil(events.value.length / logPageSize.value))
  if (logPage.value > maxPage) logPage.value = maxPage
}

onMounted(() => {
  loadConfig()
  loadSceneRules()
  loadEvents()
  clockTimer = window.setInterval(() => { clock.value = new Date() }, 30000)
})
onBeforeUnmount(() => {
  if (clockTimer) window.clearInterval(clockTimer)
})
</script>

<style scoped>
.base-rate-page { display: flex; flex-direction: column; gap: var(--space-md); }
.status-card { position: sticky; top: 0; z-index: 6; background: var(--bg-card); box-shadow: 0 8px 18px rgba(15, 23, 42, 0.06); }
.section-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-sm) var(--space-md); }
.section-head:not(:first-child) { margin-top: var(--space-xl, 28px); }
.section-tip-inline { color: var(--text-muted); font-size: var(--fs-12); line-height: 1.7; }
.input-unit { display: flex; align-items: center; gap: var(--space-sm); }
.input-unit .form-control { flex: 1; min-width: 0; }
.unit { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.head-main { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--space-md); }
.head-actions { display: flex; align-items: center; gap: var(--space-sm); }
.card-hint { color: var(--text-muted); font-size: var(--fs-12); }
.saved-tip { color: var(--text-muted); font-size: var(--fs-12); }
.saved-tip.dirty { color: var(--color-warning); }
.rate-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--space-lg); padding: var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.rate-item { display: flex; flex-direction: column; gap: 6px; }
.rate-item .tag { align-self: flex-start; }
.rate-label { color: var(--text-muted); font-size: var(--fs-12); }
.rate-price { color: var(--text-main); font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
.rate-price em { margin-left: 4px; color: var(--text-muted); font-size: var(--fs-12); font-style: normal; font-weight: 400; }
.rate-value { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-sm); color: var(--text-main); font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.rate-value i { color: var(--text-muted); font-size: var(--fs-12); font-style: normal; }
.status-alert { margin-top: var(--space-md); padding: var(--space-sm) var(--space-md); border-left: 3px solid var(--color-warning); border-radius: var(--radius-sm); background: var(--color-warning-soft); color: var(--color-warning); font-size: var(--fs-12); line-height: 1.7; }
.schedule-list { display: flex; flex-direction: column; gap: 6px; }
.schedule-row { display: flex; align-items: flex-start; gap: var(--space-md); padding: 4px 0; }
.schedule-day { flex: 0 0 84px; padding-top: 6px; }
.schedule-windows { display: flex; flex-wrap: wrap; align-items: center; gap: 6px var(--space-md); }
.schedule-rest { padding-top: 6px; color: var(--text-muted); font-size: var(--fs-12); }
.window-row { display: flex; align-items: center; gap: var(--space-sm); }
.window-time { width: 120px; }
.window-sep { color: var(--text-muted); font-size: var(--fs-12); }
.overnight-tag { padding: 0 6px; border-radius: var(--radius-sm); background: var(--color-info-soft); color: var(--color-info); font-size: var(--fs-12); }
.scene-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.scene-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-sm) var(--space-md); padding: var(--space-sm) var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.scene-name { flex: 0 0 72px; color: var(--text-main); font-size: var(--fs-13); font-weight: 500; }
.scene-value { display: inline-flex; align-items: center; gap: 4px; }
.scene-value .unit { font-style: normal; }
.scene-select { width: 200px; }
.scene-input { width: 110px; }
.scene-hint { color: var(--text-muted); font-size: var(--fs-12); }
.scene-preview { color: var(--text-secondary); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.time-range { display: flex; align-items: center; gap: var(--space-sm); }
.time-range input { flex: 1; min-width: 0; }
.time-range-sep { color: var(--text-muted); font-size: var(--fs-12); }
.price-change { font-variant-numeric: tabular-nums; }
.price-change strong { color: var(--text-main); font-weight: 600; }
</style>