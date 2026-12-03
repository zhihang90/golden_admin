<template>
  <div>
    <PageHeader title="功能列表" description="系统全部菜单与页面清单，按业务中心分组展示，点击卡片可直达对应页面。" />

    <section v-for="tab in visibleNav.tabs" :key="tab.key" class="feature-section">
      <h2 class="feature-section-title">{{ tab.label }}</h2>
      <div class="feature-grid">
        <div
          v-for="item in flattenItems(tab.key)"
          :key="item.page"
          class="feature-card"
          @click="go(item)"
        >
          <span class="feature-card-icon">
            <component v-if="getIcon(item)" :is="getIcon(item)" :size="20" :stroke-width="2" />
            <template v-else>{{ item.label.slice(0, 1) }}</template>
          </span>
          <div class="feature-card-text">
            <div class="feature-card-title">{{ item.label }}</div>
            <div class="feature-card-group">{{ item.group }}</div>
          </div>
          <span class="feature-card-arrow"></span>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../../framework/components/PageHeader.vue'
import { filterNav } from '../../../framework/permission/filterNav.js'
import { useAuth } from '../../../framework/permission/auth.js'
import { menuIcons } from '../../../framework/icons/menu-icons.js'
import { demoNav } from '../nav.js'

const route = useRoute()
const router = useRouter()
const { canAccess } = useAuth()

const visibleNav = computed(() => filterNav(demoNav, canAccess))
const basePath = computed(() => route.path.replace(/\/[^/]+$/, ''))

function getIcon(item) {
  return (item.icon && menuIcons[item.icon]) || null
}

function flattenItems(tabKey) {
  const menu = visibleNav.value.menus[tabKey]
  const items = []
  for (const group of menu?.groups || []) {
    for (const item of group.items || []) {
      if (!item.page) continue
      items.push({ ...item, group: group.label || menu.title })
    }
  }
  return items
}

function go(item) {
  router.push(`${basePath.value}/${item.page}`)
}
</script>

<style scoped>
.feature-section { margin-top: var(--space-3xl); }
.feature-section:first-of-type { margin-top: var(--space-lg); }
.feature-section-title { margin-bottom: var(--space-md); font-size: var(--fs-14); font-weight: 600; color: var(--text-secondary); }
.feature-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: var(--space-md); }
.feature-card { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-lg); background: var(--bg-card); border: 1px solid var(--border-light); border-radius: var(--radius-lg); cursor: pointer; transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s; }
.feature-card:hover { border-color: var(--color-primary); box-shadow: var(--shadow-md); transform: translateY(-1px); }
.feature-card-icon { display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: var(--radius-md); background: var(--color-primary-soft); color: var(--color-primary); font-size: var(--fs-14); font-weight: 600; flex-shrink: 0; }
.feature-card-text { flex: 1; min-width: 0; }
.feature-card-title { font-size: var(--fs-14); font-weight: 500; color: var(--text-main); }
.feature-card-group { margin-top: 2px; font-size: var(--fs-12); color: var(--text-muted); }
.feature-card-arrow { width: 7px; height: 7px; border-top: 1.5px solid var(--text-muted); border-right: 1.5px solid var(--text-muted); transform: rotate(45deg); flex-shrink: 0; }
</style>
