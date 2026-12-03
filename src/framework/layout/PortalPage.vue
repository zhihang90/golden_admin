<template>
  <div class="portal" :class="{ 'is-embedded': embedded }">
    <main class="portal-main">
      <header class="portal-header">
        <div class="header-text">
          <h1>工作台</h1>
          <span class="today-chip">今天 · {{ todayText }}</span>
        </div>
        <div class="header-side">
          <span class="update-time">{{ updatedText }}</span>
          <button class="refresh-btn" type="button" :disabled="loading" @click="loadCounts(true)">
            <span class="refresh-icon" :class="{ spinning: loading }">↻</span>
            {{ loading ? '统计中' : '刷新' }}
          </button>
        </div>
      </header>

      <section class="summary-band">
        <div class="summary-main">
          <span class="summary-label">待办总数</span>
          <strong class="summary-value">{{ totalText }}</strong>
          <span class="summary-unit">项</span>
        </div>
      </section>

      <div class="todo-groups">
        <div v-if="visibleItems.length" class="card-grid">
          <button
            v-for="item in visibleItems"
            :key="item.key"
            class="todo-card"
            :class="`domain-${item.domain}`"
            type="button"
            @click="openItem(item)"
          >
            <strong class="card-count" :class="{ 'is-zero': !loading && counts[item.key] === 0 }">
              {{ countText(counts[item.key]) }}
            </strong>
            <span class="card-label">{{ item.label }}</span>
          </button>
        </div>

        <div v-else class="portal-empty">
          <strong>暂无可处理事项</strong>
          <span>当前账号没有可见的待办项，或所有业务数据为空。</span>
        </div>
      </div>

      <section v-if="quickLinks.length" class="quick-section">
        <h2 class="group-title">快捷入口</h2>
        <div class="quick-grid">
          <button
            v-for="link in quickLinks"
            :key="link.page"
            class="quick-item"
            type="button"
            @click="goPage(link.page)"
          >
            <span class="quick-icon">
              <component :is="menuIcons[link.icon]" v-if="menuIcons[link.icon]" :size="15" />
            </span>
            <span>{{ link.label }}</span>
          </button>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
/**
 * 工作台：只回答「今天有多少待办、分别在哪里」。
 * 结构固定为四块：页头 → 待办总览 → 待办卡片（单层四列网格）→ 快捷入口，每块只承担一件事。
 * 待办卡片不设分组标题，业务域靠「顶部色带 + 数值同色」与排列顺序区分。
 * 经营趋势、热销商品、支付渠道等周期分析统一在「运营报表 / 经营看板」，
 * 订单状态分布属于销售订单列表的能力，本站不再重复统计。
 */
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../permission/auth.js'
import { showToast } from '../utils/toast.js'
import { menuIcons } from '../icons/menu-icons.js'
import { mock } from '../../apps/demo/mock.js'

const props = defineProps({
  nav: { type: Object, required: true },
  basePath: { type: String, required: true },
  embedded: { type: Boolean, default: true },
})

const TODO_GROUPS = [
  {
    key: 'trade',
    label: '交易与履约',
    items: [
      { key: 'delivery', label: '待发货订单', dataset: 'salesOrders', status: '待发货', page: 'delivery-pending', permission: 'logistics:view' },
      { key: 'aftersale', label: '待审核售后', dataset: 'afterSales', status: '待审核', page: 'sale-aftersale', permission: 'trade:view' },
    ],
  },
  {
    key: 'finance',
    label: '财务结算',
    items: [
      { key: 'saleReconcilePending', label: '待对账销售单', dataset: 'saleReconciles', status: '待对账', page: 'finance-sale-reconcile', permission: 'finance:view' },
      { key: 'saleReconcileDiff', label: '销售对账差异', dataset: 'saleReconciles', status: '有差异', page: 'finance-sale-reconcile', permission: 'finance:view' },
      { key: 'refund', label: '待处理退款', dataset: 'refundFlows', status: '待处理', page: 'finance-refund', permission: 'finance:view' },
    ],
  },
  {
    key: 'risk',
    label: '风控与会员',
    items: [
      { key: 'riskOrder', label: '待处理风控订单', dataset: 'riskOrders', status: '待处理', page: 'risk-order', permission: 'risk:view' },
      { key: 'memberVerify', label: '待审核实名认证', dataset: 'memberVerifyRecords', status: '审核中', page: 'member-verify', permission: 'member:view' },
    ],
  },
]

const QUICK_PAGES = ['product-list', 'price-realtime', 'member-list', 'data-sale-report']

const router = useRouter()
const { hasPermission } = useAuth()

const counts = reactive({})
const loading = ref(true)
const updatedAt = ref('')

const todayText = computed(() => {
  const now = new Date()
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()]
  return `${now.getMonth() + 1}月${now.getDate()}日 ${weekday}`
})

const visibleGroups = computed(() =>
  TODO_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasPermission(item.permission)),
    }))
    .filter((group) => group.items.length)
)

// 扁平化为单一网格，仍按原业务域顺序排列（交易与履约 → 财务结算 → 风控与会员），
// 并把业务域 key 带在每张卡上，用于着色
const visibleItems = computed(() =>
  visibleGroups.value.flatMap((group) => group.items.map((item) => ({ ...item, domain: group.key })))
)

function flattenNavItems() {
  const map = new Map()
  for (const menu of Object.values(props.nav?.menus || {})) {
    for (const group of menu.groups || []) {
      for (const item of group.items || []) map.set(item.page, item)
    }
  }
  return map
}

const quickLinks = computed(() => {
  const map = flattenNavItems()
  return QUICK_PAGES
    .map((page) => map.get(page))
    .filter((item) => item && hasPermission(item.permission))
})

function formatClock() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `更新于 ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}
const updatedText = computed(() => updatedAt.value || '正在统计数据')

function countText(value) {
  if (loading.value) return '—'
  if (value === null || value === undefined) return '—'
  return String(value)
}

const totalText = computed(() => {
  if (loading.value) return '—'
  let sum = 0
  for (const group of visibleGroups.value) {
    for (const item of group.items) {
      const value = counts[item.key]
      if (value === null || value === undefined) return '—'
      sum += value
    }
  }
  return String(sum)
})

async function loadCounts(manual = false) {
  const items = visibleGroups.value.flatMap((group) => group.items)
  if (!items.length) {
    loading.value = false
    updatedAt.value = formatClock()
    return
  }
  loading.value = true
  const datasets = new Set(items.map((item) => item.dataset))
  const tables = {}
  await Promise.all([...datasets].map(async (name) => {
    try {
      const result = await mock.query(name, { page: 1, pageSize: 10000 })
      tables[name] = result.list
    } catch (error) {
      console.error('[Workspace] 待办数量加载失败', name, error)
      tables[name] = null
    }
  }))
  for (const item of items) {
    const rows = tables[item.dataset]
    counts[item.key] = rows
      ? rows.filter((row) => row.status === item.status).length
      : null
  }
  loading.value = false
  updatedAt.value = formatClock()
  if (manual) showToast('待办数量已刷新')
}

function openItem(item) {
  router.push({
    path: `${props.basePath}/${item.page}`,
    query: item.status ? { status: item.status } : {},
  })
}

function goPage(page) {
  router.push(`${props.basePath}/${page}`)
}

let firstActivation = true
onMounted(() => loadCounts())
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  loadCounts()
})
</script>

<style scoped>
.portal {
  background: var(--bg-page);
  min-height: 100%;
}
.portal.is-embedded {
  height: 100%;
  overflow-y: auto;
}
.portal-main {
  max-width: 1080px;
  margin: 0 auto;
  padding: var(--space-xl) var(--space-xl) 48px;
}
.portal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-lg);
  flex-wrap: wrap;
}
.header-text {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  flex-wrap: wrap;
}
.header-text h1 {
  margin: 0;
  font-size: var(--fs-24);
  font-weight: 600;
  color: var(--text-main);
}
.today-chip {
  padding: 3px var(--space-sm);
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: var(--fs-12);
  font-variant-numeric: tabular-nums;
}
.header-side {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}
.update-time {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  height: 30px;
  padding: 0 var(--space-md);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: var(--fs-12);
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}
.refresh-btn:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.refresh-btn:disabled {
  cursor: progress;
  color: var(--text-muted);
}
.refresh-icon {
  display: inline-block;
  font-size: var(--fs-14);
  line-height: 1;
}
.refresh-icon.spinning {
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.summary-band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xl);
  flex-wrap: wrap;
  margin-top: var(--space-lg);
  padding: var(--space-lg) var(--space-xl);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.summary-main {
  display: flex;
  align-items: baseline;
  gap: var(--space-sm);
}
.summary-label {
  color: var(--text-muted);
  font-size: var(--fs-13);
}
.summary-value {
  color: var(--color-primary);
  font-size: 32px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.summary-unit {
  color: var(--text-muted);
  font-size: var(--fs-12);
}

.todo-groups {
  margin-top: var(--space-2xl);
}
.group-title {
  margin: 0 0 var(--space-md);
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--text-main);
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-md);
}
.todo-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  min-height: 96px;
  padding: var(--space-lg) var(--space-md);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  text-align: center;
  cursor: pointer;
  transition: border-color 0.2s;
}
/* 业务域色带：卡片顶部 3px 色条 + 数值同色。
   使用固定的 info / success / warning 语义色，不跟随可切换的品牌主色，避免撞色 */
.todo-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 3px;
  background: var(--domain-color);
}
.domain-trade { --domain-color: var(--color-info); }
.domain-finance { --domain-color: var(--color-success); }
.domain-risk { --domain-color: var(--color-warning); }
.todo-card:hover {
  border-color: var(--domain-color);
}
.card-label {
  color: var(--text-secondary);
  font-size: var(--fs-13);
}
.todo-card:hover .card-label {
  color: var(--domain-color);
}
.card-count {
  color: var(--domain-color);
  font-size: 28px;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.card-count.is-zero {
  color: var(--text-muted);
}
.portal-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-sm);
  padding: 48px var(--space-xl);
  border: 1px dashed var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
}
.portal-empty strong {
  color: var(--text-main);
  font-size: var(--fs-16);
}
.portal-empty span {
  color: var(--text-muted);
  font-size: var(--fs-13);
}

.quick-section {
  margin-top: var(--space-2xl);
}
.quick-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: var(--space-md);
}
.quick-item {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-md) var(--space-lg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}
.quick-item:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.quick-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: var(--radius-sm);
  background: var(--color-primary-soft);
  color: var(--color-primary);
  flex: none;
}

@media (max-width: 900px) {
  .card-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .portal-main { padding: var(--space-lg) var(--space-md) 32px; }
  .summary-band { padding: var(--space-md) var(--space-lg); }
  .card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 460px) {
  .card-grid { grid-template-columns: 1fr; }
}
</style>
