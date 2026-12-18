<template>
  <div class="tabs-bar">
    <button class="tabs-item" :class="{ active: activeTab === 'calc' }" type="button" @click="activeTab = 'calc'">商品成本测算</button>
    <button class="tabs-item" :class="{ active: activeTab === 'param' }" type="button" @click="switchToParams">销售成本科目</button>
  </div>

  <template v-if="activeTab === 'calc'">
    <div class="snapshot-line">金价快照 {{ snapshotTime }} · ¥{{ money(snapshotPrice) }}/克</div>

    <ListPage ref="listRef" title="商品成本测算" description="按商品分类与克重规格实时测算入库成本、各项科目与单克总成本" :fields="fields" :columns="columns" :request="request" :show-pager="false">
      <template #cell-info="{ row }">
        <div v-if="row.group" class="group-cell" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
          <strong>{{ row.name }}</strong>
          <span class="tag tag-gray">{{ row.ruleCount }} 个克重规格</span>
        </div>
        <div v-else class="tier-cell" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
          <span v-if="row.level > 1" class="tree-branch"></span>
          <strong>{{ row.grams }} 克</strong>
        </div>
      </template>
      <template #cell-stock="{ row }">
        <div v-if="!row.group" class="cell-stack">
          <strong class="num">¥{{ money(row.cost.stock) }}</strong>
          <span :title="stockTip(row)">¥{{ money(row.cost.inboundUnit) }}/克 · {{ row.cost.inboundSource === 'market' ? '回退快照' : '批次加权' }}</span>
        </div>
      </template>
      <template #cell-logistics="{ row }">
        <span v-if="!row.group" class="num" :title="logisticsTip(row)">¥{{ money(row.cost.logistics) }}</span>
      </template>
      <template #cell-taxes="{ row }">
        <span v-if="!row.group" class="num" :title="taxTip(row)">¥{{ money(row.cost.taxes) }}</span>
      </template>
      <template #cell-settlement="{ row }">
        <span v-if="!row.group" class="num" :title="settlementTip(row)">¥{{ money(row.cost.settlementFees) }}</span>
      </template>
      <template #cell-platform="{ row }">
        <span v-if="!row.group" class="num" :title="platformTip(row)">¥{{ money(row.cost.platformFees) }}</span>
      </template>
      <template #cell-unitCost="{ row }">
        <div v-if="!row.group" class="cell-stack">
          <strong class="num">¥{{ money(row.cost.unitCost) }}</strong>
          <span>合计 ¥{{ money(row.cost.totalCost) }}</span>
        </div>
      </template>
    </ListPage>
  </template>

  <template v-else>
    <div class="stage-notice">
      <span class="notice-text">销售成本科目覆盖保险、税费、物流与包装、收单与结算、平台服务与自定义科目；未填写的科目按 0 计算，入库成本取自入库批次，不在此维护</span>
      <span class="notice-meta">上次更新 {{ paramUpdatedText }}</span>
    </div>

    <div class="view-switch">
      <div class="view-tabs">
        <button class="view-tab" :class="{ active: paramView === 'global' }" type="button" @click="paramView = 'global'">通用科目</button>
        <button class="view-tab" :class="{ active: paramView === 'override' }" type="button" @click="paramView = 'override'">分类差异科目</button>
      </div>
      <input
        v-if="paramView === 'global' && allFields.length > 20"
        v-model="searchKey"
        class="form-control search-input"
        placeholder="搜索科目名称"
      />
    </div>

    <template v-if="paramView === 'global'">
      <div class="param-columns">
        <section v-for="group in sortedGroups" :key="group.key" class="card param-card" :class="{ collapsed: isCollapsed(group.key) }">
          <div class="card-head">
            <div class="card-heading">
              <button class="collapse-btn" type="button" :title="isCollapsed(group.key) ? '展开' : '收起'" @click="toggleCollapse(group.key)">{{ isCollapsed(group.key) ? '▸' : '▾' }}</button>
              <span class="card-title">{{ group.title }}</span>
              <InfoTip v-if="groupSubtitle(group)" :text="groupSubtitle(group)" />
            </div>
            <div class="card-ops">
              <button v-permission="'product:edit'" class="btn btn-text" type="button" @click="openFieldCreate(group)">+ 新增科目</button>
            </div>
          </div>
          <div v-show="!isCollapsed(group.key)" class="card-body param-rows">
            <div v-for="field in visibleFields(group)" :key="field.key" class="param-row">
              <span class="param-label">
                {{ field.label }}
                <span v-if="isDirty(field.key)" class="dirty-dot" title="已修改，待保存"></span>
              </span>
              <div class="param-control">
                <UnitInput v-model="paramDraft[field.key]" :unit="field.unit" :step="field.step" :min="0" />
                <InfoTip v-if="fieldHint(field)" :text="fieldHint(field)" />
              </div>
            </div>
            <p v-if="!visibleFields(group).length" class="empty-tip">{{ searchKey ? '无匹配科目' : '暂无科目，可点右上角「+ 新增科目」添加。' }}</p>
          </div>
          <div v-if="isCollapsed(group.key)" class="collapsed-tip">已收起 {{ group.fields.length }} 个科目</div>
        </section>
      </div>
      <p v-if="!sortedGroups.length" class="empty-tip">暂无成本科目。</p>
    </template>

    <section v-else class="card param-card diff-card">
      <div class="card-head">
        <span class="card-title">分类差异科目</span>
        <span class="card-caption">留空的科目沿用通用科目，仅填差异项</span>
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
                  <UnitInput v-model="overrideDraft[category.code][field.key]" :unit="field.unit" :step="field.step" :min="0" :placeholder="defaultPlaceholder()" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="empty-tip">还没有价格行，先在「价格本」新增分类与克重规格后再配置分类差异。</p>
      </div>
    </section>

    <div class="param-actions">
      <span class="param-actions-tip">
        <template v-if="dirtyCount">有 {{ dirtyCount }} 项未保存，保存后将同时更新通用科目与分类差异科目，影响 {{ rowCount }} 个分类 × 克重测算</template>
        <template v-else>配置已保存，当前科目影响 {{ rowCount }} 个分类 × 克重测算与全部价格行的成本口径</template>
      </span>
      <div class="param-actions-btns">
        <button class="btn btn-secondary" type="button" :disabled="!dirtyCount" @click="loadParams">放弃修改</button>
        <button class="btn btn-primary" type="button" :disabled="paramSaving || !dirtyCount" @click="saveParams">{{ paramSaving ? '保存中…' : '保存配置' }}</button>
      </div>
    </div>
  </template>

  <ProModal v-model:visible="fieldVisible" title="新增科目" width="560px" :confirm-loading="fieldSaving" @confirm="submitField">
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>科目名称</label>
          <input v-model="fieldForm.label" class="form-control" placeholder="如：渠道佣金" />
        </div>
        <div class="form-item">
          <label class="form-label">所属分类</label>
          <ProSelect v-model="fieldForm.groupKey" class="form-control">
            <option v-for="group in sortedGroups" :key="group.key" :value="group.key">{{ group.title }}</option>
          </ProSelect>
        </div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>计算方式</label>
        <div class="basis-grid">
          <label v-for="basis in CUSTOM_BASES" :key="basis.value" class="basis-chip" :class="{ active: fieldForm.basis === basis.value }">
            <input v-model="fieldForm.basis" type="radio" :value="basis.value" />
            <div>
              <strong>{{ basis.label }}</strong>
              <small>{{ basis.caption }}</small>
            </div>
          </label>
        </div>
      </div>
      <div class="form-item">
        <label class="form-label">默认值</label>
        <UnitInput v-model="fieldForm.value" :unit="fieldUnit" :step="fieldStep" :min="0" />
        <p class="form-tip">按入库成本与按售价的科目填百分比，按单固定的科目填金额；保存后立即参与成本测算</p>
      </div>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock } from '../mock.js'
import { liveGold, startLiveGold } from '../liveGold.js'
import { categorySelectOptions } from '../categoryTree.js'
import {
  CUSTOM_BASES, DEFAULT_COST_PARAMS, OVERRIDE_FIELDS,
  baseGoldOf, computeCost, inboundCostOf, invalidateCostCache, loadCostContext, resolveCostParams,
} from '../costModel.js'

const listRef = ref(null)
const activeTab = ref('calc')
const categoryOptions = ref([])
const weightOptions = ref([])
const costContext = ref(null)

const snapshotPrice = computed(() => baseGoldOf(costContext.value, liveGold.price))
const snapshotTime = computed(() => {
  const snapshot = costContext.value?.snapshot
  return snapshot ? formatDateTime(snapshot.capturedAt || snapshot.date) : '暂无快照'
})

const fields = computed(() => [
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'grams', label: '克重规格', type: 'select', options: weightOptions.value.map((item) => ({ label: item.label, value: item.value })) },
])

const columns = [
  { key: 'info', label: '商品分类 / 克重规格', width: 190, tip: '分类 × 克重规格由价格本去重得到；成本不落库，行内数值按当前金价快照与在库批次成本实时测算，不可新增或修改' },
  { key: 'stock', label: '入库成本', width: 130, align: 'right', tip: '入库成本 = 购金成本 + 工费 + 其他费用，按该分类在库批次加权；无可售批次时回退当前金价快照' },
  { key: 'logistics', label: '物流包装', width: 95, align: 'right', tip: '顺丰运费、保费、包装、证书与锁价软件的合计；保费按入库成本计提并可封顶，其余按单计取' },
  { key: 'taxes', label: '税费', width: 95, align: 'right', tip: '增值税、城建税及附加、消费税与印花税的合计；增值税按销项抵扣进项后实缴' },
  { key: 'settlement', label: '支付结算', width: 105, align: 'right', tip: '第三方支付通道费与账户结算费的合计，均按售价计提' },
  { key: 'platform', label: '平台服务', width: 105, align: 'right', tip: '电商服务费与 IT 服务费的合计，按售价计提，与价格本中售价所含电商服务费同源' },
  { key: 'unitCost', label: '单克总成本', width: 140, align: 'right', tip: '单克总成本 = 入库成本 + 物流包装 + 税费 + 支付结算 + 平台服务，折算到每克；下方合计为该克重规格的总成本' },
]

function stockTip(row) {
  return `入库成本 ¥${money(row.cost.inboundUnit)}/克 = 购金成本 + 工费 + 其他费用（在库批次加权）`
}
function logisticsTip(row) {
  return `运费 ¥${money(row.cost.freight)} ｜ 保费 ¥${money(row.cost.insurance)} ｜ 包装 ¥${money(row.cost.packaging)} ｜ 证书 ¥${money(row.cost.certificate)} ｜ 锁价软件 ¥${money(row.cost.pricingSoftware)}`
}
function taxTip(row) {
  return `增值税 ¥${money(row.cost.vat)} ｜ 城建及附加 ¥${money(row.cost.surtax)} ｜ 消费税 ¥${money(row.cost.consumption)} ｜ 印花税 ¥${money(row.cost.stamp)}`
}
function settlementTip(row) {
  return `第三方支付 ¥${money(row.cost.payment)} ｜ 账户结算 ¥${money(row.cost.settlement)}`
}
function platformTip(row) {
  return `电商服务费 ¥${money(row.cost.ecom)} ｜ IT 服务费 ¥${money(row.cost.it)}`
}

/** 分类作父行、克重规格作子行 */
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
  const { category = '', grams = '' } = params
  const [context, categoryResult] = await Promise.all([
    loadCostContext(),
    mock.query('productCategories', { page: 1, pageSize: 100 }),
  ])
  costContext.value = context
  const names = Object.fromEntries(categoryResult.list.map((item) => [item.code, item.name]))
  const seen = new Set()
  const rows = []
  // 分类 × 克重 由价格行去重得到，成本不落库，全部实时测算
  ;(context.rules || []).forEach((rule) => {
    if (category && rule.category !== category) return
    if (grams && String(rule.grams) !== String(grams)) return
    const key = `${rule.category}:${rule.grams}`
    if (seen.has(key)) return
    seen.add(key)
    const inbound = inboundCostOf(context, rule.category)
    const inboundUnit = inbound?.unitCost > 0 ? inbound.unitCost : snapshotPrice.value
    const cost = computeCost(
      { grams: Number(rule.grams) },
      resolveCostParams(context.base, context.overrides, rule.category),
      inboundUnit,
      { customFields: context.customFields, inboundSource: inbound ? inbound.scope : 'market' },
    )
    rows.push({
      id: key,
      category: rule.category,
      categoryName: names[rule.category] || rule.category,
      grams: Number(rule.grams),
      cost,
    })
  })
  return { list: buildTreeRows(rows), total: rows.length }
}

async function loadOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, status: '启用' })
  categoryOptions.value = categorySelectOptions(result.list)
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

/* ---------- 销售成本科目 ---------- */
const paramDraft = reactive({})
const overrideDraft = reactive({})
const overrideCategories = ref([])
const overrideRows = ref([])
const paramId = ref('CST-PARAM')
const rowCount = ref(0)
const paramSaving = ref(false)
const paramUpdated = ref('')
const paramOperator = ref('')
const paramOriginal = ref({})
const overrideOriginal = ref({})
const groups = ref([])

/** 上次保存时间与操作人，便于判断科目新鲜度 */
const paramUpdatedText = computed(() => {
  if (!paramUpdated.value) return '—'
  const date = new Date(paramUpdated.value)
  const pad = (value) => String(value).padStart(2, '0')
  const stamp = `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  return `${stamp} · ${paramOperator.value || '系统管理员'}`
})

/** 字段级脏标记：与载入时的快照比对，区分「已改待存」与「已保存」 */
function isDirty(key) {
  const current = Number(paramDraft[key])
  const original = Number(paramOriginal.value[key])
  return Number.isFinite(current) && Number.isFinite(original) && current !== original
}
function overrideDirty(code, key) {
  const current = overrideDraft[code]?.[key]
  const original = overrideOriginal.value[code]?.[key]
  return String(current ?? '') !== String(original ?? '')
}
const dirtyCount = computed(() => {
  let count = 0
  groups.value.forEach((group) => group.fields.forEach((field) => { if (isDirty(field.key)) count += 1 }))
  overrideCategories.value.forEach((category) => OVERRIDE_FIELDS.forEach((field) => {
    if (overrideDirty(category.code, field.key)) count += 1
  }))
  return count
})

/* ---------- 视图切换、折叠、搜索 ---------- */
const paramView = ref('global')
const searchKey = ref('')
const collapsedKeys = ref([])

function isCollapsed(key) {
  return collapsedKeys.value.includes(key)
}
function toggleCollapse(key) {
  collapsedKeys.value = isCollapsed(key)
    ? collapsedKeys.value.filter((item) => item !== key)
    : [...collapsedKeys.value, key]
}
/** 字段搜索：仅在科目超过 20 个时启用，避免配置量大时逐张卡片翻找 */
function visibleFields(group) {
  const keyword = searchKey.value.trim().toLowerCase()
  if (!keyword) return group.fields
  return group.fields.filter((field) => String(field.label).toLowerCase().includes(keyword))
}
/** 小数值科目的口径换算，解决 0.035% 这类数字难以直读的问题 */
function fieldHint(field) {
  const value = Number(paramDraft[field.key] || 0)
  if (field.percent) return `当前 ${value}%，即每 1 万元计 ${money(value * 100)} 元`
  if (String(field.unit || '').includes('元')) return `按单固定 ${money(value)} ${field.unit}`
  return ''
}
function shortDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  const pad = (item) => String(item).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
/** 分组子标题：口径说明与自定义分组的创建信息统一收进标题旁的 tips */
function groupSubtitle(group) {
  const parts = []
  if (group.caption) parts.push(group.caption)
  if (!group.builtin && group.createdAt) {
    parts.push(`创建于 ${shortDate(group.createdAt)}${group.operator ? ` · ${group.operator}` : ''}`)
  }
  return parts.join('；')
}

/** 系统分组在前、自定义分组在后，各自按 sort 排列 */
const sortedGroups = computed(() => [
  ...groups.value.filter((group) => group.builtin),
  ...groups.value.filter((group) => !group.builtin),
])
const allFields = computed(() => groups.value.flatMap((group) => group.fields))

function round4(value) { return Math.round(Number(value || 0) * 10000) / 10000 }
function toDisplay(field, value) { return field.percent ? round4(Number(value || 0) * 100) : Number(value || 0) }
function fromDisplay(field, value) { return field.percent ? Number(value || 0) / 100 : Number(value || 0) }
function defaultPlaceholder() {
  return '未填按 0'
}

async function loadParams() {
  const [context, categoryResult] = await Promise.all([
    loadCostContext(),
    mock.query('productCategories', { page: 1, pageSize: 100 }),
  ])
  costContext.value = context
  const paramRow = context.baseRow || {}
  paramId.value = paramRow.id || 'CST-PARAM'
  paramUpdated.value = paramRow.updatedAt || ''
  paramOperator.value = paramRow.operator || ''
  groups.value = context.groups || []
  groups.value.forEach((group) => {
    group.fields.forEach((field) => {
      paramDraft[field.key] = toDisplay(field, paramRow[field.key] ?? DEFAULT_COST_PARAMS[field.key] ?? 0)
    })
  })
  paramOriginal.value = { ...paramDraft }
  rowCount.value = new Set((context.rules || []).map((item) => `${item.category}:${item.grams}`)).size
  overrideRows.value = Object.entries(context.overrides || {}).map(([category, params]) => ({ id: `CST-OVR-${category}`, category, ...params }))
  const names = Object.fromEntries(categoryResult.list.map((item) => [item.code, item.name]))
  const codes = [...new Set((context.rules || []).map((item) => item.category))]
  overrideCategories.value = codes.map((code) => ({ code, name: names[code] || code }))
  codes.forEach((code) => {
    const row = overrideRows.value.find((item) => item.category === code) || {}
    const draft = {}
    OVERRIDE_FIELDS.forEach((field) => {
      draft[field.key] = row[field.key] === undefined || row[field.key] === null
        ? ''
        : toDisplay(field, row[field.key])
    })
    overrideDraft[code] = draft
  })
  overrideOriginal.value = JSON.parse(JSON.stringify({ ...overrideDraft }))
}

/* ---------- 自定义科目 ---------- */
const fieldVisible = ref(false)
const fieldSaving = ref(false)
const fieldForm = reactive({ label: '', groupKey: '', basis: 'order-fixed', value: 0 })
const fieldUnit = computed(() => CUSTOM_BASES.find((item) => item.value === fieldForm.basis)?.unit || '元')
const fieldStep = computed(() => CUSTOM_BASES.find((item) => item.value === fieldForm.basis)?.step || 0.5)

function openFieldCreate(group) {
  Object.assign(fieldForm, { label: '', groupKey: group.key, basis: 'order-fixed', value: 0 })
  fieldVisible.value = true
}

/** 自定义科目数值统一写入成本参数行，计算引擎按计算方式自动归类 */
async function saveParamValue(key, value, basis) {
  if (!key) return
  const raw = basis?.percent ? Number(value || 0) / 100 : Number(value || 0)
  await mock.update('costParams', paramId.value, { [key]: Math.max(0, raw), updatedAt: new Date().toISOString(), operator: '系统管理员' })
}

async function submitField() {
  if (!fieldForm.label.trim()) { showToast('请填写科目名称'); return }
  if (!fieldForm.groupKey) { showToast('请选择所属分类'); return }
  fieldSaving.value = true
  try {
    const basis = CUSTOM_BASES.find((item) => item.value === fieldForm.basis)
    const key = `custom_${Date.now()}`
    await mock.create('costParamFields', {
      key,
      groupKey: fieldForm.groupKey,
      label: fieldForm.label.trim(),
      basis: fieldForm.basis,
      percent: Boolean(basis?.percent),
      unit: basis?.unit || '元',
      builtin: false,
      sort: 99,
      status: '启用',
      createdAt: new Date().toISOString(),
    })
    await saveParamValue(key, fieldForm.value, basis)
    showToast('科目已创建，已参与成本测算')
    fieldVisible.value = false
    invalidateCostCache()
    await loadParams()
    listRef.value?.refresh()
  } finally {
    fieldSaving.value = false
  }
}

async function saveParams() {
  paramSaving.value = true
  const now = new Date().toISOString()
  try {
    const payload = {}
    groups.value.forEach((group) => {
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
    showToast(`销售成本科目已保存，影响 ${rowCount.value} 个分类 × 克重测算`)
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
.snapshot-line { margin-bottom: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); text-align: right; }
.stage-notice { display: flex; align-items: center; gap: var(--space-md); margin-bottom: var(--space-md); padding: 10px var(--space-lg); background: var(--bg-muted); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); }
.notice-text { flex: 1; min-width: 0; }
.notice-meta { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.card-heading { display: flex; align-items: center; gap: var(--space-sm); }
.card-ops { display: flex; align-items: center; gap: 4px; margin-left: auto; white-space: nowrap; }
.dirty-dot { display: inline-block; width: 6px; height: 6px; margin-left: 4px; border-radius: 999px; background: var(--color-primary); vertical-align: middle; }
.basis-grid { display: flex; flex-direction: column; gap: var(--space-sm); }
.basis-chip { display: flex; align-items: flex-start; gap: var(--space-sm); padding: 8px var(--space-md); border: 1px solid var(--border-color); border-radius: var(--radius-md); cursor: pointer; transition: border-color .15s, background .15s; }
.basis-chip input { margin-top: 3px; accent-color: var(--color-primary); }
.basis-chip strong { display: block; font-size: var(--fs-13); font-weight: 500; }
.basis-chip small { color: var(--text-muted); font-size: var(--fs-12); }
.basis-chip.active { border-color: var(--color-primary); background: var(--color-primary-soft); }
.group-cell { display: flex; align-items: center; gap: var(--space-sm); }
.group-cell strong { font-weight: 600; }
.tier-cell { display: flex; align-items: center; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.tier-cell strong { font-weight: 500; }
.cell-stack { display: flex; flex-direction: column; gap: 2px; align-items: flex-end; }
.cell-stack strong { font-weight: 600; }
.cell-stack span { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.num { font-variant-numeric: tabular-nums; white-space: nowrap; }
/* 数值列较密，收紧单元格左右内边距，避免数字被挤到换行 */
:deep(.data-table td), :deep(.data-table th) { padding-left: 12px; padding-right: 12px; }
.view-switch { display: flex; align-items: center; gap: var(--space-md); margin-bottom: var(--space-sm); }
.view-tabs { display: inline-flex; gap: 2px; padding: 2px; background: var(--bg-muted); border-radius: var(--radius-md); }
.view-tab { padding: 5px 14px; border: none; background: none; border-radius: var(--radius-sm); color: var(--text-secondary); font-size: var(--fs-13); cursor: pointer; transition: background .15s, color .15s; }
.view-tab:hover { color: var(--color-primary); }
.view-tab.active { background: var(--bg-card); color: var(--text-main); font-weight: 500; box-shadow: var(--shadow-sm); }
.search-input { width: 190px; margin-left: auto; }
.param-columns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-md); align-items: start; }
.param-card { display: flex; flex-direction: column; height: 348px; margin-bottom: 0; }
.param-card.diff-card { height: auto; }
.param-rows { flex: 1; overflow-y: auto; }
.collapse-btn { padding: 0 2px; border: none; background: none; color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; }
.collapse-btn:hover { color: var(--color-primary); }
.collapsed-tip { padding: var(--space-md) var(--space-lg); color: var(--text-muted); font-size: var(--fs-12); }
.param-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); padding: 6px 0; border-top: 1px dashed var(--border-lighter); }
.param-row:first-child { border-top: none; }
.param-label { display: inline-flex; align-items: center; gap: 3px; flex: 1; min-width: 0; color: var(--text-secondary); font-size: var(--fs-13); }
.param-control { display: flex; align-items: center; gap: 4px; flex: none; width: 152px; }
.param-control > :first-child { flex: 1; min-width: 0; }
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
.empty-tip { color: var(--text-muted); font-size: var(--fs-13); }
@media (max-width: 1440px) {
  .param-columns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 900px) {
  .param-columns { grid-template-columns: 1fr; }
  .param-control { width: 160px; }
}
</style>
