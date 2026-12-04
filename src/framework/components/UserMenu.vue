<template>
  <div class="user-menu" ref="rootRef">
    <button class="user-entry" type="button" :class="{ open }" @click.stop="toggle">
      <span class="avatar" :style="{ background: userAvatarBg }">{{ state.user.name.slice(0, 1) }}</span>
      <span class="user-meta">
        <span class="user-name">{{ state.user.name }}</span>
        <span class="user-dept">{{ state.user.department }}</span>
      </span>
      <span class="caret"></span>
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        ref="panelRef"
        class="user-menu-panel"
        :style="{ top: `${panelTop}px`, left: `${panelLeft}px` }"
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
            <span class="panel-label">主题外观</span>
            <div class="panel-theme">
              <ThemeSwitcher :show-brand="false" />
            </div>
          </div>

          <div class="panel-row">
            <span class="panel-label">主题颜色</span>
            <div class="panel-theme">
              <ThemeSwitcher :show-mode="false" />
            </div>
          </div>

          <div class="panel-row">
            <span class="panel-label">角色视图</span>
            <select class="role-select" :value="state.role" @change="onRoleChange">
              <option v-for="item in roleOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
          </div>
        </div>

        <div class="panel-actions">
          <button class="panel-action danger" type="button" @click="onLogout">
            <span>退出登录</span>
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * 用户菜单组件：点击头像/姓名展开下拉面板，集成主题外观、主题颜色、退出登录。
 * - 参考 Trae 客户端用户菜单的展开式交互
 * - 使用 Teleport 渲染到 body，避免被顶栏 overflow 截断
 * - 点击外部或 Esc 自动收起
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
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

const userAvatarBg = computed(() => 'var(--color-primary)')

function toggle() {
  open.value ? close() : openPanel()
}

async function openPanel() {
  if (!rootRef.value) return
  // 先让面板挂载，这样能正确测量 viewport
  open.value = true
  await nextTick()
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
}

function onRoleChange(event) {
  setRole(event.target.value)
  close()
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
  if (!open.value) return
  const target = event.target
  if (!target || !(target instanceof Element)) return
  // 点击入口按钮或下拉面板内部都不关闭
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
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
  height: 32px;
  padding: 0 6px 0 10px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
  color: inherit;
  transition: background 0.15s;
}
.user-entry:hover,
.user-entry.open {
  background: var(--bg-muted);
}
.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--text-inverse);
  font-size: var(--fs-13);
  font-weight: 600;
  flex-shrink: 0;
}
.user-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  white-space: nowrap;
  text-align: left;
}
.user-name {
  font-size: var(--fs-13);
  font-weight: 500;
  color: var(--text-main);
}
.user-dept {
  font-size: var(--fs-11);
  color: var(--text-muted);
}
.caret {
  width: 0;
  height: 0;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 5px solid var(--text-muted);
  transition: transform 0.15s;
}
.user-entry.open .caret {
  transform: rotate(180deg);
}

/* ---------- 下拉面板 ---------- */
.user-menu-panel {
  position: fixed;
  z-index: 60;
  width: 300px;
  padding: var(--space-md);
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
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
  gap: var(--space-md);
  padding: var(--space-md) 0;
}
.panel-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}
.panel-label {
  font-size: var(--fs-13);
  color: var(--text-secondary);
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
  height: 26px;
  font-size: var(--fs-12);
}
.role-select {
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  color: var(--text-main);
  font-size: var(--fs-12);
  outline: none;
}

.panel-actions {
  padding-top: var(--space-md);
  border-top: 1px solid var(--border-light);
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}
.panel-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  width: 100%;
  height: 36px;
  padding: 0 var(--space-md);
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-main);
  font-size: var(--fs-13);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.panel-action:hover {
  background: var(--bg-muted);
}
.panel-action.danger {
  color: var(--color-danger);
}
.panel-action.danger:hover {
  background: var(--color-danger-soft);
}
</style>
