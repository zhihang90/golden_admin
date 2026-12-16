<template>
  <section class="card calculator-card">
    <div class="card-head">
      <div class="head-main">
        <span class="card-title">联动售价试算</span>
        <span class="head-tip" tabindex="0" aria-label="按当前销售基础金价、成本方案与启用规则实时计算">i<span class="head-tip-text">按当前销售基础金价、成本方案与启用规则实时计算</span></span>
      </div>
      </div>
    <div class="card-body">
      <div class="calculator-body">
        <div class="calculator-inputs">
          <div class="form-item"><label class="form-label">销售定价规则</label><ProSelect v-model="calculator.ruleId" class="form-control"><option v-for="item in rules" :key="item.id" :value="item.id">{{ item.name }}{{ item.status === '停用' ? '（停用）' : '' }}</option></ProSelect></div>
          <div class="form-item"><label class="form-label">用户类型</label><ProSelect v-model="calculator.audience" class="form-control"><option value="individual">个人用户</option><option value="enterprise">企业用户</option></ProSelect></div>
          <div class="form-item"><label class="form-label">规格克重</label><UnitInput v-model="calculator.grams" unit="g" :min="0.01" :step="0.01" /></div>
        </div>
        <div v-if="calcRule" class="calculation">
          <div><span>金价金额</span><strong>¥{{ money(calcResult.baseAmount) }}</strong><small>{{ money(liveGold.price) }} × {{ calcGrams }}g</small></div>
          <div><span>溢价金额</span><strong>+ ¥{{ money(calcResult.premiumAmount) }}</strong><small>{{ premiumHint }}</small></div>
          <div><span>工费</span><strong>+ ¥{{ money(calcResult.craftAmount) }}</strong><small>{{ money(calcConfig.craftFee) }} 元/g</small></div>
          <div><span>成本价（保本）</span><strong>{{ calcResult.costAmount === null ? '未配置' : `¥${money(calcResult.costAmount)}` }}</strong><small>{{ costHint }}</small></div>
          <div class="calc-profit" :class="profitClass"><span>毛利 / 毛利率</span><strong>{{ calcResult.profit === null ? '—' : `¥${money(calcResult.profit)}` }}</strong><small>{{ calcResult.profitRate === null ? '缺少成本方案' : (calcResult.profitRate * 100).toFixed(2) + '%' }}</small></div>
          <div class="calc-total"><span>试算售价</span><strong>¥{{ money(calcResult.total) }}</strong><small>四舍五入到分</small></div>
        </div>
        <p v-else class="empty-tip">暂无可试算的定价规则，请先在「销售定价」中新增。</p>
      </div>
    </div>
  </section>

  <section class="card">
    <div class="card-head">
      <span class="card-title">当前规则摘要</span>
      <span class="card-caption">{{ formulaText }}</span>
    </div>
    <div class="card-body">
      <div v-if="calcRule" class="desc-grid">
        <div class="desc-item"><span class="desc-label">规则名称</span><span class="desc-value">{{ calcRule.name }}</span></div>
        <div class="desc-item"><span class="desc-label">规则编码 / 版本</span><span class="desc-value mono">{{ calcRule.code }} · {{ calcRule.version }}</span></div>
        <div class="desc-item"><span class="desc-label">商品分类 / 克重规格</span><span class="desc-value">{{ categoryName }} · {{ calcGrams }} 克</span></div>
        <div class="desc-item"><span class="desc-label">规则状态</span><span class="desc-value"><StatusTag :status="calcRule.status" /></span></div>
        <div class="desc-item"><span class="desc-label">个人用户价</span><span class="desc-value">{{ personalText }}</span></div>
        <div class="desc-item"><span class="desc-label">企业用户价</span><span class="desc-value">{{ enterpriseText(calcRule) }}</span></div>
        <div class="desc-item"><span class="desc-label">配套成本方案</span><span class="desc-value">{{ calcCost ? `保本价 ¥${money(calcCost.breakeven)} · ¥${money(calcCost.breakevenUnit)}/克` : '未配置' }}</span></div>
      </div>
      <p v-else class="empty-tip">选择规则后可查看溢价方式、工费与适用分类。</p>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, roundMoney } from '../mock.js'
import { liveGold, startLiveGold } from '../liveGold.js'
import { loadCostContext, schemeCost } from '../costModel.js'

const rules = ref([])
const categories = ref([])
const costContext = ref(null)
const calculator = reactive({ ruleId: '', audience: 'individual', grams: 20 })

function percent(value) { return Number((Number(value || 0) * 100).toFixed(2)) }
function premiumText(row) {
  return row?.premiumType === 'amount' ? `+¥${money(row.premiumAmount)}/g` : `+${percent(row?.premiumRate)}%`
}
function enterpriseText(row) {
  const config = row?.enterprisePrice
  if (!config) return '同个人价'
  return config.premiumType === 'amount' ? `+¥${money(config.premiumAmount)}/g` : `+${percent(config.premiumRate)}%`
}

const calcRule = computed(() => rules.value.find((item) => item.id === calculator.ruleId))
const calcGrams = computed(() => Number(calculator.grams || 0))
const calcConfig = computed(() => {
  if (!calcRule.value) return {}
  return calculator.audience === 'enterprise' && calcRule.value.enterprisePrice ? calcRule.value.enterprisePrice : calcRule.value
})
const calcCost = computed(() => schemeCost(costContext.value, calcRule.value?.category, calcGrams.value, liveGold.price))

const calcResult = computed(() => {
  const grams = calcGrams.value
  const baseAmount = roundMoney(liveGold.price * grams)
  const costAmount = calcCost.value ? calcCost.value.breakeven : null
  const byAmount = calcConfig.value?.premiumType === 'amount'
  const premiumAmount = byAmount
    ? roundMoney(Number(calcConfig.value?.premiumAmount || 0) * grams)
    : roundMoney(baseAmount * Number(calcConfig.value?.premiumRate || 0))
  const craftAmount = roundMoney(Number(calcConfig.value?.craftFee || 0) * grams)
  const total = roundMoney(baseAmount + premiumAmount + craftAmount)
  const profit = costAmount === null ? null : roundMoney(total - costAmount)
  return {
    baseAmount,
    premiumAmount,
    craftAmount,
    costAmount,
    profit,
    profitRate: profit === null || total <= 0 ? null : profit / total,
    total,
  }
})

const premiumHint = computed(() => (calcConfig.value?.premiumType === 'amount'
  ? `溢价金额 ${money(calcConfig.value?.premiumAmount)} 元/g`
  : `溢价比例 ${percent(calcConfig.value?.premiumRate)}%`))
const costHint = computed(() => (calcCost.value ? `¥${money(calcCost.value.breakevenUnit)}/克 · 含税费与物流` : '该克重规格未配置成本方案'))
const profitClass = computed(() => {
  if (calcResult.value.profitRate === null) return ''
  return calcResult.value.profitRate < 0 ? 'is-loss' : calcResult.value.profitRate < 0.08 ? 'is-thin' : 'is-healthy'
})
const formulaText = computed(() => (calcConfig.value?.premiumType === 'amount'
  ? '售价 =（基础金价 + 溢价金额 + 工费）× 克重'
  : '售价 =（基础金价 ×（1 + 溢价比例）+ 工费）× 克重'))
const categoryName = computed(() => categories.value.find((item) => item.code === calcRule.value?.category)?.name || '-')
const personalText = computed(() => (calcRule.value
  ? `${premiumText(calcRule.value)} · 工费 ¥${money(calcRule.value.craftFee)}/克`
  : '-'))

async function loadData() {
  const [ruleResult, categoryResult, context] = await Promise.all([
    mock.query('salePremiumRules', { page: 1, pageSize: 100 }),
    mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } }),
    loadCostContext(),
  ])
  rules.value = ruleResult.list
  categories.value = categoryResult.list
  costContext.value = context
  if (!rules.value.some((item) => item.id === calculator.ruleId)) calculator.ruleId = rules.value.find((item) => item.status === '启用')?.id || rules.value[0]?.id || ''
}

onMounted(() => { startLiveGold(); loadData() })
</script>

<style scoped>
.head-main { display: flex; align-items: center; gap: var(--space-sm); flex-wrap: wrap; }
.head-tip { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border: 1px solid currentColor; border-radius: 50%; color: var(--text-muted); font-size: 10px; font-style: normal; line-height: 1; cursor: help; flex: 0 0 auto; }
.head-tip-text { position: absolute; bottom: calc(100% + 6px); left: 50%; z-index: 10; width: max-content; max-width: 260px; padding: 5px 8px; border-radius: var(--radius-sm); background: var(--text-main); color: var(--bg-card); font-size: var(--fs-12); line-height: 1.5; transform: translateX(-50%); opacity: 0; visibility: hidden; transition: opacity .15s; }
.head-tip:hover .head-tip-text, .head-tip:focus .head-tip-text { opacity: 1; visibility: visible; }
.calculator-body { display: flex; flex-direction: column; gap: var(--space-lg); }
.calculator-inputs { display: grid; grid-template-columns: 1.6fr 1fr 1fr; gap: var(--space-md); align-items: start; }
.calculation { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-sm); }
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
@media (max-width: 1280px) { .calculation { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 900px) { .calculator-inputs { grid-template-columns: 1fr; } .calculation { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .calculation { grid-template-columns: 1fr; } }
</style>
