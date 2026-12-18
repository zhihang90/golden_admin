<template>
  <div class="shell">
    <aside class="shell-sidebar" :class="{ collapsed }">
      <div class="sidebar-top">
        <div class="sidebar-brand">
          <span class="brand-logo" aria-hidden="true">金</span>
          <span class="brand-name">金亥投资金</span>
        </div>
        <button
          class="sidebar-toggle"
          type="button"
          :title="collapsed ? '展开侧栏' : '收起侧栏'"
          @click="collapsed = !collapsed"
        >
          <PanelLeftOpen v-if="collapsed" :size="17" />
          <PanelLeftClose v-else :size="17" />
        </button>
      </div>

      <div class="sidebar-scroll">
        <nav class="primary-nav">
          <template v-for="tab in effectiveTabs" :key="tab.key">
            <button
              class="primary-item"
              :class="{ active: activeTab === tab.key, expanded: expandedTab === tab.key }"
              type="button"
              :title="collapsed ? tab.label : ''"
              @click="switchTab(tab.key)"
            >
              <span class="primary-icon">
                <component :is="tabIcon(tab)" :size="18" :stroke-width="2" />
              </span>
              <span class="primary-label">{{ tab.label }}</span>
              <span v-if="navBadge(tab.key)" class="primary-badge" :class="{ 'is-dot': collapsed }">
                {{ collapsed ? '' : navBadgeText(navBadge(tab.key)) }}
              </span>
            </button>

            <div v-if="expandedTab === tab.key && !isLeafTab(tab.key) && groupsFor(tab.key).length" class="subtree">
              <template v-for="(group, groupIndex) in groupsFor(tab.key)" :key="`${tab.key}:${groupIndex}`">
                <button
                  v-if="groupsFor(tab.key).length > 1"
                  class="subtree-group"
                  :class="{ collapsed: !groupOpen(tab.key, groupIndex) }"
                  type="button"
                  @click="toggleGroup(tab.key, groupIndex)"
                >
                  <span class="subtree-group-label">{{ group.label }}</span>
                  <ChevronDown :size="13" />
                </button>
                <div v-show="groupOpen(tab.key, groupIndex)" class="subtree-items">
                  <div
                    v-for="item in group.items"
                    :key="item.page || item.label"
                    class="menu-item"
                    :class="{ active: isActive(item), disabled: item.disabled, nested: groupsFor(tab.key).length > 1 }"
                    :title="item.label"
                    @click="onMenuClick(item)"
                  >
                    <span class="menu-icon">
                      <component v-if="getIcon(item)" :is="getIcon(item)" :size="16" :stroke-width="2" />
                      <template v-else>{{ getFallbackLetter(item) }}</template>
                    </span>
                    <span class="menu-label">{{ item.label }}</span>
                    <span v-if="!item.page && !item.disabled" class="menu-badge">待建</span>
                  </div>
                </div>
              </template>
            </div>
          </template>
        </nav>
      </div>

      <div class="sidebar-footer">
        <div class="footer-user">
          <slot name="actions" />
        </div>
      </div>
    </aside>

    <main class="shell-main" :class="{ collapsed }">
      <div v-if="multiTab && pageTabs.length" class="shell-topbar">
        <div class="topbar-tabs">
          <button
            v-for="tab in pageTabs"
            :key="tab.key"
            class="topbar-tab"
            :class="{ active: tab.key === activePageKey }"
            type="button"
            :title="tab.title"
            @click="switchPageTab(tab.key)"
          >
            <span class="topbar-tab-title">{{ tab.title }}</span>
            <span v-if="!isWorkspaceTab(tab)" class="topbar-tab-close" @click.stop="closePageTab(tab.key)">×</span>
          </button>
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
 * 应用外壳：WorkBuddy 式单侧栏布局。
 *
 * 品牌、金价、一级导航、当前模块二级菜单、账号统一收进左侧栏；
 * 右侧内容区占满剩余宽度，顶部仅保留页面页签与面包屑。
 *
 * 首页 tab：由 nav.workspace 配置隐式注入为 tabs 第一项，
 *   路由固定为 `{basePath}/workspace`，组件为 PortalPage。
 */
import { computed, ref, watch } from 'vue'
import { PanelLeftClose, PanelLeftOpen, ChevronDown } from 'lucide-vue-next'
import { useRoute, useRouter } from 'vue-router'
import { filterNav } from '../permission/filterNav.js'
import { useAuth } from '../permission/auth.js'
import { showToast } from '../utils/toast.js'
import { menuIcons } from '../icons/menu-icons.js'

const props = defineProps({
  basePath: { type: String, required: true },
  nav: { type: Object, required: true },
  variant: { type: String, default: 'light' },
  defaultTab: { type: String, default: '' },
  syncTabWithRoute: { type: Boolean, default: true },
  groupLink: { type: String, default: '' },
  defaultTitle: { type: String, default: '' },
  defaultGroup: { type: String, default: '' },
  multiTab: { type: Boolean, default: true },
  badges: { type: Object, default: () => ({}) },
})

const WORKSPACE_KEY = 'workspace'
const TAB_ICONS = {
  workspace: 'layout-dashboard',
  market: 'trending-up',
  product: 'package',
  trade: 'shopping-cart',
  member: 'users',
  funds: 'wallet',
  risk: 'shield-check',
  system: 'settings',
}

function getIcon(item) {  return (item.icon && menuIcons[item.icon]) || null
}
function getFallbackLetter(item) {
  return item.icon ? '' : (item.label || '').slice(0, 1)
}
function tabIcon(tab) {
  return menuIcons[TAB_ICONS[tab.key]] || menuIcons.home
}
function navBadge(key) {
  const value = Number(props.badges?.[key] || 0)
  return value > 0 ? value : 0
}
function navBadgeText(value) {
  return value > 99 ? '99+' : String(value)
}

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const collapsed = ref(false)

const workspaceTab = computed(() =>
  props.nav.workspace ? { key: WORKSPACE_KEY, label: props.nav.workspace.label || '工作台' } : null
)
const workspacePath = computed(() => `${props.basePath}/${props.nav.workspace?.page || 'workspace'}`)
const effectiveTabs = computed(() => {
  const filtered = filterNav(props.nav, auth.canAccess).tabs.filter((tab) => tab.key !== WORKSPACE_KEY)
  return [workspaceTab.value, ...filtered].filter(Boolean)
})
const visibleNav = computed(() => filterNav(props.nav, auth.canAccess))

const fallbackTab = computed(() =>
  props.defaultTab || props.nav.defaultTab || workspaceTab.value?.key || effectiveTabs.value[0]?.key || ''
)
const activeTab = ref(fallbackTab.value)

const expandedTab = ref('')
function groupsFor(key) {
  return visibleNav.value.menus[key]?.groups || []
}

/**
 * 一级菜单下只有一个分组、且该分组只有一个页面时，视为“叶子一级菜单”：
 * 侧栏不展开二级子项，点击一级菜单直接进入该页面。
 */
function leafPageOf(key) {
  const groups = groupsFor(key)
  if (groups.length !== 1) return ''
  const items = groups[0].items || []
  return items.length === 1 ? (items[0].page || '') : ''
}
function isLeafTab(key) {
  if (key === WORKSPACE_KEY) return !groupsFor(key).length
  return Boolean(leafPageOf(key))
}

const collapsedGroups = ref(new Set())
function groupOpen(tabKey, index) {
  return !collapsedGroups.value.has(`${tabKey}:${index}`)
}
function toggleGroup(tabKey, index) {
  const key = `${tabKey}:${index}`
  const next = new Set(collapsedGroups.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  collapsedGroups.value = next
}
function expandActiveGroup() {
  const groups = groupsFor(activeTab.value)
  if (groups.length < 2) return
  const index = groups.findIndex((group) => (group.items || []).some((item) => isActive(item)))
  if (index < 0) return
  const key = `${activeTab.value}:${index}`
  if (!collapsedGroups.value.has(key)) return
  const next = new Set(collapsedGroups.value)
  next.delete(key)
  collapsedGroups.value = next
}

function firstPageOf(menu) {
  const groups = menu?.groups || []
  // 菜单可指定 landing 作为一级菜单的默认落地页，未指定或不可用时回退到第一个页面
  if (menu?.landing) {
    const landingVisible = groups.some((group) =>
      (group.items || []).some((item) => item.page === menu.landing && !item.disabled),
    )
    if (landingVisible) return menu.landing
  }
  for (const group of groups) {
    for (const item of group.items || []) {
      if (item.page) return item.page
    }
  }
  return ''
}

function switchTab(key) {
  if (key === WORKSPACE_KEY) {
    const sameTab = activeTab.value === key
    activeTab.value = key
    expandedTab.value = groupsFor(key).length ? (sameTab && expandedTab.value === key ? '' : key) : ''
    const page = props.nav.workspace?.page || 'workspace'
    router.push(`${props.basePath}/${page}`)
    return
  }
  const leafPage = leafPageOf(key)
  if (leafPage) {
    activeTab.value = key
    expandedTab.value = ''
    router.push(`${props.basePath}/${leafPage}`)
    return
  }
  const sameTab = activeTab.value === key
  activeTab.value = key
  expandedTab.value = sameTab && expandedTab.value === key ? '' : key
  if (sameTab) return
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
    if (props.nav.workspace && path === `${props.basePath}/${props.nav.workspace.page || 'workspace'}`) {
      activeTab.value = WORKSPACE_KEY
      expandedTab.value = groupsFor(WORKSPACE_KEY).length ? WORKSPACE_KEY : ''
      return
    }
    const workspaceHit = groupsFor(WORKSPACE_KEY).some((group) =>
      (group.items || []).some((item) => item.page && (path === `${props.basePath}/${item.page}` || route.meta?.listPath === item.page))
    )
    if (workspaceHit) {
      activeTab.value = WORKSPACE_KEY
      expandedTab.value = WORKSPACE_KEY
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
        expandedTab.value = isLeafTab(tab.key) ? '' : tab.key
        break
      }
    }
    expandActiveGroup()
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

function goHome() {
  if (props.nav.workspace) {
    router.push(`${props.basePath}/${props.nav.workspace.page || 'workspace'}`)
    return
  }
  const page = firstPageOf(visibleNav.value.menus[activeTab.value])
  router.push(page ? `${props.basePath}/${page}` : props.basePath)
}

/* ---------- 页面级页签（multiTab） ---------- */

const MAX_PAGE_TABS = 4
const pageTabs = ref([])
const activePageKey = ref('')

function isWorkspaceTab(tab) {
  return tab.key === workspacePath.value
}

/** 工作台常驻第一个页签，其他页面只能排在它后面 */
function ensureWorkspaceTab() {
  if (!workspaceTab.value) return
  const tab = {
    key: workspacePath.value,
    title: workspaceTab.value.label,
    name: 'PortalPage',
  }
  const index = pageTabs.value.findIndex((item) => item.key === tab.key)
  if (index === -1) pageTabs.value.unshift(tab)
  else if (index > 0) {
    pageTabs.value.splice(index, 1)
    pageTabs.value.unshift(tab)
  }
}

function resolveComponentName() {
  const matched = route.matched[route.matched.length - 1]
  const comp = matched?.components?.default
  return comp?.__name || comp?.name || ''
}

function syncPageTab() {
  if (!props.multiTab) return
  ensureWorkspaceTab()
  const key = route.fullPath
  if (!pageTabs.value.some((tab) => tab.key === key)) {
    let title = route.meta?.title || key
    if (route.params?.id) title = `${title} #${route.params.id}`
    pageTabs.value.push({ key, title, name: resolveComponentName() })
    if (pageTabs.value.length > MAX_PAGE_TABS) {
      const staleIndex = pageTabs.value.findIndex((tab) => tab.key !== key && !isWorkspaceTab(tab))
      if (staleIndex > -1) pageTabs.value.splice(staleIndex, 1)
    }
  }
  activePageKey.value = key
}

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
  if (key === workspacePath.value) return
  const index = pageTabs.value.findIndex((tab) => tab.key === key)
  if (index === -1) return
  pageTabs.value.splice(index, 1)
  if (key !== activePageKey.value) return
  const next = pageTabs.value[index] || pageTabs.value[index - 1]
  if (next) router.push(next.key)
  else goHome()
}

watch(() => route.fullPath, syncPageTab, { immediate: true })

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
  position: relative;
  height: calc(100% - 16px);
  margin: 8px;
  border-radius: 16px;
  overflow: hidden;
  background: var(--bg-card);
  box-shadow: 0 10px 34px rgba(15, 23, 42, 0.12);
}

.shell-sidebar {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  width: var(--sidebar-width);
  background: var(--bg-page);
  overflow: hidden;
  transition: width 0.2s ease;
}
.shell-sidebar.collapsed {
  width: var(--sidebar-width-collapsed);
}

.sidebar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  padding: 12px 10px 6px;
  flex-shrink: 0;
}
.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}
/* logo 占位：圆角方块 + 品牌字，后续替换为正式 logo 图片 */
.brand-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: linear-gradient(135deg, #f2cd7c 0%, #c8922f 100%);
  color: #fff;
  font-size: var(--fs-14);
  font-weight: 700;
  line-height: 1;
}
.brand-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-main);
  font-size: var(--fs-14);
  font-weight: 600;
  letter-spacing: 0.02em;
}
.shell-sidebar.collapsed .sidebar-top {
  justify-content: center;
  padding: 12px 0 6px;
}
.shell-sidebar.collapsed .sidebar-brand {
  display: none;
}
.sidebar-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.sidebar-toggle:hover {
  background: var(--bg-sidebar-hover);
  color: var(--text-main);
}

.sidebar-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 2px 6px 8px;
}
.primary-nav {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.primary-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--sidebar-text);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.primary-item:hover {
  background: var(--bg-sidebar-hover);
  color: var(--sidebar-text-hover);
}
.primary-item.active {
  background: var(--sidebar-active-bg);
  color: var(--sidebar-active-text);
  font-weight: 500;
}
.primary-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  color: var(--sidebar-icon-text);
  flex-shrink: 0;
}
.primary-item:hover .primary-icon {
  color: var(--text-main);
}
.primary-item.active .primary-icon {
  color: var(--sidebar-active-text);
}
.primary-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.primary-badge {
  flex-shrink: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--radius-full);
  background: var(--color-danger);
  color: var(--text-inverse);
  font-size: 10px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.subtree {
  padding: 2px 0 4px 12px;
}
.subtree-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  width: 100%;
  margin-top: 2px;
  padding: 6px 10px 4px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s;
}
.subtree-group:hover {
  color: var(--text-secondary);
}
.subtree-group svg {
  flex-shrink: 0;
  transition: transform 0.15s;
}
.subtree-group.collapsed svg {
  transform: rotate(-90deg);
}
.subtree-items {
  display: flex;
  flex-direction: column;
}
.menu-item.nested {
  height: 30px;
  padding-left: 22px;
  font-size: 13px;
}
.menu-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  margin: 0;
  padding: 0 10px;
  border-radius: var(--radius-md);
  color: var(--sidebar-text);
  font-size: 14px;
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
  flex: 0 0 20px;
  width: 20px;
  height: 20px;
  color: var(--sidebar-icon-text);
  font-size: var(--fs-12);
  transition: color 0.15s;
}
.menu-item:hover .menu-icon {
  color: var(--text-main);
}
.menu-item.active .menu-icon {
  color: var(--sidebar-active-text);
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

.sidebar-footer {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  padding: 8px 10px 12px;
  background: transparent;
}
.footer-user {
  flex: 1;
  min-width: 0;
}
.sidebar-footer :deep(.user-entry) {
  width: 100%;
}
.sidebar-footer :deep(.user-name) {
  min-width: 0;
}

.collapsed .subtree {
  display: none;
}
.collapsed .sidebar-scroll {
  padding: 2px 6px 8px;
}
.collapsed .primary-item {
  justify-content: center;
  padding: 0;
}
.collapsed .primary-label {
  display: none;
}
.collapsed .primary-badge {
  position: absolute;
  top: 3px;
  right: 6px;
  min-width: 8px;
  width: 8px;
  height: 8px;
  padding: 0;
  font-size: 0;
  line-height: 0;
}
.collapsed .sidebar-top {
  justify-content: center;
  padding: 10px 0 4px;
}
.collapsed .sidebar-footer {
  padding: 8px 0;
}
.collapsed .footer-user {
  width: 100%;
}
.collapsed .sidebar-footer :deep(.user-entry) {
  justify-content: center;
  padding: 0;
}
.collapsed .sidebar-footer :deep(.user-name),
.collapsed .sidebar-footer :deep(.role-badge) {
  display: none;
}

.shell-main {
  display: flex;
  flex-direction: column;
  height: 100%;
  margin-left: var(--sidebar-width);
  overflow: hidden;
  background: var(--bg-page);
  transition: margin-left 0.2s ease;
}
.shell-main.collapsed {
  margin-left: var(--sidebar-width-collapsed);
}
.shell-topbar {
  display: flex;
  align-items: flex-end;
  height: 52px;
  flex: 0 0 52px;
  padding: 8px 12px 0 var(--content-gutter);
  background: var(--bg-page);
}
.topbar-tabs {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.topbar-tabs::-webkit-scrollbar {
  display: none;
}
/* 浏览器式页签：非激活为灰底胶囊，激活为白底页签向下与内容衔接，底角大弧度过渡 */
.topbar-tab {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--border-lighter);
  border-radius: 10px;
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.topbar-tab:hover {
  background: var(--bg-sidebar-hover);
  color: var(--text-main);
}
.topbar-tab.active {
  position: relative;
  z-index: 1;
  height: 40px;
  background: var(--bg-card);
  border-color: var(--border-light);
  border-bottom-color: var(--bg-card);
  border-radius: 10px 10px 0 0;
  color: var(--text-main);
  font-weight: 500;
  box-shadow: 0 -1px 3px rgba(15, 23, 42, 0.06);
}
.topbar-tab-title {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.topbar-tab-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1;
  opacity: 0;
  transition: opacity 0.15s, background 0.15s;
}
.topbar-tab:hover .topbar-tab-close,
.topbar-tab.active .topbar-tab-close {
  opacity: 1;
}
.topbar-tab-close:hover {
  background: var(--bg-muted);
  color: var(--text-main);
}
.shell-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: var(--bg-card);
  border-radius: 16px;
}
.shell-content:not(:empty) {
  padding: var(--space-lg) var(--content-gutter) var(--space-2xl);
}
</style>
