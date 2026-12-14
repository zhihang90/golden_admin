const rows = (data, key) => data[key] || []
const byStatus = (data, key, status) => rows(data, key).filter((row) => row.status === status)
const sum = (list, key) => list.reduce((total, row) => total + Number(row[key] || 0), 0)
const isToday = (value) => value && String(value).slice(0, 10) === new Date().toISOString().slice(0, 10)

function groupByDate(list, field, value) {
  const map = new Map()
  list.forEach((row) => {
    const date = String(row[field] || '').slice(0, 10)
    if (!date) return
    const current = map.get(date) || { date, value: 0, secondary: 0 }
    current.value += value(row)
    map.set(date, current)
  })
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

function hotProducts(data) {
  const map = new Map()
  rows(data, 'salesOrders')
    .filter((order) => order.paidAt && order.status !== '已取消')
    .forEach((order) => {
      ;(order.items || []).forEach((item) => {
        const current = map.get(item.productName) || { name: item.productName, value: 0 }
        current.value += Number(item.price || 0) * Number(item.quantity || 0)
        map.set(item.productName, current)
      })
    })
  return [...map.values()].sort((a, b) => b.value - a.value).slice(0, 5)
}

function reconcileDiffs(data) {
  const map = new Map()
  byStatus(data, 'saleReconciles', '有差异').forEach((row) => {
    const reason = String(row.diffReason || '')
    const name = reason.includes('售后') || reason.includes('退款') ? '售后退款差异' : reason.includes('费率') ? '渠道费用差异' : '订单金额差异'
    const current = map.get(name) || { name, value: 0 }
    current.value += 1
    map.set(name, current)
  })
  return [...map.values()].sort((a, b) => b.value - a.value)
}

const agedHours = (row, field) => {
  const time = new Date(row?.[field] || '').getTime()
  return Number.isFinite(time) ? Math.max(0, (Date.now() - time) / 3600000) : 0
}

const avgHours = (list, startField, endField) => {
  const values = list
    .map((row) => (new Date(row[endField] || '').getTime() - new Date(row[startField] || '').getTime()) / 3600000)
    .filter((value) => Number.isFinite(value) && value >= 0)
  if (!values.length) return 0
  return Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 10) / 10
}

const avgShippingHours = (data) => {
  const orders = rows(data, 'salesOrders')
  const values = rows(data, 'deliveries')
    .map((delivery) => {
      const order = orders.find((row) => row.id === delivery.orderId)
      return (new Date(delivery.shippedAt || '').getTime() - new Date(order?.paidAt || delivery.shippedAt || '').getTime()) / 3600000
    })
    .filter((value) => Number.isFinite(value) && value >= 0)
  if (!values.length) return 0
  return Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 10) / 10
}

const amountShare = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : 0)

const ticketRows = (data, filter) => rows(data, 'supportTickets').filter(filter)

export const ROLE_WORKSPACES = {
  operations: {
    todos: [
      { key: 'pending-auth', label: '待审核认证', page: 'member-verify', query: { status: '认证中' }, dateField: 'submittedAt', select: (data) => byStatus(data, 'memberVerifyRecords', '认证中') },
      { key: 'pending-complaint', label: '待处理客诉', page: 'support-ticket-list', query: { status: '待回复' }, dateField: 'updatedAt', select: (data) => rows(data, 'supportTickets').filter((row) => ['待回复', '待升级'].includes(row.status)) },
      { key: 'pending-return', label: '待审核退货退款订单', page: 'sale-aftersale', query: { status: '待审核' }, dateField: 'appliedAt', select: (data) => rows(data, 'afterSales').filter((row) => row.type === '退货退款' && row.status === '待审核') },
      { key: 'large-payment', label: '大额付款审核', page: 'risk-order', query: { status: '待处理' }, dateField: 'createdAt', viewOnly: true, select: (data) => rows(data, 'riskOrders').filter((row) => row.status === '待处理' && String(row.hitRule || '').includes('大额')) },
      { key: 'pending-withdraw', label: '待审核提现单数', page: 'withdraw-order-list', query: { status: '处理中' }, dateField: 'applyAt', select: (data) => byStatus(data, 'withdrawOrders', '处理中') },
      { key: 'pending-refund', label: '待审核退款单数', page: 'finance-refund', query: { status: '待处理' }, dateField: 'createdAt', select: (data) => byStatus(data, 'refundFlows', '待处理') },
      { key: 'pending-settle', label: '待结算单数', page: 'reconcile-settled', query: { status: '待对账' }, dateField: 'createdAt', select: (data) => byStatus(data, 'saleReconciles', '待对账') },
      { key: 'abnormal-order', label: '异常单数', page: 'abnormal-order-list', query: { status: '待处理' }, dateField: 'createdAt', select: (data) => byStatus(data, 'abnormalOrders', '待处理') },
      { key: 'pending-delivery', label: '待发货单数', page: 'delivery-pending', query: { status: '待发货' }, dateField: 'createdAt', select: (data) => byStatus(data, 'salesOrders', '待发货') },
      { key: 'pending-invoice', label: '待开票单数', page: 'invoice-list', query: { status: '开票中' }, dateField: 'appliedAt', select: (data) => byStatus(data, 'invoices', '开票中') },
      { key: 'pending-pickup', label: '待提货单数', page: 'enterprise-order-list', query: { status: '待提货' }, dateField: 'createdAt', viewOnly: true, select: (data) => byStatus(data, 'enterpriseOrders', '待提货') },
    ],
    collaborations: [],
    metrics: [
      { key: 'today-orders', label: '今日订单总数', unit: '笔', value: (data) => rows(data, 'salesOrders').filter((row) => isToday(row.createdAt)).length },
      { key: 'today-deals', label: '今日成交笔数', unit: '笔', value: (data) => rows(data, 'salesOrders').filter((row) => isToday(row.paidAt)).length },
      { key: 'today-members', label: '今日新增用户', unit: '人', value: (data) => rows(data, 'members').filter((row) => isToday(row.registeredAt)).length },
      { key: 'today-verified', label: '今日新认证用户', unit: '人', value: (data) => rows(data, 'memberVerifyRecords').filter((row) => row.status === '已认证' && isToday(row.verifiedAt)).length },
      { key: 'today-wallet', label: '今日新开钱包用户', unit: '人', value: (data) => rows(data, 'walletAccounts').filter((row) => row.openedAt && isToday(row.openedAt)).length },
      { key: 'today-sales', label: '今日销售总额', unit: '元', format: 'money', value: (data) => sum(rows(data, 'salesOrders').filter((row) => isToday(row.paidAt)), 'totalAmount') },
    ],
    quickLinks: [
      { label: '商品管理', page: 'product-list' }, { label: '库存管理', page: 'product-stock' },
      { label: '个人订单', page: 'sale-order-list' }, { label: '企业订单', page: 'enterprise-order-list' },
      { label: '客户列表', page: 'member-list' }, { label: '营销活动', page: 'marketing-campaign' },
    ],
    trendTitle: '订单数与销售额趋势',
    trendCaption: '按日汇总支付成功订单销售额',
    trendValueLabel: '销售额',
    trendUnit: '元',
    trend: (data) => rows(data, 'dashboardDaily').map((row) => ({ date: row.date, value: row.saleAmount, secondary: row.saleOrders })),
    distributionTitle: '热销商品与库存预警联动',
    distributionCaption: '按商品成交金额排序，点击商品进入商品管理',
    distributionUnit: '元',
    distributionFormat: 'money',
    distributionPage: 'product-list',
    distribution: hotProducts,
  },
  finance: {
    todos: [
      { key: 'pricing-exception', label: '行情／定价异常待处理', page: 'price-rule-list', dateField: 'updatedAt', select: (data) => [...rows(data, 'goldRates').filter((row) => row.status !== '正常'), ...rows(data, 'salePremiumRules').filter((row) => row.status !== '启用')] },
      { key: 'fund-exception', label: '资金异常待核对', page: 'abnormal-order-list', query: { status: '待处理' }, dateField: 'createdAt', select: (data) => byStatus(data, 'abnormalOrders', '待处理') },
      { key: 'refund-pending', label: '待退款', page: 'finance-refund', query: { status: '待处理' }, dateField: 'createdAt', select: (data) => byStatus(data, 'refundFlows', '待处理') },
      { key: 'invoice-pending', label: '发票待处理', page: 'invoice-list', query: { status: '开票中' }, dateField: 'appliedAt', select: (data) => byStatus(data, 'invoices', '开票中') },
      { key: 'reconcile-diff', label: '差异待处理', page: 'reconcile-diff', dateField: 'createdAt', select: (data) => byStatus(data, 'saleReconciles', '有差异') },
    ],
    collaborations: [
      { key: 'aftersale-audit', label: '售后责任与金额核定', owner: '客服专员', page: 'sale-aftersale', query: { status: '待审核' }, select: (data) => byStatus(data, 'afterSales', '待审核') },
      { key: 'return-check', label: '退货检测结论', owner: '仓库专员', page: 'sale-aftersale', query: { status: '处理中' }, select: (data) => byStatus(data, 'afterSales', '处理中') },
      { key: 'risk-review', label: '风险订单与可疑支付复核', owner: '风控专员', page: 'risk-order', query: { status: '待处理' }, select: (data) => byStatus(data, 'riskOrders', '待处理') },
      { key: 'enterprise-pickup', label: '企业待提货进度', owner: '门店业务员', page: 'enterprise-order-list', query: { status: '待提货' }, select: (data) => byStatus(data, 'enterpriseOrders', '待提货') },
    ],
    metrics: [
      { key: 'today-receipt', label: '今日订单实收金额', unit: '元', format: 'money', value: (data) => sum(rows(data, 'salesOrders').filter((row) => isToday(row.paidAt)), 'totalAmount') },
      { key: 'today-refund', label: '今日退款成功金额', unit: '元', format: 'money', value: (data) => sum(rows(data, 'refundFlows').filter((row) => row.status === '已退款' && isToday(row.refundedAt)), 'amount') },
      { key: 'today-net', label: '今日订单净收款', unit: '元', format: 'money', value: (data) => sum(rows(data, 'salesOrders').filter((row) => isToday(row.paidAt)), 'totalAmount') - sum(rows(data, 'refundFlows').filter((row) => row.status === '已退款' && isToday(row.refundedAt)), 'amount') },
      { key: 'settlement-amount', label: '当前待结算金额', unit: '元', format: 'money', value: (data) => sum(byStatus(data, 'saleReconciles', '待对账'), 'settleAmount') },
      { key: 'fund-count', label: '当前资金异常笔数', unit: '笔', value: (data) => byStatus(data, 'abnormalOrders', '待处理').length },
      { key: 'invoice-count', label: '当前待开票笔数', unit: '笔', value: (data) => byStatus(data, 'invoices', '开票中').length },
    ],
    quickLinks: [
      { label: '定价管理', page: 'price-rule-list' }, { label: '售价试算', page: 'price-calculator' },
      { label: '资金明细', page: 'fund-flow-list' }, { label: '退款管理', page: 'finance-refund' },
      { label: '发票管理', page: 'invoice-list' }, { label: '待对账／差异处理', page: 'reconcile-pending' },
    ],
    trendTitle: '订单实收与退款趋势',
    trendCaption: '展示净收款，不把钱包充值重复计入销售收入',
    trendValueLabel: '净收款',
    trendUnit: '元',
    trend: (data) => {
      const grouped = groupByDate(rows(data, 'saleReportDaily'), 'date', (row) => Number(row.netAmount || 0))
      const refunds = new Map(groupByDate(rows(data, 'saleReportDaily'), 'date', (row) => Number(row.refundAmount || 0)).map((row) => [row.date, row.value]))
      return grouped.map((row) => ({ ...row, secondary: refunds.get(row.date) || 0 }))
    },
    distributionTitle: '对账差异类型与处理状态',
    distributionCaption: '按当前有差异记录分类统计',
    distributionUnit: '笔',
    distributionPage: 'reconcile-diff',
    distribution: reconcileDiffs,
  },
  risk: {
    todos: [
      { key: 'enterprise-verify', label: '企业认证待审核', page: 'enterprise-verify', query: { status: '待初审' }, dateField: 'submittedAt', select: (data) => byStatus(data, 'enterpriseVerifyRecords', '待初审') },
      { key: 'risk-order', label: '风险订单待审核', page: 'risk-order', query: { status: '待处理' }, dateField: 'createdAt', select: (data) => byStatus(data, 'riskOrders', '待处理') },
      { key: 'aftersale-risk', label: '异常售后待复核', page: 'sale-aftersale', query: { status: '待审核' }, dateField: 'appliedAt', select: (data) => byStatus(data, 'afterSales', '待审核') },
      { key: 'mis-verify', label: '误核销待复核', page: 'enterprise-verify-record', query: { status: '误核销' }, dateField: 'misRegisteredAt', select: (data) => byStatus(data, 'enterpriseVerifications', '误核销') },
      { key: 'sensitive-operation', label: '敏感账务操作待复核', page: 'risk-audit', query: { result: '失败' }, dateField: 'time', select: (data) => rows(data, 'riskAuditLogs').filter((row) => row.result === '失败') },
    ],
    collaborations: [
      { key: 'payment-exception', label: '支付异常', owner: '财务专员', page: 'abnormal-order-list', query: { status: '待处理' }, select: (data) => byStatus(data, 'abnormalOrders', '待处理') },
      { key: 'refund-failed', label: '退款失败', owner: '财务专员', page: 'finance-refund', query: { status: '已失败' }, select: (data) => byStatus(data, 'refundFlows', '已失败') },
      { key: 'aftersale-progress', label: '售后处理进度', owner: '客服专员', page: 'sale-aftersale', query: { status: '处理中' }, select: (data) => byStatus(data, 'afterSales', '处理中') },
      { key: 'personal-verify', label: '个人认证结果', owner: '客服专员', page: 'member-verify', query: { status: '认证中' }, select: (data) => byStatus(data, 'memberVerifyRecords', '认证中') },
    ],
    metrics: [
      { key: 'enterprise-count', label: '当前待审企业认证数', unit: '笔', value: (data) => byStatus(data, 'enterpriseVerifyRecords', '待初审').length },
      { key: 'risk-order-count', label: '当前待处理风险订单数', unit: '笔', value: (data) => byStatus(data, 'riskOrders', '待处理').length },
      { key: 'aftersale-count', label: '当前异常售后待复核数', unit: '笔', value: (data) => byStatus(data, 'afterSales', '待审核').length },
      { key: 'frozen-count', label: '当前冻结会员数', unit: '人', value: (data) => byStatus(data, 'riskFreezeRecords', '冻结中').length },
      { key: 'sensitive-count', label: '当前敏感操作待复核数', unit: '笔', value: (data) => rows(data, 'riskAuditLogs').filter((row) => row.result === '失败').length },
    ],
    quickLinks: [
      { label: '企业客户认证', page: 'enterprise-verify' }, { label: '风险订单', page: 'risk-order' },
      { label: '异常订单', page: 'abnormal-order-list' }, { label: '会员冻结', page: 'risk-member-freeze' },
      { label: '风险规则', page: 'risk-rule' }, { label: '操作审计', page: 'risk-audit' },
    ],
    trendTitle: '风险事件趋势',
    trendCaption: '按风险订单创建日期统计',
    trendValueLabel: '风险事件',
    trendUnit: '笔',
    trend: (data) => groupByDate(rows(data, 'riskOrders'), 'createdAt', () => 1),
    distributionTitle: '风险规则命中分布',
    distributionCaption: '按规则累计命中次数排序',
    distributionUnit: '次',
    distributionPage: 'risk-rule',
    distribution: (data) => rows(data, 'riskRules').map((row) => ({ name: row.name, value: row.hitCount })).sort((a, b) => b.value - a.value).slice(0, 5),
  },
  service: {
    todos: [
      { key: 'ticket-reply', label: '咨询待回复', page: 'support-ticket-list', query: { status: '待回复' }, dateField: 'createdAt', select: (data) => ticketRows(data, (row) => row.type === '咨询' && row.status === '待回复') },
      { key: 'aftersale-audit', label: '售后待审核', page: 'sale-aftersale', query: { status: '待审核' }, dateField: 'appliedAt', select: (data) => byStatus(data, 'afterSales', '待审核') },
      { key: 'return-negotiate', label: '退货异常待协商', page: 'sale-aftersale', query: { status: '处理中' }, dateField: 'appliedAt', select: (data) => rows(data, 'afterSales').filter((row) => row.type === '退货退款' && row.status === '处理中') },
      { key: 'cancel-accept', label: '待发货取消待受理', page: 'support-ticket-list', query: { type: '取消申请', status: '待回复' }, dateField: 'createdAt', select: (data) => ticketRows(data, (row) => row.type === '取消申请' && row.status === '待回复') },
      { key: 'complaint-escalate', label: '投诉与升级待处理', page: 'support-ticket-list', query: { type: '投诉' }, dateField: 'createdAt', select: (data) => ticketRows(data, (row) => row.type === '投诉' && ['待回复', '待升级'].includes(row.status)) },
      { key: 'aftersale-overdue', label: '超时售后待催办', page: 'sale-aftersale', query: { status: '处理中' }, dateField: 'appliedAt', select: (data) => rows(data, 'afterSales').filter((row) => row.status === '处理中' && agedHours(row, 'appliedAt') >= 24) },
    ],
    metrics: [
      { key: 'today-consult', label: '今日咨询量', unit: '件', value: (data) => rows(data, 'supportTickets').filter((row) => row.type === '咨询' && isToday(row.createdAt)).length },
      { key: 'reply-pending', label: '当前待回复咨询数', unit: '件', value: (data) => ticketRows(data, (row) => row.type === '咨询' && row.status === '待回复').length },
      { key: 'aftersale-audit', label: '当前售后待审核数', unit: '笔', value: (data) => byStatus(data, 'afterSales', '待审核').length },
      { key: 'aftersale-processing', label: '当前处理中售后数', unit: '笔', value: (data) => byStatus(data, 'afterSales', '处理中').length },
      { key: 'aftersale-overdue', label: '当前超时售后数', unit: '笔', value: (data) => rows(data, 'afterSales').filter((row) => row.status === '处理中' && agedHours(row, 'appliedAt') >= 24).length },
      { key: 'today-complaint', label: '今日投诉数', unit: '件', value: (data) => rows(data, 'supportTickets').filter((row) => row.type === '投诉' && isToday(row.createdAt)).length },
    ],
    quickLinks: [
      { label: '客服工单', page: 'support-ticket-list' }, { label: '售后订单', page: 'sale-aftersale' },
      { label: '个人订单', page: 'sale-order-list' }, { label: '企业订单', page: 'enterprise-order-list' },
      { label: '物流轨迹', page: 'logistics-track' }, { label: '客户列表', page: 'member-list' },
    ],
    trendTitle: '咨询与投诉趋势',
    trendCaption: '按工单创建日期汇总咨询、投诉和取消申请',
    trendValueLabel: '工单',
    trendUnit: '件',
    trend: (data) => groupByDate(rows(data, 'supportTickets'), 'createdAt', () => 1),
    distributionTitle: '问题分类分布',
    distributionCaption: '按工单问题分类统计，点击进入客服工单',
    distributionUnit: '件',
    distributionPage: 'support-ticket-list',
    distribution: (data) => {
      const map = new Map()
      rows(data, 'supportTickets').forEach((row) => {
        const current = map.get(row.category) || { name: row.category, value: 0 }
        current.value += 1
        map.set(row.category, current)
      })
      return [...map.values()].sort((a, b) => b.value - a.value)
    },
  },
  warehouse: {
    todos: [
      { key: 'stock-prep', label: '待发货备货', page: 'delivery-pending', query: { status: '待发货' }, dateField: 'paidAt', select: (data) => byStatus(data, 'salesOrders', '待发货') },
      { key: 'waybill', label: '待下寄件单', page: 'delivery-pending', query: { status: '待发货' }, dateField: 'paidAt', select: (data) => rows(data, 'salesOrders').filter((row) => row.status === '待发货' && !row.logistics) },
      { key: 'shipping-exception', label: '寄件异常待处理', page: 'logistics-track', query: { status: '异常' }, dateField: 'shippedAt', select: (data) => byStatus(data, 'deliveries', '异常') },
      { key: 'logistics-exception', label: '物流异常待处理', page: 'logistics-track', query: { status: '异常' }, dateField: 'shippedAt', select: (data) => byStatus(data, 'deliveries', '异常') },
      { key: 'cancel-block', label: '取消拦截待处理', page: 'sale-order-list', query: { status: '待发货' }, dateField: 'paidAt', select: (data) => byStatus(data, 'salesOrders', '待发货') },
      { key: 'return-check', label: '退货待验收', page: 'sale-aftersale', query: { status: '处理中' }, dateField: 'appliedAt', select: (data) => rows(data, 'afterSales').filter((row) => row.type === '退货退款' && row.status === '处理中') },
    ],
    metrics: [
      { key: 'pending-delivery', label: '当前待发货数', unit: '笔', value: (data) => byStatus(data, 'salesOrders', '待发货').length },
      { key: 'pending-waybill', label: '当前待下寄件单数', unit: '笔', value: (data) => rows(data, 'salesOrders').filter((row) => row.status === '待发货' && !row.logistics).length },
      { key: 'shipping-exception', label: '当前寄件异常数', unit: '笔', value: (data) => byStatus(data, 'deliveries', '异常').length },
      { key: 'logistics-exception', label: '当前物流异常数', unit: '笔', value: (data) => byStatus(data, 'deliveries', '异常').length },
      { key: 'return-check', label: '当前退货待验收数', unit: '笔', value: (data) => rows(data, 'afterSales').filter((row) => row.type === '退货退款' && row.status === '处理中').length },
      { key: 'avg-shipping', label: '平均发货时长', unit: '小时', value: (data) => avgShippingHours(data) },
    ],
    quickLinks: [
      { label: '待发货订单', page: 'delivery-pending' }, { label: '发货记录', page: 'delivery-record' },
      { label: '物流轨迹', page: 'logistics-track' }, { label: '售后订单', page: 'sale-aftersale' },
      { label: '库存管理', page: 'product-stock' },
    ],
    trendTitle: '发货量与发货时效趋势',
    trendCaption: '按发货日期汇总发货单量',
    trendValueLabel: '发货',
    trendUnit: '笔',
    trend: (data) => groupByDate(rows(data, 'deliveries'), 'shippedAt', () => 1),
    distributionTitle: '物流异常与退货验收结果',
    distributionCaption: '按发货单当前状态统计，点击进入物流轨迹',
    distributionUnit: '笔',
    distributionPage: 'logistics-track',
    distribution: (data) => {
      const map = new Map()
      rows(data, 'deliveries').forEach((row) => {
        const current = map.get(row.status) || { name: row.status, value: 0 }
        current.value += 1
        map.set(row.status, current)
      })
      return [...map.values()].sort((a, b) => b.value - a.value)
    },
  },
  store: {
    todos: [
      { key: 'pickup-verify', label: '待提货核销', page: 'enterprise-order-list', query: { status: '待提货' }, dateField: 'paidAt', select: (data) => byStatus(data, 'enterpriseOrders', '待提货') },
      { key: 'mis-verify', label: '误核销待登记／补证', page: 'enterprise-verify-record', query: { status: '误核销' }, dateField: 'misRegisteredAt', select: (data) => byStatus(data, 'enterpriseVerifications', '误核销') },
      { key: 'verify-material', label: '核销材料待补充', page: 'reconcile-diff', query: { status: '有差异' }, dateField: 'createdAt', select: (data) => byStatus(data, 'saleReconciles', '有差异') },
    ],
    metrics: [
      { key: 'pending-pickup', label: '当前待提货订单数', unit: '笔', value: (data) => byStatus(data, 'enterpriseOrders', '待提货').length },
      { key: 'today-verified', label: '今日已核销订单数', unit: '笔', value: (data) => rows(data, 'enterpriseVerifications').filter((row) => row.status === '正常' && isToday(row.verifiedAt)).length },
      { key: 'today-code-error', label: '今日提货码异常数', unit: '次', value: (data) => byStatus(data, 'enterpriseVerifications', '误核销').length },
      { key: 'mis-verify', label: '当前误核销待复核数', unit: '笔', value: (data) => byStatus(data, 'enterpriseVerifications', '误核销').length },
      { key: 'avg-verify', label: '平均核销时长', unit: '小时', value: (data) => avgHours(byStatus(data, 'enterpriseOrders', '已提货'), 'paidAt', 'verifiedAt') },
    ],
    quickLinks: [
      { label: '提货核销', page: 'enterprise-verify-record' }, { label: '企业订单', page: 'enterprise-order-list' },
      { label: '核销记录', page: 'enterprise-verify-record' },
      { label: '差异处理', page: 'reconcile-diff' },
    ],
    trendTitle: '核销量与核销时效趋势',
    trendCaption: '按核销日期汇总企业订单核销量',
    trendValueLabel: '核销',
    trendUnit: '笔',
    trend: (data) => groupByDate(byStatus(data, 'enterpriseVerifications', '正常'), 'verifiedAt', () => 1),
    distributionTitle: '提货码异常与误核销原因',
    distributionCaption: '按核销记录状态统计，点击进入核销记录',
    distributionUnit: '笔',
    distributionPage: 'enterprise-verify-record',
    distribution: (data) => {
      const map = new Map()
      rows(data, 'enterpriseVerifications').forEach((row) => {
        const name = row.status === '误核销' ? (row.misReason || '误核销') : '正常核销'
        const current = map.get(name) || { name, value: 0 }
        current.value += 1
        map.set(name, current)
      })
      return [...map.values()].sort((a, b) => b.value - a.value)
    },
  },
  management: {
    roleBacklog: (data) => [
      { label: '仓库专员', rows: byStatus(data, 'salesOrders', '待发货'), dateField: 'paidAt' },
      { label: '门店业务员', rows: byStatus(data, 'enterpriseOrders', '待提货'), dateField: 'paidAt' },
      { label: '客服专员', rows: byStatus(data, 'afterSales', '待审核'), dateField: 'appliedAt' },
      { label: '财务专员', rows: [...byStatus(data, 'refundFlows', '待处理'), ...byStatus(data, 'invoices', '开票中')], dateField: 'applyAt' },
      { label: '风控专员', rows: byStatus(data, 'riskOrders', '待处理'), dateField: 'createdAt' },
    ],
    metrics: [
      { key: 'today-sales', label: '今日销售额', unit: '元', format: 'money', value: (data) => sum(rows(data, 'salesOrders').filter((row) => isToday(row.paidAt)), 'totalAmount') },
      { key: 'today-paid', label: '今日支付成功订单量', unit: '笔', value: (data) => rows(data, 'salesOrders').filter((row) => isToday(row.paidAt)).length },
      { key: 'refund-rate', label: '今日退款率', unit: '%', value: (data) => amountShare(sum(rows(data, 'refundFlows').filter((row) => row.status === '已退款' && isToday(row.refundedAt)), 'amount'), sum(rows(data, 'salesOrders').filter((row) => isToday(row.paidAt)), 'totalAmount')) },
      { key: 'fulfillment-issue', label: '当前履约异常数', unit: '笔', value: (data) => byStatus(data, 'deliveries', '异常').length },
      { key: 'aftersale-overdue', label: '当前售后超时数', unit: '笔', value: (data) => rows(data, 'afterSales').filter((row) => row.status === '处理中' && agedHours(row, 'appliedAt') >= 24).length },
      { key: 'reconcile-issue', label: '当前未决对账差异数', unit: '笔', value: (data) => byStatus(data, 'saleReconciles', '有差异').length },
    ],
    quickLinks: [
      { label: '销售报表', page: 'data-sale-report' }, { label: '个人订单', page: 'sale-order-list' },
      { label: '企业订单', page: 'enterprise-order-list' }, { label: '差异处理', page: 'reconcile-diff' },
      { label: '操作审计', page: 'risk-audit' }, { label: '角色管理', page: 'role-list' },
    ],
    trendTitle: '销售趋势与订单构成',
    trendCaption: '按日汇总支付成功销售额，可下钻销售报表',
    trendValueLabel: '销售额',
    trendUnit: '元',
    trend: (data) => rows(data, 'dashboardDaily').map((row) => ({ date: row.date, value: row.saleAmount, secondary: row.saleOrders })),
    distributionTitle: '异常分布与变化',
    distributionCaption: '汇总退款、履约、售后、风险和对账异常',
    distributionUnit: '件',
    distributionPage: 'data-sale-report',
    distribution: (data) => [
      { name: '退款待处理', value: byStatus(data, 'refundFlows', '待处理').length },
      { name: '履约异常', value: byStatus(data, 'deliveries', '异常').length },
      { name: '售后超时', value: rows(data, 'afterSales').filter((row) => row.status === '处理中' && agedHours(row, 'appliedAt') >= 24).length },
      { name: '风险事件', value: byStatus(data, 'riskOrders', '待处理').length },
      { name: '对账差异', value: byStatus(data, 'saleReconciles', '有差异').length },
    ].filter((item) => item.value > 0).sort((a, b) => b.value - a.value),
  },
}

export const WORKSPACE_DATASETS = [
  'products', 'productVariants', 'salesOrders', 'enterpriseOrders', 'afterSales', 'deliveries', 'members',
  'memberVerifyRecords', 'dashboardDaily', 'saleReportDaily', 'saleReconciles', 'refundFlows', 'abnormalOrders',
  'invoices', 'goldRates', 'goldRatePoints', 'salePremiumRules', 'riskOrders', 'enterpriseVerifyRecords', 'enterpriseVerifications',
  'riskFreezeRecords', 'riskAuditLogs', 'riskRules', 'supportTickets', 'walletAccounts', 'withdrawOrders',
]
