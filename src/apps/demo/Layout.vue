<template>
  <AppShell base-path="/admin" :nav="managedNav">
    <template #actions>
      <UserMenu />
    </template>
  </AppShell>
</template>

<script setup>
import AppShell from '../../framework/layout/AppShell.vue'
import UserMenu from '../../framework/components/UserMenu.vue'
import { managedNav } from './menu-data.js'
</script>
