/**
 * 导航配置：菜单、路由、面包屑都从这里派生。
 * 新增页面只需要 1) 在 pages 下建组件 2) 在这里加一条 item。
 * workspace 由框架自动处理，其它 tab 按 menus + groups + items 配置。
 *
 * 导航结构会在启动时同步到「系统管理 → 菜单管理」，
 * 之后左侧导航以菜单管理中的启用 / 停用状态为准，这里只作为初始结构。
 *
 * 一级按业务域重组：金价行情 / 商品进销存 / 订单履约 / 客户服务 / 财务中心 /
 * 风控中心 / 系统设置；原企业中心、运营中心、运营报表不再单独成一级，页面按
 * 业务归属并入对应域。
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
    { key: 'market', label: '金价行情' },
    { key: 'product', label: '商品进销存' },
    { key: 'trade', label: '订单履约' },
    { key: 'member', label: '客户服务' },
    { key: 'funds', label: '财务中心' },
    { key: 'risk', label: '风控中心' },
    { key: 'system', label: '系统设置' },
  ],
  menus: {
    market: {
      title: '金价行情',
      groups: [
        {
          label: '行情管理',
          items: [
            { page: 'market-quote', label: '市场行情', icon: 'trending-up', permission: 'market:view' },
            { page: 'sge-quote', label: '上金所报价', icon: 'activity', permission: 'market:view' },
          ],
        },
      ],
    },
    product: {
      title: '商品进销存',
      landing: 'inventory-overview',
      groups: [
        {
          label: '基础档案',
          items: [
            { page: 'product-list', label: '商品管理', icon: 'package', permission: 'product:view' },
            { page: 'supplier-list', label: '供应商管理', icon: 'factory', permission: 'product:view' },
            { page: 'warehouse-archive', label: '仓库档案', icon: 'warehouse', permission: 'product:view' },
          ],
        },
        {
          label: '价格体系',
          items: [
            { page: 'cost-scheme-list', label: '成本管理', icon: 'calculator', permission: 'product:view' },
            { page: 'price-rule-list', label: '价格管理', icon: 'percent', permission: 'product:view' },
            { page: 'price-change-log', label: '调价记录', icon: 'scroll-text', permission: 'product:view' },
          ],
        },
        {
          label: '库存作业',
          items: [
            { page: 'product-inbound', label: '入库管理', icon: 'package-check', permission: 'product:view' },
            { page: 'product-outbound', label: '出库管理', icon: 'truck', permission: 'product:view' },
            { page: 'product-stocktake', label: '库存盘点', icon: 'scan-line', permission: 'product:view' },
          ],
        },
        {
          label: '库存查询',
          items: [
            { page: 'inventory-overview', label: '库存总览', icon: 'layout-grid', permission: 'product:view' },
            { page: 'product-batch', label: '批次库存', icon: 'box', permission: 'product:view' },
            { page: 'product-movement', label: '库存流水', icon: 'scroll-text', permission: 'product:view' },
          ],
        },
      ],
    },
    trade: {
      title: '订单履约',
      groups: [
        {
          label: '订单管理',
          items: [
            { page: 'sale-order-list', label: '个人订单', icon: 'shopping-cart', permission: 'trade:view' },
            { page: 'enterprise-order-list', label: '企业订单', icon: 'building', permission: 'enterprise:view' },
          ],
        },
        {
          label: '履约与核销',
          items: [
            { page: 'delivery-pending', label: '待发货订单', icon: 'truck', permission: 'logistics:view' },
            { page: 'delivery-record', label: '物流记录', icon: 'package-check', permission: 'logistics:view' },
            { page: 'enterprise-verify-record', label: '门店核销', icon: 'store', permission: 'enterprise:view' },
          ],
        },
      ],
    },
    member: {
      title: '客户服务',
      groups: [
        {
          label: '客户管理',
          items: [
            { page: 'member-list', label: '客户列表', icon: 'users', permission: 'member:view' },
            { page: 'customer-level', label: '客户等级', icon: 'trophy', permission: 'member:view' },
            { page: 'customer-gold-profit', label: '客户购金收益', icon: 'trending-up', permission: 'member:view' },
            { page: 'support-ticket-list', label: '客服工单', icon: 'message-square', permission: 'service:view' },
          ],
        },
        {
          label: '用户触达',
          items: [
            { page: 'price-alert-rule', label: '提醒规则', icon: 'bell-ring', permission: 'market:view' },
            { page: 'price-alert-subscription', label: '用户订阅', icon: 'users', permission: 'market:view' },
            { page: 'sys-notice', label: '消息通知', icon: 'message-square', permission: 'notice:view' },
            { page: 'marketing-content', label: '营销内容', icon: 'megaphone', permission: 'marketing:view' },
          ],
        },
        {
          label: '营销工具',
          items: [
            { page: 'marketing-coupon', label: '优惠券', icon: 'tags', permission: 'marketing:view' },
            { page: 'marketing-points', label: '积分管理', icon: 'trending-up', permission: 'marketing:view' },
            { page: 'marketing-campaign', label: '营销活动', icon: 'megaphone', permission: 'marketing:view' },
          ],
        },
      ],
    },
    funds: {
      title: '财务中心',
      groups: [
        {
          label: '资金账户',
          items: [
            { page: 'wallet-account-list', label: '客户钱包账户', icon: 'wallet', permission: 'wallet:view' },
            { page: 'wallet-open-application-list', label: '钱包开通审核', icon: 'badge-check', permission: 'wallet:view' },
            { page: 'platform-wallet-account', label: '平台钱包账户', icon: 'wallet', permission: 'finance:view' },
          ],
        },
        {
          label: '资金流水',
          items: [
            { page: 'fund-flow-list', label: '客户资金流水', icon: 'receipt', permission: 'wallet:view' },
            { page: 'recharge-order-list', label: '充值订单', icon: 'banknote', permission: 'wallet:view' },
            { page: 'withdraw-order-list', label: '提现订单', icon: 'wallet', permission: 'wallet:view' },
            { page: 'platform-flow-list', label: '平台交易流水', icon: 'receipt', permission: 'finance:view' },
          ],
        },
        {
          label: '对账与结算',
          items: [
            { page: 'channel-flow-list', label: '渠道对账单', icon: 'file-text', permission: 'finance:view' },
            { page: 'reconcile-pending', label: '待对账', icon: 'wallet', permission: 'finance:view' },
            { page: 'reconcile-diff', label: '差异处理', icon: 'alert-triangle', permission: 'finance:view' },
            { page: 'reconcile-settled', label: '对账记录', icon: 'receipt', permission: 'finance:view' },
            { page: 'invoice-list', label: '发票管理', icon: 'file-text', permission: 'invoice:view' },
          ],
        },
        {
          label: '报表统计',
          items: [
            { page: 'daily-sales-report', label: '每日销售明细', icon: 'file-text', permission: 'data:view' },
            { page: 'purchase-sales-ledger', label: '购销信息台账', icon: 'file-text', permission: 'data:view' },
          ],
        },
      ],
    },
    risk: {
      title: '风控中心',
      groups: [
        {
          label: '风险监控',
          items: [
            { page: 'risk-rule', label: '风险规则', icon: 'shield-check', permission: 'risk:view' },
            { page: 'risk-order', label: '风险订单', icon: 'alert-triangle', permission: 'risk:view' },
            { page: 'abnormal-order-list', label: '异常订单', icon: 'alert-triangle', permission: 'trade:view' },
            { page: 'risk-member-freeze', label: '客户冻结', icon: 'lock', permission: 'risk:view' },
          ],
        },
        {
          label: '客户认证',
          items: [
            { page: 'member-verify', label: '个人客户认证', icon: 'badge-check', permission: 'member:view' },
            { page: 'enterprise-verify', label: '企业客户认证', icon: 'badge-check', permission: 'enterprise:view' },
          ],
        },
      ],
    },
    system: {
      title: '系统设置',
      groups: [
        {
          label: '平台配置',
          items: [
            { page: 'biz-config-order', label: '业务配置', icon: 'sliders', permission: 'config:view' },
            { page: 'sys-dict', label: '基础数据', icon: 'database', permission: 'dict:view' },
            { page: 'sys-agreement', label: '协议文案', icon: 'file-text', permission: 'agreement:view' },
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
          label: '系统日志',
          items: [
            { page: 'audit-log', label: '操作日志', icon: 'scroll-text', permission: 'audit:view' },
          ],
        },
      ],
    },
    workspace: {
      title: '工作台',
      groups: [
        {
          label: '审批待办',
          items: [
            { page: 'approval-center', label: '审批中心', icon: 'file-text', permission: 'approval:view' },
          ],
        },
      ],
    },
  },
}
