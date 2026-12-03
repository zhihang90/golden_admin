import { onMounted, ref } from 'vue'
import { showToast } from './toast.js'

/**
 * 列表数据加载组合函数。
 * fetcher 接收 { page, pageSize, ...filters }，需返回 { list, total }。
 *
 * const table = useTable({ fetcher: (params) => api.queryOrders(params) })
 * table.search({ status: '待发货' })
 */
export function useTable({ fetcher, pageSize = 10, immediate = true } = {}) {
  const rows = ref([])
  const total = ref(0)
  const loading = ref(false)
  const page = ref(1)
  const size = ref(pageSize)
  const filters = ref({})

  let requestId = 0

  async function load() {
    if (typeof fetcher !== 'function') return
    const currentId = ++requestId
    loading.value = true
    try {
      const result = await fetcher({ page: page.value, pageSize: size.value, ...filters.value })
      if (currentId !== requestId) return
      rows.value = result?.list || []
      total.value = result?.total || 0
    } catch (error) {
      if (currentId === requestId) {
        console.error('[useTable]', error)
        showToast('数据加载失败，请重试')
      }
    } finally {
      if (currentId === requestId) loading.value = false
    }
  }

  function search(values = {}) {
    filters.value = { ...values }
    page.value = 1
    return load()
  }

  function refresh() {
    return load()
  }

  function changePage(next) {
    page.value = next
    return load()
  }

  function changePageSize(next) {
    size.value = next
    page.value = 1
    return load()
  }

  onMounted(() => {
    if (immediate) load()
  })

  return {
    rows,
    total,
    loading,
    page,
    size,
    filters,
    load,
    search,
    refresh,
    changePage,
    changePageSize,
  }
}
