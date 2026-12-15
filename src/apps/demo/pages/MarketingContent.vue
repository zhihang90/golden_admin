<template>
  <div class="marketing-content-page">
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

    <QueryForm
      :fields="fields"
      :primary-count="2"
      :collapsible="false"
      @search="onSearch"
      @reset="onReset"
    />

    <div class="type-grid">
      <section v-for="group in groups" :key="group.type" class="card content-card" :class="{ 'is-banner': group.type === 'Banner' }">
      <div class="card-head">
        <div class="group-title">
          <span class="card-title">{{ group.type }}</span>
          <span class="card-caption">{{ group.caption }}</span>
        </div>
        <div class="group-actions">
          <span class="group-total">共 {{ group.total }} 条</span>
          <button class="btn btn-primary" type="button" @click="openEditor(null, group.type)">新建{{ group.type }}</button>
        </div>
      </div>

      <div v-if="group.rows.length" class="card-body">
        <!-- Banner：首页轮播位，图卡网格 + 上下移调序 -->
        <div v-if="group.type === 'Banner'" class="banner-grid">
          <article v-for="row in group.rows" :key="row.id" class="banner-item">
            <div class="banner-cover">
              <img :src="row.cover" :alt="row.title" />
              <span class="banner-rank">第 {{ bannerRank(row.id) }} 位</span>
              <div class="banner-sort">
                <button
                  class="sort-btn"
                  type="button"
                  title="上移一位"
                  :disabled="bannerRank(row.id) <= 1"
                  @click="moveBanner(row, -1)"
                >↑</button>
                <button
                  class="sort-btn"
                  type="button"
                  title="下移一位"
                  :disabled="bannerRank(row.id) >= bannerTotal"
                  @click="moveBanner(row, 1)"
                >↓</button>
              </div>
            </div>
            <strong class="banner-title" :title="row.title">{{ row.title }}</strong>
            <span class="banner-meta">更新 {{ formatDateTime(row.updatedAt) }}</span>
            <div class="banner-foot">
              <StatusTag :status="row.status" />
              <div class="item-actions">
                <button class="btn btn-text" type="button" @click="openPreview(row)">预览</button>
                <button class="btn btn-text" type="button" @click="openEditor(row)">编辑</button>
                <button
                  v-if="row.status !== '已发布'"
                  class="btn btn-text"
                  type="button"
                  @click="changeStatus(row, '已发布')"
                >发布</button>
                <button v-else class="btn btn-text" type="button" @click="changeStatus(row, '已下线')">下线</button>
                <button
                  v-if="row.status === '草稿'"
                  class="btn btn-text danger"
                  type="button"
                  @click="askDelete(row)"
                >删除</button>
              </div>
            </div>
          </article>
        </div>

        <!-- 公告 / 帮助中心：紧凑列表行 -->
        <div v-else class="content-rows">
          <div v-for="row in group.rows" :key="row.id" class="content-row">
            <div class="row-main">
              <div class="row-title">
                <strong :title="row.title">{{ row.title }}</strong>
                <StatusTag :status="row.status" />
              </div>
              <span class="row-summary" :title="row.summary">{{ row.summary }}</span>
            </div>
            <div class="row-side">
              <span class="row-time">{{ row.publishAt ? formatDateTime(row.publishAt) : '—' }}</span>
              <div class="item-actions">
                <button class="btn btn-text" type="button" @click="openPreview(row)">预览</button>
                <button class="btn btn-text" type="button" @click="openEditor(row)">编辑</button>
                <button
                  v-if="row.status !== '已发布'"
                  class="btn btn-text"
                  type="button"
                  @click="changeStatus(row, '已发布')"
                >发布</button>
                <button v-else class="btn btn-text" type="button" @click="changeStatus(row, '已下线')">下线</button>
                <button
                  v-if="row.status === '草稿'"
                  class="btn btn-text danger"
                  type="button"
                  @click="askDelete(row)"
                >删除</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="card-body">
        <div class="group-empty">
          {{ loading ? '正在加载内容…' : `暂无${group.type}内容，点击右上角「新建${group.type}」开始创建` }}
        </div>
      </div>

      <div v-if="showPager(group)" class="pager group-pager">
        <span class="pager-total">共 {{ group.total }} 条，每页 {{ pageSize }} 条</span>
        <div class="pager-pages">
          <button class="page-btn" type="button" :disabled="group.page <= 1" @click="goPage(group.type, group.page - 1)">上一页</button>
          <span class="page-indicator">{{ group.page }} / {{ group.totalPages }}</span>
          <button class="page-btn" type="button" :disabled="group.page >= group.totalPages" @click="goPage(group.type, group.page + 1)">下一页</button>
        </div>
      </div>
      </section>
    </div>

    <ProModal
      v-model:visible="editorVisible"
      height="min(calc(100vh - 48px), 800px)"
      :title="`${editorId ? '编辑' : '新建'}${form.type}`"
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
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>摘要</label>
          <input v-model="form.summary" class="form-control" type="text" placeholder="一句话说明内容重点" maxlength="60" />
        </div>
        <div class="form-item">
          <label class="form-label">封面图</label>
          <div class="cover-uploader">
            <button v-if="form.cover" class="cover-box" type="button" @click="pickCover">
              <img :src="form.cover" alt="封面预览" />
              <span class="cover-mask">更换图片</span>
            </button>
            <button v-else class="cover-empty" type="button" @click="pickCover">
              <span class="cover-plus">+</span>
              <span>上传封面图</span>
            </button>
            <div class="cover-hint">
              <span>支持 JPG、PNG、WEBP，建议尺寸 1200×800，单张不超过 5MB</span>
              <button v-if="form.cover" class="btn btn-text danger" type="button" @click="form.cover = ''">移除图片</button>
            </div>
            <input ref="coverInputRef" class="cover-file" type="file" accept="image/*" @change="onCoverChange" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">内容状态</label>
          <RadioGroup v-model="form.status" :options="statuses" />
        </div>
        <div v-if="form.type === 'Banner'" class="form-item">
          <label class="form-label">排序值</label>
          <div class="sort-field">
            <input v-model.number="form.sort" class="form-control sort-input" type="number" min="1" />
            <span class="form-tip">数值越小越靠前</span>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">正文</label>
          <RichTextEditor v-model="form.content" placeholder="请输入正文内容，支持标题、列表、加粗、图片等排版" />
        </div>
        <p v-if="editorError" class="fs-12 text-red">{{ editorError }}</p>
      </div>
    </ProModal>

    <ProModal v-model:visible="deleteVisible" title="删除内容" width="420px" :confirm-loading="deleting" confirm-text="确认删除" @confirm="confirmDelete">
      <p class="fs-13">确定删除「{{ deleteTarget?.title }}」？删除后不可恢复。</p>
    </ProModal>

    <ProModal v-model:visible="previewVisible" title="内容预览" width="680px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
      <article v-if="previewTarget" class="content-preview">
        <span class="preview-type">{{ previewTarget.type }}</span>
        <h2>{{ previewTarget.title }}</h2>
        <p class="preview-summary">{{ previewTarget.summary }}</p>
        <img v-if="previewTarget.cover" class="preview-cover" :src="previewTarget.cover" :alt="previewTarget.title" />
        <div class="preview-content" v-html="toHtml(previewTarget.content)"></div>
      </article>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onActivated, onDeactivated, onMounted, reactive, ref } from 'vue'
import QueryForm from '../../../framework/components/QueryForm.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { isEmptyHtml, toHtml } from '../../../framework/utils/richText.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock } from '../mock.js'

const RichTextEditor = defineAsyncComponent(() => import('../../../framework/components/RichTextEditor.vue'))

const pageSize = 5
const contentTypes = ['Banner', '公告', '帮助中心']
const statuses = ['草稿', '已发布', '已下线']

/** 每个类型卡片的一句话说明 */
const GROUP_META = {
  Banner: { caption: '首页轮播位，按顺序从上到下展示' },
  公告: { caption: '会员中心展示的通知类内容' },
  帮助中心: { caption: '帮助中心展示的说明与问答类内容' },
}

const tabs = [
  { label: '全部', value: '全部' },
  { label: '已发布', value: '已发布' },
  { label: '草稿', value: '草稿' },
  { label: '已下线', value: '已下线' },
]
const activeTab = ref('全部')

const fields = [
  { key: 'kwTitle', label: '标题', placeholder: '请输入标题' },
  { key: 'createdAt', label: '创建时间', type: 'dateRange', width: 320 },
]

const allRows = ref([])
const loading = ref(false)
const queryValues = ref({})
const pages = reactive({ Banner: 1, 公告: 1, 帮助中心: 1 })

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

function matchQuery(row) {
  const lower = (value) => String(value ?? '').toLowerCase()
  const { kwTitle = '', createdAt } = queryValues.value
  if (activeTab.value !== '全部' && row.status !== activeTab.value) return false
  if (kwTitle && !lower(row.title).includes(lower(kwTitle))) return false
  if (!inDateRange(row.createdAt, createdAt)) return false
  return true
}

const counts = computed(() => {
  const result = { 全部: allRows.value.length, 已发布: 0, 草稿: 0, 已下线: 0 }
  for (const row of allRows.value) {
    if (row.status in result && row.status !== '全部') result[row.status] += 1
  }
  return result
})

const groups = computed(() =>
  contentTypes.map((type) => {
    const rows = allRows.value.filter((row) => row.type === type && matchQuery(row))
    const ordered = type === 'Banner'
      ? [...rows].sort((a, b) => (a.sort || 0) - (b.sort || 0))
      : [...rows].sort((a, b) => String(b.publishAt || b.updatedAt || '').localeCompare(String(a.publishAt || a.updatedAt || '')))
    const totalPages = Math.max(1, Math.ceil(ordered.length / pageSize))
    const page = Math.min(pages[type], totalPages)
    return {
      type,
      caption: GROUP_META[type].caption,
      total: ordered.length,
      totalPages,
      page,
      rows: ordered.slice((page - 1) * pageSize, page * pageSize),
    }
  })
)

const allBanners = computed(() =>
  allRows.value
    .filter((row) => row.type === 'Banner')
    .slice()
    .sort((a, b) => (a.sort || 0) - (b.sort || 0))
)
const bannerTotal = computed(() => allBanners.value.length)
function bannerRank(id) {
  return allBanners.value.findIndex((row) => row.id === id) + 1
}

function resetPages() {
  for (const type of contentTypes) pages[type] = 1
}

function goPage(type, page) {
  const group = groups.value.find((item) => item.type === type)
  if (!group || page < 1 || page > group.totalPages) return
  pages[type] = page
}

/** 公告 / 帮助中心始终展示分页；Banner 内容超过一页时才展示 */
function showPager(group) {
  return group.type === 'Banner' ? group.totalPages > 1 : group.rows.length > 0
}

async function loadRows() {
  loading.value = true
  try {
    const result = await mock.query('marketingContents', { page: 1, pageSize: 10000 })
    allRows.value = result.list
  } catch (error) {
    console.error('[MarketingContent] 内容加载失败', error)
  } finally {
    loading.value = false
  }
}

function onSearch(values = {}) {
  queryValues.value = values || {}
  resetPages()
}

function onReset(values = {}) {
  queryValues.value = values || {}
  resetPages()
}

function changeTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  resetPages()
}

async function moveBanner(row, dir) {
  const list = [...allBanners.value]
  const index = list.findIndex((item) => item.id === row.id)
  const target = index + dir
  if (index < 0 || target < 0 || target >= list.length) return
  ;[list[index], list[target]] = [list[target], list[index]]
  try {
    await Promise.all(list.map((item, i) => (
      item.sort === i + 1
        ? null
        : mock.update('marketingContents', item.id, { sort: i + 1, updatedAt: new Date().toISOString() })
    )))
    await loadRows()
  } catch (error) {
    console.error('[MarketingContent] 调整 Banner 顺序失败', error)
    showToast('调整顺序失败，请重试')
  }
}

const editorVisible = ref(false)
const editorId = ref('')
const editorError = ref('')
const saving = ref(false)
const form = reactive({ title: '', type: 'Banner', status: '草稿', cover: '', summary: '', content: '', sort: 1 })
const coverInputRef = ref(null)

function pickCover() {
  coverInputRef.value?.click()
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function compressImage(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}

async function onCoverChange(event) {
  const [file] = event.target.files || []
  event.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('图片超过 5MB，请压缩后重试')
    return
  }
  form.cover = await compressImage(await readFileAsDataUrl(file))
}

function defaultCover() {
  return 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=' + encodeURIComponent('premium gold campaign banner, polished gold bars, warm studio light, no text, no watermark') + '&image_size=landscape_4_3'
}

/** presetType：从类型卡片进入新建时由入口决定内容类型，弹层内不再提供类型选择 */
function openEditor(row = null, presetType = '') {
  editorId.value = row?.id || ''
  editorError.value = ''
  const type = row?.type || presetType || 'Banner'
  form.title = row?.title || ''
  form.type = type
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
  if (form.content && isEmptyHtml(form.content)) form.content = ''
  saving.value = true
  try {
    const now = new Date().toISOString()
    const payload = {
      title: form.title.trim(),
      type: form.type,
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
    await loadRows()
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
    await loadRows()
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
    await loadRows()
  } catch (error) {
    console.error('[MarketingContent] 删除内容失败', error)
    showToast('删除失败，请重试')
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  loadRows()
})
onActivated(() => {
  loadRows()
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

/* ---------- 类型卡片 ---------- */
.type-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: var(--space-md); margin-top: var(--space-md); }
.content-card { overflow: hidden; }
.content-card.is-banner { grid-column: 1 / -1; }
.group-title { display: flex; align-items: baseline; gap: var(--space-sm); min-width: 0; }
.group-title .card-caption { color: var(--text-muted); font-size: var(--fs-12); }
.group-actions { display: flex; align-items: center; gap: var(--space-md); }
.group-total { color: var(--text-muted); font-size: var(--fs-12); }
.group-empty { padding: var(--space-xl) 0; text-align: center; color: var(--text-muted); font-size: var(--fs-13); }
.group-pager { border-top: 1px solid var(--border-light); }
.page-indicator { padding: 0 var(--space-xs); color: var(--text-secondary); font-size: var(--fs-12); }

/* Banner：图卡网格 */
.banner-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-lg); }
.banner-item { display: flex; flex-direction: column; gap: var(--space-xs); min-width: 0; padding: var(--space-sm); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); }
.banner-cover { position: relative; overflow: hidden; aspect-ratio: 16 / 9; border-radius: var(--radius-sm); background: var(--bg-muted); }
.banner-cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
.banner-rank { position: absolute; top: var(--space-xs); left: var(--space-xs); padding: 2px 8px; border-radius: var(--radius-full); background: rgba(0, 0, 0, 0.55); color: #fff; font-size: var(--fs-12); }
.banner-sort { position: absolute; right: var(--space-xs); bottom: var(--space-xs); display: flex; gap: 4px; }
.sort-btn { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border: none; border-radius: var(--radius-full); background: rgba(0, 0, 0, 0.55); color: #fff; font-size: var(--fs-12); line-height: 1; cursor: pointer; }
.sort-btn:hover:not(:disabled) { background: var(--color-primary); }
.sort-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.banner-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--fs-13); }
.banner-meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); font-size: var(--fs-12); }
.banner-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); margin-top: var(--space-xs); padding-top: var(--space-xs); border-top: 1px dashed var(--border-lighter); }
.banner-foot .item-actions { flex-wrap: wrap; }

/* 公告 / 帮助中心：紧凑列表行 */
.content-rows { display: flex; flex-direction: column; }
.content-row { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding: var(--space-md) 0; border-bottom: 1px dashed var(--border-lighter); }
.content-row:last-child { padding-bottom: 0; border-bottom: none; }
.row-main { display: flex; flex: 1; flex-direction: column; gap: 4px; min-width: 0; }
.row-title { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.row-title strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--fs-13); }
.row-summary { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); font-size: var(--fs-12); }
.row-side { display: flex; flex: 0 0 auto; flex-direction: column; align-items: flex-end; gap: 4px; }
.row-time { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.item-actions { display: flex; align-items: center; justify-content: flex-end; gap: var(--space-sm); }

/* ---------- 编辑弹层 ---------- */
.sort-field { display: flex; align-items: center; gap: var(--space-md); }
.sort-input { width: 120px; }
.cover-uploader { display: flex; align-items: center; gap: var(--space-lg); }
.cover-box {
  position: relative;
  flex: 0 0 168px;
  width: 168px;
  height: 104px;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
  cursor: pointer;
}
.cover-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cover-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: var(--fs-12);
  opacity: 0;
  transition: opacity 0.15s;
}
.cover-box:hover .cover-mask { opacity: 1; }
.cover-empty {
  display: flex;
  flex: 0 0 168px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  width: 168px;
  height: 104px;
  border: 1px dashed var(--border-light);
  border-radius: var(--radius-md);
  background: var(--bg-muted);
  color: var(--text-muted);
  font-size: var(--fs-12);
  cursor: pointer;
}
.cover-empty:hover { border-color: var(--color-primary); color: var(--color-primary); }
.cover-plus { font-size: 22px; line-height: 1; }
.cover-hint { display: flex; flex-direction: column; gap: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.cover-file { display: none; }

/* ---------- 预览弹层 ---------- */
.content-preview { display: flex; flex-direction: column; gap: var(--space-md); }
.preview-type { color: var(--text-muted); font-size: var(--fs-12); }
.content-preview h2 { margin: 0; font-size: var(--fs-20); line-height: 1.4; }
.preview-summary { margin: 0; color: var(--text-muted); font-size: var(--fs-13); line-height: 1.7; }
.preview-cover { width: 100%; max-height: 280px; object-fit: cover; border-radius: var(--radius-md); }
.preview-content { color: var(--text-secondary); font-size: var(--fs-14); line-height: 1.9; }
.preview-content :deep(p) { margin: 0 0 var(--space-sm); }
.preview-content :deep(img) { max-width: 100%; border-radius: var(--radius-md); }
.preview-content :deep(h1),
.preview-content :deep(h2),
.preview-content :deep(h3) { margin: var(--space-sm) 0; color: var(--text-main); }
.preview-content :deep(ul),
.preview-content :deep(ol) { padding-left: 20px; }

@media (max-width: 1200px) {
  .banner-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 900px) {
  .type-grid { grid-template-columns: minmax(0, 1fr); }
  .banner-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 620px) {
  .banner-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>