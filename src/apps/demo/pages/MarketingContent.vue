<template>
  <div>
    <div class="tabs-bar status-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tabs-item"
        :class="{ active: activeTab === tab.value }"
        type="button"
        @click="changeTab(tab.value)"
      >
        {{ tab.label }}<span class="tab-count">{{ counts[tab.value] || 0 }}</span>
      </button>
    </div>

    <ListPage
      ref="listRef"
      title="内容管理"
      description="维护小程序 Banner、公告与资讯内容"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      :primary-count="3"
      empty-text="暂无内容"
    >
      <template #actions>
        <button class="btn btn-primary" type="button" @click="openEditor()">新建内容</button>
      </template>
      <template #cell-content="{ row }">
        <div class="content-cell">
          <img class="content-cover" :src="row.cover" :alt="row.title" />
          <div class="content-info">
            <strong>{{ row.title }}</strong>
            <span>{{ row.summary }}</span>
            <span class="content-id">{{ row.id }}</span>
          </div>
        </div>
      </template>
      <template #cell-type="{ value }"><span class="tag tag-info">{{ value }}</span></template>
      <template #cell-views="{ value }">{{ Number(value || 0).toLocaleString('zh-CN') }}</template>
      <template #cell-publishAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openPreview(row)">预览</button>
          <button class="btn btn-text" type="button" @click="openEditor(row)">编辑</button>
          <button v-if="row.status !== '已发布'" class="btn btn-text" type="button" @click="changeStatus(row, '已发布')">发布</button>
          <button v-if="row.status === '已发布'" class="btn btn-text" type="button" @click="changeStatus(row, '已下线')">下线</button>
          <button v-if="row.status === '草稿'" class="btn btn-text danger" type="button" @click="askDelete(row)">删除</button>
        </div>
      </template>
    </ListPage>

    <ProModal
      v-model:visible="editorVisible"
      :title="editorId ? '编辑内容' : '新建内容'"
      width="760px"
      :confirm-loading="saving"
      confirm-text="保存"
      @confirm="submitEditor"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>标题</label>
          <input v-model="form.title" class="form-control" type="text" placeholder="请输入内容标题" maxlength="40" />
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label">内容类型</label>
            <select v-model="form.type" class="form-control">
              <option v-for="type in contentTypes" :key="type" :value="type">{{ type }}</option>
            </select>
          </div>
          <div class="form-item">
            <label class="form-label">展示位置</label>
            <select v-model="form.position" class="form-control">
              <option v-for="position in positions" :key="position" :value="position">{{ position }}</option>
            </select>
          </div>
          <div class="form-item">
            <label class="form-label">状态</label>
            <select v-model="form.status" class="form-control">
              <option v-for="status in statuses" :key="status" :value="status">{{ status }}</option>
            </select>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">封面图地址</label>
          <input v-model="form.cover" class="form-control" type="text" placeholder="https://..." />
          <img v-if="form.cover" class="cover-preview" :src="form.cover" alt="封面预览" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>摘要</label>
          <input v-model="form.summary" class="form-control" type="text" placeholder="一句话说明内容重点" maxlength="60" />
        </div>
        <div class="form-item">
          <label class="form-label">正文</label>
          <textarea v-model="form.content" class="form-control" rows="4" placeholder="请输入正文内容"></textarea>
        </div>
        <div class="form-item form-item-inline">
          <label class="form-label">排序值</label>
          <input v-model.number="form.sort" class="form-control" type="number" min="1" style="max-width: 160px" />
          <span class="form-tip">数值越小越靠前</span>
        </div>
        <p v-if="editorError" class="fs-12 text-red">{{ editorError }}</p>
      </div>
    </ProModal>

    <ProModal v-model:visible="deleteVisible" title="删除内容" width="420px" :confirm-loading="deleting" confirm-text="确认删除" @confirm="confirmDelete">
      <p class="fs-13">确定删除「{{ deleteTarget?.title }}」？删除后不可恢复。</p>
    </ProModal>

    <ProModal v-model:visible="previewVisible" title="内容预览" width="680px" :show-footer="false">
      <article v-if="previewTarget" class="content-preview">
        <span class="preview-type">{{ previewTarget.type }} · {{ previewTarget.position }}</span>
        <h2>{{ previewTarget.title }}</h2>
        <p class="preview-summary">{{ previewTarget.summary }}</p>
        <img v-if="previewTarget.cover" class="preview-cover" :src="previewTarget.cover" :alt="previewTarget.title" />
        <p class="preview-content">{{ previewTarget.content }}</p>
      </article>
    </ProModal>
  </div>
</template>

<script setup>
import { onActivated, onDeactivated, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const contentTypes = ['Banner', '公告', '资讯']
const positions = ['首页轮播', '会员中心', '帮助中心']
const statuses = ['草稿', '已发布', '已下线']
const tabs = [
  { label: '全部', value: '全部' },
  { label: '已发布', value: '已发布' },
  { label: '草稿', value: '草稿' },
  { label: '已下线', value: '已下线' },
]
const activeTab = ref('全部')
const counts = reactive({ 全部: 0, 已发布: 0, 草稿: 0, 已下线: 0 })

const fields = [
  { key: 'kwTitle', label: '标题', placeholder: '请输入标题' },
  { key: 'kwContentNo', label: '编号', placeholder: '请输入编号' },
  { key: 'kwSummary', label: '摘要', placeholder: '请输入摘要关键词' },
  { key: 'type', label: '内容类型', type: 'select', options: contentTypes.map((value) => ({ label: value, value })) },
  { key: 'createdAt', label: '创建时间', type: 'dateRange', width: 320 },
]
const columns = [
  { key: 'content', label: '内容', minWidth: 320 },
  { key: 'type', label: '类型', width: 95 },
  { key: 'position', label: '展示位置', width: 110 },
  { key: 'status', label: '状态', width: 90 },
  { key: 'views', label: '浏览量', width: 95, align: 'right' },
  { key: 'sort', label: '排序', width: 70, align: 'center' },
  { key: 'publishAt', label: '发布时间', width: 150 },
  { key: 'actions', label: '操作', width: 210, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, kwTitle = '', kwContentNo = '', kwSummary = '', ...filters } = params
  const result = await mock.query('marketingContents', {
    page: 1,
    pageSize: 10000,
    sorter: { field: 'sort', order: 'asc' },
  })
  const lower = (value) => String(value ?? '').toLowerCase()
  const rows = result.list.filter((row) => {
    if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
    if (filters.type && row.type !== filters.type) return false
    if (kwTitle && !lower(row.title).includes(lower(kwTitle))) return false
    if (kwContentNo && !lower(row.id).includes(lower(kwContentNo))) return false
    if (kwSummary && !lower(row.summary).includes(lower(kwSummary))) return false
    if (!inDateRange(row.createdAt, filters.createdAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

async function loadCounts() {
  try {
    const result = await mock.query('marketingContents', { page: 1, pageSize: 10000 })
    counts.全部 = result.list.length
    counts.已发布 = result.list.filter((row) => row.status === '已发布').length
    counts.草稿 = result.list.filter((row) => row.status === '草稿').length
    counts.已下线 = result.list.filter((row) => row.status === '已下线').length
  } catch (error) {
    console.error('[MarketingContent] 内容数量加载失败', error)
  }
}

async function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  await listRef.value?.search({})
}

const editorVisible = ref(false)
const editorId = ref('')
const editorError = ref('')
const saving = ref(false)
const form = reactive({ title: '', type: 'Banner', position: '首页轮播', status: '草稿', cover: '', summary: '', content: '', sort: 1 })

function defaultCover() {
  return 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=' + encodeURIComponent('premium gold campaign banner, polished gold bars, warm studio light, no text, no watermark') + '&image_size=landscape_4_3'
}

function openEditor(row = null) {
  editorId.value = row?.id || ''
  editorError.value = ''
  form.title = row?.title || ''
  form.type = row?.type || 'Banner'
  form.position = row?.position || '首页轮播'
  form.status = row?.status || '草稿'
  form.cover = row?.cover || defaultCover()
  form.summary = row?.summary || ''
  form.content = row?.content || ''
  form.sort = row?.sort || 1
  editorVisible.value = true
}

async function submitEditor() {
  editorError.value = ''
  if (!form.title.trim()) {
    editorError.value = '请填写标题'
    return
  }
  if (!form.summary.trim()) {
    editorError.value = '请填写摘要'
    return
  }
  saving.value = true
  try {
    const now = new Date().toISOString()
    const payload = {
      title: form.title.trim(),
      type: form.type,
      position: form.position,
      status: form.status,
      cover: form.cover.trim(),
      summary: form.summary.trim(),
      content: form.content.trim(),
      sort: Number(form.sort) || 1,
      updatedAt: now,
    }
    if (form.status !== '已发布') {
      payload.publishAt = ''
    } else if (editorId.value) {
      const current = await mock.get('marketingContents', editorId.value)
      if (!current.publishAt) payload.publishAt = now
    } else {
      payload.publishAt = now
    }
    if (editorId.value) {
      await mock.update('marketingContents', editorId.value, payload)
    } else {
      await mock.create('marketingContents', {
        ...payload,
        id: `MC${Date.now()}`,
        author: '平台运营 林晓',
        views: 0,
        createdAt: now,
      })
    }
    editorVisible.value = false
    showToast(editorId.value ? '内容已更新' : '内容已创建')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingContent] 保存内容失败', error)
    editorError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function changeStatus(row, status) {
  try {
    await mock.update('marketingContents', row.id, {
      status,
      publishAt: status === '已发布' ? new Date().toISOString() : row.publishAt,
      updatedAt: new Date().toISOString(),
    })
    showToast(status === '已发布' ? '内容已发布' : '内容已下线')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingContent] 更新状态失败', error)
    showToast('操作失败，请重试')
  }
}

const previewVisible = ref(false)
const previewTarget = ref(null)
function openPreview(row) {
  previewTarget.value = row
  previewVisible.value = true
}

const deleteVisible = ref(false)
const deleteTarget = ref(null)
const deleting = ref(false)
function askDelete(row) {
  deleteTarget.value = row
  deleteVisible.value = true
}
async function confirmDelete() {
  deleting.value = true
  try {
    await mock.remove('marketingContents', deleteTarget.value.id)
    deleteVisible.value = false
    showToast('内容已删除')
    await Promise.all([listRef.value?.refresh(), loadCounts()])
  } catch (error) {
    console.error('[MarketingContent] 删除内容失败', error)
    showToast('删除失败，请重试')
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  loadCounts()
})
onActivated(() => {
  listRef.value?.refresh()
  loadCounts()
})
onDeactivated(() => {
  editorVisible.value = false
  deleteVisible.value = false
})
</script>

<style scoped>
.status-tabs { overflow-x: auto; }
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }
.content-cell { display: flex; align-items: center; gap: var(--space-md); min-width: 0; }
.content-cover { flex: 0 0 76px; width: 76px; height: 48px; object-fit: cover; border-radius: var(--radius-md); background: var(--bg-muted); }
.content-info { display: flex; flex-direction: column; gap: var(--space-xs); min-width: 0; }
.content-info strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.content-info span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); font-size: var(--fs-12); }
.content-info .content-id { font-family: var(--font-mono); }
.form-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); }
.form-item-inline { display: flex; align-items: center; gap: var(--space-md); }
.cover-preview { width: 168px; height: 104px; margin-top: var(--space-sm); object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.content-preview { display: flex; flex-direction: column; gap: var(--space-md); }
.preview-type { color: var(--text-muted); font-size: var(--fs-12); }
.content-preview h2 { margin: 0; font-size: var(--fs-20); line-height: 1.4; }
.preview-summary { margin: 0; color: var(--text-muted); font-size: var(--fs-13); line-height: 1.7; }
.preview-cover { width: 100%; max-height: 280px; object-fit: cover; border-radius: var(--radius-md); }
.preview-content { margin: 0; color: var(--text-secondary); font-size: var(--fs-14); line-height: 1.9; white-space: pre-wrap; }
</style>
