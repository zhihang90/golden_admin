<template>
  <ListPage
    ref="listRef"
    title="协议文案"
    description="维护用户端与管理端协议版本、生效状态与历史版本"
    :fields="fields"
    :columns="columns"
    :request="request"
    empty-text="暂无符合条件的协议"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('协议文案')">导出 Excel</button>
      <button v-permission="'agreement:edit'" class="btn btn-primary" type="button" @click="openCreate">新建协议</button>
    </template>

    <template #cell-name="{ row }">
      <div class="name-cell">
        <span class="text-bold">{{ row.name }}</span>
        <span class="fs-12 text-muted">{{ row.code }}</span>
      </div>
    </template>

    <template #cell-type="{ value }">
      <span class="tag" :class="typeTagClass(value)">{{ value }}</span>
    </template>

    <template #cell-version="{ value }">
      <code class="version-code">{{ value }}</code>
    </template>

    <template #cell-status="{ value }">
      <StatusTag :status="value" />
    </template>

    <template #cell-effectiveAt="{ value }">
      {{ value ? formatDate(value) : '未设置' }}
    </template>

    <template #cell-updatedAt="{ row }">
      <div class="update-cell">
        <span>{{ formatDateTime(row.updatedAt) }}</span>
        <span class="fs-12 text-muted">{{ row.updatedBy }}</span>
      </div>
    </template>

    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" type="button" @click="openView(row)">查看</button>
        <button v-permission="'agreement:edit'" class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
        <button v-permission="'agreement:publish'" class="btn btn-text" type="button" @click="openPublish(row)">
          {{ row.status === '已发布' ? '下线' : '发布' }}
        </button>
        <button class="btn btn-text" type="button" @click="openHistory(row)">历史版本</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="viewVisible" title="协议详情" width="820px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <div v-if="viewTarget" class="detail-stack">
      <div class="detail-hero">
        <div class="detail-heading">
          <div>
            <strong>{{ viewTarget.name }}</strong>
            <span>{{ viewTarget.code }} · {{ viewTarget.type }} · {{ viewTarget.platform }}</span>
            <span>生效时间：{{ viewTarget.effectiveAt ? formatDate(viewTarget.effectiveAt) : '未设置' }}</span>
          </div>
          <div class="status-cell">
            <code class="version-code">{{ viewTarget.version }}</code>
            <StatusTag :status="viewTarget.status" />
          </div>
        </div>
      </div>

      <div class="meta-grid">
        <div><span>最近更新</span><strong>{{ formatDateTime(viewTarget.updatedAt) }}</strong></div>
        <div><span>更新人</span><strong>{{ viewTarget.updatedBy }}</strong></div>
        <div><span>发布时间</span><strong>{{ viewTarget.publishedAt ? formatDateTime(viewTarget.publishedAt) : '尚未发布' }}</strong></div>
      </div>

      <section class="content-card">
        <div class="content-head">协议正文</div>
        <div class="agreement-content" v-html="toHtml(viewTarget.content)"></div>
      </section>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="formVisible"
    height="min(calc(100vh - 48px), 800px)"
    :title="formMode === 'create' ? '新建协议' : '编辑协议'"
    width="780px"
    :confirm-loading="saving"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>协议名称</label>
          <input v-model="form.name" class="form-control" placeholder="请输入协议名称" />
          <p v-if="errors.name" class="fs-12 text-red">{{ errors.name }}</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>协议编码</label>
          <input v-model="form.code" class="form-control" :disabled="formMode === 'edit'" placeholder="如 UAS-USER" />
          <p v-if="errors.code" class="fs-12 text-red">{{ errors.code }}</p>
        </div>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">协议类型</label>
          <ProSelect v-model="form.type" class="form-control">
            <option v-for="item in TYPE_OPTIONS" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">适用端</label>
          <ProSelect v-model="form.platform" class="form-control">
            <option v-for="item in PLATFORM_OPTIONS" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
        </div>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>版本号</label>
          <input v-model="form.version" class="form-control" placeholder="如 v3.2" />
          <p v-if="errors.version" class="fs-12 text-red">{{ errors.version }}</p>
        </div>
        <div class="form-item">
          <label class="form-label">生效日期</label>
          <input v-model="form.effectiveAt" type="date" class="form-control" />
        </div>
      </div>

      <div class="form-item">
        <label class="form-label"><span class="required">*</span>协议正文</label>
        <RichTextEditor v-model="form.content" placeholder="请输入协议正文，支持小标题、列表、加粗等基础排版" />
        <p v-if="errors.content" class="fs-12 text-red">{{ errors.content }}</p>
      </div>

      <div class="callout">
        {{ formMode === 'create' ? '新建协议默认保存为草稿，确认无误后再执行发布。' : '修改版本号或正文后，旧版本将自动归档到历史版本。' }}
      </div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="historyVisible"
    height="min(calc(100vh - 48px), 760px)"
    title="历史版本"
    width="760px"
    :show-footer="false"
  >
    <div v-if="historyTarget" class="history-stack">
      <div class="history-current">
        <div class="history-current-head">
          <span class="text-bold">当前版本</span>
          <StatusTag :status="historyTarget.status" />
        </div>
        <div class="history-current-meta">
          <code class="version-code">{{ historyTarget.version }}</code>
          <span>{{ formatDateTime(historyTarget.updatedAt) }} · {{ historyTarget.updatedBy }}</span>
        </div>
        <div class="agreement-content compact" v-html="toHtml(historyTarget.content)"></div>
      </div>

      <div v-if="historyList.length" class="history-list">
        <details v-for="(item, index) in historyList" :key="`${item.version}-${index}`" class="history-item">
          <summary class="history-summary">
            <code class="version-code">{{ item.version }}</code>
            <StatusTag :status="item.status" />
            <span class="text-muted fs-12">{{ formatDateTime(item.updatedAt) }} · {{ item.updatedBy }}</span>
          </summary>
          <div class="agreement-content compact" v-html="toHtml(item.content)"></div>
        </details>
      </div>
      <div v-else class="empty-line">暂无历史版本</div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="publishVisible"
    :title="publishTarget?.status === '已发布' ? '下线协议' : '发布协议'"
    :confirm-loading="publishing"
    @confirm="confirmPublish"
  >
    <p v-if="publishTarget" class="confirm-text">
      确定{{ publishTarget.status === '已发布' ? '下线' : '发布' }}协议
      <strong>{{ publishTarget.name }}</strong>（{{ publishTarget.version }}）吗？
      <template v-if="publishTarget.status === '已发布'">
        下线后用户端将无法查看该版本。
      </template>
      <template v-else>
        发布后将按生效日期在{{ publishTarget.platform }}展示。
      </template>
    </p>
  </ProModal>
</template>

<script setup>
import { computed, defineAsyncComponent, onDeactivated, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
// 编辑器与 Tiptap 体积较大，按需加载，避免拖慢后台首屏
const RichTextEditor = defineAsyncComponent(() => import('../../../framework/components/RichTextEditor.vue'))
import { formatDate, formatDateTime } from '../../../framework/utils/datetime.js'
import { isEmptyHtml, toHtml } from '../../../framework/utils/richText.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const TYPE_OPTIONS = ['用户协议', '隐私政策', '业务规则']
const PLATFORM_OPTIONS = ['用户端小程序', '管理端', '全平台']
const STATUS_OPTIONS = ['已发布', '草稿', '已下线']

const listRef = ref(null)

const fields = [
  { key: 'kwName', label: '协议名称', placeholder: '请输入协议名称' },
  { key: 'kwCode', label: '编码', placeholder: '请输入协议编码' },
  { key: 'kwVersion', label: '版本', placeholder: '请输入版本号' },
  { key: 'type', label: '类型', type: 'select', options: TYPE_OPTIONS.map((value) => ({ label: value, value })) },
  { key: 'platform', label: '适用端', type: 'select', options: PLATFORM_OPTIONS.map((value) => ({ label: value, value })) },
  { key: 'status', label: '协议状态', type: 'select', options: STATUS_OPTIONS.map((value) => ({ label: value, value })) },
]

const columns = [
  { key: 'name', label: '协议名称', minWidth: 220 },
  { key: 'type', label: '类型', width: 100 },
  { key: 'version', label: '版本', width: 90 },
  { key: 'platform', label: '适用端', width: 130 },
  { key: 'status', label: '协议状态', width: 90 },
  { key: 'effectiveAt', label: '生效时间', width: 120 },
  { key: 'updatedAt', label: '最近更新', width: 170 },
  { key: 'actions', label: '操作', width: 260, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', kwCode = '', kwVersion = '', ...rest } = params
  const result = await mock.query('agreements', { page: 1, pageSize: 10000, ...rest })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwName || lower(row.name).includes(lower(kwName))) &&
    (!kwCode || lower(row.code).includes(lower(kwCode))) &&
    (!kwVersion || lower(row.version).includes(lower(kwVersion)))
  )
  return paginateRows(rows, page, pageSize)
}

const viewVisible = ref(false)
const viewTarget = ref(null)

const formVisible = ref(false)
const formMode = ref('create')
const saving = ref(false)
const errors = reactive({})
const form = reactive({
  id: null,
  name: '',
  code: '',
  type: '业务规则',
  platform: '用户端小程序',
  version: '',
  effectiveAt: '',
  content: '',
})

const historyVisible = ref(false)
const historyTarget = ref(null)
const historyList = computed(() => historyTarget.value?.history || [])

const publishVisible = ref(false)
const publishing = ref(false)
const publishTarget = ref(null)

function typeTagClass(type) {
  if (type === '用户协议') return 'tag-success'
  if (type === '隐私政策') return 'tag-info'
  return 'tag-gray'
}

function openView(row) {
  viewTarget.value = row
  viewVisible.value = true
}

function openHistory(row) {
  historyTarget.value = row
  historyVisible.value = true
}

function resetForm(row = null) {
  form.id = row?.id || null
  form.name = row?.name || ''
  form.code = row?.code || ''
  form.type = row?.type || '业务规则'
  form.platform = row?.platform || '用户端小程序'
  form.version = row?.version || ''
  form.effectiveAt = row?.effectiveAt ? formatDate(row.effectiveAt) : ''
  // 历史数据可能是纯文本，统一转成 HTML 交给编辑器回显
  form.content = toHtml(row?.content || '')
  Object.keys(errors).forEach((key) => delete errors[key])
}

function openCreate() {
  formMode.value = 'create'
  resetForm()
  formVisible.value = true
}

function openEdit(row) {
  formMode.value = 'edit'
  resetForm(row)
  formVisible.value = true
}

function validate() {
  Object.keys(errors).forEach((key) => delete errors[key])
  if (!form.name.trim()) errors.name = '请输入协议名称'
  if (!form.code.trim()) errors.code = '请输入协议编码'
  if (!form.version.trim()) errors.version = '请输入版本号'
  if (isEmptyHtml(form.content)) errors.content = '请输入协议正文'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const now = new Date().toISOString()
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      type: form.type,
      platform: form.platform,
      version: form.version.trim(),
      effectiveAt: form.effectiveAt || '',
      content: toHtml(form.content),
      updatedAt: now,
      updatedBy: '系统管理员',
    }
    if (formMode.value === 'edit') {
      const current = await mock.get('agreements', form.id)
      const history = [...(current.history || [])]
      if (current.version !== payload.version || current.content !== payload.content) {
        history.unshift({
          version: current.version,
          status: current.status,
          content: current.content,
          updatedAt: current.updatedAt,
          updatedBy: current.updatedBy,
        })
      }
      await mock.update('agreements', form.id, { ...payload, history })
      showToast('协议已保存，旧版本已归档')
    } else {
      await mock.create('agreements', {
        ...payload,
        status: '草稿',
        publishedAt: '',
        history: [],
        createdAt: now,
      })
      showToast('协议已保存为草稿')
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

function openPublish(row) {
  publishTarget.value = row
  publishVisible.value = true
}

async function confirmPublish() {
  if (!publishTarget.value) return
  publishing.value = true
  try {
    const target = publishTarget.value
    const now = new Date().toISOString()
    const nextStatus = target.status === '已发布' ? '已下线' : '已发布'
    const payload = { status: nextStatus, updatedAt: now, updatedBy: '系统管理员' }
    if (nextStatus === '已发布') {
      payload.publishedAt = now
      payload.effectiveAt = target.effectiveAt || formatDate(now)
    }
    await mock.update('agreements', target.id, payload)
    publishVisible.value = false
    listRef.value?.refresh()
    showToast(nextStatus === '已发布' ? '协议已发布' : '协议已下线')
  } finally {
    publishing.value = false
  }
}

onDeactivated(() => {
  viewVisible.value = false
  formVisible.value = false
  historyVisible.value = false
  publishVisible.value = false
})
</script>

<style scoped>
.name-cell,
.update-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.update-cell span:last-child {
  white-space: nowrap;
}
.status-cell {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}
.version-code {
  padding: 1px 6px;
  border-radius: var(--radius-sm);
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--fs-12);
}
.detail-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-xl);
}
.detail-hero {
  padding-bottom: var(--space-lg);
  border-bottom: 1px solid var(--border-light);
}
.detail-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-lg);
}
.detail-heading > div:first-child {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}
.detail-heading strong {
  font-size: var(--fs-20);
}
.detail-heading span {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-md);
}
.meta-grid > div {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  padding: var(--space-lg);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
}
.meta-grid span {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.meta-grid strong {
  font-size: var(--fs-13);
}
.content-card {
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.content-head {
  padding: var(--space-md) var(--space-lg);
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-muted);
  font-size: var(--fs-13);
  font-weight: 600;
}
.agreement-content {
  padding: var(--space-lg);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.8;
  word-break: break-word;
}
.agreement-content.compact {
  padding: var(--space-md) 0 0;
}
/* 富文本正文排版：与编辑器内的呈现保持一致 */
.agreement-content :deep(p) {
  margin: 0 0 0.85em;
}
.agreement-content :deep(p:last-child) {
  margin-bottom: 0;
}
.agreement-content :deep(h3) {
  margin: 1.1em 0 0.5em;
  color: var(--text-main);
  font-size: var(--fs-16);
  font-weight: 600;
}
.agreement-content :deep(h3:first-child) {
  margin-top: 0;
}
.agreement-content :deep(h4) {
  margin: 1em 0 0.4em;
  color: var(--text-main);
  font-size: var(--fs-14);
  font-weight: 600;
}
.agreement-content :deep(ul),
.agreement-content :deep(ol) {
  margin: 0 0 0.85em;
  padding-left: 1.4em;
}
.agreement-content :deep(li) {
  margin-bottom: 0.3em;
}
.agreement-content :deep(strong),
.agreement-content :deep(b) {
  color: var(--text-main);
  font-weight: 600;
}
.agreement-content :deep(a) {
  color: var(--color-primary);
  text-decoration: underline;
}
.agreement-content :deep(blockquote) {
  margin: 0 0 0.85em;
  padding-left: var(--space-md);
  border-left: 3px solid var(--border-light);
  color: var(--text-muted);
}
.agreement-content :deep(img) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: var(--space-md) 0;
  border: 1px solid var(--border-lighter);
  border-radius: var(--radius-sm);
}
/* 表格：完整边框 + 表头底色 + 单元格内边距，避免挤在一起 */
.agreement-content :deep(table) {
  width: 100%;
  margin: 0 0 1em;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: var(--fs-13);
}
.agreement-content :deep(th),
.agreement-content :deep(td) {
  padding: 8px 10px;
  border: 1px solid var(--border-light);
  vertical-align: top;
  line-height: 1.6;
  word-break: break-word;
}
.agreement-content :deep(th) {
  background: var(--bg-muted);
  color: var(--text-main);
  font-weight: 600;
  text-align: left;
}
.agreement-content :deep(tbody tr:nth-child(even) td) {
  background: rgba(0, 0, 0, 0.015);
}
.agreement-content :deep(th p),
.agreement-content :deep(td p) {
  margin: 0;
}
.history-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}
.history-current {
  padding: var(--space-lg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
}
.history-current-head {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.history-current-meta {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-top: var(--space-sm);
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.history-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}
.history-item {
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  padding: var(--space-md) var(--space-lg);
}
.history-summary {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  cursor: pointer;
  list-style: none;
}
.history-summary::-webkit-details-marker {
  display: none;
}
.empty-line {
  padding: var(--space-xl);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
  color: var(--text-muted);
  font-size: var(--fs-13);
  text-align: center;
}
.confirm-text {
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.8;
}
@media (max-width: 768px) {
  .detail-heading {
    flex-direction: column;
  }
  .meta-grid {
    grid-template-columns: 1fr;
  }
}
</style>
