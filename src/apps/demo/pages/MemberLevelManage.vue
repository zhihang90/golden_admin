<template>
  <div class="member-level-page">
    <ListPage
      ref="listRef"
      :title="pageTitle"
      :description="`查看并维护${groupLabel}的名称、额度与启停状态`"
      :fields="fields"
      :columns="columns"
      :request="request"
      :page-size="10"
      :primary-count="2"
      :column-setting="false"
      :empty-text="`暂无可维护的${groupLabel}等级`"
    >
      <template #actions>
        <button class="btn btn-primary" type="button" @click="openCreate">新增等级</button>
      </template>
      <template #cell-level="{ row }">
        <div class="level-cell">
          <span class="level-code">{{ row.code }}</span>
          <span class="level-name">{{ row.name }}</span>
        </div>
      </template>
      <template #cell-singleLimit="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
      <template #cell-dailyLimit="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
      <template #cell-monthlyLimit="{ value }"><strong class="amount">¥{{ money(value) }}</strong></template>
      <template #cell-status="{ value }"><StatusTag :status="value" /></template>
      <template #cell-updatedAt="{ value }">{{ formatDateTime(value) }}</template>
      <template #cell-actions="{ row }">
        <button class="btn btn-text" type="button" @click="openEdit(row)">编辑</button>
      </template>
    </ListPage>

    <ProModal
      v-model:visible="editVisible"
      :title="modalTitle"
      width="620px"
      :confirm-text="saving ? '保存中…' : '保存配置'"
      :confirm-loading="saving"
      @confirm="submitEdit"
    >
      <div class="form-stack">
        <div class="level-summary">
          <span class="level-code">{{ isCreate ? previewCode : editTarget?.code }}</span>
          <div>
            <strong>{{ isCreate ? `${groupLabel} · 新增等级` : `${groupLabel} · ${editTarget?.name}` }}</strong>
            <span>{{ isCreate ? '插入后组内等级按顺序重排为 L1 ~ Ln' : '等级编号由系统生成，不可修改' }}</span>
          </div>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label" for="level-name"><span class="required">*</span>等级名称</label>
            <input id="level-name" v-model="editForm.name" class="form-control" maxlength="12" placeholder="如：钻石会员" :disabled="saving" />
          </div>
          <div class="form-item">
            <label class="form-label" for="level-code">等级编号</label>
            <input id="level-code" :value="isCreate ? `${previewCode}（保存后生效）` : editTarget?.code" class="form-control" readonly aria-readonly="true" />
          </div>
        </div>
        <div v-if="isCreate" class="form-item">
          <label class="form-label" for="level-position">插入位置</label>
          <select id="level-position" v-model="editForm.position" class="form-control" :disabled="saving">
            <option v-for="option in positionOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
          <p class="form-tip">插入后原有等级编号按新顺序重排，列表仍按编号升序展示。</p>
        </div>
        <div class="form-item">
          <label class="form-label" for="level-condition"><span class="required">*</span>升级条件</label>
          <input id="level-condition" v-model="editForm.condition" class="form-control" :disabled="saving" />
          <p class="form-tip">展示在用户端等级列表的升级条件文案。</p>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label" for="level-single-limit"><span class="required">*</span>单笔额度（元）</label>
            <input id="level-single-limit" v-model="editForm.singleLimit" type="number" min="0.01" step="0.01" class="form-control" :disabled="saving" />
          </div>
          <div class="form-item">
            <label class="form-label" for="level-daily-limit"><span class="required">*</span>单日累计额度（元）</label>
            <input id="level-daily-limit" v-model="editForm.dailyLimit" type="number" min="0.01" step="0.01" class="form-control" :disabled="saving" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label" for="level-monthly-limit"><span class="required">*</span>月度累计额度（元，近 30 天）</label>
            <input id="level-monthly-limit" v-model="editForm.monthlyLimit" type="number" min="0.01" step="0.01" class="form-control" :disabled="saving" />
          </div>
          <div class="form-item">
            <label class="form-label" for="level-status">状态</label>
            <select id="level-status" v-model="editForm.status" class="form-control" :disabled="saving">
              <option value="启用">启用</option>
              <option value="停用">停用</option>
            </select>
          </div>
        </div>
        <div class="form-item">
          <label class="form-label" for="level-remark">变更说明</label>
          <textarea id="level-remark" v-model="editForm.remark" class="form-control edit-remark" rows="3" placeholder="选填，将写入操作日志" :disabled="saving"></textarea>
        </div>
        <p v-if="editError" class="fs-12 text-red">{{ editError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
/**
 * 用户等级管理：个人 / 企业两组共用本页，按路由区分分组。
 * 等级划分与命名对齐用户端「会员等级」页，管理端只维护升级条件、单日额度与启停状态。
 */
import { computed, onActivated, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import { formatMoney } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { addTradeLog, mock, paginateRows } from '../mock.js'

const route = useRoute()
const listRef = ref(null)
const isEnterprise = computed(() => route.path.includes('member-level-enterprise'))
const groupKey = computed(() => (isEnterprise.value ? 'enterprise' : 'individual'))
const groupLabel = computed(() => (isEnterprise.value ? '企业用户等级' : '个人用户等级'))
const pageTitle = computed(() => groupLabel.value)

const fields = [
  { key: 'status', label: '状态', type: 'select', options: [
    { label: '启用', value: '启用' },
    { label: '停用', value: '停用' },
  ] },
]
const columns = [
  { key: 'level', label: '等级', width: 180 },
  { key: 'condition', label: '升级条件', minWidth: 220 },
  { key: 'singleLimit', label: '单笔额度（元）', width: 150, align: 'right' },
  { key: 'dailyLimit', label: '单日累计额度（元）', width: 170, align: 'right' },
  { key: 'monthlyLimit', label: '月度累计额度（元）', width: 170, align: 'right' },
  { key: 'status', label: '状态', width: 90 },
  { key: 'updatedAt', label: '更新时间', width: 150 },
  { key: 'updatedBy', label: '更新人', width: 120 },
  { key: 'actions', label: '操作', width: 110, align: 'right' },
]

function money(value) {
  return formatMoney(value, { maxDigits: 0 })
}

async function request(params) {
  const { page = 1, pageSize = 10, status = '' } = params
  const result = await mock.query('memberLevels', {
    page: 1,
    pageSize: 100,
    group: groupKey.value,
    sorter: { field: 'sort', order: 'asc' },
  })
  const rows = status ? result.list.filter((row) => row.status === status) : result.list
  return paginateRows(rows, page, pageSize)
}

const editVisible = ref(false)
const editTarget = ref(null)
const positionRows = ref([])
const editForm = reactive({ name: '', condition: '', singleLimit: '', dailyLimit: '', monthlyLimit: '', status: '启用', position: 'end', remark: '' })
const editError = ref('')
const saving = ref(false)
const isCreate = computed(() => !editTarget.value)
const modalTitle = computed(() => (isCreate.value ? `新增${groupLabel.value}` : '编辑等级配置'))
const positionOptions = computed(() => [
  { label: '排在首位', value: 'top' },
  ...positionRows.value.map((row) => ({ label: `排在 ${row.code} ${row.name} 之后`, value: row.code })),
  { label: '追加到末位', value: 'end' },
])
/** 插入位置对应的预览编号（保存时按同一规则重排） */
const previewCode = computed(() => {
  if (!isCreate.value) return editTarget.value?.code || ''
  const rows = positionRows.value
  const index = insertIndex(rows)
  return `L${index + 1}`
})

function insertIndex(rows) {
  const position = editForm.position
  if (position === 'top') return 0
  if (!position || position === 'end') return rows.length
  const index = rows.findIndex((row) => row.code === position)
  return index === -1 ? rows.length : index + 1
}

async function groupLevels() {
  const result = await mock.query('memberLevels', {
    page: 1,
    pageSize: 100,
    group: groupKey.value,
    sorter: { field: 'sort', order: 'asc' },
  })
  return result.list
}

async function openCreate() {
  try {
    positionRows.value = await groupLevels()
    editTarget.value = null
    Object.assign(editForm, { name: '', condition: '', singleLimit: '', dailyLimit: '', monthlyLimit: '', status: '启用', position: 'end', remark: '' })
    editError.value = ''
    editVisible.value = true
  } catch (error) {
    console.error('[MemberLevelManage] 新增等级初始化失败', error)
    showToast('新增等级初始化失败，请重试')
  }
}

function openEdit(row) {
  editTarget.value = row
  Object.assign(editForm, {
    name: row.name,
    condition: row.condition,
    singleLimit: row.singleLimit,
    dailyLimit: row.dailyLimit,
    monthlyLimit: row.monthlyLimit,
    status: row.status,
    remark: '',
  })
  editError.value = ''
  editVisible.value = true
}

function summary(level) {
  return `名称：${level.name}；升级条件：${level.condition}；单笔 ¥${money(level.singleLimit)}；单日 ¥${money(level.dailyLimit)}；近 30 天 ¥${money(level.monthlyLimit)}；状态：${level.status}`
}

async function submitEdit() {
  editError.value = ''
  const name = editForm.name.trim()
  const condition = editForm.condition.trim()
  const singleLimit = Number(editForm.singleLimit)
  const dailyLimit = Number(editForm.dailyLimit)
  const monthlyLimit = Number(editForm.monthlyLimit)
  if (!name) {
    editError.value = '请填写等级名称'
    return
  }
  if (name.length > 12) {
    editError.value = '等级名称最多 12 个字符'
    return
  }
  if (!condition) {
    editError.value = '请填写升级条件'
    return
  }
  const limits = [
    ['单笔额度', singleLimit],
    ['单日累计额度', dailyLimit],
    ['月度累计额度', monthlyLimit],
  ]
  const invalid = limits.find(([, value]) => !Number.isFinite(value) || value <= 0)
  if (invalid) {
    editError.value = `${invalid[0]}必须为大于 0 的数值`
    return
  }
  // 额度关系：单笔 ≤ 单日 ≤ 月度
  if (singleLimit > dailyLimit) {
    editError.value = `单笔额度（¥${money(singleLimit)}）不能大于单日累计额度（¥${money(dailyLimit)}）`
    return
  }
  if (dailyLimit > monthlyLimit) {
    editError.value = `单日累计额度（¥${money(dailyLimit)}）不能大于月度累计额度（¥${money(monthlyLimit)}）`
    return
  }
  saving.value = true
  try {
    const rows = await groupLevels()
    const duplicated = rows.find((row) => row.name === name && row.id !== editTarget.value?.id)
    if (duplicated) {
      editError.value = '当前分组已存在同名等级'
      return
    }
    const next = {
      name,
      condition,
      singleLimit,
      dailyLimit,
      monthlyLimit,
      status: editForm.status,
      updatedAt: new Date().toISOString(),
      updatedBy: '系统管理员',
    }
    if (isCreate.value) {
      // 按所选位置插入后，对整组重新编号（L1 ~ Ln），保证编号连续且列表顺序一致
      const ordered = [...rows]
      const index = insertIndex(ordered)
      const prefix = groupKey.value === 'enterprise' ? 'ENT' : 'IND'
      const newId = `${prefix}-${Date.now()}`
      ordered.splice(index, 0, { ...next, id: newId, isNew: true })
      const renumbered = ordered.map((row, i) => ({ ...row, code: `L${i + 1}`, sort: i + 1 }))
      const created = renumbered.find((row) => row.id === newId)
      await Promise.all([
        ...renumbered
          .filter((row) => !row.isNew)
          .map((row) => mock.update('memberLevels', row.id, { code: row.code, sort: row.sort })),
        mock.create('memberLevels', {
          id: newId,
          group: groupKey.value,
          code: created.code,
          sort: created.sort,
          threshold: 0,
          name: created.name,
          condition: created.condition,
          singleLimit: created.singleLimit,
          dailyLimit: created.dailyLimit,
          monthlyLimit: created.monthlyLimit,
          status: created.status,
          updatedAt: created.updatedAt,
          updatedBy: created.updatedBy,
        }),
      ])
      await addTradeLog({
        bizType: '会员等级',
        bizId: newId,
        action: `新增${groupLabel.value}`,
        beforeStatus: '',
        afterStatus: summary({ ...next, name, code: created.code }),
        reason: editForm.remark.trim() || `新增${groupLabel.value}「${name}」，插入为 ${created.code}`,
      })
      showToast(`已新增${groupLabel.value}「${name}」，当前编号 ${created.code}`)
    } else {
      const before = editTarget.value
      await mock.update('memberLevels', before.id, next)
      await addTradeLog({
        bizType: '会员等级',
        bizId: before.id,
        action: `编辑${groupLabel.value}配置`,
        beforeStatus: summary(before),
        afterStatus: summary({ ...before, ...next }),
        reason: editForm.remark.trim() || `调整${groupLabel.value}名称、额度与状态`,
      })
      showToast(`${groupLabel.value}配置已保存`)
    }
    editVisible.value = false
    await listRef.value?.refresh()
  } catch (error) {
    console.error('[MemberLevelManage] 等级配置保存失败', error)
    editError.value = error.message || '等级配置保存失败，请重试'
  } finally {
    saving.value = false
  }
}

// 两组等级共用一个组件，切换路由时分组变化需重新拉取
watch(groupKey, () => {
  listRef.value?.search({})
})
let firstActivation = true
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  listRef.value?.refresh()
})
</script>

<style scoped>
.level-cell { display: flex; align-items: center; gap: var(--space-sm); }
.level-code { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 24px; padding: 0 var(--space-xs); border-radius: var(--radius-full); background: var(--color-primary-soft); color: var(--color-primary); font-size: var(--fs-12); font-weight: 600; }
.level-name { color: var(--text-main); font-weight: 500; }
.amount { font-variant-numeric: tabular-nums; }
.level-summary { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.level-summary > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.level-summary strong { color: var(--text-main); font-size: var(--fs-14); }
.level-summary span { color: var(--text-muted); font-size: var(--fs-12); }
.edit-remark { min-height: 84px; resize: vertical; }
</style>
