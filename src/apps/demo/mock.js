import { createMockAdapter } from '../../framework/mock/adapter.js'

const mock = createMockAdapter({ delay: 320 })

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

/* ---------- 系统管理：组织 / 用户 / 角色 / 菜单 ---------- */

const organizations = [
  { id: 1, name: '安盛华钟表公司', code: 'ASH-WATCH', parentId: 0, parentName: '-', level: 1, type: '公司', leader: '系统管理员', memberCount: 28, sort: 1, status: '启用', createdAt: daysAgo(420) },
  { id: 2, name: '平台运营部', code: 'ASH-OPS', parentId: 1, parentName: '安盛华钟表公司', level: 2, type: '部门', leader: '林晓', memberCount: 6, sort: 1, status: '启用', createdAt: daysAgo(398) },
  { id: 3, name: '财务结算部', code: 'ASH-FIN', parentId: 1, parentName: '安盛华钟表公司', level: 2, type: '部门', leader: '李静', memberCount: 4, sort: 2, status: '启用', createdAt: daysAgo(390) },
  { id: 4, name: '客服服务部', code: 'ASH-CS', parentId: 1, parentName: '安盛华钟表公司', level: 2, type: '部门', leader: '何峰', memberCount: 5, sort: 3, status: '启用', createdAt: daysAgo(385) },
  { id: 5, name: '风控合规部', code: 'ASH-RISK', parentId: 1, parentName: '安盛华钟表公司', level: 2, type: '部门', leader: '赵磊', memberCount: 3, sort: 4, status: '启用', createdAt: daysAgo(380) },
  { id: 6, name: '技术保障部', code: 'ASH-TECH', parentId: 1, parentName: '安盛华钟表公司', level: 2, type: '部门', leader: '蒋婷', memberCount: 5, sort: 5, status: '启用', createdAt: daysAgo(360) },
  { id: 7, name: '档案管理部', code: 'ASH-ARCHIVE', parentId: 1, parentName: '安盛华钟表公司', level: 2, type: '部门', leader: '周敏', memberCount: 2, sort: 6, status: '停用', createdAt: daysAgo(300) },
]
mock.seed('organizations', organizations)

const roles = [
  {
    id: 1,
    name: '超级管理员',
    code: 'super_admin',
    description: '拥有平台全部系统管理权限',
    dataScope: '全部数据',
    memberCount: 1,
    status: '启用',
    builtin: true,
    permissions: ['*'],
    createdAt: daysAgo(420),
  },
  {
    id: 2,
    name: '只读访客',
    code: 'viewer',
    description: '仅可查看系统管理与组件示例页面',
    dataScope: '仅本人',
    memberCount: 1,
    status: '启用',
    permissions: [
      'org:view', 'user:view', 'role:view', 'menu:view', 'components:view',
      'agreement:view', 'dict:view', 'notice:view',
    ],
    createdAt: daysAgo(400),
  },
]
mock.seed('roles', roles)

const users = [
  { id: 1, name: '系统管理员', account: 'admin', phone: '138****0001', email: 'admin@anshenghua.cn', deptName: '平台运营部', roles: ['超级管理员'], status: '启用', lastLoginAt: daysAgo(0), createdAt: daysAgo(420) },
  { id: 2, name: '只读访客', account: 'viewer', phone: '136****2210', email: 'viewer@anshenghua.cn', deptName: '平台运营部', roles: ['只读访客'], status: '启用', lastLoginAt: daysAgo(1), createdAt: daysAgo(398) },
]
mock.seed('users', users)

const menus = [
  { id: 1, name: '系统管理', type: '目录', parentId: 0, parentName: '-', level: 1, path: '/admin', permission: '', sort: 1, status: '启用', createdAt: daysAgo(420) },
  { id: 2, name: '组织管理', type: '菜单', parentId: 1, parentName: '系统管理', level: 2, path: '/admin/org-list', permission: 'org:view', sort: 1, status: '启用', createdAt: daysAgo(400) },
  { id: 3, name: '用户管理', type: '菜单', parentId: 1, parentName: '系统管理', level: 2, path: '/admin/user-list', permission: 'user:view', sort: 2, status: '启用', createdAt: daysAgo(400) },
  { id: 4, name: '角色管理', type: '菜单', parentId: 1, parentName: '系统管理', level: 2, path: '/admin/role-list', permission: 'role:view', sort: 3, status: '启用', createdAt: daysAgo(400) },
  { id: 5, name: '菜单管理', type: '菜单', parentId: 1, parentName: '系统管理', level: 2, path: '/admin/menu-list', permission: 'menu:view', sort: 4, status: '启用', createdAt: daysAgo(400) },
  { id: 6, name: '组件示例', type: '菜单', parentId: 1, parentName: '系统管理', level: 2, path: '/admin/components', permission: 'components:view', sort: 5, status: '启用', createdAt: daysAgo(400) },
  { id: 7, name: '新增部门', type: '按钮', parentId: 2, parentName: '组织管理', level: 3, path: '', permission: 'org:create', sort: 1, status: '启用', createdAt: daysAgo(390) },
  { id: 8, name: '编辑部门', type: '按钮', parentId: 2, parentName: '组织管理', level: 3, path: '', permission: 'org:edit', sort: 2, status: '启用', createdAt: daysAgo(390) },
  { id: 9, name: '删除部门', type: '按钮', parentId: 2, parentName: '组织管理', level: 3, path: '', permission: 'org:delete', sort: 3, status: '启用', createdAt: daysAgo(390) },
  { id: 10, name: '新增用户', type: '按钮', parentId: 3, parentName: '用户管理', level: 3, path: '', permission: 'user:create', sort: 1, status: '启用', createdAt: daysAgo(390) },
  { id: 11, name: '编辑用户', type: '按钮', parentId: 3, parentName: '用户管理', level: 3, path: '', permission: 'user:edit', sort: 2, status: '启用', createdAt: daysAgo(390) },
  { id: 12, name: '删除用户', type: '按钮', parentId: 3, parentName: '用户管理', level: 3, path: '', permission: 'user:delete', sort: 3, status: '启用', createdAt: daysAgo(390) },
  { id: 13, name: '新增角色', type: '按钮', parentId: 4, parentName: '角色管理', level: 3, path: '', permission: 'role:create', sort: 1, status: '启用', createdAt: daysAgo(390) },
  { id: 14, name: '编辑角色', type: '按钮', parentId: 4, parentName: '角色管理', level: 3, path: '', permission: 'role:edit', sort: 2, status: '启用', createdAt: daysAgo(390) },
  { id: 15, name: '删除角色', type: '按钮', parentId: 4, parentName: '角色管理', level: 3, path: '', permission: 'role:delete', sort: 3, status: '启用', createdAt: daysAgo(390) },
  { id: 16, name: '新增菜单', type: '按钮', parentId: 5, parentName: '菜单管理', level: 3, path: '', permission: 'menu:create', sort: 1, status: '启用', createdAt: daysAgo(390) },
  { id: 17, name: '编辑菜单', type: '按钮', parentId: 5, parentName: '菜单管理', level: 3, path: '', permission: 'menu:edit', sort: 2, status: '启用', createdAt: daysAgo(390) },
  { id: 18, name: '删除菜单', type: '按钮', parentId: 5, parentName: '菜单管理', level: 3, path: '', permission: 'menu:delete', sort: 3, status: '启用', createdAt: daysAgo(390) },
  { id: 19, name: '功能列表', type: '菜单', parentId: 1, parentName: '系统管理', level: 2, path: '/admin/system-feature-list', permission: 'features:view', sort: 6, status: '启用', createdAt: daysAgo(390) },
]
mock.seed('menus', menus)

/* ---------- 商品中心：商品 / 分类 / 库存 ---------- */

const PRODUCT_CATEGORY_NAMES = {
  bar: '金条',
  zodiac: '生肖金条',
  coin: '金币',
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

function summarizeProduct(product, variants = product.variants || []) {
  const totalStock = variants.reduce((sum, item) => sum + Number(item.stock || 0), 0)
  const stockStatus = totalStock === 0
    ? '售罄'
    : variants.some((item) => Number(item.stock) <= Number(item.threshold ?? product.stockLowThreshold ?? 5))
      ? '低库存'
      : '有库存'
  return {
    ...product,
    variants,
    variantCount: variants.length,
    totalStock,
    firstPrice: variants[0]?.price || 0,
    stockStatus,
  }
}

function makeVariant(productId, grams, price, stock, threshold = 5, status = '启用') {
  return {
    id: `${productId}:${grams}g`,
    label: `${grams}g`,
    grams,
    price,
    stock,
    threshold,
    status,
  }
}

function productImage(prompt, imageSize = 'square') {
  return `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(prompt)}&image_size=${imageSize}`
}

const productImages = {
  zodiac: productImage('luxury Chinese zodiac sheep gold bar product photography, polished AU9999 gold, deep red gift box, clean warm studio background, premium ecommerce catalog, no text, no watermark'),
  bar: productImage('investment gold bar AU9999 product photography, precise rectangular ingot on dark stone, refined golden reflections, clean luxury ecommerce catalog, no text, no watermark'),
  coin: productImage('pure gold investment coin product photography, intricate circular relief, elegant black display stand, warm studio lighting, premium ecommerce catalog, no text, no watermark'),
  bean: productImage('small polished gold bean product photography, minimalist cream pedestal, soft luxury studio lighting, realistic precious metal ecommerce catalog, no text, no watermark'),
}

const productSeed = [
  {
    id: 'zodiac-sheet', name: '丁未羊年金片', category: 'zodiac', caption: '丁未羊年 · 规格：1克',
    image: productImages.zodiac, gallery: [productImages.zodiac], isNew: true, pricingMethod: '固定售价', status: '上架', stockLowThreshold: 5, sold: 36,
    variants: [makeVariant('zodiac-sheet', 1, 728, 26)], updatedAt: hoursAgo(2), createdAt: daysAgo(32),
  },
  {
    id: 'zodiac-bar', name: '丁未羊年贺岁金条', category: 'zodiac', caption: '规格：20克、50克、100克、200克',
    image: productImages.zodiac, gallery: [productImages.zodiac], isNew: true, pricingMethod: '分档定价', status: '上架', stockLowThreshold: 5, sold: 28,
    variants: [makeVariant('zodiac-bar', 20, 12760, 18), makeVariant('zodiac-bar', 50, 31900, 9), makeVariant('zodiac-bar', 100, 63800, 4), makeVariant('zodiac-bar', 200, 127600, 2)],
    updatedAt: hoursAgo(5), createdAt: daysAgo(30),
  },
  {
    id: 'zodiac-legacy', name: '丁未羊年传世金条', category: 'zodiac', caption: '规格：30克、50克、100克',
    image: productImages.zodiac, gallery: [productImages.zodiac], isNew: false, pricingMethod: '分档定价', status: '下架', stockLowThreshold: 5, sold: 12,
    variants: [makeVariant('zodiac-legacy', 30, 19150, 7), makeVariant('zodiac-legacy', 50, 31900, 5), makeVariant('zodiac-legacy', 100, 63800, 0)],
    updatedAt: daysAgo(1), createdAt: daysAgo(28),
  },
  {
    id: 'bar-sheet', name: '足金金条 AU9999 薄片款', category: 'bar', caption: '薄片款 · 规格：10克、20克',
    image: productImages.bar, gallery: [productImages.bar], isNew: false, pricingMethod: '按金价联动', status: '上架', stockLowThreshold: 5, sold: 42,
    variants: [makeVariant('bar-sheet', 10, 6380, 26), makeVariant('bar-sheet', 20, 12760, 18)], updatedAt: hoursAgo(1), createdAt: daysAgo(45),
  },
  {
    id: 'bar-cf', name: '足金金条 AU9999 CF款', category: 'bar', caption: 'CF款 · 规格：10克、100克',
    image: productImages.bar, gallery: [productImages.bar], isNew: false, pricingMethod: '按金价联动', status: '上架', stockLowThreshold: 5, sold: 31,
    variants: [makeVariant('bar-cf', 10, 6380, 12), makeVariant('bar-cf', 100, 63800, 3)], updatedAt: hoursAgo(3), createdAt: daysAgo(42),
  },
  {
    id: 'bar-trapezoid', name: '足金金条 AU9999 梯形款', category: 'bar', caption: '梯形款 · 规格：20克、50克、100克、200克',
    image: productImages.bar, gallery: [productImages.bar], isNew: false, pricingMethod: '分档定价', status: '上架', stockLowThreshold: 5, sold: 25,
    variants: [makeVariant('bar-trapezoid', 20, 12760, 15), makeVariant('bar-trapezoid', 50, 31900, 8), makeVariant('bar-trapezoid', 100, 63800, 6), makeVariant('bar-trapezoid', 200, 127600, 0)],
    updatedAt: hoursAgo(8), createdAt: daysAgo(40),
  },
  {
    id: 'coin', name: '足金投资金币', category: 'coin', caption: '规格：2克',
    image: productImages.coin, gallery: [productImages.coin], isNew: false, pricingMethod: '固定售价', status: '上架', stockLowThreshold: 5, sold: 19,
    variants: [makeVariant('coin', 2, 1356, 22)], updatedAt: daysAgo(2), createdAt: daysAgo(50),
  },
  {
    id: 'bean', name: '足金金豆', category: 'bar', caption: '规格：1克',
    image: productImages.bean, gallery: [productImages.bean], isNew: false, pricingMethod: '固定售价', status: '上架', stockLowThreshold: 5, sold: 58,
    variants: [makeVariant('bean', 1, 668, 4)], updatedAt: hoursAgo(6), createdAt: daysAgo(36),
  },
  {
    id: 'knot', name: '福运中国结金章', category: 'zodiac', caption: '规格：1克',
    image: productImages.zodiac, gallery: [productImages.zodiac], isNew: false, pricingMethod: '固定售价', status: '下架', stockLowThreshold: 5, sold: 9,
    variants: [makeVariant('knot', 1, 768, 16)], updatedAt: daysAgo(4), createdAt: daysAgo(60),
  },
]

const products = productSeed.map((item) => summarizeProduct(item))
mock.seed('products', products)

const productVariants = products.flatMap((product) =>
  product.variants.map((variant) => ({
    ...variant,
    productId: product.id,
    productName: product.name,
    category: product.category,
    updatedAt: product.updatedAt,
  })),
)
mock.seed('productVariants', productVariants)

const productCategories = [
  { id: 'bar', name: '金条', code: 'bar', description: '投资金条、金豆等标准化投资金商品', sort: 1, status: '启用', productCount: products.filter((item) => item.category === 'bar').length, updatedAt: hoursAgo(6), createdAt: daysAgo(90) },
  { id: 'zodiac', name: '生肖金条', code: 'zodiac', description: '生肖贺岁与收藏礼赠系列', sort: 2, status: '启用', productCount: products.filter((item) => item.category === 'zodiac').length, updatedAt: daysAgo(1), createdAt: daysAgo(88) },
  { id: 'coin', name: '金币', code: 'coin', description: '足金投资金币与纪念金币', sort: 3, status: '启用', productCount: products.filter((item) => item.category === 'coin').length, updatedAt: daysAgo(2), createdAt: daysAgo(86) },
]
mock.seed('productCategories', productCategories)

const stockRecords = [
  { id: 'STK20261122001', variantId: 'bean:1g', productName: '足金金豆', variantLabel: '1g', changeType: '销售出库', beforeStock: 8, changeQuantity: -4, afterStock: 4, reason: '销售订单支付成功自动扣减', operator: '系统', createdAt: hoursAgo(6) },
  { id: 'STK20261122002', variantId: 'bar-sheet:10g', productName: '足金金条 AU9999 薄片款', variantLabel: '10g', changeType: '采购入库', beforeStock: 16, changeQuantity: 10, afterStock: 26, reason: '本周安全库存补货', operator: '林晓', createdAt: hoursAgo(9) },
  { id: 'STK20261121001', variantId: 'zodiac-bar:100g', productName: '丁未羊年贺岁金条', variantLabel: '100g', changeType: '盘点调整', beforeStock: 5, changeQuantity: -1, afterStock: 4, reason: '月度盘点差异调整', operator: '仓储管理员', createdAt: daysAgo(1) },
  { id: 'STK20261120001', variantId: 'bar-cf:10g', productName: '足金金条 AU9999 CF款', variantLabel: '10g', changeType: '取消回补', beforeStock: 11, changeQuantity: 1, afterStock: 12, reason: '订单取消自动回补库存', operator: '系统', createdAt: daysAgo(2) },
]
mock.seed('stockRecords', stockRecords)

const priceRecords = [
  { id: 'PRC20261122001', productId: 'bar-sheet', productName: '足金金条 AU9999 薄片款', variantLabel: '10g', pricingMethod: '按金价联动', oldPrice: 6350, newPrice: 6380, reason: '基础金价更新自动重算', operator: '系统', createdAt: hoursAgo(1) },
  { id: 'PRC20261121001', productId: 'zodiac-sheet', productName: '丁未羊年金片', variantLabel: '1g', pricingMethod: '固定售价', oldPrice: 708, newPrice: 728, reason: '贺岁系列价格调整', operator: '林晓', createdAt: daysAgo(1) },
  { id: 'PRC20261120001', productId: 'coin', productName: '足金投资金币', variantLabel: '2g', pricingMethod: '固定售价', oldPrice: 1326, newPrice: 1356, reason: '工艺成本更新', operator: '林晓', createdAt: daysAgo(2) },
]
mock.seed('priceRecords', priceRecords)

/* ---------- 商品中心：金价 / 销售溢价 ---------- */

const goldRates = [
  { id: 'sale', rateType: 'sale', name: '销售基础金价', price: 608, source: '上海黄金交易所 Au99.99', status: '正常', marketStatus: 'live', fetchIntervalMin: 30, spikeThreshold: 2, updatedAt: hoursAgo(0.5) },
]
mock.seed('goldRates', goldRates)

const rateSeriesSeed = {
  today: [['09:00', 583.2], ['09:30', 583.8], ['10:00', 584.6], ['10:30', 582.6], ['11:00', 584.4], ['11:30', 585.9], ['13:30', 585.4], ['14:00', 586]],
  week: [['周一', 580.4], ['周二', 582.1], ['周三', 581.6], ['周四', 583.9], ['周五', 584.8], ['周六', 583.2], ['周日', 586]],
  month: [['10-01', 573.2], ['10-04', 575.8], ['10-07', 574.1], ['10-10', 577.6], ['10-13', 576.9], ['10-16', 579.4], ['10-19', 581.2], ['10-22', 580.1], ['10-25', 583.6], ['10-31', 586]],
  year: [['1月', 512.4], ['2月', 520.1], ['3月', 531.6], ['4月', 528.2], ['5月', 540.7], ['6月', 552.3], ['7月', 548.9], ['8月', 559.4], ['9月', 566.8], ['10月', 571.5], ['11月', 586]],
}
const goldRatePoints = Object.entries(rateSeriesSeed).flatMap(([period, points]) =>
  points.map(([label, price], index) => ({
    id: `sale-${period}-${index}`,
    rateType: 'sale',
    period,
    label,
    price: roundMoney(price + 22),
    sequence: index + 1,
  })),
)
mock.seed('goldRatePoints', goldRatePoints)

const goldRateRecords = [
  { id: 'GR20261122003', rateType: 'sale', rateName: '销售基础金价', changeType: '自动拉取', oldPrice: 607.6, newPrice: 608, source: '上海黄金交易所 Au99.99', reason: '交易时段定时拉取', operator: '系统', createdAt: hoursAgo(0.5) },
  { id: 'GR20261122001', rateType: 'sale', rateName: '销售基础金价', changeType: '自动拉取', oldPrice: 607.2, newPrice: 607.6, source: '上海黄金交易所 Au99.99', reason: '交易时段定时拉取', operator: '系统', createdAt: hoursAgo(1) },
]
mock.seed('goldRateRecords', goldRateRecords)

const salePremiumRules = [
  { id: 'SPR-BAR-01', name: '投资金条标准溢价', code: 'SPR-BAR-01', category: 'bar', categoryName: '金条', premiumRate: 0.0493, craftFee: 0, linkedCount: 2, status: '启用', version: 'V3.2', effectiveAt: hoursAgo(1), operator: '林晓', remark: '标准投资金条售价联动规则', createdAt: daysAgo(100) },
  { id: 'SPR-ZODIAC-01', name: '生肖礼赠系列溢价', code: 'SPR-ZODIAC-01', category: 'zodiac', categoryName: '生肖金条', premiumRate: 0.08, craftFee: 12, linkedCount: 0, status: '启用', version: 'V2.4', effectiveAt: daysAgo(1), operator: '林晓', remark: '包含生肖工艺与礼赠包装成本', createdAt: daysAgo(95) },
  { id: 'SPR-COIN-01', name: '投资金币标准溢价', code: 'SPR-COIN-01', category: 'coin', categoryName: '金币', premiumRate: 0.06, craftFee: 15, linkedCount: 0, status: '启用', version: 'V1.9', effectiveAt: daysAgo(2), operator: '林晓', remark: '金币铸造工艺费按克计收', createdAt: daysAgo(90) },
]
mock.seed('salePremiumRules', salePremiumRules)

const salePremiumRuleVersions = salePremiumRules.map((item) => ({ ...item, id: `${item.id}-${item.version}`, ruleId: item.id, changeReason: '当前生效版本归档', createdAt: item.effectiveAt }))
mock.seed('salePremiumRuleVersions', salePremiumRuleVersions)

/* ---------- 交易中心：销售 / 售后 ---------- */

function paginateRows(rows, page = 1, pageSize = 20) {
  const start = (Number(page) - 1) * Number(pageSize)
  return { list: rows.slice(start, start + Number(pageSize)), total: rows.length }
}

const salesStatusSeed = ['待付款', '待付款', '待付款', '待发货', '待发货', '待发货', '待收货', '待收货', '已完成', '售后中', '售后中', '售后中', '已取消', '已取消']
const saleCustomers = [
  ['张*', '138****6621', '上海市浦东新区世纪大道 100 号'],
  ['李*', '139****1806', '北京市朝阳区建国路 88 号'],
  ['王*', '136****7302', '深圳市福田区福华三路 16 号'],
  ['陈*', '137****4519', '杭州市西湖区文三路 90 号'],
  ['刘*', '135****9027', '成都市锦江区红星路三段 1 号'],
  ['赵*', '188****3156', '南京市玄武区中山路 18 号'],
  ['周*', '186****0473', '苏州市工业园区苏州大道 9 号'],
]
const salesOrders = salesStatusSeed.map((status, index) => {
  const product = products[(index * 3 + 1) % products.length]
  const variant = product.variants[index % product.variants.length]
  const quantity = index % 5 === 0 ? 2 : 1
  const goodsAmount = roundMoney(variant.price * quantity)
  const createdAt = hoursAgo(index * 9 + 3)
  const paid = !['待付款', '已取消'].includes(status)
  const shipped = ['待收货', '已完成', '售后中'].includes(status)
  const customerIndex = index % saleCustomers.length
  const customer = saleCustomers[customerIndex]
  return {
    id: `SO202611${String(22001 + index)}`,
    memberId: `M${String(customerIndex + 1).padStart(6, '0')}`,
    items: [{ productId: product.id, variantId: variant.id, productName: product.name, variantLabel: variant.label, grams: variant.grams, image: product.image, price: variant.price, quantity }],
    userName: customer[0], phone: customer[1], receiver: customer[0], address: customer[2],
    goodsAmount, freightAmount: 0, totalAmount: goodsAmount,
    payMethod: ['微信支付', '支付宝', '银行转账'][index % 3], status,
    createdAt, paidAt: paid ? new Date(new Date(createdAt).getTime() + 10 * 60 * 1000).toISOString() : '',
    logistics: shipped ? { carrier: '顺丰速运', trackingNo: `SF1440${String(66210000 + index)}`, shippedAt: hoursAgo(index * 4 + 1) } : null,
    remark: index % 4 === 0 ? '请使用礼盒包装' : '', internalRemark: index === 4 ? '大客户订单，优先拣货' : '',
    abnormal: index === 6, abnormalReason: index === 6 ? '物流超过 48 小时未更新' : '',
    previousStatus: status === '售后中' ? (index === 9 ? '已完成' : '待收货') : '',
  }
})
mock.seed('salesOrders', salesOrders)

const afterSaleSeed = [
  { orderIndex: 9, type: '仅退款', status: '待审核', reason: '商品价格问题', description: '下单后发现同款价格调整，申请退还差额。' },
  { orderIndex: 10, type: '退货退款', status: '待审核', reason: '商品与描述不符', description: '收到商品后认为包装与预期不符，申请退货退款。' },
  { orderIndex: 11, type: '仅退款', status: '处理中', reason: '物流异常', description: '物流长时间未更新，平台已同意退款申请，等待财务处理。' },
  { orderIndex: 8, type: '退货退款', status: '已完成', reason: '商品破损', description: '历史售后已完成，退货商品已验收。' },
  { orderIndex: 6, type: '仅退款', status: '已拒绝', reason: '重复申请', description: '同一订单存在重复售后申请。' },
  { orderIndex: 7, type: '退货退款', status: '已拒绝', reason: '凭证不足', description: '未提供有效商品照片或检测凭证。' },
]
const afterSales = afterSaleSeed.map((item, index) => {
  const order = salesOrders[item.orderIndex]
  const appliedAt = hoursAgo(index * 13 + 6)
  return {
    id: `AS202611${String(22001 + index)}`, orderId: order.id, userName: order.userName, phone: order.phone,
    type: item.type, reason: item.reason, description: item.description,
    applyAmount: index === 0 ? 100 : order.totalAmount, status: item.status, appliedAt,
    evidences: [`售后凭证_${index + 1}.jpg`, index % 2 === 0 ? '沟通记录.png' : '商品细节.jpg'],
    previousOrderStatus: order.previousStatus || order.status,
    reviewRemark: item.status === '已拒绝' ? '现有凭证不足以支持本次售后申请' : item.status === '处理中' ? '资料核验通过，同意进入后续处理' : item.status === '已完成' ? '售后事项已处理完成' : '',
    reviewedAt: ['处理中', '已完成', '已拒绝'].includes(item.status) ? hoursAgo(index * 5 + 2) : '',
  }
})
mock.seed('afterSales', afterSales)

/* ---------- 物流中心：发货记录 / 物流轨迹 ---------- */

const deliveryStatusSeed = ['异常', '派送中', '已签收', '派送中', '运输中', '已签收']

const deliveries = salesOrders
  .filter((order) => order.logistics)
  .map((order, index) => {
    const status = deliveryStatusSeed[index] || '运输中'
    const signed = status === '已签收'
    const abnormal = status === '异常'
    const shippedAt = order.logistics.shippedAt
    const expectedAt = new Date(new Date(shippedAt).getTime() + 2 * 24 * 60 * 60 * 1000).toISOString()
    return {
      id: `DL202611${String(22001 + index)}`,
      orderId: order.id,
      carrier: order.logistics.carrier,
      trackingNo: order.logistics.trackingNo,
      receiver: order.receiver,
      phone: order.phone,
      address: order.address,
      itemSummary: `${order.items[0].productName} · ${order.items[0].variantLabel} × ${order.items[0].quantity}`,
      itemCount: order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
      totalAmount: order.totalAmount,
      status,
      shippedAt,
      expectedAt,
      signedAt: signed ? new Date(new Date(shippedAt).getTime() + 30 * 60 * 60 * 1000).toISOString() : '',
      signer: signed ? '本人签收' : '',
      operator: '客服服务 何峰',
      remark: abnormal ? '物流超过 48 小时未更新，已联系承运商核查' : '',
      abnormal,
      abnormalReason: abnormal ? '物流超过 48 小时未更新' : '',
    }
  })
mock.seed('deliveries', deliveries)

const trackingEvents = []

deliveries.forEach((delivery) => {
  const base = new Date(delivery.shippedAt).getTime()
  const nodes = [
    { status: '已揽收', description: `快件已由${delivery.carrier}上海浦东营业点揽收`, offset: 0 },
    { status: '运输中', description: '快件已到达上海转运中心，准备发出', offset: 5 },
    { status: '运输中', description: `快件已到达${delivery.address.slice(0, 6)}分拨中心`, offset: 20 },
  ]
  if (['派送中', '已签收'].includes(delivery.status)) {
    nodes.push({ status: '派送中', description: '快件正在派送中，请保持电话畅通', offset: 28 })
  }
  if (delivery.status === '已签收') {
    nodes.push({ status: '已签收', description: `快件已签收，签收人：${delivery.signer || '本人'}`, offset: 32 })
  }
  if (delivery.status === '异常') {
    nodes.push({ status: '异常', description: '物流超过 48 小时未更新，已联系承运商核查', offset: 50 })
  }
  nodes.forEach((node, index) => {
    trackingEvents.push({
      id: `TE-D-${delivery.id}-${index}`,
      bizType: '销售发货',
      bizId: delivery.orderId,
      deliveryId: delivery.id,
      trackingNo: delivery.trackingNo,
      status: node.status,
      description: node.description,
      occurredAt: new Date(base + node.offset * 60 * 60 * 1000).toISOString(),
    })
  })
})

mock.seed('trackingEvents', trackingEvents)

/* ---------- 会员中心：会员 / 实名核验 / 会员等级 ---------- */

const MEMBER_REAL_NAME_STATUSES = ['未实名', '审核中', '已实名', '失败']
const MEMBER_ACCOUNT_STATUS_NAMES = { normal: '正常', frozen: '冻结', cancelled: '注销' }
const memberNames = [
  '张晨', '李萌', '王磊', '陈晨', '刘洋', '赵敏', '周杰',
  '孙悦', '吴迪', '郑凯', '冯雪', '褚亮', '卫宁', '蒋欣',
  '沈涛', '韩梅', '杨帆', '朱军', '秦川', '尤静', '许明',
  '何芳', '吕伟', '施雨', '孔杰', '曹颖', '严华', '安然',
]
const linkedMemberPhones = ['13800006621', '13900001806', '13600007302', '13700004519', '13500009027', '18800003156', '18600000473']
const memberVerifyKindSeed = ['failed', 'failed', 'pending', 'pending', 'rejected', 'unverified', 'verified', 'verified', 'failed', 'unverified', 'verified', 'pending', 'unverified', 'verified', 'verified', 'unverified', 'verified', 'failed', 'verified', 'verified', 'unverified']
const memberRegions = ['上海市 上海市 浦东新区', '北京市 北京市 朝阳区', '广东省 深圳市 福田区', '浙江省 杭州市 西湖区', '四川省 成都市 锦江区', '江苏省 南京市 玄武区', '江苏省 苏州市 工业园区']
function memberVerifyKind(index) {
  return index < linkedMemberPhones.length ? 'verified' : memberVerifyKindSeed[index - linkedMemberPhones.length]
}
const memberIdentityImages = {
  idFront: productImage('generic Chinese resident identity card front side sample on neutral desk, blurred personal details, document scan mockup, no readable text, no watermark', 'landscape_4_3'),
  idBack: productImage('generic Chinese resident identity card back side sample on neutral desk, blurred emblem and details, document scan mockup, no readable text, no watermark', 'landscape_4_3'),
  license: productImage('generic Chinese business license certificate on desk, blurred seal and text, corporate registration document mockup, no readable text, no watermark', 'landscape_4_3'),
}

const individualMembers = memberNames.map((name, index) => {
  const id = `M${String(index + 1).padStart(6, '0')}`
  const verified = memberVerifyKind(index) === 'verified'
  const verifiedAt = verified ? new Date(new Date(daysAgo(30 + index)).getTime() + 10 * 60 * 1000).toISOString() : ''
  const idNo = `11010119900101${String(1000 + index)}`
  const phone = linkedMemberPhones[index] || String(13910000000 + index)
  return {
    id,
    name,
    nickname: `黄金用户${phone.slice(-4)}`,
    phone,
    customerType: 'individual',
    registeredAt: daysAgo(420 - index * 11),
    loginAt: hoursAgo(index * 7 + 2),
    accountStatus: index === 1 ? 'frozen' : index === 26 ? 'cancelled' : 'normal',
    address: { id: `ADDR${String(index + 1).padStart(4, '0')}`, name, phone, region: memberRegions[index % memberRegions.length], detail: '详细地址 *** 号' },
    ...(verified
      ? {
          realNameAuth: {
            name,
            idNo,
            verifiedAt,
            faceVerifiedAt: verifiedAt,
            eSignOpenedAt: verifiedAt,
            eSignPhone: phone,
            idFront: [memberIdentityImages.idFront],
            idBack: [memberIdentityImages.idBack],
          },
        }
      : {}),
  }
})

/** 企业会员：企业认证资料按图3/图4字段建模，状态与个人实名分开 */
const enterpriseMembers = [
  {
    id: 'M900001',
    name: '安盛华黄金珠宝有限公司',
    nickname: '安盛华采购部',
    phone: '13900139000',
    customerType: 'enterprise',
    registeredAt: daysAgo(260),
    loginAt: hoursAgo(4),
    accountStatus: 'normal',
    address: { id: 'ADDR9001', name: '安盛华黄金珠宝有限公司', phone: '13900139000', region: '广东省 深圳市 福田区', detail: '深南大道 1000 号' },
    enterpriseKyc: {
      status: '已认证',
      submittedAt: daysAgo(258),
      verifiedAt: daysAgo(257),
      companyName: '安盛华黄金珠宝有限公司',
      creditCode: '91440300MA5D8X9X8X',
      companyType: '有限责任公司',
      capital: '500 万元',
      legalName: '张三',
      legalIdNo: '440300199001011234',
      legalPhone: '13800138000',
      licensePhoto: memberIdentityImages.license,
      idFrontPhoto: memberIdentityImages.idFront,
      idBackPhoto: memberIdentityImages.idBack,
      bankName: '中国工商银行深圳福田支行',
      bankAccountNo: '4000023409200078901',
      remark: '企业认证已通过',
    },
  },
  {
    id: 'M900002',
    name: '深圳市金瑞投资有限公司',
    nickname: '金瑞投资采购',
    phone: '13900139001',
    customerType: 'enterprise',
    registeredAt: daysAgo(96),
    loginAt: hoursAgo(9),
    accountStatus: 'normal',
    address: { id: 'ADDR9002', name: '深圳市金瑞投资有限公司', phone: '13900139001', region: '广东省 深圳市 南山区', detail: '科技园南区 8 栋' },
    enterpriseKyc: {
      status: '审核中',
      submittedAt: daysAgo(2),
      verifiedAt: '',
      companyName: '深圳市金瑞投资有限公司',
      creditCode: '91440300MA5F12345A',
      companyType: '有限责任公司',
      capital: '1000 万元',
      legalName: '李四',
      legalIdNo: '440300198803152216',
      legalPhone: '13800138001',
      licensePhoto: memberIdentityImages.license,
      idFrontPhoto: memberIdentityImages.idFront,
      idBackPhoto: memberIdentityImages.idBack,
      bankName: '招商银行深圳分行营业部',
      bankAccountNo: '755900123456789',
      remark: '等待人工复核营业执照与法人信息',
    },
  },
  {
    id: 'M900003',
    name: '广州恒泰珠宝有限公司',
    nickname: '恒泰珠宝行政',
    phone: '13900139002',
    customerType: 'enterprise',
    registeredAt: daysAgo(41),
    loginAt: daysAgo(3),
    accountStatus: 'normal',
    address: { id: 'ADDR9003', name: '广州恒泰珠宝有限公司', phone: '13900139002', region: '广东省 广州市 天河区', detail: '珠江新城华夏路 12 号' },
    enterpriseKyc: {
      status: '已驳回',
      submittedAt: daysAgo(6),
      verifiedAt: '',
      companyName: '广州恒泰珠宝有限公司',
      creditCode: '91440101MA9Y8K7L6B',
      companyType: '有限责任公司',
      capital: '800 万元',
      legalName: '王五',
      legalIdNo: '440300199205201234',
      legalPhone: '13800138002',
      licensePhoto: memberIdentityImages.license,
      idFrontPhoto: memberIdentityImages.idFront,
      idBackPhoto: memberIdentityImages.idBack,
      bankName: '中国建设银行广州天河支行',
      bankAccountNo: '440501234567890',
      remark: '营业执照照片模糊，请重新上传',
    },
  },
]

const members = [...individualMembers, ...enterpriseMembers]
mock.seed('members', members)

const memberVerifyRecords = individualMembers.filter((member, index) => memberVerifyKind(index) !== 'unverified').map((member) => {
  const index = Number(member.id.slice(1)) - 1
  const kind = memberVerifyKind(index)
  const verified = kind === 'verified'
  const submittedAt = verified
    ? new Date(new Date(member.realNameAuth.verifiedAt).getTime() - 10 * 60 * 1000).toISOString()
    : hoursAgo(index * 3 + 5)
  const status = verified ? '已通过' : kind === 'pending' ? '审核中' : kind === 'failed' ? '失败' : '已驳回'
  return {
    id: `RV${String(index + 1).padStart(6, '0')}`,
    memberId: member.id,
    phone: member.phone,
    name: member.name,
    idNo: `11010119900101${String(1000 + index)}`,
    channel: index % 2 === 0 ? '公安二要素 + 人脸比对' : '身份证二要素核验',
    status,
    submittedAt,
    verifiedAt: verified ? member.realNameAuth.verifiedAt : '',
    reviewedAt: verified ? member.realNameAuth.verifiedAt : kind === 'rejected' ? hoursAgo(index * 3 + 4) : '',
    failureReason: kind === 'failed' ? (index % 2 === 0 ? '人脸比对未通过' : '姓名与身份证信息不一致') : kind === 'rejected' ? '证件照片模糊，无法完成人工复核' : '',
    operator: verified ? '系统自动核验' : kind === 'rejected' ? '系统管理员' : '',
    reviewRemark: verified ? '自动核验通过' : kind === 'pending' ? '等待核验渠道返回' : kind === 'failed' ? '自动核验失败，待人工复核' : '证件照片模糊，请用户重新提交',
  }
})
mock.seed('memberVerifyRecords', memberVerifyRecords)

/**
 * 会员等级：个人 / 企业两组，等级划分与命名对齐用户端「会员等级」页。
 * 初始额度与升级门槛取用户端口径；管理端可分别维护两组配置。
 */
const memberLevels = [
  { id: 'IND-L1', group: 'individual', code: 'L1', sort: 1, name: '普通会员', condition: '实名认证通过即可达成', threshold: 0, singleLimit: 30000, dailyLimit: 50000, monthlyLimit: 200000, status: '启用', remark: '实名认证通过后自动达成', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
  { id: 'IND-L2', group: 'individual', code: 'L2', sort: 2, name: '白银会员', condition: '累计买入满 10 万', threshold: 100000, singleLimit: 100000, dailyLimit: 200000, monthlyLimit: 800000, status: '启用', remark: '按账户累计买入金额自动评定', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
  { id: 'IND-L3', group: 'individual', code: 'L3', sort: 3, name: '黄金会员', condition: '累计买入满 50 万', threshold: 500000, singleLimit: 500000, dailyLimit: 1000000, monthlyLimit: 4000000, status: '启用', remark: '按账户累计买入金额自动评定', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
  { id: 'IND-L4', group: 'individual', code: 'L4', sort: 4, name: '铂金会员', condition: '累计买入满 200 万', threshold: 2000000, singleLimit: 2000000, dailyLimit: 5000000, monthlyLimit: 20000000, status: '启用', remark: '按账户累计买入金额自动评定', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
  { id: 'ENT-L1', group: 'enterprise', code: 'L1', sort: 1, name: '普通会员', condition: '企业认证通过即可达成', threshold: 0, singleLimit: 30000, dailyLimit: 50000, monthlyLimit: 200000, status: '启用', remark: '企业认证通过后自动达成', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
  { id: 'ENT-L2', group: 'enterprise', code: 'L2', sort: 2, name: '白银会员', condition: '累计采购满 10 万', threshold: 100000, singleLimit: 100000, dailyLimit: 200000, monthlyLimit: 800000, status: '启用', remark: '按企业账户累计采购金额自动评定', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
  { id: 'ENT-L3', group: 'enterprise', code: 'L3', sort: 3, name: '黄金会员', condition: '累计采购满 50 万', threshold: 500000, singleLimit: 500000, dailyLimit: 1000000, monthlyLimit: 4000000, status: '启用', remark: '按企业账户累计采购金额自动评定', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
  { id: 'ENT-L4', group: 'enterprise', code: 'L4', sort: 4, name: '铂金会员', condition: '累计采购满 200 万', threshold: 2000000, singleLimit: 2000000, dailyLimit: 5000000, monthlyLimit: 20000000, status: '启用', remark: '按企业账户累计采购金额自动评定', updatedAt: daysAgo(30), updatedBy: '系统管理员' },
]
mock.seed('memberLevels', memberLevels)

function maskMemberPhone(value) {
  const phone = String(value || '')
  return /^\d{11}$/.test(phone) ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone
}
function maskMemberName(value) {
  const name = String(value || '')
  if (!name || name.includes('*') || name.length <= 1) return name
  return `${name.slice(0, 1)}${'*'.repeat(name.length - 1)}`
}
function maskMemberIdNo(value) {
  const idNo = String(value || '')
  if (!idNo || idNo.includes('*') || idNo.length < 10) return idNo
  return `${idNo.slice(0, 4)}**********${idNo.slice(-4)}`
}
function maskMemberAddress(address) {
  if (!address) return '-'
  if (typeof address === 'string') return address.includes('*') ? address : `${address.slice(0, 6)}****`
  return `${address.region || ''} ${address.detail || '***'}`.trim()
}
function getMemberRealNameStatus(member, verifyRecords = []) {
  if (member?.customerType === 'enterprise') {
    const status = member.enterpriseKyc?.status
    if (status === '已认证') return '已实名'
    if (status === '审核中') return '审核中'
    if (status === '已驳回' || status === '失败') return '失败'
    return '未实名'
  }
  if (member?.realNameAuth?.verifiedAt) return '已实名'
  const latest = verifyRecords
    .filter((record) => record.memberId === member?.id)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0]
  if (latest?.status === '审核中') return '审核中'
  if (latest?.status === '失败') return '失败'
  if (latest?.status === '已通过') return '已实名'
  return '未实名'
}
function isCountedSaleOrder(order) {
  return !['待付款', '已取消'].includes(order.status)
}
function summarizeMember(member, salesOrders = [], verifyRecords = [], now = new Date()) {
  const memberSales = salesOrders.filter((order) => order.memberId === member.id)
  const countedSales = memberSales.filter(isCountedSaleOrder)
  const year = now.getFullYear()
  const month = now.getMonth()
  const monthSales = countedSales.filter((order) => {
    const createdAt = new Date(order.createdAt)
    return createdAt.getFullYear() === year && createdAt.getMonth() === month
  })
  const latestVerifyRecord = verifyRecords
    .filter((record) => record.memberId === member.id)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0] || null
  return {
    ...member,
    realNameStatus: getMemberRealNameStatus(member, verifyRecords),
    totalSalesOrders: countedSales.length,
    totalSalesAmount: roundMoney(countedSales.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0)),
    monthSalesAmount: roundMoney(monthSales.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0)),
    latestVerifyRecord,
  }
}
const tradeLogs = [
  ...salesOrders.map((order, index) => ({ id: `TL-S-${index}`, bizType: '销售订单', bizId: order.id, action: '订单创建', beforeStatus: '-', afterStatus: order.status, reason: '用户端提交订单', operator: '系统', createdAt: order.createdAt })),
  ...afterSales.map((item, index) => ({ id: `TL-A-${index}`, bizType: '售后单', bizId: item.id, action: '提交售后申请', beforeStatus: '-', afterStatus: item.status, reason: item.reason, operator: '用户', createdAt: item.appliedAt })),
  ...members.filter((member) => member.accountStatus !== 'normal').map((member, index) => ({
    id: `TL-M-${index}`,
    bizType: '会员',
    bizId: member.id,
    action: member.accountStatus === 'frozen' ? '冻结账号' : '注销账号',
    beforeStatus: '正常',
    afterStatus: MEMBER_ACCOUNT_STATUS_NAMES[member.accountStatus],
    reason: member.accountStatus === 'frozen' ? '异常登录风险，暂时冻结账号' : '用户注销，交易记录保留',
    operator: member.accountStatus === 'frozen' ? '风控管理员' : '用户',
    createdAt: member.loginAt,
  })),
]
mock.seed('tradeLogs', tradeLogs)

function addTradeLog({ bizType, bizId, action, beforeStatus = '', afterStatus = '', reason = '', operator = '系统管理员' }) {
  return mock.create('tradeLogs', { id: `TL${Date.now()}${Math.floor(Math.random() * 1000)}`, bizType, bizId, action, beforeStatus, afterStatus, reason, operator, createdAt: new Date().toISOString() })
}

/* ---------- 系统管理：协议文案 / 数据字典 / 消息通知 ---------- */

const agreements = [
  {
    id: 'AG001',
    code: 'UAS-USER',
    name: '用户服务协议',
    type: '用户协议',
    platform: '用户端小程序',
    version: 'v3.2',
    status: '已发布',
    effectiveAt: daysAgo(30),
    updatedAt: daysAgo(30),
    updatedBy: '法务合规 王琳',
    publishedAt: daysAgo(30),
    content: [
      '一、协议范围',
      '本协议是您与安盛华黄金运营平台之间就注册、购买及会员服务达成的约定。',
      '二、账号与实名',
      '用户应使用本人真实信息完成注册与实名认证，并妥善保管账号及验证码。',
      '三、交易规则',
      '商品价格以提交订单时页面展示为准，交易完成后按平台规则生成凭证。',
      '四、协议更新',
      '协议更新后将在平台内提前公示，公示期满后生效。',
    ].join('\n'),
    history: [
      { version: 'v3.1', status: '已下线', updatedAt: daysAgo(210), updatedBy: '法务合规 王琳', content: '历史版本：用户服务协议 v3.1（已归档）' },
      { version: 'v3.0', status: '已下线', updatedAt: daysAgo(400), updatedBy: '法务合规 王琳', content: '历史版本：用户服务协议 v3.0（已归档）' },
    ],
    createdAt: daysAgo(420),
  },
  {
    id: 'AG002',
    code: 'UAS-PRIVACY',
    name: '隐私政策',
    type: '隐私政策',
    platform: '全平台',
    version: 'v2.6',
    status: '已发布',
    effectiveAt: daysAgo(45),
    updatedAt: daysAgo(45),
    updatedBy: '法务合规 王琳',
    publishedAt: daysAgo(45),
    content: [
      '一、信息收集范围',
      '为完成实名认证与下单，平台会收集姓名、证件号码、联系方式及收货信息。',
      '二、信息使用',
      '上述信息仅用于身份核验、订单履约、售后处理及风险控制，不用于与服务无关的用途。',
      '三、信息展示',
      '管理端仅展示脱敏后的手机号与证件信息，完整信息按权限分级受控访问。',
      '四、信息删除',
      '会员注销后，交易与合规留痕信息按监管要求保留，其余信息按规则处理。',
    ].join('\n'),
    history: [
      { version: 'v2.5', status: '已下线', updatedAt: daysAgo(240), updatedBy: '法务合规 王琳', content: '历史版本：隐私政策 v2.5（已归档）' },
    ],
    createdAt: daysAgo(430),
  },
  {
    id: 'AG003',
    code: 'UAS-REALNAME',
    name: '实名认证服务协议',
    type: '业务规则',
    platform: '用户端小程序',
    version: 'v1.4',
    status: '已发布',
    effectiveAt: daysAgo(90),
    updatedAt: daysAgo(90),
    updatedBy: '风控合规 赵磊',
    publishedAt: daysAgo(90),
    content: [
      '一、认证方式',
      '平台支持身份证二要素核验与人脸比对两种方式，具体以页面展示为准。',
      '二、认证失败',
      '核验失败时用户可重新提交，连续失败将转人工复核并限制部分交易能力。',
      '三、信息保护',
      '认证信息经加密存储，仅用于身份核验与监管报送。',
    ].join('\n'),
    history: [],
    createdAt: daysAgo(390),
  },
  {
    id: 'AG005',
    code: 'UAS-RISK',
    name: '交易风险提示书',
    type: '业务规则',
    platform: '用户端小程序',
    version: 'v1.2',
    status: '已发布',
    effectiveAt: daysAgo(120),
    updatedAt: daysAgo(120),
    updatedBy: '风控合规 赵磊',
    publishedAt: daysAgo(120),
    content: [
      '一、价格波动',
      '黄金价格受市场因素影响存在波动，下单即视为接受当时展示价格。',
      '二、额度限制',
      '平台按会员实名状态设置单笔与自然月累计购买额度，超限将被拦截。',
      '三、风险提示',
      '请通过官方渠道交易，任何要求私下转账的行为均存在风险。',
    ].join('\n'),
    history: [],
    createdAt: daysAgo(360),
  },
  {
    id: 'AG006',
    code: 'UAS-MEMBER',
    name: '会员权益说明',
    type: '业务规则',
    platform: '用户端小程序',
    version: 'v0.9',
    status: '草稿',
    effectiveAt: '',
    updatedAt: daysAgo(4),
    updatedBy: '平台运营 林晓',
    publishedAt: '',
    content: [
      '一、会员等级',
      '会员等级根据有效交易与活跃情况划分，等级权益以页面展示为准。',
      '二、权益范围',
      '包含专属客服、活动优先参与及积分兑换等权益，具体以活动规则为准。',
    ].join('\n'),
    history: [],
    createdAt: daysAgo(18),
  },
  {
    id: 'AG007',
    code: 'ADM-SECURITY',
    name: '管理端数据安全规范',
    type: '隐私政策',
    platform: '管理端',
    version: 'v1.1',
    status: '已下线',
    effectiveAt: daysAgo(260),
    updatedAt: daysAgo(35),
    updatedBy: '技术保障 蒋婷',
    publishedAt: daysAgo(260),
    content: [
      '一、账号管理',
      '管理端账号实行实名制与最小权限原则，离岗人员账号应及时停用。',
      '二、数据访问',
      '敏感数据按角色授权访问，导出操作需二次确认并留存日志。',
      '三、终端安全',
      '禁止在公共终端登录管理端，离开工位须锁定屏幕。',
    ].join('\n'),
    history: [],
    createdAt: daysAgo(300),
  },
  {
    id: 'AG008',
    code: 'UAS-AFTERSALE',
    name: '售后服务规则',
    type: '业务规则',
    platform: '用户端小程序',
    version: 'v1.3',
    status: '已发布',
    effectiveAt: daysAgo(75),
    updatedAt: daysAgo(75),
    updatedBy: '客服服务 何峰',
    publishedAt: daysAgo(75),
    content: [
      '一、售后范围',
      '已签收商品在规则期限内出现质量或描述不符问题，可发起售后申请。',
      '二、凭证要求',
      '申请时需提供订单信息、商品照片及沟通记录等必要凭证。',
      '三、处理时效',
      '平台在收到完整资料后 48 小时内给出处理结论。',
    ].join('\n'),
    history: [
      { version: 'v1.2', status: '已下线', updatedAt: daysAgo(280), updatedBy: '客服服务 何峰', content: '历史版本：售后服务规则 v1.2（已归档）' },
    ],
    createdAt: daysAgo(340),
  },
  {
    id: 'AG009',
    code: 'UAS-LOGISTICS',
    name: '物流配送说明',
    type: '业务规则',
    platform: '全平台',
    version: 'v1.0',
    status: '已发布',
    effectiveAt: daysAgo(150),
    updatedAt: daysAgo(150),
    updatedBy: '平台运营 林晓',
    publishedAt: daysAgo(150),
    content: [
      '一、发货时效',
      '现货商品在订单支付后 24 小时内发出，特殊情况以订单页提示为准。',
      '二、保价与签收',
      '高价值商品默认保价，签收时请当面验货。',
    ].join('\n'),
    history: [],
    createdAt: daysAgo(330),
  },
  {
    id: 'AG010',
    code: 'UAS-POINTS',
    name: '积分与权益规则',
    type: '业务规则',
    platform: '用户端小程序',
    version: 'v1.5',
    status: '草稿',
    effectiveAt: '',
    updatedAt: daysAgo(9),
    updatedBy: '平台运营 林晓',
    publishedAt: '',
    content: [
      '一、积分获取',
      '会员完成有效交易后可获得积分，退款订单对应积分将同步扣回。',
      '二、积分有效期',
      '积分自获取之日起一年内有效，到期未使用自动失效。',
    ].join('\n'),
    history: [],
    createdAt: daysAgo(60),
  },
  {
    id: 'AG011',
    code: 'ADM-ACCOUNT',
    name: '管理端账号安全规范',
    type: '隐私政策',
    platform: '管理端',
    version: 'v2.0',
    status: '已发布',
    effectiveAt: daysAgo(40),
    updatedAt: daysAgo(40),
    updatedBy: '技术保障 蒋婷',
    publishedAt: daysAgo(40),
    content: [
      '一、登录安全',
      '管理端账号须开启双重验证，密码至少每 90 天更换一次。',
      '二、权限审批',
      '角色与权限变更需经部门负责人审批，变更记录留存备查。',
      '三、异常处理',
      '发现账号异常登录应立即冻结账号并通知技术保障部。',
    ].join('\n'),
    history: [],
    createdAt: daysAgo(120),
  },
]
mock.seed('agreements', agreements)

const dictionarySeed = [
  {
    id: 'DICT001',
    name: '商品品类',
    code: 'dict.product_category',
    status: '启用',
    remark: '商品中心商品归属的主品类',
    updatedBy: '系统管理员',
    updatedAt: daysAgo(8),
    items: [
      { id: 1, label: '金条', value: 'bar', sort: 1, status: '启用', remark: '投资金条类商品' },
      { id: 2, label: '生肖金条', value: 'zodiac', sort: 2, status: '启用', remark: '贺岁与纪念主题' },
      { id: 3, label: '金币', value: 'coin', sort: 3, status: '启用', remark: '投资金币' },
      { id: 4, label: '金豆', value: 'bean', sort: 4, status: '启用', remark: '小克重投资金' },
      { id: 5, label: '首饰金', value: 'jewelry', sort: 5, status: '停用', remark: '暂未开放销售' },
    ],
  },
  {
    id: 'DICT002',
    name: '黄金成色',
    code: 'dict.purity',
    status: '启用',
    remark: '销售商品使用的成色标准',
    updatedBy: '风控合规 赵磊',
    updatedAt: daysAgo(15),
    items: [
      { id: 1, label: '足金 999.9', value: '999.9', sort: 1, status: '启用', remark: '投资金主要成色' },
      { id: 2, label: '足金 999', value: '999', sort: 2, status: '启用', remark: '首饰金常见成色' },
      { id: 3, label: '足金 990', value: '990', sort: 3, status: '启用', remark: '首饰金常见成色' },
    ],
  },
  {
    id: 'DICT003',
    name: '销售订单状态',
    code: 'dict.sale_order_status',
    status: '启用',
    remark: '销售订单全流程状态',
    updatedBy: '系统管理员',
    updatedAt: daysAgo(21),
    items: [
      { id: 1, label: '待付款', value: 'pending_pay', sort: 1, status: '启用', remark: '' },
      { id: 2, label: '待发货', value: 'pending_ship', sort: 2, status: '启用', remark: '' },
      { id: 3, label: '待收货', value: 'pending_receive', sort: 3, status: '启用', remark: '' },
      { id: 4, label: '已完成', value: 'completed', sort: 4, status: '启用', remark: '' },
      { id: 5, label: '售后中', value: 'aftersale', sort: 5, status: '启用', remark: '' },
      { id: 6, label: '已取消', value: 'cancelled', sort: 6, status: '启用', remark: '' },
    ],
  },
  {
    id: 'DICT005',
    name: '支付方式',
    code: 'dict.pay_method',
    status: '启用',
    remark: '销售订单可用支付渠道',
    updatedBy: '财务结算 李静',
    updatedAt: daysAgo(26),
    items: [
      { id: 1, label: '微信支付', value: 'wechat', sort: 1, status: '启用', remark: '' },
      { id: 2, label: '支付宝', value: 'alipay', sort: 2, status: '启用', remark: '' },
      { id: 3, label: '银行卡', value: 'bank_card', sort: 3, status: '启用', remark: '' },
      { id: 4, label: '线下汇款', value: 'offline', sort: 4, status: '停用', remark: '仅大额订单人工开通' },
    ],
  },
  {
    id: 'DICT006',
    name: '物流承运商',
    code: 'dict.carrier',
    status: '启用',
    remark: '销售发货承运商',
    updatedBy: '客服服务 何峰',
    updatedAt: daysAgo(6),
    items: [
      { id: 1, label: '顺丰速运', value: 'sf', sort: 1, status: '启用', remark: '默认高价值商品承运商' },
      { id: 2, label: '京东物流', value: 'jd', sort: 2, status: '启用', remark: '' },
      { id: 3, label: '中国邮政', value: 'ems', sort: 3, status: '启用', remark: '偏远地区兜底' },
    ],
  },
  {
    id: 'DICT007',
    name: '通知渠道',
    code: 'dict.notice_channel',
    status: '停用',
    remark: '旧版通知渠道，迁移中',
    updatedBy: '系统管理员',
    updatedAt: daysAgo(70),
    items: [
      { id: 1, label: '站内信', value: 'inbox', sort: 1, status: '启用', remark: '' },
      { id: 2, label: '短信', value: 'sms', sort: 2, status: '启用', remark: '' },
      { id: 3, label: '邮件', value: 'email', sort: 3, status: '停用', remark: '暂未接入' },
    ],
  },
]
const dictionaries = dictionarySeed.map((item) => ({ ...item, itemCount: item.items.length }))
mock.seed('dictionaries', dictionaries)

const notices = [
  { id: 'NT001', title: '双十一黄金专场活动开始提醒', type: '活动公告', channel: '小程序订阅消息', audience: '全部会员', status: '已发送', content: '双十一黄金专场已开启，投资金条与生肖金条限时优惠，活动规则详见活动页。', sentAt: daysAgo(3), plannedAt: '', reachCount: 12840, readCount: 8962, createdBy: '平台运营 林晓', updatedAt: daysAgo(3) },
  { id: 'NT002', title: '金价波动风险提示', type: '风控提醒', channel: '站内信', audience: '已实名会员', status: '已发送', content: '近期黄金价格波动较大，请理性判断交易时机，下单前确认价格与额度。', sentAt: daysAgo(5), plannedAt: '', reachCount: 9210, readCount: 7315, createdBy: '风控合规 赵磊', updatedAt: daysAgo(5) },
  { id: 'NT004', title: '销售订单发货提醒', type: '交易提醒', channel: '短信', audience: '指定会员', status: '已发送', content: '您的黄金商品已发出，物流单号可在订单详情中查看。', sentAt: daysAgo(2), plannedAt: '', reachCount: 318, readCount: 0, createdBy: '系统', updatedAt: daysAgo(2) },
  { id: 'NT005', title: '会员实名审核结果通知', type: '系统通知', channel: '站内信', audience: '指定会员', status: '已发送', content: '您的实名认证资料已完成审核，可前往会员中心查看结果。', sentAt: daysAgo(4), plannedAt: '', reachCount: 64, readCount: 57, createdBy: '系统', updatedAt: daysAgo(4) },
  { id: 'NT006', title: '平台系统维护公告', type: '系统通知', channel: '站内信', audience: '平台员工', status: '定时发送', content: '平台将于本周日 02:00-04:00 进行系统维护，期间管理端暂停使用。', sentAt: '', plannedAt: hoursAgo(-20), reachCount: 0, readCount: 0, createdBy: '技术保障 蒋婷', updatedAt: daysAgo(1) },
  { id: 'NT007', title: '春节放假与发货安排', type: '活动公告', channel: '站内信', audience: '全部会员', status: '定时发送', content: '春节期间发货时间将有所调整，具体安排请查看公告详情。', sentAt: '', plannedAt: hoursAgo(-72), reachCount: 0, readCount: 0, createdBy: '平台运营 林晓', updatedAt: daysAgo(2) },
  { id: 'NT010', title: '双十二活动预热', type: '活动公告', channel: '小程序订阅消息', audience: '全部会员', status: '草稿', content: '双十二活动即将开启，敬请关注后续推送。', sentAt: '', plannedAt: '', reachCount: 0, readCount: 0, createdBy: '平台运营 林晓', updatedAt: daysAgo(8) },
  { id: 'NT011', title: '异常登录安全提醒', type: '风控提醒', channel: '短信', audience: '指定会员', status: '已撤回', content: '检测到您的账号存在异常登录，请及时修改密码并联系客服。', sentAt: daysAgo(7), plannedAt: '', reachCount: 42, readCount: 0, createdBy: '风控合规 赵磊', updatedAt: daysAgo(7) },
  { id: 'NT012', title: '会员积分即将到期提醒', type: '系统通知', channel: '站内信', audience: '全部会员', status: '已发送', content: '您有积分将于月底到期，请及时前往积分商城使用。', sentAt: daysAgo(12), plannedAt: '', reachCount: 11025, readCount: 8420, createdBy: '平台运营 林晓', updatedAt: daysAgo(12) },
]
mock.seed('notices', notices)

/* ---------- 营销中心：内容 / 优惠券 / 积分 / 活动 ---------- */

function marketingImage(prompt) {
  return `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(prompt)}&image_size=landscape_4_3`
}

const marketingCovers = [
  marketingImage('premium gold investment campaign banner, polished gold bars, warm studio lighting, refined financial visual, no text, no watermark'),
  marketingImage('Chinese zodiac gold gift campaign banner, deep red silk backdrop, festive premium atmosphere, no text, no watermark'),
  marketingImage('gold membership rewards campaign banner, elegant gold bars on ivory background, trustworthy premium mood, no text, no watermark'),
]

const marketingContentSeed = [
  ['丁未羊年生肖金条首发', 'Banner', '首页轮播', '已发布', '生肖金条限量首发，传递新年祝福与收藏价值', 1, '平台运营 林晓', 28640],
  ['投资金条限时工费减免', 'Banner', '首页轮播', '已发布', '投资金条工费 5 折，适合长期配置的实物黄金', 2, '平台运营 林晓', 24318],
  ['黄金配送服务升级', '公告', '会员中心', '已发布', '覆盖 12 个城市的保价配送服务已上线', 3, '客服服务 何峰', 8652],
  ['金价波动风险提示', '公告', '帮助中心', '已发布', '近期金价波动较大，请理性判断交易时机', 4, '风控合规 赵磊', 5127],
  ['会员积分兑换商城上线', '资讯', '会员中心', '已发布', '积分可兑换优惠券、红绳手链与物流券', 5, '平台运营 林晓', 9310],
  ['双十二黄金专场预告', 'Banner', '首页轮播', '已发布', '双十二黄金专场即将开启，限量金条抢先看', 6, '平台运营 林晓', 18726],
  ['春节发货安排公告', '公告', '帮助中心', '草稿', '春节期间物流停发时间与恢复安排说明', 7, '客服服务 何峰', 0],
  ['新会员首单礼遇', '资讯', '会员中心', '草稿', '新会员首单可领取专属立减券与积分奖励', 8, '平台运营 林晓', 0],
  ['旧版积分规则下线说明', '公告', '帮助中心', '已下线', '旧版积分获取与抵扣规则已于上月停止使用', 9, '平台运营 林晓', 3421],
  ['双十一战报', '资讯', '首页轮播', '已下线', '双十一期间销售额创季度新高', 10, '平台运营 林晓', 14208],
  ['会员日专属权益', '公告', '会员中心', '草稿', '每月 18 日会员日专属折扣与双倍积分', 11, '平台运营 林晓', 0],
  ['黄金知识小课堂', '资讯', '帮助中心', '已发布', '足金、K 金与投资金条的区别与选购建议', 12, '平台运营 林晓', 7245],
]

const marketingContents = marketingContentSeed.map(([title, type, position, status, summary, sort, author, views], index) => ({
  id: `MC20261122${String(index + 1).padStart(3, '0')}`,
  title,
  type,
  position,
  status,
  summary,
  cover: marketingCovers[index % marketingCovers.length],
  content: `${summary}。发布前请确认活动规则、适用商品范围与风险提示文案，并完成合规审核。`,
  sort,
  author,
  views,
  publishAt: status === '已发布' ? daysAgo(index + 1) : '',
  createdAt: daysAgo(index + 6),
  updatedAt: daysAgo(index + 1),
}))
mock.seed('marketingContents', marketingContents)

const couponSeed = [
  ['全场满 5000 减 100', '满减券', 5000, 100, '全场通用', 2000, 1642, 856, 18, -21, '进行中'],
  ['满 20000 减 500', '满减券', 20000, 500, '全场通用', 800, 612, 238, 12, -18, '进行中'],
  ['新客立减 50', '立减券', 0, 50, '全场通用', 5000, 3284, 1690, 6, -9, '进行中'],
  ['生肖金条专享满 10000 减 300', '满减券', 10000, 300, '生肖金条', 600, 318, 126, 3, -6, '进行中'],
  ['双十二满 8000 减 200', '满减券', 8000, 200, '全场通用', 3000, 0, 0, -3, -20, '未开始'],
  ['会员日满 3000 减 80', '满减券', 3000, 80, '全场通用', 2500, 0, 0, -5, -12, '未开始'],
  ['双十一满 1000 减 50', '满减券', 1000, 50, '全场通用', 8000, 7216, 5128, 45, 8, '已结束'],
  ['国庆满 15000 减 400', '满减券', 15000, 400, '全场通用', 1200, 986, 412, 60, 25, '已结束'],
  ['金豆专享 9.8 折', '折扣券', 0, 9.8, '投资金条', 2000, 1512, 908, 38, 12, '已结束'],
  ['老客回馈立减 100', '立减券', 0, 100, '全场通用', 3000, 2418, 1386, 30, 5, '已结束'],
  ['测试券满 100 减 10', '满减券', 100, 10, '全场通用', 100, 36, 12, 20, -2, '已停用'],
  ['线下门店券满 2000 减 60', '满减券', 2000, 60, '全场通用', 500, 128, 46, 10, -1, '已停用'],
]

const coupons = couponSeed.map(([name, type, threshold, value, scope, total, claimed, used, startOffset, endOffset, status], index) => ({
  id: `CP20261122${String(index + 1).padStart(3, '0')}`,
  name,
  type,
  threshold,
  value,
  scope,
  total,
  claimed,
  used,
  status,
  startAt: daysAgo(startOffset),
  endAt: daysAgo(endOffset),
  createdAt: daysAgo(Math.abs(startOffset) + 2),
}))
mock.seed('coupons', coupons)

const pointRules = [
  { id: 'PR001', name: '购物返积分', code: 'point.purchase', pointsLabel: '1 元 = 1 积分', points: 1, unit: '积分 / 元', description: '销售订单完成且过售后保护期后发放，退款订单将扣回。', enabled: true, updatedBy: '平台运营 林晓', updatedAt: daysAgo(4) },
  { id: 'PR002', name: '每日签到', code: 'point.checkin', pointsLabel: '5 积分 / 天', points: 5, unit: '积分 / 天', description: '会员每日首次签到获得，连续签到 7 天额外奖励 20 积分。', enabled: true, updatedBy: '平台运营 林晓', updatedAt: daysAgo(9) },
  { id: 'PR003', name: '实名认证奖励', code: 'point.realname', pointsLabel: '一次性 200 积分', points: 200, unit: '积分 / 次', description: '首次完成实名认证后发放，同一证件仅奖励一次。', enabled: true, updatedBy: '平台运营 林晓', updatedAt: daysAgo(21) },
  { id: 'PR004', name: '邀请好友', code: 'point.invite', pointsLabel: '500 积分 / 人', points: 500, unit: '积分 / 人', description: '被邀请人完成首单后发放，每月最多奖励 5 人。', enabled: false, updatedBy: '平台运营 林晓', updatedAt: daysAgo(6) },
  { id: 'PR005', name: '积分抵现', code: 'point.deduct', pointsLabel: '100 积分 = 1 元', points: 100, unit: '积分 = 1 元', description: '下单时可按 100 积分抵 1 元使用，单笔订单最多抵扣订单金额的 20%。', enabled: true, updatedBy: '财务结算 李静', updatedAt: daysAgo(12) },
]
mock.seed('pointRules', pointRules)

const pointLogMembers = [
  ['周*', '186****0473'],
  ['张*', '138****6621'],
  ['李*', '139****1806'],
  ['王*', '136****7302'],
  ['陈*', '137****4519'],
  ['刘*', '135****9027'],
]
const pointLogSources = [
  ['购物返积分', '获得'],
  ['每日签到', '获得'],
  ['实名认证奖励', '获得'],
  ['邀请好友奖励', '获得'],
  ['积分兑换优惠券', '消耗'],
  ['积分抵现', '消耗'],
  ['退货扣回', '消耗'],
]
const pointLogs = Array.from({ length: 20 }, (_, index) => {
  const [memberName, phone] = pointLogMembers[index % pointLogMembers.length]
  const [source, type] = pointLogSources[index % pointLogSources.length]
  const points = type === '获得' ? [120, 58, 200, 500, 36][index % 5] : [-200, -500, -100][index % 3]
  return {
    id: `PT20261122${String(index + 1).padStart(3, '0')}`,
    memberName,
    phone,
    type,
    source,
    points,
    balance: 1260 + ((index * 137) % 900) - (index % 4) * 80,
    orderId: ['购物返积分', '退货扣回', '积分抵现'].includes(source) ? `SO2026112200${(index % 9) + 1}` : '',
    createdAt: hoursAgo(index * 7 + 2),
  }
})
mock.seed('pointLogs', pointLogs)

const campaignSeed = [
  ['双十二黄金专场', '满赠', '全场通用', '满 10000 赠生肖金片，满 30000 赠红绳手链', 10, -6, '进行中', 3280, 412, 1],
  ['生肖金条首发礼', '满赠', '生肖金条', '购买生肖金条任一款赠开运红绳', 14, -3, '进行中', 986, 186, 2],
  ['投资金条工费直降', '直降', '投资金条', '活动期间工费 5 折，按克重阶梯计算', 12, -6, '进行中', 2154, 327, 1],
  ['双旦限时秒杀', '秒杀', '投资金条', '每日 10 点限量秒杀 10g 金条', -2, -12, '未开始', 0, 0, 1],
  ['新人首单礼', '新人礼', '全场通用', '首单立减 88 元并赠送 200 积分', -4, -20, '未开始', 0, 0, 4],
  ['会员日专享', '满赠', '全场通用', '每月 18 日满 5000 赠纪念金币', -6, -16, '未开始', 0, 0, 3],
  ['双十一黄金狂欢', '满赠', '全场通用', '满 12000 赠礼盒，满 50000 赠定制金条', 38, 2, '已结束', 8620, 1246, 1],
  ['国庆金条直降', '直降', '投资金条', '工费直降 30%，限指定规格', 52, 28, '已结束', 4120, 632, 2],
  ['年中大促', '秒杀', '全场通用', '限量秒杀与整点抽奖', 120, 92, '已下线', 5940, 812, 5],
  ['老客回馈季', '新人礼', '全场通用', '老客户专享礼包与积分翻倍', 150, 110, '已下线', 3860, 466, 5],
]

const campaigns = campaignSeed.map(([name, type, scope, ruleText, startOffset, endOffset, status, joined, orders, priority], index) => ({
  id: `CMP20261122${String(index + 1).padStart(3, '0')}`,
  name,
  type,
  scope,
  ruleText,
  status,
  joined,
  orders,
  priority,
  startAt: daysAgo(startOffset),
  endAt: daysAgo(endOffset),
  createdAt: daysAgo(Math.abs(startOffset) + 3),
  updatedAt: daysAgo(index + 1),
}))
mock.seed('campaigns', campaigns)

/* ---------- 财务中心：销售对账 / 退款流水 ---------- */

const FINANCE_OPERATOR = '财务结算 李静'
const FINANCE_BATCH = 'B20261118'

const saleReconcileSeed = [
  { orderIndex: 3, status: '待对账' },
  { orderIndex: 4, status: '待对账' },
  { orderIndex: 5, status: '有差异', diffReason: '运费补贴未计入平台承担部分，差额待确认' },
  { orderIndex: 6, status: '已结算' },
  { orderIndex: 7, status: '已结算' },
  { orderIndex: 8, status: '已结算' },
  { orderIndex: 9, status: '有差异', diffReason: '存在待审核售后申请，退款金额暂冻结' },
  { orderIndex: 10, status: '有差异', diffReason: '退货退款申请审核中，应结金额需扣减' },
  { orderIndex: 11, status: '待对账' },
]

const saleReconciles = saleReconcileSeed.map((item, seq) => {
  const order = salesOrders[item.orderIndex]
  const refundAmount = item.orderIndex === 9 ? 100 : item.orderIndex >= 10 ? order.totalAmount : 0
  const netGoods = Math.max(0, order.goodsAmount - refundAmount)
  const platformFee = roundMoney(netGoods * 0.006)
  const settleAmount = roundMoney(netGoods + order.freightAmount - platformFee)
  const settled = item.status === '已结算'
  return {
    id: `SR202611${String(22001 + seq)}`,
    orderId: order.id,
    memberId: order.memberId,
    userName: order.userName,
    phone: order.phone,
    channel: order.payMethod,
    goodsAmount: order.goodsAmount,
    freightAmount: order.freightAmount,
    refundAmount,
    platformFee,
    settleAmount,
    status: item.status,
    diffAmount: item.status === '有差异' ? roundMoney(Math.abs(settleAmount) * 0.002) : 0,
    diffReason: item.diffReason || '',
    settleBatch: settled ? FINANCE_BATCH : '',
    paidAt: order.paidAt,
    createdAt: order.paidAt,
    settledAt: settled ? new Date(new Date(order.paidAt).getTime() + 2 * 24 * 60 * 60 * 1000).toISOString() : '',
    operator: settled ? FINANCE_OPERATOR : '',
    remark: '',
  }
})

const historicalSaleSeed = [
  ['SO20261028001', '孙*', '137****8821', '微信支付', 25520, 0, '已结算', 26],
  ['SO20261028002', '吴*', '135****4408', '支付宝', 12760, 0, '已结算', 27],
  ['SO20261028003', '郑*', '188****9215', '银行转账', 31900, 500, '已结算', 29],
  ['SO20261028004', '冯*', '186****7703', '支付宝', 6380, 0, '有差异', 31],
]
historicalSaleSeed.forEach(([orderId, userName, phone, channel, goodsAmount, refundAmount, status, days], index) => {
  const platformFee = roundMoney(Math.max(0, goodsAmount - refundAmount) * 0.006)
  const settleAmount = roundMoney(goodsAmount - refundAmount - platformFee)
  const settled = status === '已结算'
  saleReconciles.push({
    id: `SR202611${String(22010 + index)}`,
    orderId,
    memberId: `M${String(index + 21).padStart(6, '0')}`,
    userName,
    phone,
    channel,
    goodsAmount,
    freightAmount: 0,
    refundAmount,
    platformFee,
    settleAmount,
    status,
    diffAmount: status === '有差异' ? 12.76 : 0,
    diffReason: status === '有差异' ? '支付渠道费率与合同约定不一致，差额待确认' : '',
    settleBatch: settled ? 'B20261031' : '',
    paidAt: daysAgo(days),
    createdAt: daysAgo(days),
    settledAt: settled ? daysAgo(days - 2) : '',
    operator: settled ? FINANCE_OPERATOR : '',
    remark: '',
  })
})
mock.seed('saleReconciles', saleReconciles)

const refundStatusByAfterSale = ['待处理', '待处理', '处理中', '已退款', '已关闭', '已关闭']

const refundFlows = afterSales.map((item, index) => {
  const order = salesOrders.find((row) => row.id === item.orderId)
  const status = refundStatusByAfterSale[index] || '待处理'
  const refunded = status === '已退款'
  return {
    id: `RF202611${String(22001 + index)}`,
    orderId: item.orderId,
    afterSaleId: item.id,
    userName: item.userName,
    phone: item.phone,
    type: item.type,
    amount: item.applyAmount,
    channel: order?.payMethod || '微信支付',
    status,
    reason: item.reason,
    description: item.description,
    applyAt: item.appliedAt,
    createdAt: item.appliedAt,
    refundedAt: refunded ? item.reviewedAt || hoursAgo(index + 2) : '',
    refundNo: refunded ? `RFN202611${String(31001 + index)}` : '',
    operator: ['处理中', '已退款'].includes(status) ? FINANCE_OPERATOR : '',
    failReason: '',
    remark: item.reviewRemark || '',
  }
})

const extraRefundSeed = [
  ['SO20261022001', '孙*', '137****8821', '仅退款', 6380, '微信支付', '已退款', '发货前取消订单', 3, ''],
  ['SO20261022002', '吴*', '135****4408', '退货退款', 12760, '支付宝', '已退款', '商品与描述不符', 5, ''],
  ['SO20261022003', '郑*', '188****9215', '取消退款', 31900, '银行转账', '已退款', '超时未发货用户取消', 7, ''],
  ['SO20261022004', '冯*', '186****7703', '仅退款', 2552, '微信支付', '已失败', '商品价格问题', 9, '原支付渠道账户异常，退款未到账，请重新发起'],
  ['SO20261022005', '褚*', '137****6612', '退货退款', 6380, '支付宝', '处理中', '商品破损', 2, ''],
  ['SO20261022006', '卫*', '139****3307', '仅退款', 100, '微信支付', '待处理', '价格保护差额', 1, ''],
]
extraRefundSeed.forEach(([orderId, userName, phone, type, amount, channel, status, reason, days, failReason], index) => {
  const refunded = status === '已退款'
  const createdAt = daysAgo(days)
  refundFlows.push({
    id: `RF202611${String(22007 + index)}`,
    orderId,
    afterSaleId: '',
    userName,
    phone,
    type,
    amount,
    channel,
    status,
    reason,
    description: '财务中心历史退款记录，用于对账与渠道核销。',
    applyAt: createdAt,
    createdAt,
    refundedAt: refunded ? hoursAgo(days * 12) : '',
    refundNo: refunded ? `RFN202611${String(32001 + index)}` : '',
    operator: ['处理中', '已退款', '已失败'].includes(status) ? FINANCE_OPERATOR : '',
    failReason,
    remark: '',
  })
})
mock.seed('refundFlows', refundFlows)

/* ---------- 数据中心：经营看板 / 销售报表 ---------- */

const DASHBOARD_DAYS = 60
const dashboardDaily = Array.from({ length: DASHBOARD_DAYS }, (_, index) => {
  const offset = DASHBOARD_DAYS - 1 - index
  const date = new Date(Date.now() - offset * 24 * 60 * 60 * 1000)
  const weekday = date.getDay()
  const weekendBoost = weekday === 0 || weekday === 6 ? 1.16 : 1
  const season = 1 + ((index * 37) % 13) / 100
  const saleAmount = roundMoney((620000 + (index % 9) * 28000 + (index % 4) * 21000) * weekendBoost * season)
  const saleOrders = 38 + ((index * 7) % 21)
  return {
    id: `DD${index + 1}`,
    date: date.toISOString().slice(0, 10),
    saleAmount,
    saleOrders,
    newMembers: 16 + ((index * 11) % 27),
    grossProfit: roundMoney(saleAmount * 0.095),
  }
})
mock.seed('dashboardDaily', dashboardDaily)

const SALE_CHANNEL_SPLITS = [
  { channel: '微信支付', share: 0.46, orderShare: 0.5, refundRate: 0.012 },
  { channel: '支付宝', share: 0.38, orderShare: 0.36, refundRate: 0.008 },
  { channel: '银行转账', share: 0.16, orderShare: 0.14, refundRate: 0.004 },
]
const saleReportDaily = dashboardDaily.flatMap((day) => SALE_CHANNEL_SPLITS.map((item, index) => {
  const orderCount = Math.max(1, Math.round(day.saleOrders * item.orderShare))
  const goodsAmount = roundMoney(day.saleAmount * item.share)
  const refundAmount = roundMoney(goodsAmount * item.refundRate)
  const netAmount = roundMoney(goodsAmount - refundAmount)
  return {
    id: `SD${day.date}-${index}`,
    date: day.date,
    channel: item.channel,
    orderCount,
    buyerCount: Math.max(1, Math.round(orderCount * 0.87)),
    newBuyerCount: Math.max(1, Math.round((day.newMembers * item.orderShare))),
    goodsAmount,
    refundAmount,
    netAmount,
    avgOrderAmount: roundMoney(netAmount / orderCount),
  }
}))
mock.seed('saleReportDaily', saleReportDaily)

/* ---------- 风控中心：风控规则 / 风控订单 / 操作审计 / 会员冻结 ---------- */

const riskRules = [
  { id: 'RR001', name: '大额订单人工复核', type: '交易风控', condition: '单笔销售金额 ≥ ¥100,000', action: '人工审核', priority: '高', status: '启用', hitCount: 42, updatedAt: daysAgo(2), updatedBy: '风控合规 赵磊' },
  { id: 'RR002', name: '同一设备多账号下单', type: '账户安全', condition: '同一设备 24 小时内下单账号数 ≥ 3', action: '拦截订单', priority: '高', status: '启用', hitCount: 17, updatedAt: daysAgo(4), updatedBy: '风控合规 赵磊' },
  { id: 'RR003', name: '夜间高频下单', type: '交易风控', condition: '23:00-06:00 下单笔数 ≥ 5', action: '人工审核', priority: '中', status: '启用', hitCount: 28, updatedAt: daysAgo(5), updatedBy: '系统管理员' },
  { id: 'RR004', name: '异地登录交易', type: '账户安全', condition: '登录地与常用地不一致且 1 小时内下单', action: '短信验证', priority: '中', status: '启用', hitCount: 63, updatedAt: daysAgo(7), updatedBy: '风控合规 赵磊' },
  { id: 'RR005', name: '退款率异常', type: '资金风控', condition: '近 30 天退款率 ≥ 40% 且退款 ≥ 3 笔', action: '人工审核', priority: '高', status: '启用', hitCount: 9, updatedAt: daysAgo(8), updatedBy: '风控合规 赵磊' },
  { id: 'RR007', name: '收款账户频繁变更', type: '资金风控', condition: '30 天内变更收款账户 ≥ 2 次', action: '冻结账号', priority: '高', status: '启用', hitCount: 5, updatedAt: daysAgo(12), updatedBy: '风控合规 赵磊' },
  { id: 'RR008', name: '短时重复提交', type: '交易风控', condition: '同一会员 10 分钟内提交订单 ≥ 8 次', action: '拦截订单', priority: '低', status: '启用', hitCount: 11, updatedAt: daysAgo(14), updatedBy: '系统管理员' },
  { id: 'RR009', name: '黑名单收货地址', type: '交易风控', condition: '收货地址命中历史风险地址库', action: '拦截订单', priority: '高', status: '停用', hitCount: 0, updatedAt: daysAgo(20), updatedBy: '风控合规 赵磊' },
]
mock.seed('riskRules', riskRules)

const RISK_HIT_RULES = ['大额订单人工复核', '同一设备多账号下单', '夜间高频下单', '异地登录交易', '退款率异常']
const RISK_ORDER_STATUSES = ['待处理', '已拦截', '已放行', '待处理', '已冻结', '已放行', '已拦截', '待处理', '已放行', '已拦截', '待处理', '已冻结', '已放行', '待处理', '已拦截', '已放行', '待处理', '已放行']
const RISK_ORDER_MEMBERS = ['张*', '李*', '王*', '陈*', '刘*', '赵*', '周*']
const salesRiskOrders = salesOrders.slice(0, 10).map((order, index) => ({
  id: `RK202611${String(22001 + index)}`,
  orderType: '销售订单',
  sourceOrderId: order.id,
  memberId: order.memberId,
  memberName: order.userName || RISK_ORDER_MEMBERS[index % RISK_ORDER_MEMBERS.length],
  phone: order.phone,
  amount: order.totalAmount,
  riskScore: 45 + ((index * 13) % 55),
  hitRules: [RISK_HIT_RULES[index % RISK_HIT_RULES.length], RISK_HIT_RULES[(index + 3) % RISK_HIT_RULES.length]],
  status: RISK_ORDER_STATUSES[index],
  createdAt: order.createdAt,
  handledAt: RISK_ORDER_STATUSES[index] === '待处理' ? '' : new Date(new Date(order.createdAt).getTime() + 2 * 60 * 60 * 1000).toISOString(),
  handledBy: RISK_ORDER_STATUSES[index] === '待处理' ? '' : '风控合规 赵磊',
  remark: RISK_ORDER_STATUSES[index] === '待处理' ? '' : '已核对会员实名信息与设备指纹，按规则处置',
}))
const riskOrders = salesRiskOrders.map((row) => ({
  ...row,
  riskLevel: row.riskScore >= 80 ? '高' : row.riskScore >= 60 ? '中' : '低',
}))
mock.seed('riskOrders', riskOrders)

const AUDIT_TEMPLATES = [
  ['风控中心', '启用风控规则', '风控规则 RR009「黑名单收货地址」', '成功'],
  ['会员中心', '冻结会员', '会员 M000002', '成功'],
  ['会员中心', '解冻会员', '会员 M000015', '成功'],
  ['交易中心', '拦截订单', '销售订单 SO20261122004', '成功'],
  ['财务中心', '确认结算', '销售对账批次 SC20261122001', '成功'],
  ['商品中心', '调整库存', '足金金条 AU9999 CF款', '成功'],
  ['数据中台', '导出报表', '2026-11 销售报表', '成功'],
  ['风控中心', '处置风控订单', '风控订单 RK20261122007', '成功'],
  ['系统管理', '修改角色权限', '角色「风控专员」', '失败'],
  ['会员中心', '审核实名认证', '实名核验单 RV000013', '成功'],
]
const AUDIT_OPERATORS = [
  ['系统管理员', '超级管理员'],
  ['风控合规 赵磊', '风控专员'],
  ['财务结算 李静', '财务专员'],
  ['客服主管 周敏', '客服主管'],
  ['仓储主管 孙浩', '仓储主管'],
]
const riskAuditLogs = Array.from({ length: 36 }, (_, index) => {
  const template = AUDIT_TEMPLATES[index % AUDIT_TEMPLATES.length]
  const operator = AUDIT_OPERATORS[index % AUDIT_OPERATORS.length]
  return {
    id: `AL202611${String(22001 + index)}`,
    time: hoursAgo(index * 5 + 1),
    operator: operator[0],
    role: operator[1],
    module: template[0],
    action: template[1],
    target: template[2],
    result: index % 11 === 0 ? '失败' : template[3],
    ip: `203.0.113.${(index * 7) % 240 + 2}`,
    detail: index % 11 === 0 ? '目标对象状态已变更，操作被系统拦截，请刷新后重试' : '操作已记录并同步至审计中心，可在详情中查看变更前后内容',
  }
})
mock.seed('riskAuditLogs', riskAuditLogs)

const FREEZE_REASONS = ['异常登录风险，暂时冻结账号', '同一设备多账号下单，触发账户安全规则', '短时间内多次申请退款，资金风险较高', '收款账户频繁变更，触发资金风控规则']
const riskFreezeRecords = Array.from({ length: 7 }, (_, index) => {
  const member = members[index + 1]
  const frozen = index < 5
  return {
    id: `FR202611${String(22001 + index)}`,
    memberId: member.id,
    memberName: maskMemberName(member.name),
    phone: maskMemberPhone(member.phone),
    reason: FREEZE_REASONS[index % FREEZE_REASONS.length],
    source: index % 3 === 0 ? '风控规则自动触发' : index % 3 === 1 ? '异常登录检测' : '人工冻结',
    relatedOrderId: salesOrders[(index * 2) % salesOrders.length].id,
    riskLevel: index % 3 === 0 ? '高' : index % 3 === 1 ? '中' : '低',
    status: frozen ? '冻结中' : '已解冻',
    frozenAt: daysAgo(index * 2 + 1),
    operator: '风控合规 赵磊',
    unfrozenAt: frozen ? '' : daysAgo(index),
    unfreezeReason: frozen ? '' : '会员补充实名材料并通过人工复核',
    unfreezeOperator: frozen ? '' : '风控合规 赵磊',
  }
})
mock.seed('riskFreezeRecords', riskFreezeRecords)

export {
  mock,
  summarizeProduct,
  roundMoney,
  paginateRows,
  addTradeLog,
  PRODUCT_CATEGORY_NAMES,
  MEMBER_REAL_NAME_STATUSES,
  MEMBER_ACCOUNT_STATUS_NAMES,
  maskMemberPhone,
  maskMemberName,
  maskMemberIdNo,
  maskMemberAddress,
  getMemberRealNameStatus,
  summarizeMember,
}
