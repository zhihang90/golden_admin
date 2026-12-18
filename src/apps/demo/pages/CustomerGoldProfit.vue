<template>
  <div class="profit-page">
    <section class="overview-grid">
      <div class="card summary-card">
        <div class="card-head">
          <span class="card-title">持仓收益汇总</span>
          <span class="card-caption">按当前持仓与实时金价计算</span>
        </div>
        <div class="card-body">
          <div class="summary-grid">
            <div v-for="item in summaryCards" :key="item.key" class="summary-item">
              <span class="summary-label" :class="{ 'has-tip': item.tip }">
                {{ item.label }}
                <span v-if="item.tip" class="summary-tip-icon" aria-hidden="true">i</span>
                <span v-if="item.tip" class="summary-tip-text" role="tooltip">{{ item.tip }}</span>
              </span>
              <strong class="summary-value" :class="item.tone">{{ item.value }}<em v-if="item.unit">{{ item.unit }}</em></strong>
            </div>
          </div>
        </div>
      </div>

      <div class="card rank-card">
        <div class="card-head">
          <span class="card-title">购金克重 TOP 10</span>
          <span class="card-caption">按累计持仓克重排序，不受下方筛选影响</span>
        </div>
        <div class="card-body">
          <div v-if="topHolders.length" class="rank-list">
            <div v-for="(item, index) in topHolders" :key="item.id" class="rank-row">
              <span class="rank-no" :class="{ 'is-top': index < 3 }">{{ index + 1 }}</span>
              <div class="rank-main">
                <div class="rank-line">
                  <strong class="rank-name">{{ memberName(item) || '未实名' }}</strong>
                  <span class="rank-grams">{{ item.grams }} 克</span>
                  <span class="rank-profit" :class="profitOf(item) >= 0 ? 'is-up' : 'is-down'">
                    {{ profitOf(item) >= 0 ? '+' : '-' }}¥{{ money(Math.abs(profitOf(item))) }}
                  </span>
                </div>
                <div class="rank-bar"><i :style="{ width: barWidth(item) }"></i></div>
              </div>
            </div>
          </div>
          <p v-else class="empty-tip">暂无客户购金记录。</p>
        </div>
      </div>
    </section>

    <ListPage
      ref="listRef"
      title="客户购金收益"
      description="按客户汇总累计购金克重、购入成本与当前持仓浮动收益"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无客户购金数据"
    >
      <template #actions>
        <button v-permission="'member:view'" class="btn btn-secondary" type="button" @click="exportRows">导出</button>
      </template>
      <template #cell-member="{ row }">
        <div class="member-cell">
          <strong>{{ memberName(row) || '未实名' }}</strong>
          <span class="sub">{{ row.phone }}</span>
        </div>
      </template>
      <template #cell-customerType="{ value }">
        <span class="tag" :class="value === 'enterprise' ? 'tag-info' : 'tag-gray'">{{ value === 'enterprise' ? '企业客户' : '个人客户' }}</span>
      </template>
      <template #cell-memberLevel="{ row }">
        <span v-if="row.memberLevel" class="tag tag-gray">{{ row.memberLevel.label }}</span>
        <span v-else class="sub">无等级</span>
      </template>
      <template #cell-grams="{ value }">{{ value }} 克</template>
      <template #cell-cost="{ value }">¥{{ money(value) }}</template>
      <template #cell-estimate="{ row }">
        <span v-if="Number(row.grams) > 0">¥{{ money(estimateOf(row)) }}</span>
        <span v-else class="sub">无持仓</span>
      </template>
      <template #cell-profit="{ row }">
        <strong v-if="Number(row.grams) > 0" class="profit-cell" :class="profitOf(row) >= 0 ? 'is-up' : 'is-down'">
          {{ profitOf(row) >= 0 ? '+' : '-' }}¥{{ money(Math.abs(profitOf(row))) }}
        </strong>
        <span v-else class="sub">-</span>
      </template>
      <template #cell-profitRate="{ row }">
        <span v-if="Number(row.grams) > 0" class="profit-cell" :class="profitOf(row) >= 0 ? 'is-up' : 'is-down'">
          {{ profitRateOf(row) >= 0 ? '+' : '' }}{{ profitRateOf(row) }}%
        </span>
        <span v-else class="sub">-</span>
      </template>
      <template #cell-lastBuyAt="{ value }">{{ value ? formatDateTime(value) : '-' }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions"><button class="btn btn-text" type="button" @click="openMember(row)">查看客户</button></div>
      </template>
    </ListPage>
  </div>
</template>

<script setup>
/**
 * 客户购金收益：把客户详情里的持仓估值卡扩到平台全量视角。
 *
 * 口径（与客户列表的会员详情保持一致）：
 * - 购入总价 = 计入持仓的销售订单金额合计，排除待支付、已取消，以及已退款与售后已完成（同意）的订单
 * - 预估市值 = 累计持仓克重 × 上金所实时金价，金价刷新时同步更新
 * - 预估收益 = 预估市值 − 购入总价，为持仓浮动盈亏，需变现后到账，不代表实际成交
 * - 加权收益率 = 预估收益 ÷ 购入总价，不能取各客户收益率的简单平均
 */
import { computed, onActivated, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { memberLevels, mock, paginateRows, roundMoney, summarizeMember } from '../mock.js'
import { liveGold, startLiveGold } from '../liveGold.js'

const router = useRouter()
const listRef = ref(null)

const memberLevelOptions = [
  ...memberLevels
    .filter((level) => level.group === 'individual' && level.status === '启用')
    .sort((a, b) => a.sort - b.sort)
    .map((level) => ({ label: `${level.code} ${level.name}`, value: level.code })),
  { label: '无等级', value: 'none' },
]

const fields = computed(() => [
  { key: 'userName', label: '客户名称', placeholder: '个人姓名 / 企业名称' },
  { key: 'phone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'customerType', label: '客户类型', type: 'select', options: [
    { label: '个人客户', value: 'individual' },
    { label: '企业客户', value: 'enterprise' },
  ] },
  { key: 'scope', label: '统计范围', type: 'select', options: [
    { label: '有购金记录', value: 'holding' },
    { label: '全部客户', value: 'all' },
  ] },
  { key: 'sort', label: '排序方式', type: 'select', options: [
    { label: '预估收益 高→低', value: 'profitDesc' },
    { label: '预估收益 低→高', value: 'profitAsc' },
    { label: '累计克重 高→低', value: 'gramsDesc' },
    { label: '购入总价 高→低', value: 'costDesc' },
    { label: '收益率 高→低', value: 'rateDesc' },
  ] },
  { key: 'memberLevel', label: '客户等级', type: 'select', options: memberLevelOptions },
])

const columns = [
  { key: 'member', label: '客户', minWidth: 170 },
  { key: 'customerType', label: '客户类型', width: 95 },
  { key: 'memberLevel', label: '客户等级', width: 110 },
  { key: 'grams', label: '累计克重', width: 105, align: 'right' },
  { key: 'cost', label: '购入总价', width: 125, align: 'right' },
  { key: 'estimate', label: '预估市值', width: 125, align: 'right' },
  { key: 'profit', label: '预估收益', width: 135, align: 'right' },
  { key: 'profitRate', label: '收益率', width: 95, align: 'right' },
  { key: 'lastBuyAt', label: '最近购金', width: 145 },
  { key: 'actions', label: '操作', width: 95, align: 'right' },
]

function memberName(row) {
  if (row.customerType === 'enterprise') return row.enterpriseKyc?.companyName || row.name || ''
  return row.realNameAuth?.name || row.latestVerifyRecord?.name || ''
}

/** 已退款与售后已完成（同意）的订单：商品与款项已退回，不再计入客户持仓 */
function refundedOrderIds(refundFlows = [], afterSales = []) {
  return new Set([
    ...refundFlows.filter((item) => item.status === '已退款').map((item) => item.orderId),
    ...afterSales.filter((item) => item.status === '已完成' && item.result === '同意').map((item) => item.orderId),
  ])
}

/** 计入持仓的销售订单：未付款、已取消不算；已退款、售后已完成的不算 */
function isHoldingOrder(order, refunded) {
  return !['待支付', '已取消'].includes(order.status) && !refunded.has(order.id)
}

/** 按客户汇总持仓克重、购入总价与最近购金时间 */
function aggregateHolding(orders = []) {
  let grams = 0
  let cost = 0
  let lastBuyAt = ''
  orders.forEach((order) => {
    grams += (order.items || []).reduce((sum, item) => sum + Number(item.grams || 0) * Number(item.quantity || 0), 0)
    cost += Number(order.totalAmount || 0)
    const at = order.paidAt || order.createdAt
    if (at && (!lastBuyAt || new Date(at) > new Date(lastBuyAt))) lastBuyAt = at
  })
  return { grams: roundMoney(grams), cost: roundMoney(cost), lastBuyAt }
}

/* 市值与收益跟随实时金价，页面不刷新也会随金价跳动 */
function estimateOf(row) {
  return roundMoney(Number(row.grams || 0) * Number(liveGold.price))
}
function profitOf(row) {
  return roundMoney(estimateOf(row) - Number(row.cost || 0))
}
function profitRateOf(row) {
  const cost = Number(row.cost || 0)
  return cost > 0 ? Math.round((profitOf(row) / cost) * 10000) / 100 : 0
}

/* 汇总与排行榜只统计有持仓的客户，避免大量未购金客户稀释整体收益率 */
const holderSource = ref([])
const totals = computed(() => {
  const rows = holderSource.value
  const grams = roundMoney(rows.reduce((sum, row) => sum + Number(row.grams || 0), 0))
  const cost = roundMoney(rows.reduce((sum, row) => sum + Number(row.cost || 0), 0))
  const estimate = roundMoney(grams * Number(liveGold.price))
  const profit = roundMoney(estimate - cost)
  const rate = cost > 0 ? Math.round((profit / cost) * 10000) / 100 : 0
  return { members: rows.length, grams, cost, estimate, profit, rate }
})

/** 汇总指标：说明文案统一收进「i」提示，避免卡片下方堆叠小字 */
const summaryCards = computed(() => {
  const value = totals.value
  return [
    { key: 'members', label: '持仓客户', value: String(value.members), unit: '人', tip: '有购金记录的客户数量，不含从未下单的客户。' },
    { key: 'grams', label: '累计持仓克重', value: String(value.grams), unit: '克', tip: '客户累计买入的黄金克重合计，已排除已退款与售后已完成的订单。' },
    { key: 'cost', label: '购入总价', value: `¥${money(value.cost)}`, tip: '客户累计买入金额合计，口径与累计持仓克重一致。' },
    { key: 'estimate', label: '预估市值', value: `¥${money(value.estimate)}`, tip: '累计持仓克重 × 上金所实时金价，金价刷新时同步更新。' },
    { key: 'profit', label: '预估收益', value: `${value.profit >= 0 ? '+' : '-'}¥${money(Math.abs(value.profit))}`, tone: value.profit >= 0 ? 'is-up' : 'is-down', tip: '预估市值 − 购入总价，为持仓浮动盈亏，需变现后到账，不代表实际成交。' },
    { key: 'rate', label: '加权收益率', value: `${value.rate >= 0 ? '+' : ''}${value.rate}%`, tone: value.rate >= 0 ? 'is-up' : 'is-down', tip: '预估收益 ÷ 购入总价，按整体金额加权，不是各客户收益率的简单平均。' },
  ]
})

const topHolders = computed(() =>
  [...holderSource.value].sort((a, b) => Number(b.grams) - Number(a.grams)).slice(0, 10)
)
const maxGrams = computed(() => Number(topHolders.value[0]?.grams || 0))
function barWidth(row) {
  if (!maxGrams.value) return '0%'
  return `${Math.max(3, Math.round((Number(row.grams) / maxGrams.value) * 100))}%`
}

function sortRows(rows, sort) {
  const by = {
    profitDesc: (a, b) => profitOf(b) - profitOf(a),
    profitAsc: (a, b) => profitOf(a) - profitOf(b),
    gramsDesc: (a, b) => Number(b.grams) - Number(a.grams),
    costDesc: (a, b) => Number(b.cost) - Number(a.cost),
    rateDesc: (a, b) => profitRateOf(b) - profitRateOf(a),
  }
  return [...rows].sort(by[sort] || by.profitDesc)
}

/** 当前筛选命中的行数，导出范围与列表筛选保持一致 */
let latestRows = []

async function request(params) {
  const { page = 1, pageSize = 20, ...filters } = params
  const [memberResult, salesResult, verifyResult, refundResult, afterSaleResult] = await Promise.all([
    mock.query('members', { page: 1, pageSize: 10000, sorter: { field: 'registeredAt', order: 'desc' } }),
    mock.query('salesOrders', { page: 1, pageSize: 10000 }),
    mock.query('memberVerifyRecords', { page: 1, pageSize: 10000 }),
    mock.query('refundFlows', { page: 1, pageSize: 10000 }),
    mock.query('afterSales', { page: 1, pageSize: 10000 }),
  ])

  const refunded = refundedOrderIds(refundResult.list, afterSaleResult.list)
  const ordersByMember = new Map()
  salesResult.list.filter((order) => isHoldingOrder(order, refunded)).forEach((order) => {
    const key = String(order.memberId || '')
    if (!ordersByMember.has(key)) ordersByMember.set(key, [])
    ordersByMember.get(key).push(order)
  })

  const allRows = memberResult.list.map((member) => {
    const base = summarizeMember(member, salesResult.list, verifyResult.list)
    const holding = aggregateHolding(ordersByMember.get(String(member.id)) || [])
    return { ...base, grams: holding.grams, cost: holding.cost, lastBuyAt: holding.lastBuyAt }
  })
  holderSource.value = allRows.filter((row) => Number(row.grams) > 0)

  const phone = String(filters.phone || '').trim()
  const userName = String(filters.userName || '').trim().toLowerCase()
  const rows = allRows.filter((row) => {
    if ((filters.scope || 'holding') !== 'all' && !(Number(row.grams) > 0)) return false
    if (phone && !String(row.phone || '').includes(phone)) return false
    if (userName && !memberName(row).toLowerCase().includes(userName)) return false
    if (filters.customerType && row.customerType !== filters.customerType) return false
    if (filters.memberLevel && (row.memberLevel?.code || 'none') !== filters.memberLevel) return false
    return true
  })
  latestRows = sortRows(rows, filters.sort || 'profitDesc')
  return paginateRows(latestRows, page, pageSize)
}

/* 导出沿用原型内其他列表的做法：按当前筛选范围提示导出结果 */
function exportRows() {
  if (!latestRows.length) {
    showToast('当前筛选条件下没有可导出的客户数据')
    return
  }
  showToast(`已导出 ${latestRows.length} 位客户的购金收益，范围与当前筛选一致`)
}

/** 跳到客户列表并直接打开该客户详情，复用客户列表已有的 memberId 入参 */
function openMember(row) {
  router.push({ path: '/admin/member-list', query: { memberId: row.id } })
}

onMounted(() => {
  startLiveGold()
})
onActivated(() => {
  listRef.value?.refresh()
})
</script>

<style scoped>
.overview-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--content-gutter);
  margin-bottom: var(--content-gutter);
}
.summary-card .card-head,
.rank-card .card-head { align-items: baseline; }
.card-caption { color: var(--text-muted); font-size: var(--fs-12); }

/* 左侧汇总卡：6 个指标两列排布，用分隔线而非嵌套卡片 */
.summary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.summary-item { display: flex; flex-direction: column; gap: 4px; padding: var(--space-lg); }
.summary-item:nth-child(odd) { padding-left: 0; border-right: 1px solid var(--border-light); }
.summary-item:nth-child(even) { padding-right: 0; }
.summary-item:nth-child(-n+4) { border-bottom: 1px solid var(--border-light); }
.summary-label { position: relative; display: inline-flex; align-items: center; gap: var(--space-xs); color: var(--text-muted); font-size: var(--fs-13); }
.summary-label.has-tip { cursor: help; }
.summary-tip-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--text-muted);
  opacity: 0.45;
  font-size: 9px;
  font-style: normal;
  font-weight: 500;
  line-height: 1;
  transition: opacity 0.15s ease, color 0.15s ease;
}
.summary-label:hover .summary-tip-icon { color: var(--color-primary); opacity: 1; }
.summary-value { color: var(--text-main); font-size: var(--fs-20); font-weight: 600; line-height: 1.4; font-variant-numeric: tabular-nums; }
.summary-value em { margin-left: 3px; color: var(--text-muted); font-size: var(--fs-13); font-style: normal; font-weight: 400; }
/* 指标说明：悬浮指标名称以气泡展示，不再单独渲染「i」图标 */
.summary-tip-text {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 20;
  width: max-content;
  max-width: 240px;
  padding: 5px 8px;
  border-radius: var(--radius-sm);
  background: var(--text-main);
  color: var(--bg-card);
  font-size: var(--fs-12);
  font-style: normal;
  font-weight: 400;
  line-height: 1.5;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.15s ease;
}
.summary-label:hover .summary-tip-text,
.summary-label:focus-within .summary-tip-text {
  opacity: 1;
  visibility: visible;
}

/* 右侧 TOP 10：单列 10 行，与左侧卡片高度对齐 */
.rank-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.rank-row { display: flex; align-items: flex-start; gap: var(--space-sm); min-width: 0; }
.rank-no {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: var(--radius-sm);
  background: var(--bg-muted);
  color: var(--text-muted);
  font-size: var(--fs-12);
  font-weight: 600;
}
.rank-no.is-top { background: var(--color-primary-soft); color: var(--color-primary); }
.rank-main { flex: 1; min-width: 0; }
.rank-line { display: flex; align-items: baseline; gap: var(--space-sm); min-width: 0; }
.rank-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--fs-13); font-weight: 500; }
.rank-grams { flex: none; color: var(--text-main); font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.rank-profit { flex: none; width: 92px; text-align: right; font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.rank-bar { margin-top: 4px; height: 4px; border-radius: var(--radius-full); background: var(--bg-muted); overflow: hidden; }
.rank-bar i { display: block; height: 100%; border-radius: var(--radius-full); background: var(--color-primary); }

.member-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.member-cell strong { font-weight: 500; }
.member-cell .sub,
.sub { color: var(--text-muted); font-size: var(--fs-12); }
.profit-cell { font-variant-numeric: tabular-nums; }
.profit-cell.is-up,
.rank-profit.is-up,
.summary-value.is-up { color: var(--color-danger); }
.profit-cell.is-down,
.rank-profit.is-down,
.summary-value.is-down { color: var(--color-success); }
.cell-actions { display: flex; justify-content: flex-end; }
.empty-tip { color: var(--text-muted); font-size: var(--fs-13); }

@media (max-width: 1280px) {
  .overview-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
  .summary-grid { grid-template-columns: minmax(0, 1fr); }
  .summary-grid .summary-item { padding-left: 0; padding-right: 0; border-right: none; }
  .summary-grid .summary-item:not(:last-child) { border-bottom: 1px solid var(--border-light); }
}
</style>
