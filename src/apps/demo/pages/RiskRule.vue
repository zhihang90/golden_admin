<template>
  <div class="risk-config-page">
    <div class="risk-config">
      <aside class="scene-menu card">
        <div class="scene-menu-title">触发场景</div>
        <button
          v-for="scene in SCENES"
          :key="scene"
          class="scene-item"
          :class="{ active: activeScene === scene }"
          type="button"
          @click="activeScene = scene"
        >
          <span>{{ scene }}</span>
          <span class="scene-side">
            <span v-if="sceneDirty(scene)" class="unsaved-dot" title="有未保存的修改"></span>
            <span class="scene-count">{{ sceneCount(scene) }}</span>
          </span>
        </button>
      </aside>

      <section class="rules-content">
        <div v-if="loading" class="card state-card">正在加载风控规则…</div>
        <div v-else-if="!currentRules.length" class="card state-card">当前场景暂无风控规则</div>
        <div v-else class="rule-grid">
          <article
            v-for="rule in currentRules"
            :key="rule.id"
            :ref="(el) => setCardRef(el, rule.id)"
            class="card rule-card"
            :class="{ 'is-disabled': !rule.enabled }"
          >
            <div class="rule-head">
              <strong class="rule-title">{{ rule.name }}</strong>
              <button
                class="switch"
                :class="{ on: rule.enabled }"
                type="button"
                role="switch"
                :aria-checked="rule.enabled"
                :aria-label="`${rule.name}${rule.enabled ? '已开启' : '已关闭'}`"
                :disabled="!canEdit || saving"
                @click="toggleRule(rule)"
              >
                <span class="switch-text">{{ rule.enabled ? '开' : '关' }}</span>
                <span class="switch-dot"></span>
              </button>
            </div>

            <p class="rule-desc">
              <template v-for="(part, index) in rule.parts" :key="index">
                <input
                  v-if="part.input"
                  v-model="rule.params[part.input]"
                  class="inline-input"
                  :class="{ 'is-time': rule.fields[part.input].type === 'time' }"
                  :type="rule.fields[part.input].type || 'number'"
                  :min="rule.fields[part.input].min"
                  :max="rule.fields[part.input].max"
                  :step="rule.fields[part.input].step"
                  :disabled="!canEdit || !rule.enabled || saving"
                  :aria-label="`${rule.name}${rule.fields[part.input].label}`"
                />
                <span v-else>{{ part.text }}</span>
              </template>
            </p>
          </article>
        </div>
      </section>
    </div>

    <div class="save-bar">
      <span v-if="isDirty" class="save-hint">有未保存的修改</span>
      <button
        class="btn btn-primary"
        type="button"
        :disabled="!canEdit || !isDirty || saving"
        @click="saveAll"
      >
        {{ saving ? '保存中…' : '保存配置' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useAuth } from '../../../framework/permission/auth.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock } from '../mock.js'

const SCENES = ['下单', '充值', '提现', '登录']

function numberField(label, extra = {}) {
  return { label, min: 1, step: 1, ...extra }
}

// parts 按顺序拼接成业务话术；input 对应 fields 与 params 中的键。
const RULE_CONFIGS = {
  RR001: {
    fields: {
      amount: numberField('订单金额', { min: 1, step: 1000 }),
    },
    defaults: { amount: 100000 },
    parts: [
      { text: '开启后，单笔订单金额达到 ' },
      { input: 'amount' },
      { text: ' 元时，需人工复核通过后方可履约发货。' },
    ],
    condition: (p) => `单笔销售金额 ≥ ¥${formatNumber(p.amount)}`,
  },
  RR002: {
    fields: {
      hours: numberField('设备统计时长'),
      accounts: numberField('下单账号数', { integer: true }),
    },
    defaults: { hours: 24, accounts: 3 },
    parts: [
      { text: '开启后，同一设备在 ' },
      { input: 'hours' },
      { text: ' 小时内下单账号数达到 ' },
      { input: 'accounts' },
      { text: ' 个及以上时，系统将自动拦截。' },
    ],
    condition: (p) => `同一设备 ${formatNumber(p.hours)} 小时内下单账号数 ≥ ${formatNumber(p.accounts)}`,
  },
  RR003: {
    fields: {
      start: { type: 'time', label: '开始时间' },
      end: { type: 'time', label: '结束时间' },
      orders: numberField('下单笔数', { integer: true }),
    },
    defaults: { start: '23:00', end: '06:00', orders: 5 },
    parts: [
      { text: '开启后，每日 ' },
      { input: 'start' },
      { text: ' 至 ' },
      { input: 'end' },
      { text: ' 下单笔数达到 ' },
      { input: 'orders' },
      { text: ' 笔及以上时，需人工复核。' },
    ],
    condition: (p) => `${p.start}-${p.end} 下单笔数 ≥ ${formatNumber(p.orders)}`,
  },
  RR004: {
    fields: {
      hours: numberField('异地登录后的下单时长'),
    },
    defaults: { hours: 1 },
    parts: [
      { text: '开启后，登录地与常用地不一致，且登录后 ' },
      { input: 'hours' },
      { text: ' 小时内下单时，需人工复核。' },
    ],
    condition: (p) => `登录地与常用地不一致且 ${formatNumber(p.hours)} 小时内下单`,
  },
  RR005: {
    fields: {
      days: numberField('退款统计天数'),
      rate: numberField('退款率', { min: 1, max: 100 }),
      refunds: numberField('退款笔数', { integer: true }),
    },
    defaults: { days: 30, rate: 40, refunds: 3 },
    parts: [
      { text: '开启后，近 ' },
      { input: 'days' },
      { text: ' 天退款率达到 ' },
      { input: 'rate' },
      { text: '%，且退款达到 ' },
      { input: 'refunds' },
      { text: ' 笔时，需人工复核。' },
    ],
    condition: (p) => `近 ${formatNumber(p.days)} 天退款率 ≥ ${formatNumber(p.rate)}% 且退款 ≥ ${formatNumber(p.refunds)} 笔`,
  },
  RR007: {
    fields: {
      days: numberField('账户变更统计天数'),
      changes: numberField('收款账户变更次数', { integer: true }),
    },
    defaults: { days: 30, changes: 2 },
    parts: [
      { text: '开启后，' },
      { input: 'days' },
      { text: ' 天内变更收款账户达到 ' },
      { input: 'changes' },
      { text: ' 次及以上时，系统将冻结账户。' },
    ],
    condition: (p) => `${formatNumber(p.days)} 天内变更收款账户 ≥ ${formatNumber(p.changes)} 次`,
  },
  RR008: {
    fields: {
      minutes: numberField('重复提交统计时长'),
      submissions: numberField('订单提交次数', { integer: true }),
    },
    defaults: { minutes: 10, submissions: 8 },
    parts: [
      { text: '开启后，同一会员 ' },
      { input: 'minutes' },
      { text: ' 分钟内提交订单达到 ' },
      { input: 'submissions' },
      { text: ' 次及以上时，系统将自动拦截。' },
    ],
    condition: (p) => `同一会员 ${formatNumber(p.minutes)} 分钟内提交订单 ≥ ${formatNumber(p.submissions)} 次`,
  },
  RR009: {
    fields: {},
    defaults: {},
    parts: [{ text: '开启后，收货地址命中历史风险地址库时，系统将自动拦截。' }],
    condition: () => '收货地址命中历史风险地址库',
  },
}

const auth = useAuth()
const canEdit = auth.hasPermission('risk:edit')

const loading = ref(true)
const saving = ref(false)
const activeScene = ref(SCENES[0])
const rules = ref([])
const savedMap = ref({})
const cardRefs = new Map()

const rulesByScene = computed(() => Object.fromEntries(
  SCENES.map((scene) => [scene, rules.value.filter((rule) => rule.scene === scene)]),
))
const currentRules = computed(() => rulesByScene.value[activeScene.value] || [])
const dirtyRules = computed(() => rules.value.filter((rule) => isRuleDirty(rule)))
const isDirty = computed(() => dirtyRules.value.length > 0)

function formatNumber(value) {
  return Number(value).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

function setCardRef(el, id) {
  if (el) cardRefs.set(id, el)
  else cardRefs.delete(id)
}

function sceneCount(scene) {
  return rulesByScene.value[scene]?.length || 0
}

function sceneDirty(scene) {
  return dirtyRules.value.some((rule) => rule.scene === scene)
}

function createSavedMap(list) {
  return Object.fromEntries(list.map((rule) => [
    rule.id,
    { enabled: rule.enabled, params: { ...rule.params } },
  ]))
}

function isSameValue(left, right) {
  if (left === '' || right === '') return left === right
  if (left === null || right === null || left === undefined || right === undefined) return left === right
  return String(left) === String(right)
}

function isRuleDirty(rule) {
  const saved = savedMap.value[rule.id]
  if (!saved) return false
  if (saved.enabled !== rule.enabled) return true
  return Object.keys(rule.fields).some((key) => !isSameValue(saved.params[key], rule.params[key]))
}

function toggleRule(rule) {
  if (!canEdit || saving.value) return
  rule.enabled = !rule.enabled
}

function validateRule(rule) {
  const values = {}
  for (const [key, field] of Object.entries(rule.fields)) {
    const value = rule.params[key]
    if (field.type === 'time') {
      if (String(value ?? '').trim() === '') {
        return { valid: false, message: `「${rule.name}」的${field.label}不能为空` }
      }
      values[key] = value
      continue
    }

    if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) {
      return { valid: false, message: `「${rule.name}」的${field.label}需填写有效数字` }
    }
    const number = Number(value)
    if (number < field.min || (field.max !== undefined && number > field.max)) {
      const rangeText = field.max !== undefined
        ? `在 ${field.min} 到 ${field.max} 之间`
        : `不小于 ${field.min}`
      return { valid: false, message: `「${rule.name}」的${field.label}需${rangeText}` }
    }
    if (field.integer && !Number.isInteger(number)) {
      return { valid: false, message: `「${rule.name}」的${field.label}需为整数` }
    }
    values[key] = number
  }
  return { valid: true, values }
}

async function saveAll() {
  if (!canEdit || saving.value || !isDirty.value) return

  const pending = []
  for (const rule of dirtyRules.value) {
    const result = validateRule(rule)
    if (!result.valid) {
      activeScene.value = rule.scene
      showToast(result.message, 3200)
      await nextTick()
      cardRefs.get(rule.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    pending.push({ rule, values: result.values })
  }

  saving.value = true
  const updatedAt = new Date().toISOString()
  try {
    await Promise.all(pending.map(({ rule, values }) => mock.update('riskRules', rule.id, {
      status: rule.enabled ? '启用' : '停用',
      params: values,
      condition: rule.formatCondition(values),
      updatedAt,
      updatedBy: '系统管理员',
    })))

    for (const { rule, values } of pending) {
      Object.assign(rule.params, values)
      rule.condition = rule.formatCondition(values)
      rule.updatedAt = updatedAt
    }
    savedMap.value = createSavedMap(rules.value)
    showToast(`已保存 ${pending.length} 条规则配置`)
  } catch (error) {
    console.error('[RiskRule] 保存配置失败', error)
    showToast(error.message || '保存失败，请重试')
  } finally {
    saving.value = false
  }
}

async function loadRules() {
  loading.value = true
  try {
    const result = await mock.query('riskRules', { page: 1, pageSize: 10000 })
    rules.value = result.list.map((row) => {
      const config = RULE_CONFIGS[row.id]
      const fields = config?.fields || {}
      const params = { ...(config?.defaults || {}) }
      if (row.params && typeof row.params === 'object') {
        for (const key of Object.keys(params)) {
          if (row.params[key] !== undefined) params[key] = row.params[key]
        }
      }
      return {
        id: row.id,
        name: row.name,
        scene: row.scene,
        action: row.action,
        priority: row.priority,
        condition: row.condition,
        enabled: row.status === '启用',
        fields,
        params,
        parts: config?.parts || [{ text: row.condition }],
        formatCondition: config?.condition || (() => row.condition),
        updatedAt: row.updatedAt,
      }
    }).sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0))
    savedMap.value = createSavedMap(rules.value)
  } catch (error) {
    console.error('[RiskRule] 加载规则失败', error)
    showToast('风控规则加载失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

onMounted(loadRules)
</script>

<style scoped>
.risk-config-page { display: flex; flex-direction: column; min-height: 100%; }
.risk-config { display: grid; grid-template-columns: 184px minmax(0, 1fr); gap: var(--space-lg); align-items: start; flex: 1; }
.scene-menu { position: sticky; top: 0; display: flex; flex-direction: column; gap: 4px; padding: var(--space-sm); }
.scene-menu-title:empty { display: none; }
.scene-menu-title { padding: var(--space-sm) var(--space-md) 6px; color: var(--text-muted); font-size: var(--fs-12); }
.scene-item { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); width: 100%; padding: 10px var(--space-md); border: none; border-radius: var(--radius-md); background: transparent; color: var(--text-secondary); font-size: var(--fs-14); text-align: left; cursor: pointer; transition: background 0.15s, color 0.15s; }
.scene-item:hover { background: var(--bg-muted); }
.scene-item.active { background: var(--color-primary-soft); color: var(--color-primary); font-weight: 600; }
.scene-side { display: inline-flex; align-items: center; gap: 6px; }
.scene-count { min-width: 18px; color: var(--text-muted); font-size: var(--fs-12); text-align: right; font-variant-numeric: tabular-nums; }
.scene-item.active .scene-count { color: var(--color-primary); }
.unsaved-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--color-warning); }
.rules-content { min-width: 0; }
.rule-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); }
.rule-card { display: flex; flex-direction: column; padding: var(--space-lg) var(--space-xl); }
.rule-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.rule-title { color: var(--text-main); font-size: var(--fs-14); line-height: 1.5; }
.rule-desc { flex: 1; margin-top: var(--space-sm); color: var(--text-secondary); font-size: var(--fs-13); line-height: 2.1; }
.inline-input { width: 82px; height: 30px; margin: 0 4px; padding: 0 var(--space-sm); border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-card); color: var(--text-main); font-family: inherit; font-size: var(--fs-13); text-align: center; vertical-align: middle; font-variant-numeric: tabular-nums; }
.inline-input.is-time { width: 100px; }
.inline-input:focus { border-color: var(--color-primary); outline: none; box-shadow: 0 0 0 2px var(--color-primary-soft); }
.inline-input:disabled { background: var(--bg-muted); color: var(--text-muted); cursor: not-allowed; }
.switch { position: relative; display: inline-flex; align-items: center; flex: none; width: 56px; height: 28px; padding: 0 4px; border: none; border-radius: var(--radius-full); background: var(--bg-muted); cursor: pointer; transition: background 0.2s; }
.switch.on { background: var(--color-primary); }
.switch:disabled { opacity: 0.6; cursor: not-allowed; }
.switch-dot { position: absolute; right: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2); transition: transform 0.2s; }
.switch:not(.on) .switch-dot { transform: translateX(-28px); }
.switch-text { padding-left: 6px; color: var(--text-muted); font-size: var(--fs-12); }
.switch.on .switch-text { color: #fff; }
.state-card { padding: 56px var(--space-xl); color: var(--text-muted); text-align: center; }
.save-bar { position: sticky; bottom: 0; z-index: 6; display: flex; align-items: center; justify-content: flex-end; gap: var(--space-md); margin: var(--space-xl) calc(-1 * var(--content-gutter)) calc(-1 * var(--space-2xl)); padding: var(--space-md) var(--content-gutter); background: rgba(255, 255, 255, 0.96); border-top: 1px solid var(--border-light); box-shadow: 0 -6px 16px rgba(15, 23, 42, 0.05); backdrop-filter: blur(8px); }
.save-hint { margin-right: auto; color: var(--color-warning); font-size: var(--fs-12); }
@media (max-width: 1500px) {
  .rule-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 960px) {
  .risk-config { grid-template-columns: 1fr; }
  .scene-menu { position: static; flex-direction: row; overflow-x: auto; }
  .scene-menu-title { display: none; }
  .scene-item { width: auto; flex: none; }
  .rule-grid { grid-template-columns: 1fr; }
  .save-bar { bottom: 0; }
}
</style>
