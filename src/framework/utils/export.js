import { showToast } from './toast.js'

/** 导出 Excel（原型演示）：不生成真实文件，提示导出范围与当前筛选一致 */
export function exportExcel(label = '列表数据') {
  showToast(`已导出当前筛选范围的${label}（演示）`)
}
