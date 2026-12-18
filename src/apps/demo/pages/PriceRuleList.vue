<template>
  <ListPage ref="listRef" title="价格本" description="按分类 × 克重 × 客户类型维护售价口径，定价只存公式参数，展示价按最近金价快照实时算出" :fields="fields" :columns="columns" :request="request" :row-selectable="(row) => !row.group" :show-pager="false" selectable>
    <template #actions>
      <button class="btn btn-secondary" type="button" @click="trialVisible = true">售价试算</button>
      <button class="btn btn-secondary" type="button" @click="openBook">价格本参数</button>
      <button class="btn btn-primary" type="button" @click="openCreate">新增价格行</button>
    </template>
    <template #toolbar>
      <span class="toolbar-tip">
        展示价按最近一次金价快照 ¥{{ money(snapshotPrice) }}/克（{{ snapshotTime }}）实时算出 ｜ 实时金价 ¥{{ money(liveGold.price) }}/克 ｜ 金价溢价：高于入库成本 {{ percentText(book.riseRatio) }}、低于 {{ percentText(book.fallRatio) }}
      </span>
    </template>
    <template #batch="{ rows, clear }">
      <button class="btn btn-primary" type="button" @click="openBatch(rows, clear)">批量调价</button>
      <button class="btn btn-secondary" type="button" @click="batchEnable(rows, clear)">批量启用</button>
      <button class="btn btn-secondary" type="button" @click="requestBatchStatus(rows, '停用', clear)">批量停用</button>
    </template>
    <template #cell-info="{ row }">
      <div v-if="row.group" class="rule-group" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span v-if="row.level > 1" class="tree-branch"></span>
        <strong>{{ row.name }}</strong>
        <span class="tag tag-gray">{{ row.ruleCount }} 条价格行</span>
      </div>
      <div v-else class="rule-info" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span class="tree-branch"></span>
        <div class="rule-text">
          <strong>{{ row.grams }} 克 · {{ row.name }}</strong>
          <span class="rule-code">{{ row.code }} · {{ row.version }}</span>
        </div>
      </div>
    </template>
    <template #cell-customer="{ row }">
      <span v-if="!row.group" class="tag" :class="row.customerType === 'enterprise' ? 'tag-warning' : 'tag-info'">{{ customerLabel(row.customerType) }}</span>
    </template>
    <template #cell-method="{ row }">
      <span v-if="!row.group" class="tag" :class="row.pricingMethod === 'fixed' ? 'tag-gray' : 'tag-success'">{{ methodLabel(row.pricingMethod) }}</span>
    </template>
    <template #cell-markRate="{ row }">
      <span v-if="!row.group" class="num">{{ row.pricingMethod === 'fixed' ? '—' : percentText(row.markRate) }}</span>
    </template>
    <template #cell-craft="{ row }">
      <div v-if="!row.group" class="price-lines">
        <template v-if="row.pricingMethod === 'fixed'">
          <strong class="num">¥{{ money(row.fixedPriceUnit) }}<small>/克</small></strong>
          <span>固定价</span>
        </template>
        <template v-else>
          <InlineNumber :value="row.craftFee" :text="`¥${money(row.craftFee)}`" suffix="/克" @save="(value) => saveCraft(row, value)" />
          <span>工费/克</span>
        </template>
      </div>
    </template>
    <template #cell-minPrice="{ row }">
      <span v-if="!row.group" class="num">{{ row.minPriceUnit ? `¥${money(row.minPriceUnit)}/克` : '不设限' }}</span>
    </template>
    <template #cell-current="{ row }">
      <div v-if="!row.group" class="price-lines">
        <strong class="num">¥{{ money(row.quote.side.saleUnit, { maxDigits: 0 }) }}<small>/克</small></strong>
        <span>合计 ¥{{ money(row.quote.side.saleTotal) }}</span>
      </div>
    </template>
    <template #cell-cost="{ row }">
      <div v-if="!row.group" class="price-lines">
        <strong class="num">¥{{ money(row.quote.side.costUnit) }}<small>/克</small></strong>
        <span>保本 ¥{{ money(row.quote.breakevenUnit) }}/克</span>
      </div>
    </template>
    <template #cell-margin="{ row }">
      <span v-if="!row.group" class="num" :class="marginClass(row.quote.side.margin)">{{ marginText(row.quote.side.margin) }}</span>
    </template>
    <template #cell-check="{ row }">
      <span v-if="!row.group" class="tag" :class="priceCheck(row).tone">{{ priceCheck(row).text }}</span>
    </template>
    <template #cell-status="{ row }">
      <button v-if="!row.group" class="status-switch" :class="{ 'is-on': row.status === '启用' }" type="button" @click="requestStatus(row)">
        <span class="status-knob"></span>
        <span class="status-text">{{ row.status }}</span>
      </button>
    </template>
    <template #cell-time="{ row }">
      <div v-if="!row.group" class="time-stack">
        <span>{{ formatDateTime(row.updatedAt) }}</span>
        <span>生效 {{ formatDateTime(row.effectiveAt) }}</span>
      </div>
    </template>
    <template #cell-actions="{ row }">
      <div v-if="!row.group" class="cell-actions">
        <button class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
        <button class="btn btn-text" type="button" @click="openHistory(row)">版本</button>
        <button class="btn btn-text" type="button" @click="requestStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="formVisible" :title="formMode === 'create' ? '新增价格行' : '编辑价格行'" width="900px" :confirm-loading="saving" height="min(calc(100vh - 48px), 780px)" @confirm="save">
    <div class="form-stack">
      <div class="form-section-title">基本信息</div>
      <div class="form-grid">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品分类</label>
          <ProSelect v-model="form.category" class="form-control" :disabled="formMode === 'edit'" @update:modelValue="onCategoryChange">
            <option v-for="item in categories" :key="item.code" :value="item.code" :data-depth="item.depth">{{ item.name }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>克重规格</label>
          <div class="field-row">
            <ProSelect v-model="form.grams" class="form-control" :disabled="formMode === 'edit'">
              <option v-for="grams in gramsOptions" :key="grams" :value="grams">{{ grams }} 克</option>
            </ProSelect>
            <InfoTip text="同一分类 + 克重 + 客户类型只允许一条价格行" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>客户类型</label>
          <ProSelect v-model="form.customerType" class="form-control" :disabled="formMode === 'edit'">
            <option v-for="item in CUSTOMER_TYPES" :key="item.value" :value="item.value">{{ item.label }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">价格行名称</label>
          <input v-model="form.name" class="form-control" placeholder="例如：投资金条 10克 · 个人" />
        </div>
      </div>

      <div class="form-section-title">计价方式</div>
      <div class="basis-grid">
        <label v-for="item in PRICING_METHODS" :key="item.value" class="basis-chip" :class="{ active: form.pricingMethod === item.value }">
          <input v-model="form.pricingMethod" type="radio" :value="item.value" />
          <div>
            <strong>{{ item.label }}</strong>
            <small>{{ item.value === 'formula' ? '当前价 =（基础金价 ×（1 + 加价率）+ 金价溢价 + 工费）÷（1 − 电商服务费率）' : '当前价 = 固定单价，不随金价波动，适用于特殊款、定制款' }}</small>
          </div>
        </label>
      </div>
      <div v-if="form.pricingMethod === 'formula'" class="form-grid">
        <div class="form-item">
          <label class="form-label">加价率</label>
          <div class="field-row">
            <UnitInput v-model="form.markRate" unit="%" :min="0" :step="0.1" />
            <InfoTip text="在基础金价上额外加价的比例，0 表示只按工费与服务费定价；金价溢价由价格本涨跌比例自动算出" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">工费</label>
          <UnitInput v-model="form.craftFee" unit="元/克" :min="0" :step="0.1" />
        </div>
      </div>
      <div v-else class="form-grid">
        <div class="form-item">
          <label class="form-label">固定单价</label>
          <UnitInput v-model="form.fixedPriceUnit" unit="元/克" :min="0" :step="1" />
          <p class="form-tip">固定价不参与金价联动，金价波动风险由定价方承担</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="form-item">
          <label class="form-label">最低限价</label>
          <div class="field-row">
            <UnitInput v-model="form.minPriceUnit" unit="元/克" :min="0" :step="1" />
            <InfoTip text="售价低于该值时在列表提示「低于最低限价」，用于审批拦截；留空表示不设限" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">状态</label>
          <RadioGroup v-model="form.status" :options="['启用', '停用']" />
        </div>
      </div>

      <div class="form-section-title">实时测算 <span class="section-hint">基础金价取最近快照 ¥{{ money(snapshotPrice) }}/克；成本按入库成本与销售成本科目测算</span></div>
      <div class="preview-strip">
        <div><span>金价溢价</span><strong>+¥{{ money(previewQuote ? previewQuote.premiumUnit : 0) }}</strong><small>元/克</small></div>
        <div><span>当前价</span><strong>{{ previewSide ? `¥${money(previewSide.saleUnit, { maxDigits: 0 })}` : '—' }}</strong><small>{{ previewSide ? `合计 ¥${money(previewSide.saleTotal)}` : '需选择克重规格' }}</small></div>
        <div><span>成本 / 克</span><strong>{{ previewSide ? `¥${money(previewSide.costUnit)}` : '—' }}</strong><small>入库 ¥{{ money(previewQuote ? previewQuote.inboundUnit : 0) }}/克</small></div>
        <div><span>毛利率</span><strong :class="marginClass(previewSide ? previewSide.margin : null)">{{ marginText(previewSide ? previewSide.margin : null) }}</strong><small>保本 ¥{{ money(previewQuote ? previewQuote.breakevenUnit : 0) }}/克</small></div>
      </div>

      <div class="form-item">
        <label class="form-label">备注</label>
        <input v-model="form.remark" class="form-control" placeholder="说明工费与加价依据，例如：工费按 8 月工厂报价调整" />
      </div>
      <div v-if="formMode === 'edit'" class="callout">保存后生成新版本，并立即按最近金价快照重算关联该分类与克重的商品售价。</div>
    </div>
  </ProModal>

  <ProModal v-model:visible="trialVisible" title="售价试算" width="1080px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <PriceCalculator />
  </ProModal>

  <ProModal v-model:visible="bookVisible" title="价格本参数" width="640px" :confirm-loading="bookSaving" @confirm="saveBook">    <div class="form-stack">
      <div class="book-summary">
        <div><span>价格本</span><strong>{{ book.name }}</strong></div>
        <div><span>币种 / 区域</span><strong>{{ book.currency }} · {{ book.region }}</strong></div>
        <div><span>最近快照</span><strong>{{ snapshotTime }}</strong></div>
      </div>
      <div class="form-grid">
        <div class="form-item">
          <label class="form-label">金价上涨溢价比例</label>
          <div class="field-row">
            <UnitInput v-model="bookDraft.riseRatio" unit="%" :min="0" :step="0.5" />
            <InfoTip text="基础金价高于入库成本时，按（基础金价 − 入库成本）× 该比例计入溢价，建议 5% ~ 10%" />
          </div>
          <p class="form-tip">建议区间 5% ~ 10%</p>
        </div>
        <div class="form-item">
          <label class="form-label">金价下跌补回比例</label>
          <div class="field-row">
            <UnitInput v-model="bookDraft.fallRatio" unit="%" :min="0" :step="0.5" />
            <InfoTip text="基础金价低于入库成本时，按（入库成本 − 基础金价）× 该比例补回溢价，建议 1% ~ 3%" />
          </div>
          <p class="form-tip">建议区间 1% ~ 3%</p>
        </div>
      </div>
      <div class="open-note">调整比例后，全部价格行的当前价与毛利立即重算，无需逐行修改。</div>
    </div>
  </ProModal>

  <ProModal v-model:visible="historyVisible" title="价格行版本记录" width="820px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <div v-if="historyTarget" class="history-stack">
      <div class="history-head"><strong>{{ historyTarget.name }}</strong><span>{{ historyTarget.code }} · 历史版本只读</span></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>版本</th><th>客户类型</th><th>计价方式</th><th>加价率</th><th>工费 / 固定价</th><th>版本状态</th><th>操作人</th><th>生效 / 归档时间</th></tr></thead><tbody><tr v-for="item in historyRows" :key="item.id"><td><span class="tag tag-info">{{ item.version }}</span></td><td>{{ customerLabel(item.customerType) }}</td><td>{{ methodLabel(item.pricingMethod) }}</td><td>{{ item.pricingMethod === 'fixed' ? '—' : percentText(item.markRate) }}</td><td>{{ item.pricingMethod === 'fixed' ? `¥${money(item.fixedPriceUnit)}/克` : `¥${money(item.craftFee)}/克` }}</td><td><StatusTag :status="item.version === historyTarget.version ? '当前版本' : '历史版本'" :type="item.version === historyTarget.version ? 'success' : 'gray'" /></td><td>{{ item.operator }}</td><td>{{ formatDateTime(item.createdAt || item.effectiveAt) }}</td></tr></tbody></table></div>
    </div>
  </ProModal>

  <ProModal v-model:visible="statusVisible" title="停用价格行" width="520px" :confirm-loading="statusSaving" confirm-text="确认停用" @confirm="confirmStatus">
    <div v-if="statusRows.length" class="form-stack">
      <div class="action-brief">
        <div><span>价格行数量</span><strong>{{ statusRows.length }} 条</strong></div>
        <div><span>关联商品</span><strong>{{ statusSkuCount }} 个</strong></div>
      </div>
      <div class="rule-list">
        <span v-for="row in statusRows" :key="row.id">{{ row.name }}</span>
      </div>
      <div class="notice-box">
        <span>停用后不再作为商品取价口径，已关联商品保留最近有效售价；重新启用时会按最近快照重算售价。</span>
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
            <option value="amount">按固定金额加减</option>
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
      <div class="batch-summary">影响 {{ batchTargets.length }} 条价格行、{{ batchPreview.length }} 项参数</div>
      <div class="table-wrap batch-table">
        <table class="data-table">
          <thead><tr><th>价格行</th><th>调整项</th><th>原值</th><th>新值</th><th>校验</th></tr></thead>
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
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import InlineNumber from '../../../framework/components/InlineNumber.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock } from '../mock.js'
import { liveGold, startLiveGold } from '../liveGold.js'
import {
  COST_TIERS, CUSTOMER_TYPES, PRICING_METHODS,
  baseGoldOf, invalidateCostCache, loadCostContext, quotePrice,
} from '../costModel.js'
import { categorySelectOptions, orderCategoryTree } from '../categoryTree.js'
import PriceCalculator from './PriceCalculator.vue'

const trialVisible = ref(false)

const MARGIN_FILTERS = [
  { label: '存在亏损', value: 'loss' },
  { label: '毛利率低于 8%', value: 'low' },
  { label: '毛利正常', value: 'ok' },
]
const listRef = ref(null)
const categories = ref([])
const costContext = ref(null)
const book = reactive({ name: '人民币标准价格本', currency: 'CNY', region: '中国大陆', riseRatio: 0.08, fallRatio: 0.02 })

const snapshotPrice = computed(() => baseGoldOf(costContext.value, liveGold.price))
const snapshotTime = computed(() => {
  const snapshot = costContext.value?.snapshot
  if (!snapshot) return '暂无快照'
  return formatDateTime(snapshot.capturedAt || snapshot.date)
})

const fields = computed(() => [
  { key: 'kwName', label: '价格行名称', placeholder: '请输入名称或编码' },
  { key: 'category', label: '商品分类', type: 'select', options: categories.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'customerType', label: '客户类型', type: 'select', options: CUSTOMER_TYPES.map((item) => ({ label: item.label, value: item.value })) },
  { key: 'status', label: '价格行状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
  { key: 'margin', label: '毛利情况', type: 'select', options: MARGIN_FILTERS },
])
const columns = [
  { key: 'info', label: '商品分类 / 克重规格', minWidth: 230 },
  { key: 'customer', label: '客户类型', width: 92 },
  { key: 'method', label: '计价方式', width: 112 },
  { key: 'markRate', label: '加价率', width: 90, align: 'right' },
  { key: 'craft', label: '工费 / 固定价', width: 120 },
  { key: 'minPrice', label: '最低限价', width: 110, align: 'right' },
  { key: 'current', label: '当前价', width: 140, align: 'right' },
  { key: 'cost', label: '成本 / 保本价', width: 140, align: 'right' },
  { key: 'margin', label: '毛利率', width: 100, align: 'right' },
  { key: 'check', label: '限价校验', width: 110 },
  { key: 'status', label: '状态', width: 84 },
  { key: 'time', label: '更新时间 / 生效时间', width: 158 },
  { key: 'actions', label: '操作', width: 168, align: 'right' },
]

function percentText(value) {
  return `${Number((Number(value || 0) * 100).toFixed(2))}%`
}
function customerLabel(value) {
  return CUSTOMER_TYPES.find((item) => item.value === value)?.label || '个人'
}
function methodLabel(value) {
  return PRICING_METHODS.find((item) => item.value === value)?.label || '金价联动公式'
}
function marginText(value) {
  if (value === null || value === undefined) return '—'
  return `${(Number(value) * 100).toFixed(2)}%`
}
function marginClass(value) {
  if (value === null || value === undefined) return ''
  if (Number(value) < 0) return 'is-loss'
  return Number(value) < 0.08 ? 'is-thin' : 'is-healthy'
}
/** 限价校验：低于最低限价优先提示，其次看是否跌破保本价 */
function priceCheck(row) {
  const side = row.quote.side
  if (side.belowMin) return { text: '低于最低限价', tone: 'tag-danger' }
  if (side.margin !== null && side.margin < 0) return { text: '低于保本价', tone: 'tag-warning' }
  return { text: '正常', tone: 'tag-success' }
}

/** 分类作父行、价格行作子行，子行按克重 + 客户类型排序 */
function buildTreeRows(rows, categoryList) {
  const grouped = new Map()
  rows.forEach((row) => {
    const key = String(row.category || '')
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(row)
  })
  const result = []
  const pushGroup = (key, name, level, items) => {
    if (!items.length) return
    result.push({ id: `category:${key}`, group: true, name, level, ruleCount: items.length })
    items
      .sort((a, b) => Number(a.grams) - Number(b.grams) || String(a.customerType).localeCompare(String(b.customerType)))
      .forEach((item) => result.push({ ...item, level: level + 1 }))
  }
  categoryList.forEach((category) => {
    const key = String(category.code)
    const items = grouped.get(key) || []
    grouped.delete(key)
    pushGroup(key, category.name, category.level, items)
  })
  grouped.forEach((items, key) => pushGroup(key, '未分类', 1, items))
  return result
}

/** 单条价格行的测算：当前价、成本、毛利、保本价 */
function withQuote(row) {
  const quote = quotePrice(costContext.value, { category: row.category }, Number(row.grams), snapshotPrice.value)
  const side = row.customerType === 'enterprise' ? quote?.enterprise : quote?.individual
  return { ...row, quote: { ...quote, side } }
}

async function request(params) {
  const { kwName = '', category = '', customerType = '', status = '', margin = '' } = params
  const [result, products, categoryResult, context] = await Promise.all([
    mock.query('salePremiumRules', { page: 1, pageSize: 10000, category, status, customerType }),
    mock.query('products', { page: 1, pageSize: 10000 }),
    mock.query('productCategories', { page: 1, pageSize: 10000 }),
    loadCostContext(),
  ])
  costContext.value = context
  Object.assign(book, context.priceBookRow || {}, context.priceBook || {})
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list
    .filter((item) => !kwName || lower(item.name).includes(lower(kwName)) || lower(item.code).includes(lower(kwName)))
    .map((item) => withQuote({
      ...item,
      linkedCount: products.list.filter((product) => sameTarget(product, item)).length,
    }))
    .filter((item) => marginMatches(item, margin))
  const treeRows = buildTreeRows(rows, orderCategoryTree(categoryResult.list).map((item) => ({ ...item, level: item.depth + 1 })))
  return { list: treeRows, total: treeRows.length }
}

/** 商品与价格行按分类 + 克重关联（同一分类同一克重共用一套价格行） */
function sameTarget(product, row) {
  return product.category === row.category && Number(product.grams) === Number(row.grams)
}

function marginMatches(row, filter) {
  if (!filter) return true
  const value = row.quote?.side?.margin
  if (value === null || value === undefined) return false
  if (filter === 'loss') return value < 0
  if (filter === 'low') return value >= 0 && value < 0.08
  return value >= 0.08
}

async function loadData() {
  const [categoryResult, context] = await Promise.all([
    mock.query('productCategories', { page: 1, pageSize: 100 }),
    loadCostContext(),
  ])
  categories.value = categorySelectOptions(categoryResult.list)
  costContext.value = context
  Object.assign(book, context.priceBookRow || {}, context.priceBook || {})
}

/* ---------- 价格本参数 ---------- */
const bookVisible = ref(false)
const bookSaving = ref(false)
const bookDraft = reactive({ riseRatio: 8, fallRatio: 2 })

function openBook() {
  bookDraft.riseRatio = Number((Number(book.riseRatio || 0) * 100).toFixed(2))
  bookDraft.fallRatio = Number((Number(book.fallRatio || 0) * 100).toFixed(2))
  bookVisible.value = true
}
async function saveBook() {
  if (!(bookDraft.riseRatio >= 0) || !(bookDraft.fallRatio >= 0)) { showToast('溢价比例不能小于 0'); return }
  bookSaving.value = true
  try {
    const now = new Date().toISOString()
    await mock.update('priceBooks', book.id || 'PB-CNY-01', {
      riseRatio: Number(bookDraft.riseRatio) / 100,
      fallRatio: Number(bookDraft.fallRatio) / 100,
      updatedAt: now,
      operator: '系统管理员',
    })
    invalidateCostCache()
    book.riseRatio = Number(bookDraft.riseRatio) / 100
    book.fallRatio = Number(bookDraft.fallRatio) / 100
    bookVisible.value = false
    await listRef.value?.refresh()
    showToast('价格本参数已保存，全部价格行已按新比例重算')
  } finally {
    bookSaving.value = false
  }
}

/* ---------- 价格行弹层 ---------- */
const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const allGrams = ref([...COST_TIERS])
const form = reactive({
  id: '', code: '', name: '', category: '', grams: '', customerType: 'individual',
  pricingMethod: 'formula', markRate: 0, craftFee: 0, fixedPriceUnit: 0, minPriceUnit: '',
  status: '启用', remark: '',
})

/** 新增时只列出尚未配置的克重，避免重复建同一条价格行 */
const gramsOptions = computed(() => allGrams.value.filter((grams) => {
  if (formMode.value === 'edit') return true
  return !(costContext.value?.rules || []).some((row) => row.category === form.category
    && Number(row.grams) === Number(grams)
    && row.customerType === form.customerType)
}))

/** 预览把当前表单值当成一条临时价格行参与测算，保证与列表同一套逻辑 */
const previewQuote = computed(() => {
  const grams = Number(form.grams || 0)
  if (!(grams > 0) || !costContext.value) return null
  const row = {
    id: 'preview-row',
    category: form.category,
    grams,
    customerType: form.customerType,
    pricingMethod: form.pricingMethod,
    craftFee: Number(form.craftFee || 0),
    markRate: Number(form.markRate || 0) / 100,
    fixedPriceUnit: Number(form.fixedPriceUnit || 0),
    minPriceUnit: form.minPriceUnit === '' ? null : Number(form.minPriceUnit),
  }
  const context = {
    ...costContext.value,
    rules: [
      ...(costContext.value.rules || []).filter((item) => !(item.category === row.category
        && Number(item.grams) === grams && item.customerType === row.customerType)),
      row,
    ],
  }
  return quotePrice(context, { category: form.category }, grams, snapshotPrice.value)
})
const previewSide = computed(() => {
  const quote = previewQuote.value
  if (!quote) return null
  return form.customerType === 'enterprise' ? quote.enterprise : quote.individual
})

function resetForm(row = null) {
  Object.assign(form, {
    id: row?.id || '',
    code: row?.code || '',
    name: row?.name || '',
    category: row?.category || categories.value[0]?.code || '',
    grams: row ? Number(row.grams) : '',
    customerType: row?.customerType || 'individual',
    pricingMethod: row?.pricingMethod || 'formula',
    markRate: Number(((row?.markRate ?? 0) * 100).toFixed(2)),
    craftFee: Number(row?.craftFee ?? 0),
    fixedPriceUnit: Number(row?.fixedPriceUnit ?? 0),
    minPriceUnit: row?.minPriceUnit ?? '',
    status: row?.status || '启用',
    remark: row?.remark || '',
  })
}

async function loadGrams() {
  const result = await mock.query('dictionaries', { page: 1, pageSize: 100 })
  const dict = result.list.find((item) => item.code === 'dict.weight' && item.status === '启用')
  const list = (dict?.items || []).filter((item) => item.status === '启用').map((item) => Number(item.value)).filter((value) => value > 0)
  if (list.length) allGrams.value = [...new Set(list)].sort((a, b) => a - b)
}

function openCreate() {
  formMode.value = 'create'
  resetForm()
  formVisible.value = true
}
function openEdit(row) {
  formMode.value = 'edit'
  resetForm(row)
  formVisible.value = true
}
function onCategoryChange() {
  form.grams = ''
}
function nextVersion(version) {
  const match = String(version || 'V1.0').match(/V(\d+)\.(\d+)/)
  return match ? `V${match[1]}.${Number(match[2]) + 1}` : 'V1.1'
}

/** 价格行变更后同步商品售价，并留下调价记录 */
async function recalculateLinked(row, now) {
  const [products, context] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 10000 }),
    loadCostContext(),
  ])
  const targets = products.list.filter((product) => sameTarget(product, row))
  const quote = quotePrice(context, { category: row.category }, Number(row.grams), baseGoldOf(context, liveGold.price))
  const nextPrice = quote ? quote.individual.saleTotal : null
  if (nextPrice === null) return 0
  for (const product of targets) {
    if (Number(product.price) === Number(nextPrice)) continue
    await mock.update('products', product.id, { price: nextPrice, updatedAt: now })
    await mock.create('priceRecords', {
      id: `PRC${Date.now()}${product.grams}`, productId: product.id, productName: product.name, grams: product.grams,
      pricingMethod: '价格本', oldPrice: product.price, newPrice: nextPrice,
      reason: `价格行 ${row.version} 生效`, operator: '系统管理员', createdAt: now,
    })
  }
  return targets.length
}

async function save() {
  if (!form.category) { showToast('请选择商品分类'); return }
  if (!(Number(form.grams) > 0)) { showToast('请选择克重规格'); return }
  if (form.pricingMethod === 'formula' && !(form.craftFee >= 0)) { showToast('工费不能小于 0'); return }
  if (form.pricingMethod === 'fixed' && !(form.fixedPriceUnit > 0)) { showToast('固定单价必须大于 0'); return }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const old = formMode.value === 'edit' ? await mock.get('salePremiumRules', form.id) : null
    const codes = await mock.query('salePremiumRules', { page: 1, pageSize: 10000 })
    const duplicated = formMode.value === 'create' && codes.list.some((item) => item.category === form.category
      && Number(item.grams) === Number(form.grams) && item.customerType === form.customerType)
    if (duplicated) { showToast('该分类、克重与客户类型已有价格行，请直接编辑'); return }
    const prefix = { bar: 'SPR-BAR', 'bar-invest': 'SPR-BAR', zodiac: 'SPR-ZODIAC', 'zodiac-festival': 'SPR-ZODIAC', coin: 'SPR-COIN', material: 'SPR-RAW' }[form.category] || 'SPR'
    const id = old ? old.id : `${prefix}-${form.grams}G-${form.customerType}`
    const payload = {
      id,
      name: form.name.trim() || `${categories.value.find((item) => item.code === form.category)?.name || form.category} ${form.grams}克 · ${customerLabel(form.customerType)}`,
      code: id,
      category: form.category,
      grams: Number(form.grams),
      customerType: form.customerType,
      pricingMethod: form.pricingMethod,
      markRate: Number(form.markRate || 0) / 100,
      craftFee: Number(form.craftFee || 0),
      fixedPriceUnit: form.pricingMethod === 'fixed' ? Number(form.fixedPriceUnit) : null,
      minPriceUnit: form.minPriceUnit === '' ? null : Number(form.minPriceUnit),
      status: form.status,
      version: old ? nextVersion(old.version) : 'V1.0',
      effectiveAt: now,
      updatedAt: now,
      operator: '系统管理员',
      remark: form.remark.trim(),
    }
    if (old) {
      await mock.create('salePremiumRuleVersions', { ...old, id: `${old.id}-${old.version}-${Date.now()}`, ruleId: old.id, changeReason: '价格行修改后归档', createdAt: now })
      await mock.update('salePremiumRules', id, payload)
    } else {
      await mock.create('salePremiumRules', { ...payload, createdAt: now })
    }
    if (payload.status === '启用') {
      const count = await recalculateLinked(payload, now)
      showToast(`价格行 ${payload.version} 已生效，已重算 ${count} 个商品售价`)
    } else {
      showToast('价格行已保存为停用状态')
    }
    invalidateCostCache()
    formVisible.value = false
    await listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

/* ---------- 行内调整工费 ---------- */
async function applyRulePatch(row, patch, reason) {
  const now = new Date().toISOString()
  const next = nextVersion(row.version)
  await mock.create('salePremiumRuleVersions', {
    ...row, id: `${row.id}-${row.version}-${Date.now()}`, ruleId: row.id, changeReason: reason, createdAt: now,
  })
  const payload = { ...patch, version: next, effectiveAt: now, updatedAt: now, operator: '系统管理员' }
  await mock.update('salePremiumRules', row.id, payload)
  invalidateCostCache()
  let count = 0
  if (row.status === '启用') count = await recalculateLinked({ ...row, ...payload }, now)
  await listRef.value?.refresh()
  showToast(`已保存 ${next}` + (count ? `，重算 ${count} 个商品售价` : '，价格行停用未重算'))
}

async function saveCraft(row, value) {
  if (!(Number(value) >= 0)) { showToast('工费不能小于 0'); return }
  await applyRulePatch(row, { craftFee: Number(value) }, '列表行内调整工费')
}

/* ---------- 状态开关 ---------- */
const statusVisible = ref(false)
const statusSaving = ref(false)
const statusRows = ref([])
const statusClear = ref(null)
const statusSkuCount = computed(() => statusRows.value.reduce((sum, row) => sum + Number(row.linkedCount || 0), 0))

function requestStatus(row) {
  if (row.status !== '启用') { applyStatus([row], '启用'); return }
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
    invalidateCostCache()
    statusVisible.value = false
    statusRows.value = []
    statusClear.value = null
    clear?.()
    await listRef.value?.refresh()
    showToast(`已${next} ${rows.length} 条价格行` + (next === '启用' ? `，重算 ${skuCount} 个商品售价` : ''))
  } finally {
    statusSaving.value = false
  }
}

/* ---------- 版本记录 ---------- */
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

/* ---------- 批量调价 ---------- */
const BATCH_FIELDS = [
  { key: 'craftFee', label: '工费' },
  { key: 'markRate', label: '加价率' },
  { key: 'fixedPriceUnit', label: '固定单价' },
]
const batchVisible = ref(false)
const batchSaving = ref(false)
const batchTargets = ref([])
const batchClear = ref(null)
const batchForm = reactive({ fields: ['craftFee'], mode: 'rate', value: 0, remark: '' })
const batchValueTip = computed(() => batchForm.mode === 'rate'
  ? '正数上浮、负数下调，以当前值为基数'
  : batchForm.mode === 'amount'
    ? '正数加、负数减'
    : '以输入值统一覆盖所选调整项')
const batchValueUnit = computed(() => (batchForm.mode === 'rate' ? '%' : '元'))

function fieldMeta(row, key) {
  if (key === 'craftFee') return row.pricingMethod === 'fixed' ? null : { label: '工费', value: Number(row.craftFee || 0), unit: '元/克' }
  if (key === 'markRate') return row.pricingMethod === 'fixed' ? null : { label: '加价率', value: Number(((row.markRate || 0) * 100).toFixed(2)), unit: '%' }
  return row.pricingMethod === 'fixed' ? { label: '固定单价', value: Number(row.fixedPriceUnit || 0), unit: '元/克' } : null
}
function round2(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100 }
function nextBatchValue(old) {
  if (batchForm.mode === 'set') return round2(batchForm.value)
  if (batchForm.mode === 'rate') return round2(old * (1 + Number(batchForm.value) / 100))
  return round2(old + Number(batchForm.value))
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
      else if (key === 'markRate' && next > 100) error = '比例超过 100%'
      else if (key === 'fixedPriceUnit' && next <= 0) error = '固定单价必须大于 0'
      items.push({
        key: `${row.id}:${key}`,
        rule: row.name,
        label: meta.label,
        oldText: `${meta.value} ${meta.unit}`,
        newText: error ? '—' : `${next} ${meta.unit}`,
        error,
      })
    }
  }
  return items
})
const batchInvalidCount = computed(() => batchPreview.value.filter((item) => item.error).length)

function openBatch(rows, clear) {
  if (!rows.length) return
  batchTargets.value = [...rows]
  batchClear.value = clear
  Object.assign(batchForm, { fields: ['craftFee'], mode: 'rate', value: 0, remark: '批量调价' })
  batchVisible.value = true
}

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
        if (key === 'craftFee') patch.craftFee = next
        else if (key === 'markRate') patch.markRate = next / 100
        else patch.fixedPriceUnit = next
      }
      const version = nextVersion(row.version)
      await mock.create('salePremiumRuleVersions', {
        ...row, id: `${row.id}-${row.version}-${Date.now()}`, ruleId: row.id, changeReason: batchForm.remark.trim(), createdAt: now,
      })
      const payload = { ...patch, version, effectiveAt: now, updatedAt: now, operator: '系统管理员' }
      await mock.update('salePremiumRules', row.id, payload)
      if (row.status === '启用') await recalculateLinked({ ...row, ...payload }, now)
      done += 1
    }
    invalidateCostCache()
    batchVisible.value = false
    batchClear.value?.()
    batchClear.value = null
    batchTargets.value = []
    await listRef.value?.refresh()
    showToast(`已完成 ${done} 条价格行的批量调价`)
  } catch (error) {
    showToast(error.message || '批量调价失败，请重试')
  } finally {
    batchSaving.value = false
  }
}

onMounted(() => {
  startLiveGold()
  loadGrams()
  loadData()
})
</script>

<style scoped>
.rule-group { display: flex; align-items: center; gap: var(--space-sm); }
.rule-group strong { font-weight: 600; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.rule-info { display: flex; align-items: center; }
.rule-text { display: flex; flex-direction: column; gap: 2px; }
.rule-info strong { font-weight: 500; }
.rule-code { color: var(--text-secondary); font-family: var(--font-mono); font-size: var(--fs-12); }
.price-lines { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
.price-lines strong { font-weight: 600; color: var(--text-main); font-size: var(--fs-14); }
.price-lines strong small { margin-left: 2px; color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.price-lines em { font-style: normal; color: var(--text-muted); }
.price-lines em.is-loss { color: var(--color-danger); }
.price-lines em.is-thin { color: var(--color-warning); }
.price-lines em.is-healthy { color: var(--color-success); }
.history-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.history-head { display: flex; flex-direction: column; gap: var(--space-xs); }
.history-head span { color: var(--text-muted); font-size: var(--fs-12); }
.field-row { display: flex; align-items: center; gap: 6px; }
.field-row > :first-child { flex: 1; min-width: 0; }
.book-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-sm); }
.book-summary > div { display: flex; flex-direction: column; gap: 2px; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); }
.book-summary span { color: var(--text-secondary); font-size: var(--fs-12); }
.book-summary strong { font-size: var(--fs-14); }
.open-note { padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--color-primary-soft); color: var(--text-secondary); font-size: var(--fs-13); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.action-brief { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }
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
.toolbar-tip { color: var(--text-muted); font-size: var(--fs-12); }
.time-stack { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
.is-loss { color: var(--color-danger); font-weight: 600; }
.is-thin { color: var(--color-warning); font-weight: 600; }
.is-healthy { color: var(--color-success); font-weight: 600; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.section-hint { margin-left: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.basis-grid { display: flex; flex-direction: column; gap: var(--space-sm); }
.basis-chip { display: flex; align-items: flex-start; gap: var(--space-sm); padding: 8px var(--space-md); border: 1px solid var(--border-color); border-radius: var(--radius-md); cursor: pointer; transition: border-color .15s, background .15s; }
.basis-chip input { margin-top: 3px; accent-color: var(--color-primary); }
.basis-chip strong { display: block; font-size: var(--fs-13); font-weight: 500; }
.basis-chip small { color: var(--text-muted); font-size: var(--fs-12); }
.basis-chip.active { border-color: var(--color-primary); background: var(--color-primary-soft); }
.preview-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-sm); }
.preview-strip > div { display: flex; flex-direction: column; gap: 2px; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); }
.preview-strip span { color: var(--text-secondary); font-size: var(--fs-12); }
.preview-strip strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.preview-strip small { color: var(--text-muted); font-size: var(--fs-12); }
.preview-strip .is-loss { color: var(--color-danger); }
.preview-strip .is-thin { color: var(--color-warning); }
.preview-strip .is-healthy { color: var(--color-success); }
@media (max-width: 900px) {
  .form-grid { grid-template-columns: 1fr; }
  .book-summary { grid-template-columns: 1fr; }
  .preview-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
