/**
 * 金额格式化：zh-CN 千分位 + 小数位控制。
 * 空值 / 0 / NaN 兜底为 0，负数保留负号。
 * minDigits 缺省时与 maxDigits 相同，即固定小数位；
 * 需要「整数不补零」时传 { minDigits: 0, maxDigits: 2 }，需要取整时传 { maxDigits: 0 }。
 */
export function formatMoney(value, { minDigits, maxDigits = 2 } = {}) {
  return Number(value || 0).toLocaleString('zh-CN', {
    minimumFractionDigits: minDigits ?? maxDigits,
    maximumFractionDigits: maxDigits,
  })
}
