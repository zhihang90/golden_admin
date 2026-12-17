import { computed, reactive } from 'vue'
import { mock, summarizeProduct } from './mock.js'
import { useAuth } from '../../framework/permission/auth.js'
import { loadSiteMessages } from './site-message-store.js'

/**
 * 轻量审批数据层。
 * 审批单承载状态机、变更快照与审批链；站内消息只负责触达，不保存审批状态。
 * 业务场景通过 APPROVAL_TYPES 注册：审批链 + 通过后写回函数（WRITERS）。
 */

export const APPROVAL_STATUS = {
  DRAFT: '草稿',
  PENDING: '待审批',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  WITHDRAWN: '已撤回',
}

export const APPROVAL_TYPES = {
  'product-upsert': {
    code: 'product-upsert',
    name: '商品新建/编辑上架',
    bizType: 'product',
    chain: [{ key: 'risk', name: '风控内容审核', role: 'risk', roleLabel: '风控' }],
  },
}

export const APPROVAL_ACTION_LABELS = {
  create: '新建',
  edit: '编辑',
  shelf: '上架',
}

export const ROLE_LABELS = {
  super_admin: '超级管理员',
  operations: '运营',
  finance: '财务',
  risk: '风控',
  management: '管理层',
  service: '客服专员',
  store: '门店业务员',
  warehouse: '仓库专员',
}

export function roleLabel(role) {
  return ROLE_LABELS[role] || role || '-'
}

const state = reactive({
  rows: [],
  loaded: false,
  loading: false,
})
let loadPromise = null

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

function sortLatest(rows) {
  return [...rows].sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
}

function upsertLocal(row) {
  const index = state.rows.findIndex((item) => String(item.id) === String(row.id))
  if (index > -1) state.rows.splice(index, 1, clone(row))
  else state.rows.unshift(clone(row))
  state.rows = sortLatest(state.rows)
}

export function loadApprovals(force = false) {
  if (state.loaded && !force) return Promise.resolve(state.rows)
  if (loadPromise) return loadPromise
  state.loading = true
  loadPromise = mock.query('approvals', { page: 1, pageSize: 10000 })
    .then(({ list }) => {
      state.rows = sortLatest(list)
      state.loaded = true
      return state.rows
    })
    .finally(() => {
      state.loading = false
      loadPromise = null
    })
  return loadPromise
}

export function useApprovals() {
  return {
    rows: computed(() => state.rows),
    loading: computed(() => state.loading),
  }
}

export function currentNode(row) {
  return row?.chain?.[row.currentNode] || row?.chain?.[row.chain.length - 1] || null
}

/** 审批状态展示文案：待审批显示「待风控审核」这类具体节点文案 */
export function approvalStatusText(row) {
  if (!row) return ''
  if (row.status === APPROVAL_STATUS.PENDING) {
    const node = currentNode(row)
    return node ? `待${node.roleLabel}审核` : '待审核'
  }
  return row.status
}

export function approvalStatusClass(row) {
  if (!row) return 'tag-gray'
  if (row.status === APPROVAL_STATUS.PENDING) return 'tag-warning'
  if (row.status === APPROVAL_STATUS.APPROVED) return 'tag-success'
  if (row.status === APPROVAL_STATUS.REJECTED) return 'tag-danger'
  return 'tag-gray'
}

/** 同一业务对象同一时间只允许一张待审批单 */
export function pendingApprovalForProduct(productId) {
  return state.rows.find((row) => row.bizType === 'product' && String(row.bizId) === String(productId) && row.status === APPROVAL_STATUS.PENDING) || null
}

export function draftForProduct(productId) {
  const { state: authState } = useAuth()
  const role = authState.role
  const drafts = state.rows.filter((row) => row.bizType === 'product'
    && String(row.bizId) === String(productId)
    && row.status === APPROVAL_STATUS.DRAFT
    && (row.submitterRole === role || role === 'super_admin'))
  return sortLatest(drafts)[0] || null
}

export function approvalById(id) {
  return state.rows.find((row) => String(row.id) === String(id)) || null
}

/** 商品列表展示的审批状态：待审核 > 草稿 > 已驳回 */
export function productApprovalState(productId) {
  const { state: authState } = useAuth()
  const role = authState.role
  const records = state.rows.filter((row) => row.bizType === 'product' && String(row.bizId) === String(productId))
  if (!records.length) return null
  const latest = sortLatest(records)[0]
  if (latest.status === APPROVAL_STATUS.PENDING) {
    return { key: 'pending', label: approvalStatusText(latest), className: 'tag-warning', approval: latest }
  }
  const visible = role === 'super_admin' || latest.submitterRole === role
  if (visible && latest.status === APPROVAL_STATUS.DRAFT) {
    return { key: 'draft', label: '草稿', className: 'tag-gray', approval: latest }
  }
  if (visible && latest.status === APPROVAL_STATUS.REJECTED) {
    return { key: 'rejected', label: '已驳回', className: 'tag-danger', approval: latest }
  }
  return null
}

function nextApprovalId() {
  const now = new Date()
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  let seq = state.rows.length + 1
  let id = `AP${date}${String(seq).padStart(3, '0')}`
  while (state.rows.some((row) => String(row.id) === id)) {
    seq += 1
    id = `AP${date}${String(seq).padStart(3, '0')}`
  }
  return id
}

function nextVersion(bizId) {
  const versions = state.rows
    .filter((row) => row.bizType === 'product' && String(row.bizId) === String(bizId))
    .map((row) => Number(row.version || 1))
  return versions.length ? Math.max(...versions) + 1 : 1
}

function buildChain(type) {
  return (type.chain || []).map((node) => ({
    ...node,
    status: '待处理',
    handlerRole: '',
    handlerName: '',
    handledAt: '',
    opinion: '',
  }))
}

function productSnapshot(product, variants) {
  const record = clone(product)
  delete record.variants
  return { product: record, variants: clone(variants || []) }
}

/* ---------- 站内消息触达 ---------- */

function messageId() {
  return `SM${Date.now()}${Math.floor(Math.random() * 900 + 100)}`
}

async function createSiteMessage({ title, content, source, targetRoles, approvalId, tab, relatedLabel }) {
  const now = new Date().toISOString()
  await mock.create('siteMessages', {
    id: messageId(),
    type: '业务待办',
    category: 'todo',
    title,
    content,
    source,
    targetRoles,
    relatedPage: 'approval-center',
    relatedLabel,
    relatedQuery: { tab, approvalId },
    status: '未读',
    createdAt: now,
    readAt: '',
  })
  loadSiteMessages(true).catch(() => {})
}

async function notifySubmitted(row) {
  const node = currentNode(row)
  const actionText = APPROVAL_ACTION_LABELS[row.action] || '变更'
  await createSiteMessage({
    title: `商品审批待审核：${row.bizName}`,
    content: `${row.submitterName}提交了商品「${row.bizName}」的${actionText}申请（审批单号 ${row.id}），请核对变更内容并完成${node?.name || '审核'}。`,
    source: '审批中心 · 商品审批',
    targetRoles: [node?.roleLabel || '风控'],
    approvalId: row.id,
    tab: 'pending',
    relatedLabel: '去审批',
  })
}

async function notifyResult(row, result, opinion) {
  const reason = opinion ? `审核意见：${opinion}` : ''
  if (result === 'approved') {
    await createSiteMessage({
      title: `商品审批已通过：${row.bizName}`,
      content: `您提交的商品「${row.bizName}」审批已通过，变更已正式生效。${reason}`,
      source: '审批中心 · 商品审批',
      targetRoles: [roleLabel(row.submitterRole)],
      approvalId: row.id,
      tab: 'mine',
      relatedLabel: '查看审批单',
    })
    return
  }
  await createSiteMessage({
    title: `商品审批被驳回：${row.bizName}`,
    content: `您提交的商品「${row.bizName}」审批被驳回。${reason} 请修改后重新提交。`,
    source: '审批中心 · 商品审批',
    targetRoles: [roleLabel(row.submitterRole)],
    approvalId: row.id,
    tab: 'mine',
    relatedLabel: '查看并修改',
  })
}

/* ---------- 提交、草稿、撤回 ---------- */

export async function saveProductDraft({ action = 'create', product, variants, before = null }) {
  await loadApprovals()
  const { state: authState } = useAuth()
  const now = new Date().toISOString()
  const existingDraft = draftForProduct(product.id)
  const snapshot = {
    before: before ? productSnapshot(before.product, before.variants) : null,
    after: productSnapshot(product, variants),
  }
  const payload = {
    type: 'product-upsert',
    typeName: APPROVAL_TYPES['product-upsert'].name,
    action,
    bizType: 'product',
    bizId: product.id,
    bizName: product.name,
    submitterRole: existingDraft?.submitterRole || authState.role,
    submitterName: authState.user.name,
    submitterDept: authState.user.department,
    status: APPROVAL_STATUS.DRAFT,
    submittedAt: '',
    snapshot,
    updatedAt: now,
  }
  let row
  if (existingDraft) {
    row = await mock.update('approvals', existingDraft.id, payload)
  } else {
    row = await mock.create('approvals', {
      id: nextApprovalId(),
      version: nextVersion(product.id),
      currentNode: 0,
      chain: buildChain(APPROVAL_TYPES['product-upsert']),
      lastOpinion: '',
      ...payload,
    })
  }
  upsertLocal(row)
  return row
}

export async function submitProductApproval({ action = 'create', product, variants, before = null }) {
  await loadApprovals()
  const { state: authState } = useAuth()
  const now = new Date().toISOString()
  const existingDraft = draftForProduct(product.id)
  const type = APPROVAL_TYPES['product-upsert']
  const snapshot = {
    before: before ? productSnapshot(before.product, before.variants) : null,
    after: productSnapshot(product, variants),
  }
  const payload = {
    type: type.code,
    typeName: type.name,
    action,
    bizType: 'product',
    bizId: product.id,
    bizName: product.name,
    submitterRole: authState.role,
    submitterName: authState.user.name,
    submitterDept: authState.user.department,
    status: APPROVAL_STATUS.PENDING,
    submittedAt: now,
    chain: buildChain(type),
    currentNode: 0,
    lastOpinion: '',
    snapshot,
    updatedAt: now,
  }
  let row
  if (existingDraft) {
    row = await mock.update('approvals', existingDraft.id, { ...payload, version: existingDraft.version || 1 })
  } else {
    row = await mock.create('approvals', { id: nextApprovalId(), version: nextVersion(product.id), ...payload })
  }
  upsertLocal(row)
  await notifySubmitted(row)
  return row
}

export async function withdrawApproval(id) {
  await loadApprovals()
  const { state: authState } = useAuth()
  const row = approvalById(id)
  if (!row || row.status !== APPROVAL_STATUS.PENDING) throw new Error('当前审批单不可撤回')
  if (authState.role !== 'super_admin' && row.submitterRole !== authState.role) {
    throw new Error('只能撤回本人提交的审批单')
  }
  const updated = await mock.update('approvals', id, {
    status: APPROVAL_STATUS.WITHDRAWN,
    updatedAt: new Date().toISOString(),
  })
  upsertLocal(updated)
  return updated
}

/* ---------- 审批通过 / 驳回 ---------- */

export async function approveApproval(id, { opinion = '' } = {}) {
  await loadApprovals()
  const { state: authState } = useAuth()
  const row = approvalById(id)
  if (!row || row.status !== APPROVAL_STATUS.PENDING) throw new Error('审批单状态已变化，请刷新后重试')
  const node = currentNode(row)
  if (authState.role !== 'super_admin' && node?.role !== authState.role) {
    throw new Error('当前角色不是该节点的审批人')
  }
  const now = new Date().toISOString()
  const nextChain = row.chain.map((item, index) => (index === row.currentNode
    ? { ...item, status: '已通过', handlerRole: authState.role, handlerName: authState.user.name, handledAt: now, opinion: String(opinion || '').trim() }
    : item))
  const hasNext = row.currentNode < row.chain.length - 1
  if (hasNext) {
    const updated = await mock.update('approvals', id, {
      chain: nextChain,
      currentNode: row.currentNode + 1,
      updatedAt: now,
    })
    upsertLocal(updated)
    const nextNode = currentNode(updated)
    await createSiteMessage({
      title: `商品审批待审核：${row.bizName}`,
      content: `商品「${row.bizName}」已通过上一节点审核，请完成${nextNode?.name || '下一节点审核'}。`,
      source: '审批中心 · 商品审批',
      targetRoles: [nextNode?.roleLabel || '风控'],
      approvalId: updated.id,
      tab: 'pending',
      relatedLabel: '去审批',
    })
    return updated
  }
  const finished = { ...row, chain: nextChain, status: APPROVAL_STATUS.APPROVED }
  const writer = WRITERS[row.type]
  if (writer) await writer(finished)
  const updated = await mock.update('approvals', id, {
    chain: nextChain,
    status: APPROVAL_STATUS.APPROVED,
    lastOpinion: String(opinion || '').trim(),
    updatedAt: now,
  })
  upsertLocal(updated)
  await notifyResult(updated, 'approved', String(opinion || '').trim())
  return updated
}

export async function rejectApproval(id, { opinion = '' } = {}) {
  await loadApprovals()
  const { state: authState } = useAuth()
  const reason = String(opinion || '').trim()
  if (!reason) throw new Error('请填写驳回原因')
  const row = approvalById(id)
  if (!row || row.status !== APPROVAL_STATUS.PENDING) throw new Error('审批单状态已变化，请刷新后重试')
  const node = currentNode(row)
  if (authState.role !== 'super_admin' && node?.role !== authState.role) {
    throw new Error('当前角色不是该节点的审批人')
  }
  const now = new Date().toISOString()
  const nextChain = row.chain.map((item, index) => (index === row.currentNode
    ? { ...item, status: '已驳回', handlerRole: authState.role, handlerName: authState.user.name, handledAt: now, opinion: reason }
    : item))
  const updated = await mock.update('approvals', id, {
    chain: nextChain,
    status: APPROVAL_STATUS.REJECTED,
    lastOpinion: reason,
    updatedAt: now,
  })
  upsertLocal(updated)
  await notifyResult(updated, 'rejected', reason)
  return updated
}

/* ---------- 通过后写回正式数据 ---------- */

async function applyProductSnapshot(approval) {
  const after = approval.snapshot?.after
  if (!after?.product || !after?.variants) throw new Error('审批快照缺失，无法写回')
  const now = new Date().toISOString()
  const productData = after.product
  const variants = after.variants.map((item) => ({ ...item }))
  const oldProduct = await mock.get('products', productData.id).catch(() => null)
  const oldVariants = oldProduct?.variants || []
  const summary = summarizeProduct(
    {
      ...productData,
      sold: oldProduct?.sold || productData.sold || 0,
      createdAt: oldProduct?.createdAt || productData.createdAt || now,
      updatedAt: now,
    },
    variants,
  )
  if (oldProduct) await mock.update('products', productData.id, summary)
  else await mock.create('products', summary)

  const existing = await mock.query('productVariants', { productId: productData.id, page: 1, pageSize: 1000 })
  const nextIds = variants.map((item) => item.id)
  await Promise.all(variants.map((variant) => {
    const data = {
      ...variant,
      productId: productData.id,
      productName: productData.name,
      category: productData.category,
      updatedAt: now,
    }
    return existing.list.some((item) => item.id === variant.id)
      ? mock.update('productVariants', variant.id, data)
      : mock.create('productVariants', data)
  }))
  await Promise.all(existing.list.filter((item) => !nextIds.includes(item.id)).map((item) => mock.remove('productVariants', item.id)))

  const priceChanges = variants.filter((variant) => {
    const previous = oldVariants.find((item) => item.id === variant.id)
    return previous && (Number(previous.price) !== Number(variant.price) || previous.ruleId !== variant.ruleId)
  })
 await Promise.all(priceChanges.map((variant, index) => {
    const previous = oldVariants.find((item) => item.id === variant.id)
    return mock.create('priceRecords', {
      id: `PRC${Date.now()}${variant.grams}${index}`,
      productId: productData.id,
      productName: productData.name,
      variantLabel: variant.label,
      pricingMethod: '销售定价规则',
      oldPrice: previous.price,
      newPrice: variant.price,
      reason: '商品审批通过后生效',
      operator: approval.chain?.[approval.currentNode]?.handlerName || '风控专员',
      createdAt: now,
    })
  }))
}

const WRITERS = {
  'product-upsert': applyProductSnapshot,
}
