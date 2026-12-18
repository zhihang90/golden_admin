<template>
  <div class="pro-table">
    <div v-if="$slots.toolbar || columnSetting" class="table-head">
      <div class="table-toolbar">
        <slot name="toolbar" />
      </div>
      <details v-if="columnSetting" class="col-setting">
        <summary class="btn btn-sm">列设置</summary>
        <div class="col-panel">
          <label v-for="col in columns" :key="col.key" class="col-option">
            <input
              type="checkbox"
              :checked="visibleMap[col.key] !== false"
              @change="toggleColumn(col.key)"
            />
            <span>{{ col.label }}</span>
          </label>
        </div>
      </details>
    </div>

    <div v-if="selectable && selectedRows.length" class="batch-bar">
      <span class="batch-count">已选 {{ selectedRows.length }} 项</span>
      <div class="batch-actions">
        <slot name="batch" :rows="selectedRows" :clear="clearSelection" />
      </div>
      <button class="btn btn-text" type="button" @click="clearSelection">取消选择</button>
    </div>

    <div class="table-wrap" :style="{ maxHeight: maxHeightValue }">
      <table class="data-table" :style="{ minWidth: tableMinWidth }">
        <thead>
          <tr>
            <th v-if="selectable" class="col-check">
              <input
                type="checkbox"
                :checked="allSelected"
                :indeterminate.prop="someSelected"
                @change="toggleAll"
              />
            </th>
            <th v-if="expandable" class="col-expand"></th>
            <th v-if="indexColumn" class="col-index">序号</th>
            <th
              v-for="col in visibleColumns"
              :key="col.key"
              :style="columnStyle(col)"
              :class="[alignClass(col), fixedClass(col), monospacedClass(col)]"
            >
              <span class="th-cell-inner">
                <span>{{ col.label }}</span>
                <InfoTip v-if="col.tip" :text="col.tip" />
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          <!-- 骨架屏：无数据加载时显示 -->
          <template v-if="loading && data.length === 0">
            <tr v-for="i in skeletonRowCount" :key="`sk-${i}`" class="skeleton-row">
              <td v-if="selectable"><span class="sk-line sk-box"></span></td>
              <td v-if="expandable"><span class="sk-line sk-box"></span></td>
              <td v-if="indexColumn" class="col-index"><span class="sk-line" style="width: 60%"></span></td>
              <td v-for="col in visibleColumns" :key="`sk-${i}-${col.key}`">
                <span class="sk-line" :style="{ width: skeletonWidth(col, i) }"></span>
              </td>
            </tr>
          </template>
          <tr v-else-if="data.length === 0">
            <td :colspan="colSpan">
              <slot name="empty">
                <div class="empty">
                  <svg class="empty-svg" viewBox="0 0 120 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <rect x="16" y="20" width="88" height="64" rx="6" stroke="currentColor" stroke-width="1.5"/>
                    <path d="M16 34h88" stroke="currentColor" stroke-width="1.5"/>
                    <rect x="30" y="46" width="36" height="3" rx="1.5" fill="currentColor" opacity="0.4"/>
                    <rect x="30" y="55" width="52" height="3" rx="1.5" fill="currentColor" opacity="0.3"/>
                    <rect x="30" y="64" width="28" height="3" rx="1.5" fill="currentColor" opacity="0.3"/>
                  </svg>
                  <span>{{ emptyText }}</span>
                </div>
              </slot>
            </td>
          </tr>
          <template v-else>
            <template v-for="(row, index) in data" :key="row[rowKey]">
              <tr
                class="data-row"
                :class="{ 'is-selected': isSelected(row), 'is-expanded': isExpanded(row), 'row-alt': index % 2 === 0 }"
              >
                <td v-if="selectable" class="col-check">
                  <input v-if="isRowSelectable(row)" type="checkbox" :checked="isSelected(row)" @change="toggleRow(row)" />
                </td>
                <td v-if="expandable" class="col-expand">
                  <button
                    type="button"
                    class="expand-btn"
                    :class="{ 'is-open': isExpanded(row) }"
                    :aria-expanded="isExpanded(row)"
                    :aria-label="isExpanded(row) ? '收起规格' : '展开规格'"
                    @click="toggleExpand(row)"
                  >
                    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </button>
                </td>
                <td v-if="indexColumn" class="col-index">{{ rowNumbers.get(row[rowKey]) ?? '' }}</td>
                <td
                  v-for="col in visibleColumns"
                  :key="col.key"
                  :style="columnStyle(col)"
                  :class="[alignClass(col), fixedClass(col), monospacedClass(col)]"
                >
                  <slot :name="`cell-${col.key}`" :row="row" :value="row[col.key]" :index="index">
                    {{ formatCell(col, row) }}
                  </slot>
                </td>
              </tr>
              <tr v-if="expandable && isExpanded(row)" :key="`${row[rowKey]}-expand`" class="expand-tr">
                <td :colspan="colSpan" class="expand-td">
                  <slot name="expanded" :row="row" :index="index" />
                </td>
              </tr>
            </template>
          </template>
        </tbody>
        <tfoot v-if="summary" class="table-summary">
          <tr>
            <td v-if="selectable" class="col-check"></td>
            <td v-if="expandable" class="col-expand"></td>
            <td v-if="indexColumn" class="col-index"><strong>合计</strong></td>
            <td
              v-for="(col, idx) in visibleColumns"
              :key="col.key"
              :style="columnStyle(col)"
              :class="[alignClass(col), monospacedClass(col)]"
            >
              <strong v-if="!indexColumn && idx === 0">合计</strong>
              <template v-else-if="summary[col.key] !== undefined && summary[col.key] !== null">{{ formatCell(col, summary) }}</template>
              <span v-else class="summary-empty">—</span>
            </td>
          </tr>
        </tfoot>
      </table>
      <div v-if="loading && data.length > 0" class="table-mask">
        <span class="spinner"></span>
      </div>
    </div>

    <div v-if="showPager" class="pager">
      <span class="pager-total">共 {{ total }} 条</span>
      <div class="pager-pages">
        <button class="page-btn" type="button" :disabled="page <= 1" @click="goToPage(page - 1)">上一页</button>
        <template v-for="(item, index) in pageList" :key="`${item}-${index}`">
          <button
            v-if="typeof item === 'number'"
            class="page-btn"
            :class="{ active: item === page }"
            type="button"
            @click="goToPage(item)"
          >{{ item }}</button>
          <span v-else class="page-ellipsis">…</span>
        </template>
        <button class="page-btn" type="button" :disabled="page >= totalPages" @click="goToPage(page + 1)">下一页</button>
      </div>
      <div class="pager-size">
        <span>每页</span>
        <ProSelect class="page-size" :model-value="pageSize" @update:model-value="changePageSize">
          <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
        </ProSelect>
        <span>条</span>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 数据表格。分页为受控模式：page / pageSize / total 由页面传入，
 * 翻页与切换条数通过 update:page / update:pageSize 事件回传。
 *
 * columns: [{ key, label, width?, minWidth?, align?, fixed?, formatter?(value, row) }]
 * fixed: 'right' 固定列，横向滚动时不随内容移动；key 为 actions 的列默认固定
 * 单元格自定义：<template #cell-status="{ row }">...</template>
 */
import { computed, ref, watch } from 'vue'
import InfoTip from './InfoTip.vue'

const props = defineProps({
  columns: { type: Array, required: true },
  data: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  rowKey: { type: String, default: 'id' },
  selectable: { type: Boolean, default: false },
  rowSelectable: { type: Function, default: null },
  expandable: { type: Boolean, default: false },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 10 },
  total: { type: Number, default: 0 },
  showPager: { type: Boolean, default: true },
  pageSizes: { type: Array, default: () => [10, 20, 50] },
  emptyText: { type: String, default: '暂无数据' },
  columnSetting: { type: Boolean, default: true },
  maxHeight: { type: [String, Number], default: '' },
  summary: { type: Object, default: null },
  indexColumn: { type: Boolean, default: true },
})

const emit = defineEmits(['update:page', 'update:pageSize', 'selection-change'])

const visibleMap = ref({})
const selectedKeys = ref([])
const expandedKeys = ref([])

const visibleColumns = computed(() => props.columns.filter((col) => visibleMap.value[col.key] !== false))
const colSpan = computed(
  () => visibleColumns.value.length + (props.selectable ? 1 : 0) + (props.expandable ? 1 : 0) + (props.indexColumn ? 1 : 0)
)

/** 序号跨页连续：分组行（SPU / 分类父行）不占序号 */
const rowNumbers = computed(() => {
  const map = new Map()
  let seq = (props.page - 1) * props.pageSize
  props.data.forEach((row) => {
    if (row.group === true) {
      map.set(row[props.rowKey], '')
      return
    }
    seq += 1
    map.set(row[props.rowKey], seq)
  })
  return map
})
const skeletonRowCount = 5

// 骨架屏每行宽度伪随机但稳定（按 col.key + i 哈希）
function skeletonWidth(col, i) {
  const hash = (col.key + i).split('').reduce((s, c) => s + c.charCodeAt(0), 0)
  const widths = ['42%', '55%', '68%', '38%', '72%']
  return widths[hash % widths.length]
}
const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))

const maxHeightValue = computed(() => {
  if (!props.maxHeight) return ''
  return typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight
})

const tableMinWidth = computed(() => {
  const width = visibleColumns.value.reduce((sum, col) => sum + (col.width || col.minWidth || 120), 0)
  return `${width + (props.selectable ? 44 : 0) + (props.expandable ? 40 : 0) + (props.indexColumn ? 64 : 0)}px`
})

const selectedRows = computed(() =>
  props.data.filter((row) => selectedKeys.value.includes(row[props.rowKey]))
)
// rowSelectable 用于树形列表：分类等分组行不参与勾选
const selectableRows = computed(() =>
  props.rowSelectable ? props.data.filter((row) => props.rowSelectable(row)) : props.data
)
const allSelected = computed(() =>
  selectableRows.value.length > 0 && selectableRows.value.every((row) => selectedKeys.value.includes(row[props.rowKey]))
)
const someSelected = computed(() => selectedRows.value.length > 0 && !allSelected.value)

const pageList = computed(() => {
  const total = totalPages.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const current = props.page
  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('...')
  for (let i = start; i <= end; i += 1) pages.push(i)
  if (end < total - 1) pages.push('...')
  pages.push(total)
  return pages
})

watch(
  () => props.data,
  () => {
    const validKeys = props.data.map((row) => row[props.rowKey])
    const next = selectedKeys.value.filter((key) => validKeys.includes(key))
    if (next.length !== selectedKeys.value.length) {
      selectedKeys.value = next
      emitSelection()
    }
    const nextExpanded = expandedKeys.value.filter((key) => validKeys.includes(key))
    if (nextExpanded.length !== expandedKeys.value.length) expandedKeys.value = nextExpanded
  }
)

function isExpanded(row) {
  return expandedKeys.value.includes(row[props.rowKey])
}

function toggleExpand(row) {
  const key = row[props.rowKey]
  expandedKeys.value = isExpanded(row)
    ? expandedKeys.value.filter((item) => item !== key)
    : [...expandedKeys.value, key]
}

function formatCell(col, row) {
  const value = row[col.key]
  if (typeof col.formatter === 'function') return col.formatter(value, row)
  return value === null || value === undefined || value === '' ? '-' : value
}

function columnStyle(col) {
  const style = {}
  if (col.width) style.width = typeof col.width === 'number' ? `${col.width}px` : col.width
  if (col.minWidth) style.minWidth = typeof col.minWidth === 'number' ? `${col.minWidth}px` : col.minWidth
  return style
}

function alignClass(col) {
  if (col.align === 'right') return 'align-right'
  if (col.align === 'center') return 'align-center'
  return ''
}

function fixedClass(col) {
  return col.fixed === 'right' || col.key === 'actions' ? 'col-fixed-right' : ''
}

function monospacedClass(col) {
  // 编号/编码列默认等宽，也可用 col.monospaced: true 显式开启
  if (col.monospaced === false) return ''
  const key = col.key || ''
  if (col.monospaced === true) return 'col-monospaced'
  if (/no$/i.test(key) || /code$/i.test(key)) return 'col-monospaced'
  return ''
}

function toggleColumn(key) {
  visibleMap.value[key] = visibleMap.value[key] === false
}

function isSelected(row) {
  return selectedKeys.value.includes(row[props.rowKey])
}

function isRowSelectable(row) {
  return props.rowSelectable ? Boolean(props.rowSelectable(row)) : true
}

function emitSelection() {
  emit('selection-change', selectedRows.value)
}

function toggleRow(row) {
  const key = row[props.rowKey]
  if (selectedKeys.value.includes(key)) {
    selectedKeys.value = selectedKeys.value.filter((item) => item !== key)
  } else {
    selectedKeys.value = [...selectedKeys.value, key]
  }
  emitSelection()
}

function toggleAll() {
  if (allSelected.value) {
    selectedKeys.value = []
  } else {
    selectedKeys.value = selectableRows.value.map((row) => row[props.rowKey])
  }
  emitSelection()
}

function clearSelection() {
  selectedKeys.value = []
  emitSelection()
}

function goToPage(next) {
  const target = Math.min(Math.max(1, next), totalPages.value)
  if (target !== props.page) emit('update:page', target)
}

function changePageSize(value) {
  emit('update:pageSize', Number(value))
  emit('update:page', 1)
}
</script>

<style scoped>
.pro-table {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}
.table-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  padding: 10px var(--content-gutter);
  border-top: 1px solid var(--border-light);
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-muted);
}
.table-toolbar {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex: 1;
  min-width: 0;
}
.col-setting {
  position: relative;
}
.col-setting summary {
  list-style: none;
  cursor: pointer;
  user-select: none;
}
.col-setting summary::-webkit-details-marker {
  display: none;
}
.col-panel {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  min-width: 160px;
  padding: var(--space-md);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}
.col-option {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  font-size: var(--fs-13);
  color: var(--text-secondary);
  cursor: pointer;
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-sm) var(--space-xl);
  background: var(--color-primary-soft);
  font-size: var(--fs-13);
  color: var(--text-main);
}
.batch-count {
  font-weight: 500;
}
.batch-actions {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.batch-bar > .btn-text {
  margin-left: auto;
}
.table-wrap {
  position: relative;
  overflow: auto;
}
.col-check {
  width: 44px;
  text-align: center;
}
.col-expand {
  width: 40px;
  padding-right: 0 !important;
  text-align: center;
}
.col-index {
  width: 64px;
  min-width: 64px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  text-align: center;
  white-space: nowrap;
}
.th-cell-inner {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.expand-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text-muted);
  cursor: pointer;
  transition: transform 0.15s, background 0.15s, color 0.15s;
}
.expand-btn:hover {
  background: var(--bg-hover);
  color: var(--color-primary);
}
.expand-btn.is-open {
  transform: rotate(90deg);
  color: var(--color-primary);
}
.expand-tr td.expand-td {
  padding: 0;
  background: var(--bg-muted);
  border-bottom: 1px solid var(--border-light);
}
/* 展开行会打乱 nth-child 奇偶，用行序号显式维持斑马纹 */
.data-table tbody tr.data-row.row-alt:not(.is-selected):not(:hover) td {
  background: var(--bg-muted);
}
.data-table tbody tr.data-row:not(.row-alt):not(.is-selected):not(:hover) td {
  background: transparent;
}
/* 固定列必须始终不透明，否则前序单元格溢出的内容会透到固定列上 */
.data-table td.col-fixed-right { background: var(--bg-card); }
.data-table tbody tr.data-row.row-alt:not(.is-selected):not(:hover) td.col-fixed-right { background: var(--bg-muted); }
.data-table tbody tr.data-row:not(.row-alt):not(.is-selected):not(:hover) td.col-fixed-right { background: var(--bg-card); }
.data-table tbody tr.data-row:not(.is-selected):hover td.col-fixed-right { background: var(--bg-hover); }
.data-table tbody tr.data-row.is-selected td.col-fixed-right { background: var(--color-primary-soft); }
.col-check input,
.col-option input {
  accent-color: var(--color-primary);
  cursor: pointer;
}
.align-right {
  text-align: right;
}
.align-center {
  text-align: center;
}
.table-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.6);
}
:root[data-theme="dark"] .table-mask {
  background: rgba(15, 20, 26, 0.6);
}

/* 骨架屏：纯 CSS shimmer 动画，零依赖 */
.skeleton-row td {
  padding: 14px var(--content-gutter);
  border-bottom: 1px dashed var(--border-lighter);
}
.sk-line {
  display: block;
  height: 14px;
  border-radius: var(--radius-sm);
  background: linear-gradient(
    90deg,
    var(--bg-muted) 25%,
    var(--border-lighter) 37%,
    var(--bg-muted) 63%
  );
  background-size: 400% 100%;
  animation: sk-shimmer 1.4s ease infinite;
}
.sk-box {
  width: 16px !important;
  height: 16px;
  border-radius: var(--radius-sm);
}
@keyframes sk-shimmer {
  0% { background-position: 100% 50%; }
  100% { background-position: 0 50%; }
}
.page-ellipsis {
  color: var(--text-muted);
  padding: 0 2px;
}
.table-summary td {
  background: var(--bg-muted);
  font-weight: 600;
  border-top: 2px solid var(--border-color, #e4e7ed);
  color: var(--text-main);
}
.table-summary .summary-empty {
  color: var(--text-muted);
  font-weight: 400;
}
</style>
