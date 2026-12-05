<template>
  <section class="card calculator-card mb-16">
    <div class="card-head">
      <div class="head-main">
        <span class="card-title">联动售价试算</span>
        <span class="head-tip" tabindex="0" aria-label="按当前销售基础金价与启用规则实时计算">i<span class="head-tip-text">按当前销售基础金价与启用规则实时计算</span></span>
        <span class="head-formula">{{ formulaText }}</span>
      </div>
    </div>
    <div class="card-body">
      <div class="calculator-body">
        <div class="calculator-inputs">
          <div class="form-item"><label class="form-label">销售定价规则</label><select v-model="calculator.ruleId" class="form-control"><option v-for="item in rules" :key="item.id" :value="item.id">{{ item.name }}{{ item.status === '停用' ? '（停用）' : '' }}</option></select></div>
          <div class="form-item"><label class="form-label">用户类型</label><select v-model="calculator.audience" class="form-control"><option value="individual">个人用户</option><option value="enterprise">企业用户</option></select></div>
          <div class="form-item"><label class="form-label">规格克重（g）</label><input v-model.number="calculator.grams" type="number" min="0.01" step="0.01" class="form-control" /></div>
        </div>
        <div v-if="calcRule" class="calculation">
          <div><span>金价金额</span><strong>¥{{ money(calcResult.baseAmount) }}</strong><small>{{ money(liveGold.price) }} × {{ calculator.grams }}g</small></div>
          <div><span>溢价金额</span><strong>+ ¥{{ money(calcResult.premiumAmount) }}</strong><small>{{ premiumHint }}</small></div>
          <div><span>工费</span><strong>+ ¥{{ money(calcResult.craftAmount) }}</strong><small>{{ money(calcConfig.craftFee) }} 元/g</small></div>
          <div class="calc-total"><span>试算售价</span><strong>¥{{ money(calcResult.total) }}</strong><small>四舍五入到分</small></div>
        </div>
      </div>
    </div>
  </section>

  <ListPage ref="listRef" title="销售定价规则" description="配置可复用的销售定价规则，供商品规格关联" :fields="fields" :columns="columns" :request="request">
    <template #actions><button class="btn btn-primary" @click="openCreate">新增规则</button></template>
    <template #cell-info="{ row }">
      <div class="rule-info">
        <strong>{{ row.name }}</strong>
        <span class="rule-remark">{{ row.remark || '-' }}</span>
        <span class="rule-code">{{ row.code }}</span>
      </div>
    </template>
    <template #cell-category="{ value }"><span class="tag tag-gray">{{ categories.find((item) => item.code === value)?.name || '-' }}</span></template>
    <template #cell-individualPrice="{ row }">
      <div class="price-lines">
        <span>溢价：<strong class="rate-text">{{ premiumText(row) }}</strong></span>
        <span>工费：¥{{ money(row.craftFee) }}/克</span>
      </div>
    </template>
    <template #cell-enterprisePrice="{ row }">
      <div class="price-lines">
        <span>溢价：<strong class="rate-text">{{ row.enterprisePrice ? enterpriseText(row) : premiumText(row) }}</strong><em v-if="!row.enterprisePrice">（同个人价）</em></span>
        <span>工费：¥{{ money(row.enterprisePrice?.craftFee ?? row.craftFee) }}/克</span>
      </div>
    </template>
    <template #cell-linkedCount="{ value }"><span class="tag" :class="value ? 'tag-info' : 'tag-gray'">{{ value }} 个 SKU</span></template>
    <template #cell-status="{ value }"><StatusTag :status="value" /></template>
    <template #cell-effectiveAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }"><div class="cell-actions"><button class="btn btn-text" @click="openEdit(row)">编辑</button><button class="btn btn-text" @click="openHistory(row)">版本</button><button class="btn btn-text" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button></div></template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增销售定价规则' : '编辑销售定价规则'" width="680px" :confirm-loading="saving" @confirm="save">
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>规则名称</label><input v-model="form.name" class="form-control" placeholder="请输入规则名称" /></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>规则编码</label><input v-model="form.code" class="form-control" :disabled="formMode === 'edit'" placeholder="例如：SPR-BAR-10G" /></div>
      </div>
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>商品分类</label><select v-model="form.category" class="form-control" :disabled="formMode === 'edit'"><option v-for="item in categories" :key="item.code" :value="item.code">{{ item.name }}</option></select><p class="form-tip">{{ formMode === 'edit' ? '分类创建后不可修改' : '商品规格只能关联同分类的规则' }}</p></div>
        <div class="form-item"><label class="form-label">状态</label><select v-model="form.status" class="form-control"><option value="启用">启用</option><option value="停用">停用</option></select></div>
      </div>
      <div class="form-section-title">个人用户价</div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">工费（元/克）</label><input v-model.number="form.craftFee" type="number" min="0" step="0.01" class="form-control" /><p class="form-tip">按商品实际克重计入售价</p></div>
        <div class="form-item"><label class="form-label">溢价方式</label><select v-model="form.premiumType" class="form-control"><option value="rate">按比例</option><option value="amount">按金额</option></select></div>
      </div>
      <div class="form-item"><label class="form-label">{{ form.premiumType === 'amount' ? '溢价金额（元/克）' : '溢价比例（%）' }}</label><input v-model.number="form.premiumValue" type="number" min="0" step="0.01" class="form-control" /><p class="form-tip">{{ form.premiumType === 'amount' ? '每克固定加价，按商品实际克重计入售价' : '例如 5 表示在基础金价上增加 5%' }}</p></div>
      <div class="form-section-title price-title">
        <span>企业用户价</span>
        <label class="switch-line"><input v-model="form.sameAsIndividual" type="checkbox" />与个人用户同价</label>
      </div>
      <p v-if="form.sameAsIndividual" class="form-tip-block">企业用户按个人用户价成交；取消勾选后可单独设置企业溢价与工费。</p>
      <template v-else>
        <div class="form-row">
          <div class="form-item"><label class="form-label">企业工费（元/克）</label><input v-model.number="form.enterpriseCraftFee" type="number" min="0" step="0.01" class="form-control" /></div>
          <div class="form-item"><label class="form-label">企业溢价方式</label><select v-model="form.enterprisePremiumType" class="form-control"><option value="rate">按比例</option><option value="amount">按金额</option></select></div>
        </div>
        <div class="form-item"><label class="form-label">{{ form.enterprisePremiumType === 'amount' ? '企业溢价金额（元/克）' : '企业溢价比例（%）' }}</label><input v-model.number="form.enterprisePremiumValue" type="number" min="0" step="0.01" class="form-control" /></div>
      </template>
      <div class="form-item"><label class="form-label">规则说明</label><textarea v-model="form.remark" class="form-control" placeholder="说明溢价方式与工费的业务依据"></textarea></div>
      <div v-if="formMode === 'edit'" class="callout">保存后生成新版本，并立即重算关联该规则的所有 SKU。</div>
      <p v-if="error" class="fs-12 text-red">{{ error }}</p>
    </div>
  </ProModal>

  <ProModal v-model:visible="historyVisible" title="规则版本记录" width="820px" :show-footer="false">
    <div v-if="historyTarget" class="history-stack">
      <div class="history-head"><strong>{{ historyTarget.name }}</strong><span>{{ historyTarget.code }} · 历史版本只读</span></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>版本</th><th>溢价方式</th><th>个人溢价</th><th>企业溢价</th><th>工费</th><th>状态</th><th>操作人</th><th>生效 / 归档时间</th></tr></thead><tbody><tr v-for="item in historyRows" :key="item.id"><td><span class="tag tag-info">{{ item.version }}</span></td><td>{{ item.premiumType === 'amount' ? '按金额' : '按比例' }}</td><td>{{ premiumText(item) }}</td><td>{{ enterpriseText(item) }}</td><td>¥{{ money(item.craftFee) }}/g</td><td><StatusTag :status="item.version === historyTarget.version ? '当前版本' : '历史版本'" :type="item.version === historyTarget.version ? 'success' : 'gray'" /></td><td>{{ item.operator }}</td><td>{{ formatDateTime(item.createdAt || item.effectiveAt) }}</td></tr></tbody></table></div>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows, summarizeProduct, roundMoney } from '../mock.js'
import { liveGold, startLiveGold, linkedPrice } from '../liveGold.js'

const listRef = ref(null)
const rules = ref([])
const categories = ref([])
const calculator = reactive({ ruleId: '', audience: 'individual', grams: 20 })
const fields = computed(() => [
  { key: 'kwName', label: '规则名称', placeholder: '请输入规则名称' },
  { key: 'kwCode', label: '规则编码', placeholder: '请输入规则编码' },
  { key: 'category', label: '商品分类', type: 'select', options: categories.value.map((item) => ({ label: item.name, value: item.code })) },
  { key: 'status', label: '状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
])
const columns = [
  { key: 'info', label: '规则信息', minWidth: 260 },
  { key: 'category', label: '商品分类', width: 100 },
  { key: 'individualPrice', label: '个人用户价格', width: 160 },
  { key: 'enterprisePrice', label: '企业用户价格', width: 180 },
  { key: 'linkedCount', label: '关联 SKU', width: 110 },
  { key: 'status', label: '状态', width: 80 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'createdAt', label: '创建时间', width: 150 },
  { key: 'effectiveAt', label: '生效时间', width: 150 },
  { key: 'actions', label: '操作', width: 190, align: 'right' },
]
function percent(value) { return Number((Number(value || 0) * 100).toFixed(2)) }
function premiumText(row) {
  return row?.premiumType === 'amount' ? `+¥${money(row.premiumAmount)}/g` : `+${percent(row?.premiumRate)}%`
}
function enterpriseText(row) {
  const config = row?.enterprisePrice
  if (!config) return '同个人价'
  return config.premiumType === 'amount' ? `+¥${money(config.premiumAmount)}/g` : `+${percent(config.premiumRate)}%`
}
async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', kwDesc = '', ...filters } = params
  const [result, variants] = await Promise.all([mock.query('salePremiumRules', { page: 1, pageSize: 10000, ...filters }), mock.query('productVariants', { page: 1, pageSize: 10000 })])
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((item) =>
    (!kwName || lower(item.name).includes(lower(kwName))) &&
    (!kwCode || lower(item.code).includes(lower(kwCode))) &&
    (!kwDesc || lower(item.remark).includes(lower(kwDesc)))
  )
  const paged = paginateRows(rows, page, pageSize)
  return { ...paged, list: paged.list.map((item) => ({ ...item, linkedCount: variants.list.filter((variant) => variant.ruleId === item.id).length })) }
}
const calcRule = computed(() => rules.value.find((item) => item.id === calculator.ruleId))
const calcConfig = computed(() => {
  if (!calcRule.value) return {}
  return calculator.audience === 'enterprise' && calcRule.value.enterprisePrice ? calcRule.value.enterprisePrice : calcRule.value
})
const calcResult = computed(() => {
  const grams = Number(calculator.grams || 0)
  const baseAmount = roundMoney(liveGold.price * grams)
  const byAmount = calcConfig.value?.premiumType === 'amount'
  const premiumAmount = byAmount
    ? roundMoney(Number(calcConfig.value?.premiumAmount || 0) * grams)
    : roundMoney(baseAmount * Number(calcConfig.value?.premiumRate || 0))
  const craftAmount = roundMoney(Number(calcConfig.value?.craftFee || 0) * grams)
  return { baseAmount, premiumAmount, craftAmount, total: roundMoney(baseAmount + premiumAmount + craftAmount) }
})
const premiumHint = computed(() => calcConfig.value?.premiumType === 'amount'
  ? `溢价金额 ${money(calcConfig.value?.premiumAmount)} 元/g`
  : `溢价比例 ${percent(calcConfig.value?.premiumRate)}%`)
const formulaText = computed(() => calcConfig.value?.premiumType === 'amount'
  ? '售价 =（基础金价 + 溢价金额 + 工费）× 克重'
  : '售价 =（基础金价 ×（1 + 溢价比例）+ 工费）× 克重')

async function loadData() {
  const [ruleResult, categoryResult] = await Promise.all([
    mock.query('salePremiumRules', { page: 1, pageSize: 100 }),
    mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } }),
  ])
  rules.value = ruleResult.list
  categories.value = categoryResult.list
  if (!rules.value.some((item) => item.id === calculator.ruleId)) calculator.ruleId = rules.value.find((item) => item.status === '启用')?.id || rules.value[0]?.id || ''
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const error = ref('')
const form = reactive({
  id: null, name: '', code: '', category: '',
  premiumType: 'rate', premiumValue: 5, craftFee: 0,
  sameAsIndividual: true, enterprisePremiumType: 'rate', enterprisePremiumValue: 0, enterpriseCraftFee: 0,
  status: '启用', remark: '',
})
function resetForm(row = null) {
  const premiumType = row?.premiumType === 'amount' ? 'amount' : 'rate'
  const premiumValue = row ? (premiumType === 'amount' ? Number(row.premiumAmount || 0) : percent(row.premiumRate)) : 5
  const craftFee = Number(row?.craftFee || 0)
  const enterprise = row?.enterprisePrice
  const enterprisePremiumType = enterprise?.premiumType === 'amount' ? 'amount' : 'rate'
  Object.assign(form, {
    id: row?.id || null,
    name: row?.name || '',
    code: row?.code || `SPR-${String(Date.now()).slice(-6)}`,
    category: row?.category || categories.value[0]?.code || '',
    premiumType,
    premiumValue,
    craftFee,
    sameAsIndividual: !enterprise,
    enterprisePremiumType,
    enterprisePremiumValue: enterprise
      ? (enterprisePremiumType === 'amount' ? Number(enterprise.premiumAmount || 0) : percent(enterprise.premiumRate))
      : premiumValue,
    enterpriseCraftFee: enterprise ? Number(enterprise.craftFee || 0) : craftFee,
    status: row?.status || '启用',
    remark: row?.remark || '',
  })
  error.value = ''
}
function openCreate() { formMode.value = 'create'; resetForm(); formVisible.value = true }
function openEdit(row) { formMode.value = 'edit'; resetForm(row); formVisible.value = true }
function nextVersion(version) { const match = String(version || 'V1.0').match(/V(\d+)\.(\d+)/); return match ? `V${match[1]}.${Number(match[2]) + 1}` : 'V1.1' }

async function recalculateLinked(rule, now) {
  const variants = await mock.query('productVariants', { ruleId: rule.id, page: 1, pageSize: 10000 })
  const productIds = [...new Set(variants.list.map((item) => item.productId))]
  for (const productId of productIds) {
    const product = await mock.get('products', productId)
    if (!product) continue
    const changed = product.variants.filter((item) => item.ruleId === rule.id)
    const variantsNext = product.variants.map((item) => item.ruleId === rule.id ? { ...item, price: linkedPrice(rule, item.grams, liveGold.price) } : item)
    const priceChanged = changed.filter((item) => item.price !== variantsNext.find((next) => next.id === item.id)?.price)
    await mock.update('products', product.id, summarizeProduct({ ...product, updatedAt: now }, variantsNext))
    await Promise.all(variantsNext.filter((item) => item.ruleId === rule.id).map((item) => mock.update('productVariants', item.id, { price: item.price, updatedAt: now })))
    await Promise.all(priceChanged.map((item) => mock.create('priceRecords', {
      id: `PRC${Date.now()}${item.grams}`, productId: product.id, productName: product.name, variantLabel: item.label,
      pricingMethod: '销售定价规则', oldPrice: item.price, newPrice: variantsNext.find((next) => next.id === item.id).price,
      reason: `销售定价规则 ${rule.version} 生效`, operator: '系统管理员', createdAt: now,
    })))
  }
  return variants.total
}

async function save() {
  error.value = ''
  if (!form.name.trim() || !form.code.trim() || !form.category) { error.value = '请完整填写规则名称、编码和商品分类'; return }
  if (!(form.premiumValue >= 0) || !(form.craftFee >= 0)) { error.value = '溢价与工费不能小于 0'; return }
  if (!form.sameAsIndividual && (!(form.enterprisePremiumValue >= 0) || !(form.enterpriseCraftFee >= 0))) { error.value = '企业溢价与企业工费不能小于 0'; return }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const old = formMode.value === 'edit' ? await mock.get('salePremiumRules', form.id) : null
    const enterprisePrice = form.sameAsIndividual ? null : {
      premiumType: form.enterprisePremiumType,
      premiumRate: form.enterprisePremiumType === 'rate' ? Number(form.enterprisePremiumValue) / 100 : 0,
      premiumAmount: form.enterprisePremiumType === 'amount' ? Number(form.enterprisePremiumValue) : 0,
      craftFee: Number(form.enterpriseCraftFee),
    }
    const payload = { id: form.code, name: form.name.trim(), code: form.code.trim(), category: form.category, premiumType: form.premiumType, premiumRate: form.premiumType === 'rate' ? Number(form.premiumValue) / 100 : 0, premiumAmount: form.premiumType === 'amount' ? Number(form.premiumValue) : 0, craftFee: Number(form.craftFee), enterprisePrice, status: form.status, version: old ? nextVersion(old.version) : 'V1.0', effectiveAt: now, updatedAt: now, operator: '系统管理员', remark: form.remark.trim() }
    if (old) {
      await mock.create('salePremiumRuleVersions', { ...old, id: `${old.id}-${old.version}-${Date.now()}`, ruleId: old.id, changeReason: '规则修改后归档', createdAt: now })
      await mock.update('salePremiumRules', form.id, payload)
    } else await mock.create('salePremiumRules', payload)
    if (payload.status === '启用') {
      const count = await recalculateLinked(payload, now)
      showToast(`规则 ${payload.version} 已生效，已重算 ${count} 个 SKU`)
    } else showToast('销售定价规则已保存为停用状态')
    formVisible.value = false; listRef.value?.refresh(); loadData()
  } finally { saving.value = false }
}
async function toggleStatus(row) {
  const now = new Date().toISOString()
  const status = row.status === '启用' ? '停用' : '启用'
  await mock.update('salePremiumRules', row.id, { status, effectiveAt: now, updatedAt: now })
  if (status === '启用') { await recalculateLinked({ ...row, status }, now); showToast('规则已启用并重算关联 SKU') } else showToast('规则已停用，关联商品保留最近有效售价')
  listRef.value?.refresh(); loadData()
}

const historyVisible = ref(false)
const historyTarget = ref(null)
const historyRows = ref([])
async function openHistory(row) {
  if (!row) return
  historyTarget.value = row
  const result = await mock.query('salePremiumRuleVersions', { ruleId: row.id, page: 1, pageSize: 100, sorter: { field: 'createdAt', order: 'desc' } })
  const rows = [row, ...result.list]
  historyRows.value = rows.filter((item, index) => rows.findIndex((candidate) => candidate.version === item.version) === index)
  historyVisible.value = true
}
onMounted(() => { startLiveGold(); loadData() })
</script>

<style scoped>
.head-main { display: flex; align-items: center; gap: var(--space-sm); flex-wrap: wrap; }
.head-tip { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border: 1px solid currentColor; border-radius: 50%; color: var(--text-muted); font-size: 10px; font-style: normal; line-height: 1; cursor: help; flex: 0 0 auto; }
.head-tip-text { position: absolute; bottom: calc(100% + 6px); left: 50%; z-index: 10; width: max-content; max-width: 260px; padding: 5px 8px; border-radius: var(--radius-sm); background: var(--text-main); color: var(--bg-card); font-size: var(--fs-12); line-height: 1.5; transform: translateX(-50%); opacity: 0; visibility: hidden; transition: opacity .15s; }
.head-tip:hover .head-tip-text, .head-tip:focus .head-tip-text { opacity: 1; visibility: visible; }
.head-formula { margin-left: var(--space-sm); color: var(--color-primary); font-size: var(--fs-12); font-weight: 600; }
.calculator-body { display: flex; flex-direction: column; gap: var(--space-lg); }
.calculator-inputs { display: grid; grid-template-columns: 1.6fr 1fr 1fr; gap: var(--space-md); align-items: start; }
.calculation { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-md); }
.calculation > div { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); }
.calculation span { color: var(--text-secondary); font-size: var(--fs-12); }
.calculation strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.calculation small { color: var(--text-muted); font-size: var(--fs-12); }
.calculation .calc-total { background: var(--color-danger-soft); }
.calc-total strong { color: var(--color-danger); }

.rate-text { color: var(--color-danger); }
.rule-info { display: flex; flex-direction: column; gap: 2px; }
.rule-info strong { font-weight: 500; }
.rule-remark { color: var(--text-secondary); font-size: var(--fs-12); }
.rule-code { color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.price-lines { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
.price-lines strong { font-weight: 600; }
.price-lines em { font-style: normal; color: var(--text-muted); }
.history-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.history-head { display: flex; flex-direction: column; gap: var(--space-xs); }
.history-head span { color: var(--text-muted); font-size: var(--fs-12); }
.price-title { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.price-title .switch-line { display: inline-flex; align-items: center; gap: var(--space-sm); color: var(--text-secondary); font-size: var(--fs-13); font-weight: 400; cursor: pointer; }
.price-title .switch-line input { accent-color: var(--color-primary); }
.form-tip-block { color: var(--text-muted); font-size: var(--fs-12); }
@media (max-width: 900px) { .calculator-inputs { grid-template-columns: 1fr; } .calculation { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .calculation { grid-template-columns: 1fr; } }
</style>
