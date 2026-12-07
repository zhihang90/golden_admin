import { computed, ref } from 'vue'
import { mock } from './mock.js'
import { demoNav } from './nav.js'

/**
 * 菜单数据：左侧导航的唯一数据源。
 * 启动时按 nav.js 的结构初始化「系统管理 → 菜单管理」，
 * 之后导航以菜单的启用 / 停用状态为准，停用的目录连同子项整体不展示。
 */

const STORAGE_KEY = 'anshenghua-gold-admin:menus:v12'

/** 本期停用的页面菜单：营销工具的优惠券、积分、活动，以及「风控中心」报表分组的 4 个页面 */
const DISABLED_PAGES = [
  'marketing-coupon',
  'marketing-points',
  'marketing-campaign',
  'finance-sale-reconcile',
  'finance-refund',
  'data-sale-report',
]

/** 页面内的按钮权限，仅登记常用写操作，便于在菜单管理中查看与停用 */
const MENU_BUTTONS = {
  'sale-order-list': [],
  'sale-aftersale': [
    { name: '受理售后', permission: 'trade:audit' },
    { name: '完成退款', permission: 'trade:audit' },
  ],
  'delivery-pending': [{ name: '确认发货', permission: 'logistics:ship' }],
  'abnormal-order-list': [{ name: '处理异常单', permission: 'trade:edit' }],
  'enterprise-order-list': [{ name: '查看详情', permission: 'enterprise:view' }],
  'enterprise-mis-verify': [{ name: '登记误核销', permission: 'enterprise:misverify' }],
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
  'price-alert-strategy': [
    { name: '新增策略', permission: 'market:edit' },
    { name: '启用停用', permission: 'market:edit' },
    { name: '智能提醒设置', permission: 'market:edit' },
  ],
  'price-alert-subscription': [
    { name: '强制取消订阅', permission: 'market:edit' },
  ],
  'price-alert-delivery': [
    { name: '重发失败', permission: 'market:edit' },
    { name: '导出记录', permission: 'market:view' },
  ],
  'menu-list': [
    { name: '新增菜单', permission: 'menu:create' },
    { name: '启用停用', permission: 'menu:edit' },
  ],
}

function bySort(a, b) {
  return Number(a.sort || 0) - Number(b.sort || 0)
}

/** 按 nav.js 结构生成菜单树（目录 → 菜单 → 按钮） */
function buildMenuRecords(nav = demoNav) {
  const rows = []
  const now = new Date().toISOString()

  nav.tabs.forEach((tab, tabIndex) => {
    const tabId = `dir:${tab.key}`
    rows.push({
      id: tabId,
      code: tab.key,
      name: tab.label,
      type: '目录',
      parentId: 0,
      parentName: '-',
      level: 1,
      path: '/admin',
      permission: '',
      icon: '',
      sort: tabIndex + 1,
      status: '启用',
      createdAt: now,
    })

    const menu = nav.menus?.[tab.key]
    ;(menu?.groups || []).forEach((group, groupIndex) => {
      const groupId = `group:${tab.key}:${groupIndex}`
      rows.push({
        id: groupId,
        code: `group:${tab.key}:${groupIndex}`,
        name: group.label,
        type: '目录',
        parentId: tabId,
        parentName: tab.label,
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
      menus[tab.code] = { title: tab.name, groups }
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
