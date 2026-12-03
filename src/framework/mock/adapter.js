let autoId = 1000

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function matchValue(rowValue, filterValue) {
  if (filterValue === '' || filterValue === null || filterValue === undefined) return true
  return String(rowValue ?? '') === String(filterValue)
}

/**
 * 内存 Mock 适配器：统一分页 / 筛选 / 延迟 / 失败率。
 * 接入真实后端时，保持 query / get / create / update / remove 签名不变，
 * 只替换内部实现即可，页面无需改动。
 *
 * const mock = createMockAdapter({ delay: 300 })
 * mock.seed('orders', [...] )
 * mock.query('orders', { page, pageSize, status: '待发货', keyword: 'SO2026' })
 */
export function createMockAdapter({ delay = 300, errorRate = 0 } = {}) {
  const tables = new Map()

  function wait() {
    if (!delay) return Promise.resolve()
    return new Promise((resolve) => setTimeout(resolve, delay))
  }

  function ensureTable(name) {
    if (!tables.has(name)) tables.set(name, [])
    return tables.get(name)
  }

  function seed(name, rows = []) {
    const list = rows.map((row) => ({ id: row.id ?? ++autoId, ...row }))
    tables.set(name, list)
    return clone(list)
  }

  async function query(name, params = {}) {
    await wait()
    if (errorRate && Math.random() < errorRate) throw new Error('Mock 请求失败')

    const {
      page = 1,
      pageSize = 10,
      keyword = '',
      sorter = null,
      ...filters
    } = params

    let rows = [...ensureTable(name)]

    if (keyword) {
      const lower = String(keyword).toLowerCase()
      rows = rows.filter((row) =>
        Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(lower))
      )
    }

    for (const [key, value] of Object.entries(filters)) {
      if (Array.isArray(value)) {
        const [start, end] = value
        if (!start && !end) continue
        rows = rows.filter((row) => {
          const raw = row[key] ?? row.createdAt
          const date = String(raw ?? '').slice(0, 10)
          if (!date) return false
          if (start && date < start) return false
          if (end && date > end) return false
          return true
        })
        continue
      }
      rows = rows.filter((row) => matchValue(row[key], value))
    }

    if (sorter?.field) {
      const { field, order = 'asc' } = sorter
      rows.sort((a, b) => {
        if (a[field] === b[field]) return 0
        const result = a[field] > b[field] ? 1 : -1
        return order === 'desc' ? -result : result
      })
    }

    const total = rows.length
    const start = (page - 1) * pageSize
    return { list: clone(rows.slice(start, start + pageSize)), total }
  }

  async function get(name, id) {
    await wait()
    const row = ensureTable(name).find((item) => String(item.id) === String(id))
    if (!row) throw new Error('记录不存在')
    return clone(row)
  }

  async function create(name, data) {
    await wait()
    const row = { id: ++autoId, createdAt: new Date().toISOString(), ...data }
    ensureTable(name).unshift(row)
    return clone(row)
  }

  async function update(name, id, data) {
    await wait()
    const list = ensureTable(name)
    const index = list.findIndex((item) => String(item.id) === String(id))
    if (index === -1) throw new Error('记录不存在')
    list[index] = { ...list[index], ...data, id: list[index].id }
    return clone(list[index])
  }

  async function remove(name, id) {
    await wait()
    const list = ensureTable(name)
    const index = list.findIndex((item) => String(item.id) === String(id))
    if (index === -1) throw new Error('记录不存在')
    list.splice(index, 1)
    return true
  }

  async function removeMany(name, ids = []) {
    await wait()
    const keys = ids.map(String)
    const list = ensureTable(name)
    const next = list.filter((item) => !keys.includes(String(item.id)))
    tables.set(name, next)
    return list.length - next.length
  }

  return { seed, query, get, create, update, remove, removeMany }
}
