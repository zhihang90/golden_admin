/**
 * 导航配置：菜单、路由、面包屑都从这里派生。
 * 新增页面只需要 1) 在 pages 下建组件 2) 在这里加一条 item。
 * workspace 由框架自动处理，其它 tab 按 menus + groups + items 配置。
 *
 * 一级按「运营职能中心」组织（参考主流电商后台），业务差异在二级分组体现。
 * 尚未开发的菜单项不写 component 即可，路由会自动落到 MissingPage 占位；开发时再补 component。
 */
export const demoNav = {
  brand: {
    logo: '安',
    name: '安盛华黄金运营管理平台',
    description: '黄金销售业务运营管理平台',
  },
  defaultTab: 'workspace',
  workspace: {
    label: '工作台',
    page: 'workspace',
    icon: 'home',
  },
  tabs: [
    { key: 'product', label: '商品中心' },
    { key: 'trade', label: '交易中心' },
    { key: 'member', label: '会员中心' },
    { key: 'marketing', label: '营销中心' },
    { key: 'report', label: '运营报表' },
    { key: 'risk', label: '风控中心' },
    { key: 'system', label: '系统管理' },
  ],
  menus: {
    product: {
      title: '商品中心',
      groups: [
        {
          label: '投资金商品',
          items: [
            { page: 'product-list', label: '商品管理', icon: 'package', permission: 'product:view' },
            { page: 'product-category', label: '商品分类', icon: 'tags', permission: 'product:view' },
            { page: 'product-stock', label: '库存调整', icon: 'box', permission: 'product:view' },
          ],
        },
        {
          label: '金价与定价',
          items: [
            { page: 'price-realtime', label: '实时金价', icon: 'coins', permission: 'product:view' },
            { page: 'price-sale-premium', label: '销售溢价规则', icon: 'percent', permission: 'product:view' },
          ],
        },
      ],
    },
    trade: {
      title: '交易中心',
      groups: [
        {
          label: '销售订单',
          items: [
            { page: 'sale-order-list', label: '销售订单', icon: 'shopping-cart', permission: 'trade:view' },
            { page: 'sale-aftersale', label: '售后管理', icon: 'package-check', permission: 'trade:view' },
          ],
        },
        {
          label: '销售发货',
          items: [
            { page: 'delivery-pending', label: '待发货', icon: 'truck', permission: 'logistics:view' },
            { page: 'delivery-record', label: '发货记录', icon: 'package-check', permission: 'logistics:view' },
          ],
        },
      ],
    },
    member: {
      title: '会员中心',
      groups: [
        {
          label: '会员',
          items: [
            { page: 'member-list', label: '会员列表', icon: 'users', permission: 'member:view' },
            { page: 'member-verify', label: '实名认证核验', icon: 'badge-check', permission: 'member:view' },
            { page: 'member-level-individual', component: 'MemberLevelManage', label: '个人用户等级', icon: 'trophy', permission: 'member:view' },
            { page: 'member-level-enterprise', component: 'MemberLevelManage', label: '企业用户等级', icon: 'building', permission: 'member:view' },
          ],
        },
      ],
    },
    marketing: {
      title: '营销中心',
      groups: [
        {
          label: '营销工具',
          items: [
            { page: 'marketing-content', label: '内容管理', icon: 'megaphone', permission: 'marketing:view' },
            { page: 'marketing-coupon', label: '优惠券', icon: 'tags', permission: 'marketing:view' },
            { page: 'marketing-points', label: '积分', icon: 'trending-up', permission: 'marketing:view' },
            { page: 'marketing-campaign', label: '活动', icon: 'megaphone', permission: 'marketing:view' },
          ],
        },
      ],
    },
    report: {
      title: '运营报表',
      groups: [
        {
          label: '销售结算',
          items: [
            { page: 'finance-sale-reconcile', label: '销售对账', icon: 'wallet', permission: 'finance:view' },
            { page: 'finance-refund', label: '退款流水', icon: 'receipt', permission: 'finance:view' },
          ],
        },
        {
          label: '经营报表',
          items: [
            { page: 'data-dashboard', label: '经营看板', icon: 'bar-chart-3', permission: 'data:view' },
            { page: 'data-sale-report', label: '销售报表', icon: 'file-text', permission: 'data:view' },
          ],
        },
      ],
    },
    risk: {
      title: '风控中心',
      groups: [
        {
          label: '风控',
          items: [
            { page: 'risk-rule', label: '风控规则', icon: 'shield-check', permission: 'risk:view' },
            { page: 'risk-order', label: '风控订单', icon: 'alert-triangle', permission: 'risk:view' },
            { page: 'risk-audit', label: '操作审计', icon: 'scroll-text', permission: 'risk:view' },
            { page: 'risk-member-freeze', label: '会员冻结', icon: 'lock', permission: 'risk:view' },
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
          ],
        },
        {
          label: '平台配置',
          items: [
            { page: 'menu-list', label: '菜单管理', icon: 'menu', permission: 'menu:view' },
            { page: 'sys-agreement', label: '协议文案', icon: 'file-text', permission: 'agreement:view' },
            { page: 'sys-dict', label: '数据字典', icon: 'database', permission: 'dict:view' },
            { page: 'sys-notice', label: '消息通知', icon: 'message-square', permission: 'notice:view' },
          ],
        },
        {
          label: '开发辅助',
          items: [
            { page: 'components', label: '组件示例', icon: 'layout-grid', permission: 'components:view' },
            { page: 'system-feature-list', label: '功能列表', icon: 'list', permission: 'features:view' },
          ],
        },
      ],
    },
  },
}
