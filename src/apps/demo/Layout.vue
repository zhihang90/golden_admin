<template>
  <AppShell base-path="/admin" :nav="managedNav" :badges="navBadges">
    <template #actions>
      <UserMenu />
    </template>
  </AppShell>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import AppShell from '../../framework/layout/AppShell.vue'
import UserMenu from '../../framework/components/UserMenu.vue'
import { managedNav } from './menu-data.js'
import { loadSiteMessages, useSiteMessages } from './site-message-store.js'

const { unreadActionableCount } = useSiteMessages()
const navBadges = computed(() => ({ workspace: unreadActionableCount.value }))

onMounted(() => {
  loadSiteMessages().catch(() => {})
})
</script>
