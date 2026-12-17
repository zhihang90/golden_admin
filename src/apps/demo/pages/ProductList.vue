<template>
  <SummaryBar :items="summaryItems" />

  <ListPage
    ref="listRef"
    title="商品管理"
    description="维护投资金商品、克重规格、售价与上下架状态"
    :fields="fields"
    :columns="columns"
    :request="request"
    selectable
    expandable
    @selection-change="selectedRows = $event"
  >
    <template #actions>
      <button v-permission="'product:create'" class="btn btn-primary" @click="openCreate">新增商品</button>
    </template>
    <template #batch="{ clear }">
      <button class="btn btn-sm" @click="batchToggle('上架', clear)">批量上架</button>
      <button class="btn btn-sm" @click="batchToggle('下架', clear)">批量下架</button>
    </template>

    <template #expanded="{ row }">
      <div class="variant-panel">
        <div class="variant-panel-head">
          <strong>规格明细</strong>
          <span class="variant-panel-tip">售价按实时金价与关联的销售定价规则计算</span>
          <button class="btn btn-text" :class="{ 'is-locked': row.approvalState?.key === 'pending' }" @click="openEdit(row)">编辑商品与规格</button>
        </div>
        <div class="variant-grid variant-grid-head">
          <span>克重规格</span>
          <span class="v-right">售价（元）</span>
          <span class="v-right">库存</span>
          <span>库存状态</span>
          <span>定价规则</span>
          <span>规格状态</span>
          <span class="v-right">操作</span>
        </div>
        <div v-for="item in sortedVariants(row)" :key="item.id" class="variant-grid">
          <span class="variant-grams">{{ item.grams }}g<small>{{ item.id }}</small></span>
          <span class="v-right">
            <span v-if="row.audience !== 'enterprise'" class="price-text price-line"><em>个人</em>{{ priceText(item, 'individual') }}</span>
            <span v-if="row.audience !== 'individual'" class="price-text price-line"><em>企业</em>{{ priceText(item, 'enterprise') }}</span>
          </span>
          <span class="v-right">
            <strong :class="{ 'text-red': Number(item.stock) === 0, 'text-orange': Number(item.stock) > 0 && Number(item.stock) <= Number(item.threshold) }">{{ item.stock }}</strong>
          </span>
          <span><StatusTag :status="variantStockStatus(item)" :type="variantStockType(item)" /></span>
          <span>{{ ruleMap[item.ruleId]?.name || '未关联规则' }}</span>
          <span><StatusTag :status="item.status" :type="item.status === '上架' ? 'success' : 'gray'" /></span>
          <span class="variant-ops">
            <button class="btn btn-text" :class="{ 'is-locked': row.approvalState?.key === 'pending' }" @click="openStockAdjust(row, item)">调整库存</button>
            <button class="btn btn-text" :class="{ 'is-locked': row.approvalState?.key === 'pending' }" @click="toggleVariantStatus(row, item)">{{ item.status === '上架' ? '下架' : '上架' }}</button>
          </span>
        </div>
      </div>
    </template>

    <template #cell-product="{ row }">
      <div class="product-cell">
        <img class="product-thumb" :src="row.image" :alt="row.name" />
        <div class="product-info">
          <div class="product-name">
            <span>{{ row.name }}</span>
          </div>
          <span class="product-code">{{ row.id }}</span>
        </div>
      </div>
    </template>
    <template #cell-category="{ value }">{{ categoryName(value) }}</template>
    <template #cell-audience="{ value }">
      <span class="tag" :class="value === 'enterprise' ? 'tag-warning' : value === 'individual' ? 'tag-info' : 'tag-gray'">{{ audienceName(value) }}</span>
    </template>
    <template #cell-variantCount="{ row }">
      <button class="btn btn-text" @click="openEdit(row)">{{ row.variantCount }} 个规格</button>
    </template>
    <template #cell-firstPrice="{ row }">
      <div class="price-stack">
        <span v-if="row.audience !== 'enterprise'" class="price-text"><em>个人</em>¥{{ money(variantPrice(firstVariant(row), 'individual')) }}</span>
        <span v-if="row.audience !== 'individual'" class="price-text price-enterprise"><em>企业</em>¥{{ money(variantPrice(firstVariant(row), 'enterprise')) }}</span>
      </div>
    </template>
    <template #cell-totalStock="{ row }">
      <div class="stock-cell">
        <strong>{{ row.totalStock }}</strong>
        <StatusTag :status="row.stockStatus" :type="stockType(row.stockStatus)" />
      </div>
    </template>
    <template #cell-status="{ value }"><StatusTag :status="value" :type="value === '上架' ? 'success' : 'gray'" /></template>
    <template #cell-approvalState="{ row }">
      <span v-if="row.approvalState" class="tag" :class="row.approvalState.className">{{ row.approvalState.label }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button
          v-permission="'product:edit'"
          class="btn btn-text"
          :class="{ 'is-locked': row.approvalState?.key === 'pending' }"
          @click="openEdit(row)"
        >编辑</button>
        <button
          v-permission="'product:edit'"
          class="btn btn-text"
          :class="{ 'is-locked': row.approvalState?.key === 'pending' }"
          @click="toggleStatus(row)"
        >{{ row.status === '上架' ? '下架' : '上架' }}</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增商品' : '编辑商品'"
    width="1120px"
    height="min(calc(100vh - 48px), 820px)"
  >
    <div class="form-stack">
      <div class="form-section-title">基础信息</div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品名称</label>
          <input v-model="form.name" class="form-control" placeholder="请输入商品名称" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品 ID</label>
          <input v-model="form.id" class="form-control" :disabled="formMode === 'edit'" placeholder="字母、数字或短横线" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品分类</label>
          <ProSelect v-model="form.category" class="form-control" @change="onCategoryChange">
            <option value="">请选择分类</option>
            <option v-for="item in categoryOptions" :key="item.code" :value="item.code" :data-depth="item.depth">{{ item.name }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>销售对象</label>
          <RadioGroup v-model="form.audience" :options="audienceOptions" />
          <p class="form-tip">{{ audienceTip }}</p>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">商品状态</label>
          <RadioGroup v-model="form.status" :options="['上架', '下架']" />
        </div>
      </div>
      <div class="form-section-title">图片与详情内容</div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>商品图片</label>
        <div class="uploader">
          <div v-for="(image, index) in form.gallery" :key="`${index}-${image.length}`" class="uploader-item">
            <img :src="image" alt="商品图片" />
            <span v-if="index === 0" class="uploader-cover">主图</span>
            <div class="uploader-ops">
              <button v-if="index > 0" type="button" @click="setCoverImage(index)">设为主图</button>
              <button type="button" @click="removeImage(index)">删除</button>
            </div>
          </div>
          <label class="uploader-add">
            <input type="file" accept="image/*" multiple @change="onPickImages" />
            <span class="uploader-plus">+</span>
            <span>上传图片</span>
          </label>
        </div>
        <p class="form-tip">支持一次上传多张，首图为主图；建议 1:1 比例，单张不超过 5MB。</p>
      </div>
      <div class="detail-content-block">
        <div class="tabs-bar detail-tabs">
          <button
            v-for="tab in detailTabs"
            :key="tab.key"
            class="tabs-item"
            :class="{ active: detailTab === tab.key }"
            type="button"
            @click="detailTab = tab.key"
          >{{ tab.label }}</button>
        </div>
        <RichTextEditor
          :key="detailTab"
          v-model="form[detailTab]"
          :placeholder="activeDetailTab.placeholder"
          min-height="200px"
        />
      </div>
      <div class="section-heading">
        <div>
          <div class="form-section-title">克重规格与价格库存</div>
        </div>
        <button class="btn btn-sm" type="button" @click="addVariant">添加规格</button>
      </div>
      <div class="variant-table">
        <div class="variant-row variant-head">
          <span class="col-tip" data-tip="可售克重取自数据字典，同一商品内的规格克重不能重复">克重（g）<Info class="tip-icon" /></span>
          <span class="col-tip" data-tip="按该规格关联的销售定价规则计算售价，只有启用中的规则可选；鼠标悬浮可查看个人与企业各自的溢价与工费">销售定价规则<Info class="tip-icon" /></span>
          <span class="col-tip align-right" data-tip="按关联规则与实时金价自动计算，个人价与企业价分别核算">售价（元）<Info class="tip-icon" /></span>
          <span class="col-tip" data-tip="该规格当前可售库存，库存为 0 时用户端该规格不可选">库存<Info class="tip-icon" /></span>
          <span class="col-tip" data-tip="库存低于或等于该值时触发低库存预警">预警阈值<Info class="tip-icon" /></span>
          <span class="col-tip align-right" data-tip="下架的规格不在用户端展示，也无法下单">规格状态<Info class="tip-icon" /></span>
          <span></span>
        </div>
        <div v-for="(item, index) in form.variants" :key="item.key || item.id || index" class="variant-row">
          <ProSelect v-model.number="item.grams" class="form-control" placeholder="选择克重">
            <option v-for="option in weightOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </ProSelect>
          <div class="rule-cell">
            <button class="rule-pick" :class="{ 'is-empty': !ruleMap[item.ruleId] }" type="button" @click="openRulePicker(index)">
              <span class="rule-pick-name">{{ ruleMap[item.ruleId]?.name || '请选择规则' }}</span>
              <template v-if="ruleMap[item.ruleId]">
                <span class="rule-pick-meta"><em>个人</em>{{ ruleSummary(ruleMap[item.ruleId]) }}</span>
                <span class="rule-pick-meta"><em>企业</em>{{ enterpriseRuleSummary(ruleMap[item.ruleId]) }}</span>
              </template>
            </button>
          </div>
          <div class="variant-price">
            <span v-if="form.audience !== 'enterprise'" class="variant-price-line"><em>个人</em>¥{{ money(variantPrice(item, 'individual')) }}</span>
            <span v-if="form.audience !== 'individual'" class="variant-price-line"><em>企业</em>¥{{ money(variantPrice(item, 'enterprise')) }}</span>
          </div>
          <input v-model.number="item.stock" class="form-control" type="number" min="0" step="1" placeholder="库存" />
          <input v-model.number="item.threshold" class="form-control" type="number" min="0" step="1" placeholder="阈值" />
          <button
            class="variant-switch"
            :class="{ 'is-on': item.status === '上架' }"
            type="button"
            role="switch"
            :aria-checked="item.status === '上架'"
            @click="item.status = item.status === '上架' ? '下架' : '上架'"
          >
            <span class="variant-switch-track"></span>
            <span>{{ item.status === '上架' ? '上架' : '下架' }}</span>
          </button>
          <button class="btn btn-text danger" type="button" :disabled="form.variants.length === 1" @click="form.variants.splice(index, 1)">移除</button>
        </div>
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn" type="button" :disabled="saving" @click="saveDraft">保存草稿</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitApproval">{{ saving ? '提交中…' : '提交审核' }}</button>
    </template>
  </ProModal>

  <ProModal
    v-model:visible="rulePickerVisible"
    height="min(calc(100vh - 48px), 760px)"
    title="选择销售定价规则"
    width="880px"
    confirm-text="使用该规则"
    @confirm="confirmRulePick"
  >
    <div class="rule-picker">
      <p class="form-tip">{{ rulePickerTip }}</p>
      <div class="rule-picker-list">
        <div class="rule-picker-head">
          <span>规则</span><span>个人用户价格</span><span>企业用户价格</span><span>规则状态</span>
        </div>
        <button
          v-for="rule in rulePickerRules"
          :key="rule.id"
          class="rule-picker-row"
          :class="{ active: rulePickerId === rule.id, disabled: rule.status !== '启用' }"
          type="button"
          :disabled="rule.status !== '启用'"
          @click="rulePickerId = rule.id"
        >
          <span class="rule-info">
            <strong>{{ rule.name }}</strong>
            <small>{{ rule.code }} · {{ rule.version }} · {{ rule.remark }}</small>
          </span>
          <span class="rule-price">
            <span>溢价：{{ premiumText(rule) }}</span>
            <span>工费：¥{{ money(rule.craftFee) }}/克</span>
          </span>
          <span class="rule-price">
            <span>溢价：{{ enterprisePremiumText(rule) }}</span>
            <span>工费：{{ rule.enterprisePrice ? `¥${money(rule.enterprisePrice.craftFee)}/克` : '同个人价' }}</span>
          </span>
          <span><StatusTag :status="rule.status" :type="rule.status === '启用' ? 'success' : 'gray'" /></span>
        </button>
        <div v-if="!rulePickerRules.length" class="empty-line">该分类下暂无可选规则</div>
      </div>
    </div>
  </ProModal>

  <ProModal v-model:visible="stockVisible" title="调整规格库存" :confirm-loading="stockSaving" confirm-text="确认调整" @confirm="saveStockAdjust">
    <div v-if="stockTarget" class="form-stack">
      <div class="stock-target">
        <div>
          <strong>{{ stockTarget.row.name }}</strong>
          <span>{{ stockTarget.variant.grams }}g · {{ stockTarget.variant.id }}</span>
        </div>
        <div class="stock-current"><span>当前库存</span><strong>{{ stockTarget.variant.stock }}</strong></div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>调整方式</label>
          <ProSelect v-model="stockForm.type" class="form-control">
            <option value="采购入库">采购入库</option>
            <option value="人工出库">人工出库</option>
            <option value="盘点调整">盘点调整</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>{{ stockForm.type === '盘点调整' ? '盘点后库存' : '调整数量' }}</label>
          <input v-model.number="stockForm.quantity" type="number" min="0" step="1" class="form-control" />
        </div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>调整原因</label>
        <textarea v-model="stockForm.reason" class="form-control" placeholder="请填写补货、出库或盘点原因"></textarea>
      </div>
      <div class="stock-preview">
        <span>调整后库存</span><strong :class="{ 'text-red': stockResult <= stockTarget.variant.threshold }">{{ stockResult }}</strong>
        <span v-if="stockResult <= stockTarget.variant.threshold" class="tag tag-warning">将触发低库存预警</span>
      </div>
      <p v-if="stockError" class="form-error">{{ stockError }}</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, defineAsyncComponent, onActivated, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { Info } from 'lucide-vue-next'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, summarizeProduct, PRODUCT_CATEGORY_NAMES, PRODUCT_AUDIENCE_NAMES } from '../mock.js'
import { linkedPrice, liveGold } from '../liveGold.js'
import { categoryScope, categorySelectOptions } from '../categoryTree.js'
import {
  approvalById,
  draftForProduct,
  loadApprovals,
  pendingApprovalForProduct,
  productApprovalState,
  saveProductDraft,
  submitProductApproval,
} from '../approval-store.js'

const route = useRoute()
const router = useRouter()
const auth = useAuth()

const RichTextEditor = defineAsyncComponent(() => import('../../../framework/components/RichTextEditor.vue'))

const detailTabs = [
  { key: 'intro', label: '产品介绍', placeholder: '请输入产品介绍，支持小标题、列表、加粗、表格与图片' },
  { key: 'scenes', label: '场景展示', placeholder: '请输入适用场景，支持小标题、列表、加粗、表格与图片' },
  { key: 'priceDesc', label: '价格说明', placeholder: '请输入价格说明，支持小标题、列表、加粗、表格与图片' },
]
const detailTab = ref('intro')
const activeDetailTab = computed(() => detailTabs.find((item) => item.key === detailTab.value) || detailTabs[0])

const listRef = ref(null)
const categoryOptions = ref([])
const categoryList = ref([])
const ruleOptions = ref([])
const weightOptions = ref([])
const selectedRows = ref([])
const summary = reactive({ total: 0, onShelf: 0, lowStock: 0, stock: 0 })

const summaryItems = computed(() => [
  { label: '商品总数', value: summary.total, tip: '全部投资金商品' },
  { label: '在售商品', value: summary.onShelf, tip: '用户端当前可见' },
  { label: '库存预警', value: summary.lowStock, tip: '低库存或售罄商品', tone: 'warning' },
  { label: '总库存', value: summary.stock, tip: '全部规格库存合计' },
])

const fields = computed(() => [
  { key: 'kwName', label: '商品名称', placeholder: '请输入商品名称' },
  { key: 'kwProductNo', label: '商品编号', placeholder: '请输入商品编号' },
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'audience', label: '销售对象', type: 'select', options: [{ label: '个人与企业', value: 'all' }, { label: '仅个人', value: 'individual' }, { label: '仅企业', value: 'enterprise' }] },
  { key: 'status', label: '上下架', type: 'select', options: [{ label: '上架', value: '上架' }, { label: '下架', value: '下架' }] },
  { key: 'stockStatus', label: '库存状态', type: 'select', options: ['有库存', '低库存', '售罄'].map((value) => ({ label: value, value })) },
  { key: 'minPrice', label: '最低售价', type: 'number', placeholder: '不限' },
  { key: 'maxPrice', label: '最高售价', type: 'number', placeholder: '不限' },
])

const columns = [
  { key: 'product', label: '商品信息', minWidth: 260 },
  { key: 'category', label: '分类', width: 100 },
  { key: 'audience', label: '销售对象', width: 100 },
  { key: 'variantCount', label: '规格', width: 100 },
  { key: 'firstPrice', label: '首档售价', align: 'right' },
  { key: 'totalStock', label: '总库存', width: 130 },
  { key: 'status', label: '商品状态', width: 80 },
  { key: 'approvalState', label: '审批状态', width: 110 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 130, align: 'right' },
]

async function request(params) {
  await loadApprovals()
  const { page = 1, pageSize = 10, minPrice, maxPrice, kwName = '', kwProductNo = '', category = '', ...rest } = params
  const result = await mock.query('products', { ...rest, page: 1, pageSize: 1000 })
  const lower = (value) => String(value ?? '').toLowerCase()
  // 选中一级分类时连同二级分类下的商品一起命中，选中二级分类时只命中该分类
  const scope = category ? categoryScope(categoryList.value, category) : null
  const filtered = result.list.filter((item) => {
    if (scope && !scope.has(String(item.category)) && !scope.has(String(item.subCategory))) return false
    if (kwName && !lower(item.name).includes(lower(kwName))) return false
    if (kwProductNo && !lower(item.id).includes(lower(kwProductNo))) return false
    const price = displayPrice(item)
    if (minPrice !== '' && minPrice !== undefined && price < Number(minPrice)) return false
    if (maxPrice !== '' && maxPrice !== undefined && price > Number(maxPrice)) return false
    return true
  })
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + pageSize).map((item) => ({
    ...item,
    approvalState: productApprovalState(item.id),
  }))
  return { list, total: filtered.length }
}

function guardLocked(row) {
  if (!pendingApprovalForProduct(row.id)) return false
  showToast('该商品正在风控审核中，暂不可操作')
  return true
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const ruleMap = computed(() => Object.fromEntries(ruleOptions.value.map((item) => [item.id, item])))
function variantPrice(item, audience = 'individual') {
  const price = linkedPrice(ruleMap.value[item?.ruleId], item?.grams, liveGold.price, audience)
  return price === null ? '' : price
}
function firstVariant(row) {
  return row.variants?.[0]
}
function displayPrice(row) {
  const first = firstVariant(row)
  const audience = row.audience === 'enterprise' ? 'enterprise' : 'individual'
  const price = first ? variantPrice(first, audience) : ''
  return price === '' ? row.firstPrice : price
}
function sortedVariants(row) {
  return [...(row.variants || [])].sort((a, b) => Number(a.grams) - Number(b.grams))
}
function priceText(item) {
  const price = variantPrice(item)
  return price === '' ? '—' : `¥${money(price)}`
}
function variantStockStatus(item) {
  return Number(item.stock) === 0 ? '售罄' : Number(item.stock) <= Number(item.threshold) ? '低库存' : '有库存'
}
function variantStockType(item) {
  const status = variantStockStatus(item)
  return status === '售罄' ? 'danger' : status === '低库存' ? 'warning' : 'success'
}
async function loadRules() {
  const result = await mock.query('salePremiumRules', { page: 1, pageSize: 100 })
  ruleOptions.value = result.list
  listRef.value?.refresh()
}

const form = reactive({ id: '', name: '', category: '', audience: 'all', intro: '', scenes: '', priceDesc: '', gallery: [], status: '下架', variants: [] })

function categoryName(value) { return PRODUCT_CATEGORY_NAMES[value] || categoryOptions.value.find((item) => item.code === value)?.name || value || '-' }
function audienceName(value) { return PRODUCT_AUDIENCE_NAMES[value] || value || '-' }
function stockType(value) { return value === '有库存' ? 'success' : value === '低库存' ? 'warning' : 'danger' }
const audienceOptions = [
  { value: 'all', label: '个人与企业' },
  { value: 'individual', label: '仅个人' },
  { value: 'enterprise', label: '仅企业' },
]
const audienceTip = computed(() => {
  if (form.audience === 'enterprise') return '仅企业用户可见与购买，按规则中的企业价成交'
  if (form.audience === 'individual') return '仅个人用户可见与购买，按个人价成交'
  return '个人与企业用户均可购买，各自按对应价格成交'
})

async function loadOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 100, sorter: { field: 'sort', order: 'asc' } })
  categoryList.value = result.list
  categoryOptions.value = categorySelectOptions(result.list.filter((item) => item.status === '启用'))
}

/** 可售克重取自数据字典「可售克重」（dict.weight），停用的字典项不参与选择 */
async function loadWeights() {
  const result = await mock.query('dictionaries', { page: 1, pageSize: 100 })
  const dict = result.list.find((item) => item.code === 'dict.weight' && item.status === '启用')
  weightOptions.value = (dict?.items || [])
    .filter((item) => item.status === '启用')
    .sort((a, b) => Number(a.sort) - Number(b.sort))
    .map((item) => ({ value: Number(item.value), label: item.label }))
}

async function loadSummary() {
  const result = await mock.query('products', { page: 1, pageSize: 1000 })
  summary.total = result.total
  summary.onShelf = result.list.filter((item) => item.status === '上架').length
  summary.lowStock = result.list.filter((item) => item.stockStatus !== '有库存').length
  summary.stock = result.list.reduce((sum, item) => sum + item.totalStock, 0)
}

function rulesFor(category) { return ruleOptions.value.filter((item) => item.category === category) }
function defaultRuleId(category) { return rulesFor(category).find((item) => item.status === '启用')?.id || '' }
function percent(value) { return Number((Number(value || 0) * 100).toFixed(2)) }
function premiumText(rule) {
  return rule?.premiumType === 'amount' ? `+¥${money(rule.premiumAmount)}/克` : `+${percent(rule?.premiumRate)}%`
}
function enterprisePremiumText(rule) {
  const config = rule?.enterprisePrice
  if (!config) return '同个人价'
  return config.premiumType === 'amount' ? `+¥${money(config.premiumAmount)}/克` : `+${percent(config.premiumRate)}%`
}
function ruleSummary(rule) {
  if (!rule) return ''
  return `溢价 ${premiumText(rule)} · 工费 ¥${money(rule.craftFee)}/克`
}
function enterpriseRuleSummary(rule) {
  if (!rule) return ''
  const config = rule.enterprisePrice
  if (!config) return `溢价 ${premiumText(rule)} · 工费 ¥${money(rule.craftFee)}/克（同个人价）`
  return `溢价 ${enterprisePremiumText(rule)} · 工费 ¥${money(config.craftFee)}/克`
}

const rulePickerVisible = ref(false)
const rulePickerIndex = ref(-1)
const rulePickerId = ref('')
const rulePickerRules = computed(() => rulesFor(form.category))
const rulePickerTip = computed(() => (form.category
  ? `当前分类「${categoryName(form.category)}」共 ${rulePickerRules.value.length} 条规则，仅启用中的规则可选；选定后按该规则的溢价与工费计算该规格售价。`
  : '请先在基础信息中选择商品分类，再选择对应的销售定价规则'))

function openRulePicker(index) {
  rulePickerIndex.value = index
  rulePickerId.value = form.variants[index]?.ruleId || defaultRuleId(form.category)
  rulePickerVisible.value = true
}
function confirmRulePick() {
  const variant = form.variants[rulePickerIndex.value]
  if (!variant || !rulePickerId.value) return
  variant.ruleId = rulePickerId.value
  rulePickerVisible.value = false
}

function resetForm(row = null) {
  const category = row?.category || ''
  Object.assign(form, {
    id: row?.id || `AU${String(Date.now()).slice(-8)}`,
    name: row?.name || '',
    category,
    audience: row?.audience || 'all',
    intro: row?.intro || '',
    scenes: row?.scenes || '',
    priceDesc: row?.priceDesc || '',
    gallery: row?.gallery?.length ? [...row.gallery] : (row?.image ? [row.image] : []),
    status: row?.status || '下架',
    variants: (row?.variants || [{ grams: '', price: 0, stock: 0, threshold: 5, status: '上架' }]).map((item) => ({
      ...item,
      key: item.id || `new-${Math.random()}`,
      ruleId: rulesFor(category).some((rule) => rule.id === item.ruleId) ? item.ruleId : defaultRuleId(category),
    })),
  })
  detailTab.value = 'intro'
}

function onCategoryChange() {
  const valid = new Set(rulesFor(form.category).map((item) => item.id))
  form.variants.forEach((item) => { if (!valid.has(item.ruleId)) item.ruleId = defaultRuleId(form.category) })
}
function openCreate() { formMode.value = 'create'; resetForm(); formVisible.value = true }
function openEdit(row) {
  if (guardLocked(row)) return
  const draft = draftForProduct(row.id)
  formMode.value = 'edit'
  if (draft?.snapshot?.after) resetForm({ ...draft.snapshot.after.product, variants: draft.snapshot.after.variants })
  else resetForm(row)
  formVisible.value = true
}
function addVariant() { form.variants.push({ key: `new-${Date.now()}`, grams: '', price: null, stock: 0, threshold: 5, status: '上架', ruleId: defaultRuleId(form.category) }) }
function setCoverImage(index) {
  const [image] = form.gallery.splice(index, 1)
  form.gallery.unshift(image)
}
function removeImage(index) { form.gallery.splice(index, 1) }
const MAX_IMAGE_SIDE = 900
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
function compressImage(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}
async function onPickImages(event) {
  const files = [...event.target.files]
  event.target.value = ''
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    if (file.size > 5 * 1024 * 1024) { showToast(`${file.name} 超过 5MB，已跳过`); continue }
    form.gallery.push(await compressImage(await readFileAsDataUrl(file)))
  }
}

function validate() {
  if (!form.name.trim() || !form.id.trim() || !form.category || !form.audience || !form.gallery.length) { showToast('请完整填写商品名称、ID、分类、销售对象并上传商品图片'); return false }
  if (!form.variants.length) { showToast('请至少保留一个商品规格'); return false }
  const weights = new Set()
  for (const item of form.variants) {
    const rule = ruleMap.value[item.ruleId]
    if (!rule || rule.status !== '启用' || rule.category !== form.category) { showToast('每个规格只能关联该商品分类下启用中的销售定价规则'); return false }
    if (!(Number(item.grams) > 0)) { showToast('请为每个规格选择克重'); return false }
    if (!Number.isInteger(Number(item.stock)) || Number(item.stock) < 0) {
      showToast('请检查规格库存，库存须为非负整数')
      return false
    }
    if (weights.has(Number(item.grams))) { showToast('同一商品的规格克重不能重复'); return false }
    weights.add(Number(item.grams))
  }
  return true
}

function snapshotBefore(row) {
  if (!row) return null
  const product = { ...row }
  delete product.variants
  return { product, variants: (row.variants || []).map((item) => ({ ...item })) }
}

function buildSnapshotPayload(oldProduct) {
  const now = new Date().toISOString()
  const variants = form.variants.map((item) => ({
    id: `${form.id.trim()}:${Number(item.grams)}g`,
    label: `${Number(item.grams)}g`,
    grams: Number(item.grams),
    price: Number(variantPrice(item)),
    stock: Number(item.stock),
    threshold: Number(item.threshold || 0),
    status: item.status,
    ruleId: item.ruleId,
  }))
  const payload = summarizeProduct({
    id: form.id.trim(), name: form.name.trim(), category: form.category, audience: form.audience,
    intro: form.intro.trim(), scenes: form.scenes.trim(), priceDesc: form.priceDesc.trim(),
    image: form.gallery[0], gallery: [...form.gallery],
    status: form.status, stockLowThreshold: Math.min(...variants.map((item) => item.threshold)), sold: oldProduct?.sold || 0,
    createdAt: oldProduct?.createdAt || now, updatedAt: now,
  }, variants)
  return { product: payload, variants }
}

async function saveDraft() {
  if (!validate()) return
  saving.value = true
  try {
    const existing = formMode.value === 'edit' ? await mock.get('products', form.id).catch(() => null) : null
    const { product, variants } = buildSnapshotPayload(existing)
    await saveProductDraft({ action: formMode.value, product, variants, before: existing ? snapshotBefore(existing) : null })
    formVisible.value = false
    showToast('草稿已保存，仅本人可见')
    listRef.value?.refresh()
    loadSummary()
  } finally {
    saving.value = false
  }
}

async function submitApproval() {
  if (!validate()) return
  if (formMode.value === 'edit' && pendingApprovalForProduct(form.id)) {
    showToast('该商品正在风控审核中，请勿重复提交')
    return
  }
  saving.value = true
  try {
    const existing = formMode.value === 'edit' ? await mock.get('products', form.id).catch(() => null) : null
    const { product, variants } = buildSnapshotPayload(existing)
    await submitProductApproval({ action: formMode.value, product, variants, before: existing ? snapshotBefore(existing) : null })
    formVisible.value = false
    showToast('已提交风控审核，审核通过后正式生效')
    listRef.value?.refresh()
    loadSummary()
  } finally {
    saving.value = false
  }
}

async function submitShelfApproval(row) {
  const existing = await mock.get('products', row.id)
  const product = { ...existing, status: '上架' }
  delete product.variants
  const variants = (existing.variants || []).map((item) => ({ ...item }))
  await submitProductApproval({ action: 'shelf', product, variants, before: snapshotBefore(existing) })
}

async function toggleStatus(row) {
  if (guardLocked(row)) return
  if (row.status === '下架') {
    await submitShelfApproval(row)
    showToast('已提交上架审批，待风控审核')
    listRef.value?.refresh()
    loadSummary()
    return
  }
  await mock.update('products', row.id, { status: '下架', updatedAt: new Date().toISOString() })
  showToast('商品已下架')
  listRef.value?.refresh()
  loadSummary()
}

async function batchToggle(status, clear) {
  if (!selectedRows.value.length) return
  const selected = selectedRows.value
  if (selected.some((row) => pendingApprovalForProduct(row.id))) {
    showToast('所选商品中有正在风控审核中的商品，请取消选择后再操作')
    return
  }
  if (status === '上架') {
    const targets = selected.filter((row) => row.status !== '上架')
    if (!targets.length) { showToast('所选商品均已是上架状态'); return }
    for (const row of targets) await submitShelfApproval(row)
    showToast(`已提交 ${targets.length} 个商品上架审批，待风控审核`)
    clear()
    listRef.value?.refresh()
    loadSummary()
    return
  }
  const now = new Date().toISOString()
  await Promise.all(selected.map((row) => mock.update('products', row.id, { status, updatedAt: now })))
  showToast(`已批量下架 ${selected.length} 个商品`)
  clear()
  listRef.value?.refresh()
  loadSummary()
}

const stockVisible = ref(false)
const stockSaving = ref(false)
const stockError = ref('')
const stockTarget = ref(null)
const stockForm = reactive({ type: '采购入库', quantity: 0, reason: '' })
const stockResult = computed(() => {
  if (!stockTarget.value) return 0
  const quantity = Number(stockForm.quantity || 0)
  if (stockForm.type === '盘点调整') return quantity
  return Number(stockTarget.value.variant.stock) + (stockForm.type === '采购入库' ? quantity : -quantity)
})

function openStockAdjust(row, variant) {
  if (guardLocked(row)) return
  stockTarget.value = { row, variant }
  Object.assign(stockForm, { type: '采购入库', quantity: 0, reason: '' })
  stockError.value = ''
  stockVisible.value = true
}

async function saveStockAdjust() {
  stockError.value = ''
  const quantity = Number(stockForm.quantity)
  if (!Number.isInteger(quantity) || quantity < 0 || (stockForm.type !== '盘点调整' && quantity === 0)) {
    stockError.value = '请输入有效的非负整数数量，出入库数量须大于 0'
    return
  }
  if (stockResult.value < 0) { stockError.value = '调整后库存不能小于 0'; return }
  if (!stockForm.reason.trim()) { stockError.value = '请填写库存调整原因'; return }
  stockSaving.value = true
  try {
    const now = new Date().toISOString()
    const { row, variant } = stockTarget.value
    const product = await mock.get('products', row.id)
    const variants = product.variants.map((item) => (item.id === variant.id ? { ...item, stock: stockResult.value } : item))
    await Promise.all([
      mock.update('productVariants', variant.id, { stock: stockResult.value, updatedAt: now }),
      mock.update('products', product.id, summarizeProduct({ ...product, updatedAt: now }, variants)),
      mock.create('stockRecords', {
        id: `STK${Date.now()}`,
        variantId: variant.id,
        productName: row.name,
        variantLabel: `${variant.grams}g`,
        changeType: stockForm.type,
        beforeStock: variant.stock,
        changeQuantity: stockResult.value - Number(variant.stock),
        afterStock: stockResult.value,
        reason: stockForm.reason.trim(),
        operator: '系统管理员',
        createdAt: now,
      }),
    ])
    stockVisible.value = false
    showToast(`库存已调整：${variant.stock} → ${stockResult.value}`)
    listRef.value?.refresh()
    loadSummary()
  } finally {
    stockSaving.value = false
  }
}

async function toggleVariantStatus(row, variant) {
  if (guardLocked(row)) return
  const next = variant.status === '上架' ? '下架' : '上架'
  const now = new Date().toISOString()
  const product = await mock.get('products', row.id)
  const variants = product.variants.map((item) => (item.id === variant.id ? { ...item, status: next } : item))
  await Promise.all([
    mock.update('productVariants', variant.id, { status: next, updatedAt: now }),
    mock.update('products', product.id, summarizeProduct({ ...product, updatedAt: now }, variants)),
  ])
  showToast(`规格 ${variant.grams}g 已${next}`)
  listRef.value?.refresh()
  loadSummary()
}

async function handleDraftQuery() {
  const draftId = route.query?.draftId
  if (!draftId) return
  await loadApprovals()
  if (!ruleOptions.value.length) await loadRules()
  const draft = approvalById(String(draftId))
  if (draft && draft.status === '草稿' && draft.snapshot?.after) {
    formMode.value = draft.action === 'create' ? 'create' : 'edit'
    resetForm({ ...draft.snapshot.after.product, variants: draft.snapshot.after.variants })
    formVisible.value = true
  } else {
    showToast('该草稿已提交或不存在')
  }
  router.replace({ path: route.path })
}

let firstActivation = true
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  loadApprovals(true).then(() => listRef.value?.refresh()).catch(() => {})
  loadSummary()
  loadRules()
  loadWeights()
  if (route.query?.draftId) handleDraftQuery()
})
onMounted(async () => {
  loadOptions()
  loadSummary()
  loadWeights()
  await loadRules()
  if (route.query?.draftId) handleDraftQuery()
})
watch(() => auth.state.role, () => {
  loadApprovals(true).then(() => listRef.value?.refresh()).catch(() => {})
})
</script>

<style scoped>
.product-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.product-thumb { width: 48px; height: 48px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.product-info { min-width: 0; }
.product-name { display: flex; align-items: center; gap: var(--space-sm); font-weight: 500; }
.product-code { display: block; margin-top: var(--space-xs); color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.price-text { color: var(--color-danger); font-weight: 600; font-variant-numeric: tabular-nums; }
.price-stack { display: flex; flex-direction: column; gap: 2px; align-items: flex-end; white-space: nowrap; }
.price-stack .price-text { display: inline-flex; align-items: baseline; gap: 4px; font-size: var(--fs-13); }
.price-text em { font-style: normal; color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.price-enterprise { color: var(--color-primary); }
.price-line { display: block; line-height: 1.5; }
.variant-price { display: flex; flex-direction: column; gap: 2px; align-items: flex-end; font-variant-numeric: tabular-nums; }
.variant-price-line { display: inline-flex; align-items: baseline; gap: 4px; color: var(--color-danger); font-size: var(--fs-13); font-weight: 600; white-space: nowrap; }
.variant-price-line em { color: var(--text-muted); font-size: var(--fs-12); font-style: normal; font-weight: 400; }
.variant-switch { display: inline-flex; align-items: center; gap: 6px; padding: 0; border: none; background: none; color: var(--text-muted); font-family: inherit; font-size: var(--fs-12); cursor: pointer; }
.variant-switch-track { position: relative; width: 34px; height: 18px; border-radius: var(--radius-full); background: var(--border-color); transition: background 0.18s; }
.variant-switch-track::after { content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.25); transition: transform 0.18s; }
.variant-switch.is-on { color: var(--color-primary); }
.variant-switch.is-on .variant-switch-track { background: var(--color-primary); }
.variant-switch.is-on .variant-switch-track::after { transform: translateX(16px); }
.rule-cell { min-width: 0; }
.rule-pick { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: 4px 10px; border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-card); text-align: left; cursor: pointer; transition: border-color 0.15s; }
.rule-pick:hover { border-color: var(--color-primary); }
.rule-pick-name { overflow: hidden; color: var(--text-main); font-family: inherit; font-size: var(--fs-13); text-overflow: ellipsis; white-space: nowrap; }
.rule-pick-meta { overflow: hidden; color: var(--text-muted); font-size: var(--fs-12); text-overflow: ellipsis; white-space: nowrap; }
.rule-pick-meta em { margin-right: 4px; color: var(--text-secondary); font-style: normal; }
.rule-pick.is-empty .rule-pick-name { color: var(--text-disabled); }
.rule-picker { display: flex; flex-direction: column; gap: var(--space-md); }
.rule-picker-list { max-height: 460px; overflow-y: auto; border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.rule-picker-head, .rule-picker-row { display: grid; grid-template-columns: minmax(0, 1fr) 170px 170px 76px; align-items: center; gap: var(--space-md); padding: 10px var(--space-lg); }
.rule-picker-head { position: sticky; top: 0; z-index: 1; background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.rule-picker-row { width: 100%; border: none; border-top: 1px solid var(--border-lighter); background: transparent; font-family: inherit; text-align: left; cursor: pointer; }
.rule-picker-row:hover:not(.disabled) { background: var(--bg-hover); }
.rule-picker-row.active { background: var(--color-primary-soft); }
.rule-picker-row.disabled { cursor: not-allowed; opacity: 0.6; }
.rule-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.rule-info strong { font-size: var(--fs-13); font-weight: 600; }
.rule-info small { overflow: hidden; color: var(--text-muted); font-size: var(--fs-12); text-overflow: ellipsis; white-space: nowrap; }
.rule-price { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
.stock-cell { display: flex; align-items: center; gap: var(--space-sm); }
.uploader { display: flex; flex-wrap: wrap; gap: var(--space-md); }
.uploader-item { position: relative; flex: 0 0 96px; width: 96px; height: 96px; border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; background: var(--bg-muted); }
.uploader-item img { width: 100%; height: 100%; object-fit: cover; }
.uploader-cover { position: absolute; top: 4px; left: 4px; padding: 1px 6px; border-radius: 4px; background: rgba(0, 0, 0, 0.6); color: #fff; font-size: var(--fs-12); }
.uploader-ops { position: absolute; inset: auto 0 0; display: flex; justify-content: space-between; gap: var(--space-xs); padding: 4px 6px; background: rgba(0, 0, 0, 0.6); opacity: 0; transition: opacity 0.15s; }
.uploader-item:hover .uploader-ops { opacity: 1; }
.uploader-ops button { padding: 0; border: none; background: none; color: #fff; font-size: var(--fs-12); cursor: pointer; }
.uploader-ops button:hover { text-decoration: underline; }
.uploader-add { display: flex; flex: 0 0 96px; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 96px; height: 96px; border: 1px dashed var(--border-color); border-radius: var(--radius-md); color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; transition: border-color 0.15s, color 0.15s; }
.uploader-add:hover { border-color: var(--color-primary); color: var(--color-primary); }
.uploader-add input { display: none; }
.uploader-plus { font-size: 22px; line-height: 1; }
.detail-content-block { display: flex; flex-direction: column; gap: var(--space-md); }
.detail-content-block .tabs-bar { margin-bottom: 0; }
.section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); }
.section-heading .form-section-title { margin-bottom: var(--space-xs); }
.variant-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.variant-head .col-tip { position: relative; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
.variant-head .tip-icon { width: 12px; height: 12px; flex: none; color: var(--text-muted); }
.variant-head .col-tip::after {
  content: attr(data-tip);
  position: absolute;
  left: 0;
  top: calc(100% + 10px);
  z-index: 30;
  width: 210px;
  padding: 6px 9px;
  border-radius: var(--radius-sm);
  background: rgba(17, 24, 39, 0.94);
  color: #fff;
  font-size: var(--fs-12);
  font-weight: 400;
  line-height: 1.5;
  text-align: left;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  transform: translateY(-2px);
  transition: opacity 0.15s ease, transform 0.15s ease;
  pointer-events: none;
}
.variant-head .col-tip:hover::after { opacity: 1; visibility: visible; transform: translateY(0); }
.variant-head .col-tip.align-right::after { left: auto; right: 0; }
.variant-row { display: grid; grid-template-columns: 120px minmax(240px, 340px) 150px 84px 84px 112px minmax(48px, 1fr); gap: var(--space-sm); align-items: center; min-width: 780px; padding: var(--space-sm) var(--space-md); border-bottom: 1px solid var(--border-lighter); }
.variant-row > .btn.danger { justify-self: end; }
.variant-row:last-child { border-bottom: none; }
.variant-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.form-error { padding: var(--space-md); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); }
.cell-actions .btn-text.is-locked,
.variant-ops .btn-text.is-locked,
.variant-panel-head .btn-text.is-locked { color: var(--text-disabled); }
.variant-panel { padding: var(--space-md) var(--space-lg); }
.variant-panel-head { display: flex; align-items: center; gap: var(--space-md); padding-bottom: var(--space-md); }
.variant-panel-head .btn-text.is-locked { color: var(--text-disabled); }
.variant-panel-head strong { font-size: var(--fs-13); color: var(--text-main); }
.variant-panel-tip { flex: 1; color: var(--text-muted); font-size: var(--fs-12); }
.variant-grid { display: grid; grid-template-columns: 1.2fr 1fr 0.7fr 0.9fr 1.3fr 0.8fr 1.1fr; gap: var(--space-md); align-items: center; padding: 9px var(--space-lg); border-bottom: 1px solid var(--border-lighter); background: var(--bg-card); font-size: var(--fs-13); }
.variant-grid:last-child { border-bottom: none; border-radius: 0 0 var(--radius-md) var(--radius-md); }
.variant-grid-head { border-radius: var(--radius-md) var(--radius-md) 0 0; border-bottom: 1px solid var(--border-light); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.v-right { text-align: right; }
.variant-grams { font-family: var(--font-mono); font-weight: 600; }
.variant-grams small { display: block; margin-top: 2px; color: var(--text-muted); font-weight: 400; font-size: var(--fs-12); }
.variant-ops { display: flex; justify-content: flex-end; gap: var(--space-xs); }
.variant-ops .btn-text { padding: 2px 8px; border-radius: var(--radius-md); color: var(--color-primary); }
.variant-ops .btn-text:hover { background: var(--color-primary-soft); }
.stock-target { display: flex; align-items: center; justify-content: space-between; padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.stock-target > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.stock-target span { color: var(--text-muted); font-size: var(--fs-12); }
.stock-current { display: flex; align-items: baseline; gap: var(--space-sm); }
.stock-current strong { font-size: var(--fs-24); }
.stock-preview { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); }
.stock-preview strong { font-size: var(--fs-20); color: var(--text-main); }
</style>
