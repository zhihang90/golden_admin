<template>
  <section class="card calculator-card mb-16">
    <div class="card-head"><div><span class="card-title">联动售价试算</span><span class="head-note">按当前销售基础金价与启用规则实时计算</span></div><span class="tag tag-success">基础金价 ¥{{ money(liveGold.price) }}/g</span></div>
    <div class="card-body">
      <div class="calculator-body">
        <div class="calculator-inputs">
          <div class="form-item"><label class="form-label">商品分类</label><select v-model="calculator.category" class="form-control"><option v-for="item in rules" :key="item.category" :value="item.category">{{ item.categoryName }}</option></select></div>
          <div class="form-item"><label class="form-label">规格克重（g）</label><input v-model.number="calculator.grams" type="number" min="0.01" step="0.01" class="form-control" /></div>
        </div>
        <div v-if="calcRule" class="calculation">
          <div><span>金价金额</span><strong>¥{{ money(calcResult.baseAmount) }}</strong><small>{{ money(liveGold.price) }} × {{ calculator.grams }}g</small></div>
          <div><span>溢价金额</span><strong>+ ¥{{ money(calcResult.premiumAmount) }}</strong><small>{{ premiumHint }}</small></div>
          <div><span>工费</span><strong>+ ¥{{ money(calcResult.craftAmount) }}</strong><small>{{ money(calcRule.craftFee) }} 元/g</small></div>
          <div class="calc-total"><span>试算售价</span><strong>¥{{ money(calcResult.total) }}</strong><small>四舍五入到分</small></div>
        </div>
      </div>
      <div class="calc-meta">
        <div class="formula">{{ formulaText }}</div>
        <div class="calc-notes">
          <span>规则仅自动重算「按金价联动」商品；固定售价与分档定价商品不受影响。</span>
          <span>每次修改生成新版本，历史版本只读保留，用于审计与历史订单价格还原。</span>
        </div>
        <div class="formula-meta"><span>当前启用规则</span><strong>{{ enabledCount }} 条</strong></div>
      </div>
    </div>
  </section>

  <ListPage ref="listRef" title="销售溢价规则" description="按商品分类配置金价联动溢价方式与工费" :fields="fields" :columns="columns" :request="request">
    <template #actions><button class="btn btn-primary" @click="openCreate">新增规则</button></template>
    <template #cell-remark="{ value }"><span class="remark-text" :title="value">{{ value || '-' }}</span></template>
    <template #cell-premium="{ row }"><strong class="rate-text">{{ premiumText(row) }}</strong></template>
    <template #cell-craftFee="{ value }">¥{{ money(value) }}/g</template>
    <template #cell-linkedCount="{ value }"><span class="tag" :class="value ? 'tag-info' : 'tag-gray'">{{ value }} 个联动商品</span></template>
    <template #cell-version="{ row }"><button class="btn btn-text" @click="openHistory(row)">{{ row.version }}</button></template>
    <template #cell-status="{ value }"><StatusTag :status="value" /></template>
    <template #cell-effectiveAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }"><div class="cell-actions"><button class="btn btn-text" @click="openEdit(row)">编辑</button><button class="btn btn-text" @click="openHistory(row)">版本</button><button class="btn btn-text" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button></div></template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增销售溢价规则' : '编辑销售溢价规则'" width="680px" :confirm-loading="saving" @confirm="save">
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>规则名称</label><input v-model="form.name" class="form-control" placeholder="请输入规则名称" /></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>规则编码</label><input v-model="form.code" class="form-control" :disabled="formMode === 'edit'" placeholder="例如：SPR-BAR-01" /></div>
      </div>
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>商品分类</label><select v-model="form.category" class="form-control" :disabled="formMode === 'edit'"><option value="">请选择分类</option><option v-for="item in categoryOptions" :key="item.id" :value="item.code">{{ item.name }}</option></select></div>
        <div class="form-item"><label class="form-label">状态</label><select v-model="form.status" class="form-control"><option value="启用">启用</option><option value="停用">停用</option></select></div>
      </div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">溢价方式</label><select v-model="form.premiumType" class="form-control"><option value="rate">按比例</option><option value="amount">按金额</option></select></div>
        <div class="form-item"><label class="form-label">{{ form.premiumType === 'amount' ? '溢价金额（元/克）' : '溢价比例（%）' }}</label><input v-model.number="form.premiumValue" type="number" min="0" step="0.01" class="form-control" /><p class="form-tip">{{ form.premiumType === 'amount' ? '每克固定加价，按商品实际克重计入售价' : '例如 5 表示在基础金价上增加 5%' }}</p></div>
      </div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">工费（元/克）</label><input v-model.number="form.craftFee" type="number" min="0" step="0.01" class="form-control" /><p class="form-tip">按商品实际克重计入售价</p></div>
      </div>
      <div class="form-item"><label class="form-label">规则说明</label><textarea v-model="form.remark" class="form-control" placeholder="说明溢价方式与工费的业务依据"></textarea></div>
      <div v-if="formMode === 'edit'" class="callout">保存后生成新版本，并立即重算该分类下所有金价联动商品。</div>
      <p v-if="error" class="fs-12 text-red">{{ error }}</p>
    </div>
  </ProModal>

  <ProModal v-model:visible="historyVisible" title="规则版本记录" width="820px" :show-footer="false">
    <div v-if="historyTarget" class="history-stack">
      <div class="history-head"><strong>{{ historyTarget.name }}</strong><span>{{ historyTarget.code }} · 历史版本只读</span></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>版本</th><th>溢价方式</th><th>溢价</th><th>工费</th><th>状态</th><th>操作人</th><th>生效 / 归档时间</th></tr></thead><tbody><tr v-for="item in historyRows" :key="item.id"><td><span class="tag tag-info">{{ item.version }}</span></td><td>{{ item.premiumType === 'amount' ? '按金额' : '按比例' }}</td><td>{{ premiumText(item) }}</td><td>¥{{ money(item.craftFee) }}/g</td><td><StatusTag :status="item.version === historyTarget.version ? '当前版本' : '历史版本'" :type="item.version === historyTarget.version ? 'success' : 'gray'" /></td><td>{{ item.operator }}</td><td>{{ formatDateTime(item.createdAt || item.effectiveAt) }}</td></tr></tbody></table></div>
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
import { liveGold, startLiveGold } from '../liveGold.js'

const listRef = ref(null)
const rules = ref([])
const categoryOptions = ref([])
const calculator = reactive({ category: 'bar', grams: 20 })
const fields = computed(() => [
  { key: 'kwName', label: '规则名称', placeholder: '请输入规则名称' },
  { key: 'kwCode', label: '规则编码', placeholder: '请输入规则编码' },
  { key: 'kwDesc', label: '说明', placeholder: '请输入说明关键词' },
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code })) },
  { key: 'status', label: '状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
])
const columns = [
  { key: 'name', label: '规则名称', minWidth: 150 },
  { key: 'remark', label: '规则说明', minWidth: 220 },
  { key: 'code', label: '规则编码', width: 140 },
  { key: 'categoryName', label: '商品分类', width: 110 },
  { key: 'premium', label: '溢价', width: 120, align: 'right' },
  { key: 'craftFee', label: '工费', width: 110, align: 'right' },
  { key: 'linkedCount', label: '关联商品', width: 120 },
  { key: 'version', label: '当前版本', width: 100 },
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
async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', kwDesc = '', ...filters } = params
  const [result, products] = await Promise.all([mock.query('salePremiumRules', { page: 1, pageSize: 10000, ...filters }), mock.query('products', { pricingMethod: '按金价联动', page: 1, pageSize: 1000 })])
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((item) =>
    (!kwName || lower(item.name).includes(lower(kwName))) &&
    (!kwCode || lower(item.code).includes(lower(kwCode))) &&
    (!kwDesc || lower(item.remark).includes(lower(kwDesc)))
  )
  const paged = paginateRows(rows, page, pageSize)
  return { ...paged, list: paged.list.map((item) => ({ ...item, linkedCount: products.list.filter((product) => product.category === item.category).length })) }
}
const calcRule = computed(() => rules.value.find((item) => item.category === calculator.category && item.status === '启用') || rules.value.find((item) => item.category === calculator.category))
const calcResult = computed(() => {
  const grams = Number(calculator.grams || 0)
  const baseAmount = roundMoney(liveGold.price * grams)
  const byAmount = calcRule.value?.premiumType === 'amount'
  const premiumAmount = byAmount
    ? roundMoney(Number(calcRule.value?.premiumAmount || 0) * grams)
    : roundMoney(baseAmount * Number(calcRule.value?.premiumRate || 0))
  const craftAmount = roundMoney(Number(calcRule.value?.craftFee || 0) * grams)
  return { baseAmount, premiumAmount, craftAmount, total: roundMoney(baseAmount + premiumAmount + craftAmount) }
})
const premiumHint = computed(() => calcRule.value?.premiumType === 'amount'
  ? `溢价金额 ${money(calcRule.value?.premiumAmount)} 元/g`
  : `溢价比例 ${percent(calcRule.value?.premiumRate)}%`)
const formulaText = computed(() => calcRule.value?.premiumType === 'amount'
  ? '售价 =（基础金价 + 溢价金额 + 工费）× 克重'
  : '售价 =（基础金价 ×（1 + 溢价比例）+ 工费）× 克重')
const enabledCount = computed(() => rules.value.filter((item) => item.status === '启用').length)

async function loadData() {
  const [ruleResult, categories] = await Promise.all([mock.query('salePremiumRules', { page: 1, pageSize: 100 }), mock.query('productCategories', { page: 1, pageSize: 100 })])
  rules.value = ruleResult.list; categoryOptions.value = categories.list
  if (!rules.value.some((item) => item.category === calculator.category)) calculator.category = rules.value[0]?.category || ''
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const error = ref('')
const form = reactive({ id: null, name: '', code: '', category: '', premiumType: 'rate', premiumValue: 5, craftFee: 0, status: '启用', remark: '' })
function resetForm(row = null) {
  const premiumType = row?.premiumType === 'amount' ? 'amount' : 'rate'
  Object.assign(form, {
    id: row?.id || null,
    name: row?.name || '',
    code: row?.code || `SPR-${String(Date.now()).slice(-6)}`,
    category: row?.category || '',
    premiumType,
    premiumValue: row ? (premiumType === 'amount' ? Number(row.premiumAmount || 0) : percent(row.premiumRate)) : 5,
    craftFee: row?.craftFee || 0,
    status: row?.status || '启用',
    remark: row?.remark || '',
  })
  error.value = ''
}
function openCreate() { formMode.value = 'create'; resetForm(); formVisible.value = true }
function openEdit(row) { formMode.value = 'edit'; resetForm(row); formVisible.value = true }
function nextVersion(version) { const match = String(version || 'V1.0').match(/V(\d+)\.(\d+)/); return match ? `V${match[1]}.${Number(match[2]) + 1}` : 'V1.1' }

async function recalculateLinked(category, rule, now) {
  const products = await mock.query('products', { pricingMethod: '按金价联动', category, page: 1, pageSize: 1000 })
  for (const product of products.list) {
    const unitPremium = rule.premiumType === 'amount' ? Number(rule.premiumAmount || 0) : liveGold.price * Number(rule.premiumRate || 0)
    const variants = product.variants.map((item) => ({ ...item, price: roundMoney((liveGold.price + unitPremium + Number(rule.craftFee || 0)) * item.grams) }))
    const changed = variants.filter((item) => item.price !== product.variants.find((old) => old.id === item.id)?.price)
    await mock.update('products', product.id, summarizeProduct({ ...product, updatedAt: now }, variants))
    await Promise.all(variants.map((item) => mock.update('productVariants', item.id, { price: item.price, updatedAt: now })))
    await Promise.all(changed.map((item) => {
      const old = product.variants.find((variant) => variant.id === item.id)
      return mock.create('priceRecords', { id: `PRC${Date.now()}${item.grams}`, productId: product.id, productName: product.name, variantLabel: item.label, pricingMethod: '按金价联动', oldPrice: old.price, newPrice: item.price, reason: `销售溢价规则 ${rule.version} 生效`, operator: '系统管理员', createdAt: now })
    }))
  }
  return products.total
}

async function save() {
  error.value = ''
  if (!form.name.trim() || !form.code.trim() || !form.category) { error.value = '请完整填写规则名称、编码和商品分类'; return }
  if (!(form.premiumValue >= 0) || !(form.craftFee >= 0)) { error.value = '溢价与工费不能小于 0'; return }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const old = formMode.value === 'edit' ? await mock.get('salePremiumRules', form.id) : null
    const category = categoryOptions.value.find((item) => item.code === form.category)
    const payload = { id: form.code, name: form.name.trim(), code: form.code.trim(), category: form.category, categoryName: category?.name || form.category, premiumType: form.premiumType, premiumRate: form.premiumType === 'rate' ? Number(form.premiumValue) / 100 : 0, premiumAmount: form.premiumType === 'amount' ? Number(form.premiumValue) : 0, craftFee: Number(form.craftFee), status: form.status, version: old ? nextVersion(old.version) : 'V1.0', effectiveAt: now, updatedAt: now, operator: '系统管理员', remark: form.remark.trim() }
    if (old) {
      await mock.create('salePremiumRuleVersions', { ...old, id: `${old.id}-${old.version}-${Date.now()}`, ruleId: old.id, changeReason: '规则修改后归档', createdAt: now })
      await mock.update('salePremiumRules', form.id, payload)
    } else await mock.create('salePremiumRules', payload)
    if (payload.status === '启用') {
      const siblings = await mock.query('salePremiumRules', { category: payload.category, status: '启用', page: 1, pageSize: 100 })
      await Promise.all(siblings.list.filter((item) => item.id !== payload.id).map((item) => mock.update('salePremiumRules', item.id, { status: '停用', effectiveAt: now })))
      const count = await recalculateLinked(payload.category, payload, now)
      showToast(`规则 ${payload.version} 已生效，已重算 ${count} 个联动商品`)
    } else showToast('销售溢价规则已保存为停用状态')
    formVisible.value = false; listRef.value?.refresh(); loadData()
  } finally { saving.value = false }
}
async function toggleStatus(row) {
  const now = new Date().toISOString()
  const status = row.status === '启用' ? '停用' : '启用'
  await mock.update('salePremiumRules', row.id, { status, effectiveAt: now, updatedAt: now })
  if (status === '启用') { await recalculateLinked(row.category, row, now); showToast('规则已启用并重算联动商品') } else showToast('规则已停用，商品保留最近有效售价')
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
.head-note { display: block; margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.calculator-body { display: grid; grid-template-columns: 190px 1fr; gap: var(--space-xl); }
.calculator-inputs { display: flex; flex-direction: column; gap: var(--space-lg); }
.calculation { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-md); }
.calculation > div { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); }
.calculation span { color: var(--text-secondary); font-size: var(--fs-12); }
.calculation strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.calculation small { color: var(--text-muted); font-size: var(--fs-12); }
.calculation .calc-total { background: var(--color-danger-soft); }
.calc-total strong { color: var(--color-danger); }
.calc-meta { display: flex; flex-direction: column; gap: var(--space-sm); margin-top: var(--space-lg); padding-top: var(--space-lg); border-top: 1px solid var(--border-light); }
.calc-notes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-xs) var(--space-xl); color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.formula { padding: var(--space-lg); border-radius: var(--radius-md); background: var(--color-primary-soft); color: var(--color-primary); font-weight: 600; line-height: 1.8; }
.formula-meta { display: flex; align-items: center; justify-content: space-between; color: var(--text-secondary); font-size: var(--fs-13); }
.formula-meta strong { color: var(--text-main); }
.rate-text { color: var(--color-danger); }
.remark-text { display: block; overflow: hidden; color: var(--text-secondary); text-overflow: ellipsis; white-space: nowrap; }
.history-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.history-head { display: flex; flex-direction: column; gap: var(--space-xs); }
.history-head span { color: var(--text-muted); font-size: var(--fs-12); }
@media (max-width: 1100px) { .calculator-body { grid-template-columns: 1fr; } .calc-notes { grid-template-columns: 1fr; } }
</style>
