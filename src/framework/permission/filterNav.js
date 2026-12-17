import { canAccess } from './auth.js'

/**
 * 按权限过滤导航配置，返回新的 nav 对象（不修改原对象）。
 * 支持 tab / group / item 三级上的 roles 与 permission 字段。
 * 过滤后没有可见菜单项的 tab 会被移除。
 */
export function filterNav(nav, check = canAccess) {
  const sourceTabs = nav.tabs || []
  const tabs = []
  const menus = {}

  for (const tab of sourceTabs) {
    if (!check(tab)) continue
    const menu = nav.menus?.[tab.key]
    if (!menu) continue

    const groups = (menu.groups || [])
      .filter((group) => check(group))
      .map((group) => ({
        ...group,
        items: (group.items || []).filter((item) => check(item)),
      }))
      .filter((group) => group.items.length > 0)

    if (!groups.length) continue
    tabs.push(tab)
    menus[tab.key] = { ...menu, groups }
  }

  // 工作台子菜单（如审批中心）不占一级 tab，但同样按权限过滤
  if (nav.workspace && nav.menus?.workspace) {
    const groups = (nav.menus.workspace.groups || [])
      .filter((group) => check(group))
      .map((group) => ({
        ...group,
        items: (group.items || []).filter((item) => check(item)),
      }))
      .filter((group) => group.items.length > 0)
    if (groups.length) menus.workspace = { ...nav.menus.workspace, groups }
  }

  return { ...nav, tabs, menus }
}
