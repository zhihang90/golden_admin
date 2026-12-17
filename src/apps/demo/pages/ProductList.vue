<template>
  <div class="tabs-bar">
    <button class="tabs-item" :class="{ active: activeTab === 'stock' }" @click="activeTab = 'stock'">商品库存</button>
    <button class="tabs-item" :class="{ active: activeTab === 'records' }" @click="activeTab = 'records'; recordRef?.refresh()">调整记录</button>
  </div>

  <template v-if="activeTab === 'stock'">
    <SummaryBar :items="summaryItems" />

    <ListPage
      ref="listRef"
      title="商品库存"
      description="维护商品资料、克重售价与库存上下架"
      :fields="fields"
      :columns="columns"
      :request="request"
      selectable
      @selection-change="selectedRows = $event"
    >
      <template #actions>
        <button v-permission="'product:create'" class="btn btn-primary" @click="openCreate">新增商品</button>
        <button v-permission="'product:view'" class="btn btn-secondary" @click="openCategoryModal">商品分类</button>
      </template>
      <template #batch="{ clear }">
        <button class="btn btn-sm" @click="batchToggle('已上架', clear)">批量上架</button>
        <button class="btn btn-sm" @click="batchToggle('未上架', clear)">批量下架</button>
      </template>

    <template #cell-product="{ row }">
      <div class="product-cell">
        <img class="product-thumb" :src="row.image" :alt="row.name" />
        <div class="product-info">
          <div class="product-field product-name"><em>商品名称：</em>{{ row.name }}</div>
          <div class="product-field"><em>商品编号：</em>{{ row.id }}</div>
          <div class="product-field"><em>克重规格：</em>{{ row.grams }}g</div>
          <div class="product-field"><em>分类：</em>{{ categoryName(row.category) }}</div>
        </div>
      </div>
    </template>
    <template #cell-audience="{ value }">
      <span class="tag" :class="value === 'enterprise' ? 'tag-warning' : value === 'individual' ? 'tag-info' : 'tag-gray'">{{ audienceName(value) }}</span>
    </template>
    <template #cell-price="{ row }">
      <div class="price-stack">
        <span v-if="row.audience !== 'enterprise'" class="price-text"><em>个人</em>¥{{ money(productPrice(row, 'individual')) }}</span>
        <span v-if="row.audience !== 'individual'" class="price-text price-enterprise"><em>企业</em>¥{{ money(productPrice(row, 'enterprise')) }}</span>
      </div>
    </template>
    <template #cell-stock="{ row }">
      <div class="stock-cell-wrap">
        <div class="stock-field">
          <em>库存数：</em>
          <strong :class="{ 'text-red': Number(row.stock) === 0, 'text-orange': Number(row.stock) > 0 && Number(row.stock) <= Number(row.threshold) }">{{ row.stock }}</strong>
        </div>
        <div class="stock-field">
          <em>库存状态：</em>
          <StatusTag :status="stockStatusOf(row)" :type="stockType(stockStatusOf(row))" />
        </div>
        <div class="stock-field">
          <em>预警阈值：</em>
          <span>{{ row.threshold }}</span>
        </div>
      </div>
    </template>
    <template #cell-status="{ value }"><StatusTag :status="value" :type="value === '已上架' ? 'success' : 'gray'" /></template>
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
          @click="openStockAdjust(row)"
        >调整库存</button>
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
        >{{ row.status === '已上架' ? '下架' : '上架' }}</button>
      </div>
    </template>
    </ListPage>
  </template>

  <ListPage v-else ref="recordRef" title="库存调整记录" description="库存变动只读审计流水" :fields="recordFields" :columns="recordColumns" :request="recordRequest">
    <template #cell-grams="{ value }">{{ value }}g</template>
    <template #cell-changeQuantity="{ value }"><strong :class="value > 0 ? 'text-green' : 'text-red'">{{ value > 0 ? '+' : '' }}{{ value }}</strong></template>
    <template #cell-stockChange="{ row }"><span class="text-muted">{{ row.beforeStock }}</span><span class="change-arrow">→</span><strong>{{ row.afterStock }}</strong></template>
    <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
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
      <div class="form-section-title">规格与价格库存</div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>克重（g）</label>
          <ProSelect v-model.number="form.grams" class="form-control" placeholder="选择克重">
            <option v-for="option in weightOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>销售定价规则</label>
          <div class="rule-cell">
            <button class="rule-pick" :class="{ 'is-empty': !ruleMap[form.ruleId] }" type="button" @click="openRulePicker">
              <span class="rule-pick-name">{{ ruleMap[form.ruleId]?.name || '请选择规则' }}</span>
              <template v-if="ruleMap[form.ruleId]">
                <span class="rule-pick-meta"><em>个人</em>{{ ruleSummary(ruleMap[form.ruleId]) }}</span>
                <span class="rule-pick-meta"><em>企业</em>{{ enterpriseRuleSummary(ruleMap[form.ruleId]) }}</span>
              </template>
            </button>
          </div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">售价（元）</label>
          <div class="variant-price">
            <span v-if="form.audience !== 'enterprise'" class="variant-price-line"><em>个人</em>¥{{ money(productPrice(form, 'individual')) }}</span>
            <span v-if="form.audience !== 'individual'" class="variant-price-line"><em>企业</em>¥{{ money(productPrice(form, 'enterprise')) }}</span>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">预警阈值</label>
          <input v-model.number="form.threshold" class="form-control" type="number" min="0" step="1" placeholder="阈值" />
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

  <ProModal
    v-model:visible="stockVisible"
    title="调整商品库存"
    width="560px"
    confirm-text="确认调整"
    :confirm-loading="stockSaving"
    @confirm="saveStockAdjust"
  >
    <div v-if="stockTarget" class="form-stack adjust-form">
      <div class="target-card">
        <div><strong>{{ stockTarget.name }}</strong><span>{{ stockTarget.grams }}g · {{ stockTarget.id }}</span></div>
        <div class="current-stock"><span>当前库存</span><strong>{{ stockTarget.stock }}</strong></div>
      </div>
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
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>调整原因</label>
        <textarea v-model="stockForm.reason" class="form-control" placeholder="请填写补货、出库或盘点原因"></textarea>
      </div>
      <div class="stock-preview">
        <span>调整后库存</span>
        <strong :class="{ 'text-red': stockResult <= stockTarget.threshold }">{{ stockResult }}</strong>
        <span v-if="stockResult <= stockTarget.threshold" class="tag tag-warning">将触发低库存预警</span>
      </div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="categoryVisible"
    title="商品分类管理"
    width="1180px"
    height="min(calc(100vh - 48px), 760px)"
    :show-footer="false"
  >
    <div class="category-modal-body">
      <ListPage
        ref="categoryListRef"
        title="商品分类"
        :fields="categoryFields"
        :columns="categoryColumns"
        :request="categoryRequest"
      >
        <template #actions>
          <button v-permission="'product:create'" class="btn btn-primary" @click="openCategoryCreate()">新增分类</button>
        </template>
        <template #cell-name="{ row }">
          <span class="tree-name" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
            <span v-if="row.level > 1" class="tree-branch"></span>
            <span>{{ row.name }}</span>
          </span>
        </template>
        <template #cell-description="{ value }"><span class="text-muted">{{ value || '-' }}</span></template>
        <template #cell-sort="{ value }"><span class="sort-value">{{ value }}</span></template>
        <template #cell-productCount="{ value }"><span class="tag tag-info">{{ value }} 个商品</span></template>
        <template #cell-status="{ value }"><StatusTag :status="value" /></template>
        <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
        <template #cell-actions="{ row }">
          <div class="cell-actions">
            <button v-permission="'product:create'" class="btn btn-text" @click="openCategoryCreate(row)">新增子项</button>
            <button class="btn btn-text" @click="openCategoryEdit(row)">编辑</button>
            <button class="btn btn-text" @click="toggleCategoryStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
          </div>
        </template>
      </ListPage>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="categoryFormVisible"
    :title="categoryFormMode === 'create' ? '新增分类' : '编辑分类'"
    :confirm-loading="categorySaving"
    @confirm="saveCategory"
  >
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类名称</label><input v-model="categoryForm.name" class="form-control" placeholder="例如：金条" /></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>分类编码</label><input v-model="categoryForm.code" class="form-control" :disabled="categoryFormMode === 'edit'" placeholder="例如：bar" /></div>
      </div>
      <div class="form-item">
        <label class="form-label">上级分类</label>
        <ProSelect v-model="categoryForm.parentId" class="form-control">
          <option :value="0">无（顶级分类）</option>
          <option v-for="item in categoryFormParentOptions" :key="item.id" :value="item.id" :data-depth="item.depth">{{ item.label }}</option>
        </ProSelect>
      </div>
      <div class="form-item"><label class="form-label">分类说明</label><textarea v-model="categoryForm.description" class="form-control" placeholder="说明该分类包含的商品范围"></textarea></div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">展示排序</label><input v-model.number="categoryForm.sort" type="number" min="1" step="1" class="form-control" /></div>
        <div class="form-item"><label class="form-label">分类状态</label><RadioGroup v-model="categoryForm.status" :options="['启用', '停用']" /></div>
      </div>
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
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, paginateRows, PRODUCT_CATEGORY_NAMES, PRODUCT_AUDIENCE_NAMES } from '../mock.js'
import { linkedPrice, liveGold } from '../liveGold.js'
import { categoryScope, categorySelectOptions, orderCategoryTree } from '../categoryTree.js'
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
const recordRef = ref(null)
const activeTab = ref('stock')
const categoryOptions = ref([])
const categoryList = ref([])
const ruleOptions = ref([])
const weightOptions = ref([])
const selectedRows = ref([])
const summary = reactive({ total: 0, onShelf: 0, lowStock: 0, soldOut: 0 })

const summaryItems = computed(() => [
  { label: '商品总数', value: summary.total, tip: '全部投资金商品（一个 SKU 即一个商品）' },
  { label: '在售商品', value: summary.onShelf, tip: '用户端当前可见' },
  { label: '低库存商品', value: summary.lowStock, tip: '库存高于 0 且不高于预警阈值的商品', tone: 'warning' },
  { label: '售罄商品', value: summary.soldOut, tip: '库存为 0，用户端不可购买', tone: 'danger' },
])

const fields = computed(() => [
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'grams', label: '克重规格', type: 'select', options: weightOptions.value.map((item) => ({ label: item.label, value: item.value })) },
  { key: 'kwProductNo', label: '商品编号', placeholder: '请输入商品编号' },
  { key: 'kwName', label: '商品名称', placeholder: '请输入商品名称' },
  { key: 'status', label: '商品状态', type: 'select', options: [{ label: '已上架', value: '已上架' }, { label: '未上架', value: '未上架' }] },
  { key: 'stockStatus', label: '库存状态', type: 'select', options: ['有库存', '低库存', '售罄'].map((value) => ({ label: value, value })) },
  { key: 'audience', label: '销售对象', type: 'select', options: [{ label: '个人与企业', value: 'all' }, { label: '仅个人', value: 'individual' }, { label: '仅企业', value: 'enterprise' }] },
])

const columns = [
  { key: 'product', label: '商品信息', minWidth: 260 },
  { key: 'audience', label: '销售对象', width: 100 },
  { key: 'price', label: '售价', align: 'right' },
  { key: 'stock', label: '库存信息', width: 170 },
  { key: 'status', label: '商品状态', width: 80 },
  { key: 'approvalState', label: '审批状态', width: 110 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 190, align: 'right' },
]

const recordFields = [
  { key: 'kwName2', label: '商品', placeholder: '请输入商品名称' },
  { key: 'kwProductNo2', label: '商品编号', placeholder: '请输入商品编号' },
  { key: 'kwFlowNo', label: '流水号', placeholder: '请输入流水号' },
  { key: 'kwReason', label: '原因', placeholder: '请输入原因关键词' },
  { key: 'changeType', label: '变动类型', type: 'select', options: ['采购入库', '人工出库', '盘点调整', '销售出库', '取消回补'].map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '调整时间', type: 'dateRange' },
]
const recordColumns = [
  { key: 'id', label: '流水号', width: 170 },
  { key: 'productName', label: '商品', minWidth: 210 },
  { key: 'grams', label: '克重', width: 80 },
  { key: 'changeType', label: '变动类型', width: 100 },
  { key: 'changeQuantity', label: '变动数量', width: 100, align: 'right' },
  { key: 'stockChange', label: '变动前后', width: 120 },
  { key: 'reason', label: '原因', minWidth: 220 },
  { key: 'operator', label: '操作人', width: 100 },
  { key: 'createdAt', label: '时间', width: 150 },
]

async function recordRequest(params) {
  const { page = 1, pageSize = 10, kwName2 = '', kwProductNo2 = '', kwFlowNo = '', kwReason = '', ...filters } = params
  const result = await mock.query('stockRecords', { page: 1, pageSize: 10000, ...filters, sorter: { field: 'createdAt', order: 'desc' } })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName2 || lower(row.productName).includes(lower(kwName2))) &&
    (!kwProductNo2 || lower(row.productId).includes(lower(kwProductNo2))) &&
    (!kwFlowNo || lower(row.id).includes(lower(kwFlowNo))) &&
    (!kwReason || lower(row.reason).includes(lower(kwReason)))
  )
  return paginateRows(rows, page, pageSize)
}

async function request(params) {
  await loadApprovals()
  const { page = 1, pageSize = 10, kwName = '', kwProductNo = '', category = '', stockStatus = '', ...rest } = params
  const result = await mock.query('products', { ...rest, page: 1, pageSize: 1000 })
  const lower = (value) => String(value ?? '').toLowerCase()
  // 选中一级分类时连同二级分类下的商品一起命中，选中二级分类时只命中该分类
  const scope = category ? categoryScope(categoryList.value, category) : null
  const filtered = result.list.filter((item) => {
    if (scope && !scope.has(String(item.category)) && !scope.has(String(item.subCategory))) return false
    if (kwName && !lower(item.name).includes(lower(kwName))) return false
    if (kwProductNo && !lower(item.id).includes(lower(kwProductNo))) return false
    if (stockStatus && stockStatusOf(item) !== stockStatus) return false
    return true
  })
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + pageSize).map((item) => ({
    ...item,
    stockStatus: stockStatusOf(item),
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
function productPrice(product, audience = 'individual') {
  const price = linkedPrice(ruleMap.value[product?.ruleId], product?.grams, liveGold.price, audience)
  return price === null ? Number(product?.price || 0) : price
}
function stockStatusOf(item) {
  return Number(item.stock) === 0 ? '售罄' : Number(item.stock) <= Number(item.threshold) ? '低库存' : '有库存'
}
async function loadRules() {
  const result = await mock.query('salePremiumRules', { page: 1, pageSize: 100 })
  ruleOptions.value = result.list
  listRef.value?.refresh()
}

const form = reactive({ id: '', name: '', category: '', audience: 'all', intro: '', scenes: '', priceDesc: '', gallery: [], status: '未上架', grams: '', ruleId: '', stock: 0, threshold: 5 })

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

/* ---------- 商品分类管理（弹层） ---------- */

const categoryFields = [
  { key: 'kwName', label: '分类名称', placeholder: '请输入分类名称' },
  { key: 'kwCode', label: '分类编码', placeholder: '请输入分类编码' },
  { key: 'status', label: '分类状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
]
const categoryColumns = [
  { key: 'name', label: '分类名称', minWidth: 200 },
  { key: 'description', label: '分类说明', minWidth: 240 },
  { key: 'code', label: '分类编码', width: 130 },
  { key: 'sort', label: '排序', width: 80, align: 'center' },
  { key: 'productCount', label: '关联商品', width: 120 },
  { key: 'status', label: '分类状态', width: 90 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'actions', label: '操作', width: 210, align: 'right' },
]
const categoryVisible = ref(false)
const categoryListRef = ref(null)
const categoryParentOptions = ref([])
const categoryFormVisible = ref(false)
const categoryFormMode = ref('create')
const categorySaving = ref(false)
const categoryForm = reactive({ id: null, name: '', code: '', description: '', parentId: 0, sort: 1, status: '启用' })

/** 按上级关系展开为树形顺序，level 为展示层级；父级被筛掉时子级按顶级兜底展示 */
function flattenCategories(list) {
  return orderCategoryTree(list).map((item) => ({ ...item, level: item.depth + 1 }))
}

const categoryFormParentOptions = computed(() => {
  const excluded = new Set()
  if (categoryForm.id) {
    excluded.add(String(categoryForm.id))
    const walk = (id) => {
      categoryParentOptions.value
        .filter((item) => String(item.parentId || 0) === String(id))
        .forEach((item) => {
          excluded.add(String(item.id))
          walk(item.id)
        })
    }
    walk(categoryForm.id)
  }
  return categoryParentOptions.value
    .filter((item) => !excluded.has(String(item.id)))
    .map((item) => ({ ...item, label: item.name, depth: Math.max(0, (item.level || 1) - 1) }))
})

async function loadCategoryParentOptions() {
  const result = await mock.query('productCategories', { page: 1, pageSize: 10000 })
  categoryParentOptions.value = flattenCategories(result.list)
}

async function categoryRequest(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', ...filters } = params
  const [result, productResult] = await Promise.all([
    mock.query('productCategories', { ...filters, page: 1, pageSize: 10000 }),
    mock.query('products', { page: 1, pageSize: 1000 }),
  ])
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = flattenCategories(result.list).filter((item) =>
    (!kwName || lower(item.name).includes(lower(kwName))) &&
    (!kwCode || lower(item.code).includes(lower(kwCode)))
  )
  const paged = paginateRows(rows, page, pageSize)
  return { ...paged, list: paged.list.map((item) => ({ ...item, productCount: productResult.list.filter((product) => product.category === item.code).length })) }
}

async function openCategoryModal() {
  await loadCategoryParentOptions()
  categoryVisible.value = true
}

function resetCategoryForm(row = null, parent = null) {
  Object.assign(categoryForm, {
    id: row?.id || null,
    name: row?.name || '',
    code: row?.code || '',
    description: row?.description || '',
    parentId: row ? row.parentId || 0 : parent?.id || 0,
    sort: row?.sort || 1,
    status: row?.status || '启用',
  })
}
function openCategoryCreate(parent = null) { categoryFormMode.value = 'create'; resetCategoryForm(null, parent); categoryFormVisible.value = true }
function openCategoryEdit(row) { categoryFormMode.value = 'edit'; resetCategoryForm(row); categoryFormVisible.value = true }

async function saveCategory() {
  const name = categoryForm.name.trim()
  const code = categoryForm.code.trim()
  if (!name || !code) { showToast('请填写分类名称和分类编码'); return }
  if (!/^[a-z][a-z0-9-]*$/.test(code)) { showToast('分类编码需以小写字母开头，仅含小写字母、数字和短横线'); return }
  if (categoryFormMode.value === 'create') {
    const existing = await mock.query('productCategories', { code, page: 1, pageSize: 1 })
    if (existing.total) { showToast('分类编码已存在'); return }
  }
  categorySaving.value = true
  try {
    const parent = categoryParentOptions.value.find((item) => String(item.id) === String(categoryForm.parentId))
    const payload = {
      id: code,
      name,
      code,
      description: categoryForm.description.trim(),
      parentId: parent?.id || 0,
      parentName: parent?.name || '-',
      level: parent ? (parent.level || 1) + 1 : 1,
      sort: Number(categoryForm.sort) || 1,
      status: categoryForm.status,
      updatedAt: new Date().toISOString(),
    }
    if (categoryFormMode.value === 'edit') await mock.update('productCategories', categoryForm.id, payload)
    else await mock.create('productCategories', payload)
    categoryFormVisible.value = false
    showToast('商品分类已保存')
    await Promise.all([loadCategoryParentOptions(), loadOptions()])
    categoryListRef.value?.refresh()
    listRef.value?.refresh()
  } finally { categorySaving.value = false }
}

async function toggleCategoryStatus(row) {
  const next = row.status === '启用' ? '停用' : '启用'
  await mock.update('productCategories', row.id, { status: next, updatedAt: new Date().toISOString() })
  showToast(next === '停用' ? '分类已停用，用户端筛选将隐藏该分类' : '分类已启用')
  await Promise.all([loadCategoryParentOptions(), loadOptions()])
  categoryListRef.value?.refresh()
  listRef.value?.refresh()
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
  summary.onShelf = result.list.filter((item) => item.status === '已上架').length
  summary.lowStock = result.list.filter((item) => Number(item.stock) > 0 && Number(item.stock) <= Number(item.threshold)).length
  summary.soldOut = result.list.filter((item) => Number(item.stock) === 0).length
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
const rulePickerId = ref('')
const rulePickerRules = computed(() => rulesFor(form.category))
const rulePickerTip = computed(() => (form.category
  ? `当前分类「${categoryName(form.category)}」共 ${rulePickerRules.value.length} 条规则，仅启用中的规则可选；选定后按该规则的溢价与工费计算商品售价。`
  : '请先在基础信息中选择商品分类，再选择对应的销售定价规则'))

function openRulePicker() {
  rulePickerId.value = form.ruleId || defaultRuleId(form.category)
  rulePickerVisible.value = true
}
function confirmRulePick() {
  if (!rulePickerId.value) return
  form.ruleId = rulePickerId.value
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
    status: row?.status || '未上架',
    grams: row?.grams ? Number(row.grams) : '',
    ruleId: rulesFor(category).some((rule) => rule.id === row?.ruleId) ? row.ruleId : defaultRuleId(category),
    stock: Number(row?.stock ?? 0),
    threshold: Number(row?.threshold ?? 5),
  })
  detailTab.value = 'intro'
}

function onCategoryChange() {
  if (!rulesFor(form.category).some((item) => item.id === form.ruleId)) form.ruleId = defaultRuleId(form.category)
}
function openCreate() { formMode.value = 'create'; resetForm(); formVisible.value = true }
function openEdit(row) {
  if (guardLocked(row)) return
  const draft = draftForProduct(row.id)
  formMode.value = 'edit'
  if (draft?.snapshot?.after?.product) resetForm(draft.snapshot.after.product)
  else resetForm(row)
  formVisible.value = true
}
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
  const rule = ruleMap.value[form.ruleId]
  if (!rule || rule.status !== '启用' || rule.category !== form.category) { showToast('请关联该商品分类下启用中的销售定价规则'); return false }
  if (!(Number(form.grams) > 0)) { showToast('请选择克重'); return false }
  if (!Number.isInteger(Number(form.threshold)) || Number(form.threshold) < 0) {
    showToast('预警阈值须为非负整数')
    return false
  }
  return true
}

function buildSnapshotPayload(oldProduct) {
  const now = new Date().toISOString()
  return {
    id: form.id.trim(),
    name: form.name.trim(),
    category: form.category,
    ...(oldProduct?.subCategory ? { subCategory: oldProduct.subCategory } : {}),
    audience: form.audience,
    intro: form.intro.trim(),
    scenes: form.scenes.trim(),
    priceDesc: form.priceDesc.trim(),
    image: form.gallery[0],
    gallery: [...form.gallery],
    status: oldProduct ? form.status : '未上架',
    grams: Number(form.grams),
    ruleId: form.ruleId,
    price: Number(productPrice(form)),
    stock: oldProduct ? Number(oldProduct.stock || 0) : 0,
    threshold: Number(form.threshold || 0),
    sold: oldProduct?.sold || 0,
    createdAt: oldProduct?.createdAt || now,
    updatedAt: now,
  }
}

async function saveDraft() {
  if (!validate()) return
  saving.value = true
  try {
    const existing = formMode.value === 'edit' ? await mock.get('products', form.id).catch(() => null) : null
    await saveProductDraft({ action: formMode.value, product: buildSnapshotPayload(existing), before: existing })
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
    await submitProductApproval({ action: formMode.value, product: buildSnapshotPayload(existing), before: existing })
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
  await submitProductApproval({ action: 'shelf', product: { ...existing, status: '已上架' }, before: existing })
}

async function toggleStatus(row) {
  if (guardLocked(row)) return
  if (row.status === '未上架') {
    await submitShelfApproval(row)
    showToast('已提交上架审批，待风控审核')
    listRef.value?.refresh()
    loadSummary()
    return
  }
  await mock.update('products', row.id, { status: '未上架', updatedAt: new Date().toISOString() })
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
  if (status === '已上架') {
    const targets = selected.filter((row) => row.status !== '已上架')
    if (!targets.length) { showToast('所选商品均已是已上架状态'); return }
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

/* ---------- 库存调整（统一库存变动入口，写入调整记录） ---------- */

const stockVisible = ref(false)
const stockSaving = ref(false)
const stockTarget = ref(null)
const stockForm = reactive({ type: '采购入库', quantity: 0, reason: '' })
const stockResult = computed(() => {
  if (!stockTarget.value) return 0
  const quantity = Number(stockForm.quantity || 0)
  if (stockForm.type === '盘点调整') return quantity
  return Number(stockTarget.value.stock) + (stockForm.type === '采购入库' ? quantity : -quantity)
})

function openStockAdjust(row) {
  if (guardLocked(row)) return
  stockTarget.value = row
  Object.assign(stockForm, { type: '采购入库', quantity: 0, reason: '' })
  stockVisible.value = true
}

async function saveStockAdjust() {
  const quantity = Number(stockForm.quantity)
  if (!Number.isInteger(quantity) || quantity < 0 || (stockForm.type !== '盘点调整' && quantity === 0)) {
    showToast('请输入有效的非负整数数量，出入库数量须大于 0')
    return
  }
  if (stockResult.value < 0) { showToast('调整后库存不能小于 0'); return }
  if (!stockForm.reason.trim()) { showToast('请填写库存调整原因'); return }
  stockSaving.value = true
  try {
    const now = new Date().toISOString()
    const row = stockTarget.value
    const product = await mock.get('products', row.id)
    const beforeStock = Number(product.stock)
    const afterStock = stockResult.value
    await Promise.all([
      mock.update('products', product.id, { stock: afterStock, updatedAt: now }),
      mock.create('stockRecords', {
        id: `STK${Date.now()}`,
        productId: product.id,
        productName: row.name,
        grams: Number(product.grams),
        changeType: stockForm.type,
        beforeStock,
        changeQuantity: afterStock - beforeStock,
        afterStock,
        reason: stockForm.reason.trim(),
        operator: '系统管理员',
        createdAt: now,
      }),
    ])
    stockVisible.value = false
    showToast(`库存已调整：${beforeStock} → ${afterStock}`)
    listRef.value?.refresh()
    loadSummary()
    recordRef.value?.refresh()
  } finally {
    stockSaving.value = false
  }
}

async function handleDraftQuery() {
  const draftId = route.query?.draftId
  if (!draftId) return
  await loadApprovals()
  if (!ruleOptions.value.length) await loadRules()
  const draft = approvalById(String(draftId))
  if (draft && draft.status === '草稿' && draft.snapshot?.after?.product) {
    formMode.value = draft.action === 'create' ? 'create' : 'edit'
    resetForm(draft.snapshot.after.product)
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
.product-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.product-field { display: flex; align-items: baseline; overflow: hidden; color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.5; text-overflow: ellipsis; white-space: nowrap; }
.product-field em { flex: none; color: var(--text-muted); font-style: normal; }
.product-field.product-name { color: var(--text-main); font-size: var(--fs-13); font-weight: 500; }
.price-text { color: var(--color-danger); font-weight: 600; font-variant-numeric: tabular-nums; }
.price-stack { display: flex; flex-direction: column; gap: 2px; align-items: flex-end; white-space: nowrap; }
.price-stack .price-text { display: inline-flex; align-items: baseline; gap: 4px; font-size: var(--fs-13); }
.price-text em { font-style: normal; color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.price-enterprise { color: var(--color-primary); }
.variant-price { display: flex; flex-direction: column; gap: 2px; align-items: flex-start; padding-top: 6px; font-variant-numeric: tabular-nums; }
.variant-price-line { display: inline-flex; align-items: baseline; gap: 4px; color: var(--color-danger); font-size: var(--fs-13); font-weight: 600; white-space: nowrap; }
.variant-price-line em { color: var(--text-muted); font-size: var(--fs-12); font-style: normal; font-weight: 400; }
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
.stock-cell-wrap { display: flex; flex-direction: column; gap: 2px; }
.stock-field { display: flex; align-items: center; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.5; }
.stock-field em { flex: none; color: var(--text-muted); font-style: normal; }
.change-arrow { margin: 0 var(--space-sm); color: var(--text-muted); }
.adjust-form .form-item { grid-template-columns: 1fr; row-gap: 6px; }
.adjust-form .form-item > *:not(.form-label) { grid-column: 1; }
.adjust-form .form-label { padding-top: 0; text-align: left; }
.adjust-form .form-control { width: 100%; }
.adjust-form .stock-preview { flex-wrap: wrap; }
.target-card { display: flex; align-items: center; justify-content: space-between; padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }
.current-stock { display: flex; align-items: baseline; gap: var(--space-sm); }
.current-stock strong { font-size: var(--fs-24); }
.stock-preview { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); color: var(--text-secondary); font-size: var(--fs-13); }
.stock-preview strong { font-size: var(--fs-20); color: var(--text-main); }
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
.cell-actions .btn-text.is-locked { color: var(--text-disabled); }
.category-modal-body { display: flex; flex-direction: column; }
.tree-name { display: inline-flex; align-items: center; }
.tree-branch { width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.sort-value { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 24px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); }
</style>
