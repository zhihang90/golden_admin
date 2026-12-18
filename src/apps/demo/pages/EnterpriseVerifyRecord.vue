<template>
  <div class="store-page">
    <div class="tabs-bar">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tabs-item"
        :class="{ active: activeTab === tab.value }"
        type="button"
        @click="activeTab = tab.value"
      >
        {{ tab.label }}<span class="tab-count">{{ tab.count }}</span>
      </button>
    </div>

    <!-- 门店管理 -->
    <div v-show="activeTab === 'stores'" class="store-panel">
      <div class="store-toolbar">
        <input v-model="keyword" class="form-control store-search" type="text" placeholder="请输入门店名称" />
        <button class="btn btn-primary" type="button" @click="openStoreEditor()">新增门店</button>
      </div>

      <div v-if="filteredStores.length" class="store-grid">
        <article v-for="store in filteredStores" :key="store.id" class="store-card">
          <div class="store-cover">
            <img v-if="store.cover" :src="store.cover" :alt="store.name" />
            <div v-else class="store-cover-empty">暂无门头照</div>
          </div>
          <div class="store-body">
            <strong class="store-name" :title="store.name">{{ store.name }}</strong>
            <p class="store-address" :title="store.address">{{ store.address }}</p>
            <div class="store-meta">
              <span>联系人</span>
              <em>{{ store.contact || '-' }} · {{ store.phone || '-' }}</em>
            </div>
            <div class="store-meta">
              <span>营业时间</span>
              <em>{{ store.businessHours || '-' }}</em>
            </div>
            <p class="store-intro" :title="store.intro">{{ store.intro || '暂无门店简介' }}</p>
          </div>
          <div class="store-foot">
            <button class="btn btn-text" type="button" @click="openStoreRecords(store)">核销记录 {{ verifyCountOf(store.name) }}</button>
            <div class="item-actions">
              <button class="btn btn-text" type="button" @click="openStoreEditor(store)">编辑</button>
              <button
                class="btn btn-text danger"
                type="button"
                :disabled="verifyCountOf(store.name) > 0"
                :title="verifyCountOf(store.name) > 0 ? '该门店存在核销记录，无法删除' : ''"
                @click="askDelete(store)"
              >删除</button>
            </div>
          </div>
        </article>
      </div>
      <div v-else class="empty-panel">暂无门店，点击右上角「新增门店」添加</div>
    </div>

    <!-- 核销记录 -->
    <div v-show="activeTab === 'records'">
      <ListPage
        ref="listRef"
        title="核销记录"
        description="企业订单提货核销流水，展示核销人、门店与异常标记"
        :fields="fields"
        :columns="columns"
        :request="request"
        :page-size="10"
        empty-text="暂无核销记录"
      >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('门店核销记录')">导出 Excel</button>
    </template>
        <template #cell-id="{ value }"><span class="mono">{{ value }}</span></template>
        <template #cell-orderId="{ value }"><span class="mono">{{ value }}</span></template>
        <template #cell-enterpriseName="{ value }"><span class="ellipsis">{{ value }}</span></template>
        <template #cell-grams="{ value }"><strong>{{ value }}克</strong></template>
        <template #cell-status="{ value }"><StatusTag :status="value" /></template>
        <template #cell-verifiedAt="{ value }">{{ formatDateTime(value) }}</template>
        <template #cell-actions="{ row }">
          <div class="cell-actions">
            <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
            <button
              v-if="row.status === '正常'"
              v-permission="'enterprise:misverify'"
              class="btn btn-text danger"
              type="button"
              @click="openRegister(row)"
            >登记误核销</button>
            <span v-else class="text-muted fs-12">{{ row.misHandler }} 已登记</span>
          </div>
        </template>
      </ListPage>
    </div>

    <ProModal
      v-model:visible="storeVisible"
      height="min(calc(100vh - 48px), 680px)"
      :title="storeId ? '编辑门店' : '新增门店'"
      width="680px"
      :confirm-loading="saving"
      confirm-text="保存"
      @confirm="submitStore"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>门店名称</label>
          <input v-model="storeForm.name" class="form-control" type="text" placeholder="请输入门店名称" maxlength="30" />
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>门店地址</label>
          <input v-model="storeForm.address" class="form-control" type="text" placeholder="请输入门店详细地址" maxlength="60" />
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label">联系人</label>
            <input v-model="storeForm.contact" class="form-control" type="text" placeholder="请输入联系人" maxlength="20" />
          </div>
          <div class="form-item">
            <label class="form-label">联系电话</label>
            <input v-model="storeForm.phone" class="form-control" type="text" placeholder="请输入联系电话" maxlength="20" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">营业时间</label>
          <input v-model="storeForm.businessHours" class="form-control" type="text" placeholder="如：周一至周日 10:00-18:00（法定节假日除外）" maxlength="60" />
        </div>
        <div class="form-item">
          <label class="form-label">门头照</label>
          <div class="cover-uploader">
            <button v-if="storeForm.cover" class="cover-box" type="button" @click="pickCover">
              <img :src="storeForm.cover" alt="门头照预览" />
              <span class="cover-mask">更换图片</span>
            </button>
            <button v-else class="cover-empty" type="button" @click="pickCover">
              <span class="cover-plus">+</span>
              <span>上传门头照</span>
            </button>
            <div class="cover-hint">
              <span>支持 JPG、PNG、WEBP，建议尺寸 1200×800，单张不超过 5MB</span>
              <button v-if="storeForm.cover" class="btn btn-text danger" type="button" @click="storeForm.cover = ''">移除图片</button>
            </div>
            <input ref="coverInputRef" class="cover-file" type="file" accept="image/*" @change="onCoverChange" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">门店简介</label>
          <textarea v-model="storeForm.intro" class="form-control form-textarea" rows="3" maxlength="120" placeholder="简单介绍门店位置、服务能力与提货说明"></textarea>
        </div>
        <p v-if="storeError" class="fs-12 text-red">{{ storeError }}</p>
      </div>
    </ProModal>

    <ProModal v-model:visible="deleteVisible" title="删除门店" width="420px" :confirm-loading="deleting" confirm-text="确认删除" @confirm="confirmDelete">
      <p class="fs-13">确定删除门店「{{ deleteTarget?.name }}」？删除后用户端将不再展示该自提点。</p>
    </ProModal>

    <ProModal v-model:visible="detailVisible" title="核销详情" width="700px" :show-footer="false" height="min(calc(100vh - 48px), 560px)">
      <div v-if="detail" class="detail-stack">
        <div class="detail-title">
          <div><strong>{{ detail.id }}</strong><span>{{ detail.enterpriseName }}</span></div>
          <StatusTag :status="detail.status" />
        </div>
        <section class="detail-section">
          <h3>核销信息</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">订单号</span><span class="desc-value mono">{{ detail.orderId }}</span></div>
            <div class="desc-item"><span class="desc-label">核销门店</span><span class="desc-value">{{ detail.store }}</span></div>
            <div class="desc-item"><span class="desc-label">核销人</span><span class="desc-value">{{ detail.operator }}</span></div>
            <div class="desc-item"><span class="desc-label">核销时间</span><span class="desc-value">{{ formatDateTime(detail.verifiedAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">克重</span><span class="desc-value">{{ detail.grams }}克</span></div>
            <div class="desc-item"><span class="desc-label">实付金额</span><span class="desc-value">¥{{ money(detail.amount) }}</span></div>
          </div>
        </section>
        <section v-if="detail.misReason" class="detail-section">
          <h3>误核销登记</h3>
          <div class="notice-box danger"><strong>登记原因</strong><span>{{ detail.misReason }}</span><small>{{ detail.misHandler }} · {{ formatDateTime(detail.misRegisteredAt) }}</small></div>
        </section>
      </div>
    </ProModal>
  <ProModal
      v-model:visible="registerVisible"
      title="登记误核销"
      width="600px"
      :confirm-loading="registering"
      confirm-text="确认登记"
      @confirm="submitRegister"
    >
      <div v-if="registerTarget" class="form-stack">
        <div class="target-card">
          <div><strong>{{ registerTarget.orderId }}</strong><span>{{ registerTarget.enterpriseName }} · {{ registerTarget.store }}</span></div>
          <span>{{ registerTarget.grams }}克</span>
        </div>
        <div class="notice-box danger">登记后核销记录标记为误核销，订单状态保持已提货，不可回退。</div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>误核销原因</label>
          <textarea v-model="registerForm.reason" class="form-control form-textarea" rows="4" maxlength="200" placeholder="请填写误核销的具体原因"></textarea>
        </div>
        <p v-if="registerError" class="fs-12 text-red">{{ registerError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateRows } from '../mock.js'
import { exportExcel } from '../../../framework/utils/export.js'

const listRef = ref(null)
const activeTab = ref('stores')
const keyword = ref('')

const stores = ref([])
const verifications = ref([])

const filteredStores = computed(() => {
  const value = keyword.value.trim().toLowerCase()
  if (!value) return stores.value
  return stores.value.filter((store) => String(store.name || '').toLowerCase().includes(value))
})

const tabs = computed(() => [
  { label: '门店管理', value: 'stores', count: stores.value.length },
  { label: '核销记录', value: 'records', count: verifications.value.length },
])

function verifyCountOf(storeName) {
  return verifications.value.filter((row) => row.store === storeName).length
}

async function loadData() {
  try {
    const [storeResult, verifyResult] = await Promise.all([
      mock.query('stores', { page: 1, pageSize: 1000, sorter: { field: 'createdAt', order: 'desc' } }),
      mock.query('enterpriseVerifications', { page: 1, pageSize: 10000 }),
    ])
    stores.value = storeResult.list
    verifications.value = verifyResult.list
  } catch (error) {
    console.error('[StoreManage] 门店数据加载失败', error)
  }
}

/* ---------- 核销记录 ---------- */
const fields = computed(() => [
  { key: 'kwVerifyNo', label: '核销单号', placeholder: '请输入核销单号' },
  { key: 'kwOrderNo', label: '订单号', placeholder: '请输入订单号' },
  { key: 'kwEnterprise', label: '企业名称', placeholder: '请输入企业名称' },
  { key: 'store', label: '门店', type: 'select', options: stores.value.map((store) => ({ label: store.name, value: store.name })) },
  { key: 'status', label: '核销状态', type: 'select', options: [{ label: '正常', value: '正常' }, { label: '误核销', value: '误核销' }] },
  { key: 'verifiedAt', label: '核销时间', type: 'dateRange', width: 320 },
])
const columns = [
  { key: 'id', label: '核销单号', width: 165 },
  { key: 'orderId', label: '订单号', width: 165 },
  { key: 'enterpriseName', label: '企业', minWidth: 220 },
  { key: 'store', label: '门店', width: 170 },
  { key: 'operator', label: '核销人', width: 140 },
  { key: 'grams', label: '克重', width: 80 },
  { key: 'status', label: '核销状态', width: 90 },
  { key: 'verifiedAt', label: '核销时间', width: 150 },
  { key: 'actions', label: '操作', width: 210, align: 'right' },
]

function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const result = await mock.query('enterpriseVerifications', { page: 1, pageSize: 10000, sorter: { field: 'verifiedAt', order: 'desc' } })
  const kwVerifyNo = String(filters.kwVerifyNo || '').trim().toLowerCase()
  const kwOrderNo = String(filters.kwOrderNo || '').trim().toLowerCase()
  const kwEnterprise = String(filters.kwEnterprise || '').trim().toLowerCase()
  const rows = result.list.filter((row) => {
    if (filters.store && row.store !== filters.store) return false
    if (filters.status && row.status !== filters.status) return false
    if (kwVerifyNo && !String(row.id ?? '').toLowerCase().includes(kwVerifyNo)) return false
    if (kwOrderNo && !String(row.orderId ?? '').toLowerCase().includes(kwOrderNo)) return false
    if (kwEnterprise && !String(row.enterpriseName ?? '').toLowerCase().includes(kwEnterprise)) return false
    if (!inDateRange(row.verifiedAt, filters.verifiedAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

/** 从门店卡片跳到核销记录，并预置该门店筛选 */
async function openStoreRecords(store) {
  activeTab.value = 'records'
  await nextTick()
  listRef.value?.search({ store: store.name })
}

const detailVisible = ref(false)
const detail = ref(null)
function openDetail(row) {
  detail.value = row
  detailVisible.value = true
}

/* ---------- 登记误核销 ---------- */
const route = useRoute()
const registerVisible = ref(false)
const registerTarget = ref(null)
const registerError = ref('')
const registering = ref(false)
const registerForm = reactive({ reason: '' })

function openRegister(row) {
  registerTarget.value = row
  registerForm.reason = ''
  registerError.value = ''
  registerVisible.value = true
}

async function submitRegister() {
  const reason = registerForm.reason.trim()
  if (!reason) {
    registerError.value = '请填写误核销原因'
    return
  }
  registering.value = true
  try {
    await mock.update('enterpriseVerifications', registerTarget.value.id, {
      status: '误核销',
      misReason: reason,
      misHandler: '运营专员',
      misRegisteredAt: new Date().toISOString(),
    })
    registerVisible.value = false
    showToast('误核销已登记，订单状态保持不变')
    await loadData()
    listRef.value?.refresh()
  } finally {
    registering.value = false
  }
}

/* ---------- 门店新增 / 编辑 ---------- */
const storeVisible = ref(false)
const storeId = ref('')
const storeError = ref('')
const saving = ref(false)
const storeForm = reactive({ name: '', address: '', contact: '', phone: '', businessHours: '', cover: '', intro: '' })
const coverInputRef = ref(null)

function defaultCover() {
  return 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=' + encodeURIComponent('gold jewelry storefront, warm lighting, elegant facade, no text, no watermark') + '&image_size=landscape_4_3'
}

function openStoreEditor(store = null) {
  storeId.value = store?.id || ''
  storeError.value = ''
  storeForm.name = store?.name || ''
  storeForm.address = store?.address || ''
  storeForm.contact = store?.contact || ''
  storeForm.phone = store?.phone || ''
  storeForm.businessHours = store?.businessHours || '周一至周日 10:00-18:00'
  storeForm.cover = store?.cover || defaultCover()
  storeForm.intro = store?.intro || ''
  storeVisible.value = true
}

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
  storeForm.cover = await compressImage(await readFileAsDataUrl(file))
}

async function submitStore() {
  storeError.value = ''
  if (!storeForm.name.trim()) {
    storeError.value = '请填写门店名称'
    return
  }
  if (!storeForm.address.trim()) {
    storeError.value = '请填写门店地址'
    return
  }
  const duplicated = stores.value.some(
    (store) => store.name === storeForm.name.trim() && store.id !== storeId.value,
  )
  if (duplicated) {
    storeError.value = '门店名称已存在，请更换名称'
    return
  }
  saving.value = true
  try {
    const payload = {
      name: storeForm.name.trim(),
      address: storeForm.address.trim(),
      contact: storeForm.contact.trim(),
      phone: storeForm.phone.trim(),
      businessHours: storeForm.businessHours.trim(),
      cover: storeForm.cover,
      intro: storeForm.intro.trim(),
      updatedAt: new Date().toISOString(),
    }
    const previousName = stores.value.find((store) => store.id === storeId.value)?.name
    if (storeId.value) {
      await mock.update('stores', storeId.value, payload)
      // 门店改名后同步历史核销记录，避免按门店查看时对不上
      if (previousName && previousName !== payload.name) {
        await Promise.all(
          verifications.value
            .filter((row) => row.store === previousName)
            .map((row) => mock.update('enterpriseVerifications', row.id, { store: payload.name })),
        )
      }
    } else {
      await mock.create('stores', {
        ...payload,
        id: `ST${Date.now()}`,
        createdAt: new Date().toISOString(),
      })
    }
    storeVisible.value = false
    showToast(storeId.value ? '门店已更新' : '门店已新增')
    await loadData()
    listRef.value?.refresh()
  } catch (error) {
    console.error('[StoreManage] 保存门店失败', error)
    storeError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

const deleteVisible = ref(false)
const deleteTarget = ref(null)
const deleting = ref(false)

function askDelete(store) {
  deleteTarget.value = store
  deleteVisible.value = true
}

async function confirmDelete() {
  deleting.value = true
  try {
    await mock.remove('stores', deleteTarget.value.id)
    deleteVisible.value = false
    showToast('门店已删除')
    await loadData()
  } catch (error) {
    console.error('[StoreManage] 删除门店失败', error)
    showToast('删除失败，请重试')
  } finally {
    deleting.value = false
  }
}

onMounted(async () => {
  await loadData()
  // 工作台的「误核销待复核」等入口带查询条件进入，直接落到核销记录并预置筛选
  const preset = {}
  if (route.query.store) preset.store = String(route.query.store)
  if (route.query.status) preset.status = String(route.query.status)
  if (Object.keys(preset).length) {
    activeTab.value = 'records'
    await nextTick()
    listRef.value?.search(preset)
  }
})
</script>

<style scoped>
.tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 18px; margin-left: var(--space-xs); padding: 0 5px; border-radius: var(--radius-full); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.tabs-item.active .tab-count { background: var(--color-primary-soft); color: var(--color-primary); }

/* ---------- 门店管理 ---------- */
.store-toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); margin: var(--space-md) 0; }
.store-search { max-width: 280px; }
.store-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: var(--space-md); }
.store-card { display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-card); box-shadow: var(--shadow-sm); }
.store-cover { position: relative; overflow: hidden; aspect-ratio: 16 / 9; background: var(--bg-muted); }
.store-cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.store-cover-empty { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; color: var(--text-muted); font-size: var(--fs-12); }
.store-body { display: flex; flex: 1; flex-direction: column; gap: 6px; padding: var(--space-md) var(--space-lg); }
.store-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--fs-15); }
.store-address { display: -webkit-box; overflow: hidden; margin: 0; -webkit-box-orient: vertical; -webkit-line-clamp: 2; color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.6; }
.store-meta { display: flex; gap: var(--space-sm); font-size: var(--fs-12); }
.store-meta span { flex: 0 0 52px; color: var(--text-muted); }
.store-meta em { overflow: hidden; color: var(--text-secondary); font-style: normal; text-overflow: ellipsis; white-space: nowrap; }
.store-intro { display: -webkit-box; overflow: hidden; margin: 0; -webkit-box-orient: vertical; -webkit-line-clamp: 2; color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.store-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); padding: var(--space-sm) var(--space-lg); border-top: 1px dashed var(--border-lighter); }
.item-actions { display: flex; align-items: center; gap: var(--space-sm); }
.item-actions .btn-text:disabled { color: var(--text-disabled); cursor: not-allowed; }
.empty-panel { padding: var(--space-xl) 0; border: 1px solid var(--border-light); border-radius: var(--radius-lg); background: var(--bg-card); text-align: center; color: var(--text-muted); font-size: var(--fs-13); }

/* ---------- 门店弹层 ---------- */
.form-textarea { height: auto; min-height: 84px; padding: 8px 10px; line-height: 1.6; resize: vertical; }
.cover-uploader { display: flex; align-items: center; gap: var(--space-lg); }
.cover-box { position: relative; flex: 0 0 168px; width: 168px; height: 104px; padding: 0; overflow: hidden; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); cursor: pointer; }
.cover-box img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cover-mask { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.45); color: #fff; font-size: var(--fs-12); opacity: 0; transition: opacity 0.15s; }
.cover-box:hover .cover-mask { opacity: 1; }
.cover-empty { display: flex; flex: 0 0 168px; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-xs); width: 168px; height: 104px; border: 1px dashed var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; }
.cover-empty:hover { border-color: var(--color-primary); color: var(--color-primary); }
.cover-plus { font-size: 22px; line-height: 1; }
.cover-hint { display: flex; flex-direction: column; gap: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.cover-file { display: none; }

/* ---------- 核销详情 ---------- */
.mono { font-family: var(--font-mono); font-size: var(--fs-12); }
.ellipsis { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-title { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-title > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-title strong { font-family: var(--font-mono); font-size: var(--fs-16); }
.detail-title span { color: var(--text-muted); font-size: var(--fs-12); }
.detail-section h3 { margin: 0 0 var(--space-md); padding-bottom: var(--space-sm); border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.notice-box { display: flex; flex-direction: column; gap: var(--space-xs); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-13); line-height: 1.6; }
.notice-box small { color: var(--text-muted); }
.target-card { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.target-card > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.target-card span { color: var(--text-muted); font-size: var(--fs-12); }

@media (max-width: 900px) {
  .store-grid { grid-template-columns: 1fr; }
}
</style>