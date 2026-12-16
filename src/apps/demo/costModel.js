/**
 * 黄金成本测算模型。
 *
 * 成本按「商品分类 × 克重规格」维护，分成三类：
 * 1. 随金价：金料本金、采料手续费、顺丰保费；
 * 2. 按单固定：生产加工及损耗、运费、包装、证书、锁价软件；
 * 3. 随售价：增值税及附加、消费税、印花税、第三方支付费、账户结算费。
 *
 * 第 3 类与售价互为条件，保本价需闭式反解：
 *   实缴增值税 = 售价 × 销项税率 − 金料本金 × 可抵扣进项税率
 *   售价 × (1 − 销项×(1+附加) − 消费税 − 印花 − 支付 − 结算)
 *     = 金料本金 × (1 + 采料费率 + 保费率 − 可抵扣×(1+附加)) + 固定费用
 */
import { mock } from './mock.js'

/** 全局默认参数：费率一律用小数存储（0.13 = 13%） */
export const DEFAULT_COST_PARAMS = {
  materialRate: 0.00035,
  insuranceRate: 0.006,
  insuranceCap: 2550,
  vatRate: 0.13,
  inputVatRate: 0.13,
  surtaxRate: 0.12,
  consumptionRate: 0,
  stampRate: 0.0003,
  paymentRate: 0.003,
  settlementRate: 0.0008,
  freight: 15,
  packaging: 1.5,
  certificate: 1,
  pricingSoftware: 1,
}

/** 成本参数分组，供成本参数页与成本方案明细共用 */
export const COST_PARAM_GROUPS = [
  {
    key: 'gold',
    title: '金料与保价',
    caption: '按金料本金计取，随金价波动',
    fields: [
      { key: 'materialRate', label: '采料手续费率', percent: true, unit: '%', step: 0.001 },
      { key: 'insuranceRate', label: '顺丰保费率', percent: true, unit: '%', step: 0.001 },
      { key: 'insuranceCap', label: '保费封顶', unit: '元', step: 1 },
    ],
  },
  {
    key: 'tax',
    title: '税费',
    caption: '销售额与实缴增值税决定，已计入保本价反解',
    fields: [
      { key: 'vatRate', label: '销售增值税率', percent: true, unit: '%', step: 0.1 },
      { key: 'inputVatRate', label: '可抵扣进项税率', percent: true, unit: '%', step: 0.1 },
      { key: 'surtaxRate', label: '城建税及附加率', percent: true, unit: '%', step: 0.1 },
      { key: 'consumptionRate', label: '消费税率', percent: true, unit: '%', step: 0.1 },
      { key: 'stampRate', label: '印花税率', percent: true, unit: '%', step: 0.001 },
    ],
  },
  {
    key: 'fee',
    title: '物流、包装与收单',
    caption: '运费与包装按单计，支付与结算按销售额计',
    fields: [
      { key: 'freight', label: '顺丰运费', unit: '元/单', step: 0.5 },
      { key: 'packaging', label: '包装费', unit: '元/单', step: 0.5 },
      { key: 'certificate', label: '证书费', unit: '元/单', step: 0.5 },
      { key: 'pricingSoftware', label: '锁价软件费', unit: '元/单', step: 0.5 },
      { key: 'paymentRate', label: '第三方支付费率', percent: true, unit: '%', step: 0.001 },
      { key: 'settlementRate', label: '账户结算费率', percent: true, unit: '%', step: 0.001 },
    ],
  },
]

/** 分类可覆盖的科目：留空表示沿用全局默认，单位在控件内展示 */
export const OVERRIDE_FIELDS = [
  { key: 'freight', label: '运费', unit: '元', step: 0.5 },
  { key: 'packaging', label: '包装费', unit: '元', step: 0.5 },
  { key: 'certificate', label: '证书费', unit: '元', step: 0.5 },
  { key: 'pricingSoftware', label: '锁价软件费', unit: '元', step: 0.5 },
  { key: 'insuranceRate', label: '保费率', percent: true, unit: '%', step: 0.001 },
  { key: 'paymentRate', label: '支付费率', percent: true, unit: '%', step: 0.001 },
  { key: 'settlementRate', label: '结算费率', percent: true, unit: '%', step: 0.001 },
]

/** 常用克重规格：与金条规格一致，新增成本方案时默认全部勾选 */
export const COST_TIERS = [1, 2, 5, 10, 20, 30, 50, 100, 200, 500, 1000]

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

/** 只保留已知参数键并转为数字，避免把 id / 分类名等字段混进参数 */
function pickParams(source = {}) {
  const result = {}
  Object.keys(DEFAULT_COST_PARAMS).forEach((key) => {
    const value = source[key]
    if (value === '' || value === null || value === undefined) return
    if (!Number.isFinite(Number(value))) return
    result[key] = Number(value)
  })
  return result
}

/** 分类覆盖优先于全局默认，未覆盖的科目沿用全局 */
export function resolveCostParams(baseParams, overrides, category) {
  return { ...DEFAULT_COST_PARAMS, ...pickParams(baseParams), ...pickParams(overrides?.[category]) }
}

/**
 * 单个克重规格的成本拆解与保本价。
 * scheme 提供该档的加工及损耗费，其余科目来自参数。
 */
export function computeCost(scheme, params, goldPrice) {
  const merged = { ...DEFAULT_COST_PARAMS, ...pickParams(params) }
  const grams = Number(scheme?.grams || 0)
  const gold = round2(Number(goldPrice || 0) * grams)
  const materialFee = round2(gold * merged.materialRate)
  const insurance = round2(Math.min(gold * merged.insuranceRate, merged.insuranceCap))
  const processing = round2(scheme?.processingFee || 0)
  const freight = round2(merged.freight)
  const packaging = round2(merged.packaging)
  const certificate = round2(merged.certificate)
  const pricingSoftware = round2(merged.pricingSoftware)
  const fixed = round2(processing + freight + packaging + certificate + pricingSoftware)
  const logistics = round2(insurance + freight + packaging + certificate + pricingSoftware)

  const priceRate = merged.vatRate * (1 + merged.surtaxRate) + merged.consumptionRate
    + merged.stampRate + merged.paymentRate + merged.settlementRate
  const credit = gold * merged.inputVatRate * (1 + merged.surtaxRate)
  const breakeven = round2((gold + materialFee + insurance + fixed - credit) / (1 - priceRate))

  const vat = round2(breakeven * merged.vatRate - gold * merged.inputVatRate)
  const surtax = round2(vat * merged.surtaxRate)
  const consumption = round2(breakeven * merged.consumptionRate)
  const stamp = round2(breakeven * merged.stampRate)
  const payment = round2(breakeven * merged.paymentRate)
  const settlement = round2(breakeven * merged.settlementRate)
  const taxes = round2(vat + surtax + consumption + stamp)
  const settlementFees = round2(payment + settlement)
  const totalCost = round2(gold + materialFee + processing + logistics + taxes + settlementFees)
  const suggested = Math.ceil(breakeven)

  return {
    grams,
    gold,
    materialFee,
    insurance,
    processing,
    freight,
    packaging,
    certificate,
    pricingSoftware,
    fixed,
    logistics,
    vat,
    surtax,
    consumption,
    stamp,
    payment,
    settlement,
    taxes,
    settlementFees,
    totalCost,
    unitCost: round2(grams ? totalCost / grams : 0),
    breakeven,
    breakevenUnit: round2(grams ? breakeven / grams : 0),
    suggested,
    suggestedUnit: round2(grams ? suggested / grams : 0),
    priceRate,
  }
}

/** 保本价对应的科目明细，成本方案弹层与成本参数页复用 */
export function costBreakdown(scheme, params, goldPrice) {
  const cost = computeCost(scheme, params, goldPrice)
  return [
    { label: '金条本金', basis: '金价 × 克重', value: cost.gold },
    { label: '采料手续费', basis: '金条本金 × 采料费率', value: cost.materialFee },
    { label: '生产加工及损耗', basis: '按克重规格配置', value: cost.processing },
    { label: '顺丰运费', basis: '按单固定', value: cost.freight },
    { label: '顺丰保费', basis: '金条本金 × 保费率（封顶）', value: cost.insurance },
    { label: '包装费', basis: '按单固定', value: cost.packaging },
    { label: '证书费', basis: '按单固定', value: cost.certificate },
    { label: '锁价软件费', basis: '按单固定', value: cost.pricingSoftware },
    { label: '实缴增值税', basis: '销售额 × 销项税率 − 金条本金 × 进项税率', value: cost.vat },
    { label: '城建税及附加', basis: '实缴增值税 × 附加率', value: cost.surtax },
    { label: '消费税', basis: '销售额 × 消费税率', value: cost.consumption },
    { label: '印花税', basis: '销售额 × 印花税率', value: cost.stamp },
    { label: '第三方支付费', basis: '销售额 × 支付费率', value: cost.payment },
    { label: '账户结算费', basis: '销售额 × 结算费率', value: cost.settlement },
  ]
}

/** 按分类 + 克重规格匹配启用中的成本方案 */
export function findCostScheme(schemes, category, grams) {
  if (!category || !(Number(grams) > 0)) return null
  return (schemes || []).find((item) => item.category === category
    && Number(item.grams) === Number(grams)
    && item.status !== '停用') || null
}

/** 分类 + 克重规格的成本测算，未配置成本方案时返回 null */
export function schemeCost(context, category, grams, goldPrice) {
  if (!context) return null
  const scheme = findCostScheme(context.schemes, category, grams)
  if (!scheme) return null
  const params = resolveCostParams(context.base, context.overrides, category)
  return { scheme, params, ...computeCost(scheme, params, goldPrice) }
}

/** 规则的克重规格：优先取规则自身配置，其次从「金条 10克」这类名称中兜底解析 */
export function ruleGrams(rule) {
  if (!rule) return 0
  if (Number(rule.grams) > 0) return Number(rule.grams)
  const match = String(rule.name || '').match(/(\d+(?:\.\d+)?)\s*克/)
  return match ? Number(match[1]) : 0
}

let cache = null
let pending = null

/** 成本数据变更后调用，下一次读取会重新取数 */
export function invalidateCostCache() {
  cache = null
  pending = null
}

/** 读取成本参数、分类覆盖与成本方案（进程内缓存，避免每个页面重复请求） */
export async function loadCostContext() {
  if (cache) return cache
  if (!pending) {
    pending = Promise.all([
      mock.query('costParams', { page: 1, pageSize: 10 }),
      mock.query('costCategoryOverrides', { page: 1, pageSize: 100 }),
      mock.query('costSchemes', { page: 1, pageSize: 1000 }),
    ]).then(([paramResult, overrideResult, schemeResult]) => {
      const overrides = {}
      overrideResult.list.forEach((row) => { overrides[row.category] = pickParams(row) })
      cache = {
        base: { ...DEFAULT_COST_PARAMS, ...pickParams(paramResult.list[0]) },
        overrides,
        schemes: schemeResult.list,
      }
      pending = null
      return cache
    })
  }
  return pending
}
