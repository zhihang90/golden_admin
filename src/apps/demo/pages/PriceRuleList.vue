<template>
  <ListPage ref="listRef" title="定价规则" description="配置可复用的销售定价规则，供商品规格关联" :fields="fields" :columns="columns" :request="request" selectable>
    <template #actions><button class="btn btn-secondary" type="button" @click="trialVisible = true">售价试算</button><button class="btn btn-primary" @click="openCreate">新增规则</button></template>
    <template #batch="{ rows, clear }">
      <button class="btn btn-primary" type="button" @click="openBatch(rows, clear)">批量调价</button>
      <button class="btn btn-secondary" type="button" @click="batchEnable(rows, clear)">批量启用</button>
      <button class="btn btn-secondary" type="button" @click="requestBatchStatus(rows, '停用', clear)">批量停用</button>
    </template>
    <template #cell-info="{ row }">
      <div class="rule-info">
        <strong>{{ row.name }}</strong>
        <span class="rule-remark">{{ row.remark || '-' }}</span>
        <span class="rule-code">{{ row.code }} · {{ row.version }}</span>
      </div>
    </template>
    <template #cell-category="{ value }"><span class="tag tag-gray">{{ categories.find((item) => item.code === value)?.name || '-' }}</span></template>
    <template #cell-individualPrice="{ row }">
      <div class="price-lines">
        <span>溢价：<InlineNumber :value="premiumValue(row)" :text="premiumText(row)" @save="(value) => savePremium(row, 'individual', value)" /></span>
        <span>工费：<InlineNumber :value="row.craftFee" :text="`¥${money(row.craftFee)}`" suffix="/克" @save="(value) => saveCraft(row, 'individual', value)" /></span>
      </div>
    </template>
    <template #cell-enterprisePrice="{ row }">
      <div v-if="row.enterprisePrice" class="price-lines">
        <span>溢价：<InlineNumber :value="premiumValue(row, true)" :text="enterpriseText(row)" @save="(value) => savePremium(row, 'enterprise', value)" /></span>
        <span>工费：<InlineNumber :value="row.enterprisePrice.craftFee" :text="`¥${money(row.enterprisePrice.craftFee)}`" suffix="/克" @save="(value) => saveCraft(row, 'enterprise', value)" /></span>
      </div>
      <span v-else class="price-lines"><em>同个人价</em></span>
    </template>
    <template #cell-linkedCount="{ value }"><span class="tag" :class="value ? 'tag-info' : 'tag-gray'">{{ value }} 个 SKU</span></template>
    <template #cell-status="{ row }">
      <button class="status-switch" :class="{ 'is-on': row.status === '启用' }" type="button" @click="requestStatus(row, row.status === '启用' ? '停用' : '启用')">
        <span class="status-knob"></span>
        <span class="status-text">{{ row.status }}</span>
      </button>
    </template>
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
        <div class="form-item"><label class="form-label"><span class="required">*</span>商品分类</label><ProSelect v-model="form.category" class="form-control" :disabled="formMode === 'edit'"><option v-for="item in categories" :key="item.code" :value="item.code">{{ item.name }}</option></ProSelect><p class="form-tip">{{ formMode === 'edit' ? '分类创建后不可修改' : '商品规格只能关联同分类的规则' }}</p></div>
        <div class="form-item"><label class="form-label">规则状态</label><RadioGroup v-model="form.status" :options="['启用', '停用']" /></div>
      </div>
      <div class="form-section-title">个人用户价</div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">工费（元/克）</label><input v-model.number="form.craftFee" type="number" min="0" step="0.01" class="form-control" /><p class="form-tip">按商品实际克重计入售价</p></div>
        <div class="form-item"><label class="form-label">溢价方式</label><ProSelect v-model="form.premiumType" class="form-control"><option value="rate">按比例</option><option value="amount">按金额</option></ProSelect></div>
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
          <div class="form-item"><label class="form-label">企业溢价方式</label><ProSelect v-model="form.enterprisePremiumType" class="form-control"><option value="rate">按比例</option><option value="amount">按金额</option></ProSelect></div>
        </div>
        <div class="form-item"><label class="form-label">{{ form.enterprisePremiumType === 'amount' ? '企业溢价金额（元/克）' : '企业溢价比例（%）' }}</label><input v-model.number="form.enterprisePremiumValue" type="number" min="0" step="0.01" class="form-control" /></div>
      </template>
      <div class="form-item"><label class="form-label">规则说明</label><textarea v-model="form.remark" class="form-control" placeholder="说明溢价方式与工费的业务依据"></textarea></div>
      <div v-if="formMode === 'edit'" class="callout">保存后生成新版本，并立即重算关联该规则的所有 SKU。</div>
      <p v-if="error" class="fs-12 text-red">{{ error }}</p>
    </div>
  </ProModal>

  <ProModal v-model:visible="historyVisible" title="规则版本记录" width="820px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <div v-if="historyTarget" class="history-stack">
      <div class="history-head"><strong>{{ historyTarget.name }}</strong><span>{{ historyTarget.code }} · 历史版本只读</span></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>版本</th><th>溢价方式</th><th>个人溢价</th><th>企业溢价</th><th>工费</th><th>版本状态</th><th>操作人</th><th>生效 / 归档时间</th></tr></thead><tbody><tr v-for="item in historyRows" :key="item.id"><td><span class="tag tag-info">{{ item.version }}</span></td><td>{{ item.premiumType === 'amount' ? '按金额' : '按比例' }}</td><td>{{ premiumText(item) }}</td><td>{{ enterpriseText(item) }}</td><td>¥{{ money(item.craftFee) }}/g</td><td><StatusTag :status="item.version === historyTarget.version ? '当前版本' : '历史版本'" :type="item.version === historyTarget.version ? 'success' : 'gray'" /></td><td>{{ item.operator }}</td><td>{{ formatDateTime(item.createdAt || item.effectiveAt) }}</td></tr></tbody></table></div>
    </div>
  </ProModal>

  <ProModal v-model:visible="statusVisible" title="停用规则" width="520px" :confirm-loading="statusSaving" confirm-text="确认停用" @confirm="confirmStatus">
    <div v-if="statusRows.length" class="form-stack">
      <div class="action-brief">
        <div><span>规则数量</span><strong>{{ statusRows.length }} 条</strong></div>
        <div><span>关联 SKU</span><strong>{{ statusSkuCount }} 个</strong></div>
      </div>
      <div class="rule-list">
        <span v-for="row in statusRows" :key="row.id">{{ row.name }}</span>
      </div>
      <div class="notice-box">
        <span>停用后不可被新规格选择，已关联 SKU 保留最近有效售价；重新启用时会按当前参数重算售价。</span>
      </div>
    </div>
  </ProModal>

  <ProModal v-model:visible="batchVisible" title="批量调价" width="860px" :confirm-loading="batchSaving" confirm-text="确认调价" @confirm="submitBatch" height="min(calc(100vh - 48px), 760px)">
    <div class="form-stack">
      <div class="form-item">
        <label class="form-label">调整项</label>
        <div class="check-row">
          <label v-for="opt in BATCH_FIELDS" :key="opt.key" class="check-item"><input v-model="batchForm.fields" type="checkbox" :value="opt.key" />{{ opt.label }}</label>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">调整方式</label>
          <ProSelect v-model="batchForm.mode" class="form-control">
            <option value="rate">按比例浮动（%）</option>
            <option value="amount">按固定金额加减（元/克）</option>
            <option value="set">统一设为</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">调整数值</label>
          <input v-model.number="batchForm.value" type="number" step="0.01" class="form-control" />
          <p class="form-tip">{{ batchValueTip }}</p>
        </div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>变更说明</label>
        <input v-model="batchForm.remark" class="form-control" placeholder="例如：活动前统一调整工费" />
      </div>
      <div class="batch-summary">影响 {{ batchTargets.length }} 条规则、{{ batchPreview.length }} 项参数</div>
      <div class="table-wrap batch-table">
        <table class="data-table">
          <thead><tr><th>规则</th><th>调整项</th><th>原值</th><th>新值</th><th>校验</th></tr></thead>
          <tbody>
            <tr v-for="item in batchPreview" :key="item.key">
              <td>{{ item.rule }}</td>
              <td>{{ item.label }}</td>
              <td>{{ item.oldText }}</td>
              <td>{{ item.newText }}</td>
              <td><span v-if="item.error" class="text-red">{{ item.error }}</span><span v-else class="tag tag-info">可调整</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!batchPreview.length" class="empty-tip">请选择至少一个调整项。</p>
      <p v-if="batchError" class="fs-12 text-red">{{ batchError }}</p>
    </div>
  </ProModal>

  <ProModal v-model:visible="trialVisible" title="售价试算" width="980px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <PriceCalculator />
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import PriceCalculator from './PriceCalculator.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import InlineNumber from '../../../framework/components/InlineNumber.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows, summarizeProduct, roundMoney } from '../mock.js'
import { liveGold, linkedPrice } from '../liveGold.js'

const listRef = ref(null)
const categories = ref([])
const fields = computed(() => [
  { key: 'kwName', label: '规则名称', placeholder: '请输入规则名称' },
  { key: 'kwCode', label: '规则编码', placeholder: '请输入规则编码' },
  { key: 'category', label: '商品分类', type: 'select', options: categories.value.map((item) => ({ label: item.name, value: item.code })) },
  { key: 'status', label: '规则状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
])
const columns = [
  { key: 'info', label: '规则信息', minWidth: 260 },
  { key: 'category', label: '商品分类', width: 100 },
  { key: 'individualPrice', label: '个人用户价格', width: 160 },
  { key: 'enterprisePrice', label: '企业用户价格', width: 180 },
  { key: 'linkedCount', label: '关联 SKU', width: 110 },
  { key: 'status', label: '规则状态', width: 80 },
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
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', ...filters } = params
  const [result, variants] = await Promise.all([mock.query('salePremiumRules', { page: 1, pageSize: 10000, ...filters }), mock.query('productVariants', { page: 1, pageSize: 10000 })])
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((item) =>
    (!kwName || lower(item.name).includes(lower(kwName))) &&
    (!kwCode || lower(item.code).includes(lower(kwCode)))
  )
  const paged = paginateRows(rows, page, pageSize)
  return { ...paged, list: paged.list.map((item) => ({ ...item, linkedCount: variants.list.filter((variant) => variant.ruleId === item.id).length })) }
}

async function loadData() {
  const categoryResult = await mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } })
  categories.value = categoryResult.list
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

const trialVisible = ref(false)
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
/* ---------- 行内编辑 ---------- */
function premiumValue(row, enterprise = false) {
  const config = enterprise ? row.enterprisePrice : row
  if (!config) return 0
  return config.premiumType === 'amount' ? Number(config.premiumAmount || 0) : percent(config.premiumRate)
}

async function applyRulePatch(row, patch, reason) {
  const now = new Date().toISOString()
  const next = nextVersion(row.version)
  await mock.create('salePremiumRuleVersions', {
    ...row,
    id: `${row.id}-${row.version}-${Date.now()}`,
    ruleId: row.id,
    changeReason: reason,
    createdAt: now,
  })
  const payload = { ...patch, version: next, effectiveAt: now, updatedAt: now, operator: '系统管理员' }
  await mock.update('salePremiumRules', row.id, payload)
  let count = 0
  if (row.status === '启用') count = await recalculateLinked({ ...row, ...payload }, now)
  await listRef.value?.refresh()
  showToast(`已保存 ${next}` + (count ? `，重算 ${count} 个 SKU` : '，规则停用未重算'))
}

async function savePremium(row, target, value) {
  if (!(Number(value) >= 0)) { showToast('溢价不能小于 0'); return }
  if (target === 'enterprise') {
    if (!row.enterprisePrice) return
    const config = row.enterprisePrice
    await applyRulePatch(row, {
      enterprisePrice: {
        ...config,
        premiumRate: config.premiumType === 'amount' ? 0 : Number(value) / 100,
        premiumAmount: config.premiumType === 'amount' ? Number(value) : 0,
      },
    }, '列表行内调价')
    return
  }
  await applyRulePatch(row, row.premiumType === 'amount'
    ? { premiumAmount: Number(value), premiumRate: 0 }
    : { premiumRate: Number(value) / 100, premiumAmount: 0 }, '列表行内调价')
}

async function saveCraft(row, target, value) {
  if (!(Number(value) >= 0)) { showToast('工费不能小于 0'); return }
  if (target === 'enterprise') {
    if (!row.enterprisePrice) return
    await applyRulePatch(row, { enterprisePrice: { ...row.enterprisePrice, craftFee: Number(value) } }, '列表行内调整工费')
    return
  }
  await applyRulePatch(row, { craftFee: Number(value) }, '列表行内调整工费')
}

/* ---------- 状态开关 ---------- */
const statusVisible = ref(false)
const statusSaving = ref(false)
const statusRows = ref([])
const statusClear = ref(null)
const statusSkuCount = computed(() => statusRows.value.reduce((sum, row) => sum + Number(row.linkedCount || 0), 0))

function requestStatus(row, next) {
  if (next === '启用') { applyStatus([row], '启用'); return }
  statusRows.value = [row]
  statusClear.value = null
  statusVisible.value = true
}
function requestBatchStatus(rows, next, clear) {
  if (next === '启用') { applyStatus(rows, '启用', clear); return }
  statusRows.value = [...rows]
  statusClear.value = clear
  statusVisible.value = true
}
function batchEnable(rows, clear) { applyStatus(rows, '启用', clear) }
function confirmStatus() { applyStatus(statusRows.value, '停用', statusClear.value) }

async function applyStatus(rows, next, clear) {
  if (!rows.length) return
  statusSaving.value = true
  const now = new Date().toISOString()
  let skuCount = 0
  try {
    for (const row of rows) {
      await mock.update('salePremiumRules', row.id, { status: next, effectiveAt: now, updatedAt: now })
      if (next === '启用') skuCount += await recalculateLinked({ ...row, status: next }, now)
    }
    statusVisible.value = false
    statusRows.value = []
    statusClear.value = null
    clear?.()
    await listRef.value?.refresh()
    showToast(`已${next} ${rows.length} 条规则` + (next === '启用' ? `，重算 ${skuCount} 个 SKU` : ''))
  } finally {
    statusSaving.value = false
  }
}

/* ---------- 批量调价 ---------- */
const BATCH_FIELDS = [
  { key: 'personalPremium', label: '个人溢价' },
  { key: 'personalCraft', label: '个人工费' },
  { key: 'enterprisePremium', label: '企业溢价' },
  { key: 'enterpriseCraft', label: '企业工费' },
]
const batchVisible = ref(false)
const batchSaving = ref(false)
const batchTargets = ref([])
const batchClear = ref(null)
const batchError = ref('')
const batchForm = reactive({ fields: ['personalPremium', 'personalCraft'], mode: 'rate', value: 0, remark: '' })
const batchValueTip = computed(() => batchForm.mode === 'rate'
  ? '正数上调、负数下调，以当前值为基数'
  : batchForm.mode === 'amount'
    ? '正数加价、负数减价，单位元/克'
    : '以输入值统一覆盖所选调整项')

function openBatch(rows, clear) {
  if (!rows.length) return
  batchTargets.value = [...rows]
  batchClear.value = clear
  Object.assign(batchForm, { fields: ['personalPremium', 'personalCraft'], mode: 'rate', value: 0, remark: '批量调价' })
  batchError.value = ''
  batchVisible.value = true
}

function fieldMeta(row, key) {
  if (key === 'personalPremium') {
    return { label: '个人溢价', value: premiumValue(row), money: row.premiumType === 'amount', isPremium: true }
  }
  if (key === 'personalCraft') return { label: '个人工费', value: Number(row.craftFee || 0), isPremium: false }
  if (key === 'enterprisePremium') {
    if (!row.enterprisePrice) return null
    return { label: '企业溢价', value: premiumValue(row, true), money: row.enterprisePrice.premiumType === 'amount', isPremium: true }
  }
  return row.enterprisePrice
    ? { label: '企业工费', value: Number(row.enterprisePrice.craftFee || 0), isPremium: false }
    : null
}
function round2(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100 }
function nextBatchValue(old) {
  if (batchForm.mode === 'set') return round2(batchForm.value)
  if (batchForm.mode === 'rate') return round2(old * (1 + Number(batchForm.value) / 100))
  return round2(old + Number(batchForm.value))
}
function valueText(meta, value) {
  if (meta.isPremium) return meta.money ? `¥${money(value)}/克` : `${value}%`
  return `¥${money(value)}/克`
}
const batchPreview = computed(() => {
  const items = []
  if (!batchForm.fields.length) return items
  for (const row of batchTargets.value) {
    for (const key of batchForm.fields) {
      const meta = fieldMeta(row, key)
      if (!meta) continue
      const next = nextBatchValue(meta.value)
      let error = ''
      if (!Number.isFinite(next)) error = '数值无效'
      else if (next < 0) error = '不能小于 0'
      else if (batchForm.mode === 'amount' && meta.isPremium && !meta.money) error = '按比例溢价不支持按金额调整'
      else if (meta.isPremium && !meta.money && next > 100) error = '比例超过 100%'
      items.push({
        key: `${row.id}:${key}`,
        rule: row.name,
        label: meta.label,
        oldText: valueText(meta, meta.value),
        newText: error ? '—' : valueText(meta, next),
        error,
      })
    }
  }
  return items
})
const batchInvalidCount = computed(() => batchPreview.value.filter((item) => item.error).length)

async function submitBatch() {
  batchError.value = ''
  if (!batchForm.fields.length) { batchError.value = '请选择至少一个调整项'; return }
  if (!batchForm.remark.trim()) { batchError.value = '请填写变更说明'; return }
  if (batchInvalidCount.value) { batchError.value = '存在不可调整的参数，请调整方式或调整项'; return }
  batchSaving.value = true
  const now = new Date().toISOString()
  let done = 0
  try {
    for (const row of batchTargets.value) {
      const patch = {}
      for (const key of batchForm.fields) {
        const meta = fieldMeta(row, key)
        if (!meta) continue
        const next = nextBatchValue(meta.value)
        if (key === 'personalPremium') {
          patch.premiumRate = row.premiumType === 'amount' ? 0 : next / 100
          patch.premiumAmount = row.premiumType === 'amount' ? next : 0
        } else if (key === 'personalCraft') {
          patch.craftFee = next
        } else if (key === 'enterprisePremium') {
          patch.enterprisePrice = {
            ...row.enterprisePrice,
            premiumRate: row.enterprisePrice.premiumType === 'amount' ? 0 : next / 100,
            premiumAmount: row.enterprisePrice.premiumType === 'amount' ? next : 0,
          }
        } else {
          patch.enterprisePrice = { ...row.enterprisePrice, craftFee: next }
        }
      }
      const version = nextVersion(row.version)
      await mock.create('salePremiumRuleVersions', {
        ...row,
        id: `${row.id}-${row.version}-${Date.now()}`,
        ruleId: row.id,
        changeReason: batchForm.remark.trim(),
        createdAt: now,
      })
      const payload = { ...patch, version, effectiveAt: now, updatedAt: now, operator: '系统管理员' }
      await mock.update('salePremiumRules', row.id, payload)
      if (row.status === '启用') await recalculateLinked({ ...row, ...payload }, now)
      done += 1
    }
    batchVisible.value = false
    batchClear.value?.()
    batchClear.value = null
    batchTargets.value = []
    await listRef.value?.refresh()
    showToast(`已完成 ${done} 条规则的批量调价`)
  } catch (error) {
    batchError.value = error.message || '批量调价失败，请重试'
  } finally {
    batchSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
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
.status-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 6px 2px 2px;
  border: none;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--text-muted);
  font-size: var(--fs-12);
  cursor: pointer;
}
.status-knob {
  position: relative;
  width: 28px;
  height: 16px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  box-shadow: inset 0 0 0 1px var(--border-color);
  transition: background 0.15s;
}
.status-knob::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  transition: transform 0.15s;
}
.status-switch.is-on .status-knob { background: var(--color-primary); }
.status-switch.is-on .status-knob::after { transform: translateX(12px); }
.status-switch.is-on .status-text { color: var(--color-primary); }
.check-row { display: flex; flex-wrap: wrap; gap: var(--space-sm) var(--space-lg); }
.check-item { display: inline-flex; align-items: center; gap: 6px; color: var(--text-secondary); font-size: var(--fs-13); cursor: pointer; }
.check-item input { accent-color: var(--color-primary); }
.rule-list { display: flex; flex-wrap: wrap; gap: 6px; max-height: 120px; overflow: auto; }
.rule-list span { padding: 2px 8px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-12); }
.batch-summary { color: var(--text-secondary); font-size: var(--fs-13); }
.batch-table { max-height: 260px; overflow: auto; }
.batch-table table { width: 100%; }
.empty-tip { color: var(--text-muted); font-size: var(--fs-13); }
</style>
