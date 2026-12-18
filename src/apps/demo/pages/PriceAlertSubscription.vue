<template>
  <div>
    <SummaryBar :items="summaryItems" />

    <ListPage
      ref="listRef"
      title="用户订阅"
      description="查看用户金价提醒订阅、触发与推送结果，必要时可强制取消"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无订阅记录"
    >
      <template #actions>
      <button class="btn" type="button" @click="exportExcel('用户订阅')">导出 Excel</button>
        <button class="btn" type="button" @click="goDelivery">推送记录</button>
      </template>
      <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
      <template #cell-memberName="{ row }">
        <div class="goods-cell"><span>{{ row.memberName }}</span><span class="sub">{{ row.phone }}</span></div>
      </template>
      <template #cell-customerType="{ value }">
        <span class="tag" :class="value === '企业' ? 'tag-info' : 'tag-gray'">{{ value }}</span>
      </template>
      <template #cell-subscribeType="{ value }"><span class="tag tag-info">{{ value }}</span></template>
      <template #cell-direction="{ value }">
        <span class="tag" :class="value === '涨破' ? 'tag-danger' : 'tag-success'">{{ value }}</span>
      </template>
      <template #cell-targetPrice="{ value }"><strong>{{ money(value) }}</strong> 元/克</template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-lastPushResult="{ value }">
        <StatusTag v-if="value && value !== '-'" :status="value" />
        <span v-else class="text-muted">-</span>
      </template>
      <template #cell-subscribedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-triggeredAt="{ value }">{{ value ? formatDateTime(value) : '-' }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button
            v-if="row.status !== '已取消'"
            v-permission="'market:edit'"
            class="btn btn-text danger-text"
            type="button"
            @click="openCancel(row)"
          >强制取消</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="订阅详情" width="760px" :show-footer="false">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.memberName }} · {{ detail.phone }}</span></div>
          <StatusTag :status="detail.status" />
        </div>

        <section class="detail-section">
          <h3>订阅信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">会员类型</span><span class="desc-value">{{ detail.customerType }}</span></div>
            <div class="desc-item"><span class="desc-label">会员等级</span><span class="desc-value">{{ detail.memberLevel }}</span></div>
            <div class="desc-item"><span class="desc-label">提醒类型</span><span class="desc-value">{{ detail.subscribeType }}</span></div>
            <div class="desc-item"><span class="desc-label">提醒标的</span><span class="desc-value">{{ detail.productName }}</span></div>
            <div class="desc-item"><span class="desc-label">提醒方向</span><span class="desc-value">{{ detail.direction }}</span></div>
            <div class="desc-item"><span class="desc-label">目标价</span><span class="desc-value price">{{ money(detail.targetPrice) }} 元/克</span></div>
            <div class="desc-item"><span class="desc-label">订阅时间</span><span class="desc-value">{{ formatDateTime(detail.subscribedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">触发时间</span><span class="desc-value">{{ detail.triggeredAt ? formatDateTime(detail.triggeredAt) : '-' }}</span></div>
            <div class="desc-item"><span class="desc-label">最近推送结果</span><span class="desc-value">{{ detail.lastPushResult === '-' ? '-' : detail.lastPushResult }}</span></div>
            <div v-if="detail.cancelReason" class="desc-item desc-wide"><span class="desc-label">取消原因</span><span class="desc-value text-red">{{ detail.cancelReason }}（{{ detail.cancelBy }}）</span></div>
          </div>
        </section>

        <section class="detail-section">
          <h3>操作记录</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">最近更新</span><span class="desc-value">{{ formatDateTime(detail.updatedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">取消时间</span><span class="desc-value">{{ detail.cancelledAt ? formatDateTime(detail.cancelledAt) : '-' }}</span></div>
          </div>
        </section>
      </div>
    </ProModal>

    <ProModal v-model:visible="cancelVisible" title="强制取消订阅" width="560px" :confirm-loading="saving" confirm-text="确认取消" @confirm="submitCancel">
      <div v-if="cancelTarget" class="form-stack">
        <div class="target-card">
          <strong>{{ cancelTarget.memberName }} · {{ cancelTarget.id }}</strong>
          <span>{{ cancelTarget.direction }} {{ money(cancelTarget.targetPrice) }} 元/克</span>
        </div>
        <p class="form-tip">取消后用户端将回到未订阅状态，可重新订阅；该操作会记录原因与操作人。</p>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>取消原因</label>
          <textarea v-model="cancelReason" class="form-control" rows="4" placeholder="请填写强制取消原因"></textarea>
        </div>
        <p v-if="cancelError" class="fs-12 text-red">{{ cancelError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const router = useRouter()
const summary = reactive({ active: 0, pending: 0, triggered: 0, cancelled: 0 })

function goDelivery() {
  router.push('/admin/price-alert-delivery')
}

const summaryItems = computed(() => [
  { label: '有效订阅', value: summary.active },
  { label: '待触发', value: summary.pending },
  { label: '已触发', value: summary.triggered },
  { label: '已取消', value: summary.cancelled },
])

const fields = [
  { key: 'kwMember', label: '会员', placeholder: '请输入会员姓名' },
  { key: 'kwPhone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'direction', label: '提醒方向', type: 'select', options: ['涨破', '跌破'].map((value) => ({ label: value, value })) },
  { key: 'status', label: '订阅状态', type: 'select', options: ['待触发', '已触发', '已取消'].map((value) => ({ label: value, value })) },
  { key: 'subscribedAt', label: '订阅时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'id', label: '订阅编号', width: 160 },
  { key: 'memberName', label: '会员', width: 140 },
  { key: 'customerType', label: '会员类型', width: 100 },
  { key: 'subscribeType', label: '提醒类型', width: 110 },
  { key: 'direction', label: '方向', width: 80 },
  { key: 'targetPrice', label: '目标价', width: 120 },
  { key: 'status', label: '订阅状态', width: 90 },
  { key: 'lastPushResult', label: '最近推送', width: 100 },
  { key: 'subscribedAt', label: '订阅时间', width: 150 },
  { key: 'triggeredAt', label: '触发时间', width: 150 },
  { key: 'actions', label: '操作', width: 150, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('priceAlertSubscriptions', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'subscribedAt', order: 'desc' },
  })
  const kwMember = String(filters.kwMember || '').trim().toLowerCase()
  const kwPhone = String(filters.kwPhone || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.direction && row.direction !== filters.direction) return false
    if (filters.status && row.status !== filters.status) return false
    if (kwMember && !String(row.memberName ?? '').toLowerCase().includes(kwMember)) return false
    if (kwPhone && !String(row.phone ?? '').toLowerCase().includes(kwPhone)) return false
    if (!inDateRange(row.subscribedAt, filters.subscribedAt)) return false
    return true
  })
  summary.active = rows.filter((row) => row.status !== '已取消').length
  summary.pending = rows.filter((row) => row.status === '待触发').length
  summary.triggered = rows.filter((row) => row.status === '已触发').length
  summary.cancelled = rows.filter((row) => row.status === '已取消').length
  return paginateRows(rows, page, pageSize)
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = row
  detailVisible.value = true
}

const cancelVisible = ref(false)
const cancelTarget = ref(null)
const cancelReason = ref('')
const cancelError = ref('')
const saving = ref(false)
function openCancel(row) {
  cancelTarget.value = row
  cancelReason.value = ''
  cancelError.value = ''
  cancelVisible.value = true
}
async function submitCancel() {
  if (!cancelReason.value.trim()) {
    cancelError.value = '请填写取消原因'
    return
  }
  saving.value = true
  try {
    await mock.update('priceAlertSubscriptions', cancelTarget.value.id, {
      status: '已取消',
      cancelReason: cancelReason.value.trim(),
      cancelBy: '运营',
      cancelledAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    cancelVisible.value = false
    showToast('订阅已取消')
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.sub { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); }
.goods-cell { display: flex; flex-direction: column; }
.danger-text { color: var(--color-danger); }
</style>
