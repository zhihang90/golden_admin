import { createMockAdapter } from '../../framework/mock/adapter.js'

const mock = createMockAdapter({ delay: 320 })

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

/* ---------- 系统管理：组织 / 用户 / 角色 / 菜单 ---------- */

const organizations = [
  { id: 1, name: '安盛华集团公司', code: 'ASH-WATCH', parentId: 0, parentName: '-', level: 1, type: '公司', leader: '系统管理员', memberCount: 28, sort: 1, status: '启用', createdAt: daysAgo(420) },
  { id: 2, name: '平台运营部', code: 'ASH-OPS', parentId: 1, parentName: '安盛华集团公司', level: 2, type: '部门', leader: '林晓', memberCount: 6, sort: 1, status: '启用', createdAt: daysAgo(398) },
  { id: 3, name: '财务结算部', code: 'ASH-FIN', parentId: 1, parentName: '安盛华集团公司', level: 2, type: '部门', leader: '李静', memberCount: 4, sort: 2, status: '启用', createdAt: daysAgo(390) },
  { id: 4, name: '客服服务部', code: 'ASH-CS', parentId: 1, parentName: '安盛华集团公司', level: 2, type: '部门', leader: '何峰', memberCount: 5, sort: 3, status: '启用', createdAt: daysAgo(385) },
  { id: 5, name: '风控合规部', code: 'ASH-RISK', parentId: 1, parentName: '安盛华集团公司', level: 2, type: '部门', leader: '赵磊', memberCount: 3, sort: 4, status: '启用', createdAt: daysAgo(380) },
  { id: 6, name: '技术保障部', code: 'ASH-TECH', parentId: 1, parentName: '安盛华集团公司', level: 2, type: '部门', leader: '蒋婷', memberCount: 5, sort: 5, status: '启用', createdAt: daysAgo(360) },
  { id: 7, name: '档案管理部', code: 'ASH-ARCHIVE', parentId: 1, parentName: '安盛华集团公司', level: 2, type: '部门', leader: '周敏', memberCount: 2, sort: 6, status: '停用', createdAt: daysAgo(300) },
]
mock.seed('organizations', organizations)

const roles = [
  {
    id: 1,
    name: '超级管理员',
    code: 'super_admin',
    description: '平台全部功能与数据管理权限',
    dataScope: '全部数据',
    memberCount: 1,
    status: '启用',
    builtin: true,
    permissions: ['*'],
    createdAt: daysAgo(420),
  },
  {
    id: 2,
    name: '运营',
    code: 'operations',
    description: '商品、交易、会员、企业、内容与金价提醒的日常运营',
    dataScope: '全部数据',
    memberCount: 2,
    status: '启用',
    builtin: true,
    permissions: [
      'product:view', 'product:create', 'product:edit', 'product:delete', 'product:export',
      'trade:view', 'trade:edit', 'trade:ship', 'trade:audit', 'trade:export',
      'logistics:view', 'logistics:ship',
      'member:view', 'member:edit', 'member:verify', 'member:freeze',
      'enterprise:view', 'enterprise:verify', 'enterprise:misverify',
      'marketing:view', 'marketing:create', 'marketing:edit', 'marketing:publish',
      'market:view', 'market:edit', 'invoice:view', 'invoice:redflush',
      'finance:view', 'wallet:view', 'service:view',
      'risk:view', 'risk:edit', 'notice:view', 'notice:create', 'notice:edit', 'notice:send',
      'approval:view', 'approval:submit',
    ],
    createdAt: daysAgo(410),
  },
  {
    id: 3,
    name: '客服专员',
    code: 'service',
    description: '订单、售后、物流、会员与企业认证的查看与客服跟进',
    dataScope: '全部数据',
    memberCount: 3,
    status: '启用',
    builtin: true,
    permissions: [
      'trade:view', 'trade:edit', 'logistics:view', 'logistics:ship',
      'member:view', 'enterprise:view', 'invoice:view',
      'marketing:view', 'market:view', 'notice:view', 'agreement:view',
    ],
    createdAt: daysAgo(405),
  },
  {
    id: 4,
    name: '财务',
    code: 'finance',
    description: '钱包资金核对、发票文件上传与开票状态维护',
    dataScope: '全部数据',
    memberCount: 2,
    status: '启用',
    builtin: true,
    permissions: [
      'finance:view', 'wallet:view', 'wallet:audit', 'wallet:export',
      'invoice:view', 'invoice:upload', 'invoice:update', 'invoice:redflush',
      'trade:view', 'enterprise:view', 'product:view', 'data:view', 'notice:view',
      'approval:view',
    ],
    createdAt: daysAgo(400),
  },
  {
    id: 5,
    name: '风控',
    code: 'risk',
    description: '企业认证、风险订单、异常售后、误核销与敏感操作复核',
    dataScope: '全部数据',
    memberCount: 1,
    status: '启用',
    builtin: true,
    permissions: [
      'risk:view', 'risk:edit', 'trade:view', 'member:view', 'member:freeze',
      'enterprise:view', 'enterprise:verify', 'enterprise:misverify',
      'finance:view', 'wallet:view', 'invoice:view', 'notice:view',
      'approval:view', 'approval:audit',
    ],
    createdAt: daysAgo(395),
  },
  {
    id: 6,
    name: '门店业务员',
    code: 'store',
    description: '企业订单扫码核对、提货核销、误核销登记与核销依据提供',
    dataScope: '本部门',
    memberCount: 1,
    status: '启用',
    builtin: true,
    permissions: [
      'enterprise:view', 'enterprise:misverify', 'trade:view', 'logistics:view',
      'finance:view', 'member:view', 'wallet:view',
    ],
    createdAt: daysAgo(120),
  },
  {
    id: 7,
    name: '仓库专员',
    code: 'warehouse',
    description: '个人订单备货、寄件、物流异常处理、取消拦截与退货验收',
    dataScope: '本部门',
    memberCount: 1,
    status: '启用',
    builtin: true,
    permissions: ['logistics:view', 'logistics:ship', 'trade:view', 'product:view', 'enterprise:view'],
    createdAt: daysAgo(118),
  },
  {
    id: 8,
    name: '管理层',
    code: 'management',
    description: '经营监控、重大异常协调、组织权限与优化决策查看',
    dataScope: '全部数据',
    memberCount: 1,
    status: '启用',
    builtin: true,
    permissions: [
      'data:view', 'trade:view', 'enterprise:view', 'finance:view', 'risk:view',
      'role:view', 'role:create', 'role:edit', 'role:delete', 'user:view',
      'service:view', 'member:view', 'logistics:view', 'product:view',
      'wallet:view', 'invoice:view', 'approval:view',
    ],
    createdAt: daysAgo(115),
  },
]
mock.seed('roles', roles)

const users = [
  { id: 1, name: '系统管理员', account: 'admin', phone: '13800000001', email: 'admin@anshenghua.cn', deptName: '平台运营部', roles: ['超级管理员'], status: '启用', lastLoginAt: daysAgo(0), createdAt: daysAgo(420) },
  { id: 2, name: '运营专员', account: 'operations', phone: '13600002210', email: 'operations@anshenghua.cn', deptName: '平台运营部', roles: ['运营'], status: '启用', lastLoginAt: daysAgo(0), createdAt: daysAgo(412) },
  { id: 3, name: '客服专员', account: 'service', phone: '13500006638', email: 'service@anshenghua.cn', deptName: '客服服务部', roles: ['客服专员'], status: '启用', lastLoginAt: daysAgo(1), createdAt: daysAgo(405) },
  { id: 4, name: '财务专员', account: 'finance', phone: '13700009042', email: 'finance@anshenghua.cn', deptName: '财务结算部', roles: ['财务'], status: '启用', lastLoginAt: daysAgo(1), createdAt: daysAgo(400) },
  { id: 5, name: '风控专员', account: 'risk', phone: '13800005521', email: 'risk@anshenghua.cn', deptName: '风控合规部', roles: ['风控'], status: '启用', lastLoginAt: daysAgo(1), createdAt: daysAgo(395) },
]
mock.seed('users', users)

/* 菜单数据由 menu-data.js 在启动时初始化，导航以菜单启用 / 停用状态为准 */

/* ---------- 商品中心：商品 / 分类 / 库存 ---------- */

const PRODUCT_CATEGORY_NAMES = {
  bar: '金条',
  'bar-invest': '投资金条',
  zodiac: '生肖金条',
  coin: '金币',
  material: '金料',
}

const PRODUCT_AUDIENCE_NAMES = {
  all: '个人与企业',
  individual: '仅个人',
  enterprise: '仅企业',
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

const productImages = {
  zodiac: '/images/products/zodiac.jpg',
  bar: '/images/products/bar.jpg',
  coin: '/images/products/coin.jpg',
  bean: '/images/products/bean.jpg',
  material: '/images/products/bar.jpg',
}

/**
 * 商品详情内容：产品介绍 / 场景展示 / 价格说明，均为富文本 HTML，
 * 由管理端「新增商品」弹层的富文本编辑器维护，用户端商品详情按页签展示。
 */
const productDetailContent = {
  'zodiac-sheet': {
    intro: '<h3>丁未羊年 · 一物一证</h3><p>以丁未羊年生肖为主题，1 克足金 999.9 压铸成片，正面生肖浮雕、背面品牌与克重标识，随附国检证书与防伪封装。</p><ul><li>材质：足金 999.9</li><li>工艺：压铸 + 浮雕</li><li>附件：国检证书、防伪封装、电子发票</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>生肖贺岁赠礼，适合长辈、亲友与企业年礼</li><li>纪念收藏，带证书便于长期留存</li><li>小额资产配置，1 克起、门槛低</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价 = 实时金价 × 克重 + 加工工费，金价随行情变动，以支付时锁定的金价成交。</p><ul><li>工费按件收取，不随金价波动</li><li>金价每 5 分钟同步上金所行情</li><li>非质量问题不支持七天无理由退货</li></ul>',
  },
  'zodiac-bar': {
    intro: '<h3>丁未羊年贺岁金条</h3><p>生肖贺岁主题投资金条，足金 999.9 精铸成型，四档克重可选，正面生肖图案、背面压印克重与编号，可作年度收藏。</p><ul><li>材质：足金 999.9</li><li>工艺：精铸 + 镜面压印</li><li>规格：20 克 / 50 克 / 100 克 / 200 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>年度贺岁礼赠，成套收藏更有纪念意义</li><li>家庭资产配置，克重可自由组合</li><li>企业年会、客户答谢等批量采购</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价按「实时金价 × 克重 + 工费」计算，不同克重工费略有差异，下单时展示最终成交价。</p><ul><li>金价随上金所行情实时变动</li><li>大克重工费单克更低</li><li>支持电子发票，随货开具</li></ul>',
  },
  'zodiac-legacy': {
    intro: '<h3>丁未羊年传世金条</h3><p>面向企业客户的生肖典藏金条，足金 999.9 高浮雕工艺，配套典藏包装与独立编号证书，适合长期传承与商务馈赠。</p><ul><li>材质：足金 999.9</li><li>工艺：高浮雕精铸</li><li>规格：30 克 / 50 克 / 100 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>企业商务馈赠、签约纪念</li><li>周年庆典、优秀员工表彰</li><li>家族长期收藏与传承</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>所有客户统一按销售价成交，售价 = 实时金价 × 克重 + 工费，批量采购可联系客户经理核对报价。</p><ul><li>销售价按统一价格规则核算</li><li>批量订单以确认单锁价为准</li><li>发票类型按下单时选择开具</li></ul>',
  },
  'bar-sheet': {
    intro: '<h3>足金金条 AU9999 · 薄片款</h3><p>薄片工艺压制的投资金条，厚度更薄、克重直观，足金 999.9 一次成型，表面镜面处理，便于收纳与携带。</p><ul><li>材质：足金 999.9</li><li>工艺：薄片压铸</li><li>规格：10 克 / 20 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>初次投资黄金，小额试水</li><li>节日礼赠，包装简洁大方</li><li>分散配置，薄片便于分批变现</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价 = 实时金价 × 克重 + 薄片工费，工费按件计算，价格随行情刷新。</p><ul><li>投资属性强，工费低于工艺金</li><li>以支付时锁定的金价为准</li><li>支持电子发票</li></ul>',
  },
  'bar-cf': {
    intro: '<h3>足金金条 AU9999 · CF 款</h3><p>CF 款采用一体化封装工艺，金条与防伪卡封装成型，避免拆封损伤，足金 999.9 纯度，克重标识清晰。</p><ul><li>材质：足金 999.9</li><li>工艺：封装压铸</li><li>规格：10 克 / 100 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>个人长期持有，封装形态便于保存</li><li>赠礼送礼，防伪封装更显正式</li><li>中等克重配置，兼顾流动性与成本</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价 = 实时金价 × 克重 + 封装工费，封装款工费略高于普通薄片款。</p><ul><li>金价随行情每 5 分钟刷新</li><li>成交价以支付时锁定金价为准</li><li>非质量问题不支持七天无理由退货</li></ul>',
  },
  'bar-trapezoid': {
    intro: '<h3>足金金条 AU9999 · 梯形款</h3><p>梯形截面设计，握持稳定、堆叠不易倾倒，足金 999.9 精铸，适合企业批量储备与库房管理。</p><ul><li>材质：足金 999.9</li><li>工艺：梯形精铸</li><li>规格：20 克 / 50 克 / 100 克 / 200 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>企业贵金属储备与资产配置</li><li>批量礼赠、员工福利</li><li>库房集中存放，梯形结构便于堆叠</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>所有客户统一按销售价成交，售价 = 实时金价 × 克重 + 工费，大克重单克工费更低。</p><ul><li>销售价按统一价格规则核算</li><li>批量订单按确认单锁价</li><li>支持增值税专用发票</li></ul>',
  },
  coin: {
    intro: '<h3>足金投资金币</h3><p>2 克足金 999.9 投资金币，正面品牌标识、背面年份纹样，圆形币面便于识别真伪，配套封装与证书。</p><ul><li>材质：足金 999.9</li><li>工艺：精制压印</li><li>规格：2 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>小额收藏，单枚即可入手</li><li>儿童压岁、纪念赠礼</li><li>投资组合中的小克重补充</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价 = 实时金价 × 克重 + 造币工费，金币工费高于普通金条。</p><ul><li>金价随行情实时同步</li><li>成交价以支付时锁价为准</li><li>支持电子发票</li></ul>',
  },
  bean: {
    intro: '<h3>足金金豆</h3><p>1 克足金 999.9 金豆，单颗独立封装，可按月累积、随时变现，是新手参与黄金投资的入门形态。</p><ul><li>材质：足金 999.9</li><li>工艺：熔铸成型</li><li>规格：1 克 / 颗</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>按月定投，积少成多</li><li>亲子储蓄，培养理财习惯</li><li>小额礼赠，随手可送</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价 = 实时金价 × 克重 + 熔铸工费，单颗价格低、变动直观。</p><ul><li>金价随行情每 5 分钟刷新</li><li>多颗下单按合计克重计价</li><li>支持电子发票</li></ul>',
  },
  knot: {
    intro: '<h3>福运中国结金章</h3><p>中国结造型金章，足金 999.9 压铸成型，取「福运绵长」之意，正背面均为节庆纹样，配套礼盒包装。</p><ul><li>材质：足金 999.9</li><li>工艺：压铸 + 磨砂</li><li>规格：1 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>春节、婚庆等节庆礼赠</li><li>开运转运类小克重收藏</li><li>伴手礼、员工节日福利</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价 = 实时金价 × 克重 + 工艺工费，工艺款工费高于投资金条。</p><ul><li>工费按件收取</li><li>成交价以支付时锁定金价为准</li><li>非质量问题不支持七天无理由退货</li></ul>',
  },
  'material-standard': {
    intro: '<h3>足金金料 AU9999 · 标准料</h3><p>100 克标准锭料，足金 999.9 纯度，形态规整便于计量，适合企业生产投料与贵金属原料储备。</p><ul><li>材质：足金 999.9</li><li>形态：标准锭料</li><li>规格：100 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>首饰、金条加工企业生产投料</li><li>企业贵金属原料储备</li><li>对公结算，客户自提</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价按实时金价溢价 5% 计价，所有客户统一按销售价成交，支持对公转账、客户自提。</p><ul><li>金价随上金所行情实时同步</li><li>成交价以支付时锁价为准</li><li>支持增值税专用发票</li></ul>',
  },
  'material-cast': {
    intro: '<h3>足金金料 AU9999 · 浇铸料</h3><p>浇铸成型的原料金料，足金 999.9 纯度，单块 100 克，适合再熔炼与深加工使用。</p><ul><li>材质：足金 999.9</li><li>形态：浇铸料</li><li>规格：100 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>金饰、金条再熔炼加工</li><li>加工企业日常原料周转</li><li>对公结算，客户自提</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价按实时金价溢价 5% 计价，所有客户统一按销售价成交，支持对公转账、客户自提。</p><ul><li>金价随上金所行情实时同步</li><li>成交价以支付时锁价为准</li><li>支持增值税专用发票</li></ul>',
  },
  'material-rolled': {
    intro: '<h3>足金金料 AU9999 · 压延料</h3><p>经压延工序成型的片状金料，足金 999.9 纯度，单批 100 克，可直接用于冲压、压铸等成型工艺。</p><ul><li>材质：足金 999.9</li><li>形态：压延片料</li><li>规格：100 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>金片、金章冲压加工</li><li>精密压铸件生产投料</li><li>对公结算，客户自提</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价按实时金价溢价 5% 计价，所有客户统一按销售价成交，支持对公转账、客户自提。</p><ul><li>金价随上金所行情实时同步</li><li>成交价以支付时锁价为准</li><li>支持增值税专用发票</li></ul>',
  },
  'material-refined': {
    intro: '<h3>足金金料 AU9999 · 精炼料</h3><p>精炼提纯后的高纯金料，足金 999.9 纯度，杂质控制稳定，适合对成色一致性要求较高的生产场景。</p><ul><li>材质：足金 999.9</li><li>形态：精炼锭料</li><li>规格：100 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>高成色要求的精品加工</li><li>检测机构取样与研发打样</li><li>对公结算，客户自提</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价按实时金价溢价 5% 计价，所有客户统一按销售价成交，支持对公转账、客户自提。</p><ul><li>金价随上金所行情实时同步</li><li>成交价以支付时锁价为准</li><li>支持电子发票与增值税专用发票</li></ul>',
  },
  'material-custom': {
    intro: '<h3>足金金料 AU9999 · 定制料</h3><p>按企业客户工艺要求定制的原料金料，足金 999.9 纯度，单批 100 克，需提前确认排产与交期。</p><ul><li>材质：足金 999.9</li><li>形态：定制锭料</li><li>规格：100 克</li></ul>',
    scenes: '<h3>适用场景</h3><ul><li>企业专属工艺配方投料</li><li>小批量新品试产</li><li>对公结算，客户自提</li></ul>',
    priceDesc: '<h3>价格说明</h3><p>售价按实时金价溢价 5% 计价，所有客户统一按销售价成交，需联系客户经理确认排产。</p><ul><li>金价随上金所行情实时同步</li><li>成交价以确认单锁价为准</li><li>支持增值税专用发票</li></ul>',
  },
}

/** 价格本行编码前缀：商品通过「分类前缀 + 克重」关联价格本行 */
const RULE_PREFIX = {
  bar: 'SPR-BAR', 'bar-invest': 'SPR-BAR', zodiac: 'SPR-ZODIAC', 'zodiac-festival': 'SPR-ZODIAC',
  coin: 'SPR-COIN', material: 'SPR-RAW',
}

/**
 * 商品基础资料：一个 SKU 即一个商品。
 * 多克重商品按规格拆分为多条独立商品记录，id 带克重后缀；单规格商品沿用原 id。
 * specs 每项为 [克重, 售价, 库存, 预警阈值, 兜底定价规则编码]。
 */
const productBaseSeed = [
  {
    id: 'zodiac-sheet', name: '丁未羊年金片', category: 'zodiac', audience: 'all',
    image: productImages.zodiac, status: '已上架', sold: 36,
    specs: [[1, 728, 26, 5, 'SPR-ZODIAC-01']],
    updatedAt: hoursAgo(2), createdAt: daysAgo(32),
  },
  {
    id: 'zodiac-bar', name: '丁未羊年贺岁金条', category: 'zodiac', subCategory: 'zodiac-festival', audience: 'all',
    image: productImages.zodiac, status: '已上架', sold: 28,
    specs: [[20, 12760, 18, 5, 'SPR-ZODIAC-01'], [50, 31900, 9, 5, 'SPR-ZODIAC-01'], [100, 63800, 4, 5, 'SPR-ZODIAC-01'], [200, 127600, 2, 5, 'SPR-ZODIAC-01']],
    updatedAt: hoursAgo(5), createdAt: daysAgo(30),
  },
  {
    id: 'zodiac-legacy', name: '丁未羊年传世金条', category: 'zodiac', audience: 'enterprise',
    image: productImages.zodiac, status: '未上架', sold: 12,
    pricingMethod: '个别计价',
    specs: [[30, 19150, 7, 5, 'SPR-ZODIAC-01'], [50, 31900, 5, 5, 'SPR-ZODIAC-01'], [100, 63800, 0, 5, 'SPR-ZODIAC-01']],
    updatedAt: daysAgo(1), createdAt: daysAgo(28),
  },
  {
    id: 'bar-sheet', name: '足金金条 AU9999 薄片款', category: 'bar-invest', subCategory: 'bar-invest', audience: 'all',
    image: productImages.bar, status: '已上架', sold: 42,
    specs: [[10, 6380, 26, 5, 'SPR-BAR-01'], [20, 12760, 18, 5, 'SPR-BAR-01']],
    updatedAt: hoursAgo(1), createdAt: daysAgo(45),
  },
  {
    id: 'bar-cf', name: '足金金条 AU9999 CF款', category: 'bar-invest', subCategory: 'bar-invest', audience: 'individual',
    image: productImages.bar, status: '已上架', sold: 31,
    specs: [[10, 6380, 12, 5, 'SPR-BAR-01'], [100, 63800, 3, 5, 'SPR-BAR-01']],
    updatedAt: hoursAgo(3), createdAt: daysAgo(42),
  },
  {
    id: 'bar-trapezoid', name: '足金金条 AU9999 梯形款', category: 'bar-invest', subCategory: 'bar-invest', audience: 'enterprise',
    image: productImages.bar, status: '已上架', sold: 25,
    specs: [[20, 12760, 15, 5, 'SPR-BAR-01'], [50, 31900, 8, 5, 'SPR-BAR-01'], [100, 63800, 6, 5, 'SPR-BAR-01'], [200, 127600, 0, 5, 'SPR-BAR-01']],
    updatedAt: hoursAgo(8), createdAt: daysAgo(40),
  },
  {
    id: 'coin', name: '足金投资金币', category: 'coin', audience: 'all',
    image: productImages.coin, status: '已上架', sold: 19,
    specs: [[2, 1356, 22, 5, 'SPR-COIN-01']],
    updatedAt: daysAgo(2), createdAt: daysAgo(50),
  },
  {
    id: 'bean', name: '足金金豆', category: 'bar-invest', audience: 'individual',
    image: productImages.bean, status: '已上架', sold: 58,
    specs: [[1, 668, 4, 5, 'SPR-BAR-01']],
    updatedAt: hoursAgo(6), createdAt: daysAgo(36),
  },
  {
    id: 'knot', name: '福运中国结金章', category: 'zodiac', audience: 'all',
    image: productImages.zodiac, status: '未上架', sold: 9,
    specs: [[1, 768, 16, 5, 'SPR-ZODIAC-01']],
    updatedAt: daysAgo(4), createdAt: daysAgo(60),
  },
  {
    id: 'material-standard', name: '足金金料 AU9999 标准料', category: 'material', audience: 'enterprise',
    image: productImages.material, status: '已上架', sold: 24,
    specs: [[100, 63840, 68, 10, 'SPR-RAW-100G']],
    updatedAt: hoursAgo(4), createdAt: daysAgo(24),
  },
  {
    id: 'material-cast', name: '足金金料 AU9999 浇铸料', category: 'material', audience: 'enterprise',
    image: productImages.material, status: '已上架', sold: 13,
    specs: [[100, 63840, 36, 10, 'SPR-RAW-100G']],
    updatedAt: hoursAgo(7), createdAt: daysAgo(21),
  },
  {
    id: 'material-rolled', name: '足金金料 AU9999 压延料', category: 'material', audience: 'enterprise',
    image: productImages.material, status: '已上架', sold: 8,
    specs: [[100, 63840, 6, 10, 'SPR-RAW-100G']],
    updatedAt: daysAgo(1), createdAt: daysAgo(18),
  },
  {
    id: 'material-refined', name: '足金金料 AU9999 精炼料', category: 'material', audience: 'all',
    image: productImages.material, status: '已上架', sold: 6,
    specs: [[100, 63840, 22, 10, 'SPR-RAW-100G']],
    updatedAt: hoursAgo(11), createdAt: daysAgo(15),
  },
  {
    id: 'material-custom', name: '足金金料 AU9999 定制料', category: 'material', audience: 'enterprise',
    image: productImages.material, status: '未上架', sold: 0,
    specs: [[100, 63840, 0, 10, 'SPR-RAW-100G']],
    updatedAt: daysAgo(2), createdAt: daysAgo(11),
  },
]

const productStockSeed = {}
const spus = []
const skuIdBySeedKey = {}
const usedSpuCodes = new Set()
const usedSkuCodes = new Set()

/** 编码日期段取建档日，SPU / SKU 编码形如 SPU-20261201、SKU-20261201-01 */
function codeDateOf(iso) {
  const date = new Date(iso)
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
}

/**
 * 商品拆 SPU + SKU：
 * SPU 承载款式与图文（名称、分类、销售对象、图片、详情），SKU 承载克重与库存；
 * SKU 编码是全系统唯一关联键，库存批次、出入库单据、订单与审批都按 SKU 编码关联。
 */
const products = []
productBaseSeed.forEach((base) => {
  const date = codeDateOf(base.createdAt)
  let spuCode = `SPU-${date}`
  let spuDup = 1
  while (usedSpuCodes.has(spuCode)) spuCode = `SPU-${date}${String(++spuDup).padStart(2, '0')}`
  usedSpuCodes.add(spuCode)
  const multi = base.specs.length > 1
  const skuList = base.specs.map(([grams, price, stock, threshold, specRuleId], specIndex) => {
    let skuCode = `SKU-${date}-${String(specIndex + 1).padStart(2, '0')}`
    let skuDup = specIndex + 1
    while (usedSkuCodes.has(skuCode)) skuCode = `SKU-${date}-${String(++skuDup).padStart(2, '0')}`
    usedSkuCodes.add(skuCode)
    skuIdBySeedKey[multi ? `${base.id}-${grams}g` : base.id] = skuCode
    productStockSeed[skuCode] = stock
    const prefix = RULE_PREFIX[base.category]
    const ruleId = prefix ? `${prefix}-${grams}G` : specRuleId
    return {
      id: skuCode,
      skuCode,
      spuId: spuCode,
      name: base.name,
      category: base.category,
      ...(base.subCategory ? { subCategory: base.subCategory } : {}),
      audience: base.audience,
      image: base.image,
      gallery: [base.image],
      status: base.status,
      grams,
      price,
      threshold,
      ruleId,
      sold: base.sold,
      ...(base.pricingMethod ? { pricingMethod: base.pricingMethod } : {}),
      ...(productDetailContent[base.id] || {}),
      updatedAt: base.updatedAt,
      createdAt: base.createdAt,
    }
  })
  products.push(...skuList)
  spus.push({
    id: spuCode,
    code: spuCode,
    name: base.name,
    category: base.category,
    ...(base.subCategory ? { subCategory: base.subCategory } : {}),
    audience: base.audience,
    image: base.image,
    gallery: [base.image],
    status: base.status,
    skuCount: skuList.length,
    ...(productDetailContent[base.id] || {}),
    updatedAt: base.updatedAt,
    createdAt: base.createdAt,
  })
})
mock.seed('products', products)
mock.seed('spus', spus)

/** 种子数据按可读键名书写，落库统一转成 SKU 编码，保证全系统只认 SKU 编码 */
function skuOf(seedKey) {
  return skuIdBySeedKey[seedKey] || seedKey
}

/** 分类商品数：一级分类包含其子分类下的商品，二级分类只统计自身归类的商品 */
function categoryProductCount(codes) {
  return products.filter((item) => codes.includes(item.category) || codes.includes(item.subCategory)).length
}

const productCategories = [
  { id: 'bar', name: '金条', code: 'bar', parentId: 0, parentName: '-', level: 1, description: '投资金条、金豆等标准化投资金商品', sort: 1, status: '启用', productCount: categoryProductCount(['bar', 'bar-invest', 'bar-bean']), updatedAt: hoursAgo(6), createdAt: daysAgo(90) },
  { id: 'bar-invest', name: '投资金条', code: 'bar-invest', parentId: 'bar', parentName: '金条', level: 2, description: '标准投资金条与金片', sort: 1, status: '启用', productCount: categoryProductCount(['bar-invest']), updatedAt: hoursAgo(7), createdAt: daysAgo(80) },
  { id: 'bar-bean', name: '金豆', code: 'bar-bean', parentId: 'bar', parentName: '金条', level: 2, description: '小额克重投资金豆', sort: 2, status: '启用', productCount: categoryProductCount(['bar-bean']), updatedAt: hoursAgo(8), createdAt: daysAgo(78) },
  { id: 'zodiac', name: '生肖金条', code: 'zodiac', parentId: 0, parentName: '-', level: 1, description: '生肖贺岁与收藏礼赠系列', sort: 2, status: '启用', productCount: categoryProductCount(['zodiac', 'zodiac-festival']), updatedAt: daysAgo(1), createdAt: daysAgo(88) },
  { id: 'zodiac-festival', name: '贺岁金条', code: 'zodiac-festival', parentId: 'zodiac', parentName: '生肖金条', level: 2, description: '节庆贺岁主题金条', sort: 1, status: '启用', productCount: categoryProductCount(['zodiac-festival']), updatedAt: daysAgo(2), createdAt: daysAgo(70) },
  { id: 'coin', name: '金币', code: 'coin', parentId: 0, parentName: '-', level: 1, description: '足金投资金币与纪念金币', sort: 3, status: '启用', productCount: categoryProductCount(['coin', 'coin-memorial']), updatedAt: daysAgo(2), createdAt: daysAgo(86) },
  { id: 'coin-memorial', name: '纪念金币', code: 'coin-memorial', parentId: 'coin', parentName: '金币', level: 2, description: '主题纪念与收藏金币', sort: 1, status: '启用', productCount: categoryProductCount(['coin-memorial']), updatedAt: daysAgo(3), createdAt: daysAgo(66) },
  { id: 'material', name: '金料', code: 'material', parentId: 0, parentName: '-', level: 1, description: '原料金料销售，对公结算、客户自提', sort: 4, status: '启用', productCount: categoryProductCount(['material']), updatedAt: hoursAgo(9), createdAt: daysAgo(85) },
]
mock.seed('productCategories', productCategories)

/* ---------- 商品中心：成本管理 ----------
 * 成本 = 入库成本（在库批次加权，入库成本 = 每件入库成本 × 件数）+ 销售成本科目；
 * costParams 存通用科目，分类差异科目只存差异项，未填写的科目按 0 计算；
 * 税只有一项：vatRate 即税费比例（对售价税前合计价外计提，不区分税种）；
 * 成本方案按「商品分类 × 克重规格」维护，科目口径由销售成本科目决定。
 */
const costParams = [{
  id: 'CST-PARAM',
  insuranceRate: 0.0025, insuranceCap: 500,
  vatRate: 0.02,
  paymentRate: 0.003, settlementRate: 0.0008,
  ecomFee: 5, itFee: 1.2,
  freight: 15, packaging: 1.5, certificate: 1, pricingSoftware: 1,
  // 自定义科目数值与科目定义（costParamFields）同键存放
  auditFee: 8,
  // 默认仅「税费比例 / 电商服务费 / IT 服务费」勾选生效，其余科目保留数值但按 0 计入
  disabledFields: ['insuranceRate', 'insuranceCap', 'freight', 'packaging', 'certificate', 'pricingSoftware', 'paymentRate', 'settlementRate', 'auditFee'],
  updatedAt: hoursAgo(9), createdAt: daysAgo(85), operator: '李静',
}]
mock.seed('costParams', costParams)

/* 销售成本科目自定义分组与科目：内置分组由 costModel.js 提供，这里只存用户新增的部分 */
const costParamGroups = [{
  id: 'CST-GRP-INSURANCE', key: 'custom-extra',
  title: '自定义费用', caption: '自定义分组示例：按入库成本、售价或按单计取的附加成本',
  builtin: false, sort: 1, status: '启用', operator: '李静', createdAt: daysAgo(30),
}]
mock.seed('costParamGroups', costParamGroups)

const costParamFields = [{
  id: 'CST-FLD-AUDIT', key: 'auditFee', groupKey: 'custom-extra',
  label: '第三方质检费', basis: 'order-fixed', percent: false, unit: '元/单',
  builtin: false, sort: 1, status: '启用', createdAt: daysAgo(30),
}]
mock.seed('costParamFields', costParamFields)

/* 分类差异科目：只填与通用科目不同的项，留空沿用通用科目 */
const costCategoryOverrides = [
  {
    id: 'CST-OVR-MATERIAL', category: 'material',
    freight: 2, packaging: 0, certificate: 0, pricingSoftware: 0,
    insuranceRate: 0, paymentRate: 0, settlementRate: 0.0008,
    ecomFee: 0.3, itFee: 0.6,
    remark: '金料对公转账、客户自提：无包装、无证书、无保价与第三方支付',
    updatedAt: hoursAgo(9), operator: '李静',
  },
  {
    id: 'CST-OVR-ZODIAC', category: 'zodiac',
    ecomFee: 6, itFee: 1.2,
    remark: '生肖金条为工艺金，电商渠道推广费率略高于投资金条',
    updatedAt: hoursAgo(9), operator: '李静',
  },
]
mock.seed('costCategoryOverrides', costCategoryOverrides)

/* ---------- 成本方案已改为「按价格行的分类 × 克重实时测算」，不再逐行落库 ---------- */

/* ---------- 价格本：币种 / 区域 / 生效期 + 金价涨跌两档溢价比例 ---------- */
const priceBooks = [{
  id: 'PB-CNY-01', name: '人民币标准价格本', currency: 'CNY', region: '中国大陆',
  riseRatio: 0.02, fallRatio: 0.08, minProfitAmount: 5,
  effectiveFrom: daysAgo(30), status: '启用',
  remark: '实时金价高于购金成本时按 2% 计入溢价，低于时按 8% 补回',
  updatedAt: hoursAgo(2), createdAt: daysAgo(95), operator: '林晓',
}]
mock.seed('priceBooks', priceBooks)

/* ---------- 金价快照：每日一条，订单按下单时点快照回溯（展示价已改为按实时金价算出） ---------- */
const goldSnapshots = [
  { id: 'GS-20261217', date: daysAgo(0).slice(0, 10), price: 608, openPrice: 603.56, source: '上金所 Au99.99', capturedAt: hoursAgo(1), operator: '系统', remark: '当日最近一次金价快照' },
  { id: 'GS-20261216', date: daysAgo(1).slice(0, 10), price: 605.2, openPrice: 603.56, source: '上金所 Au99.99', capturedAt: daysAgo(1), operator: '系统', remark: '收盘快照' },
  { id: 'GS-20261215', date: daysAgo(2).slice(0, 10), price: 601.8, openPrice: 599.4, source: '上金所 Au99.99', capturedAt: daysAgo(2), operator: '系统', remark: '收盘快照' },
  { id: 'GS-20261214', date: daysAgo(3).slice(0, 10), price: 598.6, openPrice: 600.1, source: '上金所 Au99.99', capturedAt: daysAgo(3), operator: '系统', remark: '收盘快照' },
  { id: 'GS-20261213', date: daysAgo(4).slice(0, 10), price: 600.4, openPrice: 597.2, source: '上金所 Au99.99', capturedAt: daysAgo(4), operator: '系统', remark: '收盘快照' },
]
mock.seed('goldSnapshots', goldSnapshots)

/* ---------- 商品中心：供应商档案（入库供应商主数据） ---------- */

const suppliers = [
  {
    id: 1, code: 'SUP-001', name: '深圳黄金供应链有限公司', type: '上金所会员单位',
    contact: '陈国华', phone: '13800138001', location: '广东·深圳',
    settlement: '账期', accountDays: 30, sgeMemberNo: 'SGE-M0668',
    qualificationExpiry: daysAgo(-200).slice(0, 10), status: '合作中',
    remark: '金条、金料主供应商', createdAt: daysAgo(300),
  },
  {
    id: 2, code: 'SUP-002', name: '上海金裕贵金属精炼有限公司', type: '精炼厂',
    contact: '林志强', phone: '13700137002', location: '上海·浦东',
    settlement: '款到发货', accountDays: 0, sgeMemberNo: 'SGE-M1142',
    qualificationExpiry: daysAgo(-90).slice(0, 10), status: '合作中',
    remark: '金料精炼加工，款到发货', createdAt: daysAgo(260),
  },
  {
    id: 3, code: 'SUP-003', name: '深圳市宝祥贵金属贸易有限公司', type: '贸易商',
    contact: '郑晓峰', phone: '13500135003', location: '广东·深圳',
    settlement: '货到付款', accountDays: 0, sgeMemberNo: '',
    qualificationExpiry: daysAgo(-25).slice(0, 10), status: '合作中',
    remark: '工艺金条与金币补充采购', createdAt: daysAgo(180),
  },
  {
    id: 4, code: 'SUP-004', name: '香港金宝隆国际贵金属有限公司', type: '贸易商',
    contact: '何志明', phone: '13600136004', location: '香港·中环',
    settlement: '账期', accountDays: 15, sgeMemberNo: 'HKG-G2231',
    qualificationExpiry: daysAgo(30).slice(0, 10), status: '暂停',
    remark: '进口渠道资质到期后暂缓合作', createdAt: daysAgo(150),
  },
]
mock.seed('suppliers', suppliers)

/* ---------- 商品中心：仓库档案（单仓多库区 / 库位） ---------- */

/* ---------- 商品中心：仓库档案（多仓模型，默认仓为未指定仓库时的落库仓） ----------
 * 仓库是独立档案：单据与批次按仓库名称归属，未标注仓库的批次归入默认仓；
 * 新增仓库后即可分别入库、盘点与统计，无需改动页面与计算逻辑。
 */
const warehouses = [
  {
    id: 1, code: 'WH-SZ-01', name: '安盛华深圳仓',
    address: '广东省深圳市罗湖区水贝珠宝园区 A 座 3 层',
    manager: '王磊', phone: '13800138005',
    isDefault: true, status: '启用',
    remark: '默认仓，成品金条、金料与金币集中存放，未指定仓库的入库与盘点默认落在本仓',
    createdAt: daysAgo(300), updatedAt: daysAgo(12), operator: '王磊',
  },
  {
    id: 2, code: 'WH-SZ-02', name: '安盛华深圳金料仓',
    address: '广东省深圳市罗湖区水贝珠宝园区 B 座 1 层',
    manager: '李慧', phone: '13800138006',
    isDefault: false, status: '启用',
    remark: '原料金料专用仓，用于金料验收、过磅与再加工周转',
    createdAt: daysAgo(180), updatedAt: daysAgo(9), operator: '王磊',
  },
  {
    id: 3, code: 'WH-GZ-01', name: '安盛华广州仓',
    address: '广东省广州市番禺区沙湾珠宝产业园 C 栋 2 层',
    manager: '陈志强', phone: '13800138007',
    isDefault: false, status: '启用',
    remark: '华南区域成品周转仓，承接广州及周边门店调拨',
    createdAt: daysAgo(96), updatedAt: daysAgo(7), operator: '王磊',
  },
  {
    id: 4, code: 'WH-SH-01', name: '安盛华上海仓',
    address: '上海市黄浦区南京东路 88 号 5 层',
    manager: '周敏', phone: '13800138008',
    isDefault: false, status: '启用',
    remark: '华东区域成品周转仓，承接上海及周边门店调拨',
    createdAt: daysAgo(72), updatedAt: daysAgo(5), operator: '王磊',
  },
  {
    id: 5, code: 'WH-BJ-01', name: '安盛华北京仓',
    address: '北京市朝阳区建国路 66 号 B 座 2 层',
    manager: '赵鹏', phone: '13800138009',
    isDefault: false, status: '停用',
    remark: '场地改造中，暂停收发货；已有历史单据与批次保留',
    createdAt: daysAgo(60), updatedAt: daysAgo(3), operator: '王磊',
  },
  {
    id: 6, code: 'WH-SZ-03', name: '安盛华深圳展厅仓',
    address: '广东省深圳市罗湖区水贝珠宝园区 A 座 1 层',
    manager: '林晓', phone: '13800138010',
    isDefault: false, status: '启用',
    remark: '展厅样品与展示库存存放仓，仅接收成品入库',
    createdAt: daysAgo(35), updatedAt: daysAgo(2), operator: '王磊',
  },
]
mock.seed('warehouses', warehouses)

/* ---------- 商品库存：批次 / 单据 / 库存流水（单仓库：安盛华深圳仓） ---------- */

const INVENTORY_WAREHOUSE = '安盛华深圳仓'
const inventoryBatches = []
const inventoryMovements = []
const inventoryDocs = []
const inventorySeedApprovals = []
const inventoryRunningStock = {}
let batchSeq = 0
let movementSeq = 0

function addInventoryMovement(data) {
  movementSeq += 1
  inventoryMovements.push({ id: `MV${String(movementSeq).padStart(6, '0')}`, ...data })
}

function currentStockPieces(productId) {
  return Number(inventoryRunningStock[productId] || 0)
}

function nextBatchCode() {
  batchSeq += 1
  return `B202612${String(batchSeq).padStart(4, '0')}`
}

/* 期初建账批次：按商品库存拆分 1~3 个批次，展示不同进价与 FIFO 场景 */
/* 价格检查演示数据：提高金币、生肖的入库成本价，使金币 2 克、生肖 1 克的售价 − 销售成本 ≤ ¥5，触发自动停用 */
const INBOUND_COST_BOOST = { coin: 18, zodiac: 74 }
const qcItemsByProduct = {}
products.forEach((product, index) => {
  const stock = Number(productStockSeed[product.id] || 0)
  if (!stock) return
  const unitBase = roundMoney(588 + (index % 6) * 3 + (INBOUND_COST_BOOST[product.category] || 0))
  let parts
  if (stock >= 18) {
    const first = Math.floor(stock * 0.5)
    const second = Math.floor(stock * 0.3)
    parts = [first, second, stock - first - second]
  } else if (stock >= 10) {
    parts = [Math.floor(stock * 0.6), stock - Math.floor(stock * 0.6)]
  } else {
    parts = [stock]
  }
  parts.forEach((pieces, partIndex) => {
    if (!pieces) return
    const id = `B202611${String(batchSeq + 1).padStart(4, '0')}`
    batchSeq += 1
    const grams = Number(product.grams)
    const totalGrams = roundMoney(pieces * grams)
    const unitCost = roundMoney(unitBase + partIndex * 12)
    const initCost = roundMoney(totalGrams * unitCost)
    const inDate = daysAgo(20 - (index % 10) - partIndex * 2)
    inventoryBatches.push({
      id, batchNo: id, productId: product.id, productName: product.name, productCode: product.id,
      category: product.category, grams, supplier: '深圳黄金供应链有限公司', sourceType: '期初入库',
      sourceDocNo: 'QC20261101001', warehouse: INVENTORY_WAREHOUSE, inDate,
      initPieces: pieces, initGrams: totalGrams, remainingPieces: pieces, remainingGrams: totalGrams,
      lockedPieces: 0, lockedGrams: 0, unitCost, initCost,
      costDetail: { costPrice: roundMoney(unitCost * grams), craftFee: 0, otherCost: 0 },
    })
    const beforePieces = inventoryRunningStock[product.id] || 0
    const afterPieces = beforePieces + pieces
    inventoryRunningStock[product.id] = afterPieces
    addInventoryMovement({
      docNo: 'QC20261101001', docType: '期初入库', movementType: '期初入库',
      productId: product.id, productName: product.name, productCode: product.id, grams,
      batchId: id, batchNo: id, changePieces: pieces, changeGrams: totalGrams,
      beforePieces, beforeGrams: roundMoney(beforePieces * grams), afterPieces, afterGrams: roundMoney(afterPieces * grams),
      unitCost, amount: initCost, operator: '系统初始化', reason: '历史库存期初建账',
      warehouse: INVENTORY_WAREHOUSE, createdAt: inDate,
    })
    const item = qcItemsByProduct[product.id] || {
      productId: product.id, productName: product.name, productCode: product.id, category: product.category,
      grams, pieces: 0, totalGrams: 0, totalCost: 0, batchNos: [],
    }
    item.pieces += pieces
    item.totalGrams = roundMoney(item.totalGrams + totalGrams)
    item.totalCost = roundMoney(item.totalCost + initCost)
    item.batchNos.push(id)
    qcItemsByProduct[product.id] = item
  })
})

/* 期初入库单据：期初批次统一挂到一张历史建账单上，便于流水与批次来源追溯 */
{
  const items = Object.values(qcItemsByProduct).map((item) => ({
    ...item,
    costPrice: 0,
    craftFee: 0,
    otherCost: 0,
    unitCost: item.totalGrams > 0 ? roundMoney(item.totalCost / item.totalGrams) : 0,
    batchNo: item.batchNos.length > 1 ? `${item.batchNos[0]} 等${item.batchNos.length}个批次` : item.batchNos[0],
  }))
  if (items.length) {
    const firstInDate = inventoryBatches.reduce((earliest, batch) => (String(batch.inDate) < String(earliest) ? batch.inDate : earliest), inventoryBatches[0]?.inDate || daysAgo(20))
    const createdByName = '系统初始化'
    inventoryDocs.push({
      id: 'QC20261101001', docNo: 'QC20261101001', docType: 'inbound', typeName: '入库单', subType: '期初入库',
      supplier: '历史库存建账', relatedOrderNo: '', remark: '系统上线时的历史库存期初建账，批次按历史采购成本入账', reason: '期初建账',
      attachments: [], purchaseDate: String(firstInDate).slice(0, 10), purchaseOrderNo: '', stocktakeType: '',
      warehouse: INVENTORY_WAREHOUSE, items, status: '已通过',
      createdByRole: 'super_admin', createdByName, createdAt: firstInDate, auditedAt: firstInDate, auditedByName: '李静',
      auditOpinion: '期初数量与账面一致，同意建账',
    })
  }
}

/* 部分锁定示例：待发货订单占用 50 克贺岁金条首个批次 2 件 */
{
  const lockedBatch = inventoryBatches.find((batch) => batch.productId === skuOf('zodiac-bar-50g'))
  if (lockedBatch) {
    lockedBatch.lockedPieces = Math.min(2, lockedBatch.remainingPieces)
    lockedBatch.lockedGrams = roundMoney(lockedBatch.lockedPieces * lockedBatch.grams)
  }
}

/** 订单锁定占用记录：待发货订单锁定的批次库存，供商品/批次页「占用明细」弹层展示 */
const inventoryLocks = []
if (inventoryBatches.some((batch) => batch.productId === skuOf('zodiac-bar-50g') && Number(batch.lockedPieces) > 0)) {
  inventoryLocks.push({
    id: 'LK20261216001',
    orderNo: 'SO20261216001',
    customerName: '王磊',
    productId: skuOf('zodiac-bar-50g'),
    productName: '丁未羊年贺岁金条',
    batchId: inventoryBatches.find((batch) => batch.productId === skuOf('zodiac-bar-50g') && Number(batch.lockedPieces) > 0)?.id || '',
    grams: 50,
    pieces: 2,
    lockedGrams: 100,
    lockPrice: 31900,
    status: '占用中',
    lockedAt: hoursAgo(30),
  })
}
mock.seed('inventoryLocks', inventoryLocks)

/* 锁定流水示例：锁定不改变在库数量，但要在批次变动记录中留痕，保证「入库数量 → 变动 → 剩余库存」可逐行核对 */
if (inventoryLocks.length) {
  const lock = inventoryLocks[0]
  const lockBatch = inventoryBatches.find((batch) => batch.id === lock.batchId)
  const stockPieces = inventoryRunningStock[lock.productId] || 0
  const stockGrams = roundMoney(stockPieces * Number(lock.grams || 0))
  addInventoryMovement({
    docNo: lock.orderNo, docType: '销售订单', movementType: '订单锁定',
    productId: lock.productId, productName: lock.productName, productCode: lock.productId,
    grams: lock.grams, batchId: lock.batchId, batchNo: lock.batchId,
    changePieces: 0, changeGrams: 0,
    beforePieces: stockPieces, beforeGrams: stockGrams, afterPieces: stockPieces, afterGrams: stockGrams,
    unitCost: lockBatch?.unitCost || 0, amount: 0, operator: '系统',
    reason: `订单 ${lock.orderNo} 锁定占用 ${lock.pieces} 件 / ${lock.lockedGrams} 克`,
    warehouse: INVENTORY_WAREHOUSE, createdAt: lock.lockedAt,
    holdPieces: lock.pieces, holdGrams: lock.lockedGrams,
  })
}

/* 已售罄批次示例：历史小额采购批次已全部售出 */
{
  const product = products.find((item) => item.id === skuOf('bar-cf-10g'))
  if (product) {
    const soldBatchId = 'B20261020001'
    const grams = Number(product.grams)
    const soldPieces = 3
    inventoryBatches.push({
      id: soldBatchId, batchNo: soldBatchId, productId: product.id, productName: product.name, productCode: product.id,
      category: product.category, grams, supplier: '深圳黄金供应链有限公司', sourceType: '成品入库',
      sourceDocNo: 'RK20261020001', warehouse: INVENTORY_WAREHOUSE, inDate: daysAgo(38),
      initPieces: soldPieces, initGrams: roundMoney(soldPieces * grams), remainingPieces: 0, remainingGrams: 0,
      lockedPieces: 0, lockedGrams: 0, unitCost: 576, initCost: roundMoney(soldPieces * grams * 576),
    })
    addInventoryMovement({
      docNo: 'RK20261020001', docType: '入库单', movementType: '成品入库', productId: product.id, productName: product.name, productCode: product.id,
      grams, batchId: soldBatchId, batchNo: soldBatchId, changePieces: soldPieces, changeGrams: roundMoney(soldPieces * grams),
      beforePieces: 0, beforeGrams: 0, afterPieces: soldPieces, afterGrams: roundMoney(soldPieces * grams),
      unitCost: 576, amount: roundMoney(soldPieces * grams * 576), operator: '陈静', reason: '成品入库审核通过',
      warehouse: INVENTORY_WAREHOUSE, createdAt: daysAgo(38),
    })
    addInventoryMovement({
      docNo: 'CK20261022001', docType: '出库单', movementType: '销售出库', productId: product.id, productName: product.name, productCode: product.id,
      grams, batchId: soldBatchId, batchNo: soldBatchId, changePieces: -soldPieces, changeGrams: -roundMoney(soldPieces * grams),
      beforePieces: soldPieces, beforeGrams: roundMoney(soldPieces * grams), afterPieces: 0, afterGrams: 0,
      unitCost: 576, amount: -roundMoney(soldPieces * grams * 576), operator: '系统', reason: '销售出库审核通过',
      warehouse: INVENTORY_WAREHOUSE, createdAt: daysAgo(33),
    })
  }
}

/* 已通过入库单：成品入库生成新批次 */
{
  const product = products.find((item) => item.id === skuOf('bar-sheet-10g'))
  if (product) {
    const docNo = 'RK20261216001'
    const pieces = 5
    const grams = Number(product.grams)
    const totalGrams = roundMoney(pieces * grams)
    const costPrice = roundMoney(590 * grams)
    const totalCost = roundMoney(costPrice * pieces)
    const unitCost = roundMoney(totalCost / totalGrams)
    const batchId = nextBatchCode()
    const createdAt = hoursAgo(11)
    const auditedAt = hoursAgo(10)
    inventoryBatches.push({
      id: batchId, batchNo: batchId, productId: product.id, productName: product.name, productCode: product.id,
      category: product.category, grams, supplier: '深圳黄金供应链有限公司', sourceType: '成品入库', sourceDocNo: docNo,
      warehouse: INVENTORY_WAREHOUSE, inDate: auditedAt, initPieces: pieces, initGrams: totalGrams,
      remainingPieces: pieces, remainingGrams: totalGrams, lockedPieces: 0, lockedGrams: 0, unitCost, initCost: totalCost,
      costDetail: { costPrice, craftFee: 0, otherCost: 0 },
    })
    const before = currentStockPieces(product.id)
    const after = before + pieces
    inventoryRunningStock[product.id] = after
    addInventoryMovement({
      docNo, docType: '入库单', movementType: '成品入库', productId: product.id, productName: product.name, productCode: product.id,
      grams, batchId, batchNo: batchId, changePieces: pieces, changeGrams: totalGrams,
      beforePieces: before, beforeGrams: roundMoney(before * grams), afterPieces: after, afterGrams: roundMoney(after * grams),
      unitCost, amount: totalCost, operator: '陈静', reason: '成品入库审核通过', warehouse: INVENTORY_WAREHOUSE, createdAt: auditedAt,
    })
    inventoryDocs.push({
      id: docNo, docNo, docType: 'inbound', typeName: '入库单', subType: '成品入库', supplier: '深圳黄金供应链有限公司',
      relatedOrderNo: '', remark: '12月安全库存补货', reason: '', warehouse: INVENTORY_WAREHOUSE,
      attachments: [], purchaseDate: String(createdAt).slice(0, 10), purchaseOrderNo: 'PO20261212003', stocktakeType: '',
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces, costPrice, totalGrams, totalCost, unitCost, batchNo: batchId }],
      status: '已通过', createdByRole: 'warehouse', createdByName: '王磊', createdAt, auditedAt, auditedByName: '陈静', auditOpinion: '数量与采购单一致，同意入库',
    })
  }
}

/* 已通过金料入库单：采购原料金料，审核通过后生成金料批次 */
{
  const product = products.find((item) => item.id === skuOf('material-standard'))
  if (product) {
    const docNo = 'RK20261214002'
    const pieces = 3
    const grams = Number(product.grams)
    const totalGrams = roundMoney(pieces * grams)
    const costPrice = roundMoney(586 * grams)
    const totalCost = roundMoney(costPrice * pieces)
    const unitCost = roundMoney(totalCost / totalGrams)
    const batchId = nextBatchCode()
    const createdAt = hoursAgo(32)
    const auditedAt = hoursAgo(30)
    inventoryBatches.push({
      id: batchId, batchNo: batchId, productId: product.id, productName: product.name, productCode: product.id,
      category: product.category, grams, supplier: '上海金裕贵金属精炼有限公司', sourceType: '金料入库', sourceDocNo: docNo,
      warehouse: INVENTORY_WAREHOUSE, inDate: auditedAt, initPieces: pieces, initGrams: totalGrams,
      remainingPieces: pieces, remainingGrams: totalGrams, lockedPieces: 0, lockedGrams: 0, unitCost, initCost: totalCost,
      costDetail: { costPrice, craftFee: 0, otherCost: 0 },
    })
    const before = currentStockPieces(product.id)
    const after = before + pieces
    inventoryRunningStock[product.id] = after
    addInventoryMovement({
      docNo, docType: '入库单', movementType: '金料入库', productId: product.id, productName: product.name, productCode: product.id,
      grams, batchId, batchNo: batchId, changePieces: pieces, changeGrams: totalGrams,
      beforePieces: before, beforeGrams: roundMoney(before * grams), afterPieces: after, afterGrams: roundMoney(after * grams),
      unitCost, amount: totalCost, operator: '陈静', reason: '金料入库审核通过', warehouse: INVENTORY_WAREHOUSE, createdAt: auditedAt,
    })
    inventoryDocs.push({
      id: docNo, docNo, docType: 'inbound', typeName: '入库单', subType: '金料入库', supplier: '上海金裕贵金属精炼有限公司',
      relatedOrderNo: '', remark: '原料金料补充，用于金片压延加工', reason: '', warehouse: INVENTORY_WAREHOUSE,
      attachments: [], purchaseDate: String(createdAt).slice(0, 10), purchaseOrderNo: 'PO20261210001', stocktakeType: '',
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces, costPrice, totalGrams, totalCost, unitCost, batchNo: batchId }],
      status: '已通过', createdByRole: 'warehouse', createdByName: '王磊', createdAt, auditedAt, auditedByName: '陈静', auditOpinion: '金料成色与过磅单一致，同意入库',
    })
  }
}

/* 待财务审核的金料入库单：审核通过前不生成批次 */
{
  const product = products.find((item) => item.id === skuOf('material-cast'))
  if (product) {
    const docNo = 'RK20261217006'
    const batchNo = nextBatchCode()
    const pieces = 2
    const grams = Number(product.grams)
    const totalGrams = roundMoney(pieces * grams)
    const costPrice = roundMoney(588 * grams)
    const totalCost = roundMoney(costPrice * pieces)
    const unitCost = roundMoney(totalCost / totalGrams)
    const doc = {
      id: docNo, docNo, docType: 'inbound', typeName: '入库单', subType: '金料入库', supplier: '上海金裕贵金属精炼有限公司',
      relatedOrderNo: '', remark: '浇铸料补货，待财务核对过磅单', reason: '', warehouse: INVENTORY_WAREHOUSE,
      attachments: [], purchaseDate: daysAgo(0).slice(0, 10), purchaseOrderNo: 'PO20261216002', stocktakeType: '',
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces, costPrice, totalGrams, totalCost, unitCost, batchNo }],
      status: '待财务审核', createdByRole: 'warehouse', createdByName: '王磊', createdAt: hoursAgo(3), auditedAt: '', auditedByName: '', auditOpinion: '', approvalId: 'AP20261217006',
    }
    inventoryDocs.push(doc)
    inventorySeedApprovals.push({
      id: 'AP20261217006', type: 'inventory-inbound', typeName: '入库单审批', action: 'inbound', bizType: 'inventory', bizId: docNo, bizName: `入库单 ${docNo}`, version: 1,
      submitterRole: 'warehouse', submitterName: '王磊', submitterDept: '仓储物流部', status: '待审批', currentNode: 0,
      chain: [{ key: 'finance', name: '财务审核', role: 'finance', roleLabel: '财务', status: '待处理', handlerRole: '', handlerName: '', handledAt: '', opinion: '' }],
      lastOpinion: '', submittedAt: hoursAgo(3), snapshot: { after: { doc } }, updatedAt: hoursAgo(3),
    })
  }
}

/* 已作废的金料入库单：作废后不产生批次与库存变动 */
{
  const product = products.find((item) => item.id === skuOf('material-rolled'))
  if (product) {
    const docNo = 'RK20261211003'
    const grams = Number(product.grams)
    const pieces = 1
    const totalGrams = roundMoney(pieces * grams)
    const costPrice = roundMoney(590 * grams)
    const totalCost = roundMoney(costPrice * pieces)
    inventoryDocs.push({
      id: docNo, docNo, docType: 'inbound', typeName: '入库单', subType: '金料入库', supplier: '深圳市宝祥贵金属贸易有限公司',
      relatedOrderNo: '', remark: '压延料到货后成色复检不合格，已退回供应商', reason: '', warehouse: INVENTORY_WAREHOUSE,
      attachments: [], purchaseDate: daysAgo(6).slice(0, 10), purchaseOrderNo: 'PO20261208004', stocktakeType: '',
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces, costPrice, totalGrams, totalCost, unitCost: roundMoney(totalCost / totalGrams), batchNo: 'B20261211003' }],
      status: '已作废', createdByRole: 'warehouse', createdByName: '王磊', createdAt: daysAgo(7), auditedAt: '', auditedByName: '', auditOpinion: '',
      voidedAt: daysAgo(6), voidedByName: '陈静',
    })
  }
}

/* 已通过出库单：销售出库按 FIFO 跨两个批次扣减 */
{
  const product = products.find((item) => item.id === skuOf('zodiac-bar-20g'))
  if (product) {
    const docNo = 'CK20261216001'
    const pieces = 11
    const grams = Number(product.grams)
    const batchList = inventoryBatches
      .filter((batch) => batch.productId === product.id && Number(batch.remainingPieces) > 0)
      .sort((a, b) => String(a.inDate).localeCompare(String(b.inDate)) || String(a.id).localeCompare(String(b.id)))
    let need = pieces
    const allocations = []
    for (const batch of batchList) {
      if (need <= 0) break
      const take = Math.min(Number(batch.remainingPieces), need)
      if (take <= 0) continue
      const allocGrams = roundMoney(take * grams)
      allocations.push({ batchId: batch.id, batchNo: batch.id, pieces: take, grams: allocGrams, unitCost: batch.unitCost, costAmount: roundMoney(allocGrams * batch.unitCost) })
      batch.remainingPieces -= take
      batch.remainingGrams = roundMoney(batch.remainingPieces * grams)
      need -= take
    }
    const totalGrams = roundMoney(pieces * grams)
    const totalCost = roundMoney(allocations.reduce((sum, alloc) => sum + alloc.costAmount, 0))
    const before = currentStockPieces(product.id)
    let after = before
    const auditedAt = hoursAgo(8)
    for (const alloc of allocations) {
      const prev = after
      after -= alloc.pieces
      addInventoryMovement({
        docNo, docType: '出库单', movementType: '销售出库', productId: product.id, productName: product.name, productCode: product.id,
        grams, batchId: alloc.batchId, batchNo: alloc.batchNo, changePieces: -alloc.pieces, changeGrams: -alloc.grams,
        beforePieces: prev, beforeGrams: roundMoney(prev * grams), afterPieces: after, afterGrams: roundMoney(after * grams),
        unitCost: alloc.unitCost, amount: -alloc.costAmount, operator: '陈静', reason: '销售出库审核通过（FIFO 自动分配批次）',
        warehouse: INVENTORY_WAREHOUSE, createdAt: auditedAt,
      })
    }
    inventoryRunningStock[product.id] = after
    inventoryDocs.push({
      id: docNo, docNo, docType: 'outbound', typeName: '出库单', subType: '销售出库', supplier: '', relatedOrderNo: 'SO20261216001',
      remark: '', reason: '', warehouse: INVENTORY_WAREHOUSE,
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces, batchMode: 'FIFO先进先出', batchId: '', allocations, totalGrams, totalCost, unitCost: roundMoney(totalCost / totalGrams) }],
      status: '已通过', createdByRole: 'warehouse', createdByName: '王磊', createdAt: hoursAgo(9), auditedAt, auditedByName: '陈静', auditOpinion: '订单与出库数量一致，同意出库',
    })
  }
}

/* 已通过出库单：指定批次个别计价 */
{
  const product = products.find((item) => item.id === skuOf('bar-cf-10g'))
  if (product) {
    const docNo = 'CK20261215002'
    const pieces = 2
    const grams = Number(product.grams)
    const target = inventoryBatches
      .filter((batch) => batch.productId === product.id && Number(batch.remainingPieces) > 0)
      .sort((a, b) => String(b.inDate).localeCompare(String(a.inDate)) || String(a.id).localeCompare(String(b.id)))[1]
    if (target) {
      const allocGrams = roundMoney(pieces * grams)
      const costAmount = roundMoney(allocGrams * target.unitCost)
      target.remainingPieces -= pieces
      target.remainingGrams = roundMoney(target.remainingPieces * grams)
      const before = currentStockPieces(product.id)
      const after = before - pieces
      inventoryRunningStock[product.id] = after
      const auditedAt = daysAgo(1)
      addInventoryMovement({
        docNo, docType: '出库单', movementType: '人工出库', productId: product.id, productName: product.name, productCode: product.id,
        grams, batchId: target.id, batchNo: target.id, changePieces: -pieces, changeGrams: -allocGrams,
        beforePieces: before, beforeGrams: roundMoney(before * grams), afterPieces: after, afterGrams: roundMoney(after * grams),
        unitCost: target.unitCost, amount: -costAmount, operator: '陈静', reason: '按指定批次出库（成本按该批次计价）',
        warehouse: INVENTORY_WAREHOUSE, createdAt: auditedAt,
      })
      inventoryDocs.push({
        id: docNo, docNo, docType: 'outbound', typeName: '出库单', subType: '人工出库', supplier: '', relatedOrderNo: '',
        remark: '', reason: '企业客户定制补货', warehouse: INVENTORY_WAREHOUSE,
        items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces, batchMode: '指定批次', batchId: target.id, allocations: [{ batchId: target.id, batchNo: target.id, pieces, grams: allocGrams, unitCost: target.unitCost, costAmount }], totalGrams: allocGrams, totalCost: costAmount, unitCost: target.unitCost }],
        status: '已通过', createdByRole: 'warehouse', createdByName: '王磊', createdAt: daysAgo(2), auditedAt, auditedByName: '陈静', auditOpinion: '指定批次与成本已确认，同意出库',
      })
    }
  }
}

/* 已通过盘点单：同时包含盘亏与盘盈 */
{
  const docNo = 'PD20261216001'
  const auditedAt = hoursAgo(6)
  const items = []
  const lossProduct = products.find((item) => item.id === skuOf('zodiac-sheet'))
  if (lossProduct) {
    const grams = Number(lossProduct.grams)
    const bookPieces = currentStockPieces(lossProduct.id)
    const actualPieces = bookPieces - 1
    const batch = inventoryBatches
      .filter((row) => row.productId === lossProduct.id && Number(row.remainingPieces) > 0)
      .sort((a, b) => String(a.inDate).localeCompare(String(b.inDate)) || String(a.id).localeCompare(String(b.id)))[0]
    if (batch) {
      batch.remainingPieces -= 1
      batch.remainingGrams = roundMoney(batch.remainingPieces * grams)
      const before = currentStockPieces(lossProduct.id)
      const after = before - 1
      inventoryRunningStock[lossProduct.id] = after
      const costAmount = roundMoney(grams * batch.unitCost)
      addInventoryMovement({
        docNo, docType: '盘点单', movementType: '盘亏出库', productId: lossProduct.id, productName: lossProduct.name, productCode: lossProduct.id,
        grams, batchId: batch.id, batchNo: batch.id, changePieces: -1, changeGrams: -grams,
        beforePieces: before, beforeGrams: roundMoney(before * grams), afterPieces: after, afterGrams: roundMoney(after * grams),
        unitCost: batch.unitCost, amount: -costAmount, operator: '陈静', reason: '盘点盘亏调整', warehouse: INVENTORY_WAREHOUSE, createdAt: auditedAt,
      })
      items.push({ productId: lossProduct.id, productName: lossProduct.name, productCode: lossProduct.id, category: lossProduct.category, grams, bookPieces, actualPieces, diffPieces: -1, diffGrams: -grams, unitCost: batch.unitCost, costAmount: -costAmount, batchNo: '', allocations: [{ batchId: batch.id, batchNo: batch.id, pieces: 1, grams, unitCost: batch.unitCost, costAmount }] })
    }
  }
  const gainProduct = products.find((item) => item.id === skuOf('bar-cf-10g'))
  if (gainProduct) {
    const grams = Number(gainProduct.grams)
    const bookPieces = currentStockPieces(gainProduct.id)
    const actualPieces = bookPieces + 2
    const batchId = nextBatchCode()
    const unitCost = 590
    const gainGrams = roundMoney(2 * grams)
    const costAmount = roundMoney(gainGrams * unitCost)
    inventoryBatches.push({
      id: batchId, batchNo: batchId, productId: gainProduct.id, productName: gainProduct.name, productCode: gainProduct.id,
      category: gainProduct.category, grams, supplier: '', sourceType: '盘盈入库', sourceDocNo: docNo,
      warehouse: INVENTORY_WAREHOUSE, inDate: auditedAt, initPieces: 2, initGrams: gainGrams,
      remainingPieces: 2, remainingGrams: gainGrams, lockedPieces: 0, lockedGrams: 0, unitCost, initCost: costAmount,
    })
    const before = currentStockPieces(gainProduct.id)
    const after = before + 2
    inventoryRunningStock[gainProduct.id] = after
    addInventoryMovement({
      docNo, docType: '盘点单', movementType: '盘盈入库', productId: gainProduct.id, productName: gainProduct.name, productCode: gainProduct.id,
      grams, batchId, batchNo: batchId, changePieces: 2, changeGrams: gainGrams,
      beforePieces: before, beforeGrams: roundMoney(before * grams), afterPieces: after, afterGrams: roundMoney(after * grams),
      unitCost, amount: costAmount, operator: '陈静', reason: '盘点盘盈调整', warehouse: INVENTORY_WAREHOUSE, createdAt: auditedAt,
    })
    items.push({ productId: gainProduct.id, productName: gainProduct.name, productCode: gainProduct.id, category: gainProduct.category, grams, bookPieces, actualPieces, diffPieces: 2, diffGrams: gainGrams, unitCost, costAmount, batchNo: batchId, allocations: [] })
  }
  if (items.length) {
    inventoryDocs.push({
      id: docNo, docNo, docType: 'stocktake', typeName: '盘点单', subType: '库存盘点', supplier: '', relatedOrderNo: '',
      remark: '', reason: '月度库存盘点', warehouse: INVENTORY_WAREHOUSE, items, status: '已通过',
      createdByRole: 'warehouse', createdByName: '王磊', createdAt: hoursAgo(7), auditedAt, auditedByName: '陈静', auditOpinion: '已复盘确认，同意按盘点结果调整库存',
    })
  }
}

/* 已通过盘点单：金料盘亏超限示例（触发「差异超限」治理标注与差异说明） */
{
  const product = products.find((item) => item.id === skuOf('material-standard'))
  if (product) {
    const docNo = 'PD20261210001'
    const auditedAt = daysAgo(7)
    const grams = Number(product.grams)
    const batch = inventoryBatches
      .filter((row) => row.productId === product.id && Number(row.remainingPieces) > 0)
      .sort((a, b) => Number(b.remainingPieces) - Number(a.remainingPieces))[0]
    if (batch) {
      batch.remainingPieces -= 1
      batch.remainingGrams = roundMoney(batch.remainingPieces * grams)
      const before = currentStockPieces(product.id)
      const after = before - 1
      inventoryRunningStock[product.id] = after
      const costAmount = roundMoney(grams * batch.unitCost)
      addInventoryMovement({
        docNo, docType: '盘点单', movementType: '盘亏出库', productId: product.id, productName: product.name, productCode: product.id,
        grams, batchId: batch.id, batchNo: batch.id, changePieces: -1, changeGrams: -grams,
        beforePieces: before, beforeGrams: roundMoney(before * grams), afterPieces: after, afterGrams: roundMoney(after * grams),
        unitCost: batch.unitCost, amount: -costAmount, operator: '陈静', reason: '季度盘点盘亏', warehouse: INVENTORY_WAREHOUSE, createdAt: auditedAt,
      })
      inventoryDocs.push({
        id: docNo, docNo, docType: 'stocktake', typeName: '盘点单', subType: '库存盘点', supplier: '', relatedOrderNo: '',
        stocktakeType: '季度盘点', reason: '季度盘点',
        diffNote: 'C 区标准料实盘短少 1 块，系上月出库搬运漏登记，已按盘亏调整并加强出库双人复核',
        remark: '', warehouse: INVENTORY_WAREHOUSE,
        items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, bookPieces: before, actualPieces: before - 1, diffPieces: -1, diffGrams: -grams, unitCost: batch.unitCost, costAmount: -costAmount, batchNo: '', allocations: [{ batchId: batch.id, batchNo: batch.id, pieces: 1, grams, unitCost: batch.unitCost, costAmount }] }],
        status: '已通过', createdByRole: 'warehouse', createdByName: '王磊', createdAt: daysAgo(8), auditedAt, auditedByName: '陈静', auditOpinion: '差异超限已复核：漏登记出库属实，同意按盘亏调整',
      })
    }
  }
}

/* 待财务审核单据（不改变批次库存，可在审批中心审核） */
{
  const sheet = products.find((item) => item.id === skuOf('zodiac-sheet'))
  if (sheet) {
    const docNo = 'RK20261217001'
    const batchNo = nextBatchCode()
    const pieces = 2
    const grams = Number(sheet.grams)
    const totalGrams = roundMoney(pieces * grams)
    const costPrice = roundMoney(590 * grams)
    const totalCost = roundMoney(costPrice * pieces)
    const unitCost = roundMoney(totalCost / totalGrams)
    const doc = {
      id: docNo, docNo, docType: 'inbound', typeName: '入库单', subType: '成品入库', supplier: '深圳黄金供应链有限公司',
      relatedOrderNo: '', remark: '贺岁金片补货', reason: '', warehouse: INVENTORY_WAREHOUSE,
      items: [{ productId: sheet.id, productName: sheet.name, productCode: sheet.id, category: sheet.category, grams, pieces, costPrice, totalGrams, totalCost, unitCost, batchNo }],
      status: '待财务审核', createdByRole: 'warehouse', createdByName: '王磊', createdAt: hoursAgo(2), auditedAt: '', auditedByName: '', auditOpinion: '', approvalId: 'AP20261217003',
    }
    inventoryDocs.push(doc)
    inventorySeedApprovals.push({
      id: 'AP20261217003', type: 'inventory-inbound', typeName: '入库单审批', action: 'inbound', bizType: 'inventory', bizId: docNo, bizName: `入库单 ${docNo}`, version: 1,
      submitterRole: 'warehouse', submitterName: '王磊', submitterDept: '仓储物流部', status: '待审批', currentNode: 0,
      chain: [{ key: 'finance', name: '财务审核', role: 'finance', roleLabel: '财务', status: '待处理', handlerRole: '', handlerName: '', handledAt: '', opinion: '' }],
      lastOpinion: '', submittedAt: hoursAgo(2), snapshot: { after: { doc } }, updatedAt: hoursAgo(2),
    })
  }
}

{
  const sheet = products.find((item) => item.id === skuOf('zodiac-sheet'))
  if (sheet) {
    const docNo = 'CK20261217002'
    const grams = Number(sheet.grams)
    // 待审核单据预写成本预估：按提交时的 FIFO 批次快照试算，实际以审核通过时为准
    const fifoBatches = inventoryBatches
      .filter((batch) => batch.productId === sheet.id && Number(batch.remainingPieces) - Number(batch.lockedPieces || 0) > 0)
      .sort((a, b) => String(a.inDate).localeCompare(String(b.inDate)) || String(a.id).localeCompare(String(b.id)))
    let need = 2
    const allocations = []
    for (const batch of fifoBatches) {
      if (need <= 0) break
      const take = Math.min(Number(batch.remainingPieces) - Number(batch.lockedPieces || 0), need)
      if (take <= 0) continue
      const allocGrams = roundMoney(take * grams)
      allocations.push({ batchId: batch.id, batchNo: batch.id, pieces: take, grams: allocGrams, unitCost: batch.unitCost, costAmount: roundMoney(allocGrams * batch.unitCost) })
      need -= take
    }
    const totalGrams = roundMoney(allocations.reduce((sum, alloc) => sum + alloc.grams, 0))
    const totalCost = roundMoney(allocations.reduce((sum, alloc) => sum + alloc.costAmount, 0))
    const doc = {
      id: docNo, docNo, docType: 'outbound', typeName: '出库单', subType: '人工出库', supplier: '', relatedOrderNo: '',
      remark: '', reason: '门店样品领用', warehouse: INVENTORY_WAREHOUSE, attachments: [],
      items: [{ productId: sheet.id, productName: sheet.name, productCode: sheet.id, category: sheet.category, grams, pieces: 2, batchMode: 'FIFO先进先出', batchId: '', allocations, totalGrams, totalCost, unitCost: totalGrams > 0 ? roundMoney(totalCost / totalGrams) : 0 }],
      status: '待财务审核', createdByRole: 'warehouse', createdByName: '王磊', createdAt: hoursAgo(1), auditedAt: '', auditedByName: '', auditOpinion: '', approvalId: 'AP20261217004',
    }
    inventoryDocs.push(doc)
    inventorySeedApprovals.push({
      id: 'AP20261217004', type: 'inventory-outbound', typeName: '出库单审批', action: 'outbound', bizType: 'inventory', bizId: docNo, bizName: `出库单 ${docNo}`, version: 1,
      submitterRole: 'warehouse', submitterName: '王磊', submitterDept: '仓储物流部', status: '待审批', currentNode: 0,
      chain: [{ key: 'finance', name: '财务审核', role: 'finance', roleLabel: '财务', status: '待处理', handlerRole: '', handlerName: '', handledAt: '', opinion: '' }],
      lastOpinion: '', submittedAt: hoursAgo(1), snapshot: { after: { doc } }, updatedAt: hoursAgo(1),
    })
  }
}

{
  const bean = products.find((item) => item.id === skuOf('bean'))
  if (bean) {
    const docNo = 'PD20261217001'
    const grams = Number(bean.grams)
    const bookPieces = currentStockPieces(bean.id)
    const batchNo = nextBatchCode()
    const doc = {
      id: docNo, docNo, docType: 'stocktake', typeName: '盘点单', subType: '库存盘点', supplier: '', relatedOrderNo: '',
      remark: '', reason: '金豆日常抽盘', warehouse: INVENTORY_WAREHOUSE,
      items: [{ productId: bean.id, productName: bean.name, productCode: bean.id, category: bean.category, grams, bookPieces, actualPieces: bookPieces + 1, diffPieces: 1, unitCost: 590, batchNo }],
      status: '待财务审核', createdByRole: 'warehouse', createdByName: '王磊', createdAt: hoursAgo(0.5), auditedAt: '', auditedByName: '', auditOpinion: '', approvalId: 'AP20261217005',
    }
    inventoryDocs.push(doc)
    inventorySeedApprovals.push({
      id: 'AP20261217005', type: 'inventory-stocktake', typeName: '盘点单审批', action: 'stocktake', bizType: 'inventory', bizId: docNo, bizName: `盘点单 ${docNo}`, version: 1,
      submitterRole: 'warehouse', submitterName: '王磊', submitterDept: '仓储物流部', status: '待审批', currentNode: 0,
      chain: [{ key: 'finance', name: '财务审核', role: 'finance', roleLabel: '财务', status: '待处理', handlerRole: '', handlerName: '', handledAt: '', opinion: '' }],
      lastOpinion: '', submittedAt: hoursAgo(0.5), snapshot: { after: { doc } }, updatedAt: hoursAgo(0.5),
    })
  }
}

/* 已驳回单据（不改变库存，展示驳回原因） */
{
  const product = products.find((item) => item.id === skuOf('bar-cf-10g'))
  if (product) {
    const docNo = 'RK20261215001'
    const grams = Number(product.grams)
    const pieces = 1
    const totalGrams = roundMoney(pieces * grams)
    const costPrice = roundMoney(590 * grams)
    const totalCost = roundMoney(costPrice * pieces + 5 * totalGrams)
    inventoryDocs.push({
      id: docNo, docNo, docType: 'inbound', typeName: '入库单', subType: '成品入库', supplier: '深圳市宝祥贵金属贸易有限公司',
      relatedOrderNo: '', remark: 'CF 款临时补货', reason: '', warehouse: INVENTORY_WAREHOUSE,
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces, costPrice, craftFee: 5, otherCost: 0, totalGrams, totalCost, unitCost: roundMoney(totalCost / totalGrams), batchNo: 'B20261215001' }],
      status: '已驳回', createdByRole: 'warehouse', createdByName: '王磊', createdAt: daysAgo(2), auditedAt: daysAgo(1), auditedByName: '陈静', auditOpinion: '过磅数量与申报数量不符，请重新核对后提交',
    })
  }
}

{
  const product = products.find((item) => item.id === skuOf('bar-cf-10g'))
  if (product) {
    const docNo = 'CK20261214001'
    const grams = Number(product.grams)
    inventoryDocs.push({
      id: docNo, docNo, docType: 'outbound', typeName: '出库单', subType: '损耗出库', supplier: '', relatedOrderNo: '',
      remark: '', reason: '包装破损报废', warehouse: INVENTORY_WAREHOUSE,
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, pieces: 1, batchMode: 'FIFO先进先出', batchId: '' }],
      status: '已驳回', createdByRole: 'warehouse', createdByName: '王磊', createdAt: daysAgo(3), auditedAt: daysAgo(2), auditedByName: '陈静', auditOpinion: '损耗依据不足，请补充破损照片与盘点记录',
    })
  }
}

{
  const product = products.find((item) => item.id === skuOf('coin'))
  if (product) {
    const docNo = 'PD20261213001'
    const grams = Number(product.grams)
    const bookPieces = currentStockPieces(product.id)
    inventoryDocs.push({
      id: docNo, docNo, docType: 'stocktake', typeName: '盘点单', subType: '库存盘点', supplier: '', relatedOrderNo: '',
      remark: '', reason: '周抽盘', warehouse: INVENTORY_WAREHOUSE,
      items: [{ productId: product.id, productName: product.name, productCode: product.id, category: product.category, grams, bookPieces, actualPieces: bookPieces - 1, diffPieces: -1, unitCost: 590, batchNo: '' }],
      status: '已驳回', createdByRole: 'warehouse', createdByName: '王磊', createdAt: daysAgo(4), auditedAt: daysAgo(3), auditedByName: '陈静', auditOpinion: '实盘数量需复盘确认，驳回后重新提交',
    })
  }
}

/* 结存金额预计算：按时间顺序对每个商品累加变动金额，得到该商品截至每笔流水的成本余额 */
{
  const running = {}
  inventoryMovements
    .slice()
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)))
    .forEach((row) => {
      running[row.productId] = roundMoney((running[row.productId] || 0) + Number(row.amount || 0))
      row.balanceAmount = running[row.productId]
    })
}

mock.seed('inventoryBatches', inventoryBatches)
mock.seed('inventoryMovements', inventoryMovements)
mock.seed('inventoryDocs', inventoryDocs)

const priceRecords = [
  { id: 'PRC20261122001', productId: skuOf('bar-sheet-10g'), productName: '足金金条 AU9999 薄片款', grams: 10, pricingMethod: '销售定价规则', oldPrice: 6350, newPrice: 6380, reason: '销售定价规则更新自动重算', operator: '系统', createdAt: hoursAgo(1) },
  { id: 'PRC20261121001', productId: skuOf('zodiac-sheet'), productName: '丁未羊年金片', grams: 1, pricingMethod: '销售定价规则', oldPrice: 708, newPrice: 728, reason: '贺岁系列价格调整', operator: '林晓', createdAt: daysAgo(1) },
  { id: 'PRC20261120001', productId: skuOf('coin'), productName: '足金投资金币', grams: 2, pricingMethod: '销售定价规则', oldPrice: 1326, newPrice: 1356, reason: '工费成本更新', operator: '林晓', createdAt: daysAgo(2) },
]
mock.seed('priceRecords', priceRecords)

/* ---------- 商品中心：金价 / 销售溢价 ---------- */

const goldRates = [
  { id: 'sale', rateType: 'sale', name: '销售实时金价', price: 608, change: 4.44, changePercent: 0.67, source: '上海黄金交易所 Au99.99', status: '正常', marketStatus: 'live', fetchIntervalMin: 30, spikeThreshold: 2, updatedAt: hoursAgo(0.5) },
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

/* ---------- 商品中心：交易时段配置（按天配置可交易时段，未勾选日期按休盘处理） ---------- */

// 交易时段默认与 A 股一致：09:30–11:30、13:00–15:00，时段之外按休盘处理
const baseRateConfig = [
  {
    id: 'global',
    // 按天配置交易时段：数组为空表示当天休盘；结束时间早于开始时间表示跨天（夜盘）
    schedule: {
      mon: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
      tue: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
      wed: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
      thu: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
      fri: [{ start: '09:30', end: '11:30' }, { start: '13:00', end: '15:00' }],
      sat: [],
      sun: [],
    },
    lastPrice: 759.8,
    lastPriceAt: hoursAgo(0.5),
    updatedAt: hoursAgo(0.5),
    operator: '系统',
  },
]
mock.seed('baseRateConfig', baseRateConfig)

/* ---------- 价格行：分类 × 克重规格 ----------
 * 每一行是一个统一「售价口径」，只有一种计价方式：金价联动公式。
 * 售价/件 =（实时金价 + 金价溢价 + 工费）× 克重 + 电商服务费 + IT 服务费 + 税费
 * 税费 =（（实时金价 + 金价溢价 + 工费）× 克重 + 电商服务费 + IT 服务费）× 税费比例
 * 电商服务费 / IT 服务费 / 税费默认取销售成本科目，允许按 SKU 单独覆盖。
 * 定价只存公式参数，展示价按上金所实时金价实时算出。
 */
const barTiers = [[1, 60], [2, 32], [5, 24], [10, 16], [20, 12], [30, 12], [50, 11], [100, 11], [200, 11], [500, 10.5], [1000, 8]]
const zodiacTiers = [1, 20, 30, 50, 100, 200]

/** 生成一个 SKU 级别的价格记录：分类 + 克重确定一条，统一维护销售价参数 */
function buildPriceRule({ prefix, category, grams, name, craftFee,
  ecomFee = null, itFee = null, taxRate = null,
  useCostEcom = true, useCostIt = true, useCostTax = true,
  minPriceUnit = null,
  remark, status = '启用', version = 'V1.0',
  index = 0 }) {
  const effTime = hoursAgo(1 + index * 0.2)
  const createTime = daysAgo(100 - index)
  return {
    id: `${prefix}-${grams}G`,
    code: `${prefix}-${grams}G`,
    name: `${name} ${grams}克`,
    category,
    grams,
    craftFee,
    ecomFee,
    itFee,
    taxRate,
    useCostEcom,
    useCostIt,
    useCostTax,
    minPriceUnit,
    status,
    version,
    effectiveAt: effTime,
    remark,
    createdAt: createTime,
    updatedAt: effTime,
    operator: '林晓',
  }
}

const salePremiumRules = [
  ...barTiers.map(([grams, craftFee], index) => buildPriceRule({
    prefix: RULE_PREFIX.bar, category: 'bar-invest', grams, craftFee, index,
    name: '投资金条', remark: `投资金条 ${grams} 克档：工费 ¥${craftFee}/克`,
  })),
  ...zodiacTiers.map((grams, index) => buildPriceRule({
    prefix: RULE_PREFIX.zodiac, category: 'zodiac', grams, craftFee: 60, index,
    name: '生肖金条', remark: `生肖金条 ${grams} 克档：工艺金工费 ¥60/克`,
  })),
  buildPriceRule({
    prefix: RULE_PREFIX.coin, category: 'coin', grams: 2, craftFee: 15,
    name: '金币', remark: '金币 2 克档：工费 ¥15/克',
  }),
  buildPriceRule({
    prefix: RULE_PREFIX.material, category: 'material', grams: 100, craftFee: 0.6,
    name: '金料', remark: '金料对公结算：工费仅为精炼费 ¥0.6/克', version: 'V1.2',
  }),
  buildPriceRule({
    prefix: RULE_PREFIX.material, category: 'material', grams: 1000, craftFee: 0.3,
    name: '金料', remark: '大额金料：工费 ¥0.3/克，待财务复核后启用', status: '停用', version: 'V1.1',
  }),
]
mock.seed('salePremiumRules', salePremiumRules)

/** 每个价格规则归档一条当前生效版本，定价参数保持在顶层 */
const salePremiumRuleVersions = salePremiumRules.map((item) => ({
  ...item,
  id: `${item.id}-${item.version}`,
  ruleId: item.id,
  changeReason: '当前生效版本归档',
  createdAt: item.effectiveAt,
}))
mock.seed('salePremiumRuleVersions', salePremiumRuleVersions)

/* ---------- 交易中心：销售 / 售后 ---------- */

function paginateRows(rows, page = 1, pageSize = 20) {
  const start = (Number(page) - 1) * Number(pageSize)
  return { list: rows.slice(start, start + Number(pageSize)), total: rows.length }
}

/** 树形列表分页：以 group 父行为单位整组翻页，子行随父行同页展示，total 按父行数计 */
function paginateTreeRows(rows, page = 1, pageSize = 10) {
  const groups = []
  rows.forEach((row) => {
    if (row.group || !groups.length) groups.push([])
    groups[groups.length - 1].push(row)
  })
  const start = (Number(page) - 1) * Number(pageSize)
  return { list: groups.slice(start, start + Number(pageSize)).flat(), total: groups.length }
}

const salesStatusSeed = ['待支付', '待支付', '待支付', '待发货', '待发货', '待发货', '待收货', '待收货', '已完成', '已完成', '已完成', '待收货', '已取消', '已取消']
const saleCustomers = [
  ['张晨', '13800006621', '上海市浦东新区世纪大道 100 号'],
  ['李萌', '13900001806', '北京市朝阳区建国路 88 号'],
  ['王磊', '13600007302', '深圳市福田区福华三路 16 号'],
  ['陈晨', '13700004519', '杭州市西湖区文三路 90 号'],
  ['刘洋', '13500009027', '成都市锦江区红星路三段 1 号'],
  ['赵敏', '18800003156', '南京市玄武区中山路 18 号'],
  ['周杰', '18600000473', '苏州市工业园区苏州大道 9 号'],
]
// 每单成交时刻的金价快照：上金所实时价随行就市，销售实时金价 = 上金所价 + 22（与销售实时金价口径一致）
const marketPriceSeed = [586.0, 585.5, 584.8, 585.2, 586.3, 584.5, 583.9, 585.8, 586.5, 584.2, 585.0, 583.5, 584.9, 586.1]
const salesOrders = salesStatusSeed.map((status, index) => {
  const product = products[(index * 3 + 1) % products.length]
  const quantity = index % 5 === 0 ? 2 : 1
  const goodsAmount = roundMoney(product.price * quantity)
  const marketPrice = roundMoney(marketPriceSeed[index % marketPriceSeed.length])
  const salePrice = roundMoney(marketPrice + 22)
  const createdAt = hoursAgo(index * 9 + 3)
  const paid = !['待支付', '已取消'].includes(status)
  const shipped = ['待收货', '已完成'].includes(status)
  const customerIndex = index % saleCustomers.length
  const customer = saleCustomers[customerIndex]
  return {
    id: `SO202611${String(22001 + index)}`,
    memberId: `M${String(customerIndex + 1).padStart(6, '0')}`,
    items: [{ productId: product.id, variantId: product.id, productName: product.name, variantLabel: `${product.grams}克`, grams: product.grams, image: product.image, price: product.price, quantity, marketPrice, salePrice }],
    userName: customer[0], phone: customer[1], receiver: customer[0], address: customer[2],
    goodsAmount, freightAmount: 0, totalAmount: goodsAmount,
    payMethod: ['微信支付', '支付宝', '银行卡', '钱包支付', '云闪付'][index % 5], status,
    aftersaleStatus: [9, 10, 11].includes(index) ? '售后中' : '无',
    createdAt, paidAt: paid ? new Date(new Date(createdAt).getTime() + 10 * 60 * 1000).toISOString() : '',
    logistics: shipped ? { carrier: '顺丰速运', trackingNo: `SF1440${String(66210000 + index)}`, shippedAt: hoursAgo(index * 4 + 1) } : null,
    remark: index % 4 === 0 ? '请使用礼盒包装' : '', internalRemark: index === 4 ? '大客户订单，优先拣货' : '',
    previousStatus: [9, 10, 11].includes(index) ? (index === 11 ? '待收货' : '已完成') : '',
  }
})
// 当日成交：让工作台「今日成交笔数 / 今日销售总额」有当日数据
;[3, 5].forEach((index, offset) => {
  salesOrders[index].createdAt = hoursAgo(offset + 4)
  salesOrders[index].paidAt = hoursAgo(offset + 2)
})
// 追加 10 条历史已支付订单，用于验证报表分页与全量合计（合计应为筛选范围全部数据，而非当前页）
for (let i = 0; i < 10; i++) {
  const idx = salesOrders.length + i
  const product = products[(idx * 2 + 3) % products.length]
  const quantity = i % 3 === 0 ? 2 : 1
  const goodsAmount = roundMoney(product.price * quantity)
  const marketPrice = roundMoney(marketPriceSeed[idx % marketPriceSeed.length])
  const salePrice = roundMoney(marketPrice + 22)
  const createdAt = hoursAgo(240 - i * 18)
  const status = ['已完成', '待收货', '待发货', '已完成'][i % 4]
  const shipped = ['待收货', '已完成'].includes(status)
  const customerIdx = (i + 2) % saleCustomers.length
  const customer = saleCustomers[customerIdx]
  salesOrders.push({
    id: `SO202611${String(22001 + idx)}`,
    memberId: `M${String(customerIdx + 1).padStart(6, '0')}`,
    items: [{ productId: product.id, variantId: product.id, productName: product.name, variantLabel: `${product.grams}克`, grams: product.grams, image: product.image, price: product.price, quantity, marketPrice, salePrice }],
    userName: customer[0], phone: customer[1], receiver: customer[0], address: customer[2],
    goodsAmount, freightAmount: 0, totalAmount: goodsAmount,
    payMethod: ['微信支付', '支付宝', '银行卡', '钱包支付', '云闪付'][i % 5], status,
    aftersaleStatus: '无',
    createdAt, paidAt: new Date(new Date(createdAt).getTime() + 10 * 60 * 1000).toISOString(),
    logistics: shipped ? { carrier: '顺丰速运', trackingNo: `SF1440${String(66210000 + idx)}`, shippedAt: hoursAgo(240 - i * 18 - 20) } : null,
    remark: '', internalRemark: '', previousStatus: '',
  })
}
/* 锁占示例订单：SO20261216001 已通过销售出库 20 克金条 11 件，50 克金条 2 件仍锁定待发货 */
{
  const lockedProduct = products.find((item) => item.id === skuOf('zodiac-bar-50g'))
  if (lockedProduct) {
    const quantity = 2
    const goodsAmount = roundMoney(lockedProduct.price * quantity)
    salesOrders.push({
      id: 'SO20261216001',
      memberId: 'M000003',
      items: [{ productId: lockedProduct.id, variantId: lockedProduct.id, productName: lockedProduct.name, variantLabel: `${lockedProduct.grams}克`, grams: lockedProduct.grams, image: lockedProduct.image, price: lockedProduct.price, quantity, marketPrice: roundMoney(lockedProduct.price - 22), salePrice: lockedProduct.price }],
      userName: '王磊', phone: '13600007302', receiver: '王磊', address: '深圳市福田区福华三路 16 号',
      goodsAmount, freightAmount: 0, totalAmount: goodsAmount,
      payMethod: '银行卡', status: '待发货',
      aftersaleStatus: '无',
      createdAt: hoursAgo(30), paidAt: hoursAgo(29),
      logistics: null,
      remark: '贺岁金条企业年礼，礼盒包装', internalRemark: '部分商品已出库，剩余 2 件 50 克锁定待发货',
      previousStatus: '',
    })
  }
}
/* 演示订单：SO20261217001 未支付，展示"模拟支付·锁库存"按钮 */
{
  const product = products.find((item) => item.id === skuOf('coin-invest'))
  if (product) {
    const quantity = 2
    const goodsAmount = roundMoney(product.price * quantity)
    salesOrders.push({
      id: 'SO20261217001',
      memberId: 'M000007',
      items: [{ productId: product.id, variantId: product.id, productName: product.name, variantLabel: `${product.grams}克`, grams: product.grams, image: product.image, price: product.price, quantity, marketPrice: roundMoney(product.price - 18), salePrice: product.price }],
      userName: '李萌', phone: '13500004287', receiver: '李萌', address: '深圳市南山区后海大道 88 号',
      goodsAmount, freightAmount: 0, totalAmount: goodsAmount,
      payMethod: '微信支付', status: '待支付',
      aftersaleStatus: '无',
      createdAt: hoursAgo(2), paidAt: null,
      logistics: null,
      remark: '金币送父母', internalRemark: '',
      previousStatus: '',
    })
  }
}
mock.seed('salesOrders', salesOrders)

/* ---------- 销售订单：支付流水（同一订单可多次发起支付，每次发起产生一条记录） ---------- */
const payChannels = ['微信支付', '支付宝', '银行卡', '钱包支付', '云闪付']
const payFailReasons = ['支付超时未完成', '用户主动取消支付', '银行卡余额不足', '银行系统繁忙，请稍后重试']

const salePayments = salesOrders.flatMap((order, orderIndex) => {
  const base = new Date(order.createdAt).getTime()
  const minutesLater = (minutes) => new Date(base + minutes * 60 * 1000).toISOString()
  const rows = []
  const push = (seq, payChannel, status, requestedAt, finishedAt, reason) => {
    rows.push({
      id: `PY${order.id.slice(2)}${String(seq).padStart(2, '0')}`,
      orderId: order.id,
      payChannel,
      amount: order.totalAmount,
      status,
      tradeNo: status === '支付成功' ? `42${order.id.slice(-8)}${String(seq).padStart(2, '0')}` : '',
      requestedAt,
      finishedAt,
      reason,
    })
  }
  const retryChannel = payChannels[(orderIndex + 1) % payChannels.length]
  const failReason = payFailReasons[orderIndex % payFailReasons.length]
  if (order.status === '已取消') {
    push(1, retryChannel, '支付失败', minutesLater(1), minutesLater(11), failReason)
    push(2, order.payMethod, '已关闭', minutesLater(20), minutesLater(21), '订单超时未付款，支付已关闭')
    return rows
  }
  if (!order.paidAt) {
    push(1, retryChannel, '支付失败', minutesLater(1), minutesLater(11), failReason)
    push(2, order.payMethod, '支付中', minutesLater(15), '', '等待用户在收银台完成付款')
    return rows
  }
  const paidAt = new Date(order.paidAt).getTime()
  const retried = orderIndex % 3 === 0
  if (retried) {
    push(1, retryChannel, '支付失败', new Date(paidAt - 9 * 60 * 1000).toISOString(), new Date(paidAt - 4 * 60 * 1000).toISOString(), failReason)
  }
  push(retried ? 2 : 1, order.payMethod, '支付成功', new Date(paidAt - 3 * 60 * 1000).toISOString(), order.paidAt, '付款成功，资金已进入平台账户')
  return rows
})
mock.seed('salePayments', salePayments)

const afterSaleSeed = [
  { orderIndex: 9, type: '仅退款', status: '待审核', reason: '商品价格问题', description: '下单后发现同款价格调整，申请退还差额。' },
  { orderIndex: 10, type: '退货退款', status: '待审核', reason: '商品与描述不符', description: '收到商品后认为包装与预期不符，申请退货退款。' },
  { orderIndex: 11, type: '仅退款', status: '处理中', method: '仅退款', result: '同意', reason: '物流异常', description: '物流长时间未更新，平台已同意退款申请，等待财务处理。' },
  { orderIndex: 8, type: '退货退款', status: '已完成', method: '退货退款', result: '同意', reason: '商品破损', description: '历史售后已完成，退货商品已验收。' },
  { orderIndex: 6, type: '仅退款', status: '已完成', method: '拒绝', result: '拒绝', reason: '重复申请', description: '同一订单存在重复售后申请。' },
  { orderIndex: 7, type: '退货退款', status: '已完成', method: '拒绝', result: '拒绝', reason: '凭证不足', description: '未提供有效商品照片或检测凭证。' },
  { orderIndex: 5, type: '仅退款', status: '已撤销', reason: '其他', description: '用户主动撤回售后申请，未进入审核。' },
]
const afterSales = afterSaleSeed.map((item, index) => {
  const order = salesOrders[item.orderIndex]
  const appliedAt = hoursAgo(index * 13 + 6)
  return {
    id: `AS202611${String(22001 + index)}`, orderId: order.id, userName: order.userName, phone: order.phone,
    type: item.type, reason: item.reason, description: item.description,
    applyAmount: index === 0 ? 100 : order.totalAmount, status: item.status,
    method: item.method || '', result: item.result || '', appliedAt,
    evidences: [`售后凭证_${index + 1}.jpg`, index % 2 === 0 ? '沟通记录.png' : '商品细节.jpg'],
    previousOrderStatus: order.previousStatus || order.status,
    reviewRemark: item.result === '拒绝' ? '现有凭证不足以支持本次售后申请' : item.status === '处理中' ? '资料核验通过，同意进入后续处理' : item.status === '已完成' ? '售后事项已处理完成' : '',
    reviewedAt: ['处理中', '已完成'].includes(item.status) ? hoursAgo(index * 5 + 2) : '',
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

/* ---------- 客服工单：咨询 / 投诉 / 取消申请 ---------- */

const TICKET_SEED = [
  { type: '咨询', category: '价格', status: '待回复', content: '今天的金价什么时候更新？下单后价格还会变吗？' },
  { type: '咨询', category: '物流', status: '待回复', content: '订单显示已发货，但物流两天没有更新，麻烦帮忙查一下。' },
  { type: '咨询', category: '支付', status: '处理中', content: '支付时提示失败，但银行卡已经扣款，需要确认是否到账。' },
  { type: '咨询', category: '提货', status: '处理中', content: '企业订单提货码在哪里查看，可以委托同事到场提货吗？' },
  { type: '投诉', category: '售后服务', status: '待升级', priority: '紧急', content: '售后申请提交三天仍未处理，要求给出明确处理时间。' },
  { type: '投诉', category: '商品', status: '待回复', priority: '紧急', content: '收到的金条包装破损，要求更换或退款。' },
  { type: '投诉', category: '物流', status: '处理中', content: '快递未经联系直接放门口，未完成本人签收。' },
  { type: '取消申请', category: '订单', status: '待回复', priority: '紧急', content: '订单还未发货，临时出差无法收货，申请取消订单。' },
  { type: '取消申请', category: '订单', status: '处理中', content: '重复下单，希望取消第二笔订单并原路退回。' },
  { type: '取消申请', category: '订单', status: '已完成', content: '下单地址填写错误，申请取消后重新下单。' },
  { type: '咨询', category: '价格', status: '已完成', content: '企业客户购买是否有额外优惠，结算价如何确定？' },
  { type: '投诉', category: '售后服务', status: '已完成', content: '退款到账时间超过承诺周期，要求核实进度。' },
]
const supportTickets = TICKET_SEED.map((item, index) => {
  const order = salesOrders[index % salesOrders.length]
  return {
    id: `CS202611${String(22001 + index)}`,
    type: item.type,
    category: item.category,
    source: ['在线客服', '电话', '微信'][index % 3],
    customer: order.userName,
    phone: order.phone,
    orderId: index % 5 === 0 ? 'EO20261122001' : order.id,
    content: item.content,
    status: item.status,
    priority: item.priority || '普通',
    assignee: '客服服务 何峰',
    replyCount: item.status === '待回复' ? 0 : 2,
    createdAt: hoursAgo(index * 7 + 1),
    updatedAt: hoursAgo(index * 6 + 1),
  }
})
mock.seed('supportTickets', supportTickets)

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

const MEMBER_REAL_NAME_STATUSES = ['未认证', '认证中', '已认证']
const MEMBER_ACCOUNT_STATUS_NAMES = { normal: '正常', frozen: '冻结', cancelled: '注销' }
const memberNames = [
  '张晨', '李萌', '王磊', '陈晨', '刘洋', '赵敏', '周杰',
  '孙悦', '吴迪', '郑凯', '冯雪', '褚亮', '卫宁', '蒋欣',
  '沈涛', '韩梅', '杨帆', '朱军', '秦川', '尤静', '许明',
  '何芳', '吕伟', '施雨', '孔杰', '曹颖', '严华', '安然',
]
const linkedMemberPhones = ['13800006621', '13900001806', '13600007302', '13700004519', '13500009027', '18800003156', '18600000473']
const memberVerifyKindSeed = ['pending', 'pending', 'pending', 'pending', 'unverified', 'verified', 'verified', 'pending', 'unverified', 'verified', 'pending', 'unverified', 'verified', 'verified', 'unverified', 'verified', 'pending', 'verified', 'verified', 'unverified', 'verified']
const memberRegions = ['上海市 上海市 浦东新区', '北京市 北京市 朝阳区', '广东省 深圳市 福田区', '浙江省 杭州市 西湖区', '四川省 成都市 锦江区', '江苏省 南京市 玄武区', '江苏省 苏州市 工业园区']
const memberAddressDetails = ['世纪大道 100 号 3 栋 1201 室', '建国路 88 号 SOHO 现代城 A 座 1806 室', '福华三路 16 号中心商务大厦 2503 室', '文三路 90 号东部软件园 6 号楼 902 室', '红星路三段 1 号国际金融中心 2 座 1508 室', '中山路 18 号新街口大厦 1 单元 1102 室', '苏州大道 9 号工业园区星海国际 3 栋 706 室']
function memberVerifyKind(index) {
  return index < linkedMemberPhones.length ? 'verified' : memberVerifyKindSeed[index - linkedMemberPhones.length]
}
const memberIdentityImages = {
  idFront: '/images/members/id-front.jpg',
  idBack: '/images/members/id-back.jpg',
  license: '/images/members/license.jpg',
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
    address: { id: `ADDR${String(index + 1).padStart(4, '0')}`, name, phone, region: memberRegions[index % memberRegions.length], detail: memberAddressDetails[index % memberAddressDetails.length] },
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
      status: '已通过',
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
      status: '初审中',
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
      remark: '运营初审中，等待核验企业资料与法人信息',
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

/* 会员标签：标签库 + 会员标签关联，用于分群筛选与提醒触达 */
const memberTags = [
  { id: 'TAG-01', name: '高意向客户', color: 'orange', description: '近 30 天多次咨询或加购未下单', status: '启用', createdAt: daysAgo(60) },
  { id: 'TAG-02', name: '企业采购', color: 'blue', description: '企业会员中发生过对公采购的客户', status: '启用', createdAt: daysAgo(58) },
  { id: 'TAG-03', name: '已复购', color: 'green', description: '累计完成 2 笔及以上有效订单', status: '启用', createdAt: daysAgo(45) },
  { id: 'TAG-04', name: '待激活', color: 'gray', description: '注册超过 7 天但无任何订单', status: '启用', createdAt: daysAgo(40) },
  { id: 'TAG-05', name: '风控关注', color: 'red', description: '存在异常登录或退款争议记录', status: '启用', createdAt: daysAgo(30) },
  { id: 'TAG-06', name: '金价敏感', color: 'blue', description: '订阅过金价提醒或频繁查看行情', status: '启用', createdAt: daysAgo(20) },
]
mock.seed('memberTags', memberTags)

const memberTagPresets = [
  ['TAG-01', 'TAG-03'],
  ['TAG-02'],
  ['TAG-06'],
  [],
  ['TAG-04'],
  ['TAG-01', 'TAG-06'],
  ['TAG-05'],
  ['TAG-02', 'TAG-03'],
]

const members = [...individualMembers, ...enterpriseMembers].map((member, index) => ({
  ...member,
  tagIds: [...memberTagPresets[index % memberTagPresets.length]],
}))
// 当日新增会员：供运营工作台「今日新增用户」及客户列表展示
const todaySignupMembers = [['周子墨', 2], ['何嘉宁', 5], ['林雨桐', 9]].map(([name, hours], index) => {
  const phone = String(13920000001 + index)
  return {
    id: `M${String(8001 + index).padStart(6, '0')}`,
    name,
    nickname: `黄金用户${phone.slice(-4)}`,
    phone,
    customerType: 'individual',
    registeredAt: hoursAgo(hours),
    loginAt: hoursAgo(hours),
    accountStatus: 'normal',
    address: { id: `ADDR80${String(index + 1).padStart(2, '0')}`, name, phone, region: memberRegions[index % memberRegions.length], detail: memberAddressDetails[index % memberAddressDetails.length] },
    tagIds: ['TAG-04'],
  }
})
members.push(...todaySignupMembers)
mock.seed('members', members)

const memberVerifyRecords = individualMembers.filter((member, index) => memberVerifyKind(index) !== 'unverified').map((member) => {
  const index = Number(member.id.slice(1)) - 1
  const kind = memberVerifyKind(index)
  const verified = kind === 'verified'
  const submittedAt = verified
    ? new Date(new Date(member.realNameAuth.verifiedAt).getTime() - 10 * 60 * 1000).toISOString()
    : hoursAgo(index * 3 + 5)
  return {
    id: `RV${String(index + 1).padStart(6, '0')}`,
    memberId: member.id,
    phone: member.phone,
    name: member.name,
    idNo: `11010119900101${String(1000 + index)}`,
    status: verified ? '已认证' : '认证中',
    faceStatus: verified ? '已通过' : '待核验',
    eSignStatus: verified ? '已开通' : '未开通',
    submittedAt,
    verifiedAt: verified ? member.realNameAuth.verifiedAt : '',
  }
})
// 当日认证通过：与当日新增会员对应，供工作台「今日新认证用户」展示
todaySignupMembers.slice(0, 2).forEach((member, index) => {
  memberVerifyRecords.unshift({
    id: `RV9000${index + 1}`,
    memberId: member.id,
    phone: member.phone,
    name: member.name,
    idNo: `11010119900101${String(8800 + index)}`,
    status: '已认证',
    faceStatus: '已通过',
    eSignStatus: '已开通',
    submittedAt: hoursAgo(6 + index * 3),
    verifiedAt: hoursAgo(3 + index * 2),
  })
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

function getMemberRealNameStatus(member, verifyRecords = []) {
  if (member?.customerType === 'enterprise') {
    const status = member.enterpriseKyc?.status
    if (status === '已通过' || status === '已认证') return '已认证'
    if (['草稿', '待初审', '初审中', '待打款验证'].includes(status)) return '认证中'
    return '未认证'
  }
  if (member?.realNameAuth?.verifiedAt) return '已认证'
  const latest = verifyRecords
    .filter((record) => record.memberId === member?.id)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0]
  if (latest?.status === '认证中') return '认证中'
  if (latest?.status === '已认证') return '已认证'
  return '未认证'
}
function isCountedSaleOrder(order) {
  return !['待支付', '已取消'].includes(order.status)
}
/** 会员等级：认证通过后按累计买入（企业为累计采购）金额取达标的最高启用等级，未认证或未达门槛返回 null */
function resolveMemberLevel(member, realNameStatus, totalAmount) {
  if (realNameStatus !== '已认证') return null
  const group = member.customerType === 'enterprise' ? 'enterprise' : 'individual'
  const level = memberLevels
    .filter((item) => item.group === group && item.status === '启用' && Number(item.threshold) <= Number(totalAmount || 0))
    .sort((a, b) => b.sort - a.sort)[0]
  if (!level) return null
  return {
    code: level.code,
    name: level.name,
    label: `${level.code} ${level.name}`,
    singleLimit: level.singleLimit,
    dailyLimit: level.dailyLimit,
    monthlyLimit: level.monthlyLimit,
  }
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
  const realNameStatus = getMemberRealNameStatus(member, verifyRecords)
  const totalSalesAmount = roundMoney(countedSales.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0))
  const totalGrams = roundMoney(countedSales.reduce((sum, order) => sum + (order.items || []).reduce((itemSum, item) => itemSum + Number(item.grams || 0) * Number(item.quantity || 0), 0), 0))
  return {
    ...member,
    realNameStatus,
    totalSalesOrders: countedSales.length,
    totalSalesAmount,
    totalGrams,
    monthSalesAmount: roundMoney(monthSales.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0)),
    memberLevel: resolveMemberLevel(member, realNameStatus, totalSalesAmount),
    latestVerifyRecord,
  }
}
/**
 * 销售订单日志：按订单当前状态还原完整流转轨迹
 * 创建 → 支付成功 → 订单发货 → 确认收货（已取消订单止于取消，售后订单追加发起售后）
 */
function buildSalesOrderLogs(order) {
  const afterSale = afterSales.find((item) => item.orderId === order.id)
  const hoursLater = (base, hours) => new Date(new Date(base).getTime() + hours * 60 * 60 * 1000).toISOString()
  const logs = []
  const push = (createdAt, action, beforeStatus, afterStatus, reason, operator) => {
    logs.push({ id: `TL-S-${order.id}-${logs.length}`, bizType: '销售订单', bizId: order.id, action, beforeStatus, afterStatus, reason, operator, createdAt })
  }
  push(order.createdAt, '订单创建', '-', '待支付', '用户端提交订单，等待付款', '用户')
  if (order.status === '已取消') {
    push(hoursLater(order.createdAt, 0.5), '订单取消', '待支付', '已取消', '超时未付款，系统自动取消订单', '系统')
    return logs
  }
  if (!order.paidAt) return logs
  push(order.paidAt, '支付成功', '待支付', '待发货', `${order.payMethod}付款成功，实付 ¥${Number(order.totalAmount).toFixed(2)}`, '系统')
  if (order.logistics?.shippedAt) {
    push(order.logistics.shippedAt, '订单发货', '待发货', '待收货', `${order.logistics.carrier} ${order.logistics.trackingNo} 已出库，等待收货`, '仓库管理员')
  }
  if (order.status === '已完成' && order.logistics?.shippedAt) {
    push(hoursLater(order.logistics.shippedAt, 3), '确认收货', '待收货', '已完成', '用户确认收货，订单交易完成', '用户')
  }
  if (order.aftersaleStatus && order.aftersaleStatus !== '无') {
    const base = order.logistics?.shippedAt || order.createdAt
    push(hoursLater(base, 5), '发起售后', order.status, '售后中', afterSale ? `${afterSale.type}：${afterSale.reason}` : '用户提交售后申请', '用户')
  }
  return logs
}

const tradeLogs = [
  ...salesOrders.flatMap(buildSalesOrderLogs),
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
      '管理端按权限分级展示会员手机号与证件信息，访问行为全程留痕。',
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
      '平台通过证件信息识别、人脸核验与电子签署完成个人实名认证，全程自动完成。',
      '二、核验未通过',
      '资料校验不通过时页面即时提示并停留当前页面，用户可修改后重新提交；人脸核验失败可重新尝试，不设人工审核。',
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
      { id: 1, label: '待支付', value: 'pending_pay', sort: 1, status: '启用', remark: '' },
      { id: 2, label: '待发货', value: 'pending_ship', sort: 2, status: '启用', remark: '' },
      { id: 3, label: '待收货', value: 'pending_receive', sort: 3, status: '启用', remark: '' },
      { id: 4, label: '已完成', value: 'completed', sort: 4, status: '启用', remark: '' },
      { id: 5, label: '售后中', value: 'aftersale', sort: 5, status: '启用', remark: '' },
      { id: 6, label: '已取消', value: 'cancelled', sort: 6, status: '启用', remark: '' },
    ],
  },
  {
    id: 'DICT004',
    name: '可售克重',
    code: 'dict.weight',
    status: '启用',
    remark: '商品规格可选克重（单位：克）',
    updatedBy: '系统管理员',
    updatedAt: daysAgo(4),
    items: [1, 2, 5, 10, 20, 30, 50, 100, 200, 500, 1000].map((grams, index) => ({
      id: index + 1,
      label: `${grams} 克`,
      value: String(grams),
      sort: index + 1,
      status: '启用',
      remark: '',
    })),
  },
  {
    id: 'DICT005',
    name: '支付方式',
    code: 'dict.pay_method',
    status: '启用',
    remark: '销售订单可用支付方式',
    updatedBy: '财务结算 李静',
    updatedAt: daysAgo(26),
    items: [
      { id: 1, label: '微信支付', value: 'wechat', sort: 1, status: '启用', remark: '' },
      { id: 2, label: '支付宝', value: 'alipay', sort: 2, status: '启用', remark: '' },
      { id: 3, label: '银行卡', value: 'bank_card', sort: 3, status: '启用', remark: '' },
      { id: 4, label: '钱包支付', value: 'ewallet', sort: 4, status: '启用', remark: '平台钱包余额支付' },
      { id: 5, label: '云闪付', value: 'unionpay', sort: 5, status: '启用', remark: '' },
      { id: 6, label: '线下汇款', value: 'offline', sort: 6, status: '停用', remark: '仅大额订单人工开通' },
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
  { id: 'NT001', title: '双十一黄金专场活动开始提醒', type: '活动公告', channel: '小程序订阅消息', audience: '全部会员', status: '已发送', content: '双十一黄金专场已开启，投资金条与生肖金条限时优惠，活动规则详见活动页。', sentAt: daysAgo(3), plannedAt: '', reachCount: 12840, readCount: 8962, failCount: 36, failReason: '部分用户关闭订阅消息', resent: false, createdBy: '平台运营 林晓', updatedAt: daysAgo(3) },
  { id: 'NT002', title: '金价波动风险提示', type: '风控提醒', channel: '站内信', audience: '已实名会员', status: '已发送', content: '近期黄金价格波动较大，请理性判断交易时机，下单前确认价格与额度。', sentAt: daysAgo(5), plannedAt: '', reachCount: 9210, readCount: 7315, failCount: 0, failReason: '', resent: false, createdBy: '风控合规 赵磊', updatedAt: daysAgo(5) },
  { id: 'NT005', title: '会员实名认证结果通知', type: '系统通知', channel: '站内信', audience: '指定会员', status: '已发送', content: '您的实名认证已完成，可前往会员中心查看认证结果。', sentAt: daysAgo(4), plannedAt: '', reachCount: 64, readCount: 57, failCount: 0, failReason: '', resent: false, createdBy: '系统', updatedAt: daysAgo(4) },
  { id: 'NT006', title: '平台系统维护公告', type: '系统通知', channel: '站内信', audience: '全部会员', status: '定时发送', content: '平台将于本周日 02:00-04:00 进行系统维护，期间用户端部分功能暂停使用。', sentAt: '', plannedAt: hoursAgo(-20), reachCount: 0, readCount: 0, failCount: 0, failReason: '', resent: false, createdBy: '技术保障 蒋婷', updatedAt: daysAgo(1) },
  { id: 'NT007', title: '春节放假与发货安排', type: '活动公告', channel: '站内信', audience: '全部会员', status: '定时发送', content: '春节期间发货时间将有所调整，具体安排请查看公告详情。', sentAt: '', plannedAt: hoursAgo(-72), reachCount: 0, readCount: 0, createdBy: '平台运营 林晓', updatedAt: daysAgo(2) },
  { id: 'NT010', title: '双十二活动预热', type: '活动公告', channel: '小程序订阅消息', audience: '全部会员', status: '草稿', content: '双十二活动即将开启，敬请关注后续推送。', sentAt: '', plannedAt: '', reachCount: 0, readCount: 0, createdBy: '平台运营 林晓', updatedAt: daysAgo(8) },
  { id: 'NT011', title: '异常登录安全提醒', type: '风控提醒', channel: '短信', audience: '指定会员', status: '已撤回', content: '检测到您的账号存在异常登录，请及时修改密码并联系客服。', sentAt: daysAgo(7), plannedAt: '', reachCount: 42, readCount: 0, createdBy: '风控合规 赵磊', updatedAt: daysAgo(7) },
  { id: 'NT012', title: '会员积分即将到期提醒', type: '系统通知', channel: '站内信', audience: '全部会员', status: '已发送', content: '您有积分将于月底到期，请及时前往积分商城使用。', sentAt: daysAgo(12), plannedAt: '', reachCount: 11025, readCount: 8420, createdBy: '平台运营 林晓', updatedAt: daysAgo(12) },
]
mock.seed('notices', notices)

/* ---------- 站内消息：平台推送给平台员工的站内消息 ---------- */

const siteMessages = [
  {
    id: 'SM20261216001',
    type: '金价提醒',
    category: 'todo',
    title: '金价涨破 790 元/克，请复核商品售价',
    content: '当前实时金价已到达 790.20 元/克，触发规则「金价涨破 790 元提醒运营复核售价」。请及时复核商品销售定价，避免售价与行情偏离。',
    source: '提醒规则 · 金价涨破 790 元提醒运营复核售价',
    targetRoles: ['运营', '财务'],
    relatedPage: 'price-rule-list',
    relatedLabel: '去销售定价复核',
    status: '未读',
    createdAt: hoursAgo(1),
    readAt: '',
  },
  {
    id: 'SM20261216002',
    type: '金价提醒',
    category: 'todo',
    title: '金价跌破 740 元/克，请关注客户咨询',
    content: '当前实时金价已回落至 739.60 元/克，触发规则「金价跌破 740 元提醒客服与运营」。请留意客户咨询与下单情况，必要时同步调整售价。',
    source: '提醒规则 · 金价跌破 740 元提醒客服与运营',
    targetRoles: ['运营', '客服'],
    relatedPage: 'market-quote',
    relatedLabel: '查看市场行情',
    status: '未读',
    createdAt: hoursAgo(3),
    readAt: '',
  },
  {
    id: 'SM20261216003',
    type: '金价提醒',
    category: 'todo',
    title: '单日涨幅超过 1%，请留意售价与风控策略',
    content: '实时金价较昨日收盘上涨 1.08%，触发规则「单日涨跌幅超 1% 通知运营与全部客户」，已同步推送给订阅客户。',
    source: '提醒规则 · 单日涨跌幅超 1% 通知运营与全部客户',
    targetRoles: ['运营'],
    relatedPage: 'price-alert-rule',
    relatedLabel: '查看提醒规则',
    status: '已读',
    createdAt: hoursAgo(8),
    readAt: hoursAgo(7),
  },
  {
    id: 'SM20261216004',
    type: '业务待办',
    category: 'todo',
    title: '有 1 笔对账批次超过 24 小时未处理',
    content: '有 1 笔销售对账批次已超过 24 小时仍处于「待对账」状态，请尽快完成对账处理。',
    source: '业务待办 · 对账超时提醒',
    targetRoles: ['财务'],
    relatedPage: 'reconcile-pending',
    relatedLabel: '前往对账处理',
    status: '未读',
    createdAt: hoursAgo(2),
    readAt: '',
  },
  {
    id: 'SM20261216005',
    type: '业务待办',
    category: 'todo',
    title: '新到 2 笔提现申请待审核',
    content: '有 2 笔新的客户提现申请等待财务审核，请前往提现订单处理。',
    source: '业务待办 · 客户资金',
    targetRoles: ['财务'],
    relatedPage: 'withdraw-order-list',
    relatedLabel: '查看提现订单',
    status: '未读',
    createdAt: hoursAgo(5),
    readAt: '',
  },
  {
    id: 'SM20261216006',
    type: '业务待办',
    category: 'todo',
    title: '有 1 笔订单已付款超过 24 小时未发货',
    content: '有 1 笔订单已付款超过 24 小时仍处于「待发货」状态，请仓库尽快备货并安排发货。',
    source: '业务待办 · 发货超时提醒',
    targetRoles: ['运营', '仓库专员'],
    relatedPage: 'delivery-pending',
    relatedLabel: '前往待发货订单',
    status: '未读',
    createdAt: hoursAgo(4),
    readAt: '',
  },
  {
    id: 'SM20261216007',
    type: '业务待办',
    category: 'todo',
    title: '有 1 笔企业订单预约今日到店提货',
    content: '客户预约今日到店提货，请门店业务员提前核对提货码并做好核销准备。',
    source: '业务待办 · 提货提醒',
    targetRoles: ['门店业务员'],
    relatedPage: 'enterprise-verify-record',
    relatedLabel: '前往门店核销',
    status: '未读',
    createdAt: hoursAgo(6),
    readAt: '',
  },
  {
    id: 'SM20261216008',
    type: '业务待办',
    category: 'todo',
    title: '有 3 笔发票即将超过开票时限',
    content: '有 3 笔发票申请已临近开票时限，请及时上传发票并更新开票状态。',
    source: '业务待办 · 开票提醒',
    targetRoles: ['财务'],
    relatedPage: 'invoice-list',
    relatedLabel: '查看发票管理',
    status: '已读',
    createdAt: hoursAgo(26),
    readAt: hoursAgo(25),
  },
  {
    id: 'SM20261216009',
    type: '业务待办',
    category: 'todo',
    title: '新到 3 位个人客户认证申请待初审',
    content: '有 3 位新的个人客户提交了实名认证申请，请及时完成初审。',
    source: '业务待办 · 客户认证',
    targetRoles: ['运营', '客服'],
    relatedPage: 'member-verify',
    relatedLabel: '查看客户认证',
    status: '已读',
    createdAt: hoursAgo(30),
    readAt: hoursAgo(29),
  },
  {
    id: 'SM20261216010',
    type: '风控预警',
    category: 'todo',
    title: '风险订单待处理提醒：大额付款需复核',
    content: '系统监测到 1 笔大额付款订单命中「大额付款审核」规则，请风控专员尽快复核处理。',
    source: '风控规则 · 大额付款审核',
    targetRoles: ['风控', '运营'],
    relatedPage: 'risk-order',
    relatedLabel: '前往风险订单',
    status: '未读',
    createdAt: hoursAgo(1.5),
    readAt: '',
  },
  {
    id: 'SM20261216011',
    type: '风控预警',
    category: 'todo',
    title: '监测到 1 笔支付异常订单',
    content: '订单支付结果与渠道回执不一致，已标记为异常订单，请前往核对处理。',
    source: '风控规则 · 支付异常监测',
    targetRoles: ['风控'],
    relatedPage: 'abnormal-order-list',
    relatedLabel: '查看异常订单',
    status: '已读',
    createdAt: hoursAgo(12),
    readAt: hoursAgo(10),
  },
  {
    id: 'SM20261216012',
    type: '系统公告',
    category: 'notice',
    title: '平台将于本周日 02:00-04:00 进行系统维护',
    content: '平台将于本周日 02:00-04:00 进行系统升级维护，期间管理端与用户端部分功能将暂停使用，请提前做好安排。',
    source: '平台公告',
    targetRoles: ['全体'],
    relatedPage: '',
    relatedLabel: '',
    status: '未读',
    createdAt: hoursAgo(10),
    readAt: '',
  },
  {
    id: 'SM20261216013',
    type: '系统公告',
    category: 'notice',
    title: '新版成本管理功能已上线',
    content: '成本管理已支持按商品分类配置成本参数与成本方案，销售定价可选择「成本加成」方式，欢迎使用。',
    source: '平台公告',
    targetRoles: ['全体'],
    relatedPage: '',
    relatedLabel: '',
    status: '已读',
    createdAt: hoursAgo(48),
    readAt: hoursAgo(47),
  },
  {
    id: 'SM20261216014',
    type: '系统公告',
    category: 'notice',
    title: '关于金价提醒推送方式调整的说明',
    content: '提醒规则中平台员工推送方式已支持「站内信」，命中规则后的提醒将同步出现在站内消息中。',
    source: '平台公告',
    targetRoles: ['全体'],
    relatedPage: '',
    relatedLabel: '',
    status: '已读',
    createdAt: hoursAgo(72),
    readAt: hoursAgo(70),
  },
  {
    id: 'SM20261217001',
    type: '业务待办',
    category: 'todo',
    title: '商品审批待审核：丁未羊年金片 · 贺岁版',
    content: '运营专员提交了商品「丁未羊年金片 · 贺岁版」的编辑申请，请核对变更内容并完成风控内容审核。',
    source: '审批中心 · 商品审批',
    targetRoles: ['风控'],
    relatedPage: 'approval-center',
    relatedLabel: '去审批',
    relatedQuery: { tab: 'pending', approvalId: 'AP20261217001' },
    status: '未读',
    createdAt: hoursAgo(1.2),
    readAt: '',
  },
  {
    id: 'SM20261217002',
    type: '业务待办',
    category: 'todo',
    title: '商品审批被驳回：足金转运珠',
    content: '您提交的商品「足金转运珠」审批被驳回。审核意见：商品主图与详情描述不一致，请补充实拍图后重新提交。',
    source: '审批中心 · 商品审批',
    targetRoles: ['运营'],
    relatedPage: 'approval-center',
    relatedLabel: '查看并修改',
    relatedQuery: { tab: 'mine', approvalId: 'AP20261216002' },
    status: '未读',
    createdAt: hoursAgo(25),
    readAt: '',
  },
]
mock.seed('siteMessages', siteMessages)

/* ---------- 审批中心：商品审批样板数据 ---------- */

const approvalSeed = []
const productChain = () => [{ key: 'risk', name: '风控内容审核', role: 'risk', roleLabel: '风控', status: '待处理', handlerRole: '', handlerName: '', handledAt: '', opinion: '' }]
const approvalBase = {
  type: 'product-upsert',
  typeName: '商品新建/编辑上架',
  bizType: 'product',
  version: 1,
}

{
  const zodiacProduct = products.find((item) => item.id === skuOf('zodiac-sheet'))
  const zodiacBefore = { ...zodiacProduct }
  const zodiacAfter = { ...zodiacProduct, name: '丁未羊年金片 · 贺岁版', price: 738, stock: 30, updatedAt: hoursAgo(1.2) }
  approvalSeed.push({
    ...approvalBase,
    id: 'AP20261217001',
    action: 'edit',
    bizId: 'zodiac-sheet',
    bizName: '丁未羊年金片 · 贺岁版',
    submitterRole: 'operations',
    submitterName: '运营专员',
    submitterDept: '平台运营部',
    submittedAt: hoursAgo(1.2),
    status: '待审批',
    currentNode: 0,
    chain: productChain(),
    lastOpinion: '',
    snapshot: {
      before: { product: zodiacBefore },
      after: { product: zodiacAfter },
    },
    updatedAt: hoursAgo(1.2),
  })
}

{
  const giftProduct = {
    id: 'bar-gift',
    name: '足金金条 AU9999 礼盒款',
    category: 'bar-invest',
    subCategory: 'bar-invest',
    audience: 'all',
    intro: '<h3>礼盒款投资金条</h3><p>配套礼盒包装，适合节日礼赠与长期收藏。</p>',
    scenes: '<h3>适用场景</h3><p>节日礼赠、企业答谢。</p>',
    priceDesc: '<h3>价格说明</h3><p>售价按实时金价与关联销售定价规则计算。</p>',
    image: productImages.bar,
    gallery: [productImages.bar],
    status: '未上架',
    grams: 20,
    price: 12980,
    threshold: 5,
    ruleId: 'SPR-BAR-01',
    sold: 0,
    createdAt: hoursAgo(2.4),
    updatedAt: hoursAgo(2.4),
  }
  approvalSeed.push({
    ...approvalBase,
    id: 'AP20261217002',
    action: 'create',
    bizId: 'bar-gift',
    bizName: '足金金条 AU9999 礼盒款',
    submitterRole: 'operations',
    submitterName: '运营专员',
    submitterDept: '平台运营部',
    submittedAt: hoursAgo(2.4),
    status: '待审批',
    currentNode: 0,
    chain: productChain(),
    lastOpinion: '',
    snapshot: {
      before: null,
      after: { product: giftProduct },
    },
    updatedAt: hoursAgo(2.4),
  })
}

{
  const beanProduct = products.find((item) => item.id === skuOf('bean'))
  const beanBefore = { ...beanProduct, status: '未上架', updatedAt: hoursAgo(30) }
  const beanAfter = { ...beanProduct, status: '已上架', updatedAt: hoursAgo(29) }
  approvalSeed.push({
    ...approvalBase,
    id: 'AP20261216001',
    action: 'shelf',
    bizId: 'bean',
    bizName: '足金金豆',
    submitterRole: 'operations',
    submitterName: '运营专员',
    submitterDept: '平台运营部',
    submittedAt: hoursAgo(30),
    status: '已通过',
    currentNode: 0,
    chain: [{ key: 'risk', name: '风控内容审核', role: 'risk', roleLabel: '风控', status: '已通过', handlerRole: 'risk', handlerName: '风控专员', handledAt: hoursAgo(29), opinion: '资料齐全，同意上架' }],
    lastOpinion: '资料齐全，同意上架',
    snapshot: {
      before: { product: beanBefore },
      after: { product: beanAfter },
    },
    updatedAt: hoursAgo(29),
  })
}

{
  const beadProduct = {
    id: 'zodiac-bead',
    name: '足金转运珠',
    category: 'zodiac',
    audience: 'individual',
    intro: '<h3>足金转运珠</h3><p>1 克足金 999.9 转运珠，可穿绳佩戴。</p>',
    scenes: '',
    priceDesc: '',
    image: productImages.zodiac,
    gallery: [productImages.zodiac],
    status: '未上架',
    grams: 1,
    price: 699,
    threshold: 5,
    ruleId: 'SPR-ZODIAC-01',
    sold: 0,
    createdAt: hoursAgo(26),
    updatedAt: hoursAgo(26),
  }
  approvalSeed.push({
    ...approvalBase,
    id: 'AP20261216002',
    action: 'create',
    bizId: 'zodiac-bead',
    bizName: '足金转运珠',
    submitterRole: 'operations',
    submitterName: '运营专员',
    submitterDept: '平台运营部',
    submittedAt: hoursAgo(26),
    status: '已驳回',
    currentNode: 0,
    chain: [{ key: 'risk', name: '风控内容审核', role: 'risk', roleLabel: '风控', status: '已驳回', handlerRole: 'risk', handlerName: '风控专员', handledAt: hoursAgo(25), opinion: '商品主图与详情描述不一致，请补充实拍图后重新提交' }],
    lastOpinion: '商品主图与详情描述不一致，请补充实拍图后重新提交',
    snapshot: {
      before: null,
      after: { product: beadProduct },
    },
    updatedAt: hoursAgo(25),
  })
}

{
  const barCfProduct = products.find((item) => item.id === skuOf('bar-cf-10g'))
  const barCfBefore = { ...barCfProduct }
  const barCfAfter = { ...barCfProduct, stock: 20, updatedAt: hoursAgo(0.6) }
  approvalSeed.push({
    ...approvalBase,
    id: 'AP20261217003',
    action: 'edit',
    bizId: 'bar-cf-10g',
    bizName: '足金金条 AU9999 CF款',
    submitterRole: 'operations',
    submitterName: '运营专员',
    submitterDept: '平台运营部',
    submittedAt: '',
    status: '草稿',
    currentNode: 0,
    chain: productChain(),
    lastOpinion: '',
    snapshot: {
      before: { product: barCfBefore },
      after: { product: barCfAfter },
    },
    updatedAt: hoursAgo(0.6),
  })
}

approvalSeed.push(...inventorySeedApprovals)
mock.seed('approvals', approvalSeed)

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
  ['丁未羊年生肖金条首发', 'Banner', '已发布', '生肖金条限量首发，传递新年祝福与收藏价值', 1, '平台运营 林晓', 28640],
  ['投资金条限时工费减免', 'Banner', '已发布', '投资金条工费 5 折，适合长期配置的实物黄金', 2, '平台运营 林晓', 24318],
  ['双十二黄金专场预告', 'Banner', '已发布', '双十二黄金专场即将开启，限量金条抢先看', 3, '平台运营 林晓', 18726],
  ['黄金配送服务升级', '公告', '已发布', '覆盖 12 个城市的保价配送服务已上线', 4, '客服服务 何峰', 8652],
  ['会员积分兑换商城上线', '公告', '已发布', '积分可兑换优惠券、红绳手链与物流券', 5, '平台运营 林晓', 9310],
  ['春节发货安排公告', '公告', '草稿', '春节期间物流停发时间与恢复安排说明', 6, '客服服务 何峰', 0],
  ['新会员首单礼遇', '公告', '草稿', '新会员首单可领取专属立减券与积分奖励', 7, '平台运营 林晓', 0],
  ['会员日专属权益', '公告', '草稿', '每月 18 日会员日专属折扣与双倍积分', 8, '平台运营 林晓', 0],
  ['金价波动风险提示', '帮助中心', '已发布', '近期金价波动较大，请理性判断交易时机', 9, '风控合规 赵磊', 5127],
  ['黄金知识小课堂', '帮助中心', '已发布', '足金、K 金与投资金条的区别与选购建议', 10, '平台运营 林晓', 7245],
  ['旧版积分规则下线说明', '帮助中心', '已下线', '旧版积分获取与抵扣规则已于上月停止使用', 11, '平台运营 林晓', 3421],
  ['双十一战报', '帮助中心', '已下线', '双十一期间销售额创季度新高', 12, '平台运营 林晓', 14208],
]

const marketingContents = marketingContentSeed.map(([title, type, status, summary, sort, author, views], index) => ({
  id: `MC20261122${String(index + 1).padStart(3, '0')}`,
  title,
  type,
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

/* ---------- 金价·行情：资讯与快讯 ---------- */

const newsCovers = [
  marketingImage('financial market crash visual, red falling arrow over trading screen, dramatic, no text, no watermark'),
  marketingImage('gold bars on dark trading chart background, cinematic lighting, no text, no watermark'),
  marketingImage('single gold ingot beside price chart curve, warm light, no text, no watermark'),
  marketingImage('stacked gold bars in bank vault, warm golden light, no text, no watermark'),
  marketingImage('gold jewelry market counter with customers, warm light, no text, no watermark'),
  marketingImage('gold bullion bars arranged with stock charts, business mood, no text, no watermark'),
]

function newsBody(lead) {
  return `<p>${lead}</p><p>风险偏好再度降温。北京时间 12 月 10 日晚间，美股股指期货延续跌势，纳指期货跌 1.36%，标普 500 指数期货与道指期货均跌 0.85%。</p><p>与此同时，在美联储加息预期升温的压制下，贵金属价格大幅跳水：现货黄金跌 1.90%，报 3759 美元/盎司；现货白银大跌超 4%，报 45.08 美元/盎司。</p><p>盘前交易时段，存储、光通信等 AI 硬件股多数跳水，闪迪、西部数据、希捷科技跌超 3.5%，美光科技、超威半导体、SK 海力士跌近 3%。</p>`
}

const newsArticleSeed = [
  ['刚刚，全线跳水！两则消息突袭！美股、黄金、白银、原油集体下挫', '快讯', '证券时报网', '已上架', '2026-12-11T09:13:22+08:00', 0, '两则重磅消息同时落地，风险资产与贵金属同步走弱。'],
  ['美联储加息最新消息！黄金跳水，白银重挫', '快讯', '财联社', '已上架', '2026-12-11T08:47:46+08:00', 1, '加息预期升温，贵金属短线承压，白银跌幅居前。'],
  ['现货黄金失守 3730 美元/盎司', '资讯', '华尔街见闻', '已上架', '2026-12-10T09:18:41+08:00', 2, '金价跌破关键支撑位，市场关注晚间美国通胀数据。'],
  ['黄金走出“保险柜”：金条可拆分抵押，将如何改写市场格局', '资讯', '21 世纪经济报道', '已上架', '2026-12-10T09:15:25+08:00', 3, '金条拆分抵押业务试点扩围，实物黄金流动性有望提升。'],
  ['金价反弹，记者实探水贝黄金市场：有人一次性买走两公斤', '资讯', '证券时报', '已上架', '2026-12-09T08:48:34+08:00', 4, '实体门店客流回升，投资金条与大克重饰品成交活跃。'],
  ['36 只概念股前三季业绩高增，一大波机构看好黄金开启新一轮行情', '资讯', '中国证券报', '已下架', '2026-12-09T08:43:37+08:00', 5, '机构认为实际利率见顶回落，黄金中长期配置价值凸显。'],
]

const newsArticles = newsArticleSeed.map(([title, kind, source, status, publishAt, coverIndex, lead], index) => ({
  id: `NA20261211${String(index + 1).padStart(3, '0')}`,
  title,
  kind,
  source,
  status,
  cover: newsCovers[coverIndex],
  content: newsBody(lead),
  publishAt,
  createdAt: publishAt,
  updatedAt: publishAt,
}))
mock.seed('newsArticles', newsArticles)

const couponSeed = [
  ['全场满 5000 减 100', '满减券', 5000, 100, '全场通用', 2000, 1642, 856, 18, -21, '启用'],
  ['满 20000 减 500', '满减券', 20000, 500, '全场通用', 800, 612, 238, 12, -18, '启用'],
  ['新客立减 50', '立减券', 0, 50, '全场通用', 5000, 3284, 1690, 6, -9, '启用'],
  ['生肖金条专享满 10000 减 300', '满减券', 10000, 300, '生肖金条', 600, 318, 126, 3, -6, '启用'],
  ['双十二满 8000 减 200', '满减券', 8000, 200, '全场通用', 3000, 0, 0, -3, -20, '启用'],
  ['会员日满 3000 减 80', '满减券', 3000, 80, '全场通用', 2500, 0, 0, -5, -12, '启用'],
  ['双十一满 1000 减 50', '满减券', 1000, 50, '全场通用', 8000, 7216, 5128, 45, 8, '启用'],
  ['国庆满 15000 减 400', '满减券', 15000, 400, '全场通用', 1200, 986, 412, 60, 25, '启用'],
  ['金豆专享 9.8 折', '折扣券', 0, 9.8, '投资金条', 2000, 1512, 908, 38, 12, '启用'],
  ['老客回馈立减 100', '立减券', 0, 100, '全场通用', 3000, 2418, 1386, 30, 5, '启用'],
  ['测试券满 100 减 10', '满减券', 100, 10, '全场通用', 100, 36, 12, 20, -2, '停用'],
  ['线下门店券满 2000 减 60', '满减券', 2000, 60, '全场通用', 500, 128, 46, 10, -1, '停用'],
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
  ['周杰', '18600000473'],
  ['张晨', '13800006621'],
  ['李萌', '13900001806'],
  ['王磊', '13600007302'],
  ['陈晨', '13700004519'],
  ['刘洋', '13500009027'],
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
  ['双旦限时秒杀', '秒杀', '投资金条', '每日 10 点限量秒杀 10 克金条', -2, -12, '未开始', 0, 0, 1],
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

/* ---------- 财务中心：平台交易流水 / 渠道交易流水 / 销售对账 ---------- */

const FINANCE_OPERATOR = '财务结算 李静'

// 结算周期：T+N 表示交易成功后第 N 天生成结算批次；手动提现为实时到账，按提现当日归集
const reconcileChannels = [
  { value: 'wechat', cycle: 'T+1', days: 1, tradePrefix: '4200' },
  { value: 'alipay', cycle: 'T+1', days: 1, tradePrefix: '2026' },
  { value: 'unionpay', cycle: 'T+1', days: 1, tradePrefix: '6200' },
  { value: 'ewallet', cycle: '手动提现', days: 0, tradePrefix: 'EW' },
]

function localDate(daysBefore = 0) {
  const date = new Date(Date.now() - daysBefore * 24 * 60 * 60 * 1000)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function shiftDate(dateStr, days) {
  const date = new Date(`${dateStr}T00:00:00`)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** 目标日期距今天的天数，正数表示已过去 */
function daysAfter(dateStr) {
  return Math.round((new Date(`${localDate(0)}T00:00:00`) - new Date(`${dateStr}T00:00:00`)) / 86400000)
}

const reconcileCustomers = [
  ['周杰', '18600000473'],
  ['张晨', '13800006621'],
  ['李萌', '13900001806'],
  ['王磊', '13600007302'],
  ['陈晨', '13700004519'],
  ['刘洋', '13500009027'],
  ['赵敏', '18800003156'],
  ['冯雪', '18600007703'],
]
const reconcileOrderAmounts = [6360, 12760, 8860, 31900, 25520, 6630, 15800, 4280, 9800, 18600]

// 平台交易流水：支付与退款各为独立一条，退款金额记为负数
const platformFlows = []
for (let index = 0; index < 40; index += 1) {
  const config = reconcileChannels[index % reconcileChannels.length]
  const tradeDaysAgo = Math.floor(index / reconcileChannels.length)
  const tradeDate = localDate(tradeDaysAgo)
  const customer = reconcileCustomers[(index * 5) % reconcileCustomers.length]
  const isRefund = index % 7 === 4
  const original = isRefund ? platformFlows[index - reconcileChannels.length] : null
  const baseAmount = original ? Math.abs(original.amount) : reconcileOrderAmounts[(index * 3 + 1) % reconcileOrderAmounts.length]
  const amount = isRefund ? -baseAmount : baseAmount
  const fee = isRefund ? 0 : roundMoney(baseAmount * 0.006)
  const settleDate = shiftDate(tradeDate, config.days)
  const tradeTime = new Date(
    `${tradeDate}T${String(9 + ((index * 3) % 11)).padStart(2, '0')}:${['08', '26', '47', '15', '52'][index % 5]}:${['12', '38', '51', '07', '44'][index % 5]}`
  ).toISOString()
  platformFlows.push({
    id: `PT${tradeDate.replace(/-/g, '')}${String(index + 1).padStart(3, '0')}`,
    orderId: original ? original.orderId : `SO${tradeDate.slice(0, 4)}${tradeDate.slice(5, 7)}${String(23001 + index)}`,
    memberId: original ? original.memberId : `M${String((index % 7) + 1).padStart(6, '0')}`,
    userName: original ? original.userName : customer[0],
    phone: original ? original.phone : customer[1],
    channel: config.value,
    tradeType: isRefund ? '退款' : '支付',
    amount,
    fee,
    settleAmount: roundMoney(amount - fee),
    status: isRefund ? '退款成功' : '支付成功',
    tradeNo: `${config.tradePrefix}${String(20261216000000 + index * 137)}`,
    tradeTime,
    settleDate,
    settleBatch: `B${settleDate.replace(/-/g, '')}`,
    remark: isRefund ? '原路退回至客户支付账户' : '',
  })
}
// 异步通知回调失败的流水：状态停留在处理中，可在平台交易流水页手动同步
platformFlows[1].status = '支付处理中'
platformFlows[4].status = '退款处理中'

mock.seed('platformFlows', platformFlows)

// 渠道交易流水：来自支付机构商户对账单，与平台流水存在少量金额、手续费、单边账差异
const feeMismatchIndexes = new Set([6, 17, 28])
const amountMismatchIndexes = new Set([7, 20])
const missingChannelIndexes = new Set([10, 21])

const channelFlows = []
platformFlows.forEach((flow, index) => {
  // 钱包支付为平台内部余额支付，不产生支付机构对账单，对账单独处理
  if (flow.channel === 'ewallet') return
  if (missingChannelIndexes.has(index)) return
  const amount = roundMoney(flow.amount + (amountMismatchIndexes.has(index) ? (flow.tradeType === '支付' ? 12.76 : -8) : 0))
  const fee = roundMoney(feeMismatchIndexes.has(index) ? flow.fee + 2.5 : flow.fee)
  channelFlows.push({
    id: `CF${flow.settleDate.replace(/-/g, '')}${String(index + 1).padStart(3, '0')}`,
    platformFlowNo: flow.id,
    orderId: flow.orderId,
    userName: flow.userName,
    phone: flow.phone,
    channel: flow.channel,
    tradeType: flow.tradeType,
    amount,
    fee,
    settleAmount: roundMoney(amount - fee),
    tradeNo: flow.tradeNo,
    tradeTime: flow.tradeTime,
    settleDate: flow.settleDate,
    settleBatch: flow.settleBatch,
    reconcileStatus: '待对账',
    diffType: '',
    diffReason: '',
  })
})

// 渠道有平台无：渠道对账单里多出的流水
const channelOnlySeed = [
  { daysAgo: 2, channelIndex: 0, tradeType: '支付', amount: 4280 },
  { daysAgo: 3, channelIndex: 1, tradeType: '退款', amount: -1580 },
]
channelOnlySeed.forEach((item, index) => {
  const config = reconcileChannels[item.channelIndex]
  const tradeDate = localDate(item.daysAgo)
  const settleDate = shiftDate(tradeDate, config.days)
  const customer = reconcileCustomers[(index * 2 + 1) % reconcileCustomers.length]
  const fee = item.tradeType === '支付' ? roundMoney(item.amount * 0.006) : 0
  channelFlows.push({
    id: `CF${settleDate.replace(/-/g, '')}9${String(index + 1).padStart(2, '0')}`,
    platformFlowNo: '',
    orderId: `SO${tradeDate.slice(0, 4)}${tradeDate.slice(5, 7)}${String(24001 + index)}`,
    userName: customer[0],
    phone: customer[1],
    channel: config.value,
    tradeType: item.tradeType,
    amount: item.amount,
    fee,
    settleAmount: roundMoney(item.amount - fee),
    tradeNo: `${config.tradePrefix}${String(20261216990000 + index)}`,
    tradeTime: new Date(`${tradeDate}T16:${String(20 + index * 7).padStart(2, '0')}:${['33', '48'][index]}`).toISOString(),
    settleDate,
    settleBatch: `B${settleDate.replace(/-/g, '')}`,
    reconcileStatus: '有差异',
    diffType: '渠道有平台无',
    diffReason: '渠道对账单存在平台未记录的流水',
  })
})

// 平台流水与渠道流水逐笔比对：确定每笔流水的差异类型与差额
const channelByPlatformNo = new Map()
channelFlows.forEach((flow) => {
  if (flow.platformFlowNo) channelByPlatformNo.set(flow.platformFlowNo, flow)
})

const DIFF_REASONS = {
  金额不一致: '部分流水金额与渠道对账单不一致，差额待确认',
  手续费不一致: '渠道手续费与平台计算不一致，差额待确认',
  平台有渠道无: '存在平台已记录但渠道对账单缺失的流水',
  渠道有平台无: '渠道对账单存在平台未记录的流水',
}

function diffOf(flow) {
  const channel = channelByPlatformNo.get(flow.id)
  if (!channel) return { type: '平台有渠道无', amount: flow.settleAmount }
  if (roundMoney(channel.amount) !== roundMoney(flow.amount)) {
    return { type: '金额不一致', amount: roundMoney(flow.settleAmount - channel.settleAmount) }
  }
  if (roundMoney(channel.fee) !== roundMoney(flow.fee)) {
    return { type: '手续费不一致', amount: roundMoney(flow.settleAmount - channel.settleAmount) }
  }
  return { type: '', amount: 0 }
}

// 对账批次：按支付方式 × 结算日归集两侧流水后比对
const batchGroups = new Map()
function batchGroupOf(flow) {
  const key = `${flow.channel}|${flow.settleDate}`
  if (!batchGroups.has(key)) {
    batchGroups.set(key, { channel: flow.channel, settleDate: flow.settleDate, platform: [], channelSide: [] })
  }
  return batchGroups.get(key)
}
// 钱包支付的对账单独处理，不纳入本模块的对账批次
platformFlows.forEach((flow) => {
  if (flow.channel !== 'ewallet') batchGroupOf(flow).platform.push(flow)
})
channelFlows.forEach((flow) => batchGroupOf(flow).channelSide.push(flow))

const saleReconciles = [...batchGroups.values()]
  .map((group) => {
    const config = reconcileChannels.find((item) => item.value === group.channel)
    const channelIndex = reconcileChannels.findIndex((item) => item.value === group.channel)
    const channelById = new Map()
    group.channelSide.forEach((flow) => {
      if (flow.platformFlowNo) channelById.set(flow.platformFlowNo, flow)
    })
    const platformIds = new Set(group.platform.map((flow) => flow.id))
    const flows = []
    const diffTypes = new Set()

    group.platform.forEach((flow) => {
      const channel = channelById.get(flow.id)
      const diff = diffOf(flow)
      if (diff.type) diffTypes.add(diff.type)
      flows.push({
        platformFlowId: flow.id,
        orderId: flow.orderId,
        tradeType: flow.tradeType,
        platformAmount: flow.amount,
        platformFee: flow.fee,
        platformSettle: flow.settleAmount,
        channelAmount: channel ? channel.amount : null,
        channelFee: channel ? channel.fee : null,
        channelSettle: channel ? channel.settleAmount : null,
        diffAmount: diff.amount,
        diffType: diff.type,
      })
    })
    group.channelSide
      .filter((flow) => !flow.platformFlowNo || !platformIds.has(flow.platformFlowNo))
      .forEach((flow) => {
        diffTypes.add('渠道有平台无')
        flows.push({
          platformFlowId: '',
          orderId: flow.orderId,
          tradeType: flow.tradeType,
          platformAmount: null,
          platformFee: null,
          platformSettle: null,
          channelAmount: flow.amount,
          channelFee: flow.fee,
          channelSettle: flow.settleAmount,
          diffAmount: roundMoney(-flow.settleAmount),
          diffType: '渠道有平台无',
        })
      })

    const platformSettleTotal = roundMoney(group.platform.reduce((total, flow) => total + flow.settleAmount, 0))
    const channelSettleTotal = roundMoney(group.channelSide.reduce((total, flow) => total + flow.settleAmount, 0))
    const hasDiff = diffTypes.size > 0
    const settlePassed = daysAfter(group.settleDate)
    const status = hasDiff ? '有差异' : settlePassed >= 2 ? '已核对' : '待对账'
    const settled = status === '已核对'
    const tradeDate = shiftDate(group.settleDate, -config.days)
    return {
      id: `SR${group.settleDate.replace(/-/g, '')}${String(channelIndex + 1).padStart(2, '0')}`,
      channel: group.channel,
      cycle: config.cycle,
      settleDate: group.settleDate,
      tradeRange: `${tradeDate} 00:00 ~ 23:59`,
      orderCount: group.platform.length,
      goodsAmount: roundMoney(group.platform.filter((flow) => flow.amount > 0).reduce((sum, flow) => sum + flow.amount, 0)),
      refundAmount: roundMoney(Math.abs(group.platform.filter((flow) => flow.amount < 0).reduce((sum, flow) => sum + flow.amount, 0))),
      platformFee: roundMoney(group.platform.reduce((sum, flow) => sum + flow.fee, 0)),
      settleAmount: platformSettleTotal,
      channelSettleAmount: channelSettleTotal,
      status,
      diffAmount: roundMoney(platformSettleTotal - channelSettleTotal),
      diffReason: hasDiff ? [...diffTypes].map((type) => DIFF_REASONS[type]).join('；') : '',
      settleBatch: settled ? `B${group.settleDate.replace(/-/g, '')}` : '',
      createdAt: new Date(`${group.settleDate}T10:00:00`).toISOString(),
      settledAt: settled ? new Date(`${group.settleDate}T10:30:00`).toISOString() : '',
      operator: settled ? FINANCE_OPERATOR : '',
      remark: '',
      flows,
    }
  })
  .sort((a, b) => String(b.settleDate).localeCompare(String(a.settleDate)) || String(a.channel).localeCompare(String(b.channel)))
mock.seed('saleReconciles', saleReconciles)

// 回写渠道流水的对账结果
const diffByPlatformFlow = new Map()
saleReconciles.forEach((batch) => {
  batch.flows.forEach((row) => {
    if (row.platformFlowId && row.diffType) diffByPlatformFlow.set(row.platformFlowId, row)
  })
})
channelFlows.forEach((flow) => {
  if (!flow.platformFlowNo) return
  const diff = diffByPlatformFlow.get(flow.platformFlowNo)
  flow.reconcileStatus = diff ? '有差异' : daysAfter(flow.settleDate) >= 2 ? '已核对' : '待对账'
  flow.diffType = diff?.diffType || ''
  flow.diffReason = diff ? DIFF_REASONS[diff.diffType] : ''
})
mock.seed('channelFlows', channelFlows)

/* ---------- 财务中心：退款流水 ---------- */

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
  ['SO20261022001', '孙悦', '13700008821', '仅退款', 6380, '微信支付', '已退款', '发货前取消订单', 3, ''],
  ['SO20261022002', '吴迪', '13500004408', '退货退款', 12760, '支付宝', '已退款', '商品与描述不符', 5, ''],
  ['SO20261022003', '郑凯', '18800009215', '取消退款', 31900, '银行卡', '已退款', '超时未发货用户取消', 7, ''],
  ['SO20261022004', '冯雪', '18600007703', '仅退款', 2552, '微信支付', '已失败', '商品价格问题', 9, '原支付方式账户异常，退款未到账，请重新发起'],
  ['SO20261022005', '褚亮', '13700006612', '退货退款', 6380, '支付宝', '处理中', '商品破损', 2, ''],
  ['SO20261022006', '卫宁', '13900003307', '仅退款', 100, '微信支付', '待处理', '价格保护差额', 1, ''],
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
    description: '财务中心历史退款记录，用于对账与支付核销。',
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

/* ---------- 数据中心：首页经营指标 / 销售报表 ---------- */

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
  { channel: '微信支付', share: 0.4, orderShare: 0.42, refundRate: 0.012 },
  { channel: '支付宝', share: 0.32, orderShare: 0.32, refundRate: 0.008 },
  { channel: '银行卡', share: 0.14, orderShare: 0.13, refundRate: 0.004 },
  { channel: '钱包支付', share: 0.08, orderShare: 0.08, refundRate: 0.006 },
  { channel: '云闪付', share: 0.06, orderShare: 0.05, refundRate: 0.003 },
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

/* ---------- 数据中心：购销信息台账（一条购金记录对应多条产成品明细） ---------- */

const purchaseSalesLedger = [
  {
    id: 'PSL20261105001',
    purchaseTime: '2026-11-05T10:30',
    withdrawTime: '2026-11-06T14:20',
    standardGoldNo: 'SGE202611050001',
    brandMark: '安盛华',
    spec: '1000克',
    fineness: 'Au99.99',
    amount: 618000,
    withdrawerName: '张伟',
    withdrawerIdNo: '440300199001011234',
    declaredPurpose: '饰品加工',
    purchaseInvoiceNo: 'FP20261105001',
    actualPurpose: '饰品加工',
    purposeChangeLog: '',
    taxReportDate: '',
    details: [
      { productName: '足金手镯', goldUsedKg: 0.62, remainingGoldKg: 0.38, productQtyKg: 0.62, salesInvoiceNo: 'XS20261120001', buyer: '深圳金饰商贸有限公司', salesTime: '2026-11-20T15:00', remark: '' },
      { productName: '足金项链', goldUsedKg: 0.3, remainingGoldKg: 0.08, productQtyKg: 0.3, salesInvoiceNo: 'XS20261122002', buyer: '广州金雅珠宝有限公司', salesTime: '2026-11-22T11:10', remark: '剩余 0.08 公斤留存库存' },
    ],
    createdAt: daysAgo(12),
    updatedAt: daysAgo(12),
  },
  {
    id: 'PSL20261118002',
    purchaseTime: '2026-11-18T09:15',
    withdrawTime: '2026-11-18T16:40',
    standardGoldNo: 'SGE202611180007',
    brandMark: '招金',
    spec: '500克',
    fineness: 'Au99.99',
    amount: 305000,
    withdrawerName: '李娜',
    withdrawerIdNo: '440300198506152345',
    declaredPurpose: '投资收藏',
    purchaseInvoiceNo: 'FP20261118006',
    actualPurpose: '饰品加工',
    purposeChangeLog: '原申报用途为投资收藏，实际用于足金饰品加工，已按要求向税务机关报告',
    taxReportDate: '2026-12-01',
    details: [
      { productName: '足金手链', goldUsedKg: 0.25, remainingGoldKg: 0.25, productQtyKg: 0.25, salesInvoiceNo: 'XS20261202001', buyer: '杭州金彩首饰店', salesTime: '2026-12-02T10:30', remark: '' },
      { productName: '足金吊坠', goldUsedKg: 0.18, remainingGoldKg: 0.07, productQtyKg: 0.18, salesInvoiceNo: 'XS20261208003', buyer: '南京宝祥珠宝有限公司', salesTime: '2026-12-08T14:00', remark: '' },
    ],
    createdAt: daysAgo(8),
    updatedAt: daysAgo(2),
  },
  {
    id: 'PSL20261203003',
    purchaseTime: '2026-12-03T13:00',
    withdrawTime: '2026-12-04T09:50',
    standardGoldNo: 'SGE202612030012',
    brandMark: '安盛华',
    spec: '200克',
    fineness: 'Au99.99',
    amount: 125600,
    withdrawerName: '王强',
    withdrawerIdNo: '440300199203202456',
    declaredPurpose: '金料加工',
    purchaseInvoiceNo: 'FP20261203009',
    actualPurpose: '金料加工',
    purposeChangeLog: '',
    taxReportDate: '',
    details: [
      { productName: '足金戒指', goldUsedKg: 0.2, remainingGoldKg: 0, productQtyKg: 0.2, salesInvoiceNo: 'XS20261210005', buyer: '苏州金缘珠宝有限公司', salesTime: '2026-12-10T16:20', remark: '黄金已全部耗用完成' },
    ],
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
  },
]
mock.seed('purchaseSalesLedger', purchaseSalesLedger)

/* ---------- 风控中心：风控规则 / 风控订单 / 操作审计 / 会员冻结 ---------- */

const riskRules = [
  { id: 'RR001', name: '大额订单人工复核', scene: '下单', condition: '单笔销售金额 ≥ ¥100,000', action: '人工审核', priority: 100, status: '启用', hitCount: 42, updatedAt: daysAgo(2), updatedBy: '风控合规 赵磊' },
  { id: 'RR002', name: '同一设备多账号下单', scene: '下单', condition: '同一设备 24 小时内下单账号数 ≥ 3', action: '拦截', priority: 95, status: '启用', hitCount: 17, updatedAt: daysAgo(4), updatedBy: '风控合规 赵磊' },
  { id: 'RR003', name: '夜间高频下单', scene: '下单', condition: '23:00-06:00 下单笔数 ≥ 5', action: '人工审核', priority: 80, status: '启用', hitCount: 28, updatedAt: daysAgo(5), updatedBy: '系统管理员' },
  { id: 'RR004', name: '异地登录交易', scene: '登录', condition: '登录地与常用地不一致且 1 小时内下单', action: '人工审核', priority: 70, status: '启用', hitCount: 63, updatedAt: daysAgo(7), updatedBy: '风控合规 赵磊' },
  { id: 'RR005', name: '退款率异常', scene: '充值', condition: '近 30 天退款率 ≥ 40% 且退款 ≥ 3 笔', action: '人工审核', priority: 85, status: '启用', hitCount: 9, updatedAt: daysAgo(8), updatedBy: '风控合规 赵磊' },
  { id: 'RR007', name: '收款账户频繁变更', scene: '提现', condition: '30 天内变更收款账户 ≥ 2 次', action: '冻结', priority: 90, status: '启用', hitCount: 5, updatedAt: daysAgo(12), updatedBy: '风控合规 赵磊' },
  { id: 'RR008', name: '短时重复提交', scene: '下单', condition: '同一会员 10 分钟内提交订单 ≥ 8 次', action: '拦截', priority: 50, status: '启用', hitCount: 11, updatedAt: daysAgo(14), updatedBy: '系统管理员' },
  { id: 'RR009', name: '黑名单收货地址', scene: '下单', condition: '收货地址命中历史风险地址库', action: '拦截', priority: 88, status: '停用', hitCount: 0, updatedAt: daysAgo(20), updatedBy: '风控合规 赵磊' },
]
mock.seed('riskRules', riskRules)

const RISK_HIT_RULES = ['大额订单人工复核', '同一设备多账号下单', '夜间高频下单', '异地登录交易', '退款率异常']
const RISK_RULE_MAP = Object.fromEntries(riskRules.map((rule) => [rule.name, rule]))
const RISK_ORDER_STATUSES = ['待处理', '已拦截', '已放行', '待处理', '已冻结', '已放行', '已拦截', '待处理', '已放行', '已拦截', '待处理', '已冻结', '已放行', '待处理', '已拦截', '已放行', '待处理', '已放行']
const RISK_ORDER_MEMBERS = ['张晨', '李萌', '王磊', '陈晨', '刘洋', '赵敏', '周杰']
const salesRiskOrders = salesOrders.slice(0, 10).map((order, index) => {
  const rule = RISK_RULE_MAP[RISK_HIT_RULES[index % RISK_HIT_RULES.length]]
  return {
    id: `RK202611${String(22001 + index)}`,
    orderType: '销售订单',
    scene: rule.scene,
    sourceOrderId: order.id,
    memberId: order.memberId,
    memberName: order.userName || RISK_ORDER_MEMBERS[index % RISK_ORDER_MEMBERS.length],
    phone: order.phone,
    amount: order.totalAmount,
    riskScore: 45 + ((index * 13) % 55),
    hitRule: rule.name,
    hitRuleDetail: rule.condition,
    status: RISK_ORDER_STATUSES[index],
    createdAt: order.createdAt,
    handledAt: RISK_ORDER_STATUSES[index] === '待处理' ? '' : new Date(new Date(order.createdAt).getTime() + 2 * 60 * 60 * 1000).toISOString(),
    handledBy: RISK_ORDER_STATUSES[index] === '待处理' ? '' : '风控合规 赵磊',
    remark: RISK_ORDER_STATUSES[index] === '待处理' ? '' : '已核对会员实名信息与设备指纹，按规则处置',
  }
})
const riskOrders = salesRiskOrders.map((row) => ({
  ...row,
  riskLevel: row.riskScore >= 80 ? '高' : row.riskScore >= 60 ? '中' : '低',
}))
mock.seed('riskOrders', riskOrders)

const AUDIT_TEMPLATES = [
  ['风控中心', '启用风控规则', '风控规则 RR009「黑名单收货地址」', '成功'],
  ['客户管理', '冻结会员', '会员 M000002', '成功'],
  ['客户管理', '解冻会员', '会员 M000015', '成功'],
  ['交易中心', '拦截订单', '销售订单 SO20261122004', '成功'],
  ['资金与财务', '充值核对', '充值单 RC20261122001', '成功'],
  ['资金与财务', '提现核对', '提现单 WD20261122002', '成功'],
  ['资金与财务', '上传发票', '发票 INV20261122003', '成功'],
  ['资金与财务', '更新开票状态', '发票 INV20261122003', '成功'],
  ['资金与财务', '红冲登记', '发票 INV20261122006', '成功'],
  ['商品与定价', '调整库存', '足金金条 AU9999 CF款', '成功'],
  ['客户管理', '审核企业认证', '企业认证 EC20261122001', '成功'],
  ['交易中心', '登记误核销', '核销单 EV20261122004', '成功'],
  ['运营中心', '发布内容', '内容「丁未羊年贺岁金条上市」', '成功'],
  ['商品与定价', '配置金价提醒', '策略 PA20261122001', '成功'],
  ['系统管理', '修改菜单状态', '菜单「销售报表」', '成功'],
  ['系统管理', '修改角色权限', '角色「风控专员」', '失败'],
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
    beforeValue: index % 4 === 0 ? '待处理' : '',
    afterValue: index % 4 === 0 ? '已处理' : '',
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
    memberName: member.name,
    phone: member.phone,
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

/* ---------- 企业中心：企业买金订单 / 提货核销 ---------- */

const ENTERPRISE_COMPANIES = [
  { name: '上海金瑞珠宝有限公司', creditCode: '91310115MA1K4X8R2T', contact: '周敏', phone: '13800138001', store: '上海南京东路旗舰店' },
  { name: '北京鼎盛文化发展有限公司', creditCode: '91110105MA01C7YQ3L', contact: '李静', phone: '13900139002', store: '北京国贸商城店' },
  { name: '深圳前海金服科技有限公司', creditCode: '91440300MA5F2N8X6P', contact: '陈锋', phone: '13700137003', store: '深圳福田中心店' },
  { name: '杭州锦程商贸有限公司', creditCode: '91330106MA2H3K9W1B', contact: '王琳', phone: '13600136004', store: '杭州武林银泰店' },
  { name: '成都天府礼品有限公司', creditCode: '91510107MA6C5R2T8N', contact: '赵磊', phone: '13500135005', store: '成都春熙路店' },
  { name: '南京金陵实业有限公司', creditCode: '91320102MA1Y7P4Q9D', contact: '刘洋', phone: '18800188006', store: '南京新街口店' },
  { name: '苏州恒信珠宝有限公司', creditCode: '91320505MA1X9K2L3M', contact: '孙洁', phone: '13300133007', store: '苏州观前街店' },
]

const ENTERPRISE_STATUS_SEED = ['待提货', '待提货', '已提货', '已提货', '待支付', '已取消', '已提货', '待提货']
const enterpriseOrders = ENTERPRISE_STATUS_SEED.map((status, index) => {
  const company = ENTERPRISE_COMPANIES[index % ENTERPRISE_COMPANIES.length]
  const grams = [100, 200, 100, 500, 100, 300, 300, 200][index]
  const unitPrice = [612.5, 612.5, 610.2, 608.8, 611.9, 610.5, 609.6, 612.0][index]
  const laborFee = [3.5, 3.5, 4, 3, 3.5, 4, 3.2, 3.5][index]
  const totalAmount = roundMoney(grams * unitPrice + grams * laborFee)
  const createdAt = daysAgo(index + 1)
  const paid = ['待提货', '已提货'].includes(status)
  return {
    id: `EO202611${String(22001 + index)}`,
    enterpriseName: company.name,
    creditCode: company.creditCode,
    contact: company.contact,
    phone: company.phone,
    goodsName: '足金金条 AU9999',
    grams,
    unitPrice,
    laborFee,
    totalAmount,
    status,
    pickCode: paid ? `PK${String(88001 + index)}` : '',
    pickExpiresAt: paid ? new Date(new Date(createdAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString() : '',
    appointmentStore: company.store,
    appointmentDate: `2026-12-${String(3 + index).padStart(2, '0')}`,
    appointmentTime: '10:00-18:00',
    lockedAt: hoursAgo(index * 6 + 2),
    lockExpiresAt: hoursAgo(index * 6 + 1),
    paidAt: paid ? hoursAgo(index * 6) : '',
    verifiedAt: status === '已提货' ? daysAgo(index) : '',
    cancelledReason: status === '已取消' ? '超时未支付' : '',
    createdAt,
  }
})
mock.seed('enterpriseOrders', enterpriseOrders)

const enterpriseVerificationSeed = [
  { orderIndex: 2, operator: '门店核销员 孙浩', status: '正常' },
  { orderIndex: 3, operator: '门店核销员 孙浩', status: '正常' },
  { orderIndex: 6, operator: '门店核销员 吴敏', status: '正常' },
  { orderIndex: 3, operator: '门店核销员 吴敏', status: '误核销', misReason: '扫码时误选订单，实际提货为其他企业订单', handler: '运营专员' },
]
const enterpriseVerifications = enterpriseVerificationSeed.map((item, index) => {
  const order = enterpriseOrders[item.orderIndex]
  return {
    id: `EV202611${String(22001 + index)}`,
    orderId: order.id,
    enterpriseName: order.enterpriseName,
    contact: order.contact,
    phone: order.phone,
    store: order.appointmentStore,
    operator: item.operator,
    grams: order.grams,
    amount: order.totalAmount,
    status: item.status,
    verifiedAt: daysAgo(item.orderIndex),
    misReason: item.misReason || '',
    misHandler: item.handler || '',
    misRegisteredAt: item.status === '误核销' ? daysAgo(0) : '',
  }
})
mock.seed('enterpriseVerifications', enterpriseVerifications)

/* ---------- 提货核销：门店 ---------- */
const storeSeed = [
  ['上海南京东路旗舰店', '上海市黄浦区南京东路 588 号 1 层', '021-6322 8890', '张伟', '周一至周日 10:00-21:00', 'gold jewelry flagship storefront on Nanjing East Road, warm window lighting, elegant entrance'],
  ['北京国贸商城店', '北京市朝阳区建国门外大街 1 号国贸商城 B1 层', '010-6505 2218', '李娜', '周一至周日 10:00-22:00', 'luxury jewelry boutique storefront inside a premium shopping mall, polished glass facade'],
  ['深圳福田中心店', '深圳市福田区福华三路 88 号中心四路 1 层', '0755-8290 6612', '陈浩', '周一至周日 10:00-20:00', 'modern gold jewelry showroom storefront in Shenzhen CBD, clean minimal facade'],
  ['杭州武林银泰店', '杭州市下城区延安路 98 号银泰百货 2 层', '0571-8506 7733', '王芳', '周一至周日 10:00-22:00', 'refined jewelry counter storefront in a department store, warm golden lighting'],
  ['成都春熙路店', '成都市锦江区春熙路北段 15 号 1 层', '028-8666 3321', '赵磊', '周一至周日 10:00-21:30', 'gold jewelry retail storefront on a lively pedestrian street, festive window display'],
  ['南京新街口店', '南京市秦淮区中山南路 1 号 1 层', '025-8471 5588', '刘洋', '周一至周日 10:00-21:00', 'premium gold shop storefront on a main shopping street, evening lit signage'],
  ['苏州观前街店', '苏州市姑苏区观前街 168 号 1 层', '0512-6522 4401', '孙洁', '周一至周日 10:00-20:30', 'elegant jewelry storefront with traditional Chinese architectural details, warm lighting'],
]
const storeIntros = [
  '位于南京东路核心商圈，支持企业客户自提与现场验金，配备独立洽谈区。',
  '国贸商圈旗舰网点，提供大克重金条提货与证书核验服务。',
  '福田 CBD 服务点，支持预约自提、现场称重与保价配送。',
  '银泰百货内服务点，工作日与周末均可办理提货核销。',
  '春熙路步行街服务点，节假日正常营业，支持企业团购自提。',
  '新街口商圈服务点，提供提货、验金与售后咨询一站式服务。',
  '观前街服务点，支持企业客户预约提货，周边停车便利。',
]
const stores = storeSeed.map(([name, address, phone, contact, businessHours, coverPrompt], index) => ({
  id: `ST202611${String(22001 + index)}`,
  name,
  address,
  phone,
  contact,
  businessHours,
  cover: marketingImage(coverPrompt),
  intro: storeIntros[index],
  createdAt: daysAgo(index + 30),
  updatedAt: daysAgo(index + 2),
}))
mock.seed('stores', stores)

const ENTERPRISE_VERIFY_STATUS_SEED = ['待初审', '初审中', '待打款验证', '已驳回', '待打款验证', '已通过', '草稿']
const ENTERPRISE_PAYMENT_SEED = ['待发起', '待发起', '待发起', '待发起', '已失败', '已验证', '待发起']
const enterpriseVerifyRecords = ENTERPRISE_COMPANIES.map((company, index) => {
  const status = ENTERPRISE_VERIFY_STATUS_SEED[index]
  const paymentStatus = ENTERPRISE_PAYMENT_SEED[index]
  const reviewed = ['初审中', '待打款验证', '已驳回', '已通过'].includes(status)
  const approved = ['待打款验证', '已通过'].includes(status)
  const paid = ['待验证', '已验证', '已失败'].includes(paymentStatus)
  return {
    id: `EC202611${String(22001 + index)}`,
    enterpriseName: company.name,
    creditCode: company.creditCode,
    contact: company.contact,
    phone: company.phone,
    legalPerson: ['周敏', '李静', '陈锋', '王琳', '赵磊', '刘洋', '孙洁'][index],
    legalIdNo: ['310101199001011234', '110105198803152216', '440305199205201012', '330106199508203456', '510107199210127890', '320102198706152345', '320505199309086789'][index],
    faceResult: status === '草稿' ? '待核验' : '已通过',
    bankName: ['招商银行上海分行', '工商银行北京分行', '建设银行深圳分行'][index % 3],
    bankAccount: `622202123456${String(3200 + index)}`,
    status,
    submittedAt: status === '草稿' ? '' : daysAgo(index + 2),
    reviewer: reviewed ? '运营专员' : '',
    reviewedAt: reviewed ? daysAgo(index + 1) : '',
    approvedAt: approved ? daysAgo(index + 1) : '',
    rejectReason: status === '已驳回' ? '营业执照经营范围与黄金采购用途不符，请补充说明' : '',
    rejectCategories: status === '已驳回' ? ['base-info', 'bank'] : [],
    agreementSigned: !['待初审', '草稿'].includes(status),
    paymentStatus,
    paymentAmount: paid ? roundMoney(0.01 + index * 0.01) : 0,
    paymentAt: paid ? daysAgo(index) : '',
    paymentBy: paid ? '运营专员' : '',
    channelNo: paid ? `CH202611${String(88001 + index)}` : '',
    userAmount: paymentStatus === '已验证' ? roundMoney(0.01 + index * 0.01) : '',
    userPaidAt: paymentStatus === '已验证' ? hoursAgo(index + 1) : '',
    errorCount: paymentStatus === '已失败' ? 3 : 0,
    paymentFailReason: paymentStatus === '已失败' ? '用户累计 3 次回填金额不一致，可重新发起打款' : '',
    creditConflict: index === 3,
  }
})
mock.seed('enterpriseVerifyRecords', enterpriseVerifyRecords)

/* ---------- 财务中心：发票 ---------- */

const INVOICE_STATUS_SEED = ['开票中', '开票中', '已开票', '已开票', '已开票', '已红冲', '已红冲', '开票中']
const invoices = INVOICE_STATUS_SEED.map((status, index) => {
  const personal = index < 4 && index % 3 !== 1
  const order = index < 4 ? salesOrders[index] : enterpriseOrders[index - 4]
  const appliedAt = daysAgo(index + 1)
  const issued = ['已开票', '已红冲'].includes(status)
  const red = status === '已红冲'
  return {
    id: `INV202611${String(22001 + index)}`,
    orderId: order.id,
    bizType: index < 4 ? '个人订单' : '企业订单',
    titleType: personal ? '个人' : '企业',
    title: personal ? (order.userName || '张晨') : (order.enterpriseName || '上海金瑞珠宝有限公司'),
    taxNo: personal ? '' : (order.creditCode || '91310115MA1K4X8R2T'),
    type: index % 4 === 0 ? '纸质发票' : '电子发票',
    amount: order.totalAmount,
    status,
    appliedAt,
    invoiceNo: issued ? `031002${String(900001 + index)}` : '',
    invoiceFile: issued ? `发票_${order.id}.pdf` : '',
    fileUploadedBy: issued ? '财务结算 李静' : '',
    fileUploadedAt: issued ? daysAgo(index) : '',
    issuedAt: issued ? daysAgo(index) : '',
    updatedBy: issued ? '财务结算 李静' : '',
    updatedAt: issued ? daysAgo(index) : '',
    redReason: red ? '用户申请退款，原发票需红冲后重开' : '',
    redFile: red ? `红冲凭证_${order.id}.pdf` : '',
    redOperator: red ? '财务结算 李静' : '',
    redAt: red ? daysAgo(index - 1) : '',
    statusLogs: [
      { before: '-', after: '开票中', operator: '用户', time: appliedAt, remark: '用户提交开票申请' },
      ...(issued ? [{ before: '开票中', after: '已开票', operator: '财务结算 李静', time: daysAgo(index), remark: '上传发票文件并更新开票状态' }] : []),
      ...(red ? [{ before: '已开票', after: '已红冲', operator: '财务结算 李静', time: daysAgo(index - 1), remark: '用户申请退款，原发票需红冲后重开' }] : []),
    ],
  }
})
mock.seed('invoices', invoices)

/* ---------- 资金管理：充值单 / 提现单 / 资金流水 ---------- */

const RECHARGE_STATUS_SEED = ['确认中', '确认中', '成功', '成功', '失败', '已关闭', '待付款', '成功']
const rechargeOrders = RECHARGE_STATUS_SEED.map((status, index) => {
  const member = members[index % members.length]
  const amount = [5000, 20000, 10000, 1000, 50000, 2000, 3000, 8000][index]
  const createdAt = hoursAgo(index * 11 + 2)
  return {
    id: `RC202611${String(22001 + index)}`,
    memberId: member.id,
    memberName: member.name,
    phone: member.phone,
    amount,
    receiveAccount: `6222 0212 3456 ${String(7800 + index)}`,
    channelNo: status === '待付款' ? '' : `WX${String(202611220001 + index)}`,
    status,
    callbackAt: ['成功', '失败'].includes(status) ? hoursAgo(index * 11 + 1) : '',
    confirmedAt: ['成功', '失败'].includes(status) ? hoursAgo(index * 11 + 1) : '',
    operator: ['成功', '失败'].includes(status) ? '财务结算 李静' : '',
    failReason: status === '失败' ? '支付平台明确退回，用户重复支付' : '',
    abnormalId: index === 4 ? 'AB20261122005' : '',
    createdAt,
  }
})
mock.seed('rechargeOrders', rechargeOrders)

const WITHDRAW_STATUS_SEED = ['处理中', '处理中', '成功', '成功', '失败', '成功', '处理中']
const withdrawOrders = WITHDRAW_STATUS_SEED.map((status, index) => {
  const member = members[(index + 2) % members.length]
  const amount = [2000, 5000, 10000, 3000, 8000, 1500, 6000][index]
  const applyAt = hoursAgo(index * 9 + 3)
  return {
    id: `WD202611${String(22001 + index)}`,
    memberId: member.id,
    memberName: member.name,
    phone: member.phone,
    amount,
    fee: 0,
    arrivalAmount: amount,
    bankName: ['招商银行', '工商银行', '建设银行'][index % 3],
    cardNo: `621700123456${String(3200 + index)}`,
    status,
    applyAt,
    doneAt: ['成功', '失败'].includes(status) ? hoursAgo(index * 9 + 1) : '',
    failReason: status === '失败' ? '银行卡状态异常，出款失败，余额已退回' : '',
    operator: ['成功', '失败'].includes(status) ? '财务结算 李静' : '',
    remark: status === '处理中' && index === 0 ? '大额提现，等待银行出款回执' : '',
  }
})
mock.seed('withdrawOrders', withdrawOrders)

const FUND_FLOW_SCENES = ['充值', '提现', '购金支付', '售后退款']
const fundFlows = Array.from({ length: 14 }, (_, index) => {
  const member = members[index % members.length]
  const scene = FUND_FLOW_SCENES[index % FUND_FLOW_SCENES.length]
  const outgoing = scene === '提现' || scene === '购金支付'
  const amount = roundMoney([1000, 2000, 6380, 100, 5000, 8000, 12760, 300][index % 8])
  return {
    id: `FF202611${String(22001 + index)}`,
    memberId: member.id,
    memberName: member.name,
    phone: member.phone,
    scene,
    amount: outgoing ? -amount : amount,
    balance: roundMoney(32000 - index * 1200 + amount),
    bizNo: scene === '充值' ? rechargeOrders[index % rechargeOrders.length].id
      : scene === '提现' ? withdrawOrders[index % withdrawOrders.length].id
        : scene === '购金支付' ? salesOrders[index % salesOrders.length].id
          : afterSales[index % afterSales.length].id,
    createdAt: hoursAgo(index * 7 + 1),
  }
})
mock.seed('fundFlows', fundFlows)

/* ---------- 平台资金：平台钱包账户 / 平台资金流水 ---------- */

const platformWalletAccounts = [
  { id: 'PWA001', name: '平台收款账户', bank: '招商银行深圳分行', accountNo: '7559123456788801', balance: 3865200.5, scene: '客户充值与购金资金归集', status: '正常', updatedAt: hoursAgo(1) },
  { id: 'PWA002', name: '平台结算账户', bank: '工商银行深圳分行', accountNo: '4000023409206602', balance: 1286000, scene: '供应商货款与门店结算出款', status: '正常', updatedAt: hoursAgo(3) },
  { id: 'PWA003', name: '手续费收入账户', bank: '招商银行深圳分行', accountNo: '7559123456788802', balance: 96480.75, scene: '提现手续费、工费差价归集', status: '正常', updatedAt: hoursAgo(6) },
]
mock.seed('platformWalletAccounts', platformWalletAccounts)

const PLATFORM_FLOW_SCENES = ['购金结转', '充值归集', '提现出款', '退款支出', '手续费入账']
const platformFundFlows = Array.from({ length: 14 }, (_, index) => {
  const scene = PLATFORM_FLOW_SCENES[index % PLATFORM_FLOW_SCENES.length]
  const outgoing = scene === '提现出款' || scene === '退款支出'
  const account = scene === '手续费入账' ? platformWalletAccounts[2]
    : outgoing ? platformWalletAccounts[1]
      : platformWalletAccounts[0]
  const amount = roundMoney([6380, 2000, 5000, 100, 12760, 8000, 300, 1000][index % 8])
  return {
    id: `PF202611${String(22001 + index)}`,
    accountId: account.id,
    accountName: account.name,
    scene,
    amount: outgoing ? -amount : amount,
    balance: roundMoney(account.balance - index * 860 + amount),
    bizNo: scene === '充值归集' ? rechargeOrders[index % rechargeOrders.length].id
      : scene === '提现出款' ? withdrawOrders[index % withdrawOrders.length].id
        : scene === '退款支出' ? afterSales[index % afterSales.length].id
          : salesOrders[index % salesOrders.length].id,
    createdAt: hoursAgo(index * 6 + 2),
  }
})
mock.seed('platformFundFlows', platformFundFlows)

/* ---------- 资金管理：钱包账户 / 个人开通申请 ---------- */

const WALLET_OPEN_STATUS_LABEL = {
  unopened: '未开通',
  identity: '身份确认中',
  'bank-binding': '银行卡绑定中',
  signing: '签约中',
  'face-verifying': '人脸核验中',
  failed: '开通失败',
  opened: '开通成功',
  processing: '开通中',
}
const WALLET_OPEN_SUMMARY_LABEL = {
  unopened: '未开通',
  processing: '开通中',
  failed: '开通失败',
  opened: '开通成功',
}
const WALLET_OPEN_STEP_LABEL = {
  unopened: '开通引导',
  identity: '身份确认',
  'bank-binding': '绑定银行卡',
  signing: '签约处理',
  'face-verifying': '人脸核验',
  failed: '开通结果',
  opened: '开通结果',
  processing: '企业认证',
}

function getWalletOpeningView(status) {
  const openingSummary = ['identity', 'bank-binding', 'signing', 'face-verifying'].includes(status) ? 'processing' : status
  return {
    openingStatus: status,
    openingStatusText: WALLET_OPEN_STATUS_LABEL[status],
    openingSummary,
    openingSummaryText: WALLET_OPEN_SUMMARY_LABEL[openingSummary],
    currentStep: WALLET_OPEN_STEP_LABEL[status],
  }
}

const ENTERPRISE_WALLET_STATUS = {
  未开始: 'unopened',
  草稿: 'processing',
  待初审: 'processing',
  初审中: 'processing',
  待打款验证: 'processing',
  已驳回: 'failed',
  已通过: 'opened',
}

/** 企业钱包只映射原企业认证状态，认证与打款资料仍由企业认证单提供。 */
function mapEnterpriseWalletAccount(account, verification) {
  const openingSummary = ENTERPRISE_WALLET_STATUS[verification.status] || 'unopened'
  const opened = openingSummary === 'opened'
  return {
    ...account,
    ...getWalletOpeningView(openingSummary),
    subjectName: verification.enterpriseName,
    phone: verification.phone,
    certificationStatus: verification.status,
    openingStatusText: verification.status,
    balance: opened ? Number(account.balance || 0) : 0,
    institutionCustomerNo: opened ? account.institutionCustomerNo || `IEC${verification.id}` : '',
    openedAt: opened ? verification.approvedAt || account.openedAt : '',
    usageStatus: opened ? account.usageStatus || 'normal' : '',
    frozenReason: opened ? account.frozenReason || '' : '',
    updatedAt: verification.reviewedAt || verification.submittedAt || account.updatedAt,
  }
}

const PERSONAL_WALLET_APPLICATION_STATUS = ['identity', 'bank-binding', 'signing', 'face-verifying', 'failed', 'opened', 'opened']
const walletOpenApplications = PERSONAL_WALLET_APPLICATION_STATUS.map((status, index) => {
  const member = individualMembers[index]
  const appliedAt = hoursAgo(index * 18 + 6)
  const openedAt = status === 'opened' ? hoursAgo(index * 18 + 1) : ''
  const hasBank = !['identity', 'unopened'].includes(status)
  const failReason = status === 'failed' ? '机构最终人脸核验未通过，请重新发起人脸核验' : ''
  return {
    id: `WO202612${String(5001 + index).padStart(5, '0')}`,
    accountId: `WA202612${String(5002 + index).padStart(5, '0')}`,
    memberId: member.id,
    memberName: member.name,
    phone: member.phone,
    idNo: member.realNameAuth?.idNo,
    bankName: hasBank ? ['招商银行', '工商银行', '建设银行'][index % 3] : '',
    bankCardNo: hasBank ? `621700123456${String(5200 + index)}` : '',
    ...getWalletOpeningView(status),
    institutionApplicationNo: status === 'identity' ? '' : `IA202612${String(88001 + index)}`,
    institutionStatus: status === 'face-verifying' ? 'opened' : status === 'signing' ? 'face-verifying' : status,
    institutionFailReason: failReason,
    institutionCustomerNo: status === 'opened' ? `IPC202612${String(66001 + index)}` : '',
    institutionResultCustomerNo: status === 'face-verifying' ? `IPC202612${String(66001 + index)}` : '',
    balance: status === 'opened' ? (index === 5 ? 26800.5 : 13200) : 0,
    failReason,
    appliedAt,
    updatedAt: hoursAgo(index * 18 + 2),
    openedAt,
    lastSyncedAt: openedAt,
    lastSyncResult: status === 'opened' ? '机构返回开通成功' : '',
    syncCount: status === 'opened' ? 1 : 0,
  }
})
mock.seed('walletOpenApplications', walletOpenApplications)

const unopenedWalletMember = individualMembers[7]
const unopenedWalletAccount = {
  id: 'WA20261205001',
  customerType: 'personal',
  customerTypeText: '个人',
  subjectId: unopenedWalletMember.id,
  subjectName: unopenedWalletMember.name,
  phone: unopenedWalletMember.phone,
  ...getWalletOpeningView('unopened'),
  applicationId: '',
  idNo: '',
  balance: 0,
  institutionCustomerNo: '',
  usageStatus: '',
  openedAt: '',
  frozenReason: '',
  updatedAt: daysAgo(1),
}
const personalWalletAccounts = walletOpenApplications.map((application, index) => ({
  id: application.accountId,
  customerType: 'personal',
  customerTypeText: '个人',
  subjectId: application.memberId,
  subjectName: application.memberName,
  phone: application.phone,
  ...getWalletOpeningView(application.openingStatus),
  applicationId: application.id,
  idNo: application.idNo,
  balance: application.balance,
  institutionCustomerNo: application.institutionCustomerNo,
  usageStatus: application.openingStatus === 'opened' ? (index === 6 ? 'frozen' : 'normal') : '',
  openedAt: application.openedAt,
  frozenReason: index === 6 ? '检测到异常资金操作，暂停主动资金业务' : '',
  updatedAt: application.updatedAt,
}))
const enterpriseWalletAccounts = enterpriseVerifyRecords.map((verification, index) => mapEnterpriseWalletAccount({
  id: `WA202612${String(5009 + index).padStart(5, '0')}`,
  customerType: 'enterprise',
  customerTypeText: '企业',
  subjectId: verification.id,
  enterpriseVerifyId: verification.id,
  balance: verification.status === '已通过' ? 85600.8 : 0,
  institutionCustomerNo: verification.status === '已通过' ? `IEC202612${String(77001 + index)}` : '',
  usageStatus: verification.status === '已通过' ? 'normal' : '',
  openedAt: '',
  frozenReason: '',
  updatedAt: verification.submittedAt || daysAgo(30),
}, verification))
// 当日新开钱包：供工作台「今日新开钱包用户」展示
const todayWalletAccounts = todaySignupMembers.slice(0, 2).map((member, index) => ({
  id: `WA2026129000${index + 1}`,
  customerType: 'personal',
  customerTypeText: '个人',
  subjectId: member.id,
  subjectName: member.name,
  phone: member.phone,
  ...getWalletOpeningView('opened'),
  applicationId: '',
  idNo: `11010119900101${String(8800 + index)}`,
  balance: index === 0 ? 12000 : 8600,
  institutionCustomerNo: `IPC2026129000${index + 1}`,
  usageStatus: 'normal',
  openedAt: hoursAgo(index * 2 + 2),
  frozenReason: '',
  updatedAt: hoursAgo(index * 2 + 2),
}))
mock.seed('walletAccounts', [unopenedWalletAccount, ...personalWalletAccounts, ...enterpriseWalletAccounts, ...todayWalletAccounts])

/* ---------- 行情中心：金价提醒 / 用户订阅 / 推送记录 ---------- */

// 提醒规则：运营配置的主动提醒（推给平台员工或客户），与用户自建订阅分开
const PRICE_ALERT_RULE_SEED = [
  {
    name: '金价涨破 790 元提醒运营复核售价',
    conditions: [{ type: 'price', direction: 'up', value: 790 }],
    staffEnabled: true, staffRoles: ['运营', '财务'], staffChannels: ['站内信', '企微'],
    customerEnabled: false, customerScope: '全部客户', customerChannels: ['APP推送'],
    cooldownMinutes: 30, dailyLimit: 5,
    quietStart: '22:00', quietEnd: '08:00', validFrom: '', validTo: '',
    status: '启用', lastHitHoursAgo: 2, hitCount: 6,
  },
  {
    name: '金价跌破 740 元提醒客服与运营',
    conditions: [{ type: 'price', direction: 'down', value: 740 }],
    staffEnabled: true, staffRoles: ['运营', '客服'], staffChannels: ['站内信'],
    customerEnabled: false, customerScope: '全部客户', customerChannels: ['APP推送'],
    cooldownMinutes: 60, dailyLimit: 3,
    quietStart: '22:00', quietEnd: '08:00', validFrom: '', validTo: '',
    status: '启用', lastHitHoursAgo: 20, hitCount: 3,
  },
  {
    name: '单日涨跌幅超 1% 通知运营与全部客户',
    conditions: [{ type: 'percent', direction: 'up', value: 1 }],
    staffEnabled: true, staffRoles: ['运营'], staffChannels: ['站内信', '企微'],
    customerEnabled: true, customerScope: '全部客户', customerChannels: ['APP推送'],
    cooldownMinutes: 1440, dailyLimit: 2,
    quietStart: '22:00', quietEnd: '08:00', validFrom: '', validTo: '',
    status: '启用', lastHitHoursAgo: 8, hitCount: 2,
  },
  {
    name: '30 分钟波动超 5 元提醒运营',
    conditions: [{ type: 'change', window: 30, value: 5 }],
    staffEnabled: true, staffRoles: ['运营', '风控'], staffChannels: ['站内信', '短信'],
    customerEnabled: false, customerScope: '全部客户', customerChannels: ['APP推送'],
    cooldownMinutes: 30, dailyLimit: 5,
    quietStart: '', quietEnd: '', validFrom: '', validTo: '',
    status: '停用', lastHitHoursAgo: 0, hitCount: 0,
  },
  {
    name: '每日 09:00 / 15:00 金价播报',
    conditions: [{ type: 'daily', times: ['09:00', '15:00'] }],
    staffEnabled: false, staffRoles: [], staffChannels: [],
    customerEnabled: true, customerScope: '企业客户', customerChannels: ['APP推送', '短信'],
    cooldownMinutes: 0, dailyLimit: 2,
    quietStart: '', quietEnd: '', validFrom: '', validTo: '',
    status: '启用', lastHitHoursAgo: 6, hitCount: 12,
  },
]
const priceAlertStrategies = PRICE_ALERT_RULE_SEED.map((item, index) => ({
  id: `PA202611${String(22001 + index)}`,
  ...item,
  lastHitAt: item.lastHitHoursAgo ? hoursAgo(item.lastHitHoursAgo) : '',
  updatedBy: '运营专员',
  updatedAt: daysAgo(index + 1),
  createdAt: daysAgo(index + 20),
}))
mock.seed('priceAlertStrategies', priceAlertStrategies)

// 规则触发与推送记录
const priceAlertTriggers = Array.from({ length: 11 }, (_, index) => {
  const rule = priceAlertStrategies[index % 5]
  const condition = rule.conditions[0]
  const price = 759.8 + (index % 4) * 3.2 - (index % 3) * 1.6
  const conditionText = condition.type === 'price'
    ? `金价${condition.direction === 'up' ? '涨到' : '跌到'} ¥${condition.value}`
    : condition.type === 'percent'
      ? `单日${condition.direction === 'up' ? '上涨' : '下跌'}超 ${condition.value}%`
      : condition.type === 'change'
        ? `${condition.window} 分钟波动超 ${condition.value} 元/克`
        : `定时播报 ${condition.times.join('、')}`
  const result = index % 7 === 0 ? '未开启推送权限' : index % 6 === 0 ? '失败' : '成功'
  return {
    id: `PT202612${String(44001 + index)}`,
    ruleId: rule.id,
    ruleName: rule.name,
    hitCondition: conditionText,
    hitPrice: Math.round((price + Number.EPSILON) * 100) / 100,
    targetCount: rule.staffEnabled && rule.customerEnabled ? 1286 : rule.customerEnabled ? 1280 : 6,
    targetText: rule.staffEnabled && rule.customerEnabled
      ? `员工 ${rule.staffRoles.length} 个角色 + 客户 1280 人`
      : rule.customerEnabled ? `客户 1280 人` : `员工 ${rule.staffRoles.length} 个角色`,
    channels: [...new Set([...(rule.staffChannels || []), ...(rule.customerChannels || [])])].join('、'),
    result,
    failReason: result === '未开启推送权限' ? '客户未开启 APP 推送权限' : result === '失败' ? '短信通道额度不足' : '',
    triggeredAt: hoursAgo(index * 3 + 1),
  }
})
mock.seed('priceAlertTriggers', priceAlertTriggers)

const PRICE_ALERT_SUBSCRIPTION_SEED = [
  { memberName: '张晨', phone: '13800006601', customerType: '个人', memberLevel: 'L3', direction: '跌破', targetPrice: 650.0, status: '待触发', subscribedDaysAgo: 2, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '李萌', phone: '13900002208', customerType: '个人', memberLevel: 'L2', direction: '涨破', targetPrice: 680.0, status: '待触发', subscribedDaysAgo: 3, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '王磊', phone: '13600007732', customerType: '个人', memberLevel: 'L1', direction: '跌破', targetPrice: 640.0, status: '已触发', subscribedDaysAgo: 5, triggeredHoursAgo: 3, lastPushResult: '成功' },
  { memberName: '赵敏', phone: '13700001180', customerType: '个人', memberLevel: 'L3', direction: '涨破', targetPrice: 672.0, status: '已触发', subscribedDaysAgo: 6, triggeredHoursAgo: 8, lastPushResult: '成功' },
  { memberName: '陈晨', phone: '13500009044', customerType: '个人', memberLevel: 'L2', direction: '跌破', targetPrice: 655.0, status: '待触发', subscribedDaysAgo: 1, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '刘洋', phone: '13300005521', customerType: '个人', memberLevel: 'L1', direction: '涨破', targetPrice: 690.0, status: '待触发', subscribedDaysAgo: 4, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '周杰', phone: '15000003367', customerType: '个人', memberLevel: 'L2', direction: '跌破', targetPrice: 645.0, status: '已取消', subscribedDaysAgo: 8, triggeredHoursAgo: null, lastPushResult: '-', cancelReason: '用户主动取消', cancelBy: '用户' },
  { memberName: '吴迪', phone: '15100008819', customerType: '个人', memberLevel: 'L3', direction: '涨破', targetPrice: 700.0, status: '待触发', subscribedDaysAgo: 2, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '郑凯', phone: '15200004470', customerType: '个人', memberLevel: 'L1', direction: '跌破', targetPrice: 635.0, status: '已触发', subscribedDaysAgo: 7, triggeredHoursAgo: 26, lastPushResult: '未授权' },
  { memberName: '孙悦', phone: '15300006628', customerType: '个人', memberLevel: 'L2', direction: '涨破', targetPrice: 675.0, status: '待触发', subscribedDaysAgo: 3, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '马会珍', phone: '15500001103', customerType: '企业', memberLevel: '企业会员', direction: '跌破', targetPrice: 660.0, status: '待触发', subscribedDaysAgo: 1, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '朱军', phone: '15600007735', customerType: '个人', memberLevel: 'L2', direction: '涨破', targetPrice: 685.0, status: '已触发', subscribedDaysAgo: 9, triggeredHoursAgo: 50, lastPushResult: '失败' },
  { memberName: '胡可', phone: '15700002286', customerType: '个人', memberLevel: 'L1', direction: '跌破', targetPrice: 630.0, status: '已取消', subscribedDaysAgo: 10, triggeredHoursAgo: null, lastPushResult: '-', cancelReason: '风控处置', cancelBy: '运营' },
  { memberName: '林慧', phone: '15800009954', customerType: '个人', memberLevel: 'L3', direction: '涨破', targetPrice: 695.0, status: '待触发', subscribedDaysAgo: 2, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '何静', phone: '15900003312', customerType: '个人', memberLevel: 'L2', direction: '跌破', targetPrice: 648.0, status: '待触发', subscribedDaysAgo: 4, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '高文博', phone: '13000007781', customerType: '企业', memberLevel: '企业会员', direction: '涨破', targetPrice: 682.0, status: '已触发', subscribedDaysAgo: 11, triggeredHoursAgo: 72, lastPushResult: '成功' },
  { memberName: '罗敏', phone: '13100004436', customerType: '个人', memberLevel: 'L1', direction: '跌破', targetPrice: 638.0, status: '待触发', subscribedDaysAgo: 5, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '梁文', phone: '13200008802', customerType: '个人', memberLevel: 'L2', direction: '涨破', targetPrice: 668.0, status: '待触发', subscribedDaysAgo: 1, triggeredHoursAgo: null, lastPushResult: '-' },
  { memberName: '宋雨', phone: '18600005510', customerType: '个人', memberLevel: 'L3', direction: '跌破', targetPrice: 652.0, status: '已取消', subscribedDaysAgo: 12, triggeredHoursAgo: null, lastPushResult: '-', cancelReason: '重复订阅合并', cancelBy: '运营' },
  { memberName: '唐宁', phone: '18700002274', customerType: '个人', memberLevel: 'L1', direction: '涨破', targetPrice: 688.0, status: '待触发', subscribedDaysAgo: 3, triggeredHoursAgo: null, lastPushResult: '-' },
]
const priceAlertSubscriptions = PRICE_ALERT_SUBSCRIPTION_SEED.map((item, index) => ({
  id: `PS202612${String(33001 + index)}`,
  memberId: `M2026${String(88001 + index)}`,
  memberName: item.memberName,
  phone: item.phone,
  customerType: item.customerType,
  memberLevel: item.memberLevel,
  subscribeType: '目标价提醒',
  productName: 'Au99.99',
  direction: item.direction,
  targetPrice: item.targetPrice,
  status: item.status,
  subscribedAt: daysAgo(item.subscribedDaysAgo),
  triggeredAt: item.triggeredHoursAgo === null ? '' : hoursAgo(item.triggeredHoursAgo),
  lastPushResult: item.lastPushResult,
  cancelReason: item.cancelReason || '',
  cancelBy: item.cancelBy || '',
  cancelledAt: item.status === '已取消' ? daysAgo(Math.max(1, item.subscribedDaysAgo - 2)) : '',
  updatedAt: item.triggeredHoursAgo === null ? daysAgo(item.subscribedDaysAgo) : hoursAgo(item.triggeredHoursAgo),
}))
mock.seed('priceAlertSubscriptions', priceAlertSubscriptions)

const priceAlertDeliveries = Array.from({ length: 24 }, (_, index) => {
  const subscription = priceAlertSubscriptions[index % 10]
  const source = index % 3 === 0 ? '智能涨跌提醒' : '目标价提醒'
  const status = index % 7 === 0 ? '未授权' : index % 6 === 0 ? '失败' : '成功'
  const isSmart = source === '智能涨跌提醒'
  return {
    id: `PD202612${String(33001 + index)}`,
    source,
    subscriptionId: isSmart ? '' : subscription.id,
    strategyId: isSmart ? priceAlertStrategies[index % 5].id : '',
    memberId: subscription.memberId,
    memberName: subscription.memberName,
    phone: subscription.phone,
    triggerPrice: roundMoney(isSmart ? 668.5 + index * 0.12 : subscription.targetPrice + (index % 2 === 0 ? 0.18 : -0.22)),
    template: isSmart ? '金价波动提醒' : '金价到价提醒',
    channel: '服务通知',
    status,
    failReason: status === '未授权' ? '用户未授权服务通知' : status === '失败' ? '服务通知发送超时' : '',
    triggeredAt: hoursAgo(index * 7 + 1),
    retryCount: 0,
    retriedAt: '',
    resent: false,
  }
})
mock.seed('priceAlertDeliveries', priceAlertDeliveries)

/* ---------- 金价管理：上金所会员交易（合约 / 委托 / 成交 / 金料入库 / 会员资金） ---------- */

// 合约参数按上金所公开合约资料：交易单位、涨跌停幅度、保证金比例
// 现货实盘钱货两讫，按全额资金占用；延期交收按保证金比例占用
const sgeContracts = [
  {
    id: 'Au99.99', code: 'Au99.99', name: '黄金9999', marketType: '现货实盘', unitGrams: 10,
    minLots: 1, maxLots: 50000, limitRate: 0.3, marginRate: 1, warehouse: '上海·中工美指定仓库',
    prevSettle: 759.5, latest: 759.8, high: 761.3, low: 758.6,
    bidPrice: 759.79, bidVolume: 320, askPrice: 759.81, askVolume: 288,
    volume: 183600, openInterest: 0, status: '连续交易',
  },
  {
    id: 'Au99.95', code: 'Au99.95', name: '黄金9995', marketType: '现货实盘', unitGrams: 1000,
    minLots: 1, maxLots: 500, limitRate: 0.3, marginRate: 1, warehouse: '上海·中工美指定仓库',
    prevSettle: 759.2, latest: 759.5, high: 761, low: 758.2,
    bidPrice: 759.49, bidVolume: 62, askPrice: 759.52, askVolume: 54,
    volume: 126, openInterest: 0, status: '连续交易',
  },
  {
    id: 'Au99.5', code: 'Au99.5', name: '黄金995', marketType: '现货实盘', unitGrams: 12500,
    minLots: 1, maxLots: 200, limitRate: 0.3, marginRate: 1, warehouse: '上海·中工美指定仓库',
    prevSettle: 757.6, latest: 757.9, high: 759.4, low: 756.6,
    bidPrice: 757.88, bidVolume: 6, askPrice: 757.92, askVolume: 4,
    volume: 18, openInterest: 0, status: '连续交易',
  },
  {
    id: 'Au100g', code: 'Au100g', name: '黄金100克', marketType: '现货实盘', unitGrams: 100,
    minLots: 1, maxLots: 500, limitRate: 0.3, marginRate: 1, warehouse: '上海·中工美指定仓库',
    prevSettle: 759.6, latest: 759.9, high: 761.5, low: 758.8,
    bidPrice: 759.89, bidVolume: 12, askPrice: 759.92, askVolume: 15,
    volume: 3520, openInterest: 0, status: '连续交易',
  },
  {
    id: 'Au(T+D)', code: 'Au(T+D)', name: '黄金延期', marketType: '延期交收', unitGrams: 1000,
    minLots: 1, maxLots: 2000, limitRate: 0.06, marginRate: 0.06, warehouse: '上海·中工美指定仓库',
    prevSettle: 759.9, latest: 759.6, high: 762.4, low: 758.1,
    bidPrice: 759.59, bidVolume: 210, askPrice: 759.62, askVolume: 198,
    volume: 35600, openInterest: 182400, status: '连续交易',
  },
  {
    id: 'mAu(T+D)', code: 'mAu(T+D)', name: '迷你黄金延期', marketType: '延期交收', unitGrams: 100,
    minLots: 1, maxLots: 2000, limitRate: 0.06, marginRate: 0.06, warehouse: '上海·中工美指定仓库',
    prevSettle: 759.35, latest: 759.65, high: 762.2, low: 758,
    bidPrice: 759.63, bidVolume: 860, askPrice: 759.66, askVolume: 910,
    volume: 45200, openInterest: 96400, status: '连续交易',
  },
  {
    id: 'Au(T+N1)', code: 'Au(T+N1)', name: '黄金单月延期', marketType: '延期交收', unitGrams: 1000,
    minLots: 1, maxLots: 2000, limitRate: 0.06, marginRate: 0.08, warehouse: '上海·中工美指定仓库',
    prevSettle: 760.1, latest: 760.4, high: 763, low: 759,
    bidPrice: 760.38, bidVolume: 46, askPrice: 760.42, askVolume: 52,
    volume: 6800, openInterest: 21800, status: '连续交易',
  },
  {
    id: 'Au(T+N2)', code: 'Au(T+N2)', name: '黄金双月延期', marketType: '延期交收', unitGrams: 1000,
    minLots: 1, maxLots: 2000, limitRate: 0.06, marginRate: 0.08, warehouse: '上海·中工美指定仓库',
    prevSettle: 760.9, latest: 761.2, high: 763.8, low: 759.8,
    bidPrice: 761.18, bidVolume: 24, askPrice: 761.24, askVolume: 28,
    volume: 5400, openInterest: 18600, status: '连续交易',
  },
]
mock.seed('sgeContracts', sgeContracts)

const sgeAccount = [
  {
    id: 'self',
    accountNo: 'SGE-ASH-0001',
    memberName: '安盛华黄金交易会员',
    memberType: '综合类会员',
    seat: '自营席位',
    available: 4286500,
    marginOccupied: 227880,
    stockGrams: 26800,
    updatedAt: hoursAgo(0.1),
  },
]
mock.seed('sgeAccount', sgeAccount)

const sgeOrders = [
  { id: 'SGEO20261215001', contractCode: 'Au99.99', marketType: '现货实盘', direction: '买入', instruction: '普通限价', price: 759.5, lots: 200, filledLots: 200, status: '全部成交', createdAt: hoursAgo(2.4), operator: '林晓' },
  { id: 'SGEO20261215002', contractCode: 'Au99.99', marketType: '现货实盘', direction: '买入', instruction: '普通限价', price: 759.3, lots: 100, filledLots: 60, status: '部分成交', createdAt: hoursAgo(1.8), operator: '林晓' },
  { id: 'SGEO20261215003', contractCode: 'Au100g', marketType: '现货实盘', direction: '买入', instruction: '市价FAK', price: 0, lots: 5, filledLots: 5, status: '全部成交', createdAt: hoursAgo(1.2), operator: '陈可' },
  { id: 'SGEO20261215004', contractCode: 'Au99.99', marketType: '现货实盘', direction: '卖出', instruction: '普通限价', price: 760.2, lots: 80, filledLots: 80, status: '全部成交', createdAt: hoursAgo(0.9), operator: '林晓' },
  { id: 'SGEO20261215005', contractCode: 'Au(T+D)', marketType: '延期交收', direction: '买入', instruction: '普通限价', price: 759.8, lots: 20, filledLots: 0, status: '已报', createdAt: hoursAgo(0.6), operator: '林晓' },
  { id: 'SGEO20261215006', contractCode: 'mAu(T+D)', marketType: '延期交收', direction: '买入', instruction: '限价FOK', price: 759.1, lots: 300, filledLots: 0, status: '已撤销', createdAt: hoursAgo(0.5), operator: '陈可' },
  { id: 'SGEO20261215007', contractCode: 'Au99.95', marketType: '现货实盘', direction: '买入', instruction: '普通限价', price: 759.5, lots: 2, filledLots: 0, status: '已报', createdAt: hoursAgo(0.3), operator: '林晓' },
  { id: 'SGEO20261215008', contractCode: 'Au99.99', marketType: '现货实盘', direction: '买入', instruction: '普通限价', price: 758.9, lots: 50, filledLots: 0, status: '已撤销', createdAt: hoursAgo(0.2), operator: '陈可' },
  { id: 'SGEO20261215009', contractCode: 'Au(T+D)', marketType: '延期交收', direction: '买入', instruction: '普通限价', price: 759.6, lots: 5, filledLots: 5, status: '全部成交', createdAt: hoursAgo(1.4), operator: '林晓' },
]
mock.seed('sgeOrders', sgeOrders)

const sgeTrades = [
  { id: 'SGET20261215001', orderId: 'SGEO20261215001', contractCode: 'Au99.99', marketType: '现货实盘', direction: '买入', price: 759.5, lots: 200, grams: 2000, amount: 1519000, createdAt: hoursAgo(2.4), operator: '林晓' },
  { id: 'SGET20261215002', orderId: 'SGEO20261215002', contractCode: 'Au99.99', marketType: '现货实盘', direction: '买入', price: 759.3, lots: 60, grams: 600, amount: 455580, createdAt: hoursAgo(1.7), operator: '林晓' },
  { id: 'SGET20261215003', orderId: 'SGEO20261215003', contractCode: 'Au100g', marketType: '现货实盘', direction: '买入', price: 759.9, lots: 5, grams: 500, amount: 379950, createdAt: hoursAgo(1.2), operator: '陈可' },
  { id: 'SGET20261215004', orderId: 'SGEO20261215004', contractCode: 'Au99.99', marketType: '现货实盘', direction: '卖出', price: 760.2, lots: 80, grams: 800, amount: 608160, createdAt: hoursAgo(0.9), operator: '林晓' },
  { id: 'SGET20261215005', orderId: 'SGEO20261215009', contractCode: 'Au(T+D)', marketType: '延期交收', direction: '买入', price: 759.6, lots: 5, grams: 5000, amount: 3798000, createdAt: hoursAgo(1.4), operator: '林晓' },
]
mock.seed('sgeTrades', sgeTrades)

const sgeStockIns = [
  { id: 'SGEI20261215001', orderId: 'SGEO20261215001', contractCode: 'Au99.99', warehouse: '上海·中工美指定仓库', grams: 2000, status: '已入库', createdAt: hoursAgo(2.2) },
  { id: 'SGEI20261215002', orderId: 'SGEO20261215002', contractCode: 'Au99.99', warehouse: '上海·中工美指定仓库', grams: 600, status: '待入库', createdAt: hoursAgo(1.6) },
  { id: 'SGEI20261215003', orderId: 'SGEO20261215003', contractCode: 'Au100g', warehouse: '上海·中工美指定仓库', grams: 500, status: '待入库', createdAt: hoursAgo(1.1) },
]
mock.seed('sgeStockIns', sgeStockIns)

/* ---------- 交易中心：异常单（独立记录，不是订单状态） ---------- */

const ABNORMAL_SEED = [
  { type: '超时后到账', orderId: 'SO20261122009', payNo: 'PAY202611220091', memberName: '张晨', amount: 12760, status: '待处理' },
  { type: '多笔支付成功', orderId: 'SO20261122002', payNo: 'PAY202611220023', memberName: '李萌', amount: 6380, status: '待处理' },
  { type: '状态不一致', orderId: 'SO20261122006', payNo: 'PAY202611220061', memberName: '赵敏', amount: 31900, status: '已处理', result: '已补登' },
  { type: '超时后到账', orderId: 'SO20261122011', payNo: 'PAY202611220114', memberName: '刘洋', amount: 728, status: '已处理', result: '已退回' },
  { type: '重复支付', orderId: 'SO20261122004', payNo: 'PAY202611220042', memberName: '陈晨', amount: 63800, status: '待处理' },
  { type: '状态不一致', orderId: 'SO20261122013', payNo: 'PAY202611220131', memberName: '周杰', amount: 19150, status: '已处理', result: '已补登' },
]
const abnormalOrders = ABNORMAL_SEED.map((item, index) => ({
  id: `AB202611${String(22001 + index)}`,
  type: item.type,
  orderId: item.orderId,
  payNo: item.payNo,
  memberName: item.memberName,
  phone: `1380000${String(6601 + index)}`,
  amount: item.amount,
  status: item.status,
  result: item.result || '',
  reason: item.type === '多笔支付成功' ? '同一订单产生两笔支付成功记录，需核对资金流水'
    : item.type === '超时后到账' ? '订单关闭后支付回调成功'
      : item.type === '重复支付' ? '用户重复发起支付且均成功'
        : '订单状态与资金流水不一致',
  fundFlowId: `FF202611${String(22005 + index)}`,
  createdAt: hoursAgo(index * 15 + 4),
  handler: item.status === '已处理' ? '运营专员' : '',
  handledAt: item.status === '已处理' ? hoursAgo(index * 15 + 1) : '',
  handleRemark: item.result === '已退回' ? '已原路退回，异常单关闭' : item.result === '已补登' ? '已补登到账并生成余额流水' : '',
}))
mock.seed('abnormalOrders', abnormalOrders)

export {
  mock,
  roundMoney,
  paginateRows,
  paginateTreeRows,
  addTradeLog,
  getWalletOpeningView,
  mapEnterpriseWalletAccount,
  PRODUCT_CATEGORY_NAMES,
  PRODUCT_AUDIENCE_NAMES,
  MEMBER_REAL_NAME_STATUSES,
  MEMBER_ACCOUNT_STATUS_NAMES,
  memberLevels,
  summarizeMember,
}
