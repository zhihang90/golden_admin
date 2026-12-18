<template>
  <div class="approval-page">
    <div class="approval-head">
      <div>
        <h2>审批中心</h2>
        <p>统一查看与处理业务审批单，审批通过后变更才会写回正式数据并生效</p>
      </div>
    </div>

    <div class="tabs-bar">
      <button
        v-for="tab in TABS"
        :key="tab.key"
        class="tabs-item"
        :class="{ active: activeTab === tab.key }"
        type="button"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}<span class="tab-count">{{ tabCounts[tab.key] || 0 }}</span>
      </button>
    </div>

    <div class="filter-bar">
      <input v-model="filters.keyword" class="form-control filter-keyword" placeholder="搜索审批单号 / 业务名称 / 提交人" />
      <ProSelect v-model="filters.type" class="form-control filter-select">
        <option value="">全部审批类型</option>
        <option v-for="item in typeOptions" :key="item.code" :value="item.code">{{ item.name }}</option>
      </ProSelect>
      <ProSelect v-model="filters.status" class="form-control filter-select">
        <option value="">全部审批状态</option>
        <option v-for="item in STATUS_OPTIONS" :key="item" :value="item">{{ item }}</option>
      </ProSelect>
      <button class="btn btn-sm" type="button" @click="resetFilters">重置</button>
      <button class="btn btn-sm" type="button" @click="exportExcel('审批单')">导出 Excel</button>
    </div>

    <div class="table-card">
      <div v-if="loading" class="empty">
        <span class="spinner"></span>
        <span>审批单加载中…</span>
      </div>
      <div v-else-if="!pagedRows.length" class="empty">
        <strong class="empty-title">{{ emptyText }}</strong>
        <span>当前页签与筛选条件下没有审批单</span>
      </div>
      <template v-else>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="col-index">序号</th>
                <th class="col-id">审批单号</th>
                <th>审批类型</th>
                <th>业务对象</th>
                <th>提交人</th>
                <th>提交时间</th>
                <th>当前节点</th>
                <th>审批状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, idx) in pagedRows" :key="row.id">
                <td class="col-index">{{ (page - 1) * PAGE_SIZE + idx + 1 }}</td>
                <td class="col-monospaced">{{ row.id }}</td>
                <td>{{ row.typeName }}</td>
                <td>
                  <div class="biz-cell">
                    <span class="biz-name">{{ row.bizName }}</span>
                    <span class="biz-sub">{{ actionLabel(row.action) }} · {{ row.bizId }}</span>
                  </div>
                </td>
                <td>
                  <div class="biz-cell">
                    <span>{{ row.submitterName }}</span>
                    <span class="biz-sub">{{ row.submitterDept }}</span>
                  </div>
                </td>
                <td>{{ row.submittedAt ? formatDateTime(row.submittedAt) : '—' }}</td>
                <td>{{ row.status === '草稿' ? '—' : (currentNode(row)?.name || '—') }}</td>
                <td><span class="tag" :class="approvalStatusClass(row)">{{ approvalStatusText(row) }}</span></td>
                <td>
                  <div class="cell-actions">
                    <button class="btn btn-text" type="button" @click="openDetail(row)">查看</button>
                    <button
                      v-if="row.status === '待审批' && canAuditRow(row)"
                      class="btn btn-text"
                      type="button"
                      @click="openDetail(row)"
                    >审批</button>
                    <button
                      v-if="row.status === '待审批' && canWithdrawRow(row)"
                      class="btn btn-text danger"
                      type="button"
                      @click="askWithdraw(row)"
                    >撤回</button>
                    <button
                      v-if="row.status === '草稿' && canContinueDraftRow(row)"
                      class="btn btn-text"
                      type="button"
                      @click="continueEdit(row)"
                    >继续编辑</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="pager">
          <span class="pager-total">共 {{ filteredRows.length }} 条</span>
          <div class="pager-pages">
            <button class="page-btn" type="button" :disabled="page <= 1" @click="page -= 1">上一页</button>
            <span class="page-num">{{ page }} / {{ totalPages }}</span>
            <button class="page-btn" type="button" :disabled="page >= totalPages" @click="page += 1">下一页</button>
          </div>
        </div>
      </template>
    </div>

    <ProModal
      v-model:visible="detailVisible"
      title="审批单详情"
      width="960px"
      height="min(calc(100vh - 48px), 760px)"
    >
      <div v-if="activeDetail" class="detail-stack">
        <div class="detail-head">
          <div class="detail-tags">
            <span class="tag tag-info">{{ activeDetail.typeName }}</span>
            <span class="tag" :class="approvalStatusClass(activeDetail)">{{ approvalStatusText(activeDetail) }}</span>
            <span class="tag tag-gray">第 {{ activeDetail.version }} 版</span>
          </div>
          <h3>{{ activeDetail.bizName }}</h3>
          <span class="detail-id">{{ activeDetail.id }}</span>
        </div>

        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">业务对象</span><span class="desc-value">{{ activeDetail.bizName }}（{{ activeDetail.bizId }}）</span></div>
          <div class="desc-item"><span class="desc-label">审批动作</span><span class="desc-value">{{ actionLabel(activeDetail.action) }}</span></div>
          <div class="desc-item"><span class="desc-label">提交人</span><span class="desc-value">{{ activeDetail.submitterName }} · {{ activeDetail.submitterDept }}</span></div>
          <div class="desc-item"><span class="desc-label">提交时间</span><span class="desc-value">{{ activeDetail.submittedAt ? formatDateTime(activeDetail.submittedAt) : '未提交（草稿）' }}</span></div>
        </div>

        <section v-if="!isInventoryApproval" class="detail-section">
          <h3>变更对比</h3>
          <div class="compare-table">
            <div class="compare-row compare-head">
              <span>字段</span>
              <span>变更前</span>
              <span>变更后</span>
            </div>
            <div
              v-for="row in fieldDiffRows"
              :key="row.key"
              class="compare-row"
              :class="{ 'is-changed': row.changed }"
            >
              <span class="compare-label">{{ row.label }}</span>
              <span class="compare-before">{{ row.beforeText }}</span>
              <span class="compare-after">{{ row.afterText }}</span>
            </div>
          </div>
        </section>

        <section v-if="isInventoryApproval && inventoryDoc" class="detail-section">
          <h3>库存单据明细</h3>
          <div class="desc-grid inventory-doc-meta">
            <div class="desc-item"><span class="desc-label">单据号</span><span class="desc-value">{{ inventoryDoc.docNo }}</span></div>
            <div class="desc-item"><span class="desc-label">单据类型</span><span class="desc-value">{{ inventoryDoc.typeName }}<template v-if="inventoryDoc.subType"> · {{ inventoryDoc.subType }}</template></span></div>
            <div class="desc-item"><span class="desc-label">仓库</span><span class="desc-value">{{ inventoryDoc.warehouse }}</span></div>
            <div class="desc-item"><span class="desc-label">提交人</span><span class="desc-value">{{ inventoryDoc.createdByName }} · {{ formatDateTime(inventoryDoc.createdAt) }}</span></div>
            <div v-if="inventoryDoc.supplier" class="desc-item"><span class="desc-label">供应商</span><span class="desc-value">{{ inventoryDoc.supplier }}</span></div>
            <div v-if="inventoryDoc.relatedOrderNo" class="desc-item"><span class="desc-label">关联订单</span><span class="desc-value">{{ inventoryDoc.relatedOrderNo }}</span></div>
            <div v-if="inventoryDoc.reason" class="desc-item"><span class="desc-label">原因 / 备注</span><span class="desc-value">{{ inventoryDoc.reason }}</span></div>
          </div>
          <div class="inventory-doc-list">
            <div v-for="(item, index) in inventoryDoc.items" :key="index" class="inventory-doc-item">
              <div class="inventory-doc-head">
                <strong>{{ item.productName }} · {{ item.grams }}克</strong>
                <span v-if="inventoryDoc.docType === 'inbound'">{{ item.pieces }} 件 / {{ item.totalGrams }} 克 · 批次 {{ item.batchNo }} · 单位成本 ¥{{ money(item.unitCost) }}/克 · 总成本 ¥{{ money(item.totalCost) }}</span>
                <span v-else-if="inventoryDoc.docType === 'outbound'">{{ item.pieces }} 件 · 批次方式 {{ item.batchMode }}<template v-if="item.batchId">（{{ item.batchId }}）</template></span>
                <span v-else>账面 {{ item.bookPieces }} 件 → 实盘 {{ item.actualPieces }} 件 · 差异 {{ item.diffPieces > 0 ? '+' : '' }}{{ item.diffPieces }} 件</span>
              </div>
              <div v-if="inventoryDoc.docType === 'outbound' && item.allocations?.length" class="inventory-allocation-list">
                <span v-for="alloc in item.allocations" :key="alloc.batchId" class="inventory-chip">
                  {{ alloc.batchNo }}：{{ alloc.pieces }} 件 / {{ alloc.grams }}克 · ¥{{ money(alloc.unitCost) }}/克 · 成本 ¥{{ money(alloc.costAmount) }}
                </span>
              </div>
              <div v-else-if="inventoryDoc.docType === 'outbound'" class="inventory-doc-empty">审核通过后按 FIFO 先进先出扣减批次并结转成本</div>
            </div>
          </div>
        </section>

        <section class="detail-section">
          <h3>审批进度</h3>
          <div class="chain-list">
            <div v-for="(node, index) in activeDetail.chain" :key="node.key || index" class="chain-item">
              <span class="chain-index">{{ index + 1 }}</span>
              <div class="chain-main">
                <div class="chain-head">
                  <strong>{{ node.name }}</strong>
                  <span class="tag" :class="chainTagClass(node)">{{ chainStatusText(node, index) }}</span>
                </div>
                <div class="chain-meta">
                  {{ node.roleLabel }}审批
                  <template v-if="node.handlerName"> · 处理人 {{ node.handlerName }}</template>
                  <template v-if="node.handledAt"> · {{ formatDateTime(node.handledAt) }}</template>
                </div>
                <p v-if="node.opinion" class="chain-opinion">审核意见：{{ node.opinion }}</p>
              </div>
            </div>
          </div>
        </section>

        <section v-if="canAuditDetail" class="detail-section">
          <h3>审批处理</h3>
          <textarea
            v-model="opinion"
            class="form-control review-input"
            rows="3"
            placeholder="请填写审核意见，驳回时必须填写原因"
          ></textarea>
        </section>
      </div>

      <template #footer>
        <button class="btn" type="button" @click="detailVisible = false">关闭</button>
        <button
          v-if="activeDetail && activeDetail.status === '草稿' && canContinueDraftRow(activeDetail)"
          class="btn btn-primary"
          type="button"
          @click="continueEdit(activeDetail)"
        >继续编辑</button>
        <template v-if="canAuditDetail">
          <button class="btn btn-danger" type="button" :disabled="detailProcessing" @click="onReject">
            {{ detailProcessing ? '处理中…' : '驳回' }}
          </button>
          <button class="btn btn-primary" type="button" :disabled="detailProcessing" @click="onApprove">
            {{ detailProcessing ? '处理中…' : '通过' }}
          </button>
        </template>
      </template>
    </ProModal>

    <ProModal
      v-model:visible="withdrawVisible"
      title="撤回审批"
      width="440px"
      confirm-text="确认撤回"
      :confirm-loading="withdrawing"
      @confirm="confirmWithdraw"
    >
      <p v-if="withdrawTarget" class="withdraw-text">
        确认撤回商品「{{ withdrawTarget.bizName }}」的审批申请？撤回后正式数据保持不变，可继续修改后重新提交。
      </p>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { exportExcel } from '../../../framework/utils/export.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { mock, PRODUCT_CATEGORY_NAMES, PRODUCT_AUDIENCE_NAMES } from '../mock.js'
import {
  APPROVAL_ACTION_LABELS,
  APPROVAL_STATUS,
  APPROVAL_TYPES,
  approvalById,
  approvalStatusClass,
  approvalStatusText,
  approveApproval,
  currentNode,
  loadApprovals,
  rejectApproval,
  useApprovals,
  withdrawApproval,
} from '../approval-store.js'

const PAGE_SIZE = 8
const TABS = [
  { key: 'pending', label: '待我审批' },
  { key: 'mine', label: '我发起的' },
  { key: 'done', label: '已处理' },
]
const STATUS_OPTIONS = [
  APPROVAL_STATUS.DRAFT,
  APPROVAL_STATUS.PENDING,
  APPROVAL_STATUS.APPROVED,
  APPROVAL_STATUS.REJECTED,
  APPROVAL_STATUS.WITHDRAWN,
]
const TYPE_OPTIONS = Object.values(APPROVAL_TYPES).map((item) => ({ code: item.code, name: item.name }))
const typeOptions = TYPE_OPTIONS

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const { rows, loading } = useApprovals()

const activeTab = ref('pending')
const filters = reactive({ keyword: '', type: '', status: '' })
const page = ref(1)
const ruleNames = ref({})

function defaultTab() {
  if (auth.state.role === 'risk' || auth.state.role === 'super_admin') return 'pending'
  return 'mine'
}

function actionLabel(action) {
  return APPROVAL_ACTION_LABELS[action] || '变更'
}

function visibleRows() {
  const role = auth.state.role
  return rows.value.filter((row) => {
    if (role === 'super_admin') return true
    if (row.submitterRole === role) return true
    return (row.chain || []).some((node) => node.role === role)
  })
}

function matchTab(row, tab) {
  const role = auth.state.role
  if (tab === 'pending') {
    if (row.status !== APPROVAL_STATUS.PENDING) return false
    return role === 'super_admin' || currentNode(row)?.role === role
  }
  if (tab === 'mine') {
    if (role === 'super_admin' && row.status === APPROVAL_STATUS.DRAFT) return true
    return row.submitterRole === role
  }
  const finished = [APPROVAL_STATUS.APPROVED, APPROVAL_STATUS.REJECTED, APPROVAL_STATUS.WITHDRAWN].includes(row.status)
  if (!finished) return false
  if (role === 'super_admin') return true
  return row.submitterRole === role || (row.chain || []).some((node) => node.handlerRole === role)
}

const tabCounts = computed(() => {
  const scoped = visibleRows()
  return Object.fromEntries(TABS.map((tab) => [tab.key, scoped.filter((row) => matchTab(row, tab.key)).length]))
})

const filteredRows = computed(() => {
  const keyword = filters.keyword.trim().toLowerCase()
  return visibleRows()
    .filter((row) => matchTab(row, activeTab.value))
    .filter((row) => !filters.type || row.type === filters.type)
    .filter((row) => !filters.status || row.status === filters.status)
    .filter((row) => {
      if (!keyword) return true
      return [row.id, row.bizName, row.submitterName, row.typeName]
        .some((value) => String(value || '').toLowerCase().includes(keyword))
    })
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / PAGE_SIZE)))
const pagedRows = computed(() => filteredRows.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))

const emptyText = computed(() => {
  const tab = TABS.find((item) => item.key === activeTab.value)
  return `暂无${tab?.label || ''}的审批单`
})

watch([activeTab, () => filters.keyword, () => filters.type, () => filters.status], () => {
  page.value = 1
})
watch(totalPages, (max) => {
  if (page.value > max) page.value = max
})

function resetFilters() {
  Object.assign(filters, { keyword: '', type: '', status: '' })
}

function canAuditRow(row) {
  const role = auth.state.role
  if (!row || row.status !== APPROVAL_STATUS.PENDING) return false
  if (role === 'super_admin') return true
  return auth.hasPermission('approval:audit') && currentNode(row)?.role === role
}

function canWithdrawRow(row) {
  if (!row || row.status !== APPROVAL_STATUS.PENDING) return false
  const role = auth.state.role
  return role === 'super_admin' || (row.submitterRole === role && auth.hasPermission('approval:submit'))
}

function canContinueDraftRow(row) {
  if (!row || row.status !== APPROVAL_STATUS.DRAFT) return false
  const role = auth.state.role
  return role === 'super_admin' || row.submitterRole === role
}

/* ---------- 详情弹层 ---------- */

const detailVisible = ref(false)
const detailId = ref('')
const opinion = ref('')
const detailProcessing = ref(false)

const activeDetail = computed(() => (detailId.value ? approvalById(detailId.value) : null))

function openDetail(row) {
  detailId.value = row?.id || ''
  opinion.value = ''
  detailVisible.value = true
}

const canAuditDetail = computed(() => canAuditRow(activeDetail.value))

function stripHtml(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
}

function shortText(value, max = 72) {
  const text = stripHtml(value)
  if (!text) return '—'
  return text.length > max ? `${text.slice(0, max)}…` : text
}

const FIELD_DEFS = [
  { key: 'name', label: '商品名称' },
  { key: 'category', label: '商品分类', format: (value) => PRODUCT_CATEGORY_NAMES[value] || value || '-' },
  { key: 'audience', label: '销售对象', format: (value) => PRODUCT_AUDIENCE_NAMES[value] || value || '-' },
  { key: 'status', label: '商品状态', format: (value) => value || '-' },
  { key: 'grams', label: '克重（克）', format: (value) => `${value}克` },
  { key: 'ruleId', label: '销售定价规则', format: (value) => ruleNames.value[value] || value || '-' },
  { key: 'price', label: '售价（元）', format: (value) => `¥${money(value)}` },
  { key: 'stock', label: '库存', format: (value) => value ?? '-' },
  { key: 'threshold', label: '预警阈值', format: (value) => value ?? '-' },
  { key: 'gallery', label: '商品图片', format: (value) => `${(value || []).length} 张` },
  { key: 'intro', label: '产品介绍', html: true },
  { key: 'scenes', label: '场景展示', html: true },
  { key: 'priceDesc', label: '价格说明', html: true },
]

const isInventoryApproval = computed(() => activeDetail.value?.bizType === 'inventory')
const inventoryDoc = computed(() => activeDetail.value?.snapshot?.after?.doc || null)

const fieldDiffRows = computed(() => {
  const snapshot = activeDetail.value?.snapshot
  if (!snapshot?.after?.product) return []
  const before = snapshot.before?.product || null
  const after = snapshot.after.product
  return FIELD_DEFS.map((def) => {
    const rawBefore = before ? before[def.key] : undefined
    const rawAfter = after[def.key]
    const same = before ? JSON.stringify(rawBefore ?? '') === JSON.stringify(rawAfter ?? '') : false
    const formatText = (raw) => {
      if (raw === undefined || raw === null || raw === '') return '—'
      if (def.html) return shortText(raw)
      return def.format ? def.format(raw) : String(raw)
    }
    return {
      key: def.key,
      label: def.label,
      beforeText: before ? formatText(rawBefore) : '—',
      afterText: formatText(rawAfter),
      changed: !before || !same,
    }
  })
})

function chainStatusText(node, index) {
  if (node.status === '待处理' && activeDetail.value?.status === APPROVAL_STATUS.PENDING && index === activeDetail.value.currentNode) {
    return '进行中'
  }
  return node.status
}

function chainTagClass(node) {
  if (node.status === '已通过') return 'tag-success'
  if (node.status === '已驳回') return 'tag-danger'
  if (node.status === '待处理' && activeDetail.value?.currentNode === activeDetail.value?.chain?.indexOf(node)) return 'tag-warning'
  return 'tag-gray'
}

async function onApprove() {
  if (!activeDetail.value) return
  detailProcessing.value = true
  try {
    await approveApproval(activeDetail.value.id, { opinion: opinion.value })
    detailVisible.value = false
    showToast('审批已通过，变更已生效')
  } catch (error) {
    showToast(error?.message || '审批操作失败')
  } finally {
    detailProcessing.value = false
  }
}

async function onReject() {
  if (!activeDetail.value) return
  if (!opinion.value.trim()) {
    showToast('请填写驳回原因')
    return
  }
  detailProcessing.value = true
  try {
    await rejectApproval(activeDetail.value.id, { opinion: opinion.value })
    detailVisible.value = false
    showToast('已驳回该审批单')
  } catch (error) {
    showToast(error?.message || '驳回操作失败')
  } finally {
    detailProcessing.value = false
  }
}

function continueEdit(row) {
  if (!row) return
  detailVisible.value = false
  router.push({ path: '/admin/product-list', query: { draftId: row.id } })
}

/* ---------- 撤回 ---------- */

const withdrawVisible = ref(false)
const withdrawTarget = ref(null)
const withdrawing = ref(false)

function askWithdraw(row) {
  withdrawTarget.value = row
  withdrawVisible.value = true
}

async function confirmWithdraw() {
  if (!withdrawTarget.value) return
  withdrawing.value = true
  try {
    await withdrawApproval(withdrawTarget.value.id)
    withdrawVisible.value = false
    showToast('审批已撤回')
  } catch (error) {
    showToast(error?.message || '撤回失败')
  } finally {
    withdrawing.value = false
  }
}

/* ---------- 路由参数与数据加载 ---------- */

async function handleRouteQuery() {
  const query = route.query || {}
  if (query.tab && TABS.some((tab) => tab.key === query.tab)) activeTab.value = String(query.tab)
  if (query.status) filters.status = String(query.status)
  if (query.approvalId) {
    await loadApprovals()
    const target = approvalById(String(query.approvalId))
    if (target) openDetail(target)
  }
  if (Object.keys(query).length) router.replace({ path: route.path })
}

async function loadRuleNames() {
  const result = await mock.query('salePremiumRules', { page: 1, pageSize: 100 })
  ruleNames.value = Object.fromEntries(result.list.map((item) => [item.id, item.name]))
}

onMounted(async () => {
  loadRuleNames().catch(() => {})
  await loadApprovals().catch(() => {})
  if (!route.query.tab) activeTab.value = defaultTab()
  await handleRouteQuery()
})

onActivated(async () => {
  await loadApprovals(true).catch(() => {})
  if (Object.keys(route.query || {}).length) await handleRouteQuery()
})

watch(() => route.query, (query) => {
  if (query && Object.keys(query).length) handleRouteQuery()
})

watch(() => auth.state.role, () => {
  detailVisible.value = false
  withdrawVisible.value = false
  activeTab.value = defaultTab()
  page.value = 1
  loadApprovals(true).catch(() => {})
})
</script>

<style scoped>
.approval-page { display: flex; flex-direction: column; gap: var(--space-md); }
.approval-head h2 { margin: 0; font-size: var(--fs-18); font-weight: 600; color: var(--text-main); }
.approval-head p { margin: 4px 0 0; color: var(--text-muted); font-size: var(--fs-13); }
.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  margin-left: var(--space-xs);
  padding: 0 5px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  color: var(--text-muted);
  font-size: var(--fs-12);
  font-weight: 400;
}
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.filter-bar {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex-wrap: wrap;
  padding: var(--space-md) var(--space-lg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.filter-keyword { width: 280px; }
.filter-select { width: 160px; }
.table-card {
  overflow: hidden;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.col-index { width: 64px; color: var(--text-muted); font-variant-numeric: tabular-nums; text-align: center; }
.col-id { width: 160px; }
.col-actions { width: 170px; text-align: right; }
.col-actions .cell-actions { justify-content: flex-end; }
.biz-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.biz-name { color: var(--text-main); font-weight: 500; }
.biz-sub { color: var(--text-muted); font-size: var(--fs-12); }
.empty-title { color: var(--text-main); font-size: var(--fs-14); font-weight: 500; }
.page-num { padding: 0 var(--space-sm); color: var(--text-secondary); font-size: var(--fs-13); font-variant-numeric: tabular-nums; }

/* ---------- 详情 ---------- */
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-head { display: flex; flex-direction: column; gap: var(--space-sm); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-tags { display: flex; align-items: center; gap: var(--space-xs); flex-wrap: wrap; }
.detail-head h3 { margin: 0; color: var(--text-main); font-size: var(--fs-16); line-height: 1.5; }
.detail-id { color: var(--text-muted); font-family: var(--font-mono); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); color: var(--text-main); font-size: var(--fs-14); font-weight: 600; }
.compare-table { overflow: hidden; border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.compare-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-md);
  padding: 10px var(--space-lg);
  border-bottom: 1px solid var(--border-lighter);
  font-size: var(--fs-13);
  line-height: 1.6;
}
.compare-row:last-child { border-bottom: none; }
.compare-head { background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); }
.compare-label { color: var(--text-secondary); }
.compare-before { color: var(--text-muted); word-break: break-word; }
.compare-after { color: var(--text-main); word-break: break-word; }
.compare-row.is-changed { background: color-mix(in srgb, var(--color-warning-soft) 55%, transparent); }
.compare-row.is-changed .compare-after { color: var(--text-main); font-weight: 500; }
.compare-before em,
.compare-after em { margin-right: 4px; color: var(--text-muted); font-style: normal; font-size: var(--fs-12); }
.compare-before em:not(:first-child),
.compare-after em:not(:first-child) { margin-left: var(--space-md); }
.compare-empty { padding: var(--space-lg); color: var(--text-muted); font-size: var(--fs-13); text-align: center; }
.new-tag { color: var(--color-primary); font-size: var(--fs-12); }
.chain-list { display: flex; flex-direction: column; gap: var(--space-md); }
.chain-item { display: flex; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.chain-index {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: var(--fs-12);
  font-weight: 600;
}
.chain-main { display: flex; flex: 1; flex-direction: column; gap: 4px; min-width: 0; }
.chain-head { display: flex; align-items: center; gap: var(--space-sm); }
.chain-head strong { color: var(--text-main); font-size: var(--fs-13); }
.chain-meta { color: var(--text-muted); font-size: var(--fs-12); }
.chain-opinion { margin: 4px 0 0; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.review-input { width: 100%; resize: vertical; }
.withdraw-text { margin: 0; color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }

.inventory-doc-meta { margin-bottom: var(--space-md); }
.inventory-doc-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.inventory-doc-item { padding: var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.inventory-doc-head { display: flex; flex-direction: column; gap: var(--space-xs); font-size: var(--fs-13); }
.inventory-doc-head span { color: var(--text-secondary); font-size: var(--fs-12); }
.inventory-allocation-list { display: flex; flex-wrap: wrap; gap: var(--space-sm); margin-top: var(--space-sm); }
.inventory-chip { padding: 2px 8px; border-radius: var(--radius-sm); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-12); }
.inventory-doc-empty { margin-top: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); }
</style>
