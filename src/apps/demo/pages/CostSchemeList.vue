<template>
  <div class="tabs-bar">
    <button class="tabs-item" :class="{ active: activeTab === 'scheme' }" type="button" @click="activeTab = 'scheme'">成本方案</button>
    <button class="tabs-item" :class="{ active: activeTab === 'param' }" type="button" @click="switchToParams">成本参数</button>
  </div>

  <template v-if="activeTab === 'scheme'">
    <ListPage ref="listRef" title="成本方案" description="按商品分类与克重规格维护成本构成，供销售定价试算与报表取数" :fields="fields" :columns="columns" :request="request" :show-pager="false">
      <template #actions>
        <button class="btn btn-primary" type="button" @click="openCreate">新增成本方案</button>
        <button class="btn btn-secondary" type="button" @click="listRef?.refresh()">按当前金价重算</button>
      </template>
      <template #toolbar>
        <span class="toolbar-tip">当前金价 ¥{{ money(liveGold.price) }}/克，成本随金价实时变动</span>
      </template>
      <template #cell-info="{ row }">
        <div v-if="row.group" class="group-cell" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
          <strong>{{ row.name }}</strong>
          <span class="tag tag-gray">{{ row.ruleCount }} 个克重规格</span>
        </div>
        <div v-else class="tier-cell" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
          <span v-if="row.level > 1" class="tree-branch"></span>
          <div class="tier-text">
            <strong>{{ row.grams }} 克</strong>
            <span class="tier-meta">{{ row.categoryName }} · {{ row.version }}</span>
          </div>
        </div>
      </template>
      <template #cell-gold="{ row }"><span v-if="!row.group">¥{{ money(row.gold) }}</span></template>
      <template #cell-processing="{ row }"><span v-if="!row.group">¥{{ money(row.processing) }}</span></template>
      <template #cell-logistics="{ row }">
        <span v-if="!row.group" :title="logisticsTip(row)">¥{{ money(row.logistics) }}</span>
      </template>
      <template #cell-taxes="{ row }">
        <span v-if="!row.group" :title="taxTip(row)">¥{{ money(row.taxes) }}</span>
      </template>
      <template #cell-settlement="{ row }">
        <span v-if="!row.group" :title="settlementTip(row)">¥{{ money(row.settlementFees) }}</span>
      </template>
      <template #cell-unitCost="{ row }"><strong v-if="!row.group" class="num">¥{{ money(row.unitCost) }}</strong></template>
      <template #cell-breakeven="{ row }">
        <div v-if="!row.group" class="price-stack">
          <strong class="num">¥{{ money(row.breakeven) }}</strong>
          <span>¥{{ money(row.breakevenUnit) }}/克</span>
        </div>
      </template>
      <template #cell-suggested="{ row }">
        <div v-if="!row.group" class="price-stack">
          <strong class="num">¥{{ money(row.suggested, { maxDigits: 0 }) }}</strong>
          <span>¥{{ money(row.suggestedUnit) }}/克</span>
        </div>
      </template>
      <template #cell-status="{ row }"><StatusTag v-if="!row.group" :status="row.status" /></template>
      <template #cell-actions="{ row }">
        <div v-if="!row.group" class="cell-actions">
          <button class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
          <button class="btn btn-text" type="button" @click="openCopy(row)">复制</button>
          <button class="btn btn-text" type="button" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
        </div>
      </template>
    </ListPage>
  </template>

  <template v-else>
    <section v-for="group in COST_PARAM_GROUPS" :key="group.key" class="card param-card">
      <div class="card-head">
        <span class="card-title">{{ group.title }}</span>
        <span class="card-caption">{{ group.caption }}</span>
      </div>
      <div class="card-body">
        <div class="param-grid">
          <div v-for="field in group.fields" :key="field.key" class="form-item">
            <label class="form-label">{{ field.label }}</label>
            <UnitInput v-model="paramDraft[field.key]" :unit="field.unit" :step="field.step" :min="0" />
          </div>
        </div>
      </div>
    </section>

    <section class="card param-card">
      <div class="card-head">
        <span class="card-title">分类差异科目</span>
        <span class="card-caption">留空的科目沿用全局参数，仅填差异项</span>
      </div>
      <div class="card-body">
        <div v-if="overrideCategories.length" class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 160px">商品分类</th>
                <th v-for="field in OVERRIDE_FIELDS" :key="field.key">{{ field.label }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="category in overrideCategories" :key="category.code">
                <td><strong>{{ category.name }}</strong></td>
                <td v-for="field in OVERRIDE_FIELDS" :key="field.key">
                  <UnitInput v-model="overrideDraft[category.code][field.key]" :unit="field.unit" :step="field.step" :min="0" :placeholder="defaultPlaceholder(field)" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="empty-tip">还没有成本方案，先在「成本方案」中新增后再配置分类差异。</p>
      </div>
    </section>

    <div class="param-actions">
      <span class="param-actions-tip">保存后立即影响 {{ schemeCount }} 条成本方案与引用这些方案的销售定价</span>
      <div class="param-actions-btns">
        <button class="btn btn-secondary" type="button" @click="loadParams">放弃修改</button>
        <button class="btn btn-primary" type="button" :disabled="paramSaving" @click="saveParams">{{ paramSaving ? '保存中…' : '保存配置' }}</button>
      </div>
    </div>
  </template>

  <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增成本方案' : '编辑成本方案'" width="980px" :confirm-loading="saving" height="min(calc(100vh - 48px), 680px)" @confirm="save">
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品分类</label>
          <ProSelect v-model="form.category" class="form-control" :disabled="formMode === 'edit'" @update:modelValue="onCategoryChange">
            <option v-for="item in categoryOptions" :key="item.code" :value="item.code" :data-depth="item.depth">{{ item.name }}</option>
          </ProSelect>
          <p class="form-tip">成本随分类差异科目联动，投资金条与金料的科目口径不同</p>
        </div>
        <div class="form-item">
          <label class="form-label">方案状态</label>
          <RadioGroup v-model="form.status" :options="['启用', '停用']" />
        </div>
      </div>
      <div class="form-item">
        <label class="form-label tier-label">
          <span><span class="required">*</span>克重规格</span>
          <button v-if="formMode === 'create'" class="btn btn-text" type="button" @click="toggleAllTiers">{{ allTiersSelected ? '清空' : '全选' }}</button>
        </label>
        <div class="tier-grid">
          <label
            v-for="tier in COST_TIERS"
            :key="tier"
            class="tier-chip"
            :class="{ active: form.tierGrams.includes(tier), locked: formMode === 'edit' && !form.tierGrams.includes(tier) }"
          >
            <input type="checkbox" :value="tier" :checked="form.tierGrams.includes(tier)" :disabled="formMode === 'edit'" @change="toggleTier(tier)" />
            <span>{{ tier }} 克</span>
          </label>
        </div>
        <p class="form-tip">一个克重规格对应一条成本方案，可一次勾选多个档位批量生成</p>
      </div>
      <div class="form-item">
        <label class="form-label">备注</label>
        <input v-model="form.remark" class="form-control" placeholder="例如：加工费按 8 月工厂报价调整" />
      </div>
      <div class="form-section-title">成本明细与保本价（金价 ¥{{ money(liveGold.price) }}/克）</div>
      <template v-if="form.tierGrams.length">
        <div class="preview-head">
          <span class="form-tip">加工及损耗费按档位单独填，档位一致时可一键填充</span>
          <div class="fill-row">
            <input v-model.number="fillFee" type="number" min="0" step="0.01" class="form-control fill-input" placeholder="统一加工费" />
            <button class="btn btn-sm" type="button" @click="applyFillFee">应用到全部</button>
          </div>
        </div>
        <div class="table-wrap preview-table">
          <table class="data-table">
            <thead>
              <tr><th style="width: 84px">克重规格</th><th style="width: 148px">加工及损耗费</th><th class="num-cell">金料本金</th><th class="num-cell">物流包装</th><th class="num-cell">税费</th><th class="num-cell">支付结算</th><th class="num-cell">单克总成本</th><th class="num-cell">保本价</th><th class="num-cell">建议最低售价</th></tr>
            </thead>
            <tbody>
              <tr v-for="tier in form.tierGrams" :key="tier">
                <td>{{ tier }} 克</td>
                <td><UnitInput v-model="form.feeMap[tier]" unit="元" :min="0" :step="0.01" /></td>
                <td class="num-cell">¥{{ money(preview(tier).gold) }}</td>
                <td class="num-cell">¥{{ money(preview(tier).logistics) }}</td>
                <td class="num-cell">¥{{ money(preview(tier).taxes) }}</td>
                <td class="num-cell">¥{{ money(preview(tier).settlementFees) }}</td>
                <td class="num-cell"><strong>¥{{ money(preview(tier).unitCost) }}</strong></td>
                <td class="num-cell"><strong>¥{{ money(preview(tier).breakeven) }}</strong></td>
                <td class="num-cell">¥{{ money(preview(tier).suggested, { maxDigits: 0 }) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="form-tip">保本价已含税费、物流、包装、支付与结算，按「金价 × 克重 + 附加成本」反解得出。</p>
      </template>
      <p v-else class="empty-tip-box">请至少勾选一个克重规格，勾选后立即出现成本明细与保本价。</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock } from '../mock.js'
import { liveGold, startLiveGold } from '../liveGold.js'
import { categorySelectOptions } from '../categoryTree.js'
import {
  COST_PARAM_GROUPS, COST_TIERS, DEFAULT_COST_PARAMS, OVERRIDE_FIELDS,
  computeCost, invalidateCostCache, loadCostContext, resolveCostParams,
} from '../costModel.js'

const listRef = ref(null)
const activeTab = ref('scheme')
const categoryOptions = ref([])
const categoryMap = ref({})
const weightOptions = ref([])

const fields = computed(() => [
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'grams', label: '克重规格', type: 'select', options: weightOptions.value.map((item) => ({ label: item.label, value: item.value })) },
  { key: 'status', label: '方案状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
])

const columns = [
  { key: 'info', label: '商品分类 / 克重规格', minWidth: 190 },
  { key: 'gold', label: '金料本金', width: 106, align: 'right' },
  { key: 'processing', label: '加工损耗', width: 92, align: 'right' },
  { key: 'logistics', label: '物流包装', width: 92, align: 'right' },
  { key: 'taxes', label: '税费', width: 96, align: 'right' },
  { key: 'settlement', label: '支付结算', width: 92, align: 'right' },
  { key: 'unitCost', label: '单克总成本', width: 104, align: 'right' },
  { key: 'breakeven', label: '保本价', width: 110, align: 'right' },
  { key: 'suggested', label: '建议最低售价', width: 122, align: 'right' },
  { key: 'status', label: '方案状态', width: 90 },
  { key: 'actions', label: '操作', width: 150, align: 'right' },
]

function logisticsTip(row) {
  return `运费 ¥${money(row.freight)} ｜ 保费 ¥${money(row.insurance)} ｜ 包装 ¥${money(row.packaging)} ｜ 证书 ¥${money(row.certificate)} ｜ 锁价软件 ¥${money(row.pricingSoftware)}`
}
function taxTip(row) {
  return `增值税 ¥${money(row.vat)} ｜ 城建及附加 ¥${money(row.surtax)} ｜ 消费税 ¥${money(row.consumption)} ｜ 印花税 ¥${money(row.stamp)}`
}
function settlementTip(row) {
  return `第三方支付 ¥${money(row.payment)} ｜ 账户结算 ¥${money(row.settlement)}`
}

/** 分类作父行、克重规格作子行，与销售定价保持一致的树形呈现 */
function buildTreeRows(rows) {
  const grouped = new Map()
  rows.forEach((row) => {
    if (!grouped.has(row.category)) grouped.set(row.category, [])
    grouped.get(row.category).push(row)
  })
  const result = []
  grouped.forEach((items, category) => {
    result.push({ id: `category:${category}`, group: true, name: items[0].categoryName || category, level: 1, ruleCount: items.length })
    items
      .sort((a, b) => Number(a.grams) - Number(b.grams))
      .forEach((item) => result.push({ ...item, level: 2 }))
  })
  return result
}

async function request(params = {}) {
  const { category = '', grams = '', status = '' } = params
  const [context, categoryResult] = await Promise.all([
    loadCostContext(),
    mock.query('productCategories', { page: 1, pageSize: 100 }),
  ])
  const names = Object.fromEntries(categoryResult.list.map((item) => [item.code, item.name]))
  const goldPrice = liveGold.price
  const rows = context.schemes
    .filter((item) => (!category || item.category === category)
      && (!status || item.status === status)
      && (!grams || String(item.grams) === String(grams)))
    .map((item) => {
      const costParams = resolveCostParams(context.base, context.overrides, item.category)
      return {
        ...item,
        ...computeCost(item, costParams, goldPrice),
        categoryName: item.categoryName || names[item.category] || '未分类',
      }
    })
  return { list: buildTreeRows(rows), total: rows.length }
}

async function loadOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, status: '启用' })
  categoryOptions.value = categorySelectOptions(result.list)
  categoryMap.value = Object.fromEntries(result.list.map((item) => [item.code, item.name]))
}

/** 克重规格筛选项取自数据字典「可售克重」 */
async function loadWeights() {
  const result = await mock.query('dictionaries', { page: 1, pageSize: 100 })
  const dict = result.list.find((item) => item.code === 'dict.weight' && item.status === '启用')
  weightOptions.value = (dict?.items || [])
    .filter((item) => item.status === '启用')
    .sort((a, b) => Number(a.sort) - Number(b.sort))
    .map((item) => ({ label: item.label, value: item.value }))
}

function switchToParams() {
  activeTab.value = 'param'
  loadParams()
}

/* ---------- 成本方案弹层 ---------- */
const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const form = reactive({ id: '', category: '', status: '启用', remark: '', tierGrams: [], feeMap: {} })

let previewContext = null
function preview(grams) {
  const params = resolveCostParams(previewContext?.base, previewContext?.overrides, form.category)
  return computeCost({ grams, processingFee: form.feeMap[grams] }, params, liveGold.price)
}

function resetForm(scheme = null) {
  previewContext = null
  Object.assign(form, {
    id: scheme?.id || '',
    category: scheme?.category || categoryOptions.value[0]?.code || '',
    status: scheme?.status || '启用',
    remark: scheme?.remark || '',
    tierGrams: scheme ? [Number(scheme.grams)] : [],
    feeMap: scheme ? { [Number(scheme.grams)]: Number(scheme.processingFee || 0) } : {},
  })
}

async function ensurePreviewContext() {
  if (!previewContext) previewContext = await loadCostContext()
}

/** 已有成本方案的分类优先，避免默认落在「金条」这类只有子分类才建成本的分类上 */
function preferredCategory() {
  const configured = new Set((previewContext?.schemes || []).map((item) => item.category))
  return categoryOptions.value.find((item) => configured.has(item.code))?.code || categoryOptions.value[0]?.code || ''
}

async function openCreate() {
  formMode.value = 'create'
  await ensurePreviewContext()
  resetForm()
  form.category = preferredCategory()
  fillFee.value = 0
  formVisible.value = true
}
async function openCopy(row) {
  formMode.value = 'create'
  await ensurePreviewContext()
  resetForm()
  form.category = row.category
  form.remark = `${row.categoryName} 复制自 ${row.grams} 克档`
  fillFee.value = Number(row.processingFee || 0)
  formVisible.value = true
}
async function openEdit(row) {
  formMode.value = 'edit'
  await ensurePreviewContext()
  resetForm(row)
  fillFee.value = Number(row.processingFee || 0)
  formVisible.value = true
}
async function onCategoryChange() {
  form.tierGrams = []
  form.feeMap = {}
}

const fillFee = ref(0)
const allTiersSelected = computed(() => form.tierGrams.length === COST_TIERS.length)

function toggleAllTiers() {
  if (allTiersSelected.value) {
    form.tierGrams = []
    form.feeMap = {}
    return
  }
  form.tierGrams = [...COST_TIERS]
  form.tierGrams.forEach((tier) => {
    if (form.feeMap[tier] === undefined) form.feeMap[tier] = Number(fillFee.value) || 0
  })
}

function applyFillFee() {
  form.tierGrams.forEach((tier) => { form.feeMap[tier] = Number(fillFee.value) || 0 })
}
function toggleTier(tier) {
  const index = form.tierGrams.indexOf(tier)
  if (index >= 0) {
    form.tierGrams.splice(index, 1)
    delete form.feeMap[tier]
    form.tierGrams.sort((a, b) => a - b)
    return
  }
  form.tierGrams.push(tier)
  form.tierGrams.sort((a, b) => a - b)
  if (form.feeMap[tier] === undefined) form.feeMap[tier] = 0
}

async function save() {
  if (!form.category) { showToast('请选择商品分类'); return }
  if (!form.tierGrams.length) { showToast('请至少勾选一个克重规格'); return }
  if (form.tierGrams.some((tier) => !(Number(form.feeMap[tier]) >= 0))) { showToast('加工及损耗费不能小于 0'); return }
  saving.value = true
  try {
    const now = new Date().toISOString()
    if (formMode.value === 'edit') {
      const tier = form.tierGrams[0]
      await mock.update('costSchemes', form.id, {
        processingFee: Number(form.feeMap[tier]),
        status: form.status,
        remark: form.remark.trim(),
        updatedAt: now,
        operator: '系统管理员',
      })
      showToast(`已保存 ${categoryMap.value[form.category] || ''} ${tier} 克成本方案`)
    } else {
      const existing = await mock.query('costSchemes', { page: 1, pageSize: 1000 })
      const duplicated = form.tierGrams.filter((tier) => existing.list.some((item) => item.category === form.category && Number(item.grams) === Number(tier)))
      if (duplicated.length) {
        showToast(`${duplicated.map((tier) => `${tier} 克`).join('、')} 已有成本方案，请直接编辑`)
        saving.value = false
        return
      }
      for (const tier of form.tierGrams) {
        await mock.create('costSchemes', {
          id: `CST-${form.category}-${tier}G`,
          category: form.category,
          categoryName: categoryMap.value[form.category] || '',
          grams: Number(tier),
          processingFee: Number(form.feeMap[tier]),
          status: form.status,
          version: 'V1.0',
          remark: form.remark.trim() || `${categoryMap.value[form.category] || ''} ${tier} 克成本方案`,
          updatedAt: now,
          createdAt: now,
          operator: '系统管理员',
        })
      }
      showToast(`已新增 ${form.tierGrams.length} 条成本方案`)
    }
    invalidateCostCache()
    formVisible.value = false
    activeTab.value = 'scheme'
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  const status = row.status === '启用' ? '停用' : '启用'
  await mock.update('costSchemes', row.id, { status, updatedAt: new Date().toISOString(), operator: '系统管理员' })
  invalidateCostCache()
  showToast(status === '启用' ? '成本方案已启用' : '成本方案已停用，引用该档的定价将无法取数')
  listRef.value?.refresh()
}

/* ---------- 成本参数 ---------- */
const paramDraft = reactive({})
const overrideDraft = reactive({})
const overrideCategories = ref([])
const overrideRows = ref([])
const paramId = ref('CST-PARAM')
const schemeCount = ref(0)
const paramSaving = ref(false)

function round4(value) { return Math.round(Number(value || 0) * 10000) / 10000 }
function toDisplay(field, value) { return field.percent ? round4(Number(value || 0) * 100) : Number(value || 0) }
function fromDisplay(field, value) { return field.percent ? Number(value || 0) / 100 : Number(value || 0) }
function defaultPlaceholder(field) {
  const base = DEFAULT_COST_PARAMS[field.key]
  return `默认 ${field.percent ? round4(base * 100) : base}`
}

async function loadParams() {
  const [paramResult, overrideResult, schemeResult, categoryResult] = await Promise.all([
    mock.query('costParams', { page: 1, pageSize: 10 }),
    mock.query('costCategoryOverrides', { page: 1, pageSize: 100 }),
    mock.query('costSchemes', { page: 1, pageSize: 1000 }),
    mock.query('productCategories', { page: 1, pageSize: 100 }),
  ])
  const paramRow = paramResult.list[0] || {}
  paramId.value = paramRow.id || 'CST-PARAM'
  COST_PARAM_GROUPS.forEach((group) => {
    group.fields.forEach((field) => { paramDraft[field.key] = toDisplay(field, paramRow[field.key] ?? DEFAULT_COST_PARAMS[field.key]) })
  })
  schemeCount.value = schemeResult.total
  overrideRows.value = overrideResult.list
  const names = Object.fromEntries(categoryResult.list.map((item) => [item.code, item.name]))
  const codes = [...new Set(schemeResult.list.map((item) => item.category))]
  overrideCategories.value = codes.map((code) => ({ code, name: names[code] || code }))
  codes.forEach((code) => {
    const row = overrideResult.list.find((item) => item.category === code) || {}
    const draft = {}
    OVERRIDE_FIELDS.forEach((field) => {
      draft[field.key] = row[field.key] === undefined || row[field.key] === null
        ? ''
        : toDisplay(field, row[field.key])
    })
    overrideDraft[code] = draft
  })
}

async function saveParams() {
  paramSaving.value = true
  const now = new Date().toISOString()
  try {
    const payload = {}
    COST_PARAM_GROUPS.forEach((group) => {
      group.fields.forEach((field) => {
        const value = Number(paramDraft[field.key])
        payload[field.key] = fromDisplay(field, Number.isFinite(value) ? Math.max(0, value) : 0)
      })
    })
    await mock.update('costParams', paramId.value, { ...payload, updatedAt: now, operator: '系统管理员' })
    for (const category of overrideCategories.value) {
      const draft = overrideDraft[category.code] || {}
      const patch = {}
      OVERRIDE_FIELDS.forEach((field) => {
        const raw = draft[field.key]
        if (raw === '' || raw === null || raw === undefined) return
        patch[field.key] = fromDisplay(field, Math.max(0, Number(raw) || 0))
      })
      const existing = overrideRows.value.find((item) => item.category === category.code)
      if (existing) {
        const cleared = Object.fromEntries(OVERRIDE_FIELDS.map((field) => [field.key, patch[field.key] ?? null]))
        await mock.update('costCategoryOverrides', existing.id, { ...cleared, updatedAt: now, operator: '系统管理员' })
      } else if (Object.keys(patch).length) {
        await mock.create('costCategoryOverrides', { id: `CST-OVR-${category.code}`, category: category.code, ...patch, updatedAt: now, createdAt: now, operator: '系统管理员' })
      }
    }
    invalidateCostCache()
    await loadParams()
    showToast(`成本参数已保存，影响 ${schemeCount.value} 条成本方案`)
  } finally {
    paramSaving.value = false
  }
}

onMounted(() => {
  startLiveGold()
  loadOptions()
  loadWeights()
})
</script>

<style scoped>
.toolbar-tip { color: var(--text-muted); font-size: var(--fs-12); }
.group-cell { display: flex; align-items: center; gap: var(--space-sm); }
.group-cell strong { font-weight: 600; }
.tier-cell { display: flex; align-items: center; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.tier-text { display: flex; flex-direction: column; gap: 2px; }
.tier-text strong { font-weight: 500; }
.tier-meta { color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.price-stack { display: flex; flex-direction: column; gap: 2px; align-items: flex-end; }
.price-stack strong { font-weight: 600; }
.price-stack span { color: var(--text-muted); font-size: var(--fs-12); }
.num { font-variant-numeric: tabular-nums; }
.param-card { margin-bottom: var(--space-md); }
.param-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-md); }
.param-cell { width: 100%; min-width: 96px; }
.param-actions {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  margin-top: var(--space-md);
  padding: var(--space-md) var(--content-gutter);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.param-actions-tip { color: var(--text-muted); font-size: var(--fs-12); }
.param-actions-btns { display: flex; gap: var(--space-sm); }
.preview-table { max-height: 320px; overflow: auto; }
.preview-table table { width: 100%; }
.num-cell { text-align: right; font-variant-numeric: tabular-nums; }
.tier-label { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.tier-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-sm); }
.tier-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 var(--space-sm);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  cursor: pointer;
  transition: border-color .15s, color .15s, background .15s;
}
.tier-chip input { accent-color: var(--color-primary); cursor: pointer; }
.tier-chip:hover { border-color: var(--color-primary); color: var(--color-primary); }
.tier-chip.active { border-color: var(--color-primary); background: var(--color-primary-soft); color: var(--color-primary); font-weight: 500; }
.tier-chip.locked { opacity: 0.45; cursor: not-allowed; }
.preview-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); margin-bottom: var(--space-sm); }
.fill-row { display: flex; align-items: center; gap: var(--space-sm); }
.fill-input { width: 130px; }
.empty-tip-box {
  padding: var(--space-lg);
  border: 1px dashed var(--border-color);
  border-radius: var(--radius-md);
  color: var(--text-muted);
  font-size: var(--fs-13);
  text-align: center;
}
.empty-tip { color: var(--text-muted); font-size: var(--fs-13); }
@media (max-width: 1360px) {
  .param-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .tier-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (max-width: 960px) {
  .param-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tier-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
