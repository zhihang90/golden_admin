<template>
  <div class="shell">
    <header class="shell-header" :class="{ 'is-dark': variant === 'dark' }">
      <div class="shell-brand">
        <div class="brand-logo" :style="{ background: nav.brand?.color || 'var(--color-primary)' }">
          {{ nav.brand?.logo || 'S' }}
        </div>
        <span class="brand-name">{{ nav.brand?.name || '安盛华黄金买卖运管平台' }}</span>
      </div>

      <div v-if="goldRate" class="shell-rate">
        <div class="rate-head">
          <span class="rate-label">上金所实时金价</span>
          <span class="rate-badge" :class="{ down: Number(goldRate.change) < 0 }">
            {{ Number(goldRate.change) >= 0 ? '+' : '' }}{{ Number(goldRate.change).toFixed(2) }}
            （{{ Number(goldRate.changePercent) >= 0 ? '+' : '' }}{{ Number(goldRate.changePercent).toFixed(2) }}%）
          </span>
        </div>
        <div class="rate-body">
          <strong class="rate-price">{{ Number(goldRate.price).toFixed(2) }}</strong>
          <span class="rate-unit">元/克</span>
          <span class="rate-time">更新于 {{ formatDateTime(goldRate.updatedAt) }}</span>
        </div>
      </div>

      <nav class="shell-tabs">
        <a
          v-for="tab in effectiveTabs"
          :key="tab.key"
          class="shell-tab"
          :class="{ active: activeTab === tab.key }"
          @click="switchTab(tab.key)"
        >{{ tab.label }}</a>
      </nav>

      <div class="shell-actions">
        <slot name="actions" />
      </div>
    </header>

    <aside
      v-show="!isWorkspaceTab"
      class="shell-sidebar"
      :class="{ collapsed }"
      :style="{ top: variant === 'static' ? 'var(--topbar-height)' : 'var(--topbar-height)' }"
    >
      <div class="sidebar-head">
        <span v-if="!collapsed" class="sidebar-title">{{ sidebarTitle }}</span>
      </div>
      <div class="sidebar-scroll">
        <div
          v-for="(group, index) in currentGroups"
          :key="group.label || index"
          class="menu-group"
          :class="{ folded: isGroupFolded(index) }"
        >
          <div v-if="group.label && !collapsed" class="group-toggle" @click="toggleGroup(index)">
            <span class="group-label">{{ group.label }}</span>
            <span class="group-arrow"></span>
          </div>
          <div class="group-items">
            <div
              v-for="item in group.items"
              :key="item.page || item.label"
              class="menu-item"
              :class="{ active: isActive(item), disabled: item.disabled }"
              :title="collapsed ? item.label : ''"
              @click="onMenuClick(item)"
            >
              <span class="menu-icon">
                <component v-if="getIcon(item)" :is="getIcon(item)" :size="16" :stroke-width="2" />
                <template v-else>{{ getFallbackLetter(item) }}</template>
              </span>
              <span v-if="!collapsed" class="menu-label">{{ item.label }}</span>
              <span v-if="!collapsed && !item.page && !item.disabled" class="menu-badge">待建</span>
            </div>
          </div>
        </div>
      </div>
    </aside>

    <main
      class="shell-main"
      :class="{ 'no-sidebar': isWorkspaceTab }"
      :style="!isWorkspaceTab ? { paddingLeft: collapsed ? 'var(--sidebar-width-collapsed)' : 'var(--sidebar-width)' } : null"
    >
      <PageTabs
        v-if="multiTab && pageTabs.length"
        :tabs="pageTabs"
        :active-key="activePageKey"
        @switch="switchPageTab"
        @close="closePageTab"
      />
      <div v-if="!isWorkspaceTab" class="breadcrumb-bar">
        <div class="breadcrumb">
          <span class="breadcrumb-link" @click="goHome">首页</span>
          <span class="sep">/</span>
          <span v-if="groupTarget" class="breadcrumb-link" @click="router.push(groupTarget)">{{ currentGroup }}</span>
          <span v-else>{{ currentGroup }}</span>
          <span class="sep">/</span>
          <span class="current">{{ currentTitle }}</span>
        </div>
      </div>
      <div class="shell-content">
        <router-view v-slot="{ Component }">
          <keep-alive :include="cachedViews" :max="15">
            <component :is="Component" :key="pageCacheKey" />
          </keep-alive>
        </router-view>
      </div>
    </main>
  </div>
</template>

<script setup>
/**
 * 应用外壳：品牌区 + 顶部 tab 导航 + 侧边分组菜单 + 面包屑 + 内容区。
 *
 * 首页 tab：由 nav.workspace 配置隐式注入为 tabs 第一项，
 *   路由固定为 `{basePath}/workspace`，组件为 PortalPage，
 *   激活时隐藏侧边栏与面包屑。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { filterNav } from '../permission/filterNav.js'
import { useAuth } from '../permission/auth.js'
import { showToast } from '../utils/toast.js'
import { formatDateTime } from '../utils/datetime.js'
import { mock } from '../../apps/demo/mock.js'
import PageTabs from '../components/PageTabs.vue'
import { menuIcons } from '../icons/menu-icons.js'

const props = defineProps({
  basePath: { type: String, required: true },
  nav: { type: Object, required: true },
  variant: { type: String, default: 'light' },
  collapsible: { type: Boolean, default: true },
  defaultTab: { type: String, default: '' },
  syncTabWithRoute: { type: Boolean, default: true },
  groupLink: { type: String, default: '' },
  defaultTitle: { type: String, default: '' },
  defaultGroup: { type: String, default: '' },
  multiTab: { type: Boolean, default: true },
})

const WORKSPACE_KEY = 'workspace'

const goldRate = ref(null)

async function loadGoldRate() {
  try {
    const result = await mock.query('goldRates', { page: 1, pageSize: 1 })
    goldRate.value = result.list[0] || null
  } catch {
    goldRate.value = null
  }
}

onMounted(loadGoldRate)

// 根据 nav.js 菜单项的 icon 字段查 Lucide 组件，找不到则 fallback 首字
function getIcon(item) {
  return (item.icon && menuIcons[item.icon]) || null
}
function getFallbackLetter(item) {
  return item.icon ? '' : (item.label || '').slice(0, 1)
}

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const collapsed = ref(false)

const workspaceTab = computed(() =>
  props.nav.workspace ? { key: WORKSPACE_KEY, label: props.nav.workspace.label || '首页' } : null
)
const effectiveTabs = computed(() => {
  const filtered = filterNav(props.nav, auth.canAccess).tabs
  return [workspaceTab.value, ...filtered].filter(Boolean)
})
const visibleNav = computed(() => filterNav(props.nav, auth.canAccess))

const isWorkspaceTab = computed(() => activeTab.value === WORKSPACE_KEY)

const fallbackTab = computed(() =>
  props.defaultTab || props.nav.defaultTab || workspaceTab.value?.key || effectiveTabs.value[0]?.key || ''
)
const activeTab = ref(fallbackTab.value)

const currentMenu = computed(() =>
  visibleNav.value.menus[activeTab.value] || visibleNav.value.menus[fallbackTab.value] || { title: '', groups: [] }
)
const currentGroups = computed(() =>
  (currentMenu.value.groups || []).filter((group) => group.items?.length)
)
const sidebarTitle = computed(() => currentMenu.value.title || '')

const foldedMap = reactive({})
function isGroupFolded(index) {
  const key = `${activeTab.value}:${index}`
  return foldedMap[key] ?? currentGroups.value[index]?.collapsed ?? false
}
function toggleGroup(index) {
  foldedMap[`${activeTab.value}:${index}`] = !isGroupFolded(index)
}

function firstPageOf(menu) {
  for (const group of menu?.groups || []) {
    for (const item of group.items || []) {
      if (item.page) return item.page
    }
  }
  return ''
}

function switchTab(key) {
  if (activeTab.value === key) return
  activeTab.value = key
  if (key === WORKSPACE_KEY) {
    const page = props.nav.workspace?.page || 'workspace'
    router.push(`${props.basePath}/${page}`)
    return
  }
  const page = firstPageOf(visibleNav.value.menus[key])
  if (page) router.push(`${props.basePath}/${page}`)
}

watch(
  effectiveTabs,
  (tabs) => {
    if (!tabs.length) return
    if (!tabs.some((tab) => tab.key === activeTab.value)) {
      activeTab.value = tabs.some((tab) => tab.key === fallbackTab.value) ? fallbackTab.value : tabs[0].key
    }
  },
  { immediate: true }
)

watch(
  () => route.path,
  (path) => {
    if (!props.syncTabWithRoute) return
    // 首页路由
    if (props.nav.workspace && path === `${props.basePath}/${props.nav.workspace.page || 'workspace'}`) {
      activeTab.value = WORKSPACE_KEY
      return
    }
    for (const tab of visibleNav.value.tabs) {
      const menu = visibleNav.value.menus[tab.key]
      const hit = (menu?.groups || []).some((group) =>
        (group.items || []).some((item) => {
          if (!item.page) return false
          if (path === `${props.basePath}/${item.page}`) return true
          return route.meta?.listPath === item.page
        })
      )
      if (hit) {
        activeTab.value = tab.key
        break
      }
    }
  },
  { immediate: true }
)

function isActive(item) {
  if (!item.page) return false
  if (route.path === `${props.basePath}/${item.page}`) return true
  return route.meta?.listPath === item.page
}

function onMenuClick(item) {
  if (item.disabled) {
    showToast('该功能暂未开放')
    return
  }
  if (!item.page) {
    showToast('功能开发中')
    return
  }
  router.push(`${props.basePath}/${item.page}`)
}

const currentTitle = computed(() => route.meta?.title || props.defaultTitle || '')
const currentGroup = computed(() => route.meta?.group || props.defaultGroup || currentMenu.value.title || '')
const groupTarget = computed(() => {
  const listPath = route.meta?.listPath
  if (listPath) return `${props.basePath}/${listPath}`
  return props.groupLink || ''
})

function goHome() {
  if (props.nav.workspace) {
    router.push(`${props.basePath}/${props.nav.workspace.page || 'workspace'}`)
    return
  }
  const page = firstPageOf(visibleNav.value.menus[activeTab.value])
  router.push(page ? `${props.basePath}/${page}` : props.basePath)
}

/* ---------- 页面级页签（multiTab） ---------- */

const MAX_PAGE_TABS = 12
const pageTabs = ref([])
const activePageKey = ref('')

function resolveComponentName() {
  const matched = route.matched[route.matched.length - 1]
  const comp = matched?.components?.default
  return comp?.__name || comp?.name || ''
}

function syncPageTab() {
  if (!props.multiTab) return
  const key = route.fullPath
  if (!pageTabs.value.some((tab) => tab.key === key)) {
    let title = route.meta?.title || key
    if (route.params?.id) title = `${title} #${route.params.id}`
    pageTabs.value.push({ key, title, name: resolveComponentName() })
    // 超出上限时淘汰最早打开的非激活页签
    if (pageTabs.value.length > MAX_PAGE_TABS) {
      const staleIndex = pageTabs.value.findIndex((tab) => tab.key !== key)
      if (staleIndex > -1) pageTabs.value.splice(staleIndex, 1)
    }
  }
  activePageKey.value = key
}

// keep-alive 按组件名缓存；路由 key 用 fullPath，保证同组件不同参数各自缓存
const cachedViews = computed(() =>
  props.multiTab ? [...new Set(pageTabs.value.map((tab) => tab.name).filter(Boolean))] : []
)
const pageCacheKey = computed(() =>
  props.multiTab ? route.fullPath : `${activeTab.value}-${auth.state.role}`
)

function switchPageTab(key) {
  if (key === route.fullPath) return
  router.push(key)
}

function closePageTab(key) {
  const index = pageTabs.value.findIndex((tab) => tab.key === key)
  if (index === -1) return
  pageTabs.value.splice(index, 1)
  if (key !== activePageKey.value) return
  const next = pageTabs.value[index] || pageTabs.value[index - 1]
  if (next) router.push(next.key)
  else goHome()
}

watch(() => route.fullPath, syncPageTab, { immediate: true })

// 切换角色时清空已打开页签，避免残留上一个角色的页面
watch(
  () => auth.state.role,
  () => {
    pageTabs.value = []
    syncPageTab()
  }
)
</script>

<style scoped>
.shell {
  height: 100%;
}

.shell-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  height: var(--topbar-height);
  padding: 0 var(--content-gutter);
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-light);
  box-shadow: var(--shadow-sm);
}
.shell-header.is-dark {
  background: var(--bg-sidebar);
  border-bottom-color: var(--bg-sidebar);
  box-shadow: none;
}
.shell-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 160px;
  margin-right: 0;
  flex-shrink: 0;
}
.brand-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-lg);
  color: var(--text-inverse);
  font-size: var(--fs-16);
  font-weight: 700;
  box-shadow: 0 2px 6px rgba(7, 193, 96, 0.3);
}
.brand-name {
  font-size: var(--fs-16);
  font-weight: 700;
  color: var(--text-main);
  letter-spacing: 0.3px;
  white-space: nowrap;
}
.is-dark .brand-name {
  color: var(--text-inverse);
}
.shell-rate {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  flex-shrink: 0;
  margin-left: var(--space-lg);
  padding-left: var(--space-lg);
  border-left: 1px solid var(--border-light);
}
.rate-head {
  display: flex;
  align-items: center;
  gap: 8px;
  line-height: 1;
}
.rate-label {
  font-size: var(--fs-12);
  color: var(--text-muted);
  white-space: nowrap;
}
.rate-badge {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(7, 193, 96, 0.12);
  color: var(--color-success, #07c160);
  font-size: 11px;
  white-space: nowrap;
}
.rate-badge.down {
  background: rgba(245, 63, 63, 0.12);
  color: var(--color-danger, #f53f3f);
}
.rate-body {
  display: flex;
  align-items: baseline;
  gap: 6px;
  line-height: 1;
}
.rate-price {
  font-size: 18px;
  font-weight: 700;
  color: #8a6421;
  letter-spacing: 0.3px;
}
.rate-unit {
  font-size: var(--fs-12);
  color: var(--text-muted);
}
.rate-time {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}
@media (max-width: 1440px) {
  .rate-time { display: none; }
}
@media (max-width: 1200px) {
  .shell-rate { display: none; }
}
.shell-tabs {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  flex: 1;
  height: 100%;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.shell-tabs::-webkit-scrollbar {
  display: none;
}
.shell-tab {
  position: relative;
  padding: 0 16px;
  height: 36px;
  display: flex;
  align-items: center;
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  font-size: var(--fs-15);
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s, background 0.15s;
}
.shell-tab:hover {
  color: var(--text-main);
  background: var(--bg-hover);
}
.shell-tab.active {
  color: var(--color-primary);
  background: var(--color-primary-soft);
  font-weight: 600;
}
.shell-tab.active::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: -2px;
  height: 3px;
  border-radius: 3px;
  background: var(--color-primary);
}
.is-dark .shell-tab {
  color: rgba(255, 255, 255, 0.55);
}
.is-dark .shell-tab:hover {
  color: rgba(255, 255, 255, 0.9);
  background: rgba(255, 255, 255, 0.06);
}
.is-dark .shell-tab.active {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}
.is-dark .shell-tab.active::after {
  background: var(--color-primary);
}
.shell-actions {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  flex-shrink: 0;
}

.shell-sidebar {
  position: fixed;
  top: var(--topbar-height);
  bottom: 0;
  left: 0;
  z-index: 90;
  display: flex;
  flex-direction: column;
  width: var(--sidebar-width);
  background: var(--bg-sidebar);
  border-right: 1px solid var(--sidebar-border);
  transition: width 0.2s ease;
  overflow: hidden;
}
.shell-sidebar.collapsed {
  width: var(--sidebar-width-collapsed);
}
.sidebar-head {
  display: flex;
  align-items: center;
  height: 46px;
  padding: 0 var(--space-lg);
}
.sidebar-title {
  font-size: var(--fs-13);
  color: var(--sidebar-title-text);
  letter-spacing: 0.5px;
  white-space: nowrap;
}
.sidebar-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}
.menu-group {
  margin-bottom: var(--space-sm);
}
.group-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px var(--space-lg) 6px;
  color: var(--sidebar-title-text);
  font-size: var(--fs-12);
  cursor: pointer;
  user-select: none;
}
.group-arrow {
  width: 5px;
  height: 5px;
  border-right: 1px solid var(--sidebar-title-text);
  border-bottom: 1px solid var(--sidebar-title-text);
  transform: rotate(45deg) translateY(-1px);
  transition: transform 0.2s;
}
.menu-group.folded .group-arrow {
  transform: rotate(-45deg) translateY(-2px);
}
.menu-group.folded .group-items {
  display: none;
}
.menu-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  height: 40px;
  margin: 2px var(--space-sm);
  padding: 0 10px;
  border-radius: var(--radius-md);
  color: var(--sidebar-text);
  font-size: var(--fs-13);
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s, color 0.15s;
}
.menu-item:hover {
  background: var(--bg-sidebar-hover);
  color: var(--sidebar-text-hover);
}
.menu-item.active {
  background: var(--sidebar-active-bg);
  color: var(--sidebar-active-text);
}
.menu-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 0 2px 2px 0;
  background: var(--sidebar-active-bar);
}
.menu-item.disabled {
  color: var(--sidebar-disabled);
  cursor: not-allowed;
}
.menu-item.disabled:hover {
  background: transparent;
}
.menu-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  color: var(--sidebar-icon-text);
  font-size: var(--fs-12);
  transition: color 0.15s;
}
.menu-item:hover .menu-icon {
  color: var(--text-main);
}
.menu-item.active .menu-icon {
  color: var(--color-primary);
}
.menu-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
}
.menu-badge {
  padding: 1px 5px;
  border-radius: var(--radius-sm);
  background: var(--sidebar-badge-bg);
  color: var(--sidebar-badge-text);
  font-size: 10px;
}
.collapsed .menu-item {
  justify-content: center;
  padding: 0;
}
.collapsed .menu-item.active::before {
  display: none;
}

.shell-main {
  display: flex;
  flex-direction: column;
  height: 100vh;
  padding-top: var(--topbar-height);
  transition: padding-left 0.2s ease;
}
.shell-main.no-sidebar {
  padding-left: 0 !important;
}
.breadcrumb-bar {
  display: flex;
  align-items: center;
  height: 44px;
  flex: 0 0 44px;
  padding: 0 var(--content-gutter);
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-light);
}
.breadcrumb {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  font-size: var(--fs-13);
  color: var(--text-muted);
}
.breadcrumb-link {
  cursor: pointer;
  transition: color 0.15s;
}
.breadcrumb-link:hover {
  color: var(--color-primary);
}
.sep {
  color: var(--border-color);
}
.breadcrumb .current {
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--text-main);
  letter-spacing: 0.2px;
}
.shell-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.shell-content:not(:empty) {
  padding: var(--space-lg) var(--content-gutter) var(--space-2xl);
}
</style>
