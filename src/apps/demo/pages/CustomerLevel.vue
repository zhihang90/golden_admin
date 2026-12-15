<template>
  <div class="customer-level-page">
    <section class="level-grid">
      <div v-for="panel in panels" :key="panel.group" class="card level-card">
        <div class="card-head level-head">
          <div class="head-left">
            <span class="quote-title">{{ panel.title }}</span>
            <span class="level-count">{{ panel.rows.length }} 个等级</span>
          </div>
          <div class="head-right">
            <ProSelect v-model="panel.status" class="form-control status-select">
              <option value="">全部状态</option>
              <option value="启用">启用</option>
              <option value="停用">停用</option>
            </ProSelect>
            <button class="btn btn-primary btn-sm" type="button" @click="openCreate(panel.group)">新增等级</button>
          </div>
        </div>

        <div class="level-table">
          <div class="level-row level-thead">
            <span>等级</span>
            <span>升级条件</span>
            <span class="num">额度（元）</span>
            <span>更新</span>
            <span class="num">操作</span>
          </div>
          <div v-for="row in visibleRows(panel)" :key="row.id" class="level-row">
            <div class="level-cell">
              <span class="level-code">{{ row.code }}</span>
              <div class="level-meta">
                <span class="level-name">{{ row.name }}</span>
                <span class="tag" :class="row.status === '启用' ? 'tag-success' : 'tag-gray'">{{ row.status }}</span>
              </div>
            </div>
            <span class="level-condition">{{ row.condition }}</span>
            <div class="limit-cell">
              <span><i>单笔</i>¥{{ money(row.singleLimit) }}</span>
              <span><i>单日</i>¥{{ money(row.dailyLimit) }}</span>
              <span><i>30天</i>¥{{ money(row.monthlyLimit) }}</span>
            </div>
            <div class="update-cell">
              <span>{{ shortDate(row.updatedAt) }}</span>
              <span>{{ row.updatedBy }}</span>
            </div>
            <div class="cell-actions">
              <button class="btn btn-text btn-sm" type="button" @click="openEdit(panel.group, row)">编辑</button>
            </div>
          </div>
          <p v-if="!visibleRows(panel).length" class="empty-tip">暂无符合条件的等级</p>
        </div>
      </div>
    </section>

    <p class="page-tip">个人与企业等级编号一一对应，可左右对照调整升级条件与额度；额度关系需满足「单笔 ≤ 单日 ≤ 近 30 天」。</p>

    <ProModal
      v-model:visible="editVisible"
      :title="modalTitle"
      width="640px"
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
            <label class="form-label"><span class="required">*</span>等级名称</label>
            <input v-model="editForm.name" class="form-control" maxlength="12" placeholder="如：钻石会员" :disabled="saving" />
          </div>
          <div class="form-item">
            <label class="form-label">等级编号</label>
            <input :value="isCreate ? `${previewCode}（保存后生效）` : editTarget?.code" class="form-control" readonly />
          </div>
        </div>
        <div v-if="isCreate" class="form-item">
          <label class="form-label">插入位置</label>
          <ProSelect v-model="editForm.position" class="form-control" :disabled="saving">
            <option v-for="option in positionOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </ProSelect>
          <p class="form-tip">插入后原有等级编号按新顺序重排，列表仍按编号升序展示。</p>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="required">*</span>升级条件</label>
          <input v-model="editForm.condition" class="form-control" :disabled="saving" />
          <p class="form-tip">展示在用户端等级列表的升级条件文案。</p>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>单笔额度（元）</label>
            <input v-model="editForm.singleLimit" type="number" min="0.01" step="0.01" class="form-control" :disabled="saving" />
          </div>
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>单日累计额度（元）</label>
            <input v-model="editForm.dailyLimit" type="number" min="0.01" step="0.01" class="form-control" :disabled="saving" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-item">
            <label class="form-label"><span class="required">*</span>近 30 天累计额度（元）</label>
            <input v-model="editForm.monthlyLimit" type="number" min="0.01" step="0.01" class="form-control" :disabled="saving" />
          </div>
          <div class="form-item">
            <label class="form-label">等级状态</label>
            <RadioGroup v-model="editForm.status" :options="['启用', '停用']" :disabled="saving" />
          </div>
        </div>
        <div class="form-item">
          <label class="form-label">变更说明</label>
          <textarea v-model="editForm.remark" class="form-control edit-remark" rows="3" placeholder="选填，将写入操作日志" :disabled="saving"></textarea>
        </div>
        <p v-if="editError" class="form-error">{{ editError }}</p>
      </div>
    </ProModal>
  </div>
</template>

<script setup>
/**
 * 客户等级：个人客户等级与企业客户等级左右并排，便于同页对照调整。
 * 两个分组共用一套等级编号规则（L1 ~ Ln），新增时按插入位置整组重排。
 */
import { computed, reactive, ref } from 'vue'
import ProModal from '../../../framework/components/ProModal.vue'
import RadioGroup from '../../../framework/components/RadioGroup.vue'
import { formatMoney } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { addTradeLog, mock } from '../mock.js'

const panels = reactive([
  { group: 'individual', title: '个人客户等级', status: '', rows: [] },
  { group: 'enterprise', title: '企业客户等级', status: '', rows: [] },
])

function money(value) {
  return formatMoney(value, { maxDigits: 0 })
}
function shortDate(value) {
  if (!value) return '-'
  const text = new Date(value)
  const pad = (num) => String(num).padStart(2, '0')
  return `${pad(text.getMonth() + 1)}-${pad(text.getDate())} ${pad(text.getHours())}:${pad(text.getMinutes())}`
}
function visibleRows(panel) {
  return panel.status ? panel.rows.filter((row) => row.status === panel.status) : panel.rows
}

async function loadGroup(panel) {
  const result = await mock.query('memberLevels', {
    page: 1,
    pageSize: 100,
    group: panel.group,
    sorter: { field: 'sort', order: 'asc' },
  })
  panel.rows = result.list
}
async function loadAll() {
  await Promise.all(panels.map((panel) => loadGroup(panel)))
}
loadAll()

/* ---------- 新增 / 编辑 ---------- */

const editVisible = ref(false)
const editGroup = ref('individual')
const editTarget = ref(null)
const positionRows = ref([])
const editForm = reactive({ name: '', condition: '', singleLimit: '', dailyLimit: '', monthlyLimit: '', status: '启用', position: 'end', remark: '' })
const editError = ref('')
const saving = ref(false)

const groupLabel = computed(() => (editGroup.value === 'enterprise' ? '企业客户等级' : '个人客户等级'))
const isCreate = computed(() => !editTarget.value)
const modalTitle = computed(() => (isCreate.value ? `新增${groupLabel.value}` : '编辑等级配置'))
const positionOptions = computed(() => [
  { label: '排在首位', value: 'top' },
  ...positionRows.value.map((row) => ({ label: `排在 ${row.code} ${row.name} 之后`, value: row.code })),
  { label: '追加到末位', value: 'end' },
])
const previewCode = computed(() => {
  if (!isCreate.value) return editTarget.value?.code || ''
  return `L${insertIndex(positionRows.value) + 1}`
})

function insertIndex(rows) {
  const position = editForm.position
  if (position === 'top') return 0
  if (!position || position === 'end') return rows.length
  const index = rows.findIndex((row) => row.code === position)
  return index === -1 ? rows.length : index + 1
}
function rowsOfPanel(group) {
  return panels.find((panel) => panel.group === group)?.rows || []
}

async function openCreate(group) {
  editGroup.value = group
  editTarget.value = null
  positionRows.value = rowsOfPanel(group)
  Object.assign(editForm, { name: '', condition: '', singleLimit: '', dailyLimit: '', monthlyLimit: '', status: '启用', position: 'end', remark: '' })
  editError.value = ''
  editVisible.value = true
}

function openEdit(group, row) {
  editGroup.value = group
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
  if (!condition) {
    editError.value = '请填写升级条件'
    return
  }
  const limits = [
    ['单笔额度', singleLimit],
    ['单日累计额度', dailyLimit],
    ['近 30 天累计额度', monthlyLimit],
  ]
  const invalid = limits.find(([, value]) => !Number.isFinite(value) || value <= 0)
  if (invalid) {
    editError.value = `${invalid[0]}必须为大于 0 的数值`
    return
  }
  if (singleLimit > dailyLimit) {
    editError.value = `单笔额度（¥${money(singleLimit)}）不能大于单日累计额度（¥${money(dailyLimit)}）`
    return
  }
  if (dailyLimit > monthlyLimit) {
    editError.value = `单日累计额度（¥${money(dailyLimit)}）不能大于近 30 天累计额度（¥${money(monthlyLimit)}）`
    return
  }
  saving.value = true
  try {
    const rows = rowsOfPanel(editGroup.value)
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
      // 按所选位置插入后整组重排编号，保证编号连续且与列表顺序一致
      const ordered = [...rows]
      const index = insertIndex(ordered)
      const prefix = editGroup.value === 'enterprise' ? 'ENT' : 'IND'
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
          group: editGroup.value,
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
    await loadAll()
  } catch (error) {
    console.error('[CustomerLevel] 等级配置保存失败', error)
    editError.value = error.message || '等级配置保存失败，请重试'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.level-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--content-gutter); align-items: start; }
.level-card { padding: 0; }
.level-head { padding: var(--content-gutter); }
.head-left { display: flex; align-items: baseline; gap: var(--space-sm); }
.head-right { display: flex; align-items: center; gap: var(--space-sm); }
.level-count { color: var(--text-muted); font-size: var(--fs-12); }
.status-select { width: 104px; height: 30px; padding: 0 var(--space-sm); font-size: var(--fs-12); }
.level-table { border-top: 1px solid var(--border-light); }
.level-row { display: grid; grid-template-columns: 148px minmax(0, 1fr) 148px 118px 62px; align-items: center; gap: var(--space-sm); padding: 12px var(--content-gutter); border-bottom: 1px solid var(--border-light); font-size: var(--fs-13); }
.level-row:last-child { border-bottom: none; }
.level-thead { padding-top: var(--space-sm); padding-bottom: var(--space-sm); color: var(--text-muted); font-size: var(--fs-12); background: var(--bg-muted); }
.level-thead .num { text-align: left; }
.level-cell { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.level-code { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 24px; padding: 0 var(--space-xs); border-radius: var(--radius-full); background: var(--color-primary-soft); color: var(--color-primary); font-size: var(--fs-12); font-weight: 600; }
.level-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-width: 0; }
.level-name { color: var(--text-main); font-weight: 500; }
.level-condition { color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.6; }
.limit-cell { display: flex; flex-direction: column; gap: 2px; font-variant-numeric: tabular-nums; }
.limit-cell i { margin-right: 6px; color: var(--text-muted); font-style: normal; font-size: var(--fs-12); }
.limit-cell span { font-size: var(--fs-12); color: var(--text-main); font-weight: 500; }
.update-cell { display: flex; flex-direction: column; gap: 2px; color: var(--text-muted); font-size: var(--fs-12); }
.cell-actions { display: flex; justify-content: flex-end; }
.empty-tip { padding: 28px 0; color: var(--text-muted); font-size: var(--fs-12); text-align: center; }
.page-tip { margin-top: var(--space-md); color: var(--text-muted); font-size: var(--fs-12); }
.level-summary { display: flex; align-items: center; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.level-summary > div { display: flex; flex-direction: column; gap: var(--space-xs); }
.level-summary strong { color: var(--text-main); font-size: var(--fs-14); }
.level-summary span { color: var(--text-muted); font-size: var(--fs-12); }
.edit-remark { min-height: 84px; resize: vertical; }
.form-error { padding: var(--space-sm) var(--space-md); border-left: 3px solid var(--color-danger); border-radius: var(--radius-sm); background: var(--color-danger-soft); color: var(--color-danger); font-size: var(--fs-12); line-height: 1.7; }

@media (max-width: 1280px) {
  .level-grid { grid-template-columns: 1fr; }
  .level-row { grid-template-columns: 140px minmax(0, 1fr) 148px 110px 60px; }
}
</style>