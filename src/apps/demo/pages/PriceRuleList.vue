<template>
  <ListPage ref="listRef" title="销售定价" description="配置可复用的销售定价规则，供商品规格关联" :fields="fields" :columns="columns" :request="request" :row-selectable="(row) => !row.group" :show-pager="false" selectable>
    <template #actions><button class="btn btn-secondary" type="button" @click="trialVisible = true">售价试算</button><button class="btn btn-primary" @click="openCreate">新增规则</button></template>
    <template #batch="{ rows, clear }">
      <button class="btn btn-primary" type="button" @click="openBatch(rows, clear)">批量调价</button>
      <button class="btn btn-secondary" type="button" @click="batchEnable(rows, clear)">批量启用</button>
      <button class="btn btn-secondary" type="button" @click="requestBatchStatus(rows, '停用', clear)">批量停用</button>
    </template>
    <template #cell-info="{ row }">
      <div v-if="row.group" class="rule-group" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span v-if="row.level > 1" class="tree-branch"></span>
        <strong>{{ row.name }}</strong>
        <span class="tag tag-gray">{{ row.ruleCount }} 条规则</span>
      </div>
      <div v-else class="rule-info" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span class="tree-branch"></span>
        <div class="rule-text">
          <strong>{{ row.name }}</strong>
          <span class="rule-remark">{{ row.remark || '-' }}</span>
          <span class="rule-code">{{ row.code }} · {{ row.version }}</span>
        </div>
      </div>
    </template>
    <template #cell-individualPrice="{ row }">
      <div v-if="!row.group" class="price-lines">
        <span>溢价：<InlineNumber :value="premiumValue(row)" :text="premiumText(row)" @save="(value) => savePremium(row, 'individual', value)" /></span>
        <span>工费：<InlineNumber :value="row.craftFee" :text="`¥${money(row.craftFee)}`" suffix="/克" @save="(value) => saveCraft(row, 'individual', value)" /></span>
      </div>
    </template>
    <template #cell-enterprisePrice="{ row }">
      <div v-if="!row.group && row.enterprisePrice" class="price-lines">
        <span>溢价：<InlineNumber :value="premiumValue(row, true)" :text="enterpriseText(row)" @save="(value) => savePremium(row, 'enterprise', value)" /></span>
        <span>工费：<InlineNumber :value="row.enterprisePrice.craftFee" :text="`¥${money(row.enterprisePrice.craftFee)}`" suffix="/克" @save="(value) => saveCraft(row, 'enterprise', value)" /></span>
      </div>
      <span v-else-if="!row.group" class="price-lines"><em>同个人价</em></span>
    </template>
    <template #cell-linkedCount="{ row }"><span v-if="!row.group" class="tag" :class="row.linkedCount ? 'tag-info' : 'tag-gray'">{{ row.linkedCount }} 个 SKU</span></template>
    <template #cell-status="{ row }">
      <button v-if="!row.group" class="status-switch" :class="{ 'is-on': row.status === '启用' }" type="button" @click="requestStatus(row, row.status === '启用' ? '停用' : '启用')">
        <span class="status-knob"></span>
        <span class="status-text">{{ row.status }}</span>
      </button>
    </template>
    <template #cell-cost="{ row }">
      <div v-if="!row.group" class="price-lines">
        <template v-if="row.costPrice !== null">
          <strong class="num">¥{{ money(row.costPrice) }}</strong>
          <span>¥{{ money(row.costUnit) }}/克</span>
        </template>
        <span v-else class="text-muted">未配置成本</span>
      </div>
    </template>
    <template #cell-margin="{ row }">
      <span v-if="!row.group && row.margin !== null" class="num" :class="marginClass(row.margin)">{{ marginText(row.margin) }}</span>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>
    <template #cell-time="{ row }">
      <div v-if="!row.group" class="time-stack">
        <span>{{ formatDateTime(row.updatedAt) }}</span>
        <span>生效 {{ formatDateTime(row.effectiveAt) }}</span>
      </div>
    </template>
    <template #cell-actions="{ row }"><div v-if="!row.group" class="cell-actions"><button class="btn btn-text" @click="openEdit(row)">编辑</button><button class="btn btn-text" @click="openHistory(row)">版本</button><button class="btn btn-text" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button></div></template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增销售定价规则' : '编辑销售定价规则'" width="820px" :confirm-loading="saving" @confirm="save">
    <div class="form-stack">
      <div class="form-section-title">基本信息</div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>规则名称</label><input v-model="form.name" class="form-control" placeholder="例如：投资金条 10 克个人价" /></div>
        <div class="form-item"><label class="form-label">规则编码</label><div class="field-row"><input v-model="form.code" class="form-control" disabled /><InfoTip text="系统自动生成，不支持修改；商品规格通过编码关联规则" /></div></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>商品分类</label><div class="field-row"><ProSelect v-model="form.category" class="form-control" :disabled="formMode === 'edit'" @update:modelValue="onCategoryChange"><option v-for="item in categories" :key="item.code" :value="item.code" :data-depth="item.depth">{{ item.name }}</option></ProSelect><InfoTip :text="categoryTip" /></div></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>克重规格</label><div class="field-row"><ProSelect v-model="form.grams" class="form-control" :disabled="!gramsOptions.length"><option v-for="grams in gramsOptions" :key="grams" :value="grams">{{ grams }} 克</option></ProSelect><InfoTip :text="gramsTip" /></div></div>
        <div class="form-item"><label class="form-label">规则状态</label><RadioGroup v-model="form.status" :options="['启用', '停用']" /></div>
      </div>

      <div class="form-section-title">个人用户定价 <span class="section-hint">{{ individualFormula }}</span></div>
      <div class="form-grid three">
        <div class="form-item"><label class="form-label">工费</label><UnitInput v-model="form.craftFee" unit="元/克" :min="0" :step="0.01" /></div>
        <div class="form-item"><label class="form-label">溢价方式</label><ProSelect v-model="form.premiumType" class="form-control"><option value="rate">按比例</option><option value="amount">按金额</option></ProSelect></div>
        <div class="form-item"><label class="form-label">{{ form.premiumType === 'amount' ? '溢价金额' : '溢价比例' }}</label><UnitInput v-model="form.premiumValue" :unit="form.premiumType === 'amount' ? '元/克' : '%'" :min="0" :step="0.01" /></div>
      </div>

      <div class="form-section-title price-title">
        <div class="title-main">
          <span>企业用户定价</span>
          <span class="section-hint">{{ form.sameAsIndividual ? '与个人用户配置一致，不单独设置' : '单独设置企业溢价与工费' }}</span>
        </div>
        <label class="switch-line"><input v-model="form.sameAsIndividual" type="checkbox" />与个人用户同价</label>
      </div>
      <div class="form-grid three">
        <div class="form-item"><label class="form-label">企业工费</label><UnitInput v-model="form.enterpriseCraftFee" unit="元/克" :min="0" :step="0.01" :disabled="form.sameAsIndividual" /></div>
        <div class="form-item"><label class="form-label">企业溢价方式</label><ProSelect v-model="form.enterprisePremiumType" class="form-control" :disabled="form.sameAsIndividual"><option value="rate">按比例</option><option value="amount">按金额</option></ProSelect></div>
        <div class="form-item"><label class="form-label">{{ form.enterprisePremiumType === 'amount' ? '企业溢价金额' : '企业溢价比例' }}</label><UnitInput v-model="form.enterprisePremiumValue" :unit="form.enterprisePremiumType === 'amount' ? '元/克' : '%'" :min="0" :step="0.01" :disabled="form.sameAsIndividual" /></div>
      </div>

      <div class="form-section-title">试算预览 <span class="section-hint">按当前金价 ¥{{ money(liveGold.price) }}/克</span></div>
      <div class="preview-strip">
        <div><span>个人用户售价</span><strong>{{ preview.individual === null ? '—' : `¥${money(preview.individual)}` }}</strong><small>{{ preview.grams ? `${preview.grams} 克合计` : '需选择克重规格' }}</small></div>
        <div><span>企业用户售价</span><strong>{{ preview.enterprise === null ? '—' : `¥${money(preview.enterprise)}` }}</strong><small>{{ form.sameAsIndividual ? '与个人同价' : '企业单独配置' }}</small></div>
        <div><span>成本价</span><strong>{{ preview.cost === null ? '未配置' : `¥${money(preview.cost)}` }}</strong><small>保本价口径</small></div>
        <div><span>毛利率</span><strong :class="previewMarginTone">{{ preview.margin === null ? '—' : `${(preview.margin * 100).toFixed(2)}%` }}</strong><small>按个人用户售价</small></div>
      </div>

      <div class="form-item"><label class="form-label">规则说明</label><textarea v-model="form.remark" class="form-control" placeholder="说明溢价方式与工费的业务依据"></textarea></div>
      <div v-if="formMode === 'edit'" class="callout">保存后生成新版本，并立即重算关联该规则的所有 SKU。</div>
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
          <UnitInput v-model="batchForm.value" :unit="batchValueUnit" :step="0.01" />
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
    </div>
  </ProModal>

  <ProModal v-model:visible="trialVisible" title="售价试算" width="980px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <PriceCalculator />
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import PriceCalculator from './PriceCalculator.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import InlineNumber from '../../../framework/components/InlineNumber.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, summarizeProduct } from '../mock.js'
import { liveGold, linkedPrice } from '../liveGold.js'
import { loadCostContext, schemeCost } from '../costModel.js'
import { categorySelectOptions, orderCategoryTree } from '../categoryTree.js'

const MARGIN_FILTERS = [
  { label: '存在亏损', value: 'loss' },
  { label: '毛利率低于 8%', value: 'low' },
  { label: '毛利正常', value: 'ok' },
]
const listRef = ref(null)
const categories = ref([])
const costContext = ref(null)
const fields = computed(() => [
  { key: 'kwName', label: '规则名称', placeholder: '请输入规则名称' },
  { key: 'kwCode', label: '规则编码', placeholder: '请输入规则编码' },
  { key: 'category', label: '商品分类', type: 'select', options: categories.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'status', label: '规则状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
  { key: 'margin', label: '毛利情况', type: 'select', options: MARGIN_FILTERS },
])
const columns = [
  { key: 'info', label: '商品分类 / 规则信息', minWidth: 280 },
  { key: 'individualPrice', label: '个人用户价格', width: 170 },
  { key: 'enterprisePrice', label: '企业用户价格', width: 170 },
  { key: 'cost', label: '成本价', width: 116, align: 'right' },
  { key: 'margin', label: '毛利率', width: 96, align: 'right' },
  { key: 'linkedCount', label: '关联 SKU', width: 100 },
  { key: 'status', label: '规则状态', width: 90 },
  { key: 'time', label: '更新时间 / 生效时间', width: 158 },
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

/** 规则按商品分类归组，分类作为父级行、规则作为子级行，与菜单管理一致的树形呈现 */
function buildTreeRows(rules, categoryList) {
  const grouped = new Map()
  rules.forEach((rule) => {
    const key = String(rule.category || '')
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(rule)
  })
  const rows = []
  const pushGroup = (key, name, level, items) => {
    if (!items.length) return
    rows.push({ id: `category:${key}`, group: true, name, level, ruleCount: items.length })
    items.forEach((rule) => rows.push({ ...rule, level: level + 1 }))
  }
  categoryList.forEach((category) => {
    const key = String(category.code)
    const items = grouped.get(key) || []
    grouped.delete(key)
    pushGroup(key, category.name, category.level, items)
  })
  // 分类已不存在的规则兜底展示，避免数据从列表中消失
  grouped.forEach((items, key) => pushGroup(key, '未分类', 1, items))
  return rows
}

async function request(params) {
  // 树形列表按分类整体展示，不分页：只取筛选条件，忽略 page / pageSize
  const { kwName = '', kwCode = '', category = '', status = '', margin = '' } = params
  const [result, variants, categoryResult, context] = await Promise.all([
    mock.query('salePremiumRules', { page: 1, pageSize: 10000, category, status }),
    mock.query('productVariants', { page: 1, pageSize: 10000 }),
    mock.query('productCategories', { page: 1, pageSize: 10000 }),
    loadCostContext(),
  ])
  costContext.value = context
  const lower = (value) => String(value ?? '').toLowerCase()
  const goldPrice = liveGold.price
  const rows = result.list
    .filter((item) =>
      (!kwName || lower(item.name).includes(lower(kwName))) &&
      (!kwCode || lower(item.code).includes(lower(kwCode)))
    )
    .map((item) => {
      const linkedCount = variants.list.filter((variant) => variant.ruleId === item.id).length
      return withCost({ ...item, linkedCount }, goldPrice)
    })
    .filter((item) => marginMatches(item, margin))
  const treeRows = buildTreeRows(rows, orderCategoryTree(categoryResult.list).map((item) => ({ ...item, level: item.depth + 1 })))
  return { list: treeRows, total: treeRows.length }
}

/** 补充该规则克重规格的成本价与毛利率，用于列表展示与筛选 */
function withCost(rule, goldPrice = liveGold.price) {
  const grams = Number(rule.grams) > 0 ? Number(rule.grams) : parseRuleGrams(rule.name)
  const cost = schemeCost(costContext.value, rule.category, grams, goldPrice)
  const price = linkedPrice(rule, grams, goldPrice, 'individual')
  const margin = price && cost ? (price - cost.breakeven) / price : null
  return { ...rule, grams, costPrice: cost ? cost.breakeven : null, costUnit: cost ? cost.breakevenUnit : null, price, margin }
}

function parseRuleGrams(name) {
  const match = String(name || '').match(/(\d+(?:\.\d+)?)\s*克/)
  return match ? Number(match[1]) : 0
}

function marginMatches(rule, filter) {
  if (!filter) return true
  if (rule.margin === null) return false
  if (filter === 'loss') return rule.margin < 0
  if (filter === 'low') return rule.margin >= 0 && rule.margin < 0.08
  return rule.margin >= 0.08
}

function marginText(value) {
  return `${(Number(value) * 100).toFixed(2)}%`
}
function marginClass(value) {
  if (Number(value) < 0) return 'is-loss'
  return Number(value) < 0.08 ? 'is-thin' : 'is-healthy'
}

async function loadData() {
  const categoryResult = await mock.query('productCategories', { page: 1, pageSize: 100 })
  categories.value = categorySelectOptions(categoryResult.list)
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const form = reactive({
  id: null, name: '', code: '', category: '', grams: '',
  premiumType: 'rate', premiumValue: 5, craftFee: 0,
  sameAsIndividual: true, enterprisePremiumType: 'rate', enterprisePremiumValue: 0, enterpriseCraftFee: 0,
  status: '启用', remark: '',
})

/** 当前分类下已配置成本方案的克重规格，作为成本对标的可选项 */
const gramsOptions = computed(() => {
  const list = (costContext.value?.schemes || [])
    .filter((item) => item.category === form.category && item.status !== '停用')
    .map((item) => Number(item.grams))
  return [...new Set(list)].sort((a, b) => a - b)
})

/** 弹层内的成本试算：保本价来自该分类 + 克重规格的成本方案 */
const formCost = computed(() => schemeCost(costContext.value, form.category, form.grams, liveGold.price))

const categoryTip = computed(() => (formMode.value === 'edit' ? '分类创建后不可修改' : '商品规格只能关联同分类的规则'))
const gramsTip = computed(() => (gramsOptions.value.length
  ? '选择后自动匹配该规格的成本方案，用于试算成本与毛利'
  : '该分类还没有成本方案，请先到「成本管理」新增'))

/** 勾选与个人用户同价时，企业字段同步为个人值并禁用，避免显示与实际不一致的旧值 */
function syncEnterpriseWithIndividual() {
  form.enterpriseCraftFee = form.craftFee
  form.enterprisePremiumType = form.premiumType
  form.enterprisePremiumValue = form.premiumValue
}
watch(() => form.sameAsIndividual, (same) => { if (same) syncEnterpriseWithIndividual() })

/** 按当前表单组装成规则对象，交给售价计算复用列表同一套逻辑 */
const formRule = computed(() => ({
  premiumType: form.premiumType,
  premiumRate: form.premiumType === 'rate' ? Number(form.premiumValue || 0) / 100 : 0,
  premiumAmount: form.premiumType === 'amount' ? Number(form.premiumValue || 0) : 0,
  craftFee: Number(form.craftFee || 0),
  enterprisePrice: form.sameAsIndividual ? null : {
    premiumType: form.enterprisePremiumType,
    premiumRate: form.enterprisePremiumType === 'rate' ? Number(form.enterprisePremiumValue || 0) / 100 : 0,
    premiumAmount: form.enterprisePremiumType === 'amount' ? Number(form.enterprisePremiumValue || 0) : 0,
    craftFee: Number(form.enterpriseCraftFee || 0),
  },
}))

const preview = computed(() => {
  const grams = Number(form.grams || 0)
  const cost = formCost.value ? formCost.value.breakeven : null
  const individual = grams > 0 ? linkedPrice(formRule.value, grams, liveGold.price, 'individual') : null
  const enterprise = grams > 0 ? linkedPrice(formRule.value, grams, liveGold.price, 'enterprise') : null
  const margin = individual && cost ? (individual - cost) / individual : null
  return { grams, cost, individual, enterprise, margin }
})
const previewMarginTone = computed(() => {
  if (preview.value.margin === null) return ''
  if (preview.value.margin < 0) return 'is-loss'
  return preview.value.margin < 0.08 ? 'is-thin' : 'is-healthy'
})
const individualFormula = computed(() => (form.premiumType === 'amount'
  ? '个人用户售价 =（基础金价 + 溢价金额 + 工费）× 克重'
  : '个人用户售价 =（基础金价 ×（1 + 溢价比例）+ 工费）× 克重'))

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
    grams: row && Number(row.grams) > 0 ? Number(row.grams) : (row ? (parseRuleGrams(row.name) || '') : ''),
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
  if (form.sameAsIndividual) syncEnterpriseWithIndividual()
}
async function openCostContext() {
  costContext.value = await loadCostContext()
}
function onCategoryChange() {
  if (!gramsOptions.value.includes(Number(form.grams))) form.grams = ''
}
function openCreate() { formMode.value = 'create'; resetForm(); openCostContext(); formVisible.value = true }
function openEdit(row) { formMode.value = 'edit'; resetForm(row); openCostContext(); formVisible.value = true }
function nextVersion(version) { const match = String(version || 'V1.0').match(/V(\d+)\.(\d+)/); return match ? `V${match[1]}.${Number(match[2]) + 1}` : 'V1.1' }

async function recalculateLinked(rule, now) {
  const [variants, context] = await Promise.all([
    mock.query('productVariants', { ruleId: rule.id, page: 1, pageSize: 10000 }),
    loadCostContext(),
  ])
  const priceFor = (grams) => linkedPrice(rule, grams, liveGold.price, 'individual')
  const productIds = [...new Set(variants.list.map((item) => item.productId))]
  for (const productId of productIds) {
    const product = await mock.get('products', productId)
    if (!product) continue
    const changed = product.variants.filter((item) => item.ruleId === rule.id)
    const variantsNext = product.variants.map((item) => item.ruleId === rule.id ? { ...item, price: priceFor(item.grams) } : item)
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
  if (!form.name.trim() || !form.category) { showToast('请完整填写规则名称和商品分类'); return }
  if (!(Number(form.grams) > 0)) { showToast('请选择克重规格'); return }
  if (!(form.premiumValue >= 0) || !(form.craftFee >= 0)) { showToast('溢价与工费不能小于 0'); return }
  if (!form.sameAsIndividual && (!(form.enterprisePremiumValue >= 0) || !(form.enterpriseCraftFee >= 0))) { showToast('企业溢价与企业工费不能小于 0'); return }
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
    const payload = { id: form.code, name: form.name.trim(), code: form.code.trim(), category: form.category, grams: Number(form.grams) || 0, premiumType: form.premiumType, premiumRate: form.premiumType === 'rate' ? Number(form.premiumValue) / 100 : 0, premiumAmount: form.premiumType === 'amount' ? Number(form.premiumValue) : 0, craftFee: Number(form.craftFee), enterprisePrice, status: form.status, version: old ? nextVersion(old.version) : 'V1.0', effectiveAt: now, updatedAt: now, operator: '系统管理员', remark: form.remark.trim() }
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
const batchForm = reactive({ fields: ['personalPremium', 'personalCraft'], mode: 'rate', value: 0, remark: '' })
const batchValueTip = computed(() => batchForm.mode === 'rate'
  ? '正数上调、负数下调，以当前值为基数'
  : batchForm.mode === 'amount'
    ? '正数加价、负数减价'
    : '以输入值统一覆盖所选调整项')

/** 调整数值控件的单位后缀：按比例用 %，固定金额与统一设置按所选调整项的计价方式 */
const batchValueUnit = computed(() => {
  if (batchForm.mode === 'rate') return '%'
  if (batchForm.mode === 'amount') return '元/克'
  const metas = batchTargets.value.flatMap((row) => batchForm.fields.map((key) => fieldMeta(row, key))).filter(Boolean)
  return metas.some((meta) => meta.money) ? '元/克' : '%'
})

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
  if (!batchForm.fields.length) { showToast('请选择至少一个调整项'); return }
  if (!batchForm.remark.trim()) { showToast('请填写变更说明'); return }
  if (batchInvalidCount.value) { showToast('存在不可调整的参数，请调整方式或调整项'); return }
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
    showToast(error.message || '批量调价失败，请重试')
  } finally {
    batchSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.rule-group { display: flex; align-items: center; gap: var(--space-sm); }
.rule-group strong { font-weight: 600; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.rule-info { display: flex; align-items: center; }
.rule-text { display: flex; flex-direction: column; gap: 2px; }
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
.title-main { display: flex; align-items: baseline; gap: var(--space-sm); min-width: 0; }
.title-main .section-hint { white-space: normal; }
.field-row { display: flex; align-items: center; gap: 6px; }
.field-row > :first-child { flex: 1; min-width: 0; }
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
.time-stack { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
.is-loss { color: var(--color-danger); font-weight: 600; }
.is-thin { color: var(--color-warning); font-weight: 600; }
.is-healthy { color: var(--color-success); font-weight: 600; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.form-grid.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.section-hint { margin-left: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.preview-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-sm); }
.preview-strip > div { display: flex; flex-direction: column; gap: 2px; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); }
.preview-strip span { color: var(--text-secondary); font-size: var(--fs-12); }
.preview-strip strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.preview-strip small { color: var(--text-muted); font-size: var(--fs-12); }
.preview-strip .is-loss { color: var(--color-danger); }
.preview-strip .is-thin { color: var(--color-warning); }
.preview-strip .is-healthy { color: var(--color-success); }
@media (max-width: 900px) {
  .form-grid, .form-grid.three { grid-template-columns: 1fr; }
  .preview-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
