<template>
  <div>
    <SummaryBar :items="summaryItems" />

    <ListPage
      ref="listRef"
      title="提醒规则"
      description="运营设置金价波动提醒：满足条件时推送给平台员工复核售价，或推送给客户"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      empty-text="暂无提醒规则"
    >
      <template #actions>
        <button class="btn" type="button" @click="openTriggers()">触发记录</button>
        <button class="btn btn-primary" type="button" v-permission="'market:edit'" @click="openEditor()">新增规则</button>
      </template>
      <template #cell-name="{ row }">
        <div class="goods-cell">
          <span>{{ row.name }}</span>
          <span class="sub">{{ row.id }}</span>
        </div>
      </template>
      <template #cell-conditions="{ row }">
        <div class="chip-row">
          <span v-for="(item, index) in row.conditions" :key="index" class="tag tag-info">{{ conditionText(item) }}</span>
        </div>
      </template>
      <template #cell-targets="{ row }">
        <div class="target-cell">
          <span v-if="row.staffEnabled"><i>员工</i>{{ row.staffRoles.join('、') || '未选择角色' }}</span>
          <span v-if="row.customerEnabled"><i>客户</i>{{ customerTargetText(row) }}</span>
        </div>
      </template>
      <template #cell-channels="{ row }">{{ channelText(row) }}</template>
      <template #cell-control="{ row }">
        <div class="target-cell">
          <span><i>间隔</i>{{ intervalText(row.cooldownMinutes) }}</span>
          <span><i>上限</i>每天最多 {{ row.dailyLimit }} 次</span>
        </div>
      </template>
      <template #cell-quiet="{ row }">{{ quietText(row) }}</template>
      <template #cell-lastHitAt="{ value }">{{ value ? formatDateTime(value) : '-' }}</template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-actions="{ row }">
        <div class="cell-actions">
          <button class="btn btn-text" type="button" v-permission="'market:edit'" @click="openEditor(row)">编辑</button>
          <button class="btn btn-text" type="button" v-permission="'market:edit'" @click="toggleRule(row)">
            {{ row.status === '启用' ? '停用' : '启用' }}
          </button>
          <button class="btn btn-text" type="button" @click="openTriggers(row)">触发记录</button>
        </div>
      </template>
    </ListPage>

    <!-- 新建 / 编辑规则 -->
    <ProModal
      v-model:visible="editorVisible"
      height="min(calc(100vh - 48px), 760px)"
      :title="form.id ? '编辑提醒规则' : '新增提醒规则'"
      width="920px"
      :confirm-loading="saving"
      confirm-text="保存规则"
      @confirm="submitRule"
    >
      <div class="form-stack">
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>规则名称</label>
          <input v-model="form.name" class="form-control" type="text" maxlength="40" placeholder="如：金价涨破 790 元提醒运营复核售价" />
        </div>
        <p v-if="formError" class="form-error">{{ formError }}</p>

        <section class="form-section">
          <div class="form-section-title">触发条件</div>
          <p class="form-tip">可多选，命中任一条件即触发；当前基础金价 ¥{{ money(currentBasePrice) }}/克。</p>

          <div class="cond-row">
            <label class="form-check cond-check"><input v-model="form.priceUpEnabled" type="checkbox" />价格涨到</label>
            <input v-model.number="form.priceUpValue" class="form-control cond-input" type="number" min="0" step="0.01" placeholder="高于当前价" :disabled="!form.priceUpEnabled" />
            <span class="cond-unit">元/克时提醒</span>
          </div>

          <div class="cond-row">
            <label class="form-check cond-check"><input v-model="form.priceDownEnabled" type="checkbox" />价格跌到</label>
            <input v-model.number="form.priceDownValue" class="form-control cond-input" type="number" min="0" step="0.01" placeholder="低于当前价" :disabled="!form.priceDownEnabled" />
            <span class="cond-unit">元/克时提醒</span>
          </div>

          <div class="cond-row">
            <label class="form-check cond-check"><input v-model="form.percentUpEnabled" type="checkbox" />涨幅超过</label>
            <input v-model.number="form.percentUpValue" class="form-control cond-input" type="number" min="0.1" max="20" step="0.1" placeholder="幅度" :disabled="!form.percentUpEnabled" />
            <span class="cond-unit">% 时提醒（较昨日收盘）</span>
          </div>

          <div class="cond-row">
            <label class="form-check cond-check"><input v-model="form.percentDownEnabled" type="checkbox" />跌幅超过</label>
            <input v-model.number="form.percentDownValue" class="form-control cond-input" type="number" min="0.1" max="20" step="0.1" placeholder="幅度" :disabled="!form.percentDownEnabled" />
            <span class="cond-unit">% 时提醒（较昨日收盘）</span>
          </div>

          <div class="cond-row">
            <label class="form-check cond-check"><input v-model="form.changeEnabled" type="checkbox" />短时波动</label>
            <ProSelect v-model.number="form.changeWindow" class="form-control cond-select" :disabled="!form.changeEnabled">
              <option :value="15">15 分钟内</option>
              <option :value="30">30 分钟内</option>
              <option :value="60">60 分钟内</option>
            </ProSelect>
            <input v-model.number="form.changeValue" class="form-control cond-input" type="number" min="0" step="0.01" placeholder="波动" :disabled="!form.changeEnabled" />
            <span class="cond-unit">元/克</span>
          </div>

          <div class="cond-row">
            <label class="form-check cond-check"><input v-model="form.dailyEnabled" type="checkbox" />每日定时推送</label>
            <div class="time-list">
              <input v-for="(_, index) in form.dailyTimes" :key="index" v-model="form.dailyTimes[index]" class="form-control cond-time" type="time" :disabled="!form.dailyEnabled" />
            </div>
            <span class="cond-unit">留空表示该时点不推送</span>
          </div>
        </section>

        <section class="form-section">
          <div class="form-section-title">提醒对象</div>
          <div class="target-grid">
            <div class="target-block" :class="{ 'is-disabled': !form.staffEnabled }">
            <label class="form-check cond-check"><input v-model="form.staffEnabled" type="checkbox" />平台员工</label>
            <p class="form-tip">员工收到提醒后复核是否需要调整商品销售价</p>
            <div class="check-group">
              <span class="group-label">推送角色</span>
              <label v-for="role in STAFF_ROLES" :key="role" class="form-check">
                <input v-model="form.staffRoles" type="checkbox" :value="role" :disabled="!form.staffEnabled" />{{ role }}
              </label>
            </div>
            <div class="check-group">
              <span class="group-label">推送方式</span>
              <label v-for="item in STAFF_CHANNELS" :key="item" class="form-check">
                <input v-model="form.staffChannels" type="checkbox" :value="item" :disabled="!form.staffEnabled" />{{ item }}
              </label>
            </div>
          </div>

          <div class="target-block" :class="{ 'is-disabled': !form.customerEnabled }">
            <label class="form-check cond-check"><input v-model="form.customerEnabled" type="checkbox" />客户</label>
            <p class="form-tip">按客户范围推送，客户也可在 APP 自行订阅目标价提醒</p>
            <div class="check-group">
              <span class="group-label">客户范围</span>
              <ProSelect v-model="form.customerScope" class="form-control cond-select" :disabled="!form.customerEnabled">
                <option v-for="item in CUSTOMER_SCOPES" :key="item" :value="item">{{ item }}</option>
              </ProSelect>
            </div>
            <div v-if="form.customerScope === '指定标签客户'" class="check-group">
              <span class="group-label">选择标签</span>
              <label v-for="tag in memberTagOptions" :key="tag.id" class="form-check">
                <input v-model="form.customerTags" type="checkbox" :value="tag.id" :disabled="!form.customerEnabled" />{{ tag.name }}
              </label>
            </div>
            <div class="check-group">
              <span class="group-label">推送方式</span>
              <label v-for="item in CUSTOMER_CHANNELS" :key="item" class="form-check">
                <input v-model="form.customerChannels" type="checkbox" :value="item" :disabled="!form.customerEnabled" />{{ item }}
              </label>
            </div>
            </div>
          </div>
        </section>

        <section class="form-section">
          <div class="form-section-title">推送频率与限制</div>
          <div class="form-row">
            <div class="form-item">
              <label class="form-label">推送间隔</label>
              <ProSelect v-model.number="form.cooldownMinutes" class="form-control">
                <option :value="0">不限制</option>
                <option :value="15">15 分钟</option>
                <option :value="30">30 分钟</option>
                <option :value="60">60 分钟</option>
                <option :value="1440">每天一次</option>
              </ProSelect>
              <p class="form-tip">触发后需间隔该时长才能再次推送</p>
            </div>
            <div class="form-item">
              <label class="form-label">每天最多推送</label>
              <div class="input-unit">
                <input v-model.number="form.dailyLimit" class="form-control" type="number" min="1" max="50" step="1" />
                <span class="unit">次</span>
              </div>
              <p class="form-tip">超过上限当天不再推送</p>
            </div>
          </div>
          <div class="form-row">
            <div class="form-item">
              <label class="form-label">免打扰时段</label>
              <div class="time-range">
                <input v-model="form.quietStart" class="form-control" type="time" :disabled="!form.quietEnabled" />
                <span class="time-range-sep">至</span>
                <input v-model="form.quietEnd" class="form-control" type="time" :disabled="!form.quietEnabled" />
              </div>
              <label class="form-check"><input v-model="form.quietEnabled" type="checkbox" />启用免打扰，时段内不推送</label>
            </div>
            <div class="form-item">
              <label class="form-label">有效期</label>
              <div class="time-range">
                <input v-model="form.validFrom" class="form-control" type="date" />
                <span class="time-range-sep">至</span>
                <input v-model="form.validTo" class="form-control" type="date" />
              </div>
              <p class="form-tip">留空表示长期有效</p>
            </div>
          </div>
        </section>
      </div>
    </ProModal>

    <!-- 触发记录 -->
    <ProModal
      v-model:visible="triggerVisible"
      height="min(calc(100vh - 48px), 760px)"
      :title="triggerRuleId ? '规则触发记录' : '全部触发记录'"
      width="980px"
      :show-footer="false"
    >
      <div v-if="triggerRuleName" class="trigger-rule-name">{{ triggerRuleName }}</div>
      <ProTable
        :columns="triggerColumns"
        :data="pagedTriggers"
        :page="triggerPage"
        :page-size="triggerPageSize"
        :page-sizes="[5, 10, 20]"
        :total="triggers.length"
        :column-setting="false"
        empty-text="暂无触发记录"
        @update:page="triggerPage = $event"
        @update:page-size="changeTriggerPageSize"
      >
        <template #cell-triggeredAt="{ value }">{{ formatDateTime(value) }}</template>
        <template #cell-hitPrice="{ value }">¥{{ money(value) }}</template>
        <template #cell-result="{ value }">
          <span class="tag" :class="value === '成功' ? 'tag-success' : value === '失败' ? 'tag-danger' : 'tag-warning'">{{ value }}</span>
        </template>
        <template #cell-failReason="{ value }">{{ value || '-' }}</template>
      </ProTable>
    </ProModal>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProTable from '../../../framework/components/ProTable.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import SummaryBar from '../../../framework/components/SummaryBar.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { mock, paginateRows } from '../mock.js'

const listRef = ref(null)
const summary = reactive({ enabled: 0, todayTriggered: 0, todaySuccess: 0, todayFailed: 0 })

const summaryItems = computed(() => [
  { label: '启用中规则', value: summary.enabled },
  { label: '今日触发', value: summary.todayTriggered },
  { label: '今日推送成功', value: summary.todaySuccess },
  { label: '今日推送异常', value: summary.todayFailed },
])

const STAFF_ROLES = ['运营', '财务', '客服', '风控', '管理层']
const STAFF_CHANNELS = ['站内信', '企微', '短信']
const CUSTOMER_SCOPES = ['全部客户', '个人会员 L3 及以上', '企业客户', '已订阅提醒客户', '指定标签客户']
const CUSTOMER_CHANNELS = ['APP推送', '短信']

// 客户标签来自「会员列表 → 标签管理」，用于按标签圈选推送客户
const memberTagOptions = ref([])
async function loadMemberTags() {
  const result = await mock.query('memberTags', { page: 1, pageSize: 100 })
  memberTagOptions.value = result.list.filter((tag) => tag.status === '启用')
}
loadMemberTags()

const fields = [
  { key: 'kwName', label: '规则名称', placeholder: '请输入规则名称' },
  { key: 'status', label: '规则状态', type: 'select', options: ['启用', '停用'].map((value) => ({ label: value, value })) },
  {
    key: 'conditionType',
    label: '触发类型',
    type: 'select',
    options: [
      { label: '价格涨跌', value: 'price' },
      { label: '涨跌幅', value: 'percent' },
      { label: '短时波动', value: 'change' },
      { label: '每日定时推送', value: 'daily' },
    ],
  },
]
const columns = [
  { key: 'name', label: '规则名称', minWidth: 200 },
  { key: 'conditions', label: '触发条件', minWidth: 200 },
  { key: 'targets', label: '提醒对象', minWidth: 170 },
  { key: 'channels', label: '推送方式', minWidth: 130 },
  { key: 'control', label: '推送限制', minWidth: 140 },
  { key: 'quiet', label: '免打扰', width: 120 },
  { key: 'lastHitAt', label: '最近触发', width: 140 },
  { key: 'status', label: '规则状态', width: 100 },
  { key: 'actions', label: '操作', width: 190, align: 'right' },
]

function conditionText(condition) {
  if (condition.type === 'price') return `金价${condition.direction === 'up' ? '涨到' : '跌到'} ¥${money(condition.value)}`
  if (condition.type === 'percent') return `单日${condition.direction === 'up' ? '上涨' : '下跌'}超 ${condition.value}%`
  if (condition.type === 'change') return `${condition.window} 分钟波动超 ${money(condition.value)} 元/克`
  return `每日 ${(condition.times || []).join('、')} 推送`
}
function channelText(row) {
  const list = [...new Set([...(row.staffChannels || []), ...(row.customerChannels || [])])]
  return list.length ? list.join('、') : '-'
}
function intervalText(minutes) {
  if (!Number(minutes)) return '不限制'
  if (Number(minutes) === 1440) return '每天一次'
  return `${minutes} 分钟`
}
function quietText(row) {
  return row.quietStart && row.quietEnd ? `${row.quietStart}–${row.quietEnd}` : '不限制'
}
function customerTargetText(row) {
  if (row.customerScope !== '指定标签客户') return row.customerScope
  const names = (row.customerTags || [])
    .map((id) => memberTagOptions.value.find((tag) => tag.id === id)?.name)
    .filter(Boolean)
  return names.length ? `标签：${names.join('、')}` : '指定标签客户'
}

async function request(params) {
  const { page = 1, pageSize = 10, ...filters } = params
  const [ruleResult, triggerResult] = await Promise.all([
    mock.query('priceAlertStrategies', { page: 1, pageSize: 1000, sorter: { field: 'createdAt', order: 'desc' } }),
    mock.query('priceAlertTriggers', { page: 1, pageSize: 1000 }),
  ])
  const keyword = String(filters.kwName || '').trim().toLowerCase()
  const rows = ruleResult.list.filter((row) => {
    if (filters.status && row.status !== filters.status) return false
    if (filters.conditionType && !(row.conditions || []).some((item) => item.type === filters.conditionType)) return false
    if (keyword && !String(row.name || '').toLowerCase().includes(keyword)) return false
    return true
  })
  const today = new Date().toISOString().slice(0, 10)
  const todayTriggers = triggerResult.list.filter((row) => String(row.triggeredAt).slice(0, 10) === today)
  summary.enabled = ruleResult.list.filter((row) => row.status === '启用').length
  summary.todayTriggered = todayTriggers.length
  summary.todaySuccess = todayTriggers.filter((row) => row.result === '成功').length
  summary.todayFailed = todayTriggers.filter((row) => row.result !== '成功').length
  return paginateRows(rows, page, pageSize)
}

/* ---------- 新建 / 编辑 ---------- */

const editorVisible = ref(false)
const saving = ref(false)
const formError = ref('')
const currentBasePrice = ref(0)

function emptyForm() {
  return {
    id: '',
    name: '',
    priceUpEnabled: false,
    priceUpValue: '',
    priceDownEnabled: false,
    priceDownValue: '',
    percentUpEnabled: false,
    percentUpValue: '',
    percentDownEnabled: false,
    percentDownValue: '',
    changeEnabled: false,
    changeWindow: 30,
    changeValue: '',
    dailyEnabled: false,
    dailyTimes: ['09:00', '15:00', ''],
    staffEnabled: true,
    staffRoles: ['运营'],
    staffChannels: ['站内信'],
    customerEnabled: false,
    customerScope: '全部客户',
    customerTags: [],
    customerChannels: ['APP推送'],
    cooldownMinutes: 30,
    dailyLimit: 5,
    quietEnabled: true,
    quietStart: '22:00',
    quietEnd: '08:00',
    validFrom: '',
    validTo: '',
  }
}

const form = reactive(emptyForm())

async function loadBasePrice() {
  const config = await mock.get('baseRateConfig', 'global')
  currentBasePrice.value = Number(config?.lastPrice || config?.currentPrice || 0)
}

async function openEditor(row) {
  formError.value = ''
  Object.assign(form, emptyForm())
  await loadBasePrice()
  if (row) {
    Object.assign(form, {
      id: row.id,
      name: row.name,
      staffEnabled: Boolean(row.staffEnabled),
      staffRoles: [...(row.staffRoles || [])],
      staffChannels: [...(row.staffChannels || [])],
      customerEnabled: Boolean(row.customerEnabled),
      customerScope: row.customerScope || '全部客户',
      customerTags: [...(row.customerTags || [])],
      customerChannels: [...(row.customerChannels || [])],
      cooldownMinutes: Number(row.cooldownMinutes || 0),
      dailyLimit: Number(row.dailyLimit || 1),
      quietEnabled: Boolean(row.quietStart && row.quietEnd),
      quietStart: row.quietStart || '22:00',
      quietEnd: row.quietEnd || '08:00',
      validFrom: row.validFrom || '',
      validTo: row.validTo || '',
    })
    for (const item of row.conditions || []) {
      if (item.type === 'price') {
        if (item.direction === 'up') {
          form.priceUpEnabled = true
          form.priceUpValue = item.value
        } else {
          form.priceDownEnabled = true
          form.priceDownValue = item.value
        }
      } else if (item.type === 'percent') {
        if (item.direction === 'up') {
          form.percentUpEnabled = true
          form.percentUpValue = item.value
        } else {
          form.percentDownEnabled = true
          form.percentDownValue = item.value
        }
      } else if (item.type === 'change') {
        form.changeEnabled = true
        form.changeWindow = item.window || 30
        form.changeValue = item.value
      } else if (item.type === 'daily') {
        form.dailyEnabled = true
        form.dailyTimes = [0, 1, 2].map((index) => (item.times || [])[index] || '')
      }
    }
  }
  editorVisible.value = true
}

function buildConditions() {
  const list = []
  if (form.priceUpEnabled) list.push({ type: 'price', direction: 'up', value: Number(form.priceUpValue) })
  if (form.priceDownEnabled) list.push({ type: 'price', direction: 'down', value: Number(form.priceDownValue) })
  if (form.percentUpEnabled) list.push({ type: 'percent', direction: 'up', value: Number(form.percentUpValue) })
  if (form.percentDownEnabled) list.push({ type: 'percent', direction: 'down', value: Number(form.percentDownValue) })
  if (form.changeEnabled) list.push({ type: 'change', window: Number(form.changeWindow), value: Number(form.changeValue) })
  if (form.dailyEnabled) {
    const times = form.dailyTimes.map((item) => String(item || '').trim()).filter(Boolean)
    list.push({ type: 'daily', times })
  }
  return list
}

function validate() {
  if (!form.name.trim()) return '请填写规则名称'
  if (!form.priceUpEnabled && !form.priceDownEnabled && !form.percentUpEnabled && !form.percentDownEnabled && !form.changeEnabled && !form.dailyEnabled) return '请至少选择一个触发条件'
  if (form.priceUpEnabled) {
    if (!(Number(form.priceUpValue) > 0)) return '请填写「价格涨到」的目标价'
    if (Number(form.priceUpValue) <= currentBasePrice.value) return '「价格涨到」的目标价需高于当前基础金价'
  }
  if (form.priceDownEnabled) {
    if (!(Number(form.priceDownValue) > 0)) return '请填写「价格跌到」的目标价'
    if (Number(form.priceDownValue) >= currentBasePrice.value) return '「价格跌到」的目标价需低于当前基础金价'
  }
  for (const [enabled, value, label] of [
    [form.percentUpEnabled, form.percentUpValue, '涨幅超过'],
    [form.percentDownEnabled, form.percentDownValue, '跌幅超过'],
  ]) {
    if (!enabled) continue
    const percent = Number(value)
    if (!(percent >= 0.1 && percent <= 20)) return `「${label}」的幅度需在 0.1% – 20% 之间`
  }
  if (form.changeEnabled && !(Number(form.changeValue) > 0)) return '请填写短时波动的幅度金额'
  if (form.dailyEnabled && !form.dailyTimes.some((item) => String(item || '').trim())) return '每日定时推送至少填写一个时点'
  if (form.staffEnabled && !form.staffRoles.length) return '请选择推送员工角色'
  if (form.staffEnabled && !form.staffChannels.length) return '请选择员工推送方式'
  if (form.customerEnabled && !form.customerChannels.length) return '请选择客户推送方式'
  if (form.customerEnabled && form.customerScope === '指定标签客户' && !form.customerTags.length) return '请选择要触达的客户标签'
  if (!form.staffEnabled && !form.customerEnabled) return '请至少选择一类提醒对象'
  if (!(Number(form.dailyLimit) > 0)) return '每天最多推送次数需大于 0'
  if (form.quietEnabled && (!form.quietStart || !form.quietEnd)) return '请填写完整的免打扰时段'
  if (form.validFrom && form.validTo && form.validFrom > form.validTo) return '有效期结束日期需晚于开始日期'
  if (form.dailyEnabled && form.quietEnabled) {
    const insideQuiet = form.dailyTimes.some((time) => {
      if (!time) return false
      if (form.quietStart <= form.quietEnd) return time >= form.quietStart && time < form.quietEnd
      return time >= form.quietStart || time < form.quietEnd
    })
    if (insideQuiet) return '定时推送时点与免打扰时段冲突，该时点将被跳过，请调整'
  }
  return ''
}

async function submitRule() {
  formError.value = validate()
  if (formError.value) return
  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      conditions: buildConditions(),
      staffEnabled: form.staffEnabled,
      staffRoles: form.staffEnabled ? [...form.staffRoles] : [],
      staffChannels: form.staffEnabled ? [...form.staffChannels] : [],
      customerEnabled: form.customerEnabled,
      customerScope: form.customerScope,
      customerTags: form.customerScope === '指定标签客户' ? [...form.customerTags] : [],
      customerChannels: form.customerEnabled ? [...form.customerChannels] : [],
      cooldownMinutes: Number(form.cooldownMinutes),
      dailyLimit: Number(form.dailyLimit),
      quietStart: form.quietEnabled ? form.quietStart : '',
      quietEnd: form.quietEnabled ? form.quietEnd : '',
      validFrom: form.validFrom,
      validTo: form.validTo,
      updatedBy: '运营专员',
      updatedAt: new Date().toISOString(),
    }
    if (form.id) {
      await mock.update('priceAlertStrategies', form.id, payload)
    } else {
      await mock.create('priceAlertStrategies', {
        id: `PA${Date.now()}`,
        ...payload,
        status: '启用',
        lastHitAt: '',
        hitCount: 0,
        createdAt: new Date().toISOString(),
      })
    }
    editorVisible.value = false
    listRef.value?.refresh()
  } catch (error) {
    console.error('[PriceAlertRule] 保存规则失败', error)
    formError.value = error.message || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function toggleRule(row) {
  await mock.update('priceAlertStrategies', row.id, {
    status: row.status === '启用' ? '停用' : '启用',
    updatedAt: new Date().toISOString(),
    updatedBy: '运营专员',
  })
  listRef.value?.refresh()
}

/* ---------- 触发记录 ---------- */

const triggerVisible = ref(false)
const triggerRuleId = ref('')
const triggerRuleName = ref('')
const triggers = ref([])
const triggerPage = ref(1)
const triggerPageSize = ref(5)
const triggerColumns = [
  { key: 'triggeredAt', label: '触发时间', width: 150 },
  { key: 'ruleName', label: '规则名称', minWidth: 220 },
  { key: 'hitCondition', label: '触发原因', minWidth: 170 },
  { key: 'hitPrice', label: '触发金价', width: 110 },
  { key: 'targetText', label: '推送对象', minWidth: 190 },
  { key: 'channels', label: '推送方式', minWidth: 130 },
  { key: 'result', label: '结果', width: 90 },
  { key: 'failReason', label: '说明', minWidth: 160 },
]

const pagedTriggers = computed(() => {
  const start = (triggerPage.value - 1) * triggerPageSize.value
  return triggers.value.slice(start, start + triggerPageSize.value)
})

function changeTriggerPageSize(size) {
  triggerPageSize.value = Number(size) || 5
  triggerPage.value = 1
}

async function openTriggers(row) {
  triggerRuleId.value = row?.id || ''
  triggerRuleName.value = row?.name || ''
  triggerPage.value = 1
  const result = await mock.query('priceAlertTriggers', {
    page: 1,
    pageSize: 1000,
    sorter: { field: 'triggeredAt', order: 'desc' },
  })
  triggers.value = result.list.filter((item) => !triggerRuleId.value || item.ruleId === triggerRuleId.value)
  triggerVisible.value = true
}
</script>

<style scoped>
.chip-row { display: flex; flex-wrap: wrap; gap: 4px; }
.target-cell { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
.target-cell i { margin-right: 6px; color: var(--text-muted); font-style: normal; }
.cell-actions { gap: var(--space-sm); }
.target-block.is-disabled { opacity: 0.55; }
.form-error { padding: var(--space-sm) var(--space-md); border-left: 3px solid var(--color-danger); border-radius: var(--radius-sm); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-12); line-height: 1.7; }
.form-section { display: flex; flex-direction: column; gap: var(--space-sm); padding-top: var(--space-sm); border-top: 1px solid var(--border-light); }
.form-section-title { margin-bottom: 0; }
.cond-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-sm); }
.cond-check { flex: 0 0 120px; }
.cond-select { width: 150px; }
.cond-input { width: 130px; }
.cond-unit { color: var(--text-muted); font-size: var(--fs-12); }
.cond-time { width: 118px; display: inline-block; margin-right: var(--space-sm); }
.time-list { display: flex; flex-wrap: wrap; align-items: center; }
.target-block { padding: var(--space-sm) var(--space-md); border: 1px solid var(--border-light); border-radius: var(--radius-md); }
.target-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-md); }
@media (max-width: 900px) {
  .target-grid { grid-template-columns: 1fr; }
}
.check-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px var(--space-lg); margin-top: 6px; }
.group-label { flex: 0 0 72px; color: var(--text-muted); font-size: var(--fs-12); }
.input-unit { display: flex; align-items: center; gap: var(--space-sm); }
.input-unit .form-control { flex: 1; min-width: 0; }
.unit { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.time-range { display: flex; align-items: center; gap: var(--space-sm); }
.time-range input { flex: 1; min-width: 0; }
.time-range-sep { color: var(--text-muted); font-size: var(--fs-12); }
.trigger-rule-name { margin-bottom: var(--space-sm); color: var(--text-secondary); font-size: var(--fs-13); }
</style>