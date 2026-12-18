/**
 * 黄金成本测算模型（成本方案 + 销售成本科目）。
 *
 * 成本口径（业务确认）：
 *   成本/克 = 入库成本（在库批次加权，入库成本 = 购金成本 + 工费 + 其他费用）
 *           + 销售成本科目的全部成本项
 *   未填写的科目一律按 0 计算，不做默认值兜底。
 *
 * 销售成本科目按计算方式分三类：
 * 1. 按入库成本计提：顺丰保费（可封顶）、按入库成本百分比的自定义科目；
 * 2. 按单固定：运费、包装、证书、锁价软件、按单固定的自定义科目；
 * 3. 按售价计提：电商服务费、IT 服务费、增值税及附加、消费税、印花税、第三方支付费、账户结算费。
 *
 * 第 3 类与售价互为条件，保本价需闭式反解：
 *   实缴增值税 = 售价 × 销项税率 − 入库成本 × 可抵扣进项税率
 *   售价 × (1 − 销项×(1+附加) − 消费税 − 印花 − 支付 − 结算 − 电商 − IT − 自定义按售价费率)
 *     = 入库成本 × (1 − 进项×(1+附加)) + 保费 + 按单固定费用 + 按入库成本的自定义费用
 *
 * 售价侧另有一套口径（价格本）：
 *   售价/克 =（基础金价 + 金价溢价 + 工费）÷（1 − 电商服务费率）
 *   金价溢价 = 基础金价 ≥ 入库成本时：（基础金价 − 入库成本）× 上涨比例
 *            = 基础金价 < 入库成本时：（入库成本 − 基础金价）× 下跌比例
 */
import { mock } from './mock.js'

/** 销售成本科目默认值：一律为 0，界面未填写的科目按 0 参与测算 */
export const DEFAULT_COST_PARAMS = {
  insuranceRate: 0,
  insuranceCap: 0,
  vatRate: 0,
  inputVatRate: 0,
  surtaxRate: 0,
  consumptionRate: 0,
  stampRate: 0,
  paymentRate: 0,
  settlementRate: 0,
  ecomRate: 0,
  itRate: 0,
  freight: 0,
  packaging: 0,
  certificate: 0,
  pricingSoftware: 0,
}

/** 价格本默认定价参数：金价上涨 / 下跌两档溢价比例，可在价格本调整 */
export const DEFAULT_PRICE_BOOK = {
  riseRatio: 0.08,
  fallRatio: 0.02,
}

/** 销售成本科目分组：页面按此分卡片维护，分类可覆盖差异 */
export const COST_PARAM_GROUPS = [
  {
    key: 'insurance',
    title: '保险',
    caption: '按入库成本计取保费，可设单笔封顶',
    builtin: true,
    fields: [
      { key: 'insuranceRate', label: '顺丰保费率', percent: true, unit: '%', step: 0.001 },
      { key: 'insuranceCap', label: '保费封顶', unit: '元/单', step: 1 },
    ],
  },
  {
    key: 'tax',
    title: '税费',
    caption: '销售额与实缴增值税决定，已计入保本价反解',
    builtin: true,
    fields: [
      { key: 'vatRate', label: '销售增值税率', percent: true, unit: '%', step: 0.1 },
      { key: 'inputVatRate', label: '可抵扣进项税率', percent: true, unit: '%', step: 0.1 },
      { key: 'surtaxRate', label: '城建税及附加率', percent: true, unit: '%', step: 0.1 },
      { key: 'consumptionRate', label: '消费税率', percent: true, unit: '%', step: 0.1 },
      { key: 'stampRate', label: '印花税率', percent: true, unit: '%', step: 0.001 },
    ],
  },
  {
    key: 'logistics',
    title: '物流与包装',
    caption: '按单计取的运费、包装与随件凭证费用',
    builtin: true,
    fields: [
      { key: 'freight', label: '顺丰运费', unit: '元/单', step: 0.5 },
      { key: 'packaging', label: '包装费', unit: '元/单', step: 0.5 },
      { key: 'certificate', label: '证书费', unit: '元/单', step: 0.5 },
      { key: 'pricingSoftware', label: '锁价软件费', unit: '元/单', step: 0.5 },
    ],
  },
  {
    key: 'acquiring',
    title: '收单与结算',
    caption: '按销售额计取的支付通道费与账户结算费',
    builtin: true,
    fields: [
      { key: 'paymentRate', label: '第三方支付费率', percent: true, unit: '%', step: 0.001 },
      { key: 'settlementRate', label: '账户结算费率', percent: true, unit: '%', step: 0.001 },
    ],
  },
  {
    key: 'platform',
    title: '平台服务',
    caption: '电商平台与 IT 系统按售价计取的服务费，售价中的电商服务费同样按此费率收取',
    builtin: true,
    fields: [
      { key: 'ecomRate', label: '电商服务费率', percent: true, unit: '%', step: 0.001 },
      { key: 'itRate', label: 'IT 服务费率', percent: true, unit: '%', step: 0.001 },
    ],
  },
]

/** 自定义科目可选的计算方式，决定科目如何进入成本公式 */
export const CUSTOM_BASES = [
  { value: 'gold-rate', label: '按入库成本百分比', unit: '%', percent: true, step: 0.001, caption: '随金价变动，如保价、金料手续费' },
  { value: 'order-fixed', label: '按单固定金额', unit: '元/单', percent: false, step: 0.5, caption: '每单固定支出，如质检费、人工包装' },
  { value: 'price-rate', label: '按售价百分比', unit: '%', percent: true, step: 0.001, caption: '随售价变动，如渠道佣金' },
]

/** 分类可覆盖的科目：留空表示沿用通用值，单位在控件内展示 */
export const OVERRIDE_FIELDS = [
  { key: 'insuranceRate', label: '保费率', percent: true, unit: '%', step: 0.001 },
  { key: 'freight', label: '运费', unit: '元', step: 0.5 },
  { key: 'packaging', label: '包装费', unit: '元', step: 0.5 },
  { key: 'certificate', label: '证书费', unit: '元', step: 0.5 },
  { key: 'pricingSoftware', label: '锁价软件费', unit: '元', step: 0.5 },
  { key: 'paymentRate', label: '支付费率', percent: true, unit: '%', step: 0.001 },
  { key: 'settlementRate', label: '结算费率', percent: true, unit: '%', step: 0.001 },
  { key: 'ecomRate', label: '电商服务费率', percent: true, unit: '%', step: 0.001 },
  { key: 'itRate', label: 'IT 服务费率', percent: true, unit: '%', step: 0.001 },
]

/** 常用克重规格：与金条规格一致，新增成本方案时默认全部勾选 */
export const COST_TIERS = [1, 2, 5, 10, 20, 30, 50, 100, 200, 500, 1000]

/** 内置科目键集合：用于区分内置与自定义科目的来源 */
export const BUILTIN_FIELD_KEYS = COST_PARAM_GROUPS.flatMap((group) => group.fields.map((field) => field.key))

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

function round4(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000
}

/** 只保留数值型科目，避免把 id / 分类名等字段混进参数 */
function pickParams(source = {}) {
  const result = {}
  Object.keys(source || {}).forEach((key) => {
    if (['id', 'category', 'updatedAt', 'createdAt', 'operator', 'remark', 'status', 'name', 'version'].includes(key)) return
    const value = source[key]
    if (value === '' || value === null || value === undefined) return
    if (!Number.isFinite(Number(value))) return
    result[key] = Number(value)
  })
  return result
}

/** 科目生效值：分类差异科目优先于通用科目，未填写视为 0 */
export function resolveCostParams(baseParams, overrides, category) {
  return { ...DEFAULT_COST_PARAMS, ...pickParams(baseParams), ...pickParams(overrides?.[category]) }
}

/** 自定义科目按计算方式折算金额；未填写数值的科目直接跳过 */
function summarizeCustomCost(customFields = [], params = {}, { stock = 0, sale = 0 } = {}) {
  let goldRateCost = 0
  let fixedCost = 0
  let priceRate = 0
  const list = []
  customFields.forEach((field) => {
    if (field.status === '停用') return
    const value = Number(params[field.key] || 0)
    if (!value) return
    if (field.basis === 'gold-rate') {
      const amount = round2(stock * value)
      goldRateCost = round2(goldRateCost + amount)
      list.push({ label: field.label, basis: '入库成本 × 费率', amount })
    } else if (field.basis === 'order-fixed') {
      fixedCost = round2(fixedCost + value)
      list.push({ label: field.label, basis: '按单固定', amount: round2(value) })
    } else if (field.basis === 'price-rate') {
      priceRate += value
      list.push({ label: field.label, basis: '售价 × 费率', amount: round2(sale * value) })
    }
  })
  return { goldRateCost, fixedCost, priceRate, total: round2(goldRateCost + fixedCost + sale * priceRate), list }
}

/**
 * 成本项展开：给定售价，算出该克重规格的全部成本，用于方案测算与毛利试算。
 * 入库成本含工费与其他费用，因此不再单列加工损耗。
 */
function costItemsAt({ grams, inboundUnit, saleUnit, params, customFields }) {
  const stock = round2(Number(inboundUnit || 0) * grams)
  const sale = round2(Number(saleUnit || 0) * grams)
  const insurance = params.insuranceCap > 0
    ? round2(Math.min(stock * params.insuranceRate, params.insuranceCap))
    : round2(stock * params.insuranceRate)
  const freight = round2(params.freight)
  const packaging = round2(params.packaging)
  const certificate = round2(params.certificate)
  const pricingSoftware = round2(params.pricingSoftware)
  const custom = summarizeCustomCost(customFields, params, { stock, sale })

  const vat = round2(Math.max(0, sale * params.vatRate - stock * params.inputVatRate))
  const surtax = round2(vat * params.surtaxRate)
  const consumption = round2(sale * params.consumptionRate)
  const stamp = round2(sale * params.stampRate)
  const payment = round2(sale * params.paymentRate)
  const settlement = round2(sale * params.settlementRate)
  const ecom = round2(sale * params.ecomRate)
  const it = round2(sale * params.itRate)

  const logistics = round2(insurance + freight + packaging + certificate + pricingSoftware)
  const taxes = round2(vat + surtax + consumption + stamp)
  const settlementFees = round2(payment + settlement)
  const platformFees = round2(ecom + it)
  const totalCost = round2(stock + insurance + freight + packaging + certificate + pricingSoftware
    + taxes + settlementFees + platformFees + custom.total)

  return {
    stock,
    stockUnit: round2(Number(inboundUnit || 0)),
    insurance,
    freight,
    packaging,
    certificate,
    pricingSoftware,
    logistics,
    vat,
    surtax,
    consumption,
    stamp,
    taxes,
    payment,
    settlement,
    settlementFees,
    ecom,
    it,
    platformFees,
    customCost: custom.total,
    customList: custom.list,
    totalCost,
    unitCost: round2(grams ? totalCost / grams : 0),
    sale,
    saleUnit: round2(Number(saleUnit || 0)),
  }
}

/** 按售价计提的费率合计，用于保本价反解 */
function priceRateOf(params, customFields) {
  const custom = summarizeCustomCost(customFields, params, {})
  return {
    rate: params.vatRate * (1 + params.surtaxRate) + params.consumptionRate + params.stampRate
      + params.paymentRate + params.settlementRate + params.ecomRate + params.itRate + custom.priceRate,
    custom,
  }
}

/** 保本售价（元/克）：售价降到该值时代收款刚好覆盖全部成本 */
function breakevenUnitOf({ grams, inboundUnit, params, customFields }) {
  if (!(grams > 0)) return 0
  const stock = Number(inboundUnit || 0) * grams
  const stockUnit = Number(inboundUnit || 0)
  const insurance = params.insuranceCap > 0
    ? Math.min(stock * params.insuranceRate, params.insuranceCap)
    : stock * params.insuranceRate
  const fixed = params.freight + params.packaging + params.certificate + params.pricingSoftware
  const custom = summarizeCustomCost(customFields, params, { stock, sale: 0 })
  const { rate } = priceRateOf(params, customFields)
  const denom = 1 - rate
  if (denom <= 0) return 0
  const credit = stock * params.inputVatRate * (1 + params.surtaxRate)
  const amount = (stock + insurance + fixed + custom.goldRateCost + custom.fixedCost - credit) / denom
  return round2(amount / grams)
}

/**
 * 成本方案测算：先反解保本价，再按保本价展开科目明细，保证「单克总成本」与「保本价」口径一致。
 * inboundUnit 为该分类在库批次的加权入库成本（元/克，已含工费与其他费用）。
 */
export function computeCost(scheme, params, inboundUnit, options = {}) {
  const merged = { ...DEFAULT_COST_PARAMS, ...pickParams(params) }
  const grams = Number(scheme?.grams || 0)
  const unit = Number(inboundUnit || 0)
  const customFields = options.customFields || []
  const breakevenUnit = breakevenUnitOf({ grams, inboundUnit: unit, params: merged, customFields })
  const items = costItemsAt({ grams, inboundUnit: unit, saleUnit: breakevenUnit, params: merged, customFields })
  return {
    ...items,
    grams,
    inboundUnit: unit,
    inboundSource: options.inboundSource || '',
    breakevenUnit,
    breakeven: round2(breakevenUnit * grams),
    suggested: Math.ceil(round2(breakevenUnit * grams)),
    suggestedUnit: Math.ceil(breakevenUnit),
    priceRate: priceRateOf(merged, customFields).rate,
  }
}

/** 成本科目明细，成本方案弹层预览复用 */
export function costBreakdown(scheme, params, inboundUnit, options = {}) {
  const cost = computeCost(scheme, params, inboundUnit, options)
  return [
    { label: '入库成本', basis: `在库批次加权（¥${round2(cost.inboundUnit)}/克，含工费与其他费用）`, value: cost.stock },
    { label: '顺丰保费', basis: '入库成本 × 保费率（可封顶）', value: cost.insurance },
    { label: '顺丰运费', basis: '按单固定', value: cost.freight },
    { label: '包装费', basis: '按单固定', value: cost.packaging },
    { label: '证书费', basis: '按单固定', value: cost.certificate },
    { label: '锁价软件费', basis: '按单固定', value: cost.pricingSoftware },
    ...(cost.customList || []).map((item) => ({ label: item.label, basis: item.basis, value: item.amount })),
    { label: '电商服务费', basis: '售价 × 电商服务费率', value: cost.ecom },
    { label: 'IT 服务费', basis: '售价 × IT 服务费率', value: cost.it },
    { label: '实缴增值税', basis: '售价 × 销项税率 − 入库成本 × 进项税率', value: cost.vat },
    { label: '城建税及附加', basis: '实缴增值税 × 附加率', value: cost.surtax },
    { label: '消费税', basis: '售价 × 消费税率', value: cost.consumption },
    { label: '印花税', basis: '售价 × 印花税率', value: cost.stamp },
    { label: '第三方支付费', basis: '售价 × 支付费率', value: cost.payment },
    { label: '账户结算费', basis: '售价 × 结算费率', value: cost.settlement },
  ]
}

/** 金价溢价（元/克）：金价高于入库成本时按上涨比例加价，低于时按下跌比例补回 */
export function goldPremiumUnit(baseGold, inboundUnit, priceBook = DEFAULT_PRICE_BOOK) {
  const base = Number(baseGold || 0)
  const inbound = Number(inboundUnit || 0)
  if (!(base > 0) || !(inbound > 0)) return 0
  const riseRatio = Number(priceBook?.riseRatio ?? DEFAULT_PRICE_BOOK.riseRatio)
  const fallRatio = Number(priceBook?.fallRatio ?? DEFAULT_PRICE_BOOK.fallRatio)
  return round2(base >= inbound ? (base - inbound) * riseRatio : (inbound - base) * fallRatio)
}

/** 客户类型：价格行按客户类型维护，新增类型只需加一行配置即可扩展 */
export const CUSTOMER_TYPES = [
  { value: 'individual', label: '个人' },
  { value: 'enterprise', label: '企业' },
]

/** 计价方式：金价联动公式（主流）或固定价（特殊款） */
export const PRICING_METHODS = [
  { value: 'formula', label: '金价联动公式' },
  { value: 'fixed', label: '固定价' },
]

/**
 * 售价/克 =（基础金价 ×（1 + 加价率）+ 金价溢价 + 工费）÷（1 − 电商服务费率）。
 * 电商服务费按销售成本科目的平台服务费率计提，因此反解进售价。
 */
export function saleUnitOf({ baseGold, inboundUnit, craftFee = 0, ecomRate = 0, markRate = 0, premiumUnit, priceBook }) {
  const base = Number(baseGold || 0)
  const rate = Math.min(Math.max(Number(ecomRate || 0), 0), 0.5)
  const premium = premiumUnit === undefined
    ? goldPremiumUnit(base, inboundUnit, priceBook)
    : Number(premiumUnit || 0)
  const marked = base * (1 + Number(markRate || 0))
  return round2((marked + premium + Number(craftFee || 0)) / (1 - rate))
}

/** 展示价的基础金价：优先最近一次金价快照，没有快照时回退实时金价 */
export function baseGoldOf(context, fallbackPrice = 0) {
  return Number(context?.snapshotPrice || 0) || Number(fallbackPrice || 0)
}

/** 取某分类的入库成本：优先该分类在库批次加权，其次全仓加权 */
export function inboundCostOf(context, category) {
  const inbound = context?.inboundCost?.[category]
  if (inbound?.unitCost > 0) return { ...inbound, scope: 'category' }
  const fallback = context?.inboundCost?.__all
  if (fallback?.unitCost > 0) return { ...fallback, scope: 'all' }
  return null
}

/** 取某分类 + 克重 + 客户类型的价格行 */
export function priceRowOf(context, category, grams, customerType = 'individual') {
  return (context?.rules || []).find((row) => row.category === category
    && Number(row.grams) === Number(grams)
    && row.customerType === customerType) || null
}

/** 单个价格行的售价与成本口径：金价联动公式或固定价 */
function sideQuote(context, category, grams, baseGold, row) {
  const params = resolveCostParams(context.base, context.overrides, category)
  const inbound = inboundCostOf(context, category)
  const base = Number(baseGold || 0)
  const inboundUnit = inbound?.unitCost > 0 ? inbound.unitCost : base
  const priceBook = context.priceBook || DEFAULT_PRICE_BOOK
  const premiumUnit = goldPremiumUnit(base, inboundUnit, priceBook)
  const isFixed = row?.pricingMethod === 'fixed'
  const saleUnit = isFixed
    ? round2(Number(row?.fixedPriceUnit || 0))
    : saleUnitOf({
      baseGold: base,
      inboundUnit,
      craftFee: row?.craftFee,
      ecomRate: params.ecomRate,
      markRate: row?.markRate,
      premiumUnit,
    })
  const items = costItemsAt({ grams, inboundUnit, saleUnit, params, customFields: context.customFields })
  const profit = round2(items.sale - items.totalCost)
  const minPriceUnit = Number(row?.minPriceUnit || 0)
  return {
    row,
    pricingMethod: isFixed ? 'fixed' : 'formula',
    craftFee: Number(row?.craftFee || 0),
    markRate: Number(row?.markRate || 0),
    fixedPriceUnit: isFixed ? Number(row?.fixedPriceUnit || 0) : null,
    minPriceUnit: minPriceUnit || null,
    belowMin: minPriceUnit > 0 && saleUnit < minPriceUnit,
    saleUnit,
    saleTotal: items.sale,
    ...items,
    costUnit: items.unitCost,
    costTotal: items.totalCost,
    profit,
    profitUnit: round2(grams ? profit / grams : 0),
    margin: items.sale > 0 ? round4(profit / items.sale) : null,
  }
}

/**
 * 分类 + 克重规格的实时测算：按客户类型的价格行分别算出售价、成本与毛利。
 * 成本按实际售价展开（服务费与税随售价计提），不是保本价口径。
 */
export function quotePrice(context, target, grams, baseGold) {
  const list = Number(grams || target?.grams || 0)
  if (!context || !(list > 0)) return null
  const category = target?.category || ''
  const params = resolveCostParams(context.base, context.overrides, category)
  const inbound = inboundCostOf(context, category)
  const base = Number(baseGold || 0)
  const inboundUnit = inbound?.unitCost > 0 ? inbound.unitCost : base
  const priceBook = context.priceBook || DEFAULT_PRICE_BOOK
  const premiumUnit = goldPremiumUnit(base, inboundUnit, priceBook)
  const breakevenUnit = breakevenUnitOf({ grams: list, inboundUnit, params, customFields: context.customFields })
  const individualRow = priceRowOf(context, category, list, 'individual')
  const enterpriseRow = priceRowOf(context, category, list, 'enterprise')

  return {
    grams: list,
    category,
    baseGold: round2(base),
    purchaseUnit: round2(inboundUnit),
    inboundUnit: round2(inboundUnit),
    inboundTotal: round2(inboundUnit * list),
    goldSource: inbound ? inbound.scope : 'market',
    premiumUnit,
    premiumTotal: round2(premiumUnit * list),
    breakevenUnit,
    breakevenTotal: round2(breakevenUnit * list),
    priceBook,
    params,
    individual: sideQuote(context, category, list, base, individualRow),
    enterprise: sideQuote(context, category, list, base, enterpriseRow || individualRow),
  }
}

/** 按分类汇总在库批次的加权成本（元/克），入库成本 = 购金成本 + 工费 + 其他费用 */
export async function loadInboundCostByCategory() {
  const result = await mock.query('inventoryBatches', { page: 1, pageSize: 10000 })
  const map = {}
  result.list.forEach((batch) => {
    const grams = Number(batch.remainingGrams || 0)
    if (!(grams > 0)) return
    const detail = batch.costDetail || {}
    const unitCost = Number(batch.unitCost || 0)
    const entry = map[batch.category] || { grams: 0, gold: 0, craft: 0, other: 0, cost: 0 }
    entry.grams = round2(entry.grams + grams)
    entry.gold = round2(entry.gold + grams * Number(detail.goldPrice ?? unitCost))
    entry.craft = round2(entry.craft + grams * Number(detail.craftFee || 0))
    entry.other = round2(entry.other + grams * Number(detail.otherCost || 0))
    entry.cost = round2(entry.cost + grams * unitCost)
    map[batch.category] = entry
  })
  Object.keys(map).forEach((key) => {
    const entry = map[key]
    const grams = entry.grams || 1
    map[key] = {
      grams: entry.grams,
      unitCost: round2(entry.cost / grams),
      goldPrincipal: round2(entry.gold / grams),
      craftFee: round2(entry.craft / grams),
      otherCost: round2(entry.other / grams),
    }
  })
  // 全仓加权口径：成本方案页汇总展示用，实际测算仍按分类取数
  const all = Object.values(map).reduce((sum, entry) => ({
    grams: round2(sum.grams + entry.grams),
    cost: round2(sum.cost + entry.unitCost * entry.grams),
    gold: round2(sum.gold + entry.goldPrincipal * entry.grams),
    craft: round2(sum.craft + entry.craftFee * entry.grams),
  }), { grams: 0, cost: 0, gold: 0, craft: 0 })
  if (all.grams > 0) {
    map.__all = {
      grams: all.grams,
      unitCost: round2(all.cost / all.grams),
      goldPrincipal: round2(all.gold / all.grams),
      craftFee: round2(all.craft / all.grams),
    }
  }
  return map
}

let cache = null
let pending = null

/** 科目或价格数据变更后调用，下一次读取会重新取数 */
export function invalidateCostCache() {
  cache = null
  pending = null
}

/** 读取销售成本科目、分类差异、自定义科目、成本方案、价格本与入库成本（进程内缓存） */
export async function loadCostContext() {
  if (cache) return cache
  if (!pending) {
    pending = Promise.all([
      mock.query('costParams', { page: 1, pageSize: 10 }),
      mock.query('costCategoryOverrides', { page: 1, pageSize: 100 }),
      mock.query('costParamFields', { page: 1, pageSize: 1000 }),
      mock.query('costParamGroups', { page: 1, pageSize: 1000 }),
      mock.query('goldSnapshots', { page: 1, pageSize: 100 }),
      mock.query('priceBooks', { page: 1, pageSize: 10 }),
      mock.query('salePremiumRules', { page: 1, pageSize: 10000 }),
      loadInboundCostByCategory(),
    ]).then(([paramResult, overrideResult, fieldResult, groupResult, snapshotResult, bookResult, ruleResult, inboundCost]) => {
      const overrides = {}
      overrideResult.list.forEach((row) => { overrides[row.category] = pickParams(row) })
      const groups = mergeCostGroups(groupResult.list, fieldResult.list)
      const customFields = fieldResult.list
        .filter((row) => !row.builtin && row.status !== '停用')
        .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
      // 展示价按最近一次金价快照计算，保留每日快照用于订单回溯
      const snapshot = [...snapshotResult.list]
        .sort((a, b) => new Date(b.capturedAt || b.date) - new Date(a.capturedAt || a.date))[0] || null
      cache = {
        base: { ...DEFAULT_COST_PARAMS, ...pickParams(paramResult.list[0]) },
        baseRow: paramResult.list[0] || {},
        overrides,
        groups,
        customFields,
        snapshot,
        snapshotPrice: Number(snapshot?.price || 0),
        priceBook: { ...DEFAULT_PRICE_BOOK, ...pickParams(bookResult.list[0]) },
        priceBookRow: bookResult.list[0] || {},
        rules: ruleResult.list,
        inboundCost,
      }
      pending = null
      return cache
    })
  }
  return pending
}

/** 内置分组 + 自定义分组合并，自定义科目挂到对应分组下 */
export function mergeCostGroups(customGroups = [], customFields = []) {
  const activeCustomFields = customFields.filter((field) => field.status !== '停用')
  const groups = COST_PARAM_GROUPS.map((group) => ({
    ...group,
    builtin: true,
    // 内置分组同样可以挂自定义科目，新增科目时可选任意分类
    fields: [
      ...group.fields.map((field) => ({ ...field, builtin: true })),
      ...activeCustomFields
        .filter((field) => field.groupKey === group.key)
        .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
        .map((field) => ({ ...field, builtin: false })),
    ],
  }))
  customGroups
    .filter((row) => row.status !== '停用')
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
    .forEach((row) => {
      groups.push({
        key: row.key,
        id: row.id,
        title: row.title,
        caption: row.caption || '',
        builtin: false,
        createdAt: row.createdAt || '',
        operator: row.operator || '',
        fields: activeCustomFields
          .filter((field) => field.groupKey === row.key)
          .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
          .map((field) => ({ ...field, builtin: false })),
      })
    })
  return groups
}
