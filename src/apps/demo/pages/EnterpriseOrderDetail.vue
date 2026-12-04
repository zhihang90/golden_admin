<template>
  <div class="detail-page">
    <div class="page-bar">
      <button class="btn btn-text" type="button" @click="back">← 返回企业订单</button>
      <span class="mono">{{ orderId }}</span>
    </div>

    <div v-if="loading" class="empty">正在加载订单详情</div>
    <template v-else-if="order">
      <div class="hero">
        <div>
          <h2>{{ order.enterpriseName }}</h2>
          <span>{{ order.id }} · 下单于 {{ formatDateTime(order.createdAt) }}</span>
        </div>
        <StatusTag :status="order.status" />
      </div>

      <section class="card">
        <h3>订单信息</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">商品</span><span class="desc-value">{{ order.goodsName }}</span></div>
          <div class="desc-item"><span class="desc-label">克重</span><span class="desc-value">{{ order.grams }}g</span></div>
          <div class="desc-item"><span class="desc-label">锁价单价</span><span class="desc-value">¥{{ money(order.unitPrice) }}/g</span></div>
          <div class="desc-item"><span class="desc-label">工费</span><span class="desc-value">¥{{ money(order.laborFee) }}/g</span></div>
          <div class="desc-item"><span class="desc-label">应付金额</span><span class="desc-value price">¥{{ money(order.totalAmount) }}</span></div>
          <div class="desc-item"><span class="desc-label">统一社会信用代码</span><span class="desc-value mono">{{ order.creditCode }}</span></div>
          <div class="desc-item"><span class="desc-label">联系人</span><span class="desc-value">{{ order.contact }} · {{ maskPhone(order.phone) }}</span></div>
        </div>
      </section>

      <section class="card">
        <h3>锁价与支付</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">锁价时间</span><span class="desc-value">{{ formatDateTime(order.lockedAt) }}</span></div>
          <div class="desc-item"><span class="desc-label">锁价有效期至</span><span class="desc-value">{{ formatDateTime(order.lockExpiresAt) }}</span></div>
          <div class="desc-item"><span class="desc-label">支付时间</span><span class="desc-value">{{ order.paidAt ? formatDateTime(order.paidAt) : '未支付' }}</span></div>
          <div v-if="order.cancelledReason" class="desc-item desc-wide"><span class="desc-label">取消原因</span><span class="desc-value">{{ order.cancelledReason }}</span></div>
        </div>
      </section>

      <section class="card">
        <h3>提货与核销</h3>
        <div class="desc-grid">
          <div class="desc-item"><span class="desc-label">提货码状态</span><span class="desc-value"><StatusTag :status="pickCodeState" /></span></div>
          <div class="desc-item"><span class="desc-label">提货码</span><span class="desc-value mono" :class="{ muted: pickCodeState !== '有效' }">{{ order.pickCode || '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">提货码有效期</span><span class="desc-value">{{ order.pickExpiresAt ? formatDateTime(order.pickExpiresAt) : '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">预约门店</span><span class="desc-value">{{ order.appointmentStore }}</span></div>
          <div class="desc-item"><span class="desc-label">预约日期</span><span class="desc-value">{{ order.appointmentDate }}</span></div>
          <div class="desc-item"><span class="desc-label">预约时段</span><span class="desc-value">{{ order.appointmentTime || '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">核销时间</span><span class="desc-value">{{ order.verifiedAt ? formatDateTime(order.verifiedAt) : '-' }}</span></div>
          <div class="desc-item"><span class="desc-label">误核销标记</span><span class="desc-value"><StatusTag :status="misVerify.status" /></span></div>
          <div v-if="misVerify.reason" class="desc-item desc-wide"><span class="desc-label">误核销说明</span><span class="desc-value">{{ misVerify.reason }}</span></div>
        </div>
      </section>

      <section class="card">
        <h3>核销记录</h3>
        <div v-if="verifications.length" class="verify-list">
          <div v-for="item in verifications" :key="item.id" class="verify-row">
            <div><strong>{{ item.store }}</strong><span>{{ item.operator }} · {{ formatDateTime(item.verifiedAt) }}</span></div>
            <span>{{ item.grams }}g</span>
            <StatusTag :status="item.status" />
            <span v-if="item.misReason" class="mis">{{ item.misReason }}</span>
          </div>
        </div>
        <div v-else class="empty">暂无核销记录</div>
      </section>
    </template>
    <div v-else class="empty">未找到该企业订单</div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock } from '../mock.js'

const route = useRoute()
const router = useRouter()
const orderId = String(route.params.id || '')
const order = ref(null)
const verifications = ref([])
const loading = ref(true)

const pickCodeState = computed(() => {
  if (!order.value) return '未生成'
  if (order.value.status === '待提货') return '有效'
  if (order.value.status === '已提货') return '已使用'
  if (order.value.status === '已取消') return '已失效'
  return '未生成'
})
const misVerify = computed(() => {
  const record = verifications.value.find((item) => item.status === '误核销')
  return record ? { status: '已登记', reason: record.misReason } : { status: '无', reason: '' }
})

function maskPhone(value) {
  const phone = String(value || '')
  return /^\d{11}$/.test(phone) ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone
}
function back() {
  router.push('/admin/enterprise-order-list')
}

onMounted(async () => {
  try {
    const [current, verifyResult] = await Promise.all([
      mock.get('enterpriseOrders', orderId),
      mock.query('enterpriseVerifications', { page: 1, pageSize: 100, orderId }),
    ])
    order.value = current
    verifications.value = verifyResult.list
  } catch {
    order.value = null
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.detail-page { display: flex; flex-direction: column; gap: var(--space-lg); }
.page-bar { display: flex; align-items: center; justify-content: space-between; color: var(--text-muted); font-size: var(--fs-12); }
.hero { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding: var(--space-xl); border-radius: var(--radius-lg); background: var(--bg-card); border: 1px solid var(--border-light); }
.hero h2 { margin: 0 0 var(--space-xs); font-size: var(--fs-18); }
.hero span { color: var(--text-muted); font-size: var(--fs-12); }
.card { padding: var(--space-xl); border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-card); }
.card h3 { margin: 0 0 var(--space-lg); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.verify-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.verify-row { display: grid; grid-template-columns: 1fr 80px 90px; align-items: center; gap: var(--space-md); padding: var(--space-md); border-radius: var(--radius-md); background: var(--bg-muted); font-size: var(--fs-13); }
.verify-row > div { display: flex; flex-direction: column; gap: 2px; }
.verify-row span { color: var(--text-muted); font-size: var(--fs-12); }
.verify-row .mis { grid-column: 1 / -1; color: var(--color-danger); }
.empty { padding: var(--space-2xl); color: var(--text-muted); text-align: center; font-size: var(--fs-13); }
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.price { font-weight: 600; }
.muted { color: var(--text-muted); }
.desc-wide { grid-column: 1 / -1; }
</style>
