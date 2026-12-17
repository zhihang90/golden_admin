<template>
  <div>
    <QueryForm
      v-if="fields.length"
      ref="queryFormRef"
      :fields="fields"
      :loading="loading"
      :primary-count="primaryCount"
      :collapsible="collapsible"
      @search="onSearch"
      @reset="onReset"
    >
      <template v-if="$slots.more" #more>
        <slot name="more" />
      </template>
    </QueryForm>

    <ProTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :selectable="selectable"
      :row-selectable="rowSelectable"
      :expandable="expandable"
      :page="page"
      :page-size="size"
      :total="total"
      :show-pager="showPager"
      :empty-text="emptyText"
      :column-setting="columnSetting"
      :summary="summary"
      @update:page="changePage"
      @update:page-size="changePageSize"
      @selection-change="onSelectionChange"
    >
      <template v-if="$slots.actions || $slots.toolbar" #toolbar>
        <slot name="actions" />
        <slot name="toolbar" />
      </template>
      <template v-for="name in forwardedSlots" :key="name" #[name]="scope">
        <slot :name="name" v-bind="scope || {}" />
      </template>
    </ProTable>
  </div>
</template>

<script setup>
/**
 * 列表页模板：查询区 + 表格 + 分页。
 * 页面只需提供 fields / columns / request，其余交互由模板托管。
 *
 * slots: actions（表格工具栏左侧操作按钮）、toolbar（工具栏补充信息/按钮）、
 *        batch（批量操作）、cell-<key>（单元格）、empty、more（更多筛选）
 *
 * title / description / backTo 仅为兼容旧调用保留，页面标题由面包屑展示。
 */
import { computed, ref, useSlots } from 'vue'
import QueryForm from '../components/QueryForm.vue'
import ProTable from '../components/ProTable.vue'
import { useTable } from '../utils/useTable.js'

const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  backTo: { type: String, default: '' },
  fields: { type: Array, default: () => [] },
  columns: { type: Array, required: true },
  request: { type: Function, required: true },
  rowKey: { type: String, default: 'id' },
  selectable: { type: Boolean, default: false },
  rowSelectable: { type: Function, default: null },
  expandable: { type: Boolean, default: false },
  pageSize: { type: Number, default: 10 },
  showPager: { type: Boolean, default: true },
  primaryCount: { type: Number, default: 5 },
  collapsible: { type: Boolean, default: true },
  emptyText: { type: String, default: '暂无数据' },
  columnSetting: { type: Boolean, default: true },
  summary: { type: Object, default: null },
})

const emit = defineEmits(['selection-change'])
const slots = useSlots()
const queryFormRef = ref(null)

const { rows, total, loading, page, size, search: searchTable, refresh, changePage, changePageSize } =
  useTable({ fetcher: props.request, pageSize: props.pageSize })

const forwardedSlots = computed(() =>
  Object.keys(slots).filter((name) => !['actions', 'toolbar', 'more'].includes(name))
)

function search(values = {}) {
  queryFormRef.value?.setValues(values)
  return searchTable(values)
}

function onSearch(values) {
  searchTable(values)
}

function onReset(values) {
  searchTable(values || {})
}

function onSelectionChange(selected) {
  emit('selection-change', selected)
}

defineExpose({ refresh, search })
</script>
