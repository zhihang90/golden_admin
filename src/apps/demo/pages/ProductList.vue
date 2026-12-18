<template>
  <SummaryBar :items="summaryItems" />

  <ListPage
    ref="listRef"
    title="商品管理"
    description="款式（SPU）维护名称、分类、销售对象与图文，规格（SKU）维护克重与预警阈值；库存由入库批次产生，出入库与盘点请前往库存管理菜单"
    :fields="fields"
    :columns="columns"
    :request="request"
    :row-selectable="(row) => !row.group"
    selectable
    @selection-change="selectedRows = $event"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('商品')">导出 Excel</button>
      <button v-permission="'product:create'" class="btn btn-primary" @click="openSpuCreate">新增款式</button>
      <button v-permission="'product:view'" class="btn btn-secondary" @click="openCategoryModal">商品分类</button>
    </template>
    <template #batch="{ clear }">
      <button class="btn btn-sm" @click="batchToggle('已上架', clear)">批量上架</button>
      <button class="btn btn-sm" @click="batchToggle('未上架', clear)">批量下架</button>
    </template>

    <template #cell-product="{ row }">
      <div v-if="row.group" class="spu-group" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span class="tree-branch"></span>
        <img v-if="row.image" class="product-thumb product-thumb-sm" :src="row.image" :alt="row.name" />
        <div class="product-lines">
          <div class="product-title-line">
            <strong :title="row.name">{{ row.name }}</strong>
            <span v-if="row.skuCount" class="tag tag-gray">{{ row.skuCount }} 个规格</span>
            <span v-else class="tag tag-warning">待补规格</span>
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
    <template #cell-salePrice="{ row }">
      <button v-if="!row.group" class="price-link" type="button" title="销售价由价格管理统一计算，所有客户一致；点击跳转价格管理调整" @click="goPricing(row)">¥{{ money(productPrice(row)) }}</button>
    </template>
    <template #cell-margin="{ row }">
      <span v-if="!row.group" class="num" :class="marginClass(productMargin(row))">{{ marginText(productMargin(row)) }}</span>
    </template>
    <template #cell-stock="{ row }">
      <div v-if="!row.group" class="stock-line">
        <strong :class="stockTone(row.stockStatus)">{{ row.availablePieces }} 件</strong>
        <span class="stock-grams">（{{ row.availableGrams }} 克）</span>
      </div>
    </template>
    <template #cell-locked="{ row }">
      <button
        v-if="!row.group && row.lockedPieces > 0"
        class="stock-line is-link is-locked"
        type="button"
        title="被待发货订单占用的数量，点击查看占用明细"
        @click="openLocksByProduct(row)"
      >
        <span>{{ row.lockedPieces }} 件</span>
        <span class="stock-grams">（{{ row.lockedGrams }} 克）</span>
      </button>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>
    <template #cell-status="{ row }">
      <button
        v-if="!row.group"
        class="status-switch"
        :class="{ 'is-on': row.status === '已上架', 'is-locked': row.approvalState?.key === 'pending' }"
        type="button"
        :title="row.approvalState?.key === 'pending' ? '该商品存在审批中的变更，暂不可上下架' : (row.status === '已上架' ? '点击下架' : '点击提交上架审批')"
        @click="toggleStatus(row)"
      >
        <span class="status-knob"></span>
        <span class="status-text">{{ row.status }}</span>
      </button>
      <span v-else class="text-muted">{{ row.skuCount ? `${row.onShelfCount}/${row.skuCount} 在售` : '—' }}</span>
    </template>
    <template #cell-approvalState="{ row }">
      <span v-if="row.approvalState" class="tag" :class="row.approvalState.className">{{ row.approvalState.label }}</span>
      <span v-else class="text-muted">—</span>
    </template>
    <template #cell-actions="{ row }">
      <div v-if="row.group" class="cell-actions">
        <button
          v-permission="'product:edit'"
          class="btn btn-text"
          :class="{ 'is-locked': row.hasPending }"
          :title="row.hasPending ? '该款式存在审批中的变更，暂不可编辑' : '维护款式的名称、分类、销售对象与图文，提交后需风控审核'"
          @click="openSpuEdit(row)"
        >编辑款式</button>
        <button v-permission="'product:create'" class="btn btn-text" @click="openCreateSku(row)">新增规格</button>
      </div>
      <div v-else class="cell-actions">
        <button class="btn btn-text" @click="goBatches(row)">查看批次</button>
        <button
          v-permission="'product:edit'"
          class="btn btn-text"
          :class="{ 'is-locked': row.approvalState?.key === 'pending' }"
          :title="row.approvalState?.key === 'pending' ? '该规格存在审批中的变更，暂不可编辑' : '维护该规格的克重与预警阈值'"
          @click="openEditSku(row)"
        >编辑规格</button>
      </div>
    </template>
  </ListPage>

  <ProModal
    v-model:visible="formVisible"
    :title="formMode === 'create' ? '新增规格（SKU）' : '编辑规格（SKU）'"
    width="960px"
    height="min(calc(100vh - 48px), 680px)"
  >
    <div class="form-stack sku-modal">
      <div class="spu-summary">
        <img v-if="formSpu?.image" class="spu-summary-thumb" :src="formSpu.image" :alt="formSpu?.name" />
        <div class="spu-summary-body">
          <div class="spu-summary-title">
            <strong>{{ formSpu?.name || '—' }}</strong>
            <span class="tag tag-gray">{{ form.spuId }}</span>
          </div>
          <div class="spu-summary-meta">
            <span>商品分类：{{ categoryNameOf(formSpu?.category) }}</span>
            <span>销售对象：{{ audienceLabelOf(formSpu?.audience) }}</span>
            <span>已有规格：{{ spuSkuCount }} 个</span>
          </div>
        </div>
      </div>

      <template v-if="formMode === 'create'">
        <div class="sku-toolbar">
          <div class="form-section-title">规格明细<span class="section-hint">可一次添加多个克重，逐条提交风控审核</span></div>
          <button class="btn btn-sm" type="button" @click="addCreateRow">添加规格</button>
        </div>
        <div class="sku-table">
          <div class="sku-row sku-head">
            <span>SKU 编码<InfoTip text="默认按日期生成，可手动修改；SKU 编码为全系统唯一关联键，不可与已有编码重复" /></span>
            <span>克重（克）<InfoTip text="克重决定价格管理取值，同一款式下克重不可重复" /></span>
            <span>预警阈值<InfoTip text="可用库存低于该数量时在商品列表提示补货，填 0 表示不预警" /></span>
            <span></span>
          </div>
          <div v-for="(row, index) in createRows" :key="row.key" class="sku-row">
            <input v-model="row.skuCode" class="form-control" placeholder="自动生成，可修改" />
            <ProSelect v-model.number="row.grams" class="form-control" placeholder="选择克重">
              <option v-for="option in weightOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </ProSelect>
            <input v-model.number="row.threshold" class="form-control" type="number" min="0" step="1" placeholder="阈值" />
            <button class="btn btn-text danger" type="button" :disabled="createRows.length === 1" @click="removeCreateRow(index)">删除</button>
          </div>
        </div>
        <p class="form-tip">新增规格只建立可售档案，不产生库存；真实库存需在「入库管理」办理入库后才有。</p>
      </template>

      <template v-else>
        <div class="form-section-title">规格列表<span class="section-hint">克重与预警阈值可直接修改，售价与库存随价格管理、入库批次实时更新</span></div>
        <div class="sku-table is-edit">
          <div class="sku-row sku-head">
            <span>SKU 编码</span><span>克重（克）</span><span>预警阈值</span><span>销售价</span><span>可用库存</span><span>已锁库存</span>
          </div>
          <div v-for="row in editRows" :key="row.id" class="sku-row">
            <span class="code-text">{{ row.skuCode }}</span>
            <ProSelect v-model.number="row.grams" class="form-control" :disabled="row.pending">
              <option v-for="option in weightOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </ProSelect>
            <input v-model.number="row.threshold" class="form-control" type="number" min="0" step="1" :disabled="row.pending" />
            <span class="num">¥{{ money(productPrice({ category: formSpu?.category, grams: row.grams })) }}</span>
            <span class="sku-stock"><strong>{{ row.availablePieces }} 件</strong><small>{{ row.availableGrams }} 克</small></span>
            <span class="sku-stock"><small>{{ row.lockedPieces }} 件 / {{ row.lockedGrams }} 克</small></span>
          </div>
        </div>
        <p class="form-tip">审批中的规格暂不可修改；本次改动按行提交风控审核，审核通过后生效。</p>
      </template>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="submitSku">{{ saving ? '提交中…' : (formMode === 'create' ? '提交审核' : '保存修改') }}</button>
    </template>
  </ProModal>

  <ProModal
    v-model:visible="spuFormVisible"
    :title="spuMode === 'create' ? '新增款式（SPU）' : '编辑款式（SPU）'"
    width="1080px"
    height="min(calc(100vh - 48px), 800px)"
  >
    <div class="form-stack spu-form">
      <div class="form-section-title">款式信息<span class="section-hint">{{ spuForm.skuCount ? `同款 ${spuForm.skuCount} 个规格共用名称、分类、销售对象与图文` : '保存后请在该款式行添加规格，上架后才可销售' }}</span></div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>款式名称</label>
          <input v-model="spuForm.name" class="form-control" placeholder="请输入款式名称" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>SPU 编码</label>
          <div class="form-field">
            <input v-model="spuForm.spuId" class="form-control" :disabled="spuMode === 'edit'" placeholder="默认按日期生成，可修改" />
            <InfoTip :text="spuMode === 'edit' ? 'SPU 编码为唯一标识，已关联规格与出入库记录，不可修改' : '默认按当天日期生成，可改成内部编码；保存后作为唯一标识不可修改'" />
          </div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>商品分类</label>
          <ProSelect v-model="spuForm.category" class="form-control">
            <option value="">请选择分类</option>
            <option v-for="item in categoryOptions" :key="item.code" :value="item.code" :data-depth="item.depth">{{ item.name }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>销售对象</label>
          <div class="form-field">
            <RadioGroup v-model="spuForm.audience" :options="audienceOptions" />
            <InfoTip :text="spuAudienceTip" />
          </div>
        </div>
      </div>
      <div class="form-section-title">图片与详情<span class="section-hint">按款式维护，同款所有规格展示同一套图文</span></div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>商品图片</label>
        <div class="uploader">
          <div v-for="(image, index) in spuForm.gallery" :key="`spu-${index}-${image.length}`" class="uploader-item">
            <img :src="image" alt="商品图片" />
            <span v-if="index === 0" class="uploader-cover">主图</span>
            <div class="uploader-ops">
              <button v-if="index > 0" type="button" @click="setCoverImage(index, spuForm.gallery)">设为主图</button>
              <button type="button" @click="removeImage(index, spuForm.gallery)">删除</button>
            </div>
          </div>
          <label class="uploader-add">
            <input type="file" accept="image/*" multiple @change="onPickImages($event, spuForm.gallery)" />
            <span class="uploader-plus">+</span>
            <span>上传图片</span>
          </label>
          <p class="uploader-hint">支持多张上传，首图为主图；建议 1:1 比例，单张不超过 5MB</p>
        </div>
      </div>
      <div class="detail-content-block">
        <div class="tabs-bar detail-tabs">
          <button
            v-for="tab in detailTabs"
            :key="tab.key"
            class="tabs-item"
            :class="{ active: spuDetailTab === tab.key }"
            type="button"
            @click="spuDetailTab = tab.key"
          >{{ tab.label }}</button>
        </div>
        <RichTextEditor
          :key="`spu-${spuDetailTab}`"
          v-model="spuForm[spuDetailTab]"
          :placeholder="spuActiveTab.placeholder"
          min-height="260px"
        />
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="spuSaving" @click="spuFormVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="spuSaving" @click="submitSpu">{{ spuSaving ? '保存中…' : spuSubmitText }}</button>
    </template>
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
  >    <div class="form-stack">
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

  <LockDetailModal v-model:visible="lockVisible" :locks="activeLocks" scope-label="商品" />
</template>

<script setup>
import { computed, defineAsyncComponent, onActivated, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import InfoTip from '../../../framework/components/InfoTip.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, paginateRows, paginateTreeRows } from '../mock.js'
import { aggregateBatches } from '../inventory-store.js'
import LockDetailModal from './LockDetailModal.vue'
import { liveGold } from '../liveGold.js'
import { loadCostContext, quotePrice } from '../costModel.js'
import { categoryScope, categorySelectOptions, orderCategoryTree } from '../categoryTree.js'
import { exportExcel } from '../../../framework/utils/export.js'
import {
  approvalById,
  loadApprovals,
  pendingApprovalForProduct,
  productApprovalState,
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
const listRef = ref(null)
const categoryOptions = ref([])
const categoryList = ref([])
const spuList = ref([])
const weightOptions = ref([])
const selectedRows = ref([])
const summary = reactive({ spuCount: 0, total: 0, onShelf: 0, lowStock: 0 })

const summaryItems = computed(() => [
  { label: '款式（SPU）', value: summary.spuCount, tip: '款式是商品档案的第一层，承载名称、分类、销售对象与详情图文；可先建款式、后补规格' },
  { label: '规格（SKU）', value: summary.total, tip: '规格是款式下的可售单位，承载克重与预警阈值；SKU 编码为全系统唯一关联键' },
  { label: '在售规格', value: summary.onShelf, tip: '规格状态为已上架的规格数量' },
  { label: '低库存规格', value: summary.lowStock, tip: '可用库存大于 0 且小于等于预警阈值的规格数量', tone: 'warning' },
])

const fields = computed(() => [
  { key: 'category', label: '商品分类', type: 'select', options: categoryOptions.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'grams', label: '克重规格', type: 'select', options: weightOptions.value.map((item) => ({ label: item.label, value: item.value })) },
  { key: 'kwProductNo', label: 'SPU / SKU 编码', placeholder: '请输入编码' },
  { key: 'kwName', label: '款式名称', placeholder: '请输入款式名称' },
  { key: 'status', label: '规格状态', type: 'select', options: [{ label: '已上架', value: '已上架' }, { label: '未上架', value: '未上架' }] },
  { key: 'stockStatus', label: '库存状态', type: 'select', options: ['有库存', '低库存', '售罄'].map((value) => ({ label: value, value })) },
  { key: 'audience', label: '销售对象', type: 'select', options: [{ label: '个人与企业', value: 'all' }, { label: '仅个人', value: 'individual' }, { label: '仅企业', value: 'enterprise' }] },
])

const columns = [
  { key: 'product', label: '款式 / 规格', minWidth: 200, tip: '按款式分组展示：款式行显示款式图片、名称、规格数与 SPU 编号，规格行显示克重与 SKU 编号' },
  { key: 'salePrice', label: '销售价', width: 110, align: 'right', tip: '所有客户统一的当前销售价，由「价格管理」按分类 × 克重实时计算；点击可跳转价格管理调整' },
  { key: 'margin', label: '毛利率', width: 80, align: 'right', tip: '销售价与单克总成本的差额占销售价的比例；低于 8% 显示橙色，亏损显示红色' },
  { key: 'stock', label: '可用库存', width: 112, tip: '可用库存 = 入库批次剩余数量 − 订单锁定数量，括号内为对应克重；低于预警阈值显示为橙色、无货显示为红色' },
  { key: 'locked', label: '已锁库存', width: 112, tip: '已锁库存为被待发货订单占用的数量，括号内为对应克重，不可销售；点击数量可查看占用明细' },
  { key: 'status', label: '规格状态', width: 132, minWidth: 132, tip: '点击开关上下架；上架需经风控审批，审核通过后才对用户端可见' },
  { key: 'approvalState', label: '审批状态', width: 92, tip: '款式资料变更、规格变更或上架的审批进度；审批中的记录暂不可编辑或上下架' },
  { key: 'actions', label: '操作', width: 152, align: 'right' },
]

const EMPTY_STOCK = { pieces: 0, grams: 0, availablePieces: 0, availableGrams: 0, lockedPieces: 0, lockedGrams: 0, totalCost: 0, unitCost: 0, batchCount: 0 }

function stockStatusFor(entry, threshold) {
  const pieces = Number(entry?.availablePieces || 0)
  if (pieces === 0) return '售罄'
  return pieces <= Number(threshold || 0) ? '低库存' : '有库存'
}

async function request(params) {
  await loadApprovals()
  const { page = 1, pageSize = 10, kwName = '', kwProductNo = '', category = '', stockStatus = '', ...rest } = params
  const [result, batchesResult, spuResult] = await Promise.all([
    mock.query('products', { ...rest, page: 1, pageSize: 1000 }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
    mock.query('spus', { page: 1, pageSize: 1000 }),
  ])
  spuList.value = spuResult.list
  const stockMap = aggregateBatches(batchesResult.list)
  const lower = (value) => String(value ?? '').toLowerCase()
  // 选中一级分类时连同二级分类下的商品一起命中，选中二级分类时只命中该分类
  const scope = category ? categoryScope(categoryList.value, category) : null
  const rows = result.list.filter((item) => {
    if (scope && !scope.has(String(item.category)) && !scope.has(String(item.subCategory))) return false
    if (kwName && !lower(item.name).includes(lower(kwName))) return false
    if (kwProductNo && !lower(item.skuCode).includes(lower(kwProductNo)) && !lower(item.spuId).includes(lower(kwProductNo))) return false
    const entry = stockMap[item.id] || EMPTY_STOCK
    if (stockStatus && stockStatusFor(entry, item.threshold) !== stockStatus) return false
    return true
  }).map((item) => {
    const entry = stockMap[item.id] || EMPTY_STOCK
    return {
      ...item,
      availablePieces: entry.availablePieces,
      availableGrams: entry.availableGrams,
      lockedPieces: entry.lockedPieces,
      lockedGrams: entry.lockedGrams,
      avgCost: entry.unitCost,
      inventoryValue: entry.totalCost,
      stockStatus: stockStatusFor(entry, item.threshold),
      approvalState: productApprovalState(item.id),
    }
  })
  return paginateTreeRows(buildSpuRows(rows, spuResult.list, filtersActive(params)), page, pageSize)
}

/** 任一筛选条件生效时不再展示「无规格款式」父行，避免筛选结果里混入空款式 */
function filtersActive(params) {
  return Boolean(params.kwName || params.kwProductNo || params.category || params.stockStatus
    || params.status || params.audience || params.grams)
}

/** SPU 作父行、SKU 作子行：款式与图文看 SPU 行，克重与库存看 SKU 行 */
function buildSpuRows(rows, spuRows, hideEmptySpu = false) {
  const grouped = new Map()
  rows.forEach((row) => {
    const key = String(row.spuId || '')
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(row)
  })
  const result = []
  const pushGroup = (key, spu) => {
    const items = grouped.get(key) || []
    if (!items.length && (!spu || hideEmptySpu)) return
    const sorted = [...items].sort((a, b) => Number(a.grams) - Number(b.grams))
    const lead = sorted[0] || null
    const hasPending = items.some((item) => Boolean(pendingApprovalForProduct(item.id)))
    result.push({
      id: `spu:${key}`,
      group: true,
      level: 1,
      spuId: spu?.code || key || '未归集',
      name: spu?.name || lead.name,
      category: spu?.category || lead?.category || '',
      subCategory: spu?.subCategory || lead?.subCategory || '',
      audience: spu?.audience || lead?.audience || 'all',
      intro: spu?.intro ?? lead?.intro ?? '',
      scenes: spu?.scenes ?? lead?.scenes ?? '',
      priceDesc: spu?.priceDesc ?? lead?.priceDesc ?? '',
      image: spu?.image || lead?.image || '',
      gallery: spu?.gallery?.length ? [...spu.gallery] : (lead?.gallery?.length ? [...lead.gallery] : (lead?.image ? [lead.image] : [])),
      leadId: lead?.id || '',
      skuCount: items.length,
      onShelfCount: items.filter((item) => item.status === '已上架').length,
      hasPending,
      approvalState: hasPending ? { key: 'pending', label: '待风控审核', className: 'tag-warning' } : null,
    })
    sorted.forEach((item) => result.push({ ...item, level: 2 }))
    grouped.delete(key)
  }
  spuRows.forEach((spu) => pushGroup(String(spu.id), spu))
  grouped.forEach((items, key) => pushGroup(key, null))
  return result
}

function guardLocked(row) {
  if (!pendingApprovalForProduct(row.id)) return false
  showToast('该规格正在风控审核中，暂不可操作')
  return true
}

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const costContext = ref(null)
/** 商品销售价由价格管理按「分类 + 克重」统一计算（按上金所实时金价），所有客户一致，商品行只读 */
function quoteOf(product) {
  if (!costContext.value) return null
  return quotePrice(costContext.value, { category: product?.category }, Number(product?.grams), Number(liveGold.price || 0))
}
function productPrice(product) {
  const quote = quoteOf(product)
  if (!quote) return Number(product?.price || 0)
  return quote.sale.saleTotal
}
/** 毛利率用于展示该商品当前定价的健康度 */
function productMargin(product) {
  const quote = quoteOf(product)
  if (!quote) return null
  return quote.sale.margin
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
function stockTone(status) {
  if (status === '售罄') return 'is-empty'
  return status === '低库存' ? 'is-low' : ''
}
function goBatches(row) {
  router.push({ path: '/admin/product-batch', query: { productId: row.id } })
}
/** 改价只允许在价格本进行，商品行点击售价直接跳转 */
function goPricing(row) {
  router.push({ path: '/admin/price-rule-list', query: { category: row?.category, grams: row?.grams } })
}

/* 锁定占用明细：查看商品被哪些待发货订单占用 */
const lockVisible = ref(false)
const activeLocks = ref([])
async function openLocksByProduct(row) {
  const result = await mock.query('inventoryLocks', { page: 1, pageSize: 1000 })
  activeLocks.value = result.list.filter((item) => item.productId === row.id)
  lockVisible.value = true
}
/** 只加载价格本与成本口径，商品行不再维护价格行关联 */
async function loadRules() {
  costContext.value = await loadCostContext()
  listRef.value?.refresh()
}

const form = reactive({ spuId: '' })
/** 规格弹层顶部展示的归属款式信息；新增来自款式行，编辑来自款式档案 */
const formSpu = ref(null)
const createRows = ref([])
const editRows = ref([])
const existingSkuCodes = ref(new Set())

const audienceOptions = [
  { value: 'all', label: '个人与企业' },
  { value: 'individual', label: '仅个人' },
  { value: 'enterprise', label: '仅企业' },
]
const spuAudienceTip = computed(() => audienceTipOf(spuForm.audience))

function audienceTipOf(audience) {
  if (audience === 'enterprise') return '仅企业用户可见与购买，按统一销售价成交'
  if (audience === 'individual') return '仅个人用户可见与购买，按统一销售价成交'
  return '个人与企业用户均可购买，均按统一销售价成交'
}

const spuSkuCount = computed(() => (formMode.value === 'create' ? Number(formSpu.value?.skuCount || 0) : editRows.value.length))

function newCreateRow() {
  return { key: `sku-${Date.now()}-${Math.random()}`, skuCode: nextAvailableSkuCode(), grams: '', threshold: 5 }
}
/** 默认编码需避开已有 SKU 与本次新增行，删除行后再次分配不会重复 */
function nextAvailableSkuCode() {
  const taken = new Set([...existingSkuCodes.value, ...createRows.value.map((row) => row.skuCode).filter(Boolean)])
  return nextSkuCode(taken)
}
function addCreateRow() { createRows.value.push(newCreateRow()) }
function removeCreateRow(index) { createRows.value.splice(index, 1) }

function categoryNameOf(code) {
  const hit = categoryList.value.find((item) => String(item.code) === String(code))
  return hit?.name || code || '—'
}
function audienceLabelOf(audience) {
  return audienceOptions.find((item) => item.value === audience)?.label || '个人与企业'
}

/* ---------- 规格（SKU）：只维护克重与预警阈值，款式信息继承所属款式 ---------- */

async function openCreateSku(row) {
  const { skuCodes } = await loadCodeBase()
  existingSkuCodes.value = skuCodes
  formMode.value = 'create'
  form.spuId = row.spuId
  formSpu.value = spuList.value.find((item) => String(item.id) === String(row.spuId)) || { ...row }
  createRows.value = [newCreateRow()]
  editRows.value = []
  formVisible.value = true
}

async function openEditSku(row) {
  if (guardLocked(row)) return
  formMode.value = 'edit'
  form.spuId = row.spuId
  formSpu.value = spuList.value.find((item) => String(item.id) === String(row.spuId)) || {
    id: row.spuId,
    name: row.name,
    category: row.category,
    subCategory: row.subCategory,
    audience: row.audience,
    image: row.image,
  }
  await loadEditRows()
  formVisible.value = true
}

/** 编辑态按款式拉取全部规格，售价与库存实时取价格本与批次，审批中的行置为只读 */
async function loadEditRows() {
  const [productResult, batchesResult] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 10000 }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
  ])
  const stockMap = aggregateBatches(batchesResult.list)
  const rows = productResult.list
    .filter((product) => String(product.spuId) === String(form.spuId))
    .sort((a, b) => Number(a.grams) - Number(b.grams))
  editRows.value = rows.map((product) => {
    const entry = stockMap[product.id] || EMPTY_STOCK
    return {
      id: product.id,
      skuCode: product.skuCode || product.id,
      grams: Number(product.grams) || '',
      threshold: Number(product.threshold ?? 5),
      originalGrams: Number(product.grams) || '',
      originalThreshold: Number(product.threshold ?? 5),
      audience: product.audience,
      availablePieces: entry.availablePieces,
      availableGrams: entry.availableGrams,
      lockedPieces: entry.lockedPieces,
      lockedGrams: entry.lockedGrams,
      pending: productApprovalState(product.id)?.key === 'pending',
      product,
    }
  })
  if (!formSpu.value?.category && rows.length) {
    formSpu.value = { ...(formSpu.value || {}), name: rows[0].name, category: rows[0].category, audience: rows[0].audience, image: rows[0].image }
  }
}

function quoteErrorOf(grams) {
  if (!quoteOf({ category: formSpu.value?.category, grams })) return `克重 ${grams} 克 暂无价格行，请先在「价格管理」配置`
  return ''
}

async function submitSku() {
  saving.value = true
  try {
    if (formMode.value === 'create') await submitCreateRows()
    else await saveEditRows()
  } finally {
    saving.value = false
  }
}

/** 新增：一次可提交多个规格，逐条按款式信息组装商品并走风控审核 */
async function submitCreateRows() {
  const spu = formSpu.value || {}
  if (!createRows.value.length) { showToast('请至少添加一个规格'); return }
  const existing = await mock.query('products', { page: 1, pageSize: 10000 })
  const usedGrams = new Set(existing.list
    .filter((product) => String(product.spuId) === String(form.spuId))
    .map((product) => Number(product.grams)))
  const usedCodes = new Set()
  for (const row of createRows.value) {
    const grams = Number(row.grams)
    const code = String(row.skuCode || '').trim()
    if (!code) { showToast('请填写 SKU 编码'); return }
    if (existingSkuCodes.value.has(code) || usedCodes.has(code)) { showToast(`SKU 编码 ${code} 已存在，请换一个`); return }
    if (!(grams > 0)) { showToast('请为每条规格选择克重'); return }
    if (usedGrams.has(grams)) { showToast(`克重 ${grams} 克 在该款式下已存在，请勿重复添加`); return }
    if (!Number.isInteger(Number(row.threshold)) || Number(row.threshold) < 0) { showToast('预警阈值须为非负整数'); return }
    const error = quoteErrorOf(grams)
    if (error) { showToast(error); return }
    usedCodes.add(code)
    usedGrams.add(grams)
  }
  const now = new Date().toISOString()
  for (const row of createRows.value) {
    const grams = Number(row.grams)
    const skuCode = String(row.skuCode).trim()
    await submitProductApproval({
      action: 'create',
      before: null,
      product: {
        id: skuCode,
        skuCode,
        spuId: form.spuId,
        name: spu.name || '',
        category: spu.category || '',
        ...(spu.subCategory ? { subCategory: spu.subCategory } : {}),
        audience: spu.audience || 'all',
        intro: spu.intro || '',
        scenes: spu.scenes || '',
        priceDesc: spu.priceDesc || '',
        image: spu.image || '',
        gallery: spu.gallery?.length ? [...spu.gallery] : (spu.image ? [spu.image] : []),
        status: '未上架',
        grams,
        price: Number(productPrice({ category: spu.category, grams })),
        threshold: Number(row.threshold || 0),
        sold: 0,
        createdAt: now,
        updatedAt: now,
      },
    })
  }
  formVisible.value = false
  showToast(`已提交 ${createRows.value.length} 个规格待风控审核，通过后可用于入库`)
  listRef.value?.refresh()
  loadSummary()
}

/** 编辑：按行提交有变化的规格，未变化的行不产生审批单 */
async function saveEditRows() {
  const spu = formSpu.value || {}
  const changed = editRows.value.filter((row) => !row.pending
    && (Number(row.grams) !== Number(row.originalGrams) || Number(row.threshold) !== Number(row.originalThreshold)))
  if (!changed.length) { showToast('未检测到规格变更'); return }
  const counters = new Map()
  editRows.value.forEach((row) => counters.set(Number(row.grams), (counters.get(Number(row.grams)) || 0) + 1))
  for (const row of changed) {
    const grams = Number(row.grams)
    if (!(grams > 0)) { showToast('请选择克重'); return }
    if (counters.get(grams) > 1) { showToast(`克重 ${grams} 克 在该款式下重复`); return }
    if (!Number.isInteger(Number(row.threshold)) || Number(row.threshold) < 0) { showToast('预警阈值须为非负整数'); return }
    const error = quoteErrorOf(grams)
    if (error) { showToast(error); return }
  }
  for (const row of changed) {
    const grams = Number(row.grams)
    await submitProductApproval({
      action: 'edit',
      before: row.product,
      product: {
        ...row.product,
        grams,
        threshold: Number(row.threshold || 0),
        price: Number(productPrice({ category: spu.category || row.product.category, grams })),
        updatedAt: new Date().toISOString(),
      },
    })
  }
  formVisible.value = false
  showToast(`已提交 ${changed.length} 个规格的变更审核`)
  listRef.value?.refresh()
  loadSummary()
}

/* ---------- 款式（SPU）：新增与编辑只维护款式公共信息 ---------- */

const spuFormVisible = ref(false)
const spuSaving = ref(false)
const spuMode = ref('create')
const spuDetailTab = ref('intro')
const spuActiveTab = computed(() => detailTabs.find((item) => item.key === spuDetailTab.value) || detailTabs[0])
const spuForm = reactive({
  spuId: '', leadId: '', skuCount: 0, name: '', category: '', audience: 'all',
  intro: '', scenes: '', priceDesc: '', gallery: [], lead: null,
})
/** 无规格的款式不对外展示，也不需要审核，按钮文案随场景变化 */
const spuSubmitText = computed(() => (spuMode.value === 'edit' && spuForm.lead ? '提交审核' : '保存款式'))

async function openSpuCreate() {
  const { spuCodes } = await loadCodeBase()
  spuMode.value = 'create'
  Object.assign(spuForm, {
    spuId: nextSpuCode(spuCodes), leadId: '', skuCount: 0, name: '', category: '', audience: 'all',
    intro: '', scenes: '', priceDesc: '', gallery: [], lead: null,
  })
  spuDetailTab.value = 'intro'
  spuFormVisible.value = true
}

async function openSpuEdit(row) {
  if (row.hasPending) {
    showToast('该款式存在审批中的变更，暂不可编辑')
    return
  }
  const lead = row.leadId ? await mock.get('products', row.leadId).catch(() => null) : null
  spuMode.value = 'edit'
  Object.assign(spuForm, {
    spuId: row.spuId,
    leadId: lead?.id || '',
    skuCount: row.skuCount,
    name: row.name || '',
    category: row.category || '',
    audience: row.audience || 'all',
    intro: row.intro || '',
    scenes: row.scenes || '',
    priceDesc: row.priceDesc || '',
    gallery: row.gallery?.length ? [...row.gallery] : (row.image ? [row.image] : []),
    lead,
  })
  spuDetailTab.value = 'intro'
  spuFormVisible.value = true
}

function validateSpu() {
  if (!spuForm.name.trim() || !spuForm.category || !spuForm.audience || !spuForm.gallery.length) {
    showToast('请完整填写款式名称、商品分类、销售对象并上传商品图片')
    return false
  }
  if (!spuForm.spuId.trim()) {
    showToast('请填写 SPU 编码')
    return false
  }
  return true
}

function spuPayload() {
  const now = new Date().toISOString()
  return {
    id: spuForm.spuId.trim(),
    code: spuForm.spuId.trim(),
    name: spuForm.name.trim(),
    category: spuForm.category,
    ...(spuForm.lead?.subCategory ? { subCategory: spuForm.lead.subCategory } : {}),
    audience: spuForm.audience,
    intro: spuForm.intro.trim(),
    scenes: spuForm.scenes.trim(),
    priceDesc: spuForm.priceDesc.trim(),
    image: spuForm.gallery[0],
    gallery: [...spuForm.gallery],
    status: spuForm.lead?.status || '未上架',
    updatedAt: now,
  }
}

/** 无规格款式：只落款式档案，不产生 SKU、不涉及审核 */
async function saveSpuOnly() {
  const spu = spuPayload()
  const existing = await mock.get('spus', spu.id).catch(() => null)
  if (existing) await mock.update('spus', spu.id, { ...spu, skuCount: existing.skuCount || 0, createdAt: existing.createdAt })
  else await mock.create('spus', { ...spu, skuCount: 0, createdAt: spu.updatedAt })
}

async function submitSpu() {
  if (!validateSpu()) return
  spuSaving.value = true
  try {
    if (spuMode.value === 'create') {
      const { spuCodes } = await loadCodeBase()
      if (spuCodes.has(spuForm.spuId.trim())) {
        showToast('该 SPU 编码已存在，请换一个')
        return
      }
      await saveSpuOnly()
      showToast('款式已保存，请在款式行添加规格后上架销售')
    } else if (spuForm.lead) {
      const lead = spuForm.lead
      const spu = spuPayload()
      const sameCategory = spu.category === lead.category
      await submitProductApproval({
        action: 'spuEdit',
        before: lead,
        product: {
          ...lead,
          name: spu.name,
          category: spu.category,
          subCategory: sameCategory ? (lead.subCategory || '') : '',
          audience: spu.audience,
          intro: spu.intro,
          scenes: spu.scenes,
          priceDesc: spu.priceDesc,
          image: spu.image,
          gallery: spu.gallery,
          price: Number(productPrice({ category: spu.category, grams: lead.grams })),
          updatedAt: new Date().toISOString(),
        },
      })
      showToast('款式已提交风控审核，通过后同步该款式全部规格')
    } else {
      await saveSpuOnly()
      showToast('款式已保存，添加规格并上架后才对用户销售')
    }
    spuFormVisible.value = false
    listRef.value?.refresh()
    loadSummary()
  } finally {
    spuSaving.value = false
  }
}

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
  const [result, batchesResult, spuResult] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 1000 }),
    mock.query('inventoryBatches', { page: 1, pageSize: 10000 }),
    mock.query('spus', { page: 1, pageSize: 1000 }),
  ])
  const stockMap = aggregateBatches(batchesResult.list)
  summary.spuCount = spuResult.total
  summary.total = result.total
  summary.onShelf = result.list.filter((item) => item.status === '已上架').length
  summary.lowStock = result.list.filter((item) => {
    const entry = stockMap[item.id] || EMPTY_STOCK
    return entry.availablePieces > 0 && entry.availablePieces <= Number(item.threshold)
  }).length
}

function todayStamp() {
  const now = new Date()
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
}

/** 编码按当天日期 + 序号生成，SPU 形如 SPU-20261217、SKU 形如 SKU-20261217-01 */
function nextSpuCode(used) {
  const date = todayStamp()
  let code = `SPU-${date}`
  let seq = 1
  while (used.has(code)) code = `SPU-${date}${String(++seq).padStart(2, '0')}`
  return code
}
function nextSkuCode(used) {
  const date = todayStamp()
  let seq = 1
  let code = `SKU-${date}-${String(seq).padStart(2, '0')}`
  while (used.has(code)) code = `SKU-${date}-${String(++seq).padStart(2, '0')}`
  return code
}

async function loadCodeBase() {
  const [productResult, spuResult] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 10000 }),
    mock.query('spus', { page: 1, pageSize: 1000 }),
  ])
  return {
    skuCodes: new Set(productResult.list.map((item) => String(item.skuCode || item.id))),
    spuCodes: new Set(spuResult.list.map((item) => String(item.code || item.id))),
  }
}

function setCoverImage(index, target = spuForm.gallery) {
  const [image] = target.splice(index, 1)
  target.unshift(image)
}
function removeImage(index, target = spuForm.gallery) { target.splice(index, 1) }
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
async function onPickImages(event, target = spuForm.gallery) {
  const files = [...event.target.files]
  event.target.value = ''
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    if (file.size > 5 * 1024 * 1024) { showToast(`${file.name} 超过 5MB，已跳过`); continue }
    target.push(await compressImage(await readFileAsDataUrl(file)))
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
  showToast('规格已下架')
  listRef.value?.refresh()
  loadSummary()
}

async function batchToggle(status, clear) {
  if (!selectedRows.value.length) return
  const selected = selectedRows.value
  if (selected.some((row) => pendingApprovalForProduct(row.id))) {
    showToast('所选规格中有正在风控审核中的规格，请取消选择后再操作')
    return
  }
  if (status === '已上架') {
    const targets = selected.filter((row) => row.status !== '已上架')
    if (!targets.length) { showToast('所选规格均已是已上架状态'); return }
    for (const row of targets) await submitShelfApproval(row)
    showToast(`已提交 ${targets.length} 个规格上架审批，待风控审核`)
    clear()
    listRef.value?.refresh()
    loadSummary()
    return
  }
  const now = new Date().toISOString()
  await Promise.all(selected.map((row) => mock.update('products', row.id, { status, updatedAt: now })))
  showToast(`已批量下架 ${selected.length} 个规格`)
  clear()
  listRef.value?.refresh()
  loadSummary()
}

async function handleDraftQuery() {
  const draftId = route.query?.draftId
  if (!draftId) return
  await loadApprovals()
  if (!costContext.value) await loadRules()
  const draft = approvalById(String(draftId))
  const product = draft?.snapshot?.after?.product
  if (draft && draft.status === '草稿' && product) {
    await openEditSku({
      ...product,
      availablePieces: 0, availableGrams: 0, lockedPieces: 0, lockedGrams: 0,
    })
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
.product-cell { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.spu-group { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.spu-group strong { font-size: var(--fs-13); font-weight: 600; }
.product-lines { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.product-lines strong { font-size: var(--fs-13); font-weight: 600; white-space: nowrap; }
.product-title-line { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.product-title-line strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.code-text { color: var(--text-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: var(--fs-12); white-space: nowrap; }
.section-hint { margin-left: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.product-thumb { width: 48px; height: 48px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.product-thumb-sm { width: 36px; height: 36px; border-radius: var(--radius-sm); }
.price-link { padding: 0; border: none; background: none; color: var(--color-danger); font-family: inherit; font-size: var(--fs-13); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; }
.price-link:hover { text-decoration: underline; }
.is-loss { color: var(--color-danger); font-weight: 600; }
.is-thin { color: var(--color-warning); font-weight: 600; }
.is-healthy { color: var(--color-success); font-weight: 600; }
.sku-modal { gap: var(--space-md); }
.spu-summary { display: flex; gap: var(--space-md); padding: var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.spu-summary-thumb { flex: 0 0 56px; width: 56px; height: 56px; border-radius: var(--radius-sm); object-fit: cover; }
.spu-summary-body { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.spu-summary-title { display: flex; align-items: center; gap: var(--space-sm); font-size: var(--fs-14); }
.spu-summary-meta { display: flex; flex-wrap: wrap; gap: var(--space-xs) var(--space-lg); color: var(--text-secondary); font-size: var(--fs-12); }
.sku-toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.sku-toolbar .form-section-title { flex: 1; margin-bottom: 0; }
.sku-table { border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; }
.sku-row { display: grid; grid-template-columns: 190px minmax(150px, 1.1fr) 130px 52px; gap: var(--space-sm); align-items: center; padding: 8px var(--space-md); border-top: 1px solid var(--border-lighter); }
.sku-row:first-child { border-top: none; }
.sku-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.sku-table.is-edit .sku-row { grid-template-columns: 140px 130px 110px 120px 110px 120px; }
.sku-stock { display: flex; flex-direction: column; gap: 1px; font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.sku-stock small { color: var(--text-muted); }
.stock-line { display: inline-flex; align-items: baseline; gap: 2px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.stock-line strong { color: var(--text-main); font-size: var(--fs-13); font-weight: 600; }
.stock-line strong.is-low { color: var(--color-warning); }
.stock-line strong.is-empty { color: var(--color-danger); }
.stock-line.is-link { padding: 0; border: none; background: none; color: var(--color-warning); font-family: inherit; font-size: var(--fs-13); font-weight: 600; cursor: pointer; }
.stock-line.is-link:hover { text-decoration: underline; }
.stock-grams { color: var(--text-muted); font-size: var(--fs-12); }
.spu-form { gap: var(--space-md); }
.spu-form .form-section-title { margin-top: var(--space-sm); }
.uploader-hint { flex: 1 1 170px; max-width: 220px; margin: 0; color: var(--text-muted); font-size: var(--fs-12); line-height: 1.5; }
.status-switch { display: inline-flex; align-items: center; gap: 6px; padding: 2px 6px 2px 2px; border: none; border-radius: var(--radius-full); background: transparent; color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; cursor: pointer; }
.status-switch.is-locked { cursor: not-allowed; opacity: 0.6; }
.status-knob { position: relative; width: 28px; height: 16px; border-radius: var(--radius-full); background: var(--bg-muted); box-shadow: inset 0 0 0 1px var(--border-color); transition: background 0.15s; }
.status-knob::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2); transition: transform 0.15s; }
.status-switch.is-on .status-knob { background: var(--color-primary); }
.status-switch.is-on .status-knob::after { transform: translateX(12px); }
.status-switch.is-on .status-text { color: var(--color-primary); }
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
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.sort-value { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 24px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); }

.cell-actions { flex-wrap: nowrap; white-space: nowrap; }
</style>
