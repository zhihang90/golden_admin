<template>
  <div class="sge-page">
    <!-- 行情报价 -->
    <section class="card">
      <div class="card-head">
        <div class="head-main">
          <span class="card-title">行情报价</span>
          <span class="card-hint">点击合约行可带入下单区；买价绿、卖价红，涨跌按国内习惯红涨绿跌</span>
        </div>
        <div class="type-tabs">
          <button
            v-for="tab in MARKET_TABS"
            :key="tab"
            class="type-tab"
            :class="{ active: marketTab === tab }"
            type="button"
            @click="marketTab = tab"
          >{{ tab }}</button>
        </div>
      </div>
      <div class="quote-scroll">
        <table class="quote-table">
          <thead>
            <tr>
              <th class="col-index">序号</th>
              <th class="align-left">合约</th>
              <th>最新价</th>
              <th>涨跌</th>
              <th>涨跌幅</th>
              <th>买一价</th>
              <th>买一量</th>
              <th>卖一价</th>
              <th>卖一量</th>
              <th>最高</th>
              <th>最低</th>
              <th>成交量（手）</th>
              <th>成交金额（亿元）</th>
              <th v-if="isDelayMarket">持仓量（手）</th>
              <th class="align-center">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, index) in quoteRows"
              :key="item.contract.code"
              class="quote-row"
              :class="{ 'is-active': form.contractCode === item.contract.code }"
              @click="selectContract(item.contract.code)"
            >
              <td class="col-index">{{ index + 1 }}</td>
              <td class="align-left cell-contract">
                <strong>{{ item.contract.code }}</strong>
                <span>{{ item.contract.name }}</span>
              </td>
              <td class="num latest">{{ money(item.quote.latest) }}</td>
              <td class="num" :class="changeClass(item.change)">{{ signed(item.change) }}</td>
              <td class="num" :class="changeClass(item.change)">{{ signedPercent(item.changePercent) }}</td>
              <td class="num bid">{{ money(item.quote.bidPrice) }}</td>
              <td class="num volume">{{ item.quote.bidVolume }}</td>
              <td class="num ask">{{ money(item.quote.askPrice) }}</td>
              <td class="num volume">{{ item.quote.askVolume }}</td>
              <td class="num">{{ money(item.quote.high) }}</td>
              <td class="num">{{ money(item.quote.low) }}</td>
              <td class="num">{{ money(item.quote.volume, { maxDigits: 0 }) }}</td>
              <td class="num">{{ money(item.turnover) }}</td>
              <td v-if="isDelayMarket" class="num">{{ money(item.quote.openInterest, { maxDigits: 0 }) }}</td>
              <td class="align-center">
                <button class="btn btn-text btn-sm" type="button" @click.stop="selectContract(item.contract.code)">下单</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 会员交易状态：先看报价，再看账户可用额度，最后下单 -->
    <section class="card status-card">
      <div class="card-head">
        <div class="head-main">
          <span class="card-title">会员交易状态</span>
          <span class="card-hint">{{ account?.memberName || '安盛华黄金交易会员' }} · {{ account?.memberType || '综合类会员' }} · {{ account?.seat || '自营席位' }}</span>
        </div>
        <span class="head-updated">行情每 3 秒刷新 · 更新时间 {{ updatedAtText }}</span>
      </div>
      <div class="card-body">
        <div class="status-strip">
          <div class="status-item">
            <span class="status-label tip" data-tip="上金所当前交易状态，只有「连续交易」时段才接受报单">上金所市场状态</span>
            <span class="tag" :class="marketStatus.tagClass">{{ marketStatus.text }}</span>
          </div>
          <div class="status-item">
            <span class="status-label tip" data-tip="今日已成交的买入合计，含现货实盘与延期交收">今日买入</span>
            <span class="status-value">{{ money(todayBuyGrams, { maxDigits: 0 }) }} 克</span>
            <span class="status-sub">¥{{ money(todayBuyAmount) }}</span>
          </div>
          <div class="status-item">
            <span class="status-label tip" data-tip="账户里还能用于新委托的资金，已扣除成交扣款与保证金占用">可用资金</span>
            <span class="status-value">¥{{ money(account?.available) }}</span>
          </div>
          <div class="status-item">
            <span class="status-label tip" data-tip="已下单但尚未成交的买入委托先占住的资金：成交后转为实际扣款，撤单后立即释放；现货实盘全额冻结，延期交收按保证金比例冻结">委托冻结</span>
            <span class="status-value">¥{{ money(frozenAmount) }}</span>
          </div>
          <div class="status-item">
            <span class="status-label tip" data-tip="已成交的延期交收持仓占用的保证金，平仓后释放；现货实盘为全额交易，不产生保证金占用">保证金占用</span>
            <span class="status-value">¥{{ money(account?.marginOccupied) }}</span>
          </div>
          <div class="status-item">
            <span class="status-label tip tip-right" data-tip="买入成交并完成入库的金料克重，可用于提货或投入生产">金料库存</span>
            <span class="status-value">{{ money(account?.stockGrams, { maxDigits: 0 }) }} 克</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 下单区 -->
    <section class="card">
      <div class="card-head">
        <div class="head-main">
          <span class="card-title">买入 / 卖出</span>
          <span class="card-hint">{{ current.name }}：每手 {{ current.unitGrams }} 克，单笔 {{ current.minLots }}–{{ current.maxLots }} 手</span>
        </div>
        <span class="head-updated">{{ current.marketType }} · {{ current.marginRate >= 1 ? '全额资金占用' : `保证金比例 ${percent(current.marginRate)}` }}</span>
      </div>
      <div class="card-body">
        <div class="trade-row">
          <div class="trade-field field-contract">
            <label class="field-label">合约</label>
            <ProSelect v-model="form.contractCode" class="form-control">
              <option v-for="item in contracts" :key="item.code" :value="item.code">{{ item.code }} {{ item.name }}</option>
            </ProSelect>
          </div>

          <div class="trade-field field-direction">
            <label class="field-label">买卖方向</label>
            <div class="dir-switch">
              <button
                class="dir-btn buy"
                :class="{ active: form.direction === '买入' }"
                type="button"
                @click="form.direction = '买入'"
              >买入</button>
              <button
                class="dir-btn sell"
                :class="{ active: form.direction === '卖出' }"
                type="button"
                @click="form.direction = '卖出'"
              >卖出</button>
            </div>
            <span class="field-hint">{{ form.direction === '买入' ? '买入金料' : '卖出平仓' }}</span>
          </div>

          <div class="trade-field field-price">
            <label class="field-label">价格</label>
            <UnitInput
              :model-value="isMarketOrder ? '' : form.price"
              unit="元/克"
              :step="0.01"
              :min="0"
              :disabled="isMarketOrder"
              :placeholder="isMarketOrder ? '按对手价成交' : '请输入委托价'"
              @input="onPriceInput"
            />
            <span class="field-hint">
              <template v-if="isMarketOrder">市价委托无需填价</template>
              <template v-else>涨停 {{ money(limitUp) }} / 跌停 {{ money(limitDown) }}</template>
            </span>
          </div>

          <div class="trade-field field-lots">
            <label class="field-label">数量</label>
            <UnitInput v-model="form.lots" unit="手" :min="1" :step="1" />
            <span class="field-hint">= {{ money(estimateGrams, { maxDigits: 0 }) }} 克</span>
          </div>

          <div class="trade-field field-instruction">
            <label class="field-label">指令类型</label>
            <ProSelect v-model="form.instruction" class="form-control">
              <option v-for="item in INSTRUCTIONS" :key="item.value" :value="item.value">{{ item.value }}</option>
            </ProSelect>
            <span class="field-hint">{{ instructionTip }}</span>
          </div>

          <div class="trade-field field-amount">
            <label class="field-label">预估金额</label>
            <strong class="amount-value">¥{{ money(estimateAmount) }}</strong>
            <span class="field-hint">
              <template v-if="current.marginRate < 1">占用保证金 ¥{{ money(requiredAmount) }}</template>
              <template v-else>成交后全额扣减可用资金</template>
            </span>
          </div>

          <div class="trade-actions">
            <button class="btn btn-sm" type="button" @click="resetForm">清空</button>
            <button class="btn btn-primary btn-sm" type="button" @click="openConfirm">下单</button>
          </div>
        </div>
      </div>
    </section>

    <!-- 委托 / 成交 / 入库 -->
    <section class="card">
      <div class="card-head tabs-head">
        <StatusTabs v-model="activeTab" :tabs="tabs" />
        <button class="btn btn-sm" type="button" @click="exportExcel(activeTab === 'order' ? '委托记录' : activeTab === 'trade' ? '成交记录' : '入库记录')">导出 Excel</button>
      </div>
      <div class="card-body table-body">
        <div v-if="activeTab === 'order'" class="filter-bar">
          <ProSelect v-model="orderFilters.contractCode" class="form-control filter-select">
            <option value="">全部合约</option>
            <option v-for="item in contracts" :key="item.code" :value="item.code">{{ item.code }}</option>
          </ProSelect>
          <ProSelect v-model="orderFilters.status" class="form-control filter-select">
            <option value="">全部状态</option>
            <option v-for="item in ORDER_STATUSES" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
          <ProSelect v-model="orderFilters.direction" class="form-control filter-select">
            <option value="">全部方向</option>
            <option value="买入">买入</option>
            <option value="卖出">卖出</option>
          </ProSelect>
          <button v-if="hasOrderFilter" class="btn btn-text btn-sm" type="button" @click="resetOrderFilters">重置</button>
          <span class="filter-count">共 {{ filteredOrders.length }} 条</span>
        </div>

        <ProTable
          v-if="activeTab === 'order'"
          :columns="orderColumns"
          :data="pagedOrders"
          :page="orderPager.page"
          :page-size="orderPager.size"
          :total="filteredOrders.length"
          :column-setting="false"
          empty-text="今日暂无委托"
          @update:page="orderPager.page = $event"
          @update:page-size="orderPager.size = $event; orderPager.page = 1"
        >
          <template #cell-price="{ row }">
            <span :class="{ 'text-muted': !row.price }">{{ row.price ? money(row.price) : '市价' }}</span>
          </template>
          <template #cell-direction="{ value }">
            <span class="dir-text" :class="value === '买入' ? 'is-buy' : 'is-sell'">{{ value }}</span>
          </template>
          <template #cell-lots="{ value }">{{ value }}</template>
          <template #cell-filledLots="{ value }">{{ value }}</template>
          <template #cell-status="{ value }">
            <span class="tag" :class="orderStatusClass(value)">{{ value }}</span>
          </template>
          <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
          <template #cell-actions="{ row }">
            <button
              v-if="canCancel(row)"
              class="btn btn-text btn-sm danger"
              type="button"
              @click="cancelOrder(row)"
            >撤单</button>
            <span v-else class="text-muted">—</span>
          </template>
        </ProTable>

        <ProTable
          v-else-if="activeTab === 'trade'"
          :columns="tradeColumns"
          :data="pagedTrades"
          :page="tradePager.page"
          :page-size="tradePager.size"
          :total="trades.length"
          :column-setting="false"
          empty-text="今日暂无成交"
          @update:page="tradePager.page = $event"
          @update:page-size="tradePager.size = $event; tradePager.page = 1"
        >
          <template #cell-direction="{ value }">
            <span class="dir-text" :class="value === '买入' ? 'is-buy' : 'is-sell'">{{ value }}</span>
          </template>
          <template #cell-price="{ value }">{{ money(value) }}</template>
          <template #cell-amount="{ value }">{{ money(value) }}</template>
          <template #cell-grams="{ value }">{{ money(value, { maxDigits: 0 }) }}</template>
          <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
        </ProTable>

        <ProTable
          v-else
          :columns="stockColumns"
          :data="pagedStockIns"
          :page="stockPager.page"
          :page-size="stockPager.size"
          :total="stockIns.length"
          :column-setting="false"
          empty-text="暂无入库记录"
          @update:page="stockPager.page = $event"
          @update:page-size="stockPager.size = $event; stockPager.page = 1"
        >
          <template #cell-grams="{ value }">{{ money(value, { maxDigits: 0 }) }}</template>
          <template #cell-status="{ value }">
            <span class="tag" :class="value === '已入库' ? 'tag-success' : 'tag-warning'">{{ value }}</span>
          </template>
          <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
        </ProTable>
      </div>
    </section>

    <ProModal
      v-model:visible="confirmVisible"
      title="确认委托"
      width="480px"
      confirm-text="确认下单"
      :confirm-loading="submitting"
      @confirm="submitOrder"
    >
      <div class="confirm-list">
        <div class="confirm-row">
          <span>合约</span>
          <strong>{{ current.code }} {{ current.name }}</strong>
        </div>
        <div class="confirm-row">
          <span>买卖方向</span>
          <strong class="dir-text" :class="form.direction === '买入' ? 'is-buy' : 'is-sell'">{{ form.direction }}</strong>
        </div>
        <div class="confirm-row">
          <span>指令类型</span>
          <strong>{{ form.instruction }}</strong>
        </div>
        <div class="confirm-row">
          <span>委托价</span>
          <strong>{{ money(estimatePrice) }} 元/克</strong>
        </div>
        <div class="confirm-row">
          <span>委托数量</span>
          <strong>{{ form.lots }} 手（{{ money(estimateGrams, { maxDigits: 0 }) }} 克）</strong>
        </div>
        <div class="confirm-row">
          <span>预估金额</span>
          <strong>¥{{ money(estimateAmount) }}</strong>
        </div>
        <div class="confirm-row">
          <span>资金占用</span>
          <strong>¥{{ money(requiredAmount) }}</strong>
        </div>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import ProTable from '../../../framework/components/ProTable.vue'
import StatusTabs from '../../../framework/components/StatusTabs.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { exportExcel } from '../../../framework/utils/export.js'
import { mock } from '../mock.js'

/* ---------- 常量 ---------- */

const MARKET_TABS = ['现货实盘', '延期交收']

// 指令类型说明，对应上金所竞价交易的限价 / 市价指令
const INSTRUCTIONS = [
  { value: '普通限价', tip: '按委托价或更优价成交，未成交部分继续挂单' },
  { value: '限价FOK', tip: '按委托价立即全部成交，否则整笔撤销' },
  { value: '限价FAK', tip: '按委托价立即成交，剩余部分自动撤销' },
  { value: '市价FOK', tip: '按对手价立即全部成交，否则整笔撤销' },
  { value: '市价FAK', tip: '按对手价立即成交，剩余部分自动撤销' },
]

/* ---------- 状态 ---------- */

const contracts = ref([])
const contractMap = computed(() => Object.fromEntries(contracts.value.map((item) => [item.code, item])))
const quotes = ref({})
const account = ref(null)
const orders = ref([])
const trades = ref([])
const stockIns = ref([])

const marketTab = ref('现货实盘')
const activeTab = ref('order')
const confirmVisible = ref(false)
const submitting = ref(false)
const updatedAt = ref(new Date())

const autoPrice = ref(true)
const form = reactive({
  contractCode: 'Au99.99',
  direction: '买入',
  price: 0,
  lots: 1,
  instruction: '普通限价',
})

let timer = null
let serial = 100

/* ---------- 基础派生 ---------- */

const current = computed(() => contractMap.value[form.contractCode] || contracts.value[0] || {})
const isMarketOrder = computed(() => String(form.instruction).startsWith('市价'))
const instructionTip = computed(() => INSTRUCTIONS.find((item) => item.value === form.instruction)?.tip || '')

function quoteOf(code) {
  return quotes.value[code] || { latest: 0, bidPrice: 0, bidVolume: 0, askPrice: 0, askVolume: 0, high: 0, low: 0, volume: 0, openInterest: 0 }
}

const isDelayMarket = computed(() => marketTab.value === '延期交收')

// 今日买入汇总：只统计买入方向的现货成交克重与金额
const todayBuyTrades = computed(() => trades.value.filter((row) => row.direction === '买入'))
const todayBuyGrams = computed(() => todayBuyTrades.value.reduce((sum, row) => sum + Number(row.grams || 0), 0))
const todayBuyAmount = computed(() => round2(todayBuyTrades.value.reduce((sum, row) => sum + Number(row.amount || 0), 0)))

const limitUp = computed(() => round2(Number(current.value.prevSettle || 0) * (1 + Number(current.value.limitRate || 0))))
const limitDown = computed(() => round2(Number(current.value.prevSettle || 0) * (1 - Number(current.value.limitRate || 0))))

const estimatePrice = computed(() => {
  const quote = quoteOf(form.contractCode)
  if (isMarketOrder.value) return form.direction === '买入' ? quote.askPrice : quote.bidPrice
  return Number(form.price) || 0
})
const estimateGrams = computed(() => (Number(form.lots) || 0) * Number(current.value.unitGrams || 0))
const estimateAmount = computed(() => round2(estimatePrice.value * estimateGrams.value))
const requiredAmount = computed(() => {
  const rate = Number(current.value.marginRate || 0)
  return rate >= 1 ? estimateAmount.value : round2(estimateAmount.value * rate)
})

// 未成交的买入委托按剩余手数占用资金
const frozenAmount = computed(() => orders.value
  .filter((row) => row.direction === '买入' && canCancel(row))
  .reduce((sum, row) => {
    const contract = contractMap.value[row.contractCode]
    if (!contract) return sum
    const price = Number(row.price) || Number(quoteOf(row.contractCode).latest)
    const remainLots = Math.max(0, Number(row.lots) - Number(row.filledLots))
    const amount = price * remainLots * Number(contract.unitGrams)
    return sum + (Number(contract.marginRate) >= 1 ? amount : amount * Number(contract.marginRate))
  }, 0))

const quoteRows = computed(() => contracts.value
  .filter((contract) => contract.marketType === marketTab.value)
  .map((contract) => {
    const quote = quoteOf(contract.code)
    const change = round2(quote.latest - Number(contract.prevSettle))
    return {
      contract,
      quote,
      change,
      changePercent: contract.prevSettle ? round2((change / Number(contract.prevSettle)) * 100) : 0,
      // 成交金额按成交量 × 每手克重 × 最新价折算，亿元展示，便于跨合约比较规模
      turnover: round2((Number(quote.volume) * Number(contract.unitGrams) * Number(quote.latest)) / 100000000),
    }
  }))

const marketStatus = computed(() => {
  const now = new Date()
  const day = now.getDay()
  if (day === 0 || day === 6) return { text: '周末休市', tagClass: 'tag-gray' }
  const minutes = now.getHours() * 60 + now.getMinutes()
  const inRange = (start, end) => minutes >= start && minutes < end
  if (inRange(9 * 60, 11 * 60 + 30) || inRange(13 * 60 + 30, 15 * 60 + 30) || minutes >= 20 * 60 || minutes < 2 * 60 + 30) {
    return { text: '连续交易', tagClass: 'tag-success' }
  }
  if (inRange(11 * 60 + 30, 13 * 60 + 30)) return { text: '午间休市', tagClass: 'tag-warning' }
  if (inRange(2 * 60 + 30, 9 * 60)) return { text: '夜间休市', tagClass: 'tag-gray' }
  return { text: '已收盘', tagClass: 'tag-gray' }
})

const updatedAtText = computed(() => formatClock(updatedAt.value))

/* ---------- 委托筛选 ---------- */

const ORDER_STATUSES = ['已报', '部分成交', '全部成交', '已撤销']

const orderFilters = reactive({ contractCode: '', status: '', direction: '' })
const hasOrderFilter = computed(() => Boolean(orderFilters.contractCode || orderFilters.status || orderFilters.direction))
const filteredOrders = computed(() => orders.value.filter((row) => {
  if (orderFilters.contractCode && row.contractCode !== orderFilters.contractCode) return false
  if (orderFilters.status && row.status !== orderFilters.status) return false
  if (orderFilters.direction && row.direction !== orderFilters.direction) return false
  return true
}))

function resetOrderFilters() {
  orderFilters.contractCode = ''
  orderFilters.status = ''
  orderFilters.direction = ''
}

/* ---------- 委托 / 成交 / 入库表格分页 ---------- */
const orderPager = reactive({ page: 1, size: 10 })
const tradePager = reactive({ page: 1, size: 10 })
const stockPager = reactive({ page: 1, size: 10 })
function pagedRows(rows, pager) {
  const start = (pager.page - 1) * pager.size
  return rows.slice(start, start + pager.size)
}
const pagedOrders = computed(() => pagedRows(filteredOrders.value, orderPager))
const pagedTrades = computed(() => pagedRows(trades.value, tradePager))
const pagedStockIns = computed(() => pagedRows(stockIns.value, stockPager))
watch(orderFilters, () => { orderPager.page = 1 })

const tabs = computed(() => [
  { value: 'order', label: '今日委托', count: filteredOrders.value.length },
  { value: 'trade', label: '成交明细', count: trades.value.length },
  { value: 'stock', label: '金料入库', count: stockIns.value.length },
])

/* ---------- 表格列 ---------- */

const orderColumns = [
  { key: 'id', label: '委托编号', width: 154 },
  { key: 'contractCode', label: '合约', width: 110 },
  { key: 'direction', label: '买卖', width: 72, align: 'center' },
  { key: 'instruction', label: '指令类型', width: 100 },
  { key: 'price', label: '委托价', width: 92, align: 'right' },
  { key: 'lots', label: '委托手数', width: 92, align: 'right' },
  { key: 'filledLots', label: '已成交手数', width: 100, align: 'right' },
  { key: 'status', label: '委托状态', width: 100, align: 'center' },
  { key: 'createdAt', label: '下单时间', width: 140 },
  { key: 'actions', label: '操作', width: 76, align: 'center' },
]

const tradeColumns = [
  { key: 'id', label: '成交编号', width: 154 },
  { key: 'orderId', label: '委托编号', width: 154 },
  { key: 'contractCode', label: '合约', width: 110 },
  { key: 'direction', label: '买卖', width: 72, align: 'center' },
  { key: 'price', label: '成交价', width: 92, align: 'right' },
  { key: 'lots', label: '成交手数', width: 92, align: 'right' },
  { key: 'grams', label: '成交克重', width: 100, align: 'right' },
  { key: 'amount', label: '成交金额（元）', width: 140, align: 'right' },
  { key: 'createdAt', label: '成交时间', width: 140 },
]

const stockColumns = [
  { key: 'id', label: '入库单号', width: 154 },
  { key: 'orderId', label: '关联委托', width: 154 },
  { key: 'contractCode', label: '合约', width: 110 },
  { key: 'warehouse', label: '入库仓库', minWidth: 180 },
  { key: 'grams', label: '入库克重', width: 100, align: 'right' },
  { key: 'status', label: '入库状态', width: 100, align: 'center' },
  { key: 'createdAt', label: '生成时间', width: 140 },
]

/* ---------- 工具方法 ---------- */

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function formatClock(value) {
  const date = value instanceof Date ? value : new Date(value)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function percent(value) {
  return `${round2(Number(value || 0) * 100)}%`
}

function changeClass(value) {
  const number = Number(value) || 0
  if (number > 0) return 'change-up'
  if (number < 0) return 'change-down'
  return ''
}

function signed(value) {
  const number = Number(value) || 0
  return `${number > 0 ? '+' : ''}${money(number)}`
}

function signedPercent(value) {
  const number = Number(value) || 0
  return `${number > 0 ? '+' : ''}${number.toFixed(2)}%`
}

function orderStatusClass(status) {
  if (status === '全部成交') return 'tag-success'
  if (status === '部分成交') return 'tag-warning'
  if (status === '已报') return 'tag-info'
  return 'tag-gray'
}

function canCancel(row) {
  return row.status === '已报' || row.status === '部分成交'
}

function nextId(prefix) {
  const now = new Date()
  serial += 1
  return `${prefix}${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${String(serial).padStart(3, '0')}`
}

/* ---------- 行情联动 ---------- */

function syncPriceToMarket() {
  const quote = quoteOf(form.contractCode)
  if (!quote.latest) return
  form.price = form.direction === '买入' ? quote.askPrice : quote.bidPrice
}

function onPriceInput(event) {
  autoPrice.value = false
  const raw = event.target.value
  form.price = raw === '' ? '' : Number(raw)
}

function selectContract(code) {
  if (form.contractCode === code) return
  form.contractCode = code
}

watch(() => form.contractCode, () => {
  autoPrice.value = true
  form.lots = Math.max(1, Number(current.value.minLots) || 1)
  syncPriceToMarket()
})

watch(() => form.direction, () => {
  autoPrice.value = true
  syncPriceToMarket()
})

watch(() => form.instruction, () => {
  if (!isMarketOrder.value && !Number(form.price)) syncPriceToMarket()
})

function resetForm() {
  form.lots = Math.max(1, Number(current.value.minLots) || 1)
  form.instruction = '普通限价'
  autoPrice.value = true
  syncPriceToMarket()
}

function tickQuotes() {
  Object.entries(quotes.value).forEach(([code, quote]) => {
    const contract = contractMap.value[code]
    if (!contract) return
    const step = contract.marketType === '现货实盘' ? 0.1 : 0.16
    const delta = round2((Math.random() - 0.48) * step)
    const up = round2(Number(contract.prevSettle) * (1 + Number(contract.limitRate)))
    const down = round2(Number(contract.prevSettle) * (1 - Number(contract.limitRate)))
    const next = Math.min(up, Math.max(down, round2(quote.latest + delta)))
    quote.latest = next
    quote.high = Math.max(quote.high, next)
    quote.low = Math.min(quote.low, next)
    quote.bidPrice = round2(next - 0.01)
    quote.askPrice = round2(next + 0.01)
    quote.bidVolume = Math.max(1, Math.round(quote.bidVolume + (Math.random() - 0.5) * 40))
    quote.askVolume = Math.max(1, Math.round(quote.askVolume + (Math.random() - 0.5) * 40))
    quote.volume += Math.max(1, Math.round(Math.random() * 20))
    if (contract.openInterest) quote.openInterest = Math.max(0, Math.round(quote.openInterest + (Math.random() - 0.5) * 60))
  })
  updatedAt.value = new Date()
  if (autoPrice.value) syncPriceToMarket()
}

/* ---------- 数据加载 ---------- */

function sortByCreatedAtDesc(list) {
  return [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

async function reloadAll() {
  const [orderRes, tradeRes, stockRes, accountRow] = await Promise.all([
    mock.query('sgeOrders', { page: 1, pageSize: 200 }),
    mock.query('sgeTrades', { page: 1, pageSize: 200 }),
    mock.query('sgeStockIns', { page: 1, pageSize: 200 }),
    mock.get('sgeAccount', 'self'),
  ])
  orders.value = sortByCreatedAtDesc(orderRes.list)
  trades.value = sortByCreatedAtDesc(tradeRes.list)
  stockIns.value = sortByCreatedAtDesc(stockRes.list)
  account.value = accountRow
}

onMounted(async () => {
  const { list } = await mock.query('sgeContracts', { page: 1, pageSize: 100 })
  contracts.value = list
  quotes.value = Object.fromEntries(list.map((item) => [item.code, {
    latest: item.latest,
    high: item.high,
    low: item.low,
    bidPrice: item.bidPrice,
    bidVolume: item.bidVolume,
    askPrice: item.askPrice,
    askVolume: item.askVolume,
    volume: item.volume,
    openInterest: item.openInterest,
  }]))
  await reloadAll()
  syncPriceToMarket()
  timer = window.setInterval(tickQuotes, 3000)
})

onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer)
  timer = null
})

/* ---------- 下单与撤单 ---------- */

function validate() {
  const contract = current.value
  if (!contract.code) return '合约信息加载中，请稍候'
  const lots = Number(form.lots)
  if (!Number.isInteger(lots) || lots < Number(contract.minLots) || lots > Number(contract.maxLots)) {
    return `数量需填写 ${contract.minLots}–${contract.maxLots} 手之间的整数`
  }
  if (!isMarketOrder.value) {
    const price = Number(form.price)
    if (!price || price <= 0) return '请填写有效的委托价格'
    if (price > limitUp.value) return `委托价高于涨停价 ${money(limitUp.value)} 元/克，无法提交`
    if (price < limitDown.value) return `委托价低于跌停价 ${money(limitDown.value)} 元/克，无法提交`
  }
  if (form.direction === '买入' && requiredAmount.value + frozenAmount.value > Number(account.value?.available || 0)) {
    return `可用资金不足，本次需占用 ¥${money(requiredAmount.value)}，已冻结 ¥${money(frozenAmount.value)}，可用 ¥${money(account.value?.available)}`
  }
  if (form.direction === '卖出' && Number(contract.marginRate) >= 1 && estimateGrams.value > Number(account.value?.stockGrams || 0)) {
    return `金料库存不足，当前可卖 ${money(account.value?.stockGrams, { maxDigits: 0 })} 克`
  }
  return ''
}

function openConfirm() {
  const error = validate()
  if (error) {
    showToast(error, 2600)
    return
  }
  confirmVisible.value = true
}

async function submitOrder() {
  if (submitting.value) return
  submitting.value = true
  try {
    const contract = current.value
    const quote = quoteOf(contract.code)
    const lots = Number(form.lots)
    const isMarket = isMarketOrder.value
    const price = isMarket ? (form.direction === '买入' ? quote.askPrice : quote.bidPrice) : round2(Number(form.price))
    const now = new Date().toISOString()

    const order = await mock.create('sgeOrders', {
      id: nextId('SGEO'),
      contractCode: contract.code,
      marketType: contract.marketType,
      direction: form.direction,
      instruction: form.instruction,
      price: isMarket ? 0 : price,
      lots,
      filledLots: 0,
      status: '已报',
      createdAt: now,
      operator: '林晓',
    })

    // 撮合规则：市价委托按对手价立即成交；限价买入不低于卖一、限价卖出不高于买一视为可成交
    const canFill = isMarket || (form.direction === '买入' ? price >= quote.askPrice : price <= quote.bidPrice)
    const isFok = form.instruction.endsWith('FOK')
    const isFak = form.instruction.endsWith('FAK')
    const filledLots = canFill ? lots : 0
    const status = canFill ? '全部成交' : (isFok || isFak ? '已撤销' : '已报')

    await mock.update('sgeOrders', order.id, { status, filledLots })

    if (filledLots > 0) {
      const grams = filledLots * Number(contract.unitGrams)
      const amount = round2(price * grams)

      await mock.create('sgeTrades', {
        id: nextId('SGET'),
        orderId: order.id,
        contractCode: contract.code,
        marketType: contract.marketType,
        direction: form.direction,
        price,
        lots: filledLots,
        grams,
        amount,
        createdAt: now,
        operator: '林晓',
      })

      await applyAccountChange(contract, form.direction, grams, amount)

      // 现货实盘买入成交后钱货两讫，自动生成入库单；延期交收在交收申报后才入库
      if (Number(contract.marginRate) >= 1 && form.direction === '买入') {
        await mock.create('sgeStockIns', {
          id: nextId('SGEI'),
          orderId: order.id,
          contractCode: contract.code,
          warehouse: contract.warehouse,
          grams,
          status: '待入库',
          createdAt: now,
        })
      }
    }

    await reloadAll()
    confirmVisible.value = false
    activeTab.value = 'order'

    if (status === '全部成交') {
      showToast(`${contract.code} ${form.direction} ${filledLots} 手已成交，成交价 ${money(price)} 元/克`, 2800)
    } else if (status === '已撤销') {
      showToast('按当前对手价无法成交，委托已自动撤销', 2800)
    } else {
      showToast('委托已提交，正在等待成交', 2600)
    }

    form.lots = Math.max(1, Number(contract.minLots) || 1)
    autoPrice.value = true
    syncPriceToMarket()
  } catch (error) {
    showToast(error?.message || '下单失败，请重试', 2600)
  } finally {
    submitting.value = false
  }
}

async function applyAccountChange(contract, direction, grams, amount) {
  if (!account.value) return
  const next = { ...account.value }
  const isSpot = Number(contract.marginRate) >= 1
  if (isSpot) {
    if (direction === '买入') {
      next.available = round2(next.available - amount)
      next.stockGrams = Number(next.stockGrams) + grams
    } else {
      next.available = round2(next.available + amount)
      next.stockGrams = Number(next.stockGrams) - grams
    }
  } else {
    const margin = round2(amount * Number(contract.marginRate))
    if (direction === '买入') {
      next.available = round2(next.available - margin)
      next.marginOccupied = round2(Number(next.marginOccupied) + margin)
    } else {
      // 卖出按平仓处理，释放同等金额的保证金占用
      next.available = round2(next.available + margin)
      next.marginOccupied = Math.max(0, round2(Number(next.marginOccupied) - margin))
    }
  }
  next.updatedAt = new Date().toISOString()
  await mock.update('sgeAccount', 'self', next)
}

async function cancelOrder(order) {
  if (!canCancel(order)) return
  try {
    await mock.update('sgeOrders', order.id, { status: '已撤销' })
    await reloadAll()
    showToast(`已撤销委托 ${order.id}`, 2400)
  } catch (error) {
    showToast(error?.message || '撤单失败，请重试', 2600)
  }
}
</script>

<style scoped>
.sge-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}
.head-main {
  display: flex;
  align-items: baseline;
  gap: var(--space-md);
  flex-wrap: wrap;
}
.card-hint {
  font-size: var(--fs-12);
  color: var(--text-muted);
}
.head-updated {
  font-size: var(--fs-12);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

/* 会员状态 */
.status-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: var(--space-lg);
}
.status-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
}
.status-label {
  position: relative;
  font-size: var(--fs-12);
  color: var(--text-muted);
}
.status-label.tip {
  cursor: help;
  border-bottom: 1px dashed var(--border-color);
}
.status-label.tip::after {
  content: attr(data-tip);
  position: absolute;
  left: 0;
  top: calc(100% + 8px);
  z-index: 30;
  width: 220px;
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
.status-label.tip:hover::after {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}
.status-label.tip.tip-right::after {
  left: auto;
  right: 0;
}
.status-value {
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}
.status-sub {
  font-size: var(--fs-12);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

/* 行情表 */
.type-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 2px;
  background: var(--bg-muted);
  border-radius: var(--radius-md);
}
.type-tab {
  height: 26px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--fs-12);
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.type-tab:hover {
  color: var(--text-main);
}
.type-tab.active {
  background: var(--bg-card);
  color: var(--text-main);
  box-shadow: var(--shadow-sm);
}
.quote-scroll {
  overflow-x: auto;
}
.quote-table {
  width: 100%;
  min-width: 1120px;
  border-collapse: collapse;
  font-size: var(--fs-13);
}
.quote-table th {
  padding: 10px;
  background: var(--bg-table-head);
  color: var(--text-muted);
  font-weight: 500;
  font-size: var(--fs-12);
  text-align: right;
  white-space: nowrap;
}
.quote-table td {
  padding: 10px;
  border-bottom: 1px solid var(--border-lighter);
  color: var(--text-main);
  text-align: right;
  white-space: nowrap;
}
.quote-table tbody tr:last-child td {
  border-bottom: none;
}
.col-index {
  width: 56px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.quote-row {
  cursor: pointer;
  transition: background 0.15s;
}
.quote-row:hover {
  background: var(--bg-hover);
}
.quote-row.is-active {
  background: var(--color-primary-soft);
}
.align-left {
  text-align: left;
}
.align-center {
  text-align: center;
}
.num {
  font-variant-numeric: tabular-nums;
}
.cell-contract strong {
  font-weight: 600;
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  margin-right: 6px;
}
.cell-contract span {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.latest {
  font-weight: 600;
}
td.bid {
  color: var(--color-success);
}
td.ask {
  color: var(--color-danger);
}
td.volume {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.change-up {
  color: var(--color-danger);
}
.change-down {
  color: var(--color-success);
}

/* 下单区：合约 / 方向 / 价格 / 数量 / 指令 / 金额 一行展示 */
.trade-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
  flex-wrap: wrap;
}
.trade-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.field-contract {
  flex: 1.4 1 150px;
}
.field-direction {
  flex: 0 0 auto;
}
.field-price {
  flex: 1 1 110px;
}
.field-lots {
  flex: 0.9 1 100px;
}
.field-instruction {
  flex: 1.2 1 140px;
}
.field-amount {
  flex: 1.1 1 140px;
}
.field-label {
  height: 18px;
  line-height: 18px;
  font-size: var(--fs-12);
  color: var(--text-muted);
}
.field-hint {
  font-size: var(--fs-12);
  line-height: 1.6;
  color: var(--text-muted);
}
.dir-switch {
  display: inline-flex;
  padding: 2px;
  gap: 2px;
  background: var(--bg-muted);
  border-radius: var(--radius-md);
}
.dir-btn {
  height: 28px;
  min-width: 62px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: var(--fs-13);
  font-family: inherit;
  cursor: pointer;
  transition: color 0.15s, background 0.15s;
}
.dir-btn.buy.active {
  background: var(--color-danger);
  color: var(--text-inverse);
}
.dir-btn.sell.active {
  background: var(--color-success);
  color: var(--text-inverse);
}
.amount-value {
  height: 32px;
  line-height: 32px;
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.trade-actions {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-left: auto;
  margin-top: 26px;
}

/* 委托 / 成交 / 入库 */
.tabs-head {
  padding-top: 0;
  padding-bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}
.table-body {
  padding-top: 0;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-md) 0;
  flex-wrap: wrap;
}
.filter-select {
  width: 140px;
}
.filter-bar .filter-select:nth-child(1) {
  width: 160px;
}
.filter-count {
  margin-left: auto;
  font-size: var(--fs-12);
  color: var(--text-muted);
}
.dir-text {
  font-weight: 500;
}
.dir-text.is-buy {
  color: var(--color-danger);
}
.dir-text.is-sell {
  color: var(--color-success);
}
.text-muted {
  color: var(--text-muted);
}

/* 确认委托 */
.confirm-list {
  display: flex;
  flex-direction: column;
}
.confirm-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-lg);
  padding: 10px 0;
  border-bottom: 1px dashed var(--border-light);
  font-size: var(--fs-13);
}
.confirm-row:last-child {
  border-bottom: none;
}
.confirm-row span {
  color: var(--text-muted);
}
.confirm-row strong {
  font-weight: 500;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1280px) {
  .field-contract,
  .field-instruction {
    flex: 1 1 calc(50% - var(--space-md));
  }
  .trade-actions {
    margin-left: 0;
    margin-top: 0;
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
