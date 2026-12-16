/**
 * 全局实时金价：单例数据源，每 3 秒模拟一次跳动。
 * 顶栏金价与商品规格的展示售价共用同一份报价。
 */
import { readonly, ref } from 'vue'

const TICK_MS = 3000
const OPEN_PRICE = 603.56
const INITIAL_PRICE = 608

const price = ref(INITIAL_PRICE)
const updatedAt = ref(new Date().toISOString())

function round2(value) {
  return Math.round(value * 100) / 100
}

function tick() {
  const delta = round2((0.1 + Math.random() * 0.4) * (Math.random() < 0.5 ? -1 : 1))
  price.value = Math.max(1, round2(price.value + delta))
  updatedAt.value = new Date().toISOString()
}

let timer = null

export function startLiveGold() {
  if (timer) return
  timer = window.setInterval(tick, TICK_MS)
}

/** 顶栏展示用：最新价、涨跌额、涨跌幅、更新时间 */
export const liveGold = readonly({
  get price() {
    return price.value
  },
  get change() {
    return round2(price.value - OPEN_PRICE)
  },
  get changePercent() {
    return round2(((price.value - OPEN_PRICE) / OPEN_PRICE) * 100)
  },
  get updatedAt() {
    return updatedAt.value
  },
})

/**
 * 规格售价：(基础金价 ×（1 + 溢价比例）+ 工费) × 克重，或 (基础金价 + 溢价金额 + 工费) × 克重。
 * 企业用户取规则的企业配置，未单独配置时与个人同价；成本只用于试算毛利，不参与售价计算。
 */
export function linkedPrice(rule, grams, goldPrice = price.value, audience = 'individual') {
  if (!rule) return null
  const config = audience === 'enterprise' && rule.enterprisePrice ? rule.enterprisePrice : rule
  const unit = config.premiumType === 'amount'
    ? goldPrice + Number(config.premiumAmount || 0)
    : goldPrice * (1 + Number(config.premiumRate || 0))
  return round2((unit + Number(config.craftFee || 0)) * Number(grams || 0))
}
