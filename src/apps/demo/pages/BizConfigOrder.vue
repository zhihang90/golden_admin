<template>
  <div class="biz-config">
    <aside class="module-menu card">
      <button
        v-for="item in modules"
        :key="item.key"
        class="module-item"
        :class="{ active: activeModule === item.key }"
        type="button"
        @click="activeModule = item.key"
      >
        {{ item.label }}
      </button>
    </aside>

    <div class="config-content">
      <section v-for="item in configItems" :key="item.key" class="card config-card">
        <div class="config-head">
          <strong class="config-title">{{ item.title }}</strong>
          <button
            class="switch"
            :class="{ on: config[item.key].enabled }"
            type="button"
            role="switch"
            :aria-checked="config[item.key].enabled"
            :disabled="!canEdit"
            @click="toggle(item.key)"
          >
            <span class="switch-text">{{ config[item.key].enabled ? '开' : '关' }}</span>
            <span class="switch-dot"></span>
          </button>
        </div>
        <p class="config-desc">
          <template v-for="(part, index) in item.parts" :key="index">
            <input
              v-if="part.input"
              v-model.number="config[item.key][part.input]"
              class="inline-input"
              type="number"
              min="1"
              :disabled="!canEdit || !config[item.key].enabled"
              @change="save"
            />
            <span v-else>{{ part.text }}</span>
          </template>
        </p>
      </section>

      <section v-for="item in addressItems" :key="item.key" class="card config-card address-card">
        <div class="config-head">
          <strong class="config-title">{{ item.title }}</strong>
          <span class="config-tip">{{ item.tip }}</span>
        </div>
        <div class="address-fields">
          <div class="address-field">
            <label>联系人</label>
            <input v-model.trim="config[item.key].contact" class="form-control" type="text" maxlength="20" placeholder="姓名" :disabled="!canEdit" @change="save" />
          </div>
          <div class="address-field">
            <label>联系电话</label>
            <input v-model.trim="config[item.key].phone" class="form-control" type="text" maxlength="20" placeholder="手机或座机" :disabled="!canEdit" @change="save" />
          </div>
          <div class="address-field is-wide">
            <label>地址</label>
            <input v-model.trim="config[item.key].address" class="form-control" type="text" maxlength="80" placeholder="省市区及街道、门牌号等" :disabled="!canEdit" @change="save" />
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useAuth } from '../../../framework/permission/auth.js'
import { showToast } from '../../../framework/utils/toast.js'

const STORAGE_KEY = 'anshenghua-gold-admin:biz-config:v1'

const modules = [{ key: 'order', label: '订单配置' }]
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
  } catch {
    // 本地配置损坏时按默认值展示
  }
}

function save() {
  const snapshot = {}
  for (const item of [...configItems, ...addressItems]) {
    snapshot[item.key] = { ...config[item.key] }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
}

function toggle(key) {
  config[key].enabled = !config[key].enabled
  save()
  showToast(config[key].enabled ? '已开启并保存' : '已关闭并保存')
}

onMounted(load)
</script>

<style scoped>
.biz-config { display: flex; gap: var(--space-lg); align-items: flex-start; }
.module-menu { display: flex; flex-direction: column; gap: 2px; width: 200px; flex-shrink: 0; padding: var(--space-sm); }
.module-item { padding: var(--space-sm) var(--space-md); border: none; border-radius: var(--radius-md); background: transparent; color: var(--text-secondary); font-size: var(--fs-14); text-align: left; cursor: pointer; }
.module-item:hover { background: var(--bg-muted); }
.module-item.active { background: var(--color-primary-soft); color: var(--color-primary); font-weight: 600; }
.config-content { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); flex: 1; min-width: 0; align-content: start; }
.config-card { padding: var(--space-lg) var(--space-xl); }
.config-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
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
.address-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); margin-top: var(--space-md); }
.address-field { display: flex; align-items: center; gap: var(--space-sm); }
.address-field.is-wide { grid-column: 1 / -1; }
.address-field label { flex-shrink: 0; width: 60px; color: var(--text-secondary); font-size: var(--fs-13); }
.address-field .form-control { flex: 1; min-width: 0; height: 30px; font-size: var(--fs-13); }
</style>
