import { computed, ref } from 'vue'
import { mock } from './mock.js'
import { demoNav } from './nav.js'

/**
 * 菜单数据：左侧导航的唯一数据源。
 * 启动时按 nav.js 的结构初始化「系统管理 → 菜单管理」，
 * 之后导航以菜单的启用 / 停用状态为准，停用的目录连同子项整体不展示。
 */

const STORAGE_KEY = 'anshenghua-gold-admin:menus:v70'

/** 本期停用的页面菜单：无 */
const DISABLED_PAGES = []

/** 页面内的按钮权限，仅登记常用写操作，便于在菜单管理中查看与停用 */
const MENU_BUTTONS = {
  'product-list': [
    { name: '新增商品', permission: 'product:create' },
    { name: '编辑商品', permission: 'product:edit' },
    { name: '新增分类', permission: 'product:create' },
    { name: '编辑分类', permission: 'product:edit' },
  ],
  'supplier-list': [
    { name: '新增供应商', permission: 'product:edit' },
    { name: '编辑供应商', permission: 'product:edit' },
    { name: '停用/启用供应商', permission: 'product:edit' },
  ],
  'inventory-overview': [],
  'warehouse-archive': [
    { name: '编辑仓库', permission: 'product:edit' },
  ],
  'product-inbound': [{ name: '新建入库单', permission: 'product:edit' }],
  'product-outbound': [{ name: '新建出库单', permission: 'product:edit' }],
  'product-stocktake': [{ name: '新建盘点单', permission: 'product:edit' }],
  'sale-order-list': [],
  'delivery-pending': [{ name: '确认发货', permission: 'logistics:ship' }],
  'abnormal-order-list': [{ name: '处理异常单', permission: 'trade:edit' }],
  'enterprise-order-list': [{ name: '查看详情', permission: 'enterprise:view' }],
  'enterprise-verify-record': [
    { name: '查看详情', permission: 'enterprise:view' },
    { name: '登记误核销', permission: 'enterprise:misverify' },
  ],
  'enterprise-verify': [
    { name: '受理', permission: 'enterprise:verify' },
    { name: '初审通过', permission: 'enterprise:verify' },
    { name: '初审驳回', permission: 'enterprise:verify' },
    { name: '发起打款', permission: 'enterprise:verify' },
    { name: '重新发起打款', permission: 'enterprise:verify' },
  ],
  'invoice-list': [
    { name: '上传发票', permission: 'invoice:upload' },
    { name: '更新开票状态', permission: 'invoice:update' },
    { name: '红冲登记', permission: 'invoice:redflush' },
  ],
  'recharge-order-list': [
    { name: '补登到账', permission: 'wallet:audit' },
    { name: '标记失败', permission: 'wallet:audit' },
  ],
  'withdraw-order-list': [
    { name: '确认成功', permission: 'wallet:audit' },
    { name: '补登记失败', permission: 'wallet:audit' },
  ],
  'fund-flow-list': [{ name: '导出流水', permission: 'wallet:export' }],
  'platform-wallet-account': [{ name: '导出流水', permission: 'wallet:export' }],
  'price-alert-subscription': [
    { name: '强制取消订阅', permission: 'market:edit' },
  ],
  'price-alert-delivery': [
    { name: '重发失败', permission: 'market:edit' },
    { name: '导出记录', permission: 'market:view' },
  ],
  'sge-quote': [
    { name: '上金所下单', permission: 'market:edit' },
    { name: '撤销委托', permission: 'market:edit' },
  ],
  'menu-list': [
    { name: '新增菜单', permission: 'menu:create' },
    { name: '启用停用', permission: 'menu:edit' },
    { name: '删除菜单', permission: 'menu:delete' },
  ],
  'user-list': [
    { name: '新增账号', permission: 'user:create' },
    { name: '编辑账号', permission: 'user:edit' },
    { name: '删除账号', permission: 'user:delete' },
  ],
  'role-list': [
    { name: '新增角色', permission: 'role:create' },
    { name: '配置权限', permission: 'role:edit' },
    { name: '删除角色', permission: 'role:delete' },
  ],
  'org-list': [
    { name: '新增部门', permission: 'org:create' },
    { name: '编辑部门', permission: 'org:edit' },
    { name: '删除部门', permission: 'org:delete' },
  ],
  'risk-order': [{ name: '处理风险单', permission: 'risk:edit' }],
  'risk-member-freeze': [{ name: '冻结会员', permission: 'member:freeze' }],
  'sys-notice': [
    { name: '新建通知', permission: 'notice:create' },
    { name: '编辑通知', permission: 'notice:edit' },
    { name: '发送/撤回通知', permission: 'notice:send' },
  ],
  'sys-agreement': [
    { name: '编辑协议', permission: 'agreement:edit' },
    { name: '发布/下线协议', permission: 'agreement:publish' },
  ],
  'sys-dict': [{ name: '维护基础数据', permission: 'dict:edit' }],
  'biz-config-order': [{ name: '修改配置', permission: 'config:edit' }],
  'approval-center': [
    { name: '提交审核', permission: 'approval:submit' },
    { name: '撤回审批', permission: 'approval:submit' },
    { name: '审批通过', permission: 'approval:audit' },
    { name: '驳回审批', permission: 'approval:audit' },
  ],
}

function bySort(a, b) {
  return Number(a.sort || 0) - Number(b.sort || 0)
}

/** 按 nav.js 结构生成菜单树（目录 → 菜单 → 按钮） */
function buildMenuRecords(nav = demoNav) {
  const rows = []
  const now = new Date().toISOString()

  function appendTab(tabKey, tabLabel, menu, sort) {
    const tabId = `dir:${tabKey}`
    rows.push({
      id: tabId,
      code: tabKey,
      name: tabLabel,
      type: '目录',
      parentId: 0,
      parentName: '-',
      level: 1,
      path: '/admin',
      permission: '',
      icon: '',
      sort,
      status: '启用',
      createdAt: now,
    })

    ;(menu?.groups || []).forEach((group, groupIndex) => {
      const groupId = `group:${tabKey}:${groupIndex}`
      rows.push({
        id: groupId,
        code: `group:${tabKey}:${groupIndex}`,
        name: group.label,
        type: '目录',
        parentId: tabId,
        parentName: tabLabel,
        level: 2,
        path: '',
        permission: '',
        icon: '',
        sort: groupIndex + 1,
        status: '启用',
        createdAt: now,
      })

      ;(group.items || []).forEach((item, itemIndex) => {
        if (!item.page) return
        const menuId = `menu:${item.page}`
        rows.push({
          id: menuId,
          code: item.page,
          name: item.label,
          type: '菜单',
          parentId: groupId,
          parentName: group.label,
          level: 3,
          path: `/admin/${item.page}`,
          permission: item.permission || '',
          icon: item.icon || '',
          component: item.component || '',
          sort: itemIndex + 1,
          status: DISABLED_PAGES.includes(item.page) ? '停用' : '启用',
          createdAt: now,
        })

        ;(MENU_BUTTONS[item.page] || []).forEach((button, buttonIndex) => {
          rows.push({
            id: `btn:${item.page}:${buttonIndex}`,
            code: `btn:${item.page}:${buttonIndex}`,
            name: button.name,
            type: '按钮',
            parentId: menuId,
            parentName: item.label,
            level: 4,
            path: '',
            permission: button.permission,
            icon: '',
            sort: buttonIndex + 1,
            status: '启用',
            createdAt: now,
          })
        })
      })
    })
  }

  if (nav.workspace) {
    appendTab('workspace', nav.workspace.label || '工作台', nav.menus?.workspace, 1)
  }
  nav.tabs.forEach((tab, tabIndex) => {
    appendTab(tab.key, tab.label, nav.menus?.[tab.key], tabIndex + 2)
  })

  return rows
}

/** 按菜单记录重建导航；停用的目录或菜单不进入导航 */
function buildNavFromMenus(records = [], baseNav = demoNav) {
  const enabled = records.filter((row) => row.status === '启用')
  const tabs = []
  const menus = {}

  enabled
    .filter((row) => row.type === '目录' && Number(row.level) === 1)
    .sort(bySort)
    .forEach((tab) => {
      const groups = enabled
        .filter((row) => row.type === '目录' && Number(row.level) === 2 && String(row.parentId) === String(tab.id))
        .sort(bySort)
        .map((group) => ({
          label: group.name,
          items: enabled
            .filter((row) => row.type === '菜单' && String(row.parentId) === String(group.id))
            .sort(bySort)
            .map((item) => ({
              page: item.code,
              label: item.name,
              icon: item.icon,
              permission: item.permission,
              ...(item.component ? { component: item.component } : {}),
            })),
        }))
        .filter((group) => group.items.length)

      if (!groups.length) return
      tabs.push({ key: tab.code, label: tab.name })
      // landing 不在菜单记录里维护，仍取导航配置，保证默认落地页不因重建导航而丢失
      const landing = baseNav.menus?.[tab.code]?.landing
      menus[tab.code] = { title: tab.name, groups, ...(landing ? { landing } : {}) }
    })

  return { ...baseNav, tabs, menus }
}

function readSaved() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const rows = raw ? JSON.parse(raw) : null
    return Array.isArray(rows) && rows.length ? rows : null
  } catch {
    return null
  }
}

function persist() {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(menuRecords.value))
}

const menuRecords = ref([])

/** 启动时调用：首次按 nav.js 生成，后续读取已保存的菜单状态 */
export function initMenus(nav = demoNav) {
  const rows = readSaved() || buildMenuRecords(nav)
  mock.seed('menus', rows)
  menuRecords.value = rows.map((row) => ({ ...row }))
}

/** 菜单管理改动后调用：刷新导航并持久化 */
export async function reloadMenus() {
  const result = await mock.query('menus', { page: 1, pageSize: 10000 })
  menuRecords.value = result.list.map((row) => ({ ...row }))
  persist()
}

export const managedNav = computed(() => buildNavFromMenus(menuRecords.value))
