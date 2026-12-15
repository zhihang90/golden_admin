<template>
  <div>
    <SummaryBar :items="summaryItems" />

    <ListPage
      ref="listRef"
      title="推送记录"
      description="逐人查看金价提醒推送结果，失败记录可重发一次"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无推送记录"
    >
      <template #actions>
        <button v-permission="'market:view'" class="btn" type="button" @click="exportRecords">导出记录</button>
      </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-source="{ value }">
        <span class="tag" :class="value === '智能涨跌提醒' ? 'tag-warning' : 'tag-info'">{{ value }}</span>
      </template>
      <template #cell-memberName="{ row }">
        <div class="goods-cell"><span>{{ row.memberName }}</span><span class="sub">{{ row.phone }}</span></div>
      </template>
      <template #cell-triggerPrice="{ value }"><strong>{{ money(value) }}</strong> 元/克</template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-triggeredAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button
            v-if="row.status === '失败' && !row.resent"
            v-permission="'market:edit'"
            class="btn btn-text"
            type="button"
            @click="resend(row)"
          >重发</button>
          <span v-else-if="row.resent" class="text-muted fs-12">已重发</span>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="推送详情" width="720px" :show-footer="false">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.memberName }} · {{ detail.phone }}</span></div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>推送信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">推送来源</span><span class="desc-value">{{ detail.source }}</span></div>
            <div class="desc-item"><span class="desc-label">关联订阅</span><span class="desc-value mono">{{ detail.subscriptionId || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">关联策略</span><span class="desc-value mono">{{ detail.strategyId || '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">触发金价</span><span class="desc-value price">{{ money(detail.triggerPrice) }} 元/克</span></div>
            <div class="desc-item"><span class="desc-label">通知模板</span><span class="desc-value">{{ detail.template }}</span></div>
            <div class="desc-item"><span class="desc-label">发送渠道</span><span class="desc-value">{{ detail.channel }}</span></div>
            <div class="desc-item"><span class="desc-label">触发时间</span><span class="desc-value">{{ formatDateTime(detail.triggeredAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">重试次数</span><span class="desc-value">{{ detail.retryCount }}</span></div>
            <div class="desc-item"><span class="desc-label">重试时间</span><span class="desc-value">{{ detail.retriedAt ? formatDateTime(detail.retriedAt) : '-' }}</span></div>
            <div v-if="detail.failReason" class="desc-item desc-wide"><span class="desc-label">失败原因</span><span class="desc-value text-red">{{ detail.failReason }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const summary = reactive({ total: 0, success: 0, failed: 0, unauthorized: 0 })

const summaryItems = computed(() => [
  { label: '推送记录', value: summary.total },
  { label: '推送成功', value: summary.success },
  { label: '推送失败', value: summary.failed, tone: summary.failed ? 'danger' : '' },
  { label: '未授权', value: summary.unauthorized, tone: summary.unauthorized ? 'warning' : '' },
])

const fields = [
  { key: 'kwMember', label: '会员', placeholder: '请输入会员姓名' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'source', label: '推送来源', type: 'select', options: ['目标价提醒', '智能涨跌提醒'].map((value) => ({ label: value, value })) },
  { key: 'status', label: '推送状态', type: 'select', options: ['成功', '失败', '未授权'].map((value) => ({ label: value, value })) },
  { key: 'triggeredAt', label: '触发时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '推送编号', width: 160 },
  { key: 'source', label: '推送来源', width: 120 },
  { key: 'memberName', label: '会员', width: 140 },
  { key: 'triggerPrice', label: '触发金价', width: 120 },
  { key: 'template', label: '通知模板', width: 130 },
  { key: 'channel', label: '渠道', width: 100 },
  { key: 'status', label: '推送状态', width: 90 },
  { key: 'failReason', label: '失败原因', minWidth: 180 },
  { key: 'triggeredAt', label: '触发时间', width: 150 },
  { key: 'actions', label: '操作', width: 130, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('priceAlertDeliveries', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'triggeredAt', order: 'desc' },
  })
  const kwMember = String(filters.kwMember || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.source && row.source !== filters.source) return false
    if (filters.status && row.status !== filters.status) return false
    if (kwMember && !String(row.memberName ?? '').toLowerCase().includes(kwMember)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (!inDateRange(row.triggeredAt, filters.triggeredAt)) return false
    return true
  })
  summary.total = rows.length
  summary.success = rows.filter((row) => row.status === '成功').length
  summary.failed = rows.filter((row) => row.status === '失败').length
  summary.unauthorized = rows.filter((row) => row.status === '未授权').length
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = row
  detailVisible.value = true
}

async function resend(row) {
  try {
    await mock.update('priceAlertDeliveries', row.id, {
      status: '成功',
      failReason: '',
      retryCount: Number(row.retryCount || 0) + 1,
      retriedAt: new Date().toISOString(),
      resent: true,
    })
    if (row.subscriptionId) {
      await mock.update('priceAlertSubscriptions', row.subscriptionId, { lastPushResult: '成功' })
    }
    showToast('失败记录已重发')
    listRef.value?.refresh()
  } catch {
    showToast('重发失败，请重试')
  }
}

function exportRecords() {
  showToast('推送记录已导出，范围与当前筛选一致')
}
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.goods-cell { display: flex; flex-direction: column; }
</style>
