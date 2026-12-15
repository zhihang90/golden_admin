<template>
  <ProModal
    :visible="visible"
    title="基础金价策略"
    width="1240px"
    height="88vh"
    :show-footer="false"
    :close-on-mask="false"
    @update:visible="emit('update:visible', $event)"
  >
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
          <button class="btn btn-sm" type="button" @click="openRateModal">临时锁价</button>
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
          <span class="section-tip-inline">勾选「所有价格区间」时该场景只使用这一条规则，勾选任一价格区间会自动取消它；未勾选的规则不参与取值。</span>
        </div>
        <div class="scene-list">
          <div v-for="scene in SCENES" :key="scene.key" class="scene-block">
            <div class="scene-head">
              <span class="scene-name">{{ scene.name }}</span>
              <span class="scene-tip">{{ scene.tip }}</span>
              <button class="btn btn-text btn-sm" type="button" @click="addRange(scene.key)">添加价格区间</button>
            </div>
            <div class="scene-rule-list">
              <div class="scene-rule-head">
                <span class="col-tip" data-tip="勾选后该条规则才参与取值；未勾选的规则不会生效">启用<Info class="tip-icon" /></span>
                <span class="col-tip" data-tip="按实时金价命中的范围：x < 实时金价 ≤ y，留空表示不限">价格区间<Info class="tip-icon" /></span>
                <span class="col-tip" data-tip="命中该区间时基础金价的取价方式，如实时价、实时价 ± 比例 / 金额、固定价">取值方式<Info class="tip-icon" /></span>
                <span class="col-tip" data-tip="配合取值方式填写的浮动值：比例为 %，金额单位为元/克，支持负数">参数<Info class="tip-icon" /></span>
                <span class="col-tip" data-tip="命中该区间时基础金价的计算说明，便于运营核对规则含义">说明<Info class="tip-icon" /></span>
                <span class="col-tip align-right" data-tip="按当前实时金价折算出的基础金价，仅供配置时参考">折算价<Info class="tip-icon" /></span>
                <span class="col-tip" data-tip="当前场景正在使用的规则；启用「所有价格区间」时其他区间不可用">规则状态<Info class="tip-icon" /></span>
                <span></span>
              </div>
              <div
                v-for="(rule, index) in sceneRules[scene.key]"
                :key="rule.id || rule.localKey || index"
                class="scene-rule"
                :class="{ 'is-off': !rule.enabled }"
              >
                <label class="scene-check">
                  <input
                    type="checkbox"
                    :checked="rule.enabled"
                    :disabled="!rule.isDefault && isAllRangeOn(scene.key)"
                    @change="toggleRule(scene.key, rule)"
                  />
                </label>
                <span v-if="rule.isDefault" class="range-all">所有价格区间</span>
                <span v-else class="range-field">
                  <input
                    v-model.number="rule.rangeMin"
                    class="form-control range-input"
                    type="number"
                    step="1"
                    placeholder="不限"
                    :disabled="!rule.enabled"
                  />
                  <span class="range-symbol">&lt;</span>
                  <span class="range-var">实时金价</span>
                  <span class="range-symbol">≤</span>
                  <input
                    v-model.number="rule.rangeMax"
                    class="form-control range-input"
                    type="number"
                    step="1"
                    placeholder="不限"
                    :disabled="!rule.enabled"
                  />
                  <span class="range-unit">元/克</span>
                </span>
                <ProSelect v-model="rule.mode" class="form-control scene-select" :disabled="!rule.enabled">
                  <option v-for="item in scene.modes" :key="item.value" :value="item.value">{{ item.label }}</option>
                </ProSelect>
                <span v-if="needsValue(rule.mode)" class="scene-value">
                  <input
                    v-model.number="rule[valueKey(rule.mode)]"
                    class="form-control scene-input"
                    type="number"
                    step="0.01"
                    :placeholder="valuePlaceholder(rule.mode)"
                    :disabled="!rule.enabled"
                  />
                  <em class="unit">{{ valueUnit(rule.mode) }}</em>
                </span>
                <span v-else class="scene-empty">—</span>
                <span class="scene-preview">{{ rule.mode === 'suspend' ? '—' : `¥${money(scenePrice(rule))}` }}</span>
                <span class="scene-state">
                  <span
                    v-if="isActiveRule(scene.key, rule)"
                    class="tag"
                    :class="scene.key === 'trading' && rule.mode === 'realtime' ? 'tag-success' : 'tag-warning'"
                  >当前生效</span>
                  <span v-else-if="!rule.enabled" class="scene-off">未启用</span>
                </span>
                <button
                  v-if="!rule.isDefault"
                  class="btn btn-text btn-sm danger scene-delete"
                  type="button"
                  @click="removeRange(scene.key, index)"
                >删除</button>
                <span v-else class="scene-delete"></span>
                <div class="rule-hint" :title="sceneHint(rule)">{{ sceneHint(rule) }}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="section-head">
          <span class="form-section-title">兜底与调价限制</span>
          <span class="section-tip-inline">设置接口异常场景兜底价的最长使用时长与价差提醒，以及人工锁价场景的单次调整上限。</span>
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

    <!-- 页面主操作：吸底常驻，避免被吸顶状态卡遮挡 -->
    <div class="action-bar">
      <span class="saved-tip" :class="{ dirty: !savedAt }">{{ savedAt ? `已保存 ${savedAt}` : '有未保存的修改' }}</span>
      <button class="btn btn-primary" type="button" :disabled="configSaving" @click="saveConfig">
        {{ configSaving ? '保存中…' : '保存配置' }}
      </button>
    </div>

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
      </div>
    </ProModal>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { Info } from 'lucide-vue-next'
import ProModal from '../../../framework/components/ProModal.vue'
import ProTable from '../../../framework/components/ProTable.vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock } from '../mock.js'

const props = defineProps({
  visible: { type: Boolean, default: false },
})
const emit = defineEmits(['update:visible', 'saved'])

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
  { key: 'trading', name: '交易时段', tip: '按实时市价匹配区间', modes: TRADING_MODES },
  { key: 'closed', name: '休盘时段', tip: '按实时市价匹配区间', modes: CLOSED_MODES },
  { key: 'error', name: '接口异常', tip: '按最近有效价匹配区间', modes: ERROR_MODES },
]
const DEFAULT_SCENE_MODES = { trading: 'realtime', closed: 'recentOffset', error: 'recentOffset' }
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

// 每个场景一组规则：1 条固定的「所有价格区间」兜底项 + 若干价格区间规则
const sceneRules = reactive({ trading: [], closed: [], error: [] })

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

const matchedRules = computed(() => {
  const price = livePrice()
  return {
    trading: matchRule('trading', price),
    closed: matchRule('closed', price),
    error: matchRule('error', Number(config.lastPrice || 0)),
  }
})

const basePrice = computed(() => {
  if (effectiveSource.value === 'locked') return Number(config.lockedPrice)
  const rule = effectiveSource.value === 'market' ? matchedRules.value.trading : matchedRules.value.closed
  return rule ? scenePrice(rule) : livePrice()
})

const activeRule = computed(() => (
  effectiveSource.value === 'market' ? matchedRules.value.trading : matchedRules.value.closed
))

const sourceLabel = computed(() => {
  if (effectiveSource.value === 'locked') return '人工锁价'
  if (!activeRule.value) return '未启用取值规则'
  return effectiveSource.value === 'market' ? '交易时段' : '休盘时段'
})
const sourceTagClass = computed(() => (
  effectiveSource.value === 'market' && activeRule.value?.mode === 'realtime' ? 'tag-success' : 'tag-warning'
))

const activeSceneKey = computed(() => {
  if (effectiveSource.value === 'locked') return ''
  return effectiveSource.value === 'market' ? 'trading' : 'closed'
})

function isActiveRule(sceneKey, rule) {
  return activeSceneKey.value === sceneKey && matchedRules.value[sceneKey] === rule
}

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

function isEmptyBound(value) {
  return value === '' || value === null || value === undefined
}
function ruleRange(rule) {
  return {
    min: isEmptyBound(rule.rangeMin) ? Number.NEGATIVE_INFINITY : Number(rule.rangeMin),
    max: isEmptyBound(rule.rangeMax) ? Number.POSITIVE_INFINITY : Number(rule.rangeMax),
  }
}
// 区间判定：价格 ＞ 下限 且 ≤ 上限，端点留空表示不设限
function inRange(rule, price) {
  if (rule.isDefault) return false
  const { min, max } = ruleRange(rule)
  return price > min && price <= max
}
function isEnabled(rule) {
  return Number(rule.enabled) !== 0
}
function isAllRangeOn(sceneKey) {
  const defaultRule = (sceneRules[sceneKey] || []).find((rule) => rule.isDefault)
  return Boolean(defaultRule && isEnabled(defaultRule))
}
function matchRule(sceneKey, price) {
  const list = (sceneRules[sceneKey] || []).filter((rule) => isEnabled(rule))
  return list.find((rule) => inRange(rule, price)) || list.find((rule) => rule.isDefault) || null
}
// 勾选「所有价格区间」时其他规则全部取消勾选；勾选任一区间时自动取消「所有价格区间」
function toggleRule(sceneKey, rule) {
  const next = isEnabled(rule) ? 0 : 1
  rule.enabled = next
  if (next && rule.isDefault) {
    for (const item of sceneRules[sceneKey]) {
      if (item !== rule) item.enabled = 0
    }
  }
  if (next && !rule.isDefault) {
    const defaultRule = sceneRules[sceneKey].find((item) => item.isDefault)
    if (defaultRule) defaultRule.enabled = 0
  }
  savedAt.value = ''
}
function rangeText(rule) {
  if (!rule) return '—'
  if (rule.isDefault) return '所有价格区间'
  const hasMin = !isEmptyBound(rule.rangeMin)
  const hasMax = !isEmptyBound(rule.rangeMax)
  if (hasMin && hasMax) return `${rule.rangeMin} < 金价 ≤ ${rule.rangeMax}`
  if (hasMin) return `金价 > ${rule.rangeMin}`
  if (hasMax) return `金价 ≤ ${rule.rangeMax}`
  return '不限'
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

const removedRuleIds = ref([])

function makeDefaultRule(sceneKey) {
  return {
    id: '',
    localKey: `default-${sceneKey}`,
    isDefault: 1,
    enabled: 1,
    rangeMin: null,
    rangeMax: null,
    mode: DEFAULT_SCENE_MODES[sceneKey],
    ratio: 0,
    offset: 0,
    fixedPrice: 0,
  }
}

function toEditableRule(row) {
  const hasRange = !isEmptyBound(row.rangeMin) || !isEmptyBound(row.rangeMax)
  return {
    id: row.id || '',
    isDefault: row.isDefault ? 1 : (hasRange ? 0 : 1),
    enabled: row.enabled === undefined || row.enabled === null ? 1 : Number(row.enabled),
    rangeMin: isEmptyBound(row.rangeMin) ? null : Number(row.rangeMin),
    rangeMax: isEmptyBound(row.rangeMax) ? null : Number(row.rangeMax),
    // 历史数据的 offset 表示按金额加减，统一归到新的「± 金额」模式
    mode: row.valueMode === 'offset' ? 'recentOffset' : (row.valueMode || 'realtime'),
    ratio: Number(row.ratio || 0),
    offset: Number(row.offset || 0),
    fixedPrice: Number(row.fixedPrice || 0),
  }
}

async function loadSceneRules() {
  const result = await mock.query('baseRateStrategies', { page: 1, pageSize: 100 })
  for (const scene of SCENES) {
    const rules = result.list.filter((row) => row.triggerType === scene.key).map(toEditableRule)
    const defaultRule = rules.find((rule) => rule.isDefault) || makeDefaultRule(scene.key)
    const ranges = rules
      .filter((rule) => !rule.isDefault)
      .sort((a, b) => ruleRange(a).min - ruleRange(b).min)
    sceneRules[scene.key] = [defaultRule, ...ranges]
  }
  removedRuleIds.value = []
}

function addRange(sceneKey) {
  const defaultRule = sceneRules[sceneKey].find((rule) => rule.isDefault)
  if (defaultRule) defaultRule.enabled = 0
  sceneRules[sceneKey].push({
    id: '',
    localKey: `new-${sceneKey}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    isDefault: 0,
    enabled: 1,
    rangeMin: null,
    rangeMax: null,
    mode: DEFAULT_SCENE_MODES[sceneKey],
    ratio: 0,
    offset: 0,
    fixedPrice: 0,
  })
  savedAt.value = ''
}

function removeRange(sceneKey, index) {
  const [rule] = sceneRules[sceneKey].splice(index, 1)
  if (rule?.id) removedRuleIds.value.push(rule.id)
  savedAt.value = ''
}

const configSaving = ref(false)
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
    const rules = sceneRules[scene.key]
    const enabledRules = rules.filter((rule) => isEnabled(rule))
    if (!enabledRules.length) return `请至少启用${scene.name}的一条取值规则`
    for (const rule of enabledRules) {
      const label = `${scene.name}${rule.isDefault ? '' : ` ${rangeText(rule)}`}`
      if (rule.mode === 'suspend') continue
      if (isRatioMode(rule.mode) && !Number.isFinite(Number(rule.ratio))) return `请填写${label}的有效比例`
      if (OFFSET_MODES.includes(rule.mode) && !Number.isFinite(Number(rule.offset))) return `请填写${label}的有效金额`
      if (rule.mode === 'fixed' && !(Number(rule.fixedPrice) > 0)) return `请填写${label}大于 0 的固定价`
    }
    const ranges = enabledRules.filter((rule) => !rule.isDefault)
    for (const rule of ranges) {
      if (isEmptyBound(rule.rangeMin) && isEmptyBound(rule.rangeMax)) return `${scene.name}的价格区间至少填写一个边界`
      if (isEmptyBound(rule.rangeMin) || isEmptyBound(rule.rangeMax)) continue
      const { min, max } = ruleRange(rule)
      if (min >= max) return `${scene.name}的价格区间下限需小于上限`
    }
    const bounds = ranges.map(ruleRange)
    for (let i = 0; i < bounds.length; i += 1) {
      for (let j = i + 1; j < bounds.length; j += 1) {
        if (bounds[i].min < bounds[j].max && bounds[j].min < bounds[i].max) {
          return `${scene.name}的价格区间存在重叠，请调整后再保存`
        }
      }
    }
  }
  return ''
}

async function saveConfig() {
  const message = validateConfig()
  if (message) {
    showToast(message, 2600)
    return
  }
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
    const tasks = []
    for (const scene of SCENES) {
      for (const rule of sceneRules[scene.key]) {
        const payload = {
          triggerType: scene.key,
          trigger: scene.name,
          name: `${scene.name} · ${rangeText(rule)}`,
          isDefault: rule.isDefault ? 1 : 0,
          enabled: rule.enabled ? 1 : 0,
          rangeMin: rule.isDefault || isEmptyBound(rule.rangeMin) ? null : Number(rule.rangeMin),
          rangeMax: rule.isDefault || isEmptyBound(rule.rangeMax) ? null : Number(rule.rangeMax),
          valueMode: rule.mode,
          ratio: isRatioMode(rule.mode) ? Number(rule.ratio) : 0,
          offset: OFFSET_MODES.includes(rule.mode) ? Number(rule.offset) : 0,
          fixedPrice: rule.mode === 'fixed' ? Number(rule.fixedPrice) : 0,
          updatedAt: now,
          operator: '林晓',
        }
        tasks.push(rule.id ? mock.update('baseRateStrategies', rule.id, payload) : mock.create('baseRateStrategies', payload))
      }
    }
    if (removedRuleIds.value.length) tasks.push(mock.removeMany('baseRateStrategies', removedRuleIds.value))
    await Promise.all(tasks)
    await mock.create('baseRateEvents', {
      id: `BRE${Date.now()}`,
      changeType: '配置调整',
      triggerType: '全局',
      oldPrice: 0,
      newPrice: 0,
      valueText: `生效日 ${dayLabels || '无'} · 区间 ${SCENES.reduce((sum, scene) => sum + sceneRules[scene.key].filter((rule) => !rule.isDefault).length, 0)} 条`,
      reason: '更新开盘交易时段、各场景价格区间与兜底配置',
      operator: '林晓',
      createdAt: now,
    })
    Object.assign(config, patch)
    savedAt.value = formatClock(new Date())
    await loadSceneRules()
    await loadEvents()
    emit('saved')
  } catch (error) {
    console.error('[BaseRateStrategy] 保存配置失败', error)
    showToast(error.message || '保存失败，请重试', 2600)
  } finally {
    configSaving.value = false
  }
}

/* ---------- 临时应急锁价 ---------- */

const rateModalVisible = ref(false)
const rateSaving = ref(false)
const rateForm = reactive({ price: '', start: '', end: '', reason: '' })

function toLocalInput(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function openRateModal() {
  rateForm.price = round2(lockedNow.value ? Number(config.lockedPrice) : basePrice.value)
  rateForm.start = toLocalInput(lockedNow.value ? config.lockStartAt : new Date().toISOString())
  rateForm.end = toLocalInput(config.lockUntil && new Date(config.lockUntil) > new Date()
    ? config.lockUntil
    : new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString())
  rateForm.reason = ''
  rateModalVisible.value = true
}

async function submitRate() {
  const target = round2(Number(rateForm.price))
  if (!(target > 0)) {
    showToast('请填写大于 0 的锁定价', 2600)
    return
  }
  if (!rateForm.start) {
    showToast('请填写锁价生效时间', 2600)
    return
  }
  if (!rateForm.end) {
    showToast('请填写锁价失效时间', 2600)
    return
  }
  if (new Date(rateForm.end).getTime() <= new Date(rateForm.start).getTime()) {
    showToast('失效时间需晚于生效时间', 2600)
    return
  }
  const change = round2(Math.abs(target - Number(basePrice.value)))
  if (change > Number(config.maxAdjust)) {
    showToast(`本次调价 ${money(change)} 元/克，超过单次调价上限 ${config.maxAdjust} 元/克，已阻断提交`, 3000)
    return
  }
  if (!rateForm.reason.trim()) {
    showToast('请填写锁价原因', 2600)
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
    emit('saved')
  } catch (error) {
    console.error('[BaseRateStrategy] 临时锁价失败', error)
    showToast(error.message || '锁价失败，请重试', 2600)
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
  emit('saved')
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
watch(() => props.visible, (value) => {
  if (!value) return
  loadConfig()
  loadSceneRules()
  loadEvents()
})
onBeforeUnmount(() => {
  if (clockTimer) window.clearInterval(clockTimer)
})
</script>

<style scoped>
.base-rate-page { display: flex; flex-direction: column; gap: var(--space-md); }
.base-rate-page .card { border: 1px solid var(--border-light); box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 24px rgba(15, 23, 42, 0.04); }
.status-card { background: var(--bg-card); }
.action-bar {
  position: sticky;
  bottom: 0;
  z-index: 8;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-md);
  margin: 0 calc(-1 * var(--space-xl)) calc(-1 * var(--space-xl));
  padding: var(--space-md) var(--space-xl);
  background: var(--bg-card);
  border-top: 1px solid var(--border-light);
  border-radius: 0;
  box-shadow: 0 -6px 16px rgba(15, 23, 42, 0.05);
}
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
.scene-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-md); align-items: start; }
.scene-block { background: var(--bg-hover); border: 1px solid var(--border-light); border-radius: var(--radius-md); padding: var(--space-sm) var(--space-md); }
.scene-head { display: flex; align-items: center; gap: var(--space-sm); padding: 2px 0 var(--space-sm); }
.scene-head .scene-tip { flex: 1; color: var(--text-muted); font-size: var(--fs-12); }
.scene-name { flex: 0 0 auto; color: var(--text-main); font-size: var(--fs-13); font-weight: 500; }
.scene-rule-list { position: relative; }
.scene-rule-head {
  display: grid;
  grid-template-columns: 48px 280px 164px 116px 240px 64px 72px 34px;
  column-gap: 8px;
  align-items: center;
  padding: 2px 2px 6px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  border-bottom: 1px solid var(--border-light);
}
.col-tip { position: relative; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
.tip-icon { width: 12px; height: 12px; flex: none; color: var(--text-muted); cursor: help; }
.scene-rule-head .align-right { justify-self: end; }
.col-tip::after {
  content: attr(data-tip);
  position: absolute;
  left: 0;
  top: calc(100% + 8px);
  z-index: 30;
  width: 210px;
  padding: 6px 9px;
  border-radius: var(--radius-sm);
  background: rgba(17, 24, 39, 0.94);
  color: #fff;
  font-size: var(--fs-12);
  font-weight: 400;
  line-height: 1.5;
  text-align: left;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  transform: translateY(-2px);
  transition: opacity 0.15s ease, transform 0.15s ease;
  pointer-events: none;
}
.col-tip:hover::after { opacity: 1; visibility: visible; transform: translateY(0); }
.col-tip.align-right::after { left: auto; right: 0; }
.scene-rule {
  display: grid;
  grid-template-columns: 48px 280px 164px 116px 240px 64px 72px 34px;
  column-gap: 8px;
  row-gap: 4px;
  align-items: center;
  padding: 10px 2px;
  border-top: 1px dashed var(--border-light);
}
.scene-rule-head + .scene-rule { border-top: 0; }
.scene-rule:hover { background: var(--bg-hover); }
.scene-rule.is-off { opacity: 0.55; }
.scene-check { grid-column: 1; grid-row: 1; display: flex; align-items: center; padding-left: 2px; }
.scene-check input { width: 14px; height: 14px; margin: 0; cursor: pointer; accent-color: var(--brand-primary, #c9a227); }
.range-all { grid-column: 2; grid-row: 1; color: var(--text-main); font-size: var(--fs-13); font-weight: 500; }
.range-field { grid-column: 2; grid-row: 1; display: inline-flex; align-items: center; gap: 4px; }
.range-symbol { color: var(--text-secondary); font-size: var(--fs-13); }
.range-var { color: var(--text-secondary); font-size: var(--fs-12); white-space: nowrap; }
.range-input { width: 52px; height: 28px; padding: 0 6px; font-size: var(--fs-12); text-align: center; }
.range-unit { margin-left: 2px; color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.scene-select { grid-column: 3; grid-row: 1; width: 100%; }
.scene-value { grid-column: 4; grid-row: 1; display: inline-flex; align-items: center; gap: 4px; }
.scene-value .unit { font-style: normal; color: var(--text-muted); font-size: var(--fs-12); }
.scene-value .scene-input { width: 64px; height: 28px; }
.scene-input { width: 64px; height: 28px; }
.scene-empty { grid-column: 4; grid-row: 1; color: var(--text-muted); }
.scene-preview { grid-column: 6; grid-row: 1; justify-self: end; color: var(--text-secondary); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.scene-state { grid-column: 7; grid-row: 1; display: flex; align-items: center; }
.scene-delete { grid-column: 8; grid-row: 1; justify-self: end; }
.rule-hint { grid-column: 5; grid-row: 1; min-width: 0; color: var(--text-muted); font-size: var(--fs-12); line-height: 1.5; }
.align-right { text-align: right; }
.scene-off { color: var(--text-muted); font-size: var(--fs-12); }
.time-range { display: flex; align-items: center; gap: var(--space-sm); }
.time-range input { flex: 1; min-width: 0; }
.time-range-sep { color: var(--text-muted); font-size: var(--fs-12); }
.price-change { font-variant-numeric: tabular-nums; }
.price-change strong { color: var(--text-main); font-weight: 600; }
</style>