import { createAppRouter } from '../framework/router/createAppRouter.js'
import DemoLayout from '../apps/demo/Layout.vue'
import { demoNav } from '../apps/demo/nav.js'
import { initMenus } from '../apps/demo/menu-data.js'
import '../apps/demo/mock.js'

initMenus(demoNav)

const modules = import.meta.glob('../apps/demo/pages/*.vue', { eager: true })

const pages = Object.fromEntries(
  Object.entries(modules).map(([path, module]) => {
    const name = path.split('/').pop().replace('.vue', '')
    return [name, module.default]
  })
)

export default createAppRouter({
  basePath: '/admin',
  nav: demoNav,
  pages,
  layout: DemoLayout,
  extraRoutes: [
    {
      path: 'enterprise-order-detail/:id',
      component: 'EnterpriseOrderDetail',
      title: '企业订单详情',
      group: '企业买金',
      listPath: 'enterprise-order-list',
      permission: 'enterprise:view',
    },
    {
      path: 'invoice-detail/:id',
      component: 'InvoiceDetail',
      title: '发票详情',
      group: '发票',
      listPath: 'invoice-list',
      permission: 'invoice:view',
    },
  ],
  login: { title: '登录' },
})
