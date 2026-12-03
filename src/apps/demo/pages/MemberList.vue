<template>
  <div class="member-list-page">
    <ListPage
      ref="listRef"
      title="会员列表"
      description="查看会员实名、账号状态与交易消费汇总"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="20"
      :primary-count="3"
      empty-text="暂无符合条件的会员"
    >
      <template #cell-id="{ row }">
        <button class="btn btn-text member-id" type="button" @click="openDetail(row)">{{ row.id }}</button>
      </template>
      <template #cell-userName="{ row }">
        <span :class="{ 'text-muted': !memberName(row) }">{{ memberName(row) || '未实名' }}</span>
      </template>
      <template #cell-nickname="{ row }">
        <span :class="{ 'text-muted': !row.nickname }">{{ row.nickname || '未设置' }}</span>
      </template>
      <template #cell-customerType="{ value }">
        <span class="tag" :class="value === 'enterprise' ? 'tag-info' : 'tag-gray'">{{ customerTypeName(value) }}</span>
      </template>
      <template #cell-phone="{ value }">{{ maskMemberPhone(value) }}</template>
      <template #cell-realNameStatus="{ value }"><StatusTag :status="value" /></template>
      <template #cell-accountStatus="{ value }"><StatusTag :status="accountStatusName(value)" /></template>
      <template #cell-registeredAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-loginAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button v-if="row.accountStatus === 'normal'" class="btn btn-text danger" type="button" @click="openAction('freeze', row)">冻结</button>
          <button v-else-if="row.accountStatus === 'frozen'" class="btn btn-text" type="button" @click="openAction('unfreeze', row)">解冻</button>
          <span v-else class="readonly-text">注销只读</span>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="会员详情" width="1040px" :show-footer="false">
      <div v-if="detailLoading" class="state-card"><span class="spinner"></span>正在加载会员详情…</div>
      <div v-else-if="detailError" class="state-card error-card">
        <p class="text-red">{{ detailError }}</p>
        <button class="btn" type="button" @click="loadDetail(detailId)">重新加载</button>
      </div>
      <div v-else-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="detail-heading">
            <div>
              <strong>{{ detail.id }}</strong>
              <span>{{ displayName(detail) }} · {{ maskMemberPhone(detail.phone) }}</span>
              <span>注册于 {{ formatDateTime(detail.registeredAt) }}</span>
            </div>
            <div class="status-cell">
              <span class="tag" :class="isEnterprise(detail) ? 'tag-info' : 'tag-gray'">{{ customerTypeName(detail.customerType) }}</span>
              <StatusTag :status="detail.realNameStatus" />
              <StatusTag :status="accountStatusName(detail.accountStatus)" />
            </div>
          </div>
          <div class="detail-actions">
            <button v-if="detail.accountStatus === 'normal'" class="btn btn-sm btn-danger" type="button" @click="openAction('freeze', detail)">冻结账号</button>
            <button v-else-if="detail.accountStatus === 'frozen'" class="btn btn-sm btn-primary" type="button" @click="openAction('unfreeze', detail)">解冻账号</button>
            <span v-else class="readonly-text">已注销会员仅支持查看</span>
          </div>
        </div>

        <div class="summary-strip">
          <div><span>有效销售订单</span><strong>{{ detail.totalSalesOrders }} 笔</strong></div>
          <div><span>累计消费</span><strong>¥{{ money(detail.totalSalesAmount) }}</strong></div>
        </div>

        <div class="tabs-bar detail-tabs">
          <button
            v-for="tab in detailTabs"
            :key="tab"
            class="tabs-item"
            :class="{ active: detailTab === tab }"
            type="button"
            @click="detailTab = tab"
          >{{ tab }}</button>
        </div>

        <section v-if="detailTab === '基础'" class="detail-panel">
          <h3>基础资料</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">会员 ID</span><span class="desc-value mono">{{ detail.id }}</span></div>
            <div class="desc-item"><span class="desc-label">会员类型</span><span class="desc-value">{{ customerTypeName(detail.customerType) }}</span></div>
            <div class="desc-item"><span class="desc-label">{{ isEnterprise(detail) ? '企业名称' : '会员姓名' }}</span><span class="desc-value">{{ displayName(detail) }}</span></div>
            <div class="desc-item"><span class="desc-label">手机号</span><span class="desc-value">{{ maskMemberPhone(detail.phone) }}</span></div>
            <div class="desc-item"><span class="desc-label">账号状态</span><span class="desc-value"><StatusTag :status="accountStatusName(detail.accountStatus)" /></span></div>
            <div class="desc-item"><span class="desc-label">实名状态</span><span class="desc-value"><StatusTag :status="detail.realNameStatus" /></span></div>
            <div class="desc-item"><span class="desc-label">注册时间</span><span class="desc-value">{{ formatDateTime(detail.registeredAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">最后登录</span><span class="desc-value">{{ formatDateTime(detail.loginAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">累计消费</span><span class="desc-value amount">¥{{ money(detail.totalSalesAmount) }}</span></div>
          </div>
        </section>

        <section v-else-if="detailTab === '实名'" class="detail-panel">
          <!-- 个人会员：个人实名认证资料 -->
          <template v-if="!isEnterprise(detail)">
            <h3>实名资料</h3>
            <div class="desc-grid">
              <div class="desc-item"><span class="desc-label">实名状态</span><span class="desc-value"><StatusTag :status="detail.realNameStatus" /></span></div>
              <div class="desc-item"><span class="desc-label">姓名</span><span class="desc-value">{{ detail.realNameAuth?.name || detail.latestVerifyRecord?.name || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">身份证号</span><span class="desc-value mono">{{ maskMemberIdNo(detail.realNameAuth?.idNo || detail.latestVerifyRecord?.idNo) || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">认证时间</span><span class="desc-value">{{ formatDateTime(detail.realNameAuth?.verifiedAt) }}</span></div>
              <div class="desc-item"><span class="desc-label">人脸识别</span><span class="desc-value">{{ detail.realNameAuth?.faceVerifiedAt ? '已核验' : '未核验' }}</span></div>
              <div class="desc-item"><span class="desc-label">电子签名</span><span class="desc-value">{{ detail.realNameAuth?.eSignOpenedAt ? '已开通' : '未开通' }}</span></div>
              <div class="desc-item"><span class="desc-label">开通时间</span><span class="desc-value">{{ formatDateTime(detail.realNameAuth?.eSignOpenedAt) }}</span></div>
            </div>

            <div class="verify-block">
              <h4>证件照片</h4>
              <div class="photo-grid">
                <figure v-for="photo in individualPhotos" :key="photo.label" class="photo-item">
                  <img v-if="photo.src" :src="photo.src" :alt="photo.label" />
                  <div v-else class="photo-empty">未上传</div>
                  <figcaption>{{ photo.label }}</figcaption>
                </figure>
              </div>
            </div>

            <div v-if="detail.latestVerifyRecord" class="verify-block">
              <h4>最近核验记录</h4>
              <div class="desc-grid">
                <div class="desc-item"><span class="desc-label">记录 ID</span><span class="desc-value mono">{{ detail.latestVerifyRecord.id }}</span></div>
                <div class="desc-item"><span class="desc-label">核验渠道</span><span class="desc-value">{{ detail.latestVerifyRecord.channel }}</span></div>
                <div class="desc-item"><span class="desc-label">记录状态</span><span class="desc-value"><StatusTag :status="detail.latestVerifyRecord.status" /></span></div>
                <div class="desc-item"><span class="desc-label">提交时间</span><span class="desc-value">{{ formatDateTime(detail.latestVerifyRecord.submittedAt) }}</span></div>
                <div class="desc-item"><span class="desc-label">审核时间</span><span class="desc-value">{{ formatDateTime(detail.latestVerifyRecord.reviewedAt) }}</span></div>
                <div class="desc-item"><span class="desc-label">操作人员</span><span class="desc-value">{{ detail.latestVerifyRecord.operator || '-' }}</span></div>
                <div v-if="detail.latestVerifyRecord.failureReason" class="desc-item desc-wide"><span class="desc-label">失败原因</span><span class="desc-value">{{ detail.latestVerifyRecord.failureReason }}</span></div>
                <div class="desc-item desc-wide"><span class="desc-label">审核说明</span><span class="desc-value">{{ detail.latestVerifyRecord.reviewRemark || '-' }}</span></div>
              </div>
            </div>
            <div v-else class="empty-line">该会员尚未提交实名核验</div>
          </template>

          <!-- 企业会员：企业认证资料 -->
          <template v-else>
            <h3>企业认证资料</h3>
            <div class="desc-grid">
              <div class="desc-item"><span class="desc-label">认证状态</span><span class="desc-value"><StatusTag :status="detail.enterpriseKyc?.status || '未认证'" /></span></div>
              <div class="desc-item"><span class="desc-label">认证时间</span><span class="desc-value">{{ formatDateTime(detail.enterpriseKyc?.verifiedAt) }}</span></div>
              <div class="desc-item"><span class="desc-label">企业名称</span><span class="desc-value">{{ detail.enterpriseKyc?.companyName || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">统一社会信用代码</span><span class="desc-value mono">{{ detail.enterpriseKyc?.creditCode || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">企业类型</span><span class="desc-value">{{ detail.enterpriseKyc?.companyType || '-' }}</span></div>
              <div class="desc-item"><span class="desc-label">注册资本</span><span class="desc-value">{{ detail.enterpriseKyc?.capital || '-' }}</span></div>
            </div>

            <div class="verify-block">
              <h4>法人信息</h4>
              <div class="desc-grid">
                <div class="desc-item"><span class="desc-label">法定代表人</span><span class="desc-value">{{ detail.enterpriseKyc?.legalName || '-' }}</span></div>
                <div class="desc-item"><span class="desc-label">法人身份证号</span><span class="desc-value mono">{{ detail.enterpriseKyc?.legalIdNo || '-' }}</span></div>
                <div class="desc-item"><span class="desc-label">法人手机号</span><span class="desc-value mono">{{ detail.enterpriseKyc?.legalPhone || '-' }}</span></div>
              </div>
            </div>

            <div class="verify-block">
              <h4>证件照片</h4>
              <div class="photo-grid">
                <figure v-for="photo in enterprisePhotos" :key="photo.label" class="photo-item">
                  <img v-if="photo.src" :src="photo.src" :alt="photo.label" />
                  <div v-else class="photo-empty">未上传</div>
                  <figcaption>{{ photo.label }}</figcaption>
                </figure>
              </div>
            </div>

            <div class="verify-block">
              <h4>对公账户</h4>
              <div class="desc-grid">
                <div class="desc-item"><span class="desc-label">开户银行</span><span class="desc-value">{{ detail.enterpriseKyc?.bankName || '-' }}</span></div>
                <div class="desc-item"><span class="desc-label">对公账号</span><span class="desc-value mono">{{ detail.enterpriseKyc?.bankAccountNo || '-' }}</span></div>
              </div>
            </div>

            <div v-if="detail.enterpriseKyc?.remark" class="verify-block">
              <h4>审核说明</h4>
              <p class="verify-remark">{{ detail.enterpriseKyc.remark }}</p>
            </div>
          </template>
        </section>

        <section v-else-if="detailTab === '地址'" class="detail-panel">
          <h3>收货地址</h3>
          <div v-if="detail.address" class="address-card">
            <div><strong>{{ maskMemberName(detail.address.name) }}</strong><span>{{ maskMemberPhone(detail.address.phone) }}</span></div>
            <p>{{ maskMemberAddress(detail.address) }}</p>
            <small>地址 ID：{{ detail.address.id || '-' }}</small>
          </div>
          <div v-else class="empty-line">暂无收货地址</div>
        </section>

        <section v-else-if="detailTab === '销售订单'" class="detail-panel">
          <div class="panel-title-row"><h3>销售订单</h3><span>共 {{ detailSales.length }} 笔，有效 {{ detail.totalSalesOrders }} 笔</span></div>
          <div v-if="detailSales.length" class="order-list">
            <div v-for="order in detailSales" :key="order.id" class="order-row">
              <button class="btn btn-text order-link" type="button" @click="goSaleOrder(order)">{{ order.id }}</button>
              <StatusTag :status="order.status" />
              <strong class="amount">¥{{ money(order.totalAmount) }}</strong>
              <span>{{ formatDateTime(order.createdAt) }}</span>
            </div>
          </div>
          <div v-else class="empty-line">暂无销售订单</div>
        </section>

        <section v-else class="detail-panel">
          <h3>操作日志</h3>
          <ul v-if="detailLogs.length" class="log-list member-logs">
            <li v-for="log in detailLogs" :key="log.id" class="log-item">
              <span class="log-time">{{ formatDateTime(log.createdAt) }}</span>
              <span class="log-action">{{ log.action }}</span>
              <span class="log-operator">{{ log.operator || '-' }}</span>
              <div class="log-detail"><span>{{ log.beforeStatus || '-' }} → {{ log.afterStatus || '-' }}</span><p>{{ log.reason || '无补充说明' }}</p></div>
            </li>
          </ul>
          <div v-else class="empty-line">暂无会员操作日志</div>
        </section>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="actionVisible"
      :title="actionTitle"
      width="560px"
      :confirm-text="actionConfirmText"
      :confirm-loading="saving"
      @confirm="submitAction"
    >
      <div v-if="actionTarget" class="form-stack">
        <div class="action-target">
          <div><strong>{{ actionTarget.id }}</strong><span>{{ displayName(actionTarget) }} · {{ maskMemberPhone(actionTarget.phone) }}</span></div>
          <StatusTag :status="accountStatusName(actionTarget.accountStatus)" />
        </div>
        <div class="notice-box" :class="{ danger: actionType === 'freeze' }">
          <span v-if="actionType === 'freeze'">冻结后待付款订单保留但禁止支付，已付款订单继续履约；不会自动取消订单或回补库存。</span>
          <span v-else>解冻后会员恢复正常交易能力，既有实名与订单数据保持不变。</span>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>{{ actionType === 'freeze' ? '冻结原因' : '解冻原因' }}</label>
          <textarea v-model="actionReason" class="form-control action-reason" rows="4" :placeholder="actionType === 'freeze' ? '请填写冻结账号的具体原因' : '请填写解除冻结的具体原因'"></textarea>
        </div>
        <p v-if="actionError" class="fs-12 text-red">{{ actionError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import {
  MEMBER_ACCOUNT_STATUS_NAMES,
  MEMBER_REAL_NAME_STATUSES,
  addTradeLog,
  maskMemberAddress,
  maskMemberIdNo,
  maskMemberName,
  maskMemberPhone,
  mock,
  paginateRows,
  summarizeMember,
} from '../mock.js'

const route = useRoute()
const router = useRouter()
const listRef = ref(null)
const detailTabs = ['基础', '实名', '地址', '销售订单', '操作日志']
let latestFilters = {}

const fields = [
  { key: 'phone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'userName', label: '用户名称', placeholder: '个人姓名 / 企业名称' },
  { key: 'customerType', label: '会员类型', type: 'select', options: [
    { label: '个人会员', value: 'individual' },
    { label: '企业会员', value: 'enterprise' },
  ] },
  { key: 'realNameStatus', label: '实名状态', type: 'select', options: MEMBER_REAL_NAME_STATUSES.map((value) => ({ label: value, value })) },
  { key: 'accountStatus', label: '账号状态', type: 'select', options: Object.entries(MEMBER_ACCOUNT_STATUS_NAMES).map(([value, label]) => ({ label, value })) },
  { key: 'registeredAt', label: '注册时间', type: 'dateRange', width: 330 },
]
const columns = [
  { key: 'id', label: '用户 ID', width: 125 },
  { key: 'userName', label: '用户名称', minWidth: 160 },
  { key: 'nickname', label: '用户昵称', minWidth: 140 },
  { key: 'phone', label: '手机号', width: 140 },
  { key: 'customerType', label: '会员类型', width: 105 },
  { key: 'realNameStatus', label: '实名状态', width: 100 },
  { key: 'accountStatus', label: '账号状态', width: 95 },
  { key: 'registeredAt', label: '注册时间', width: 150 },
  { key: 'loginAt', label: '最后登录', width: 150 },
  { key: 'actions', label: '操作', width: 185, align: 'right' },
]

function accountStatusName(value) {
  return MEMBER_ACCOUNT_STATUS_NAMES[value] || '-'
}
function customerTypeName(value) {
  return value === 'enterprise' ? '企业会员' : '个人会员'
}
function isEnterprise(row) {
  return row?.customerType === 'enterprise'
}
function displayName(row) {
  return isEnterprise(row) ? row.enterpriseKyc?.companyName || row.name : maskMemberName(row.name)
}
/** 用户名称：企业取企业名称，个人取实名姓名；未实名返回空，由列表显示「未实名」 */
function memberName(row) {
  if (isEnterprise(row)) return row.enterpriseKyc?.companyName || row.name || ''
  return row.realNameAuth?.name || row.latestVerifyRecord?.name || ''
}
function firstPhoto(list) {
  return Array.isArray(list) ? list[0] || '' : list || ''
}
function inDateRange(value, range) {
  if (!range?.[0] && !range?.[1]) return true
  const date = String(value || '').slice(0, 10)
  return (!range[0] || date >= range[0]) && (!range[1] || date <= range[1])
}
async function request(params) {
  const { page = 1, pageSize = 20, ...filters } = params
  latestFilters = { ...filters }
  const [memberResult, salesResult, verifyResult] = await Promise.all([
    mock.query('members', { page: 1, pageSize: 10000, sorter: { field: 'registeredAt', order: 'desc' } }),
    mock.query('salesOrders', { page: 1, pageSize: 10000 }),
    mock.query('memberVerifyRecords', { page: 1, pageSize: 10000 }),
  ])
  const phone = String(filters.phone || '').trim()
  const userName = String(filters.userName || '').trim().toLowerCase()
  const rows = memberResult.list
    .map((member) => summarizeMember(member, salesResult.list, verifyResult.list))
    .filter((row) => {
      if (phone && !String(row.phone || '').includes(phone)) return false
      if (userName && !memberName(row).toLowerCase().includes(userName)) return false
      if (filters.customerType && row.customerType !== filters.customerType) return false
      if (filters.realNameStatus && row.realNameStatus !== filters.realNameStatus) return false
      if (filters.accountStatus && row.accountStatus !== filters.accountStatus) return false
      if (!inDateRange(row.registeredAt, filters.registeredAt)) return false
      return true
    })
  return paginateRows(rows, page, pageSize)
}

function refreshPage() {
  return listRef.value?.refresh()
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailId = ref('')
const detail = ref(null)
const individualPhotos = computed(() => [
  { label: '身份证人像面', src: firstPhoto(detail.value?.realNameAuth?.idFront) },
  { label: '身份证国徽面', src: firstPhoto(detail.value?.realNameAuth?.idBack) },
])
const enterprisePhotos = computed(() => [
  { label: '营业执照', src: detail.value?.enterpriseKyc?.licensePhoto },
  { label: '身份证人像面', src: detail.value?.enterpriseKyc?.idFrontPhoto },
  { label: '身份证国徽面', src: detail.value?.enterpriseKyc?.idBackPhoto },
])
const detailTab = ref('基础')
const detailSales = ref([])
const detailLogs = ref([])
let detailRequestId = 0

async function loadDetail(id) {
  if (!id) return
  const requestId = ++detailRequestId
  detailId.value = id
  detailLoading.value = true
  detailError.value = ''
  try {
    const [member, sales, verifies, logs] = await Promise.all([
      mock.get('members', id),
      mock.query('salesOrders', { page: 1, pageSize: 10000, memberId: id, sorter: { field: 'createdAt', order: 'desc' } }),
      mock.query('memberVerifyRecords', { page: 1, pageSize: 10000, memberId: id, sorter: { field: 'submittedAt', order: 'desc' } }),
      mock.query('tradeLogs', { page: 1, pageSize: 10000, bizType: '会员', bizId: id, sorter: { field: 'createdAt', order: 'desc' } }),
    ])
    if (requestId !== detailRequestId) return
    detail.value = summarizeMember(member, sales.list, verifies.list)
    detailSales.value = sales.list
    detailLogs.value = logs.list
  } catch (error) {
    console.error('[MemberList] 会员详情加载失败', error)
    if (requestId === detailRequestId) detailError.value = error.message || '会员详情加载失败，请重试'
  } finally {
    if (requestId === detailRequestId) detailLoading.value = false
  }
}

function openDetailById(id) {
  detailId.value = id
  detail.value = null
  detailSales.value = []
  detailLogs.value = []
  detailTab.value = '基础'
  detailVisible.value = true
  return loadDetail(id)
}
function openDetail(row) {
  return openDetailById(row.id)
}

async function goSaleOrder(order) {
  try {
    await router.push({ path: '/admin/sale-order-list', query: { orderId: order.id } })
  } catch (error) {
    console.error('[MemberList] 销售订单跳转失败', error)
    showToast('销售订单页面跳转失败，请重试')
  }
}

const actionVisible = ref(false)
const actionType = ref('freeze')
const actionTarget = ref(null)
const actionReason = ref('')
const actionError = ref('')
const saving = ref(false)
const actionTitle = computed(() => actionType.value === 'freeze' ? '冻结会员账号' : '解冻会员账号')
const actionConfirmText = computed(() => actionType.value === 'freeze' ? '确认冻结' : '确认解冻')

function openAction(type, row) {
  actionType.value = type
  actionTarget.value = row
  actionReason.value = ''
  actionError.value = ''
  actionVisible.value = true
}

async function refreshAfterMutation(memberId) {
  const jobs = [refreshPage()]
  if (detailVisible.value && detailId.value === memberId) jobs.push(loadDetail(memberId))
  await Promise.all(jobs)
}

async function submitAction() {
  if (!actionTarget.value) return
  actionError.value = ''
  const reason = actionReason.value.trim()
  if (!reason) {
    actionError.value = actionType.value === 'freeze' ? '请填写冻结原因' : '请填写解冻原因'
    return
  }
  saving.value = true
  try {
    const current = await mock.get('members', actionTarget.value.id)
    const expectedStatus = actionType.value === 'freeze' ? 'normal' : 'frozen'
    if (current.accountStatus !== expectedStatus) {
      throw new Error(`会员当前为“${accountStatusName(current.accountStatus)}”状态，请刷新后重试`)
    }
    const nextStatus = actionType.value === 'freeze' ? 'frozen' : 'normal'
    await mock.update('members', current.id, { accountStatus: nextStatus })
    await addTradeLog({
      bizType: '会员',
      bizId: current.id,
      action: actionType.value === 'freeze' ? '冻结账号' : '解冻账号',
      beforeStatus: accountStatusName(current.accountStatus),
      afterStatus: accountStatusName(nextStatus),
      reason,
    })
    actionVisible.value = false
    showToast(actionType.value === 'freeze' ? '会员账号已冻结' : '会员账号已解冻')
    await refreshAfterMutation(current.id)
  } catch (error) {
    console.error('[MemberList] 账号状态操作失败', error)
    actionError.value = error.message || '账号状态操作失败，请重试'
  } finally {
    saving.value = false
  }
}

function routeQueryValue(value) {
  return String((Array.isArray(value) ? value[0] : value) || '').trim()
}

let firstActivation = true
onDeactivated(() => {
  detailVisible.value = false
  actionVisible.value = false
})
onActivated(() => {
  const shouldRefresh = !firstActivation
  firstActivation = false
  if (shouldRefresh) refreshPage()
  const memberId = routeQueryValue(route.query.memberId)
  if (memberId) {
    openDetailById(memberId)
  } else if (shouldRefresh && detailVisible.value && detailId.value) {
    loadDetail(detailId.value)
  }
})
</script>

<style scoped>
.member-id, .order-link { padding-left: 0; font-family: var(--font-mono); font-size: var(--fs-12); }
.status-cell, .detail-actions { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-xs); }
.readonly-text { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.amount { font-variant-numeric: tabular-nums; }
.mono { font-family: var(--font-mono); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-xl); }
.detail-hero { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-heading { display: flex; align-items: flex-start; justify-content: space-between; flex: 1; gap: var(--space-lg); }
.detail-heading > div:first-child { display: flex; flex-direction: column; gap: var(--space-xs); }
.detail-heading strong { font-family: var(--font-mono); font-size: var(--fs-20); }
.detail-heading span { color: var(--text-muted); font-size: var(--fs-12); }
.summary-strip { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md); }
.summary-strip > div { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.summary-strip span { color: var(--text-muted); font-size: var(--fs-12); }
.summary-strip strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.detail-tabs { margin-bottom: 0; overflow-x: auto; }
.detail-tabs .tabs-item { flex: 0 0 auto; white-space: nowrap; }
.detail-panel h3 { margin: 0 0 var(--space-lg); color: var(--text-main); font-size: var(--fs-14); font-weight: 600; }
.desc-wide { grid-column: 1 / -1; }
.verify-block { margin-top: var(--space-xl); padding-top: var(--space-lg); border-top: 1px solid var(--border-lighter); }
.verify-block h4 { margin: 0 0 var(--space-lg); font-size: var(--fs-13); }
.photo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: var(--space-md); }
.photo-item { display: flex; flex-direction: column; gap: var(--space-sm); margin: 0; }
.photo-item img { width: 100%; height: 130px; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.photo-empty { display: flex; align-items: center; justify-content: center; height: 130px; border: 1px dashed var(--border-color); border-radius: var(--radius-md); color: var(--text-muted); font-size: var(--fs-12); }
.photo-item figcaption { color: var(--text-muted); font-size: var(--fs-12); }
.verify-remark { margin: 0; color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.address-card { display: flex; flex-direction: column; gap: var(--space-md); padding: var(--space-xl); border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.address-card > div { display: flex; align-items: center; gap: var(--space-lg); }
.address-card > div span, .address-card small { color: var(--text-muted); font-size: var(--fs-12); }
.address-card p { color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.panel-title-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); margin-bottom: var(--space-lg); }
.panel-title-row h3 { margin: 0; }
.panel-title-row > span { color: var(--text-muted); font-size: var(--fs-12); }
.order-list { display: flex; flex-direction: column; }
.order-row { display: grid; grid-template-columns: minmax(170px, 1fr) 100px 130px 150px; align-items: center; gap: var(--space-md); padding: var(--space-md) 0; border-bottom: 1px solid var(--border-lighter); font-size: var(--fs-13); }
.order-row:last-child { border-bottom: none; }
.order-row > span:last-child { color: var(--text-muted); font-size: var(--fs-12); }
.empty-line { padding: var(--space-xl); border-radius: var(--radius-md); background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-13); text-align: center; }
.member-logs .log-item { grid-template-columns: 140px 110px 90px minmax(0, 1fr); align-items: start; }
.log-detail > span { color: var(--text-secondary); }
.log-detail p { margin-top: var(--space-xs); color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.error-card { flex-direction: column; }
.action-target { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-target > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.action-target strong { font-family: var(--font-mono); }
.action-target span { color: var(--text-muted); font-size: var(--fs-12); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.notice-box.danger { background: var(--color-danger-soft); color: var(--color-danger); }
.action-reason { min-height: 96px; resize: vertical; }
@media (max-width: 768px) {
  .detail-hero, .detail-heading { flex-direction: column; }
  .summary-strip { grid-template-columns: 1fr; }
  .order-row { grid-template-columns: minmax(150px, 1fr) auto; }
  .order-row > strong, .order-row > span:last-child { grid-column: 1 / -1; }
  .desc-wide { grid-column: auto; }
  .member-logs .log-item { grid-template-columns: 130px minmax(0, 1fr); }
}
</style>
