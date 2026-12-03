import { watch } from 'vue'
import { useAuth } from './auth.js'

/**
 * v-permission="'user:create'" 或 v-permission="['user:edit','user:delete']"
 * 无权限时不渲染该元素；角色切换后实时重算，无需重建页面。
 */
export function setupPermissionDirective(app) {
  const { state, hasPermission } = useAuth()
  app.directive('permission', {
    mounted(el, binding) {
      const apply = () => {
        el.style.display = hasPermission(binding.value) ? '' : 'none'
      }
      apply()
      el.__permissionStop = watch(() => state.permissions, apply)
    },
    updated(el, binding) {
      el.style.display = hasPermission(binding.value) ? '' : 'none'
    },
    unmounted(el) {
      el.__permissionStop?.()
      delete el.__permissionStop
    },
  })
}
