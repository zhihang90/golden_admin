<template>
  <div class="account-page">
    <div class="account-grid">
      <section v-for="account in accounts" :key="account.id" class="card account-card">
        <div class="account-head">
          <strong>{{ account.name }}</strong>
          <span class="tag tag-info">{{ account.status }}</span>
        </div>
        <div class="account-balance">
          <span class="balance-label">账户余额（元）</span>
          <strong class="balance-value">¥{{ money(account.balance) }}</strong>
        </div>
        <div class="account-meta">
          <span>{{ account.bank }}</span>
          <span class="mono">{{ account.accountNo }}</span>
        </div>
        <p class="account-scene">{{ account.scene }}</p>
        <div class="account-foot">
          <span class="fs-12 text-muted">更新于 {{ formatDateTime(account.updatedAt) }}</span>
          <button class="btn btn-text" type="button" @click="goFlows(account)">查看流水</button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock } from '../mock.js'

const router = useRouter()
const accounts = ref([])

function goFlows(account) {
  router.push({ path: '/admin/platform-fund-flow', query: { kwAccount: account.name } })
}

onMounted(async () => {
  const result = await mock.query('platformWalletAccounts', { page: 1, pageSize: 100 })
  accounts.value = result.list
})
</script>

<style scoped>
.account-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); }
.account-card { display: flex; flex-direction: column; gap: var(--space-md); padding: var(--space-lg) var(--space-xl); }
.account-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.account-head strong { color: var(--text-main); font-size: var(--fs-14); }
.account-balance { display: flex; flex-direction: column; gap: var(--space-xs); }
.balance-label { color: var(--text-muted); font-size: var(--fs-12); }
.balance-value { color: var(--text-main); font-size: 24px; font-weight: 600; }
.account-meta { display: flex; align-items: center; gap: var(--space-md); color: var(--text-secondary); font-size: var(--fs-13); }
.account-scene { margin: 0; color: var(--text-muted); font-size: var(--fs-12); }
.account-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding-top: var(--space-sm); border-top: 1px solid var(--border-light); }
</style>
