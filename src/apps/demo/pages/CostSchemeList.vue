<template>
  <div class="tabs-bar">
    <button class="tabs-item" :class="{ active: activeTab === 'calc' }" type="button" @click="activeTab = 'calc'">商品成本测算</button>
    <button class="tabs-item" :class="{ active: activeTab === 'param' }" type="button" @click="switchToParams">销售成本科目</button>
  </div>

  <template v-if="activeTab === 'calc'">
    <ListPage ref="listRef" title="商品成本测算" description="按款式（SPU）与规格（SKU）实时测算入库成本、各项科目与单克总成本" :fields="fields" :columns="columns" :request="request">
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('成本测算')">导出 Excel</button>
    </template>
      <template #cell-product="{ row }">
        <div v-if="row.group" class="spu-group" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
          <span class="tree-branch"></span>
          <img v-if="row.image" class="product-thumb product-thumb-sm" :src="row.image" :alt="row.name" />
          <div class="product-lines">
            <div class="product-title-line">
              <strong :title="row.name">{{ row.name }}</strong>
              <span class="tag tag-gray">{{ row.skuCount }} 个规格</span>
            </div>
            <span class="code-text">{{ row.spuId }}</span>
          </div>
        </div>
        <div v-else class="product-cell" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
          <span class="tree-branch"></span>
          <div class="product-lines">
            <strong class="num">{{ row.grams }} 克</strong>
            <span class="code-text">{{ row.skuCode }}</span>
          </div>
        </div>
      </template>
      <template #cell-stock="{ row }">
        <div v-if="!row.group" class="cell-stack">
          <strong class="num">¥{{ money(row.cost.stock) }}</strong>
          <span :title="stockTip(row)">¥{{ money(row.cost.inboundUnit) }}/克 · {{ row.cost.inboundSource === 'market' ? '回退快照' : '批次加权' }}</span>
        </div>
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
      <span class="notice-text">销售成本科目覆盖保险、税费、物流与包装、收单与结算、平台服务与自定义科目；税只有一项，按税费比例对售价价外计提；勾选「生效」的科目才参与测算，取消勾选或未填写的科目均按 0 计算，入库成本取自入库批次，不在此维护</span>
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
            <div v-for="field in visibleFields(group)" :key="field.key" class="param-row" :class="{ 'is-off': paramEnabled[field.key] === false }">
              <label class="param-check" :title="paramEnabled[field.key] === false ? '未生效：该科目按 0 计入成本，勾选后再生效' : '已生效：取消勾选后该科目按 0 计入成本'">
                <input v-model="paramEnabled[field.key]" type="checkbox" />
              </label>
              <span class="param-label">
                {{ field.label }}
                <span v-if="isDirty(field.key)" class="dirty-dot" title="已修改，待保存"></span>
              </span>
              <div class="param-control">
                <UnitInput v-model="paramDraft[field.key]" :unit="field.unit" :step="field.step" :min="0" :disabled="paramEnabled[field.key] === false" />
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
        <p v-else class="empty-tip">还没有价格行，先在「价格管理」新增分类与克重规格后再配置分类差异。</p>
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
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateTreeRows } from '../mock.js'
import { liveGold, startLiveGold } from '../liveGold.js'
import { categorySelectOptions } from '../categoryTree.js'
import { exportExcel } from '../../../framework/utils/export.js'
import {
  COST_PARAM_GROUPS, CUSTOM_BASES, DEFAULT_COST_PARAMS, OVERRIDE_FIELDS,
  computeCost, inboundCostOf, invalidateCostCache, loadCostContext, resolveCostParams,
} from '../costModel.js'

const listRef = ref(null)
const activeTab = ref('calc')
const categoryOptions = ref([])
const weightOptions = ref([])
const costContext = ref(null)

/* 成本测算统一按上金所实时金价计算 */
const livePrice = computed(() => Number(liveGold.price || 0))

const fields = computed(() => [
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'grams', label: '克重规格', type: 'select', options: weightOptions.value.map((item) => ({ label: item.label, value: item.value })) },
  { key: 'kwProductNo', label: 'SPU / SKU 编码', placeholder: '请输入编码' },
  { key: 'kwName', label: '款式名称', placeholder: '请输入款式名称' },
])

/** 内置科目字段 → 成本明细字段映射（取自 computeCost 展开对象） */
const COST_FIELD_OF = {
  insuranceRate: 'insurance',
  vatRate: 'taxes',
  freight: 'freight',
  packaging: 'packaging',
  certificate: 'certificate',
  pricingSoftware: 'pricingSoftware',
  paymentRate: 'payment',
  settlementRate: 'settlement',
  ecomFee: 'ecom',
  itFee: 'it',
}

const COLUMN_TIPS = {
  insuranceRate: '保费 = 入库成本 × 保费率；勾选「保费封顶」仅限制保费上限，不单独产生成本',
  vatRate: '税费 = 售价（税前合计）× 税费比例，价外计提；税率在「销售成本科目 → 税费」维护',
  freight: '顺丰运费按单固定计取，不随克重变化',
  packaging: '包装费按单固定计取',
  certificate: '证书费按单固定计取',
  pricingSoftware: '锁价软件费按单固定计取',
  paymentRate: '第三方支付费 = 售价 × 支付费率',
  settlementRate: '账户结算费 = 售价 × 结算费率',
  ecomFee: '电商服务费按元/单计取，价格管理中售价所含服务费默认取此处',
  itFee: 'IT 服务费按元/单计取，价格管理中售价所含服务费默认取此处',
}

/** 科目勾选状态：disabledFields 里记录的是「未勾选生效」的科目 key */
function enabledKeysOf(context) {
  const disabled = Array.isArray(context?.base?.disabledFields) ? context.base.disabledFields : []
  return (key) => !disabled.includes(key)
}

/** 动态科目列：仅显示勾选生效的科目，与「销售成本科目」页签实时联动 */
const enabledCostColumns = computed(() => {
  const context = costContext.value
  if (!context) return []
  const isEnabled = enabledKeysOf(context)
  const cols = []
  COST_PARAM_GROUPS.forEach((group) => {
    group.fields.forEach((field) => {
      // 保费封顶是保费的计算参数，不单独产生成本列
      if (field.key === 'insuranceCap') return
      if (!isEnabled(field.key)) return
      cols.push({ field, tip: COLUMN_TIPS[field.key] || '', custom: false })
    })
  })
  ;(context.customFields || []).forEach((field) => {
    if (field.status === '停用') return
    if (!isEnabled(field.key)) return
    const basisText = { 'gold-rate': '入库成本 × 费率', 'order-fixed': '按单固定计取', 'price-rate': '售价 × 费率' }[field.basis] || '按配置计取'
    cols.push({ field, tip: `${field.label}：${basisText}`, custom: true })
  })
  return cols.map(({ field, tip }) => ({
    key: field.key,
    label: field.label,
    width: 104,
    align: 'right',
    monospaced: true,
    tip,
    formatter: (_value, row) => {
      if (row.group) return ''
      const cost = row.cost || {}
      const key = COST_FIELD_OF[field.key]
      if (key) return `¥${money(cost[key])}`
      const item = (cost.customList || []).find((line) => line.label === field.label)
      return `¥${money(item ? item.amount : 0)}`
    },
  }))
})

const columns = computed(() => [
  { key: 'product', label: '款式 / 规格', minWidth: 220, tip: '按款式分组展示：款式行显示款式图片、名称、规格数与 SPU 编号，规格行显示克重与 SKU 编号；成本按对应规格实时测算' },
  { key: 'stock', label: '入库成本', width: 130, align: 'right', tip: '入库成本 = 每件入库成本 × 件数，按该分类在库批次加权；无可售批次时回退当前金价快照' },
  ...enabledCostColumns.value,
  { key: 'unitCost', label: '单克总成本', width: 140, align: 'right', tip: '单克总成本 = 入库成本 + 各勾选科目的成本合计，折算到每克；下方合计为该克重规格的总成本' },
])

function stockTip(row) {
  return `入库成本 ¥${money(row.cost.inboundUnit)}/克 = 每件入库成本 × 件数（在库批次加权）`
}

/** SPU 作父行、SKU 作子行，成本数值只在规格行展示 */
function buildSpuRows(rows, spuRows) {
  const grouped = new Map()
  rows.forEach((row) => {
    const key = String(row.spuId || '')
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(row)
  })
  const result = []
  const pushGroup = (key, spu) => {
    const items = grouped.get(key) || []
    if (!items.length) return
    result.push({
      id: `spu:${key}`,
      group: true,
      level: 1,
      spuId: spu?.code || key || '未归集',
      name: spu?.name || items[0].name,
      image: spu?.image || items[0].image || '',
      skuCount: items.length,
    })
    items
      .sort((a, b) => Number(a.grams) - Number(b.grams))
      .forEach((item) => result.push({ ...item, level: 2 }))
    grouped.delete(key)
  }
  spuRows.forEach((spu) => pushGroup(String(spu.id), spu))
  grouped.forEach((items, key) => pushGroup(key, null))
  return result
}

async function request(params = {}) {
  const { page = 1, pageSize = 10, category = '', grams = '', kwProductNo = '', kwName = '' } = params
  const [context, productResult, spuResult] = await Promise.all([
    loadCostContext(),
    mock.query('products', { page: 1, pageSize: 1000 }),
    mock.query('spus', { page: 1, pageSize: 1000 }),
  ])
  costContext.value = context
  const ruleKeys = new Set()
  ;(context.rules || []).forEach((rule) => {
    if (category && rule.category !== category) return
    if (grams && String(rule.grams) !== String(grams)) return
    ruleKeys.add(`${rule.category}:${Number(rule.grams)}`)
  })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = []
  // 每个 SKU 按「分类 + 克重」匹配价格行，成本不落库，全部实时测算
  productResult.list.forEach((product) => {
    if (!ruleKeys.has(`${product.category}:${Number(product.grams)}`)) return
    if (kwProductNo && !lower(product.skuCode).includes(lower(kwProductNo)) && !lower(product.spuId).includes(lower(kwProductNo))) return
    if (kwName && !lower(product.name).includes(lower(kwName))) return
    const inbound = inboundCostOf(context, product.category)
    const inboundUnit = inbound?.unitCost > 0 ? inbound.unitCost : livePrice.value
    const cost = computeCost(
      { grams: Number(product.grams) },
      resolveCostParams(context.base, context.overrides, product.category),
      inboundUnit,
      { customFields: context.customFields, inboundSource: inbound ? inbound.scope : 'market' },
    )
    rows.push({ ...product, grams: Number(product.grams), cost })
  })
  return paginateTreeRows(buildSpuRows(rows, spuResult.list), page, pageSize)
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
/** 科目「生效」开关：取消勾选即按 0 计入，用于区分「没有成本」与「未勾选」 */
const paramEnabled = reactive({})
const paramEnabledOriginal = ref({})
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
  const valueDirty = Number.isFinite(current) && Number.isFinite(original) && current !== original
  const enabledDirty = paramEnabled[key] !== paramEnabledOriginal.value[key]
  return valueDirty || enabledDirty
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
  if (paramEnabled[field.key] === false) return '该科目未勾选生效，当前按 0 计入成本'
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
  const disabledFields = Array.isArray(paramRow.disabledFields) ? paramRow.disabledFields : []
  groups.value.forEach((group) => {
    group.fields.forEach((field) => {
      paramDraft[field.key] = toDisplay(field, paramRow[field.key] ?? DEFAULT_COST_PARAMS[field.key] ?? 0)
      paramEnabled[field.key] = !disabledFields.includes(field.key)
    })
  })
  paramOriginal.value = { ...paramDraft }
  paramEnabledOriginal.value = { ...paramEnabled }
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
    const disabledFields = []
    groups.value.forEach((group) => {
      group.fields.forEach((field) => {
        const value = Number(paramDraft[field.key])
        payload[field.key] = fromDisplay(field, Number.isFinite(value) ? Math.max(0, value) : 0)
        if (paramEnabled[field.key] === false) disabledFields.push(field.key)
      })
    })
    await mock.update('costParams', paramId.value, { ...payload, disabledFields, updatedAt: now, operator: '系统管理员' })
    for (const category of overrideCategories.value) {
      const draft = overrideDraft[category.code] || {}
      const patch = {}
      OVERRIDE_FIELDS.forEach((field) => {
        const raw = draft[field.key]
        if (raw === '' || raw === null || raw === undefined) return
        patch[field.key] = fromDisplay(field, Math.max(0, Number(raw) || 0))
      })
      // 分类差异科目按分类编码查真实记录，避免虚拟 id 大小写不一致导致保存失败
      const existingResult = await mock.query('costCategoryOverrides', { page: 1, pageSize: 10, category: category.code })
      const existing = existingResult.list[0]
      if (existing) {
        const cleared = Object.fromEntries(OVERRIDE_FIELDS.map((field) => [field.key, patch[field.key] ?? null]))
        await mock.update('costCategoryOverrides', existing.id, { ...cleared, updatedAt: now, operator: '系统管理员' })
      } else if (Object.keys(patch).length) {
        await mock.create('costCategoryOverrides', { id: `CST-OVR-${String(category.code).toUpperCase()}`, category: category.code, ...patch, updatedAt: now, createdAt: now, operator: '系统管理员' })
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
.product-cell { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.spu-group { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.spu-group strong { font-size: var(--fs-13); font-weight: 600; }
.product-lines { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.product-lines strong { font-size: var(--fs-13); font-weight: 600; white-space: nowrap; }
.product-title-line { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.product-title-line strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.product-thumb { width: 48px; height: 48px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.product-thumb-sm { width: 36px; height: 36px; border-radius: var(--radius-sm); }
.code-text { color: var(--text-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: var(--fs-12); white-space: nowrap; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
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
.param-check { display: inline-flex; flex: none; align-items: center; cursor: pointer; }
.param-check input { width: 14px; height: 14px; accent-color: var(--color-primary); cursor: pointer; }
.param-row.is-off .param-label { color: var(--text-muted); }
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
