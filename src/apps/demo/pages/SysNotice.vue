<template>
  <ListPage
    ref="listRef"
    title="消息通知"
    description="维护站内信、短信与订阅消息通知，跟踪送达与已读情况"
    :fields="fields"
    :columns="columns"
    :request="request"
    empty-text="暂无符合条件的通知"
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('消息通知')">导出 Excel</button>
      <button v-permission="'notice:create'" class="btn btn-primary" type="button" @click="openCreate">新建通知</button>
    </template>

    <template #cell-title="{ row }">
      <div class="title-cell">
        <span class="text-bold">{{ row.title }}</span>
        <span class="fs-12 text-muted">{{ row.id }} · {{ row.createdBy }}</span>
      </div>
    </template>

    <template #cell-type="{ value }">
      <span class="tag" :class="typeTagClass(value)">{{ value }}</span>
    </template>

    <template #cell-status="{ value }">
      <StatusTag :status="value" />
    </template>

    <template #cell-sentAt="{ row }">
      <span v-if="row.status === '定时发送' && row.plannedAt" class="plan-time">
        计划 {{ formatDateTime(row.plannedAt) }}
      </span>
      <span v-else-if="row.sentAt">{{ formatDateTime(row.sentAt) }}</span>
      <span v-else class="text-muted">未发送</span>
    </template>

    <template #cell-metrics="{ row }">
      <div class="metric-cell">
        <strong>{{ row.reachCount }}</strong>
        <span>送达 · 已读 {{ row.readCount }}</span>
      </div>
    </template>

    <template #cell-actions="{ row }">
      <div class="cell-actions">
        <button class="btn btn-text" type="button" @click="openView(row)">查看</button>
        <button
          v-if="row.status === '草稿' || row.status === '定时发送'"
          v-permission="'notice:edit'"
          class="btn btn-text"
          type="button"
          @click="openEdit(row)"
        >编辑</button>
        <button
          v-if="row.status === '草稿' || row.status === '定时发送'"
          v-permission="'notice:send'"
          class="btn btn-text"
          type="button"
          @click="openSend(row)"
        >发送</button>
        <button
          v-if="row.status === '已发送' && row.failCount > 0 && !row.resent"
          v-permission="'notice:send'"
          class="btn btn-text"
          type="button"
          @click="resendNotice(row)"
        >重发失败</button>
        <button
          v-if="row.status === '已发送'"
          v-permission="'notice:send'"
          class="btn btn-text danger"
          type="button"
          @click="openWithdraw(row)"
        >撤回</button>
      </div>
    </template>
  </ListPage>

  <ProModal v-model:visible="viewVisible" title="通知详情" width="760px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <div v-if="viewTarget" class="detail-stack">
      <div class="detail-hero">
        <div class="detail-heading">
          <div>
            <strong>{{ viewTarget.title }}</strong>
            <span>{{ viewTarget.id }} · {{ viewTarget.type }} · {{ viewTarget.channel }}</span>
            <span>接收对象：{{ viewTarget.audience }} · 创建人：{{ viewTarget.createdBy }}</span>
          </div>
          <StatusTag :status="viewTarget.status" />
        </div>
      </div>

      <div class="meta-grid">
        <div><span>发送时间</span><strong>{{ sentAtText(viewTarget) }}</strong></div>
        <div><span>送达人数</span><strong>{{ viewTarget.reachCount }}</strong></div>
        <div><span>已读人数</span><strong>{{ viewTarget.readCount }}</strong></div>
        <div><span>失败人数</span><strong>{{ viewTarget.failCount || 0 }}</strong></div>
      </div>
      <section v-if="viewTarget.failReason" class="content-card">
        <div class="content-head">失败原因</div>
        <p class="notice-content">{{ viewTarget.failReason }}</p>
      </section>

      <section class="content-card">
        <div class="content-head">通知内容</div>
        <p class="notice-content">{{ viewTarget.content }}</p>
      </section>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="formVisible"
    height="min(calc(100vh - 48px), 680px)"
    :title="formMode === 'create' ? '新建通知' : '编辑通知'"
    width="720px"
    :confirm-loading="saving"
    @confirm="save"
  >
    <div class="form-stack">
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>通知标题</label>
        <input v-model="form.title" class="form-control" placeholder="请输入通知标题" />
        <p v-if="errors.title" class="fs-12 text-red">{{ errors.title }}</p>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">通知类型</label>
          <ProSelect v-model="form.type" class="form-control">
            <option v-for="item in TYPE_OPTIONS" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">发送渠道</label>
          <ProSelect v-model="form.channel" class="form-control">
            <option v-for="item in CHANNEL_OPTIONS" :key="item" :value="item" :disabled="item === '邮件'">{{ item === '邮件' ? '邮件（未接入）' : item }}</option>
          </ProSelect>
        </div>
      </div>

      <div class="form-row">
        <div class="form-item">
          <label class="form-label">接收对象</label>
          <ProSelect v-model="form.audience" class="form-control">
            <option v-for="item in AUDIENCE_OPTIONS" :key="item" :value="item">{{ item }}</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">发送状态</label>
          <RadioGroup v-model="form.status" :options="['草稿', '定时发送']" />
        </div>
      </div>

      <div v-if="form.status === '定时发送'" class="form-item">
        <label class="form-label"><span class="required">*</span>计划发送时间</label>
        <input v-model="form.plannedAt" type="datetime-local" class="form-control" />
        <p v-if="errors.plannedAt" class="fs-12 text-red">{{ errors.plannedAt }}</p>
      </div>

      <div class="form-item">
        <label class="form-label"><span class="required">*</span>通知内容</label>
        <textarea v-model="form.content" class="form-control" rows="7" placeholder="请输入通知正文，支持换行"></textarea>
        <p v-if="errors.content" class="fs-12 text-red">{{ errors.content }}</p>
        <div class="notice-preview">
          <span class="preview-label">用户端预览</span>
          <strong>{{ form.title || '通知标题' }}</strong>
          <p>{{ form.content || '通知内容' }}</p>
        </div>
      </div>

      <div class="callout">保存后通知不会立即发送，需在列表中执行发送操作；站内信与短信内容请避免包含完整手机号等敏感信息。</div>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="sendVisible"
    title="发送通知"
    :confirm-loading="sending"
    @confirm="confirmSend"
  >
    <div v-if="sendTarget" class="send-stack">
      <div class="send-target">
        <strong>{{ sendTarget.title }}</strong>
        <span>{{ sendTarget.type }} · {{ sendTarget.channel }} · {{ sendTarget.audience }}</span>
      </div>
      <p class="confirm-text">发送后将按当前接收对象推送通知，状态变更为已发送且不可再次编辑。</p>
    </div>
  </ProModal>

  <ProModal
    v-model:visible="withdrawVisible"
    title="撤回通知"
    :confirm-loading="withdrawing"
    @confirm="confirmWithdraw"
  >
    <p v-if="withdrawTarget" class="confirm-text">
      确定撤回通知 <strong>{{ withdrawTarget.title }}</strong> 吗？撤回后已送达的消息将标记为失效。
    </p>
  </ProModal>
</template>

<script setup>
import { onDeactivated, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const TYPE_OPTIONS = ['系统通知', '活动公告', '风控提醒']
const CHANNEL_OPTIONS = ['站内信', '短信', '小程序订阅消息', '邮件']
const AUDIENCE_OPTIONS = ['全部会员', '已实名会员', '指定会员', '指定会员等级']
const STATUS_OPTIONS = ['已发送', '定时发送', '草稿', '已撤回']

const listRef = ref(null)

const fields = [
  { key: 'kwTitle', label: '标题', placeholder: '请输入通知标题' },
  { key: 'kwContent', label: '内容', placeholder: '请输入通知内容' },
  { key: 'kwNoticeNo', label: '编号', placeholder: '请输入通知编号' },
  { key: 'type', label: '类型', type: 'select', options: TYPE_OPTIONS.map((value) => ({ label: value, value })) },
  { key: 'channel', label: '渠道', type: 'select', options: CHANNEL_OPTIONS.map((value) => ({ label: value, value })) },
  { key: 'status', label: '通知状态', type: 'select', options: STATUS_OPTIONS.map((value) => ({ label: value, value })) },
]

const columns = [
  { key: 'title', label: '通知标题', minWidth: 240 },
  { key: 'type', label: '类型', width: 100 },
  { key: 'channel', label: '渠道', width: 140 },
  { key: 'audience', label: '接收对象', width: 120 },
  { key: 'status', label: '通知状态', width: 90 },
  { key: 'sentAt', label: '发送时间', width: 160 },
  { key: 'metrics', label: '送达 / 已读', width: 140, align: 'right' },
  { key: 'actions', label: '操作', width: 220, align: 'right' },
]

async function request(params) {
  const { page = 1, pageSize = 10, kwTitle = '', kwContent = '', kwNoticeNo = '', ...rest } = params
  const result = await mock.query('notices', { page: 1, pageSize: 10000, ...rest })
  const lower = (v) => String(v ?? '').toLowerCase()
  const rows = result.list.filter((row) =>
    (!kwTitle || lower(row.title).includes(lower(kwTitle))) &&
    (!kwContent || lower(row.content).includes(lower(kwContent))) &&
    (!kwNoticeNo || lower(row.id).includes(lower(kwNoticeNo)))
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
  title: '',
  type: '系统通知',
  channel: '站内信',
  audience: '全部会员',
  status: '草稿',
  plannedAt: '',
  content: '',
})

const sendVisible = ref(false)
const sending = ref(false)
const sendTarget = ref(null)

const withdrawVisible = ref(false)
const withdrawing = ref(false)
const withdrawTarget = ref(null)

function typeTagClass(type) {
  if (type === '系统通知') return 'tag-info'
  if (type === '风控提醒') return 'tag-danger'
  return 'tag-gray'
}

function sentAtText(row) {
  if (row.sentAt) return formatDateTime(row.sentAt)
  if (row.status === '定时发送' && row.plannedAt) return `计划 ${formatDateTime(row.plannedAt)}`
  return '未发送'
}

function toLocalInput(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (num) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function openView(row) {
  viewTarget.value = row
  viewVisible.value = true
}

function resetForm(row = null) {
  form.id = row?.id || null
  form.title = row?.title || ''
  form.type = row?.type || '系统通知'
  form.channel = row?.channel || '站内信'
  form.audience = row?.audience || '全部会员'
  form.status = row?.status === '定时发送' ? '定时发送' : '草稿'
  form.plannedAt = row?.plannedAt ? toLocalInput(row.plannedAt) : ''
  form.content = row?.content || ''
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
  if (!form.title.trim()) errors.title = '请输入通知标题'
  if (!form.content.trim()) errors.content = '请输入通知内容'
  if (form.channel === '短信' && form.content.trim().length > 70) errors.content = '短信内容不超过 70 字'
  if (form.status === '定时发送' && !form.plannedAt) errors.plannedAt = '请选择计划发送时间'
  return !Object.keys(errors).length
}

async function save() {
  if (!validate()) return
  saving.value = true
  try {
    const now = new Date().toISOString()
    const payload = {
      title: form.title.trim(),
      type: form.type,
      channel: form.channel,
      audience: form.audience,
      status: form.status,
      plannedAt: form.status === '定时发送' && form.plannedAt ? new Date(form.plannedAt).toISOString() : '',
      content: form.content.trim(),
      updatedAt: now,
    }
    if (formMode.value === 'edit') {
      await mock.update('notices', form.id, payload)
      showToast('通知已保存')
    } else {
      await mock.create('notices', {
        ...payload,
        sentAt: '',
        reachCount: 0,
        readCount: 0,
        createdBy: '系统管理员',
      })
      showToast('通知已创建为草稿')
    }
    formVisible.value = false
    listRef.value?.refresh()
  } finally {
    saving.value = false
  }
}

function estimatedReach(audience) {
  if (audience === '全部会员') return 12840
  if (audience === '已实名会员') return 9210
  if (audience === '未实名会员') return 1204
  if (audience === '平台员工') return 28
  return 126
}

function openSend(row) {
  sendTarget.value = row
  sendVisible.value = true
}

async function confirmSend() {
  if (!sendTarget.value) return
  sending.value = true
  try {
    const target = sendTarget.value
    await mock.update('notices', target.id, {
      status: '已发送',
      sentAt: new Date().toISOString(),
      plannedAt: '',
      reachCount: estimatedReach(target.audience),
      readCount: 0,
      updatedAt: new Date().toISOString(),
    })
    sendVisible.value = false
    listRef.value?.refresh()
    showToast('通知已发送')
  } finally {
    sending.value = false
  }
}

function openWithdraw(row) {
  withdrawTarget.value = row
  withdrawVisible.value = true
}

async function resendNotice(row) {
  if (row.resent) {
    showToast('该通知失败用户已重发，仅支持重发一次')
    return
  }
  const current = await mock.get('notices', row.id)
  await mock.update('notices', row.id, {
    reachCount: Number(current.reachCount || 0) + Number(current.failCount || 0),
    failCount: 0,
    failReason: '',
    resent: true,
    updatedAt: new Date().toISOString(),
  })
  showToast('失败用户已重发')
  await listRef.value?.refresh()
}

async function confirmWithdraw() {
  if (!withdrawTarget.value) return
  withdrawing.value = true
  try {
    await mock.update('notices', withdrawTarget.value.id, {
      status: '已撤回',
      updatedAt: new Date().toISOString(),
    })
    withdrawVisible.value = false
    listRef.value?.refresh()
    showToast('通知已撤回')
  } finally {
    withdrawing.value = false
  }
}

onDeactivated(() => {
  viewVisible.value = false
  formVisible.value = false
  sendVisible.value = false
  withdrawVisible.value = false
})
</script>

<style scoped>
.title-cell,
.metric-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.metric-cell {
  align-items: flex-end;
  font-variant-numeric: tabular-nums;
}
.metric-cell span {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.plan-time {
  color: var(--color-warning, #d97706);
  font-size: var(--fs-12);
  white-space: nowrap;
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
.notice-content {
  margin: 0;
  padding: var(--space-lg);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
}
.send-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}
.send-target {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  padding: var(--space-lg);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
}
.send-target span {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.confirm-text {
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.8;
}
.notice-preview {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  margin-top: var(--space-md);
  padding: var(--space-md) var(--space-lg);
  border: 1px dashed var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
}
.preview-label {
  color: var(--text-muted);
  font-size: var(--fs-12);
}
.notice-preview strong {
  font-size: var(--fs-14);
}
.notice-preview p {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.6;
  white-space: pre-wrap;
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
