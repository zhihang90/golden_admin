import { computed, reactive } from 'vue'
import { mock } from './mock.js'
import { useAuth } from '../../framework/permission/auth.js'

/** 站内消息类型（与消息中心筛选项、标签配色对应） */
export const SITE_MESSAGE_TYPES = ['金价提醒', '业务待办', '风控预警', '系统公告']

/** 角色 code → 提醒规则里使用的角色名称 */
const ROLE_LABEL = {
  operations: '运营',
  finance: '财务',
  service: '客服',
  risk: '风控',
  management: '管理层',
  store: '门店业务员',
  warehouse: '仓库专员',
}

const state = reactive({
  rows: [],
  loaded: false,
  loading: false,
})

let loadPromise = null

function isVisibleToRole(row, role) {
  // 演示环境超级管理员可查看全部消息，其他角色按推送角色过滤
  if (role === 'super_admin') return true
  const roles = row.targetRoles || []
  return roles.includes('全体') || roles.includes(ROLE_LABEL[role])
}

function isNotice(row) {
  return row.category === 'notice' || row.type === '系统公告'
}

export function loadSiteMessages(force = false) {
  if (state.loaded && !force) return Promise.resolve(state.rows)
  if (loadPromise) return loadPromise
  state.loading = true
  loadPromise = mock.query('siteMessages', { page: 1, pageSize: 10000 })
    .then(({ list }) => {
      state.rows = [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      state.loaded = true
      return state.rows
    })
    .catch((error) => {
      console.error('[SiteMessage] 站内消息加载失败', error)
      throw error
    })
    .finally(() => {
      state.loading = false
      loadPromise = null
    })
  return loadPromise
}

export function messageTypeClass(type) {
  if (type === '金价提醒') return 'tag-warning'
  if (type === '业务待办') return 'tag-info'
  if (type === '风控预警') return 'tag-danger'
  return 'tag-gray'
}

export function useSiteMessages() {
  const { state: authState } = useAuth()
  const messages = computed(() => state.rows.filter((row) => isVisibleToRole(row, authState.role)))
  const actionableMessages = computed(() => messages.value.filter((row) => !isNotice(row)))
  const noticeMessages = computed(() => messages.value.filter((row) => isNotice(row)))
  const unreadCount = computed(() => messages.value.filter((row) => row.status === '未读').length)
  const unreadActionableCount = computed(
    () => actionableMessages.value.filter((row) => row.status === '未读').length
  )
  const unreadNoticeCount = computed(
    () => noticeMessages.value.filter((row) => row.status === '未读').length
  )

  async function markRead(id) {
    const row = state.rows.find((item) => String(item.id) === String(id))
    if (!row || row.status === '已读') return
    const now = new Date().toISOString()
    await mock.update('siteMessages', id, { status: '已读', readAt: now })
    row.status = '已读'
    row.readAt = now
  }

  async function markAllRead() {
    const targets = messages.value.filter((row) => row.status === '未读')
    if (!targets.length) return
    const now = new Date().toISOString()
    await Promise.all(targets.map((row) => mock.update('siteMessages', row.id, { status: '已读', readAt: now })))
    targets.forEach((row) => {
      row.status = '已读'
      row.readAt = now
    })
  }

  async function removeMessage(id) {
    await mock.remove('siteMessages', id)
    const index = state.rows.findIndex((item) => String(item.id) === String(id))
    if (index > -1) state.rows.splice(index, 1)
  }

  return {
    loading: computed(() => state.loading),
    messages,
    actionableMessages,
    noticeMessages,
    unreadCount,
    unreadActionableCount,
    unreadNoticeCount,
    markRead,
    markAllRead,
    removeMessage,
  }
}
