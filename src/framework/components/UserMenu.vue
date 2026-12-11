<template>
  <div class="user-menu" ref="rootRef">
    <button class="user-entry" type="button" :class="{ open }" @click.stop="toggle">
      <span class="avatar" :style="{ background: userAvatarBg }">{{ state.user.name.slice(0, 1) }}</span>
      <span class="user-name">{{ state.user.name }}</span>
      <span class="role-badge">{{ roleLabel }}</span>
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        ref="panelRef"
        class="user-menu-panel"
        :style="{ top: `${panelTop}px`, left: `${panelLeft}px` }"
        @scroll.passive="roleOpen = false"
      >
        <div class="panel-head">
          <span class="panel-avatar" :style="{ background: userAvatarBg }">{{ state.user.name.slice(0, 1) }}</span>
          <div class="panel-user">
            <span class="panel-name">{{ state.user.name }}</span>
            <span class="panel-dept">{{ state.user.department }}</span>
          </div>
          <span class="panel-role">{{ roleLabel }}</span>
        </div>

        <div class="panel-section">
          <div class="panel-row">
            <span class="panel-label">主题颜色</span>
            <div class="panel-theme">
              <ThemeSwitcher :show-mode="false" />
            </div>
          </div>

          <button
            ref="roleRowRef"
            class="panel-row panel-row-link"
            :class="{ 'is-open': roleOpen }"
            type="button"
            @click.stop="toggleRole"
          >
            <span class="panel-label">角色视图</span>
            <span class="panel-value">
              {{ roleLabel }}
              <ChevronRight :size="14" class="panel-value-arrow" />
            </span>
          </button>
        </div>

        <div class="panel-actions">
          <button class="panel-logout" type="button" @click="onLogout">
            <LogOut :size="17" />
            <span>退出登录</span>
          </button>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="open && roleOpen"
        ref="rolePopupRef"
        class="role-popup"
        :style="{ top: `${rolePopupTop}px`, left: `${rolePopupLeft}px` }"
      >
        <button
          v-for="item in roleOptions"
          :key="item.value"
          class="role-option"
          :class="{ active: state.role === item.value }"
          type="button"
          @click.stop="chooseRole(item)"
        >
          <span>{{ item.label }}</span>
          <Check v-if="state.role === item.value" :size="16" class="role-check" />
        </button>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * 用户菜单组件：点击头像/姓名展开下拉面板，集成主题颜色、角色视图、退出登录。
 * - 参考 Trae 客户端用户菜单的展开式交互
 * - 使用 Teleport 渲染到 body，避免被顶栏 overflow 截断
 * - 点击外部或 Esc 自动收起
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronRight, Check, LogOut } from 'lucide-vue-next'
import ThemeSwitcher from './ThemeSwitcher.vue'
import { ROLE_OPTIONS, useAuth } from '../permission/auth.js'

const router = useRouter()
const { state, logout, roleLabel, setRole } = useAuth()
const roleOptions = ROLE_OPTIONS

const rootRef = ref(null)
const panelRef = ref(null)
const open = ref(false)
const panelTop = ref(0)
const panelLeft = ref(0)

const roleRowRef = ref(null)
const rolePopupRef = ref(null)
const roleOpen = ref(false)
const rolePopupTop = ref(0)
const rolePopupLeft = ref(0)

const userAvatarBg = computed(() => 'var(--color-primary)')

function toggle() {
  open.value ? close() : openPanel()
}

async function openPanel() {
  if (!rootRef.value) return
  // 先让面板挂载，这样能正确测量 viewport
  open.value = true
  await nextTick()
  positionPanel()
}

function positionPanel() {
  if (!rootRef.value) return
  const rect = rootRef.value.getBoundingClientRect()
  const panelWidth = 300
  const panelHeight = panelRef.value?.offsetHeight || 340
  let left = rect.right - panelWidth
  left = Math.max(12, Math.min(left, window.innerWidth - panelWidth - 12))
  let top = rect.bottom + 8
  if (top + panelHeight > window.innerHeight - 12) {
    top = Math.max(12, rect.top - panelHeight - 8)
  }
  panelLeft.value = left
  panelTop.value = top
}

function close() {
  open.value = false
  roleOpen.value = false
}

async function toggleRole() {
  roleOpen.value = !roleOpen.value
  if (!roleOpen.value) return
  await nextTick()
  positionRolePopup()
}

function positionRolePopup() {
  const rect = roleRowRef.value?.getBoundingClientRect()
  if (!rect) return
  const width = 200
  const height = rolePopupRef.value?.offsetHeight || 180
  let left = rect.right + 8
  if (left + width > window.innerWidth - 12) left = rect.left - width - 8
  left = Math.max(12, left)
  let top = rect.top - 6
  if (top + height > window.innerHeight - 12) top = window.innerHeight - height - 12
  top = Math.max(12, top)
  rolePopupLeft.value = left
  rolePopupTop.value = top
}

function chooseRole(option) {
  setRole(option.value)
  roleOpen.value = false
}

function onLogout() {
  close()
  logout()
  router.replace('/admin/login')
}

function onKeydown(event) {
  if (event.key === 'Escape') close()
}

function onDocumentClick(event) {
  const target = event.target
  if (!target || !(target instanceof Element)) return
  const inRoleRow = roleRowRef.value?.contains(target)
  const inRolePopup = rolePopupRef.value?.contains(target)
  if (roleOpen.value && !inRoleRow && !inRolePopup) roleOpen.value = false
  if (!open.value) return
  // 点击入口按钮或下拉面板内部都不关闭
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
  if (inRolePopup) return
  close()
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('click', onDocumentClick, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('click', onDocumentClick, true)
})
</script>

<style scoped>
.user-menu {
  position: relative;
}

.user-entry {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  height: 40px;
  padding: 0 8px;
  border: none;
  border-radius: var(--radius-lg);
  background: transparent;
  cursor: pointer;
  color: inherit;
  text-align: left;
  transition: background 0.15s;
}
.user-entry:hover {
  background: var(--bg-hover);
}
.user-entry.open {
  background: var(--bg-hover-strong);
}
.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  color: var(--text-inverse);
  font-size: var(--fs-12);
  font-weight: 600;
  flex-shrink: 0;
}
.user-name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--fs-13);
  font-weight: 500;
  color: var(--text-main);
}
.role-badge {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  background: var(--color-success-soft);
  color: var(--color-success);
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
}

/* ---------- 下拉面板 ---------- */
.user-menu-panel {
  position: fixed;
  z-index: 900;
  width: 300px;
  max-height: calc(100vh - 24px);
  padding: 8px;
  overflow-y: auto;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 16px;
  box-shadow: var(--shadow-lg);
  animation: panel-rise 0.18s ease-out;
}
@keyframes panel-rise {
  from {
    opacity: 0;
    transform: translateY(-6px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.panel-head {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding-bottom: var(--space-md);
  border-bottom: 1px solid var(--border-light);
}
.panel-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: var(--text-inverse);
  font-size: var(--fs-15);
  font-weight: 600;
}
.panel-user {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.panel-name {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.panel-dept {
  font-size: var(--fs-12);
  color: var(--text-muted);
}
.panel-role {
  padding: 2px 8px;
  border-radius: var(--radius-full);
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-size: var(--fs-12);
  font-weight: 500;
  white-space: nowrap;
}

.panel-section {
  display: flex;
  flex-direction: column;
  padding: 6px 0;
  border-bottom: 1px solid var(--border-light);
}
.panel-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  height: 38px;
  padding: 0 8px;
}
.panel-label {
  font-size: 14px;
  color: var(--text-main);
  white-space: nowrap;
}
.panel-theme {
  flex: 1;
  display: flex;
  justify-content: flex-end;
}
.panel-theme :deep(.theme-switcher) {
  gap: var(--space-xs);
}
.panel-theme :deep(.mode-select) {
  height: 28px;
  font-size: var(--fs-12);
}
.panel-row-link {
  width: 100%;
  border: none;
  border-radius: 8px;
  background: transparent;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}
.panel-row-link:hover {
  background: var(--bg-hover);
}
.panel-row-link.is-open {
  background: var(--bg-hover-strong);
}
.panel-value {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-secondary);
  font-size: var(--fs-13);
  white-space: nowrap;
}
.panel-value-arrow {
  color: var(--text-muted);
}

.role-popup {
  position: fixed;
  z-index: 910;
  width: 200px;
  padding: 6px;
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
  animation: role-pop 0.15s ease-out;
}
@keyframes role-pop {
  from {
    opacity: 0;
    transform: translateX(-4px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}
.role-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-main);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}
.role-option:hover {
  background: var(--bg-muted);
}
.role-option.active {
  font-weight: 500;
}
.role-check {
  flex-shrink: 0;
  color: var(--text-main);
}

.panel-actions {
  padding-top: 8px;
}
.panel-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 40px;
  padding: 0 var(--space-md);
  border: none;
  border-radius: 10px;
  background: var(--bg-muted);
  color: var(--text-main);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.15s;
}
.panel-logout:hover {
  background: var(--bg-sidebar-hover);
}

</style>
