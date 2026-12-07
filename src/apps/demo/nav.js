/**
 * 导航配置：菜单、路由、面包屑都从这里派生。
 * 新增页面只需要 1) 在 pages 下建组件 2) 在这里加一条 item。
 * workspace 由框架自动处理，其它 tab 按 menus + groups + items 配置。
 *
 * 导航结构会在启动时同步到「系统管理 → 菜单管理」，
 * 之后左侧导航以菜单管理中的启用 / 停用状态为准，这里只作为初始结构。
 *
 * 一级按业务域重组：商品与定价 / 交易中心 / 客户管理 / 资金与财务 /
 * 运营中心 / 风控中心 / 系统管理；原企业中心、财务中心、行情中心、
 * 运营报表不再单独成一级，页面按业务归属并入对应域。
 */
export const demoNav = {
  brand: {
    logo: '安',
    name: '安盛华黄金买卖运管平台',
    description: '黄金销售业务运营管理平台',
  },
  defaultTab: 'workspace',
  workspace: {
    label: '首页',
    page: 'workspace',
    icon: 'home',
  },
  tabs: [
    { key: 'product', label: '商品与定价' },
    { key: 'trade', label: '交易中心' },
    { key: 'member', label: '客户管理' },
    { key: 'funds', label: '资金与财务' },
    { key: 'marketing', label: '运营中心' },
    { key: 'risk', label: '风控中心' },
    { key: 'system', label: '系统管理' },
  ],
  menus: {
    product: {
      title: '商品与定价',
      groups: [
        {
          label: '商品',
          items: [
            { page: 'product-list', label: '商品管理', icon: 'package', permission: 'product:view' },
            { page: 'product-category', label: '商品分类', icon: 'tags', permission: 'product:view' },
            { page: 'product-stock', label: '库存调整', icon: 'box', permission: 'product:view' },
          ],
        },
        {
          label: '价格',
          items: [
            { page: 'price-sale-premium', label: '销售定价规则', icon: 'percent', permission: 'product:view' },
          ],
        },
      ],
    },
    trade: {
      title: '交易中心',
      groups: [
        {
          label: '订单与售后',
          items: [
            { page: 'sale-order-list', label: '销售订单', icon: 'shopping-cart', permission: 'trade:view' },
            { page: 'sale-aftersale', label: '售后管理', icon: 'package-check', permission: 'trade:view' },
            { page: 'abnormal-order-list', label: '异常单', icon: 'alert-triangle', permission: 'trade:view' },
            { page: 'enterprise-order-list', label: '企业订单', icon: 'building', permission: 'enterprise:view' },
          ],
        },
        {
          label: '发货与物流',
          items: [
            { page: 'delivery-pending', label: '待发货', icon: 'truck', permission: 'logistics:view' },
            { page: 'delivery-record', label: '发货记录', icon: 'package-check', permission: 'logistics:view' },
            { page: 'logistics-track', label: '物流轨迹', icon: 'scroll-text', permission: 'logistics:view' },
          ],
        },
        {
          label: '提货核销',
          items: [
            { page: 'enterprise-verify-record', label: '核销记录', icon: 'scan-line', permission: 'enterprise:view' },
            { page: 'enterprise-mis-verify', label: '误核销登记', icon: 'alert-triangle', permission: 'enterprise:misverify' },
          ],
        },
      ],
    },
    member: {
      title: '客户管理',
      groups: [
        {
          label: '会员',
          items: [
            { page: 'member-list', label: '会员列表', icon: 'users', permission: 'member:view' },
            { page: 'member-level-individual', component: 'MemberLevelManage', label: '个人用户等级', icon: 'trophy', permission: 'member:view' },
            { page: 'member-level-enterprise', component: 'MemberLevelManage', label: '企业用户等级', icon: 'building', permission: 'member:view' },
          ],
        },
        {
          label: '认证审核',
          items: [
            { page: 'member-verify', label: '实名认证核验', icon: 'badge-check', permission: 'member:view' },
            { page: 'enterprise-verify', label: '企业认证审核', icon: 'badge-check', permission: 'enterprise:view' },
          ],
        },
      ],
    },
    funds: {
      title: '资金与财务',
      groups: [
        {
          label: '钱包资金',
          items: [
            { page: 'wallet-account-list', label: '钱包账户', icon: 'wallet', permission: 'wallet:view' },
            { page: 'wallet-open-application-list', label: '开通申请', icon: 'badge-check', permission: 'wallet:view' },
            { page: 'recharge-order-list', label: '充值单', icon: 'banknote', permission: 'wallet:view' },
            { page: 'withdraw-order-list', label: '提现单', icon: 'wallet', permission: 'wallet:view' },
            { page: 'fund-flow-list', label: '资金流水', icon: 'receipt', permission: 'wallet:view' },
          ],
        },
        {
          label: '财务',
          items: [
            { page: 'invoice-list', label: '发票管理', icon: 'file-text', permission: 'invoice:view' },
            { page: 'finance-sale-reconcile', label: '销售对账', icon: 'wallet', permission: 'finance:view' },
            { page: 'finance-refund', label: '退款流水', icon: 'receipt', permission: 'finance:view' },
          ],
        },
      ],
    },
    marketing: {
      title: '运营中心',
      groups: [
        {
          label: '内容与通知',
          items: [
            { page: 'marketing-content', label: '内容管理', icon: 'megaphone', permission: 'marketing:view' },
            { page: 'sys-notice', label: '消息通知', icon: 'message-square', permission: 'notice:view' },
          ],
        },
        {
          label: '金价提醒',
          items: [
            { page: 'price-alert-overview', label: '金价提醒概览', icon: 'bell', permission: 'market:view' },
            { page: 'price-alert-subscription', label: '用户订阅', icon: 'users', permission: 'market:view' },
            { page: 'price-alert-strategy', label: '提醒策略', icon: 'bell', permission: 'market:view' },
            { page: 'price-alert-delivery', label: '触达记录', icon: 'message-square', permission: 'market:view' },
          ],
        },
        {
          label: '营销工具',
          items: [
            { page: 'marketing-coupon', label: '优惠券', icon: 'tags', permission: 'marketing:view' },
            { page: 'marketing-points', label: '积分', icon: 'trending-up', permission: 'marketing:view' },
            { page: 'marketing-campaign', label: '活动', icon: 'megaphone', permission: 'marketing:view' },
          ],
        },
      ],
    },
    risk: {
      title: '风控中心',
      groups: [
        {
          label: '经营报表',
          items: [
            { page: 'data-sale-report', label: '销售报表', icon: 'file-text', permission: 'data:view' },
          ],
        },
        {
          label: '风控',
          items: [
            { page: 'risk-rule', label: '风控规则', icon: 'shield-check', permission: 'risk:view' },
            { page: 'risk-order', label: '风控订单', icon: 'alert-triangle', permission: 'risk:view' },
            { page: 'risk-member-freeze', label: '会员冻结', icon: 'lock', permission: 'risk:view' },
          ],
        },
        {
          label: '审计',
          items: [
            { page: 'risk-audit', label: '操作审计', icon: 'scroll-text', permission: 'risk:view' },
          ],
        },
      ],
    },
    system: {
      title: '系统管理',
      groups: [
        {
          label: '组织与权限',
          items: [
            { page: 'org-list', label: '组织管理', icon: 'building', permission: 'org:view' },
            { page: 'user-list', label: '用户管理', icon: 'user-cog', permission: 'user:view' },
            { page: 'role-list', label: '角色管理', icon: 'users', permission: 'role:view' },
            { page: 'menu-list', label: '菜单管理', icon: 'menu', permission: 'menu:view' },
          ],
        },
        {
          label: '平台配置',
          items: [
            { page: 'sys-agreement', label: '协议文案', icon: 'file-text', permission: 'agreement:view' },
            { page: 'sys-dict', label: '数据字典', icon: 'database', permission: 'dict:view' },
          ],
        },
        {
          label: '日志与审计',
          items: [
            { page: 'audit-log', label: '操作日志', icon: 'scroll-text', permission: 'audit:view' },
          ],
        },
      ],
    },
  },
}
