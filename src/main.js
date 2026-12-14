import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'
import ProSelect from './framework/components/ProSelect.vue'
import { setupPermissionDirective } from './framework/permission/directive.js'
import { initAuth } from './framework/permission/auth.js'
import { initTheme } from './framework/theme/index.js'
import './styles/tokens.css'
import './styles/base.css'

initTheme()
initAuth()

const app = createApp(App)
app.use(router)
app.component('ProSelect', ProSelect)
setupPermissionDirective(app)
app.mount('#app')
