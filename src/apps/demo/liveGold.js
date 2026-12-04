/**
 * 全局实时金价：单例数据源，每 3 秒模拟一次跳动。
 * 顶栏金价与「按金价联动」商品的展示售价共用同一份报价。
 */
import { readonly, ref } from 'vue'

const TICK_MS = 3000
const OPEN_PRICE = 603.56
const INITIAL_PRICE = 608

const price = ref(INITIAL_PRICE)
const updatedAt = ref(new Date().toISOString())

/** 品类溢价规则，与销售溢价规则种子数据一致 */
const PREMIUM = {
  bar: { rate: 0.0493, craftFee: 0 },
  zodiac: { rate: 0.08, craftFee: 12 },
  coin: { rate: 0.06, craftFee: 15 },
}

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

/** 按金价联动商品的售价：（金价 ×（1 + 溢价率）+ 工费）× 克重 */
export function linkedPrice(category, grams, goldPrice = price.value) {
  const rule = PREMIUM[category] || { rate: 0, craftFee: 0 }
  return round2((goldPrice * (1 + rule.rate) + rule.craftFee) * Number(grams || 0))
}
