<template>
  <ProModal
    :visible="visible"
    title="交易时段配置"
    width="820px"
    :show-footer="false"
    :close-on-mask="false"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="session-page">
      <p class="session-tip">按天设置可交易时段，未勾选的日期按休盘处理；结束时间早于开始时间表示跨天（如 21:00 至 02:30 为次日凌晨）。</p>

      <div class="schedule-list" @input="savedAt = ''" @change="savedAt = ''">
        <div v-for="day in WEEKDAYS" :key="day.value" class="schedule-row">
          <label class="form-check schedule-day">
            <input
              type="checkbox"
              :checked="schedule[day.value].length > 0"
              @change="toggleDay(day.value, $event.target.checked)"
            />{{ day.label }}
          </label>
          <div v-if="schedule[day.value].length" class="schedule-windows">
            <div v-for="(item, index) in schedule[day.value]" :key="index" class="window-row">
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

      <div class="action-bar">
        <span class="saved-tip" :class="{ dirty: !savedAt }">{{ savedAt ? `已保存 ${savedAt}` : '有未保存的修改' }}</span>
        <button class="btn btn-primary" type="button" :disabled="saving" @click="saveConfig">
          {{ saving ? '保存中…' : '保存配置' }}
        </button>
      </div>
    </div>
  </ProModal>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import ProModal from '../../../framework/components/ProModal.vue'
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

function cloneSchedule(source = DEFAULT_SCHEDULE) {
  const result = {}
  for (const day of WEEKDAYS) {
    result[day.value] = (source[day.value] || []).map((item) => ({ ...item }))
  }
  return result
}

const schedule = reactive(cloneSchedule())
const saving = ref(false)
const savedAt = ref('')

function restoreSchedule(source) {
  const next = cloneSchedule(source)
  for (const day of WEEKDAYS) schedule[day.value] = next[day.value]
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

async function loadConfig() {
  try {
    const config = await mock.get('baseRateConfig', 'global')
    restoreSchedule(config?.schedule?.mon ? config.schedule : DEFAULT_SCHEDULE)
    savedAt.value = ''
  } catch (error) {
    console.error('[交易时段配置] 加载失败', error)
    restoreSchedule(DEFAULT_SCHEDULE)
  }
}

function toggleDay(day, checked) {
  schedule[day] = checked ? [{ start: '09:30', end: '15:00' }] : []
}
function addWindow(day) {
  schedule[day].push({ start: '', end: '' })
}
function removeWindow(day, index) {
  schedule[day].splice(index, 1)
}

function validateSchedule() {
  let dayCount = 0
  for (const day of WEEKDAYS) {
    const windows = schedule[day.value]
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
  return ''
}

async function saveConfig() {
  const message = validateSchedule()
  if (message) {
    showToast(message, 2600)
    return
  }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const patch = {
      schedule: cloneSchedule(schedule),
      updatedAt: now,
      operator: '林晓',
    }
    await mock.update('baseRateConfig', 'global', patch)
    savedAt.value = formatClock(new Date())
    emit('saved')
    showToast('交易时段已保存')
  } catch (error) {
    console.error('[交易时段配置] 保存失败', error)
    showToast(error.message || '保存失败，请重试', 2600)
  } finally {
    saving.value = false
  }
}

watch(
  () => props.visible,
  (value) => {
    if (value) loadConfig()
  },
  { immediate: true },
)
</script>

<style scoped>
.session-page { display: flex; flex-direction: column; gap: var(--space-md); }
.session-tip { margin: 0; color: var(--text-muted); font-size: var(--fs-12); line-height: 1.7; }
.saved-tip { color: var(--text-muted); font-size: var(--fs-12); }
.saved-tip.dirty { color: var(--color-warning); }
.schedule-list { display: flex; flex-direction: column; gap: 6px; }
.schedule-row { display: flex; align-items: flex-start; gap: var(--space-md); padding: 6px 0; border-top: 1px dashed var(--border-lighter); }
.schedule-row:first-child { border-top: none; }
.schedule-day { flex: 0 0 84px; padding-top: 6px; }
.schedule-windows { display: flex; flex-wrap: wrap; align-items: center; gap: 6px var(--space-md); }
.schedule-rest { padding-top: 6px; color: var(--text-muted); font-size: var(--fs-12); }
.window-row { display: flex; align-items: center; gap: var(--space-sm); }
.window-time { width: 120px; }
.window-sep { color: var(--text-muted); font-size: var(--fs-12); }
.overnight-tag { padding: 0 6px; border-radius: var(--radius-sm); background: var(--color-info-soft); color: var(--color-info); font-size: var(--fs-12); }
.action-bar {
  position: sticky;
  bottom: 0;
  z-index: 8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  margin: var(--space-sm) calc(-1 * var(--space-xl)) calc(-1 * var(--space-xl));
  padding: var(--space-md) var(--space-xl);
  background: var(--bg-card);
  border-top: 1px solid var(--border-light);
}
</style>
