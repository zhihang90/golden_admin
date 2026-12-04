<template>
  <div class="track-page">
    <div class="track-search">
      <input v-model="keyword" class="form-control" placeholder="输入运单号查询物流轨迹" @keyup.enter="search" />
      <button class="btn btn-primary" type="button" @click="search">查询轨迹</button>
    </div>

    <div v-if="current" class="track-card">
      <div class="track-head">
        <div>
          <strong class="mono">{{ current.trackingNo }}</strong>
          <span>{{ current.carrier }} · {{ current.orderId }}</span>
        </div>
        <StatusTag :status="current.status" />
      </div>

      <div class="desc-grid">
        <div class="desc-item"><span class="desc-label">收货人</span><span class="desc-value">{{ current.receiver }} · {{ maskPhone(current.phone) }}</span></div>
        <div class="desc-item"><span class="desc-label">发货时间</span><span class="desc-value">{{ formatDateTime(current.shippedAt) }}</span></div>
        <div class="desc-item"><span class="desc-label">预计送达</span><span class="desc-value">{{ formatDateTime(current.expectedAt) }}</span></div>
        <div class="desc-item desc-wide"><span class="desc-label">收货地址</span><span class="desc-value">{{ current.address }}</span></div>
      </div>

      <div class="timeline">
        <div v-for="node in events" :key="node.id" class="timeline-item">
          <span class="dot"></span>
          <div class="timeline-body">
            <div><strong>{{ node.status }}</strong><span>{{ formatDateTime(node.occurredAt) }}</span></div>
            <p>{{ node.description }}</p>
          </div>
        </div>
        <div v-if="!events.length" class="empty">承运商暂未回传轨迹，暂无轨迹节点</div>
      </div>
    </div>

    <div v-else class="empty-state">
      <p>暂无运单轨迹</p>
      <span>请输入运单号，或从下方最近发货记录中选择</span>
    </div>

    <div class="recent">
      <h3>最近发货运单</h3>
      <div class="recent-list">
        <button v-for="item in deliveries" :key="item.id" class="recent-item" type="button" @click="select(item)">
          <span class="mono">{{ item.trackingNo }}</span>
          <span>{{ item.receiver }} · {{ item.carrier }}</span>
          <StatusTag :status="item.status" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { mock } from '../mock.js'

const route = useRoute()
const keyword = ref(String(route.query.trackingNo || ''))
const current = ref(null)
const events = ref([])
const deliveries = ref([])

function maskPhone(value) {
  const phone = String(value || '')
  return /^\d{11}$/.test(phone) ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone
}

async function loadTracking(trackingNo) {
  const deliveryResult = await mock.query('deliveries', { page: 1, pageSize: 10000 })
  deliveries.value = deliveryResult.list
  const hit = deliveryResult.list.find((item) => item.trackingNo === String(trackingNo || '').trim())
  if (!hit) {
    current.value = null
    events.value = []
    return
  }
  const eventResult = await mock.query('trackingEvents', {
    page: 1,
    pageSize: 1000,
    trackingNo: hit.trackingNo,
    sorter: { field: 'occurredAt', order: 'desc' },
  })
  current.value = hit
  events.value = eventResult.list
}

function search() {
  loadTracking(keyword.value)
}

function select(item) {
  keyword.value = item.trackingNo
  loadTracking(item.trackingNo)
}

onMounted(() => loadTracking(keyword.value))
</script>

<style scoped>
.track-page { display: flex; flex-direction: column; gap: var(--space-xl); }
.track-search { display: flex; gap: var(--space-md); max-width: 520px; }
.track-search .form-control { flex: 1; }
.track-card { padding: var(--space-xl); border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-card); }
.track-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.track-head > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.track-head strong { font-size: var(--fs-16); }
.track-head span { color: var(--text-muted); font-size: var(--fs-12); }
.desc-grid { margin-top: var(--space-lg); }
.timeline { margin-top: var(--space-xl); }
.timeline-item { position: relative; display: flex; gap: var(--space-md); padding-bottom: var(--space-lg); }
.timeline-item::before { content: ''; position: absolute; top: 12px; bottom: 0; left: 4px; width: 1px; background: var(--border-color); }
.timeline-item:last-child::before { display: none; }
.dot { position: relative; z-index: 1; flex: 0 0 9px; width: 9px; height: 9px; margin-top: 5px; border-radius: 50%; background: var(--color-primary); }
.timeline-body { flex: 1; }
.timeline-body > div { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.timeline-body span { color: var(--text-muted); font-size: var(--fs-12); }
.timeline-body p { margin: var(--space-xs) 0 0; color: var(--text-secondary); font-size: var(--fs-13); }
.empty { padding: var(--space-lg); color: var(--text-muted); text-align: center; font-size: var(--fs-13); }
.empty-state { padding: var(--space-2xl); border: 1px dashed var(--border-color); border-radius: var(--radius-lg); text-align: center; }
.empty-state p { margin: 0 0 var(--space-xs); font-size: var(--fs-14); }
.empty-state span { color: var(--text-muted); font-size: var(--fs-12); }
.recent h3 { margin: 0 0 var(--space-md); font-size: var(--fs-13); }
.recent-list { display: flex; flex-direction: column; gap: var(--space-sm); }
.recent-item { display: grid; grid-template-columns: 180px 1fr auto; align-items: center; gap: var(--space-md); padding: var(--space-md) var(--space-lg); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); color: var(--text-main); text-align: left; cursor: pointer; }
.recent-item:hover { border-color: var(--color-primary); }
.mono { font-family: var(--font-mono); }
</style>
