function pad(n) {
  return String(n).padStart(2, '0')
}

function toDate(value) {
  if (value instanceof Date) return value
  if (value === null || value === undefined || value === '') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** 2026-10-22 */
export function formatDate(value) {
  const date = toDate(value)
  if (!date) return '-'
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 2026-10-22 14:30 */
export function formatDateTime(value) {
  const date = toDate(value)
  if (!date) return '-'
  return `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 2026-10-22 14:30:05 */
export function formatDateTimeSec(value) {
  const date = toDate(value)
  if (!date) return '-'
  return `${formatDateTime(date)}:${pad(date.getSeconds())}`
}


