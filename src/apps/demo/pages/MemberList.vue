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
      empty-text="暂无符合条件的会员"
    >
      <template #actions>
        <button class="btn" type="button" v-permission="'member:edit'" @click="openTagManage">标签管理</button>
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
      <template #cell-memberLevel="{ row }">
        <span v-if="row.memberLevel">{{ row.memberLevel.label }}</span>
        <span v-else class="text-muted">无</span>
      </template>
      <template #cell-tagIds="{ row }">
        <div class="tag-chips">
          <span v-for="tag in memberTagsOf(row).slice(0, 2)" :key="tag.id" class="tag" :class="tagClass(tag)">{{ tag.name }}</span>
          <span v-if="memberTagsOf(row).length > 2" class="tag tag-gray">+{{ memberTagsOf(row).length - 2 }}</span>
          <span v-if="!memberTagsOf(row).length" class="text-muted">-</span>
        </div>
      </template>
      <template #cell-phone="{ value }">{{ maskMemberPhone(value) }}</template>
      <template #cell-realNameStatus="{ value }"><StatusTag :status="value" /></template>
      <template #cell-accountStatus="{ value }"><StatusTag :status="accountStatusName(value)" /></template>
      <template #cell-registeredAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-loginAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" @click="openDetail(row)">详情</button>
          <button class="btn btn-text" type="button" v-permission="'member:edit'" @click="openTagAssign(row)">打标签</button>
        </div>
      </template>
    </ListPage>

    <ProModal v-model:visible="detailVisible" title="会员详情" width="1040px" height="min(calc(100vh - 48px), 780px)" :show-footer="false">
      <div v-if="detailLoading" class="state-card"><span class="spinner"></span>正在加载会员详情…</div>
      <div v-else-if="detailError" class="state-card error-card">
        <p class="text-red">{{ detailError }}</p>
        <button class="btn" type="button" @click="loadDetail(detailId)">重新加载</button>
      </div>
      <div v-else-if="detail" class="detail-stack">
        <div class="detail-hero">
          <div class="detail-heading">
            <strong class="detail-name">{{ displayName(detail) || '未实名' }}</strong>
            <div class="status-cell">
              <span class="tag" :class="isEnterprise(detail) ? 'tag-info' : 'tag-gray'">{{ customerTypeName(detail.customerType) }}</span>
              <StatusTag :status="detail.realNameStatus" />
              <StatusTag :status="accountStatusName(detail.accountStatus)" />
            </div>
          </div>
        </div>

        <div class="holding-card">
          <div class="holding-main">
            <span class="stat-label">预估总价（元）
              <span class="stat-tip" tabindex="0" aria-label="预估总价说明">i
                <span class="stat-tip-pop">
                  1、预估总价 = 总克重 × 上金所实时金价，金价刷新时同步更新。<br />
                  2、预估收益 = 预估总价 − 购入总价，仅作持仓参考，不代表实际成交。<br />
                  3、该金额为持仓参考市值，需变现后到账，不能直接提现。
                </span>
              </span>
            </span>
            <strong>¥{{ money(holding.estimate) }}</strong>
          </div>
          <div class="holding-sub">
            <div><span>总克重</span><strong>{{ holding.grams }} 克</strong></div>
            <div><span>购入总价</span><strong>¥{{ money(holding.cost) }}</strong></div>
            <div>
              <span>预估收益</span>
              <strong class="stat-profit" :class="holding.profit >= 0 ? 'up' : 'down'">
                {{ holding.profit >= 0 ? '+' : '-' }}¥{{ money(Math.abs(holding.profit)) }}<em>{{ holding.profit >= 0 ? '+' : '' }}{{ holding.profitPercent }}%</em>
              </strong>
            </div>
          </div>
        </div>

        <div class="tabs-bar detail-tabs">
          <button
            v-for="tab in detailTabs"
            :key="tab"
            class="tabs-item"
            :class="{ active: detailTab === tab }"
            type="button"
            @click="selectDetailTab(tab)"
          >{{ tab }}</button>
        </div>

        <div ref="panelScrollRef" class="detail-panel-scroll">
        <section v-if="detailTab === '基础'" class="detail-panel">
          <h3>基础资料</h3>
          <div class="desc-grid">
            <div class="desc-item"><span class="desc-label">会员 ID</span><span class="desc-value mono">{{ detail.id }}</span></div>
            <div class="desc-item"><span class="desc-label">会员类型</span><span class="desc-value">{{ customerTypeName(detail.customerType) }}</span></div>
            <div class="desc-item"><span class="desc-label">{{ isEnterprise(detail) ? '企业名称' : '会员姓名' }}</span><span class="desc-value">{{ displayName(detail) }}</span></div>
            <div class="desc-item"><span class="desc-label">手机号</span><span class="desc-value">{{ maskMemberPhone(detail.phone) }}</span></div>
            <div class="desc-item"><span class="desc-label">账号状态</span><span class="desc-value"><StatusTag :status="accountStatusName(detail.accountStatus)" /></span></div>
            <div class="desc-item"><span class="desc-label">实名状态</span><span class="desc-value"><StatusTag :status="detail.realNameStatus" /></span></div>
            <div class="desc-item"><span class="desc-label">会员等级</span><span class="desc-value">{{ detail.memberLevel ? detail.memberLevel.label : '无' }}</span></div>
            <div class="desc-item"><span class="desc-label">注册时间</span><span class="desc-value">{{ formatDateTime(detail.registeredAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">最后登录</span><span class="desc-value">{{ formatDateTime(detail.loginAt) }}</span></div>
            <div class="desc-item"><span class="desc-label">累计消费</span><span class="desc-value amount">¥{{ money(detail.totalSalesAmount) }}</span></div>
            <div v-if="detail.memberLevel" class="desc-item desc-wide"><span class="desc-label">等级额度</span><span class="desc-value">单笔 ¥{{ money(detail.memberLevel.singleLimit) }} / 单日 ¥{{ money(detail.memberLevel.dailyLimit) }} / 月度 ¥{{ money(detail.memberLevel.monthlyLimit) }}</span></div>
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
        </div>
      </div>
    </ProModal>

    <ProModal
      v-model:visible="tagAssignVisible"
      title="打标签"
      width="560px"
      :confirm-loading="tagSaving"
      confirm-text="保存标签"
      @confirm="submitTagAssign"
    >
      <div v-if="tagAssignTarget" class="form-stack">
        <div class="target-card">
          <strong>{{ tagAssignTarget.id }}</strong>
          <span>{{ memberName(tagAssignTarget) || '未实名' }} · {{ maskMemberPhone(tagAssignTarget.phone) }}</span>
        </div>
        <div class="tag-pick">
          <label v-for="tag in enabledTags" :key="tag.id" class="form-check">
            <input v-model="tagAssignIds" type="checkbox" :value="tag.id" />
            <span class="tag" :class="tagClass(tag)">{{ tag.name }}</span>
          </label>
        </div>
        <p v-if="!enabledTags.length" class="text-muted">暂无可用标签，请先在「标签管理」中创建</p>
        <p class="form-tip">标签用于会员分群，可在「金价提醒 → 提醒规则」中按标签选择客户范围。</p>
      </div>
    </ProModal>

    <ProModal v-model:visible="tagManageVisible" title="标签管理" width="880px" :show-footer="false">
      <div class="tag-manage">
        <p class="tag-manage-tip">标签用于会员分群与提醒触达，停用后不再允许新增打标，已打标会员保留。</p>
        <div class="tag-editor">
          <input v-model="tagForm.name" class="form-control" type="text" maxlength="10" placeholder="标签名称，如：高意向客户" />
          <ProSelect v-model="tagForm.color" class="form-control tag-color">
            <option value="blue">蓝色</option>
            <option value="green">绿色</option>
            <option value="orange">橙色</option>
            <option value="red">红色</option>
            <option value="gray">灰色</option>
          </ProSelect>
          <input v-model="tagForm.description" class="form-control" type="text" maxlength="30" placeholder="说明（选填）" />
          <button class="btn btn-primary btn-sm" type="button" @click="saveTag">{{ tagForm.id ? '保存' : '添加标签' }}</button>
          <button v-if="tagForm.id" class="btn btn-sm" type="button" @click="resetTagForm">取消</button>
        </div>
        <p v-if="tagError" class="fs-12 text-red">{{ tagError }}</p>
        <ProTable
          :columns="tagColumns"
          :data="tagRows"
          :page="1"
          :page-size="100"
          :total="tagRows.length"
          :column-setting="false"
          :show-pager="false"
          empty-text="暂无标签"
        >
          <template #cell-name="{ row }">
            <span class="tag" :class="tagClass(row)">{{ row.name }}</span>
          </template>
          <template #cell-description="{ value }">{{ value || '-' }}</template>
          <template #cell-memberCount="{ value }">{{ value }} 人</template>
          <template #cell-status="{ value }"><StatusTag :status="value" /></template>
          <template #cell-actions="{ row }">
            <div class="cell-actions">
              <button class="btn btn-text" type="button" @click="editTag(row)">编辑</button>
              <button class="btn btn-text" type="button" @click="toggleTagStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</button>
            </div>
          </template>
        </ProTable>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, ref } from 'vue'
import { liveGold } from '../liveGold.js'
import { useRoute, useRouter } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProTable from '../../../framework/components/ProTable.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import {
  MEMBER_ACCOUNT_STATUS_NAMES,
  MEMBER_REAL_NAME_STATUSES,
  maskMemberAddress,
  maskMemberIdNo,
  maskMemberName,
  maskMemberPhone,
  memberLevels,
  mock,
  paginateRows,
  summarizeMember,
} from '../mock.js'

const route = useRoute()
const router = useRouter()
const listRef = ref(null)
const detailTabs = ['基础', '实名', '地址', '销售订单']
let latestFilters = {}

const memberLevelOptions = [
  ...memberLevels
    .filter((level) => level.group === 'individual' && level.status === '启用')
    .sort((a, b) => a.sort - b.sort)
    .map((level) => ({ label: `${level.code} ${level.name}`, value: level.code })),
  { label: '无等级', value: 'none' },
]

const fields = computed(() => [
  { key: 'phone', label: '手机号', placeholder: '请输入手机号' },
  { key: 'userName', label: '用户名称', placeholder: '个人姓名 / 企业名称' },
  { key: 'customerType', label: '会员类型', type: 'select', options: [
    { label: '个人会员', value: 'individual' },
    { label: '企业会员', value: 'enterprise' },
  ] },
  { key: 'memberLevel', label: '会员等级', type: 'select', options: memberLevelOptions },
  { key: 'tagId', label: '用户标签', type: 'select', options: tagList.value.map((tag) => ({ label: tag.name, value: tag.id })) },
  { key: 'realNameStatus', label: '实名状态', type: 'select', options: MEMBER_REAL_NAME_STATUSES.map((value) => ({ label: value, value })) },
  { key: 'accountStatus', label: '账号状态', type: 'select', options: Object.entries(MEMBER_ACCOUNT_STATUS_NAMES).map(([value, label]) => ({ label, value })) },
  { key: 'registeredAt', label: '注册时间', type: 'dateRange', width: 330 },
])
const columns = [
  { key: 'userName', label: '用户名称', minWidth: 160 },
  { key: 'nickname', label: '用户昵称', minWidth: 140 },
  { key: 'phone', label: '手机号', width: 140 },
  { key: 'customerType', label: '会员类型', width: 105 },
  { key: 'memberLevel', label: '会员等级', width: 120 },
  { key: 'tagIds', label: '用户标签', minWidth: 190 },
  { key: 'realNameStatus', label: '实名状态', width: 100 },
  { key: 'accountStatus', label: '账号状态', width: 95 },
  { key: 'registeredAt', label: '注册时间', width: 150 },
  { key: 'loginAt', label: '最后登录', width: 150 },
  { key: 'actions', label: '操作', width: 230, align: 'right' },
]

/* ---------- 用户标签 ---------- */

const TAG_COLOR_CLASS = {
  orange: 'tag-warning',
  blue: 'tag-info',
  green: 'tag-success',
  red: 'tag-danger',
  gray: 'tag-gray',
}
const tagList = ref([])
const memberRows = ref([])

function tagOf(tagId) {
  return tagList.value.find((tag) => tag.id === tagId) || null
}
function tagClass(tag) {
  return TAG_COLOR_CLASS[tag?.color] || 'tag-gray'
}
function memberTagsOf(row) {
  return (row?.tagIds || []).map((id) => tagOf(id)).filter(Boolean)
}
async function loadTags() {
  const result = await mock.query('memberTags', { page: 1, pageSize: 100 })
  tagList.value = result.list
}
loadTags()

const enabledTags = computed(() => tagList.value.filter((tag) => tag.status === '启用'))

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
  const [memberResult, salesResult, verifyResult, tagResult] = await Promise.all([
    mock.query('members', { page: 1, pageSize: 10000, sorter: { field: 'registeredAt', order: 'desc' } }),
    mock.query('salesOrders', { page: 1, pageSize: 10000 }),
    mock.query('memberVerifyRecords', { page: 1, pageSize: 10000 }),
    mock.query('memberTags', { page: 1, pageSize: 100 }),
  ])
  tagList.value = tagResult.list
  const phone = String(filters.phone || '').trim()
  const userName = String(filters.userName || '').trim().toLowerCase()
  const allRows = memberResult.list.map((member) => summarizeMember(member, salesResult.list, verifyResult.list))
  memberRows.value = allRows
  const rows = allRows.filter((row) => {
    if (phone && !String(row.phone || '').includes(phone)) return false
    if (userName && !memberName(row).toLowerCase().includes(userName)) return false
    if (filters.customerType && row.customerType !== filters.customerType) return false
    if (filters.memberLevel && (row.memberLevel?.code || 'none') !== filters.memberLevel) return false
    if (filters.tagId && !(row.tagIds || []).includes(filters.tagId)) return false
    if (filters.realNameStatus && row.realNameStatus !== filters.realNameStatus) return false
    if (filters.accountStatus && row.accountStatus !== filters.accountStatus) return false
    if (!inDateRange(row.registeredAt, filters.registeredAt)) return false
    return true
  })
  return paginateRows(rows, page, pageSize)
}

/* ---------- 标签：打标签 / 标签管理 ---------- */

const tagAssignVisible = ref(false)
const tagAssignTarget = ref(null)
const tagAssignIds = ref([])
const tagSaving = ref(false)

function openTagAssign(row) {
  tagAssignTarget.value = row
  tagAssignIds.value = [...(row.tagIds || [])]
  tagAssignVisible.value = true
}
async function submitTagAssign() {
  if (!tagAssignTarget.value) return
  tagSaving.value = true
  try {
    await mock.update('members', tagAssignTarget.value.id, { tagIds: [...tagAssignIds.value] })
    tagAssignVisible.value = false
    refreshPage()
  } finally {
    tagSaving.value = false
  }
}

const tagManageVisible = ref(false)
const tagForm = ref({ id: '', name: '', color: 'blue', description: '' })
const tagError = ref('')
const tagColumns = [
  { key: 'name', label: '标签名称', width: 160 },
  { key: 'description', label: '说明', minWidth: 240 },
  { key: 'memberCount', label: '覆盖会员', width: 110 },
  { key: 'status', label: '状态', width: 90 },
  { key: 'actions', label: '操作', width: 150, align: 'right' },
]
const tagRows = computed(() => tagList.value.map((tag) => ({
  ...tag,
  memberCount: memberRows.value.filter((row) => (row.tagIds || []).includes(tag.id)).length,
})))

function openTagManage() {
  tagError.value = ''
  tagForm.value = { id: '', name: '', color: 'blue', description: '' }
  tagManageVisible.value = true
}
function editTag(row) {
  tagError.value = ''
  tagForm.value = { id: row.id, name: row.name, color: row.color, description: row.description }
}
function resetTagForm() {
  tagError.value = ''
  tagForm.value = { id: '', name: '', color: 'blue', description: '' }
}
async function saveTag() {
  const name = tagForm.value.name.trim()
  if (!name) {
    tagError.value = '请填写标签名称'
    return
  }
  const duplicated = tagList.value.some((tag) => tag.name === name && tag.id !== tagForm.value.id)
  if (duplicated) {
    tagError.value = '标签名称已存在'
    return
  }
  tagError.value = ''
  if (tagForm.value.id) {
    await mock.update('memberTags', tagForm.value.id, {
      name,
      color: tagForm.value.color,
      description: tagForm.value.description.trim(),
    })
  } else {
    await mock.create('memberTags', {
      id: `TAG-${Date.now()}`,
      name,
      color: tagForm.value.color,
      description: tagForm.value.description.trim(),
      status: '启用',
      createdAt: new Date().toISOString(),
    })
  }
  resetTagForm()
  await loadTags()
  refreshPage()
}
async function toggleTagStatus(row) {
  await mock.update('memberTags', row.id, { status: row.status === '启用' ? '停用' : '启用' })
  await loadTags()
}

function refreshPage() {
  return listRef.value?.refresh()
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailId = ref('')
const detail = ref(null)
// 持仓估值：总克重 × 上金所实时金价（liveGold 每 3 秒跳动，computed 自动同步刷新）
const holding = computed(() => {
  const grams = Number(detail.value?.totalGrams || 0)
  const cost = Number(detail.value?.totalSalesAmount || 0)
  const estimate = Math.round(grams * Number(liveGold.price) * 100) / 100
  const profit = Math.round((estimate - cost) * 100) / 100
  const profitPercent = cost > 0 ? Math.round((profit / cost) * 10000) / 100 : 0
  return { grams, cost, estimate, profit, profitPercent }
})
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
const panelScrollRef = ref(null)

/** 切换详情 tab 时把内容区滚回顶部，避免沿用上一 tab 的滚动位置 */
function selectDetailTab(tab) {
  detailTab.value = tab
  if (panelScrollRef.value) panelScrollRef.value.scrollTop = 0
}
const detailSales = ref([])
let detailRequestId = 0

async function loadDetail(id) {
  if (!id) return
  const requestId = ++detailRequestId
  detailId.value = id
  detailLoading.value = true
  detailError.value = ''
  try {
    const [member, sales, verifies] = await Promise.all([
      mock.get('members', id),
      mock.query('salesOrders', { page: 1, pageSize: 10000, memberId: id, sorter: { field: 'createdAt', order: 'desc' } }),
      mock.query('memberVerifyRecords', { page: 1, pageSize: 10000, memberId: id, sorter: { field: 'submittedAt', order: 'desc' } }),
    ])
    if (requestId !== detailRequestId) return
    detail.value = summarizeMember(member, sales.list, verifies.list)
    detailSales.value = sales.list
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

function routeQueryValue(value) {
  return String((Array.isArray(value) ? value[0] : value) || '').trim()
}

let firstActivation = true
onDeactivated(() => {
  detailVisible.value = false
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
.order-link { padding-left: 0; font-family: var(--font-mono); font-size: var(--fs-12); }
.status-cell, .detail-actions { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-xs); }
.readonly-text { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.amount { font-variant-numeric: tabular-nums; }
.mono { font-family: var(--font-mono); }
.detail-stack { display: flex; flex-direction: column; gap: var(--space-lg); height: 100%; min-height: 0; overflow: hidden; }
.detail-hero { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-lg); border-bottom: 1px solid var(--border-light); }
.detail-heading { display: flex; align-items: flex-start; justify-content: space-between; flex: 1; gap: var(--space-lg); }
.detail-heading .detail-name { font-size: var(--fs-20); font-weight: 600; }
/* 持仓估值卡：预估总价为主，总克重 / 购入总价 / 预估收益为关联明细一行展示 */
.holding-card { display: flex; flex-direction: column; padding: var(--space-lg) var(--space-xl); border-radius: var(--radius-md); background: var(--bg-muted); }
.holding-main { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-lg); padding-bottom: var(--space-md); }
.holding-main > strong { font-size: var(--fs-24); font-variant-numeric: tabular-nums; }
.holding-sub { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); padding-top: var(--space-md); border-top: 1px solid var(--border-lighter); }
.holding-sub > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.holding-sub span { color: var(--text-muted); font-size: var(--fs-12); }
.holding-sub strong { font-size: var(--fs-16); font-variant-numeric: tabular-nums; }
.stat-label { display: inline-flex; align-items: center; gap: 4px; color: var(--text-muted); font-size: var(--fs-12); }
.stat-tip { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border: 1px solid var(--border-color); border-radius: 50%; color: var(--text-muted); font-size: 10px; cursor: help; }
.stat-tip-pop { display: none; position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%); width: 320px; padding: 10px 12px; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); box-shadow: var(--shadow-md); color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.8; text-align: left; white-space: normal; z-index: 10; }
.stat-tip:hover .stat-tip-pop, .stat-tip:focus .stat-tip-pop { display: block; }
.stat-profit.up { color: var(--color-danger); }
.stat-profit.down { color: var(--color-success, #16a34a); }
.stat-profit em { margin-left: 4px; font-style: normal; font-size: var(--fs-12); }
.detail-tabs { margin-bottom: 0; overflow-x: auto; }
.detail-tabs .tabs-item { flex: 0 0 auto; white-space: nowrap; }
.detail-panel-scroll { flex: 1; min-height: 0; overflow-y: auto; padding-right: var(--space-sm); }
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
  .holding-sub { grid-template-columns: 1fr; }
  .order-row { grid-template-columns: minmax(150px, 1fr) auto; }
  .order-row > strong, .order-row > span:last-child { grid-column: 1 / -1; }
  .desc-wide { grid-column: auto; }
  .member-logs .log-item { grid-template-columns: 130px minmax(0, 1fr); }
}
.tag-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.tag-pick { display: flex; flex-wrap: wrap; gap: 8px var(--space-lg); }
.tag-pick .form-check { gap: 6px; }
.tag-manage { display: flex; flex-direction: column; gap: var(--space-sm); }
.tag-manage-tip { color: var(--text-muted); font-size: var(--fs-12); line-height: 1.7; }
.tag-editor { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-sm); padding: var(--space-sm); border: 1px dashed var(--border-color); border-radius: var(--radius-md); }
.tag-editor .form-control { flex: 1 1 180px; min-width: 140px; }
.tag-editor .tag-color { flex: 0 0 110px; }
</style>
