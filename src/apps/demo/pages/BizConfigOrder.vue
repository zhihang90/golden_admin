<template>
  <div class="biz-config card">
    <aside class="tab-nav" role="tablist">
      <button
        v-for="item in modules"
        :key="item.key"
        class="tab-nav-item"
        :class="{ active: activeModule === item.key }"
        type="button"
        role="tab"
        :aria-selected="activeModule === item.key"
        @click="activeModule = item.key"
      >
        {{ item.label }}
      </button>
    </aside>

    <div class="config-panel">
      <div v-if="activeModule === 'order'" class="config-grid">
        <section v-for="item in configItems" :key="item.key" class="config-block" :class="{ 'is-editing': isEditing(item.key) }">
          <div class="config-head">
            <strong class="config-title">{{ item.title }}</strong>
            <div class="config-head-right">
              <button
                class="switch"
                :class="{ on: config[item.key].enabled }"
                type="button"
                role="switch"
                :aria-checked="config[item.key].enabled"
                :disabled="!canEdit || !isEditing(item.key)"
                @click="toggle(item.key)"
              >
                <span class="switch-text">{{ config[item.key].enabled ? '开' : '关' }}</span>
                <span class="switch-dot"></span>
              </button>
              <div class="config-actions">
                <template v-if="isEditing(item.key)">
                  <button class="btn btn-text" type="button" @click="cancelEdit(item.key)">取消</button>
                  <button class="btn btn-primary btn-sm" type="button" @click="saveEdit(item.key)">保存</button>
                </template>
                <button v-else class="btn btn-text" type="button" :disabled="!canEdit" @click="startEdit(item.key)">编辑</button>
              </div>
            </div>
          </div>
          <p class="config-desc">
            <template v-for="(part, index) in item.parts" :key="index">
              <input
                v-if="part.input"
                v-model.number="config[item.key][part.input]"
                class="inline-input"
                type="number"
                min="1"
                :disabled="!canEdit || !isEditing(item.key) || !config[item.key].enabled"
              />
              <span v-else>{{ part.text }}</span>
            </template>
          </p>
        </section>

        <section v-for="item in addressItems" :key="item.key" class="config-block" :class="{ 'is-editing': isEditing(item.key) }">
          <div class="config-head">
            <strong class="config-title">{{ item.title }}</strong>
            <div class="config-actions">
              <template v-if="isEditing(item.key)">
                <button class="btn btn-text" type="button" @click="cancelEdit(item.key)">取消</button>
                <button class="btn btn-primary btn-sm" type="button" @click="saveEdit(item.key)">保存</button>
              </template>
              <button v-else class="btn btn-text" type="button" :disabled="!canEdit" @click="startEdit(item.key)">编辑</button>
            </div>
          </div>
          <p class="config-subtip">{{ item.tip }}</p>
          <div class="address-fields">
            <div class="address-field">
              <label>联系人</label>
              <input v-model.trim="config[item.key].contact" class="form-control" type="text" maxlength="20" placeholder="姓名" :disabled="!canEdit || !isEditing(item.key)" />
            </div>
            <div class="address-field">
              <label>联系电话</label>
              <input v-model.trim="config[item.key].phone" class="form-control" type="text" maxlength="20" placeholder="手机或座机" :disabled="!canEdit || !isEditing(item.key)" />
            </div>
            <div class="address-field is-wide">
              <label>地址</label>
              <input v-model.trim="config[item.key].address" class="form-control" type="text" maxlength="80" placeholder="省市区及街道、门牌号等" :disabled="!canEdit || !isEditing(item.key)" />
            </div>
          </div>
        </section>
      </div>

      <div v-else class="config-grid is-two">
        <section v-for="item in payChannels" :key="item.key" class="config-block" :class="{ 'is-editing': isEditing(item.key) }">
          <div class="config-head">
            <strong class="config-title">{{ item.label }}</strong>
            <div class="config-head-right">
              <span class="config-tip">{{ item.manual ? '手动提现 · 实时到账' : `T+${payConfig[item.key].days} 自动结算` }}</span>
              <div v-if="!item.manual" class="config-actions">
                <template v-if="isEditing(item.key)">
                  <button class="btn btn-text" type="button" @click="cancelEdit(item.key)">取消</button>
                  <button class="btn btn-primary btn-sm" type="button" @click="saveEdit(item.key)">保存</button>
                </template>
                <button v-else class="btn btn-text" type="button" :disabled="!canEdit" @click="startEdit(item.key)">编辑</button>
              </div>
            </div>
          </div>
          <p v-if="item.manual" class="config-desc">客户发起提现后实时到账，无需等待结算周期；系统按提现当天的交易生成对账批次。</p>
          <p v-else class="config-desc">
            交易成功后 T+<input
              v-model.number="payConfig[item.key].days"
              class="inline-input"
              type="number"
              min="1"
              max="30"
              :disabled="!canEdit || !isEditing(item.key)"
            /> 天自动生成结算批次；如需提前到账，可由财务手动提现，实时到账。
          </p>
          <p v-if="!item.manual" class="pay-note">调整后仅对之后新生成的结算批次生效。</p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useAuth } from '../../../framework/permission/auth.js'
import { showToast } from '../../../framework/utils/toast.js'

const STORAGE_KEY = 'anshenghua-gold-admin:biz-config:v1'

const modules = [
  { key: 'order', label: '订单配置' },
  { key: 'pay', label: '支付配置' },
]
const activeModule = ref('order')

// 业务话术化配置：parts 按顺序拼接成完整说明，input 为内联参数框
const configItems = [
  {
    key: 'autoCancel',
    title: '未支付订单自动取消',
    parts: [
      { text: '开启后，下单超过 ' },
      { input: 'minutes' },
      { text: ' 分钟仍未支付，订单自动取消并释放锁定库存。' },
    ],
    defaults: { enabled: true, minutes: 30 },
  },
  {
    key: 'priceLock',
    title: '下单锁价保护',
    parts: [
      { text: '开启后，下单后 ' },
      { input: 'minutes' },
      { text: ' 分钟内按下单时金价结算，超时未支付将按最新金价重新计价。' },
    ],
    defaults: { enabled: true, minutes: 15 },
  },
  {
    key: 'autoConfirm',
    title: '发货后自动确认收货',
    parts: [
      { text: '开启后，订单发货满 ' },
      { input: 'days' },
      { text: ' 天客户仍未确认收货，系统将自动确认收货。' },
    ],
    defaults: { enabled: true, days: 7 },
  },
  {
    key: 'largeOrderReview',
    title: '大额订单人工复核',
    parts: [
      { text: '开启后，单笔订单金额超过 ' },
      { input: 'amount' },
      { text: ' 元时，需人工复核通过后方可履约发货。' },
    ],
    defaults: { enabled: false, amount: 50000 },
  },
  {
    key: 'enterpriseAudit',
    title: '企业订单审核',
    parts: [{ text: '开启后，企业客户提交的订单需审核通过后方可生效。' }],
    defaults: { enabled: true },
  },
]

// 地址类配置：退货时取退货地址告知用户，平台寄件时取发货地址作为寄出地
const addressItems = [
  {
    key: 'shipAddress',
    title: '发货地址',
    tip: '平台寄件时展示给用户的寄出地址',
    defaults: { contact: '安盛华仓配中心', phone: '0755-88886666', address: '广东省深圳市罗湖区水贝珠宝产业园 A 座 3 层' },
  },
  {
    key: 'returnAddress',
    title: '退货地址',
    tip: '用户退货时告知用户的寄回地址',
    defaults: { contact: '安盛华售后部', phone: '0755-88886666', address: '广东省深圳市罗湖区水贝珠宝产业园 A 座 3 层售后收货组' },
  },
]

// 支付渠道自动结算天数：T+N 表示交易成功后第 N 天生成结算批次；
// 各渠道均支持财务手动提现，钱包支付仅有手动提现（实时到账），无需配置结算周期
const payChannels = [
  { key: 'wechat', label: '微信支付', manual: false },
  { key: 'alipay', label: '支付宝', manual: false },
  { key: 'unionpay', label: '云闪付', manual: false },
  { key: 'ewallet', label: '钱包支付', manual: true },
]
const payConfig = reactive({
  wechat: { days: 1 },
  alipay: { days: 1 },
  unionpay: { days: 1 },
})

const auth = useAuth()
const canEdit = auth.hasPermission('config:edit')

const config = reactive({})
for (const item of [...configItems, ...addressItems]) {
  config[item.key] = { ...item.defaults }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const saved = raw ? JSON.parse(raw) : null
    if (!saved || typeof saved !== 'object') return
    for (const item of [...configItems, ...addressItems]) {
      if (saved[item.key] && typeof saved[item.key] === 'object') {
        Object.assign(config[item.key], saved[item.key])
      }
    }
    // 旧版将地址拆为「所在地区 + 详细地址」，合并迁移到单字段
    for (const item of addressItems) {
      const legacy = saved[item.key]
      if (legacy && !legacy.address && (legacy.region || legacy.detail)) {
        config[item.key].address = [legacy.region, legacy.detail].filter(Boolean).join(' ')
      }
    }
    if (saved.settleCycles && typeof saved.settleCycles === 'object') {
      for (const channel of payChannels) {
        const savedDays = saved.settleCycles[channel.key]?.days
        if (!channel.manual && Number(savedDays) > 0) payConfig[channel.key].days = Number(savedDays)
      }
    }
  } catch {
    // 本地配置损坏时按默认值展示
  }
}

function save() {
  const snapshot = {}
  for (const item of [...configItems, ...addressItems]) {
    snapshot[item.key] = isEditing(item.key) && drafts[item.key] ? { ...drafts[item.key] } : { ...config[item.key] }
  }
  snapshot.settleCycles = {}
  for (const channel of payChannels) {
    if (channel.manual) continue
    snapshot.settleCycles[channel.key] = isEditing(channel.key) && drafts[channel.key]
      ? { ...drafts[channel.key] }
      : { ...payConfig[channel.key] }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
}

// 卡片默认只读，逐张进入编辑态后再保存，避免误改
const editing = reactive({})
const drafts = {}

function isEditing(key) {
  return Boolean(editing[key])
}

function targetOf(key) {
  return key in payConfig ? payConfig[key] : config[key]
}

function startEdit(key) {
  if (!canEdit || isEditing(key)) return
  drafts[key] = { ...targetOf(key) }
  editing[key] = true
}

function cancelEdit(key) {
  if (drafts[key]) Object.assign(targetOf(key), drafts[key])
  editing[key] = false
  delete drafts[key]
}

function saveEdit(key) {
  const target = targetOf(key)
  if (key in payConfig) {
    target.days = Math.min(30, Math.max(1, Math.round(Number(target.days) || 1)))
  }
  editing[key] = false
  delete drafts[key]
  save()
  showToast('已保存')
}

function toggle(key) {
  if (!isEditing(key)) return
  config[key].enabled = !config[key].enabled
}

onMounted(load)
</script>

<style scoped>
.biz-config { display: flex; align-items: stretch; overflow: hidden; }
.tab-nav { display: flex; flex-direction: column; gap: var(--space-sm); width: 168px; flex-shrink: 0; padding: var(--space-lg) var(--space-md); background: var(--bg-muted); }
.tab-nav-item { position: relative; padding: 12px var(--space-lg); border: none; border-radius: var(--radius-md); background: transparent; color: var(--text-secondary); font-size: var(--fs-14); font-family: inherit; text-align: left; cursor: pointer; transition: background 0.2s, color 0.2s, box-shadow 0.2s; }
.tab-nav-item:hover { color: var(--color-primary); }
.tab-nav-item.active { background: var(--bg-card); color: var(--color-primary); font-weight: 600; box-shadow: var(--shadow-sm); }
.config-panel { position: relative; flex: 1; min-width: 0; padding: var(--space-xl); }
.config-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); align-content: start; }
.config-grid.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.config-block { padding: var(--space-lg) var(--space-xl); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.config-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.config-head-right { display: flex; align-items: center; gap: var(--space-md); }
.config-actions { display: flex; align-items: center; gap: var(--space-md); }
.config-subtip { margin: var(--space-xs) 0 0; color: var(--text-muted); font-size: var(--fs-12); }
.config-title { color: var(--text-main); font-size: var(--fs-14); }
.config-desc { margin: var(--space-sm) 0 0; color: var(--text-secondary); font-size: var(--fs-13); line-height: 2; }
.inline-input { width: 90px; height: 30px; margin: 0 var(--space-xs); padding: 0 var(--space-sm); border: 1px solid var(--border-color); border-radius: var(--radius-md); text-align: center; font-size: var(--fs-13); vertical-align: middle; }
.inline-input:focus { border-color: var(--color-primary); outline: none; }
.inline-input:disabled { background: var(--bg-muted); color: var(--text-muted); }
.switch { position: relative; display: inline-flex; align-items: center; width: 56px; height: 28px; padding: 0 4px; border: none; border-radius: var(--radius-full); background: var(--bg-muted); cursor: pointer; transition: background 0.2s; }
.switch.on { background: var(--color-primary); }
.switch:disabled { opacity: 0.6; cursor: not-allowed; }
.switch-dot { position: absolute; right: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2); transition: transform 0.2s; }
.switch:not(.on) .switch-dot { transform: translateX(-28px); }
.switch-text { font-size: var(--fs-12); color: var(--text-muted); padding-left: 6px; }
.switch.on .switch-text { color: #fff; }
.config-tip { color: var(--text-muted); font-size: var(--fs-12); }
.address-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); margin-top: var(--space-sm); }
.address-field { display: flex; align-items: center; gap: var(--space-sm); }
.address-field.is-wide { grid-column: 1 / -1; }
.address-field label { flex-shrink: 0; width: 60px; color: var(--text-secondary); font-size: var(--fs-13); }
.address-field .form-control { flex: 1; min-width: 0; height: 30px; font-size: var(--fs-13); }
.pay-note { margin: var(--space-sm) 0 0; color: var(--text-muted); font-size: var(--fs-12); }
</style>
