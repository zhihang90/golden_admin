<template>
  <section class="card calculator-card">
    <div class="card-head">
      <div class="head-main">
        <span class="card-title head-tip" tabindex="0" aria-label="按最近金价快照、价格行与销售成本科目实时计算">价格试算<span class="head-tip-text">按最近金价快照、价格行的计价方式（金价联动 / 固定价）与销售成本科目实时计算</span></span>
      </div>
      <span class="card-caption">基础金价取最近快照 ¥{{ money(snapshotPrice) }}/克 · {{ snapshotTime }}</span>
    </div>
    <div class="card-body">
      <div class="calculator-body">
        <div class="calculator-inputs">
          <div class="form-item"><label class="form-label">价格行</label><ProSelect v-model="calculator.target" class="form-control"><option v-for="item in targets" :key="item.value" :value="item.value">{{ item.label }}</option></ProSelect></div>
          <div class="form-item"><label class="form-label">客户类型</label><ProSelect v-model="calculator.customerType" class="form-control"><option v-for="item in CUSTOMER_TYPES" :key="item.value" :value="item.value">{{ item.label }}</option></ProSelect></div>
          <div class="form-item"><label class="form-label">规格克重</label><UnitInput v-model="calculator.grams" unit="g" :min="0.01" :step="0.01" /></div>
        </div>
        <div v-if="quote" class="calculation">
          <div><span>金价金额</span><strong>¥{{ money(calc.baseTotal) }}</strong><small>{{ money(snapshotPrice) }} × {{ calcGrams }}g</small></div>
          <div><span>金价溢价</span><strong>+ ¥{{ money(calc.premiumTotal) }}</strong><small>{{ money(quote.premiumUnit) }} 元/g · 对比入库成本</small></div>
          <div><span>加价率</span><strong>{{ percent(side.markRate) }}</strong><small>基础金价 × 加价率</small></div>
          <div><span>工费</span><strong>+ ¥{{ money(calc.craftTotal) }}</strong><small>{{ money(side.craftFee) }} 元/g{{ side.pricingMethod === 'fixed' ? ' · 固定价行' : '' }}</small></div>
          <div><span>电商服务费</span><strong>+ ¥{{ money(side.ecom) }}</strong><small>{{ percent(quote.params.ecomRate) }} · 按售价计提</small></div>
          <div><span>成本 / 克</span><strong>¥{{ money(side.costUnit) }}</strong><small>合计 ¥{{ money(side.costTotal) }}</small></div>
          <div class="calc-profit" :class="profitClass"><span>毛利 / 毛利率</span><strong>{{ side.profit === null ? '—' : `¥${money(side.profit)}` }}</strong><small>{{ side.margin === null ? '缺少价格行' : percent(side.margin) }}</small></div>
          <div class="calc-total"><span>当前售价</span><strong>¥{{ money(side.saleTotal) }}</strong><small>元/克 ¥{{ money(side.saleUnit) }}</small></div>
        </div>
        <p v-else class="empty-tip">暂无可用价格行，请先在「价格本」中新增分类与克重规格。</p>
      </div>
    </div>
  </section>

  <section class="card">
    <div class="card-head">
      <span class="card-title">当前价格行摘要</span>
      <span class="card-caption">{{ formulaText }}</span>
    </div>
    <div class="card-body">
      <div class="desc-grid">
        <div class="desc-item"><span class="desc-label">价格行</span><span class="desc-value">{{ side.row?.name || '-' }}</span></div>
        <div class="desc-item"><span class="desc-label">编码 / 版本</span><span class="desc-value mono">{{ side.row?.code || '-' }} · {{ side.row?.version || '-' }}</span></div>
        <div class="desc-item"><span class="desc-label">商品分类 / 克重规格</span><span class="desc-value">{{ categoryName }} · {{ quote?.grams || '-' }} 克</span></div>
        <div class="desc-item"><span class="desc-label">价格行状态</span><span class="desc-value"><StatusTag v-if="side.row" :status="side.row.status" /></span></div>
        <div class="desc-item"><span class="desc-label">基础金价 / 入库成本</span><span class="desc-value">{{ money(snapshotPrice) }} / {{ quote ? money(quote.inboundUnit) : '-' }} 元/克</span></div>
        <div class="desc-item"><span class="desc-label">个人价 / 企业价</span><span class="desc-value">{{ quote ? `¥${money(quote.individual.saleUnit, { maxDigits: 0 })} · ¥${money(quote.enterprise.saleUnit, { maxDigits: 0 })}` : '-' }}</span></div>
        <div class="desc-item"><span class="desc-label">保本售价</span><span class="desc-value">{{ quote ? `¥${money(quote.breakevenUnit)}/克` : '未测算' }}</span></div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { liveGold, startLiveGold } from '../liveGold.js'
import { CUSTOMER_TYPES, baseGoldOf, loadCostContext, quotePrice } from '../costModel.js'
import { mock } from '../mock.js'

const categories = ref([])
const costContext = ref(null)
const calculator = reactive({ target: '', customerType: 'individual', grams: 20 })

const snapshotPrice = computed(() => baseGoldOf(costContext.value, liveGold.price))
const snapshotTime = computed(() => {
  const snapshot = costContext.value?.snapshot
  return snapshot ? formatDateTime(snapshot.capturedAt || snapshot.date) : '暂无快照'
})

/** 价格行按「分类:克重」去重，客户类型单独选 */
const targets = computed(() => {
  const seen = new Map()
  ;(costContext.value?.rules || []).forEach((row) => {
    const key = `${row.category}:${row.grams}`
    if (seen.has(key)) return
    const name = categories.value.find((item) => item.code === row.category)?.name || row.category
    seen.set(key, { value: key, label: `${name} · ${row.grams} 克`, category: row.category, grams: Number(row.grams) })
  })
  return [...seen.values()]
})

const currentTarget = computed(() => targets.value.find((item) => item.value === calculator.target))
const calcGrams = computed(() => Number(calculator.grams || currentTarget.value?.grams || 0))
const quote = computed(() => (currentTarget.value
  ? quotePrice(costContext.value, { category: currentTarget.value.category }, calcGrams.value, snapshotPrice.value)
  : null))
const side = computed(() => {
  if (!quote.value) return { ecom: 0, costUnit: 0, costTotal: 0, profit: null, margin: null, saleTotal: 0, saleUnit: 0, craftFee: 0, markRate: 0, row: null }
  return calculator.customerType === 'enterprise' ? quote.value.enterprise : quote.value.individual
})

const calc = computed(() => {
  if (!quote.value) return { baseTotal: 0, premiumTotal: 0, craftTotal: 0 }
  const grams = calcGrams.value
  return {
    baseTotal: Math.round(Number(quote.value.baseGold) * grams * 100) / 100,
    premiumTotal: Math.round(quote.value.premiumUnit * grams * 100) / 100,
    craftTotal: Math.round(Number(side.value.craftFee || 0) * grams * 100) / 100,
  }
})

const profitClass = computed(() => {
  const rate = side.value.margin
  if (rate === null || rate === undefined) return ''
  return rate < 0 ? 'is-loss' : rate < 0.08 ? 'is-thin' : 'is-healthy'
})
const formulaText = computed(() => '金价联动：（基础金价 ×（1 + 加价率）+ 金价溢价 + 工费）÷（1 − 电商服务费率）｜固定价：直接取固定单价')
const categoryName = computed(() => categories.value.find((item) => item.code === currentTarget.value?.category)?.name || '-')

function percent(value) {
  if (value === null || value === undefined) return '—'
  return `${(Number(value) * 100).toFixed(2)}%`
}

async function loadData() {
  const [categoryResult, context] = await Promise.all([
    mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } }),
    loadCostContext(),
  ])
  categories.value = categoryResult.list
  costContext.value = context
  if (!targets.value.some((item) => item.value === calculator.target)) {
    const target = targets.value[0]
    calculator.target = target?.value || ''
    calculator.grams = Number(target?.grams || 20)
  }
}

onMounted(() => { startLiveGold(); loadData() })
</script>

<style scoped>
.head-main { display: flex; align-items: center; gap: var(--space-sm); flex-wrap: wrap; }
.head-tip { position: relative; cursor: help; }
/* 小号说明图标：贴在标题文字后，弱化存在感 */
.head-tip::after {
  content: 'i';
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  margin-left: 3px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--text-muted);
  opacity: 0.45;
  font-size: 9px;
  font-style: normal;
  font-weight: 500;
  line-height: 1;
  vertical-align: 1px;
  transition: opacity 0.15s ease, color 0.15s ease;
}
.head-tip:hover::after { color: var(--color-primary); opacity: 1; }
.head-tip-text { position: absolute; bottom: calc(100% + 6px); left: 0; z-index: 10; width: max-content; max-width: 260px; padding: 5px 8px; border-radius: var(--radius-sm); background: var(--text-main); color: var(--bg-card); font-size: var(--fs-12); font-weight: 400; line-height: 1.5; white-space: normal; opacity: 0; visibility: hidden; transition: opacity .15s; }
.head-tip:hover .head-tip-text, .head-tip:focus .head-tip-text { opacity: 1; visibility: visible; }
.calculator-body { display: flex; flex-direction: column; gap: var(--space-lg); }
.calculator-inputs { display: grid; grid-template-columns: 1.6fr 1fr 1fr; gap: var(--space-md); align-items: start; }
.calculation { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: var(--space-sm); }
.calculation > div { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); }
.calculation span { color: var(--text-secondary); font-size: var(--fs-12); }
.calculation strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.calculation small { color: var(--text-muted); font-size: var(--fs-12); }
.calculation .calc-total { background: var(--color-danger-soft); }
.calc-total strong { color: var(--color-danger); }
.calc-profit.is-loss strong { color: var(--color-danger); }
.calc-profit.is-thin strong { color: var(--color-warning); }
.calc-profit.is-healthy strong { color: var(--color-success); }
.desc-value { display: inline-flex; align-items: center; gap: var(--space-xs); }
.empty-tip { color: var(--text-muted); font-size: var(--fs-13); }
@media (max-width: 1440px) { .calculation { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (max-width: 900px) { .calculator-inputs { grid-template-columns: 1fr; } .calculation { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .calculation { grid-template-columns: 1fr; } }
</style>
