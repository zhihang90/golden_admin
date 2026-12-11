import { createRouter, createWebHashHistory } from 'vue-router'
import PortalPage from '../layout/PortalPage.vue'
import LoginPage from '../layout/LoginPage.vue'
import MissingPage from '../layout/MissingPage.vue'
import { useAuth } from '../permission/auth.js'
import { showToast } from '../utils/toast.js'

function pascalCase(value) {
  return String(value)
    .split(/[-_/]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

function firstPageOf(nav) {
  for (const menu of Object.values(nav.menus || {})) {
    for (const group of menu.groups || []) {
      for (const item of group.items || []) {
        if (item.page) return item.page
      }
    }
  }
  return ''
}

function resolveComponent(pages, name) {
  if (!name) return null
  return pages?.[name] || null
}

/**
 * 根据导航配置自动生成路由，避免菜单与 router/index.js 双份维护。
 *
 * 首页约定：
 *   nav.workspace = { label: '首页', page: 'workspace' }
 *   自动作为 basePath 的第一个子路由（组件为 PortalPage），
 *   同时会在 tabs 最前面隐式插入 key='workspace' 的 tab（由 AppShell 识别并渲染）。
 *
 * @param {object} options
 * @param {string} options.basePath 业务根路径，例如 '/admin'
 * @param {object} options.nav 导航配置
 * @param {object} options.pages 页面映射 { UserList: Component }
 * @param {object} options.layout 应用外壳组件（通常是 AppShell 的薄封装）
 * @param {Array} options.extraRoutes 菜单之外的页面（详情页等）
 * @param {object} [options.login] 登录页配置；传入即启用「未登录跳转登录」
 *   { path?: 'login', title?: '登录', component?: 组件, props?: 额外 props }
 */
export function createAppRouter({ basePath, nav, pages = {}, layout, extraRoutes = [], login = null }) {
  const children = []
  const usedPaths = new Set()

  function addRoute({ path, component, title, group, listPath, permission, name, props }) {
    const normalizedPath = path.startsWith('/') ? path.slice(1) : path
    if (!normalizedPath || usedPaths.has(normalizedPath)) return
    usedPaths.add(normalizedPath)
    const routeName = name || normalizedPath
    children.push({
      path: normalizedPath,
      name: routeName,
      component: component || MissingPage,
      props,
      meta: {
        title: title || '',
        group: group || '',
        listPath: listPath || '',
        permission: permission || '',
      },
    })
  }

  // 首页作为 basePath 下的第一个子路由
  if (nav.workspace) {
    addRoute({
      path: nav.workspace.page || 'workspace',
      component: pages?.Workspace || PortalPage,
      title: nav.workspace.label || '首页',
      props: { basePath, embedded: true },
      name: 'workspace',
    })
  }

  for (const menu of Object.values(nav.menus || {})) {
    for (const group of menu.groups || []) {
      for (const item of group.items || []) {
        if (!item.page) continue
        const component = resolveComponent(pages, item.component || pascalCase(item.page))
        if (!component) {
          console.warn(`[anshenghua-gold-admin] 未找到页面组件：${item.component || pascalCase(item.page)}（菜单：${item.label}）`)
        }
        addRoute({
          path: item.page,
          component,
          title: item.label,
          group: group.label || menu.title,
          listPath: item.listPath,
          permission: item.permission,
          name: item.name,
        })
      }
    }
  }

  for (const route of extraRoutes) {
    const component =
      typeof route.component === 'string' ? resolveComponent(pages, route.component) : route.component
    if (!component) {
      console.warn(`[anshenghua-gold-admin] 未找到页面组件：${route.component}（路由：${route.path}）`)
    }
    addRoute({ ...route, component })
  }

  const workspacePath = nav.workspace ? `${basePath}/${nav.workspace.page || 'workspace'}` : ''
  const firstPage = firstPageOf(nav)
  const fallbackPath = firstPage ? `${basePath}/${firstPage}` : basePath
  const homePath = workspacePath || fallbackPath
  const loginPath = login ? `${basePath}/${login.path || 'login'}` : ''

  const routes = [
    { path: '/', redirect: homePath },
    ...(login
      ? [
          {
            path: loginPath,
            name: 'login',
            component: login.component || LoginPage,
            props: {
              brand: nav.brand,
              homePath,
              ...(login.props || {}),
            },
            meta: { title: login.title || '登录' },
          },
        ]
      : []),
    {
      path: basePath,
      component: layout,
      children,
      redirect: `${basePath}/workspace`,
    },
    { path: '/:pathMatch(.*)*', redirect: homePath },
  ]

  const router = createRouter({
    history: createWebHashHistory(),
    routes,
  })

  router.beforeEach((to) => {
    const { state, hasPermission } = useAuth()

    if (loginPath) {
      if (to.path === loginPath) return state.loggedIn ? homePath : true
      if (!state.loggedIn) {
        return {
          path: loginPath,
          query: to.path === homePath ? {} : { redirect: to.fullPath },
        }
      }
    }

    if (to.meta?.permission && !hasPermission(to.meta.permission)) {
      if (to.path === homePath) return false
      showToast('当前角色无访问权限')
      return homePath
    }
    return true
  })

  router.afterEach((to) => {
    const brand = nav.brand?.name || '安盛华·黄金业务经营管理系统'
    document.title = to.meta?.title ? `${to.meta.title} · ${brand}` : brand
  })

  return router
}
