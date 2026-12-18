<template>
  <div>
    <ListPage
      ref="listRef"
      title="客服工单"
      description="统一承接咨询、投诉与取消申请，支持按状态和类型跟进处理"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无客服工单"
    >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('客服工单')">导出 Excel</button>
    </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-customer="{ row }">
        <div class="customer-cell">
          <span>{{ row.customer }}</span>
          <span class="sub">{{ row.phone }}</span>
        </div>
      </template>
      <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-content="{ value }"><span class="content-cell">{{ value }}</span></template>
      <template #cell-priority="{ value }">
        <span :class="['priority', value === '紧急' ? 'urgent' : '']">{{ value }}</span>
      </template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-createdAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">查看</button>
          <button v-if="row.status === '待回复'" class="btn btn-text" type="button" @click="openReply(row)">回复</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="工单详情" width="600px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
      <div v-if="target" class="detail-stack">
        <div class="detail-grid">
          <div><span>工单编号</span><strong>{{ target.id }}</strong></div>
          <div><span>工单类型</span><strong>{{ target.type }} · {{ target.category }}</strong></div>
          <div><span>客户</span><strong>{{ target.customer }} · {{ target.phone }}</strong></div>
          <div><span>关联订单</span><strong>{{ target.orderId }}</strong></div>
          <div><span>来源渠道</span><strong>{{ target.source }}</strong></div>
          <div><span>当前状态</span><strong>{{ target.status }}</strong></div>
        </div>
        <div class="detail-content">
          <span>问题描述</span>
          <p>{{ target.content }}</p>
        </div>
      </div>
    </ProModal>

    <ProModal v-model:visible="replyVisible" title="回复并受理" width="560px" :confirm-loading="saving" confirm-text="确认回复" @confirm="submitReply">
      <div v-if="target" class="detail-stack">
        <div class="target-line">{{ target.id }} · {{ target.customer }} · {{ target.type }}</div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>回复内容</label>
          <textarea v-model="replyText" class="form-control" rows="4" placeholder="填写对客户的回复内容，回复后工单进入处理中"></textarea>
        </div>
        <p v-if="error" class="fs-12 text-red">{{ error }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const route = useRoute()
const listRef = ref(null)
const fields = [
  { key: 'keyword', label: '工单编号', placeholder: '请输入工单编号' },
  {
    key: 'type',
    label: '工单类型',
    type: 'select',
    options: ['咨询', '投诉', '取消申请'].map((value) => ({ label: value, value })),
  },
  {
    key: 'status',
    label: '工单状态',
    type: 'select',
    options: ['待回复', '处理中', '待升级', '已完成'].map((value) => ({ label: value, value })),
  },
  {
    key: 'category',
    label: '问题分类',
    type: 'select',
    options: ['价格', '商品', '物流', '支付', '提货', '售后服务', '订单'].map((value) => ({ label: value, value })),
  },
  { key: 'createdAt', label: '创建时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '工单编号', width: 150 },
  { key: 'type', label: '类型', width: 90 },
  { key: 'customer', label: '客户', width: 130 },
  { key: 'orderId', label: '关联订单', width: 150 },
  { key: 'content', label: '问题描述', minWidth: 240 },
  { key: 'priority', label: '优先级', width: 80 },
  { key: 'status', label: '工单状态', width: 90 },
  { key: 'createdAt', label: '创建时间', width: 150 },
  { key: 'actions', label: '操作', width: 130, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('supportTickets', { page: 1, pageSize: 10000, sorter: { field: 'createdAt', order: 'desc' } })
  const keyword = String(filters.keyword || '').trim().toLowerCase()
  const list = result.list.filter((row) => {
    if (filters.type && row.type !== filters.type) return false
    if (filters.status && row.status !== filters.status) return false
    if (filters.category && row.category !== filters.category) return false
    if (keyword && !String(row.id || '').toLowerCase().includes(keyword)) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    return true
  })
  return paginateRows(list, page, pageSize)
}

const target = ref(null)
const detailVisible = ref(false)
const replyVisible = ref(false)
const replyText = ref('')
const error = ref('')
const saving = ref(false)

function openDetail(row) {
  target.value = row
  detailVisible.value = true
}

function openReply(row) {
  target.value = row
  replyText.value = ''
  error.value = ''
  replyVisible.value = true
}

async function submitReply() {
  if (!replyText.value.trim()) {
    error.value = '请填写回复内容'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('supportTickets', target.value.id)
    await mock.update('supportTickets', current.id, {
      status: current.status === '待回复' ? '处理中' : current.status,
      replyCount: Number(current.replyCount || 0) + 1,
      updatedAt: new Date().toISOString(),
    })
    replyVisible.value = false
    showToast('已回复客户，工单转入处理中')
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  const status = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  const type = Array.isArray(route.query.type) ? route.query.type[0] : route.query.type
  if (!status && !type) return
  await nextTick()
  listRef.value?.search({ ...(status ? { status } : {}), ...(type ? { type } : {}) })
})
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.customer-cell { display: flex; flex-direction: column; }
.content-cell { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.priority { color: var(--text-secondary); }
.priority.urgent { color: var(--color-danger); font-weight: 600; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.detail-grid div { display: flex; flex-direction: column; gap: 4px; }
.detail-grid span, .detail-content span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-grid strong { color: var(--text-main); font-size: var(--fs-13); }
.detail-content p { margin: 6px 0 0; padding: var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.target-line { color: var(--text-muted); font-size: var(--fs-12); }
</style>
