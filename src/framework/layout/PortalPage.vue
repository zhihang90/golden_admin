<template>
  <div class="portal" :class="{ 'is-embedded': embedded }">
    <main class="portal-main">
      <section class="summary-band">
        <div class="summary-main">
          <span class="summary-label">待办总数</span>
          <strong class="summary-value">{{ totalText }}</strong>
          <span class="summary-unit">项</span>
        </div>
      </section>

      <div class="portal-top">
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

        <aside class="portal-rail">
          <SiteMessagePanel />
        </aside>

        <BusinessAnalytics class="portal-analytics" />
      </div>
    </main>
  </div>
</template>

<script setup>
/**
 * 首页：先回答「今天做了什么、有多少待办、分别在哪里」。
 * 结构固定为三块：页头 → 经营指标 → 待办总览与待办卡片（单行横向滚动）。
 * 待办卡片不设分组标题，业务域靠「顶部色带 + 数值同色」与排列顺序区分。
 * 销售趋势、热销商品、支付方式等周期分析已并入本页；
 * 运营报表仅保留销售对账。
 */
import { computed, onActivated, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../permission/auth.js'
import BusinessAnalytics from './BusinessAnalytics.vue'
import SiteMessagePanel from '../../apps/demo/workspace/SiteMessagePanel.vue'
import { mock } from '../../apps/demo/mock.js'

const props = defineProps({
  basePath: { type: String, required: true },
  embedded: { type: Boolean, default: true },
})

const TODO_GROUPS = [
  {
    key: 'trade',
    label: '交易中心',
    items: [
      { key: 'delivery', label: '待发货订单', dataset: 'salesOrders', status: '待发货', page: 'delivery-pending', permission: 'logistics:view' },
    ],
  },
  {
    key: 'finance',
    label: '财务结算',
    items: [
      { key: 'saleReconcilePending', label: '待对账批次', dataset: 'saleReconciles', status: '待对账', page: 'reconcile-pending', permission: 'finance:view' },
      { key: 'saleReconcileDiff', label: '对账差异批次', dataset: 'saleReconciles', status: '有差异', page: 'reconcile-diff', permission: 'finance:view' },
    ],
  },
  {
    key: 'risk',
    label: '风控与会员',
    items: [
      { key: 'riskOrder', label: '待处理风控订单', dataset: 'riskOrders', status: '待处理', page: 'risk-order', permission: 'risk:view' },
      { key: 'memberVerify', label: '认证中会员', dataset: 'memberVerifyRecords', status: '认证中', page: 'member-verify', permission: 'member:view' },
    ],
  },
]

const router = useRouter()
const { hasPermission } = useAuth()

const counts = reactive({})
const loading = ref(true)

const visibleGroups = computed(() =>
  TODO_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasPermission(item.permission)),
    }))
    .filter((group) => group.items.length)
)

// 扁平化为单一网格，仍按原业务域顺序排列（交易中心 → 财务结算 → 风控与会员），
// 并把业务域 key 带在每张卡上，用于着色
const visibleItems = computed(() =>
  visibleGroups.value.flatMap((group) => group.items.map((item) => ({ ...item, domain: group.key })))
)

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

async function loadCounts() {
  const items = visibleGroups.value.flatMap((group) => group.items)
  if (!items.length) {
    loading.value = false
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
}

function openItem(item) {
  router.push({
    path: `${props.basePath}/${item.page}`,
    query: item.status ? { status: item.status } : {},
  })
}

let firstActivation = true
onMounted(loadCounts)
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
  background: var(--bg-card);
  min-height: 100%;
}
.portal.is-embedded {
  height: 100%;
  overflow-y: auto;
}
.portal-main {
  max-width: 1240px;
  margin: 0 auto;
  padding: var(--space-xl) var(--space-xl) 48px;
}

.summary-band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xl);
  flex-wrap: wrap;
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

.portal-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  grid-template-areas:
    "todo rail"
    "analytics rail";
  align-items: start;
  margin-top: var(--space-2xl);
}
.todo-groups {
  grid-area: todo;
  min-width: 0;
}
.portal-rail {
  grid-area: rail;
  min-width: 0;
}
.portal-analytics {
  grid-area: analytics;
  min-width: 0;
  margin-top: var(--space-xl);
}
.card-grid {
  display: flex;
  gap: var(--space-md);
  overflow-x: auto;
  padding-bottom: var(--space-xs);
}
.todo-card {
  position: relative;
  overflow: hidden;
  flex: 1 0 132px;
  min-width: 132px;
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

@media (max-width: 1360px) {
  .portal-top {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "todo"
      "rail"
      "analytics";
  }
  .portal-rail {
    margin-top: var(--space-xl);
  }
  .portal-analytics {
    margin-top: 0;
  }
}
@media (max-width: 720px) {
  .portal-main { padding: var(--space-lg) var(--space-md) 32px; }
  .summary-band { padding: var(--space-md) var(--space-lg); }
}
</style>
