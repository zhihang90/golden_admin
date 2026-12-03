let toastNode = null
let toastTimer = null

/**
 * 轻量全局提示。框架内不依赖任何 UI 库。
 * @param {string} message 文案
 * @param {number} duration 展示时长（毫秒）
 */
export function showToast(message, duration = 2000) {
  if (typeof document === 'undefined') return
  if (!toastNode) {
    toastNode = document.createElement('div')
    toastNode.className = 'toast'
    document.body.appendChild(toastNode)
  }
  toastNode.textContent = message
  toastNode.classList.remove('toast-show')
  // 触发重排，保证连续调用时动画可重放
  void toastNode.offsetWidth
  toastNode.classList.add('toast-show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastNode.classList.remove('toast-show'), duration)
}
