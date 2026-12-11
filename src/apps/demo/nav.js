/**
 * 导航配置：菜单、路由、面包屑都从这里派生。
 * 新增页面只需要 1) 在 pages 下建组件 2) 在这里加一条 item。
 * workspace 由框架自动处理，其它 tab 按 menus + groups + items 配置。
 *
 * 导航结构会在启动时同步到「系统管理 → 菜单管理」，
 * 之后左侧导航以菜单管理中的启用 / 停用状态为准，这里只作为初始结构。
 *
 * 一级按业务域重组：金价·行情 / 商品与定价 / 交易中心 / 客户管理 / 资金与财务 /
 * 运营中心 / 风控中心 / 系统管理；原企业中心、财务中心、运营报表不再单独
 * 成一级，页面按业务归属并入对应域。
 */
export const demoNav = {
  brand: {
    logo: '安',
    name: '安盛华·黄金业务经营管理系统',
    description: '黄金销售业务运营管理平台',
  },
  defaultTab: 'workspace',
  workspace: {
    label: '工作台',
    page: 'workspace',
    icon: 'layout-dashboard',
  },
  tabs: [
    { key: 'market', label: '金价·行情' },
    { key: 'product', label: '商品' },
    { key: 'trade', label: '订单·履约' },
    { key: 'member', label: '客户' },
    { key: 'funds', label: '财务' },
    { key: 'marketing', label: '运营' },
    { key: 'risk', label: '风控' },
    { key: 'system', label: '设置' },
  ],
  menus: {
    market: {
      title: '金价·行情',
      groups: [
        {
          label: '市场行情',
          items: [
            { page: 'market-quote', label: '市场行情', icon: 'trending-up', permission: 'market:view' },
            { page: 'market-monitor', label: '行情监测', icon: 'activity', permission: 'market:view' },
          ],
        },
        {
          label: '金价管理',
          items: [
            { page: 'price-rule-list', label: '定价管理', icon: 'percent', permission: 'product:view' },
            { page: 'price-calculator', label: '售价试算', icon: 'file-text', permission: 'product:view' },
            { page: 'price-change-log', label: '调价记录', icon: 'scroll-text', permission: 'product:view' },
          ],
        },
      ],
    },
    product: {
      title: '商品',
      groups: [
        {
          label: '商品资料',
          items: [
            { page: 'product-list', label: '商品管理', icon: 'package', permission: 'product:view' },
            { page: 'product-category', label: '商品分类', icon: 'tags', permission: 'product:view' },
            { page: 'product-stock', label: '库存管理', icon: 'box', permission: 'product:view' },
          ],
        },
      ],
    },
    trade: {
      title: '订单·履约',
      groups: [
        {
          label: '订单与售后',
          items: [
            { page: 'sale-order-list', label: '个人订单', icon: 'shopping-cart', permission: 'trade:view' },
            { page: 'enterprise-order-list', label: '企业订单', icon: 'building', permission: 'enterprise:view' },
            { page: 'sale-aftersale', label: '售后订单', icon: 'package-check', permission: 'trade:view' },
            { page: 'support-ticket-list', label: '客服工单', icon: 'message-square', permission: 'service:view' },
          ],
        },
        {
          label: '发货管理',
          items: [
            { page: 'delivery-pending', label: '待发货订单', icon: 'truck', permission: 'logistics:view' },
            { page: 'delivery-record', label: '发货记录', icon: 'package-check', permission: 'logistics:view' },
            { page: 'logistics-track', label: '物流轨迹', icon: 'scroll-text', permission: 'logistics:view' },
          ],
        },
        {
          label: '提货核销',
          items: [
            { page: 'enterprise-verify-record', label: '核销记录', icon: 'scan-line', permission: 'enterprise:view' },
            { page: 'enterprise-mis-verify', label: '核销纠错', icon: 'alert-triangle', permission: 'enterprise:misverify' },
          ],
        },
      ],
    },
    member: {
      title: '客户',
      groups: [
        {
          label: '会员',
          items: [
            { page: 'member-list', label: '客户列表', icon: 'users', permission: 'member:view' },
            { page: 'member-level-individual', component: 'MemberLevelManage', label: '个人用户等级', icon: 'trophy', permission: 'member:view' },
            { page: 'member-level-enterprise', component: 'MemberLevelManage', label: '企业用户等级', icon: 'building', permission: 'member:view' },
          ],
        },
      ],
    },
    funds: {
      title: '财务',
      groups: [
        {
          label: '客户资金',
          items: [
            { page: 'wallet-account-list', label: '客户钱包账户', icon: 'wallet', permission: 'wallet:view' },
            { page: 'wallet-open-application-list', label: '钱包开通审核', icon: 'badge-check', permission: 'wallet:view' },
            { page: 'fund-flow-list', label: '客户资金流水', icon: 'receipt', permission: 'wallet:view' },
            { page: 'recharge-order-list', label: '充值订单', icon: 'banknote', permission: 'wallet:view' },
            { page: 'withdraw-order-list', label: '提现订单', icon: 'wallet', permission: 'wallet:view' },
          ],
        },
        {
          label: '平台资金',
          items: [
            { page: 'platform-wallet-account', label: '平台钱包账户', icon: 'wallet', permission: 'finance:view' },
            { page: 'platform-fund-flow', label: '平台资金流水', icon: 'receipt', permission: 'finance:view' },
          ],
        },
        {
          label: '发票与退款',
          items: [
            { page: 'invoice-list', label: '发票管理', icon: 'file-text', permission: 'invoice:view' },
            { page: 'finance-refund', label: '退款记录', icon: 'receipt', permission: 'finance:view' },
          ],
        },
        {
          label: '对账管理',
          items: [
            { page: 'reconcile-pending', label: '待对账', icon: 'wallet', permission: 'finance:view' },
            { page: 'reconcile-diff', label: '差异处理', icon: 'alert-triangle', permission: 'finance:view' },
            { page: 'reconcile-settled', label: '结算记录', icon: 'receipt', permission: 'finance:view' },
          ],
        },
      ],
    },
    marketing: {
      title: '运营',
      groups: [
        {
          label: '内容与通知',
          items: [
            { page: 'marketing-content', label: '营销内容', icon: 'megaphone', permission: 'marketing:view' },
            { page: 'sys-notice', label: '消息通知', icon: 'message-square', permission: 'notice:view' },
            { page: 'sys-agreement', label: '协议文案', icon: 'file-text', permission: 'agreement:view' },
          ],
        },
        {
          label: '金价提醒',
          items: [
            { page: 'price-alert-overview', label: '提醒概览', icon: 'bell', permission: 'market:view' },
            { page: 'price-alert-subscription', label: '用户订阅', icon: 'users', permission: 'market:view' },
          ],
        },
        {
          label: '营销工具',
          items: [
            { page: 'marketing-coupon', label: '优惠券发放', icon: 'tags', permission: 'marketing:view' },
            { page: 'marketing-points', label: '会员积分', icon: 'trending-up', permission: 'marketing:view' },
            { page: 'marketing-campaign', label: '营销活动', icon: 'megaphone', permission: 'marketing:view' },
          ],
        },
      ],
    },
    risk: {
      title: '风控',
      groups: [
        {
          label: '风险处置',
          items: [
            { page: 'risk-rule', label: '风险规则', icon: 'shield-check', permission: 'risk:view' },
            { page: 'risk-order', label: '风险订单', icon: 'alert-triangle', permission: 'risk:view' },
            { page: 'abnormal-order-list', label: '异常订单', icon: 'alert-triangle', permission: 'trade:view' },
            { page: 'risk-member-freeze', label: '会员冻结', icon: 'lock', permission: 'risk:view' },
          ],
        },
        {
          label: '客户认证',
          items: [
            { page: 'member-verify', label: '个人客户认证', icon: 'badge-check', permission: 'member:view' },
            { page: 'enterprise-verify', label: '企业客户认证', icon: 'badge-check', permission: 'enterprise:view' },
          ],
        },
        {
          label: '报表与审计',
          items: [
            { page: 'data-sale-report', label: '销售报表', icon: 'file-text', permission: 'data:view' },
            { page: 'risk-audit', label: '操作审计', icon: 'scroll-text', permission: 'risk:view' },
          ],
        },
      ],
    },
    system: {
      title: '设置',
      groups: [
        {
          label: '业务配置',
          items: [
            { page: 'biz-config-order', label: '业务配置', icon: 'sliders', permission: 'config:view' },
          ],
        },
        {
          label: '组织与账号',
          items: [
            { page: 'org-list', label: '部门管理', icon: 'building', permission: 'org:view' },
            { page: 'user-list', label: '员工列表', icon: 'user-cog', permission: 'user:view' },
            { page: 'role-list', label: '角色管理', icon: 'users', permission: 'role:view' },
            { page: 'menu-list', label: '菜单管理', icon: 'menu', permission: 'menu:view' },
          ],
        },
        {
          label: '平台与日志',
          items: [
            { page: 'sys-dict', label: '基础数据', icon: 'database', permission: 'dict:view' },
            { page: 'audit-log', label: '操作日志', icon: 'scroll-text', permission: 'audit:view' },
          ],
        },
      ],
    },
  },
}
