<template>
  <div class="msg-rail">
    <section class="msg-card msg-card--messages">
      <div class="msg-card-head">
        <div class="msg-card-title">
          <h3>站内消息</h3>
          <span v-if="unreadActionableCount" class="msg-pending-chip">{{ unreadActionableCount }} 条待处理未读</span>
        </div>
      </div>

      <div class="msg-action-list">
        <button
          v-for="row in visibleActionable"
          :key="row.id"
          class="msg-action-row"
          type="button"
          :title="row.title"
          @click="openDetail(row)"
        >
          <span class="msg-dot show"></span>
          <span class="msg-action-main">
            <span class="msg-action-meta">
              <span class="tag" :class="messageTypeClass(row.type)">{{ row.type }}</span>
              <span class="msg-time">{{ shortTime(row.createdAt) }}</span>
            </span>
            <span class="msg-action-title">{{ row.title }}</span>
          </span>
        </button>
        <div v-if="!visibleActionable.length" class="msg-empty">{{ loading ? '消息加载中…' : '暂无待处理消息' }}</div>
      </div>
      <div class="msg-card-foot">
        <button class="msg-card-all" type="button" @click="openAll()">全部消息 ›</button>
      </div>
    </section>

    <section class="msg-card msg-card--notices">
      <div class="msg-card-head">
        <div class="msg-card-title">
          <h3>公告通知</h3>
          <span v-if="unreadNoticeCount" class="msg-notice-unread">
            <i class="msg-notice-indicator"></i>{{ unreadNoticeCount }} 条未读
          </span>
          <span v-else class="msg-idle-text">暂无未读</span>
        </div>
      </div>

      <div class="msg-notice-list">
        <button
          v-for="row in previewNotices"
          :key="row.id"
          class="msg-notice-row"
          :class="{ unread: row.status === '未读' }"
          type="button"
          :title="row.title"
          @click="openDetail(row)"
        >
          <span class="msg-notice-row-dot" :class="{ show: row.status === '未读' }"></span>
          <span class="msg-notice-title">{{ row.title }}</span>
          <span class="msg-notice-date">{{ shortDate(row.createdAt) }}</span>
        </button>
        <div v-if="!previewNotices.length" class="msg-empty">{{ loading ? '消息加载中…' : '暂无公告通知' }}</div>
      </div>
      <div class="msg-card-foot">
        <button class="msg-card-all" type="button" @click="openAll('notice')">全部公告 ›</button>
      </div>
    </section>
  </div>

  <ProModal
    v-model:visible="allVisible"
    :title="noticeOnly ? '全部公告' : '全部消息'"
    width="760px"
    height="min(calc(100vh - 48px), 760px)"
    :show-footer="false"
  >
    <div class="all-wrap">
      <StatusTabs v-model="allTab" :tabs="allTabs" />

      <div class="all-filters">
        <ProSelect v-model="typeFilter" class="form-control all-type-select">
          <option value="">全部类型</option>
          <option v-for="item in SITE_MESSAGE_TYPES" :key="item" :value="item">{{ item }}</option>
        </ProSelect>
        <button class="btn btn-sm all-readall" type="button" :disabled="!scopedUnreadCount || markingAll" @click="onMarkAllRead">
          {{ markingAll ? '处理中…' : '全部标为已读' }}
        </button>
      </div>

      <div class="all-card">
        <div v-if="loading" class="empty">
          <span class="spinner"></span>
          <span>消息加载中…</span>
        </div>
        <template v-else-if="pagedRows.length">
          <article
            v-for="row in pagedRows"
            :key="row.id"
            class="msg-item"
            :class="{ unread: row.status === '未读' }"
            @click="openDetail(row)"
          >
            <span class="msg-dot" :class="{ show: row.status === '未读' }"></span>
            <button class="msg-body" type="button" @click.stop="openDetail(row)">
              <span class="msg-title-row">
                <span class="tag" :class="messageTypeClass(row.type)">{{ row.type }}</span>
                <strong class="msg-title">{{ row.title }}</strong>
              </span>
              <span class="msg-summary">{{ row.content }}</span>
              <span class="msg-meta">
                <span>来源：{{ row.source }}</span>
                <span>{{ formatDateTime(row.createdAt) }}</span>
              </span>
            </button>
            <div v-if="row.status === '未读'" class="msg-actions">
              <button class="btn btn-text" type="button" @click.stop="onMarkRead(row)">标为已读</button>
            </div>
          </article>
        </template>
        <div v-else class="empty">
          <strong class="empty-title">{{ emptyText }}</strong>
          <span>当前筛选条件下没有站内消息</span>
        </div>

        <div v-if="filteredRows.length" class="pager">
          <span class="pager-total">共 {{ filteredRows.length }} 条</span>
          <div class="pager-pages">
            <button class="page-btn" type="button" :disabled="page <= 1" @click="page -= 1">上一页</button>
            <span class="all-page-num">{{ page }} / {{ totalPages }}</span>
            <button class="page-btn" type="button" :disabled="page >= totalPages" @click="page += 1">下一页</button>
          </div>
        </div>
      </div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="detailVisible"
    title="消息详情"
    width="640px"
    height="min(calc(100vh - 48px), 560px)"
    :close-on-mask="true"
  >
    <div v-if="detail" class="detail-stack">
      <div class="detail-head">
        <div class="detail-tags">
          <span class="tag" :class="messageTypeClass(detail.type)">{{ detail.type }}</span>
          <span class="tag" :class="detail.status === '未读' ? 'tag-warning' : 'tag-gray'">{{ detail.status }}</span>
        </div>
        <h3>{{ detail.title }}</h3>
        <span class="detail-id">{{ detail.id }}</span>
      </div>

      <div class="desc-grid">
        <div class="desc-item"><span class="desc-label">推送来源</span><span class="desc-value">{{ detail.source }}</span></div>
        <div class="desc-item"><span class="desc-label">推送时间</span><span class="desc-value">{{ formatDateTime(detail.createdAt) }}</span></div>
        <div class="desc-item"><span class="desc-label">接收角色</span><span class="desc-value">{{ (detail.targetRoles || []).join('、') || '-' }}</span></div>
        <div class="desc-item"><span class="desc-label">阅读时间</span><span class="desc-value">{{ detail.readAt ? formatDateTime(detail.readAt) : '未读' }}</span></div>
      </div>

      <section class="content-card">
        <div class="content-head">消息内容</div>
        <p class="msg-content">{{ detail.content }}</p>
      </section>
    </div>

    <template #footer>
      <button class="btn" type="button" @click="detailVisible = false">关闭</button>
      <button
        v-if="detail?.relatedPage"
        class="btn btn-primary"
        type="button"
        @click="goRelated(detail)"
      >{{ detail.relatedLabel || '去处理' }}</button>
    </template>
  </ProModal>

</template>

<script setup>
/**
 * 工作台右侧提醒栏：所有角色共用。
 * 拆成「站内消息」与「公告通知」两张卡片，均固定高度；
 * 站内消息展示最多 4 条未读待处理消息，公告通知展示最近 4 条；
 * 完整历史在「全部消息」弹层内查看，不单独开路由页。
 */
import { computed, onDeactivated, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import StatusTabs from '../../../framework/components/StatusTabs.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import {
  SITE_MESSAGE_TYPES,
  loadSiteMessages,
  messageTypeClass,
  useSiteMessages,
} from '../site-message-store.js'

const PAGE_SIZE = 10

const router = useRouter()
const {
  messages,
  actionableMessages,
  noticeMessages,
  unreadActionableCount,
  unreadNoticeCount,
  loading,
  markRead,
  markAllRead,
} = useSiteMessages()

const visibleActionable = computed(() =>
  actionableMessages.value
    .filter((row) => row.status === '未读')
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 4)
)

const previewNotices = computed(() => noticeMessages.value.slice(0, 4))

function shortTime(value) {
  const text = formatDateTime(value)
  return text && text.length >= 16 ? text.slice(5, 16) : text
}

function shortDate(value) {
  const text = formatDateTime(value)
  return text && text.length >= 10 ? text.slice(5, 10) : text
}

/* ---------- 消息详情 ---------- */

const detailVisible = ref(false)
const detail = ref(null)

function openDetail(row) {
  detail.value = row
  detailVisible.value = true
  if (row.status === '未读') {
    markRead(row.id).catch((error) => console.error('[SiteMessage] 标记已读失败', error))
  }
}

function goRelated(row) {
  if (!row?.relatedPage) return
  detailVisible.value = false
  if (row.status === '未读') {
    markRead(row.id).catch((error) => console.error('[SiteMessage] 标记已读失败', error))
  }
  router.push({ path: `/admin/${row.relatedPage}`, query: row.relatedQuery || {} })
}

/* ---------- 全部消息弹层 ---------- */

const allVisible = ref(false)
const allTab = ref('未读')
const noticeOnly = ref(false)
const typeFilter = ref('')
const page = ref(1)
const markingAll = ref(false)

const scopedMessages = computed(() =>
  noticeOnly.value ? noticeMessages.value : messages.value
)

const scopedUnreadCount = computed(() =>
  scopedMessages.value.filter((row) => row.status === '未读').length
)

const allTabs = computed(() => [
  { value: '未读', label: '未读', count: scopedUnreadCount.value },
  {
    value: '已读',
    label: '已读',
    count: scopedMessages.value.filter((row) => row.status === '已读').length,
  },
])

const filteredRows = computed(() => scopedMessages.value.filter((row) => {
  if (row.status !== allTab.value) return false
  if (typeFilter.value && row.type !== typeFilter.value) return false
  return true
}))

const totalPages = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / PAGE_SIZE)))
const pagedRows = computed(() =>
  filteredRows.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE)
)

const emptyText = computed(() => {
  const target = noticeOnly.value ? '公告' : '消息'
  return `暂无${allTab.value}${target}`
})

watch([allTab, typeFilter], () => {
  page.value = 1
})

watch(totalPages, (max) => {
  if (page.value > max) page.value = max
})

function openAll(scope = 'all') {
  noticeOnly.value = scope === 'notice'
  allTab.value = '未读'
  typeFilter.value = ''
  page.value = 1
  allVisible.value = true
}

function onMarkRead(row) {
  markRead(row.id).catch((error) => console.error('[SiteMessage] 标记已读失败', error))
}

async function onMarkAllRead() {
  if (markingAll.value || !scopedUnreadCount.value) return
  markingAll.value = true
  try {
    await markAllRead(scopedMessages.value)
    showToast('已全部标为已读')
  } finally {
    markingAll.value = false
  }
}

onMounted(() => {
  loadSiteMessages().catch(() => {})
})

onDeactivated(() => {
  allVisible.value = false
  detailVisible.value = false
})
</script>

<style scoped>
.msg-rail {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  min-width: 0;
}
.msg-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-sm);
}
.msg-card--messages {
  height: 420px;
}
.msg-card--notices {
  height: 212px;
}
.msg-card-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  padding: 12px 16px;
}
.msg-card-title {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 0;
  flex-wrap: wrap;
}
.msg-card-title h3 {
  margin: 0;
  color: var(--text-main);
  font-size: var(--fs-14);
  font-weight: 600;
}
.msg-pending-chip {
  padding: 2px 8px;
  border-radius: var(--radius-full);
  background: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: var(--fs-12);
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
}
.msg-idle-text {
  color: var(--text-muted);
  font-size: var(--fs-12);
  white-space: nowrap;
}
.msg-action-list {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-top: 1px solid var(--border-light);
}
.msg-action-row {
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  gap: var(--space-sm);
  width: 100%;
  height: 84px;
  overflow: hidden;
  padding: 10px 16px;
  border: 0;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}
.msg-action-row + .msg-action-row {
  border-top: 1px solid var(--border-light);
}
.msg-action-row:hover {
  background: var(--bg-muted);
}
.msg-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  margin-top: 7px;
  border-radius: 50%;
  background: transparent;
}
.msg-dot.show {
  background: var(--color-danger);
}
.msg-action-row .msg-dot {
  margin-top: 6px;
}
.msg-action-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.msg-action-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.msg-time {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--text-muted);
  font-size: 11px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.msg-action-title {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-main);
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.45;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.msg-action-row:hover .msg-action-title {
  color: var(--color-primary);
}
.msg-notice-unread {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  white-space: nowrap;
}
.msg-notice-indicator {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-warning);
}
.msg-notice-list {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  padding: 4px 16px 6px;
  border-top: 1px solid var(--border-light);
}
.msg-notice-row {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-sm);
  width: 100%;
  height: 30px;
  padding: 6px 0;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-family: inherit;
  font-size: var(--fs-12);
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
}
.msg-notice-row:hover .msg-notice-title {
  color: var(--color-primary);
}
.msg-notice-row.unread .msg-notice-title {
  color: var(--text-main);
  font-weight: 500;
}
.msg-notice-row-dot {
  flex-shrink: 0;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: transparent;
}
.msg-notice-row-dot.show {
  background: var(--color-warning);
}
.msg-notice-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.15s;
}
.msg-notice-date {
  flex-shrink: 0;
  color: var(--text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.msg-card-foot {
  display: flex;
  flex-shrink: 0;
  justify-content: flex-end;
  padding: 4px 10px 6px;
  border-top: 1px solid var(--border-light);
}
.msg-empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.msg-card-all {
  padding: 3px 6px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-primary);
  font-family: inherit;
  font-size: var(--fs-12);
  cursor: pointer;
}
.msg-card-all:hover {
  background: var(--bg-muted);
}

/* ---------- 全部消息弹层 ---------- */

.all-wrap {
  display: flex;
  flex-direction: column;
}
.all-filters {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex-wrap: wrap;
  margin-bottom: var(--space-md);
}
.all-type-select {
  width: 140px;
}
.all-readall {
  flex-shrink: 0;
  margin-left: auto;
}
.all-card {
  overflow: hidden;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
}
.msg-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-sm);
  width: 100%;
  padding: var(--space-md) var(--space-lg);
  border: 0;
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-card);
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}
.msg-item:last-of-type {
  border-bottom: none;
}
.msg-item:hover {
  background: var(--bg-muted);
}
.msg-body {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.msg-title-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex-wrap: wrap;
}
.msg-title {
  color: var(--text-main);
  font-size: var(--fs-14);
  font-weight: 400;
  line-height: 1.4;
}
.msg-item.unread .msg-title {
  font-weight: 600;
}
.msg-summary {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.6;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
}
.msg-meta {
  display: flex;
  align-items: center;
  gap: var(--space-lg);
  flex-wrap: wrap;
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.msg-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 2px;
  align-self: center;
}
.empty-title {
  color: var(--text-main);
  font-size: var(--fs-14);
  font-weight: 500;
}
.all-page-num {
  padding: 0 var(--space-sm);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  font-variant-numeric: tabular-nums;
}

/* ---------- 消息详情弹层 ---------- */

.detail-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-xl);
}
.detail-head {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding-bottom: var(--space-lg);
  border-bottom: 1px solid var(--border-light);
}
.detail-tags {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  flex-wrap: wrap;
}
.detail-head h3 {
  margin: 0;
  color: var(--text-main);
  font-size: var(--fs-16);
  line-height: 1.5;
}
.detail-id {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.content-card {
  overflow: hidden;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
}
.content-head {
  padding: var(--space-md) var(--space-lg);
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-muted);
  font-size: var(--fs-13);
  font-weight: 600;
}
.msg-content {
  margin: 0;
  padding: var(--space-lg);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
