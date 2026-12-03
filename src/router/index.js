import { createAppRouter } from '../framework/router/createAppRouter.js'
import DemoLayout from '../apps/demo/Layout.vue'
import { demoNav } from '../apps/demo/nav.js'
import '../apps/demo/mock.js'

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
  extraRoutes: [],
  login: { title: '登录' },
})
