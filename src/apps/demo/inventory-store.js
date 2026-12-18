import { mock, PRODUCT_CATEGORY_NAMES } from './mock.js'
import { useAuth } from '../../framework/permission/auth.js'

/**
 * 商品进销存数据层：批次库存 / 出入库单 / 盘点单 / 库存流水。
 * 仓库按仓库档案归属，未指定仓库的批次与期初入库归入默认仓；
 * 计价默认 FIFO 先进先出，支持指定批次出库（个别计价）。
 */

/** 默认仓：未指定仓库时的落库仓 */
export const WAREHOUSE_NAME = '安盛华深圳仓'

/** 入库可选仓库：仅启用状态仓库，默认仓置顶 */
export async function loadWarehouseOptions() {
  const result = await mock.query('warehouses', { page: 1, pageSize: 1000 })
  return result.list
    .filter((item) => item.status === '启用')
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || String(a.code).localeCompare(String(b.code)))
    .map((item) => ({ label: item.name, value: item.name }))
}

export const DOC_TYPE_META = {
  inbound: { label: '入库单', typeName: '入库单审批', prefix: 'RK' },
  outbound: { label: '出库单', typeName: '出库单审批', prefix: 'CK' },
  stocktake: { label: '盘点单', typeName: '盘点单审批', prefix: 'PD' },
}

/** 入库类型全集：黄金业务不允许退货，无退货入库；成品入库 / 金料入库按采购对象区分，期初入库为历史库存建账 */
export const INBOUND_TYPES = ['成品入库', '金料入库', '期初入库']

/** 采购类入库：需要供应商与采购日期 / 采购单号；期初入库为历史建账，不填这些字段 */
export const PURCHASE_INBOUND_TYPES = ['成品入库', '金料入库']

export function isPurchaseInbound(subType) {
  return PURCHASE_INBOUND_TYPES.includes(subType)
}

/** 出库类型全集：销售出库由订单自动触发，人工出库 / 损耗出库由仓库手动发起 */
export const OUTBOUND_TYPES = ['销售出库', '人工出库', '损耗出库']

/** 手动出库入口允许的子类型（出库管理页面的"新建出库单"下拉只能出这两个） */
export const MANUAL_OUTBOUND_TYPES = ['人工出库', '损耗出库']

/** 系统自动生成的出库子类型：销售出库由销售订单发货时触发，用户不可手动创建 */
export const SYSTEM_OUTBOUND_TYPES = ['销售出库']

export function roundMoney(value) {
  return Math.round(Number(value || 0) * 100) / 100
}

export function roundGram(value) {
  return Math.round(Number(value || 0) * 1000) / 1000
}

function dateStamp(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}${m}${d}`
}

export function nextDocNo(prefix, existingIds = []) {
  const head = `${prefix}${dateStamp()}`
  let seq = existingIds.filter((id) => String(id).startsWith(head)).length + 1
  let no = `${head}${String(seq).padStart(3, '0')}`
  while (existingIds.includes(no)) {
    seq += 1
    no = `${head}${String(seq).padStart(3, '0')}`
  }
  return no
}

export function nextBatchNo(existingIds = []) {
  const head = 'B'
  let max = 0
  existingIds.forEach((id) => {
    const match = String(id).match(/^B(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  })
  return `${head}${String(max + 1).padStart(8, '0')}`
}

export async function loadBatches() {
  const result = await mock.query('inventoryBatches', { page: 1, pageSize: 10000 })
  return result.list
}

/** 按商品聚合批次库存与成本 */
export function aggregateBatches(batches = []) {
  const map = {}
  batches.forEach((batch) => {
    const key = batch.productId
    const entry = map[key] || {
      pieces: 0, grams: 0, lockedPieces: 0, lockedGrams: 0, availablePieces: 0, availableGrams: 0,
      totalCost: 0, unitCost: 0, batchCount: 0,
    }
    const pieces = Number(batch.remainingPieces || 0)
    const grams = Number(batch.remainingGrams || 0)
    const lockedPieces = Math.min(Number(batch.lockedPieces || 0), pieces)
    const lockedGrams = roundGram(lockedPieces * Number(batch.grams || 0))
    entry.pieces += pieces
    entry.grams = roundGram(entry.grams + grams)
    entry.lockedPieces += lockedPieces
    entry.lockedGrams = roundGram(entry.lockedGrams + lockedGrams)
    entry.availablePieces += Math.max(0, pieces - lockedPieces)
    entry.availableGrams = roundGram(entry.availableGrams + Math.max(0, grams - lockedGrams))
    entry.totalCost = roundMoney(entry.totalCost + grams * Number(batch.unitCost || 0))
    entry.batchCount += 1
    map[key] = entry
  })
  Object.values(map).forEach((entry) => {
    entry.unitCost = entry.grams > 0 ? roundMoney(entry.totalCost / entry.grams) : 0
    entry.availableGrams = roundGram(entry.availableGrams)
    entry.lockedGrams = roundGram(entry.lockedGrams)
  })
  return map
}

export function batchStatus(batch) {
  const remaining = Number(batch.remainingPieces || 0)
  const locked = Number(batch.lockedPieces || 0)
  if (remaining <= 0) return '已售罄'
  if (locked > 0) return '部分锁定'
  return '在库'
}

/** 商品选择上下文：商品列表 + 聚合库存 + 各商品最近一次入库批次（供入库/出库/盘点商品选择器与成本预填使用） */
export async function loadProductPickerContext() {
  const [productRes, batches] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 10000 }),
    loadBatches(),
  ])
  const stockMap = aggregateBatches(batches)
  const latestBatch = {}
  batches.forEach((batch) => {
    const cur = latestBatch[batch.productId]
    if (!cur || String(batch.inDate) > String(cur.inDate)) latestBatch[batch.productId] = batch
  })
  return { products: productRes.list, batches, stockMap, latestBatch }
}

/** 商品按分类分组（供入库/出库/盘点分组下拉使用），保持分类与商品原有顺序 */
export function groupProductsByCategory(products) {
  const groups = []
  const index = {}
  products.forEach((product) => {
    const name = PRODUCT_CATEGORY_NAMES[product.category] || product.category
    if (!index[name]) {
      index[name] = { name, items: [] }
      groups.push(index[name])
    }
    index[name].items.push(product)
  })
  return groups
}

/** 商品选项副文案：编号 ｜ 当前库存 · 成本参照；分类信息由下拉的分组标题承载，不再重复 */
export function productOptionDesc({ product, stockEntry, latestBatch, stockLabel = '可用' }) {
  const entry = stockEntry || {}
  let stockText = '暂无在库'
  if (Number(entry.pieces || 0) > 0) {
    stockText = stockLabel === '在库'
      ? `在库 ${entry.pieces} 件 / ${entry.grams} g`
      : `${stockLabel} ${entry.availablePieces ?? entry.pieces} 件 / ${entry.availableGrams ?? entry.grams} g`
  }
  const costText = latestBatch?.unitCost ? `单位成本 ¥${roundMoney(latestBatch.unitCost)}/克` : '暂无入库记录'
  return `${product.id} ｜ ${stockText} · ${costText}`
}

/** FIFO 先进先出：按入库时间升序分配，返回分配明细与缺口 */
export function allocateFIFO(batches = [], productId, pieces) {
  const needPieces = Number(pieces || 0)
  const list = batches
    .filter((item) => item.productId === productId)
    .filter((item) => Number(item.remainingPieces) - Number(item.lockedPieces || 0) > 0)
    .sort((a, b) => String(a.inDate).localeCompare(String(b.inDate)) || String(a.id).localeCompare(String(b.id)))
  let need = needPieces
  const allocations = []
  for (const batch of list) {
    if (need <= 0) break
    const available = Number(batch.remainingPieces) - Number(batch.lockedPieces || 0)
    const take = Math.min(available, need)
    if (take <= 0) continue
    const grams = roundGram(take * Number(batch.grams || 0))
    allocations.push({
      batchId: batch.id,
      batchNo: batch.batchNo || batch.id,
      pieces: take,
      grams,
      unitCost: Number(batch.unitCost || 0),
      costAmount: roundMoney(grams * Number(batch.unitCost || 0)),
    })
    need -= take
  }
  return { allocations, shortfall: need }
}

async function createMovement(data) {
  const now = new Date().toISOString()
  const id = `MV${Date.now()}${String(Math.floor(Math.random() * 900 + 100))}`
  // 结存金额：该商品截至本笔流水的成本余额（历史各笔变动金额累加）
  const history = await mock.query('inventoryMovements', { page: 1, pageSize: 10000 })
  const priorAmount = history.list
    .filter((row) => row.productId === data.productId)
    .reduce((sum, row) => sum + Number(row.amount || 0), 0)
  return mock.create('inventoryMovements', {
    id,
    createdAt: data.createdAt || now,
    balanceAmount: roundMoney(priorAmount + Number(data.amount || 0)),
    ...data,
  })
}

/**
 * 创建库存单据（默认进入"待财务审核"，审批通过后由 applyInventoryDocument 写回库存）。
 * 销售出库（SYSTEM_OUTBOUND_TYPES）禁止通过手动入口创建，必须通过 systemOrigin=true 或
 * shipSalesOrder 内部调用；手动入口（MANUAL_OUTBOUND_TYPES）不受限。
 */
export async function createInventoryDoc({
  docType, subType, supplier = '', relatedOrderNo = '', remark = '', reason = '',
  items = [], attachments = [], purchaseDate = '', purchaseOrderNo = '', stocktakeType = '',
  warehouse = WAREHOUSE_NAME, allowSystem = false,
}) {
  if (docType === 'outbound') {
    if (SYSTEM_OUTBOUND_TYPES.includes(subType) && !allowSystem) {
      throw new Error(`${subType} 由销售订单自动触发，禁止手动创建`)
    }
    if (!OUTBOUND_TYPES.includes(subType)) {
      throw new Error(`不支持的出库子类型：${subType}`)
    }
  }
  const meta = DOC_TYPE_META[docType]
  const docsRes = await mock.query('inventoryDocs', { page: 1, pageSize: 10000 })
  const docNo = nextDocNo(meta.prefix, docsRes.list.map((item) => item.id))
  const batches = await loadBatches()
  const batchIds = batches.map((item) => item.id)
  const { state: authState } = useAuth()
  const now = new Date().toISOString()
  const normalizedItems = items.map((item) => {
    if (docType === 'inbound' || docType === 'stocktake') {
      if (!item.batchNo) item.batchNo = nextBatchNo(batchIds)
      batchIds.push(item.batchNo)
    }
    return { ...item }
  })
  return mock.create('inventoryDocs', {
    id: docNo,
    docNo,
    docType,
    typeName: meta.label,
    subType,
    supplier,
    relatedOrderNo,
    remark,
    reason,
    attachments,
    purchaseDate,
    purchaseOrderNo,
    stocktakeType,
    warehouse,
    items: normalizedItems,
    status: '待财务审核',
    createdByRole: authState.role,
    createdByName: authState.user.name,
    createdAt: now,
    auditedAt: '',
    auditedByName: '',
    auditOpinion: '',
  })
}

/** 已驳回单据修改后重新提交：沿用原单号，重置审核信息 */
export async function resubmitInventoryDoc(docId, payload) {
  const doc = await mock.get('inventoryDocs', docId)
  if (!doc || doc.status !== '已驳回') throw new Error('仅已驳回的单据可修改后重新提交')
  const now = new Date().toISOString()
  const items = (payload.items || []).map((item) => ({ ...item }))
  return mock.update('inventoryDocs', docId, {
    ...payload,
    items,
    status: '待财务审核',
    auditedAt: '',
    auditedByName: '',
    auditOpinion: '',
    resubmittedAt: now,
    ...(doc.resubmitCount ? { resubmitCount: doc.resubmitCount + 1 } : { resubmitCount: 1 }),
  })
}

/** 已驳回单据作废：仅关闭单据，不产生任何库存与流水变动 */
export async function voidInventoryDocument(docId, { operatorName = '' } = {}) {
  const doc = await mock.get('inventoryDocs', docId)
  if (!doc || doc.status !== '已驳回') throw new Error('仅已驳回的单据可作废')
  const now = new Date().toISOString()
  return mock.update('inventoryDocs', docId, {
    status: '已作废',
    voidedAt: now,
    voidedByName: operatorName,
  })
}

/* ---------- 审批通过后的库存写回 ---------- */

async function applyInbound(doc, ctx) {
  const batches = await loadBatches()
  const stockMap = aggregateBatches(batches)
  const productsRes = await mock.query('products', { page: 1, pageSize: 10000 })
  const productMap = Object.fromEntries(productsRes.list.map((item) => [item.id, item]))
  const items = []
  for (const raw of doc.items) {
    const item = { ...raw }
    const product = productMap[item.productId] || { id: item.productId, name: item.productName, grams: item.grams, category: item.category }
    const pieces = Number(item.pieces || 0)
    const gramsPerPiece = Number(product.grams || item.grams || 0)
    const totalGrams = roundGram(pieces * gramsPerPiece)
    const goldPrice = Number(item.goldPrice || 0)
    const craftFee = Number(item.craftFee || 0)
    const otherCost = Number(item.otherCost || 0)
    const totalCost = roundMoney(goldPrice * totalGrams + craftFee * totalGrams + otherCost)
    const unitCost = totalGrams > 0 ? roundMoney(totalCost / totalGrams) : 0
    const batchId = item.batchNo
    await mock.create('inventoryBatches', {
      id: batchId,
      batchNo: batchId,
      productId: product.id,
      productName: product.name,
      productCode: product.id,
      category: product.category,
      grams: gramsPerPiece,
      supplier: doc.supplier || '',
      sourceType: doc.subType,
      sourceDocNo: doc.id,
      warehouse: doc.warehouse || WAREHOUSE_NAME,
      inDate: ctx.now,
      initPieces: pieces,
      initGrams: totalGrams,
      remainingPieces: pieces,
      remainingGrams: totalGrams,
      lockedPieces: 0,
      lockedGrams: 0,
      unitCost,
      initCost: totalCost,
      costDetail: {
        goldPrice: Number(item.goldPrice || 0),
        craftFee: Number(item.craftFee || 0),
        otherCost: Number(item.otherCost || 0),
      },
    })
    const before = stockMap[product.id] || { pieces: 0, grams: 0 }
    const afterPieces = before.pieces + pieces
    const afterGrams = roundGram(before.grams + totalGrams)
    stockMap[product.id] = { ...before, pieces: afterPieces, grams: afterGrams }
    batches.push({ id: batchId, productId: product.id, grams: gramsPerPiece, inDate: ctx.now, remainingPieces: pieces, remainingGrams: totalGrams, lockedPieces: 0, unitCost })
    await createMovement({
      docNo: doc.id,
      docType: '入库单',
      movementType: doc.subType,
      productId: product.id,
      productName: product.name,
      productCode: product.id,
      grams: gramsPerPiece,
      batchId,
      batchNo: batchId,
      changePieces: pieces,
      changeGrams: totalGrams,
      beforePieces: before.pieces,
      beforeGrams: before.grams,
      afterPieces,
      afterGrams,
      unitCost,
      amount: totalCost,
      operator: ctx.auditorName,
      reason: doc.reason || `${doc.subType}审核通过`,
      warehouse: doc.warehouse || WAREHOUSE_NAME,
      createdAt: ctx.now,
    })
    Object.assign(item, { productName: product.name, productCode: product.id, grams: gramsPerPiece, totalGrams, totalCost, unitCost })
    items.push(item)
  }
  return { items }
}

async function applyOutbound(doc, ctx) {
  const batches = await loadBatches()
  const stockMap = aggregateBatches(batches)
  const items = []
  for (const raw of doc.items) {
    const item = { ...raw }
    const pieces = Number(item.pieces || 0)
    let allocations = []
    if (item.batchMode === '指定批次' && item.batchId) {
      const target = batches.find((batch) => batch.id === item.batchId)
      const available = target ? Number(target.remainingPieces) - Number(target.lockedPieces || 0) : 0
      if (!target || available < pieces) throw new Error(`${item.productName} 指定批次库存不足，无法出库`)
      const grams = roundGram(pieces * Number(target.grams || item.grams || 0))
      allocations = [{
        batchId: target.id,
        batchNo: target.batchNo || target.id,
        pieces,
        grams,
        unitCost: Number(target.unitCost || 0),
        costAmount: roundMoney(grams * Number(target.unitCost || 0)),
      }]
    } else {
      const result = allocateFIFO(batches, item.productId, pieces)
      if (result.shortfall > 0) throw new Error(`${item.productName} 可用库存不足，无法出库`)
      allocations = result.allocations
    }
    let totalCost = 0
    let totalGrams = 0
    for (const alloc of allocations) {
      const batch = batches.find((row) => row.id === alloc.batchId)
      batch.remainingPieces = Number(batch.remainingPieces) - alloc.pieces
      batch.remainingGrams = roundGram(Number(batch.remainingPieces) * Number(batch.grams || 0))
      await mock.update('inventoryBatches', batch.id, { remainingPieces: batch.remainingPieces, remainingGrams: batch.remainingGrams })
      const before = stockMap[item.productId] || { pieces: 0, grams: 0 }
      const afterPieces = before.pieces - alloc.pieces
      const afterGrams = roundGram(before.grams - alloc.grams)
      stockMap[item.productId] = { ...before, pieces: afterPieces, grams: afterGrams }
      totalCost = roundMoney(totalCost + alloc.costAmount)
      totalGrams = roundGram(totalGrams + alloc.grams)
      await createMovement({
        docNo: doc.id,
        docType: '出库单',
        movementType: doc.subType,
        productId: item.productId,
        productName: item.productName,
        productCode: item.productCode || item.productId,
        grams: Number(batch.grams || item.grams || 0),
        batchId: batch.id,
        batchNo: batch.batchNo || batch.id,
        changePieces: -alloc.pieces,
        changeGrams: -alloc.grams,
        beforePieces: before.pieces,
        beforeGrams: before.grams,
        afterPieces,
        afterGrams,
        unitCost: alloc.unitCost,
        amount: -alloc.costAmount,
        operator: ctx.auditorName,
        reason: doc.reason || `${doc.subType}审核通过`,
        warehouse: doc.warehouse || WAREHOUSE_NAME,
        createdAt: ctx.now,
      })
    }
    Object.assign(item, {
      allocations,
      totalGrams,
      totalCost,
      unitCost: totalGrams > 0 ? roundMoney(totalCost / totalGrams) : 0,
    })
    items.push(item)
  }
  return { items }
}

async function applyStocktake(doc, ctx) {
  const batches = await loadBatches()
  const stockMap = aggregateBatches(batches)
  const items = []
  for (const raw of doc.items) {
    const item = { ...raw }
    const diffPieces = Number(item.actualPieces || 0) - Number(item.bookPieces || 0)
    const gramsPerPiece = Number(item.grams || 0)
    const before = stockMap[item.productId] || { pieces: 0, grams: 0 }
    if (diffPieces > 0) {
      const totalGrams = roundGram(diffPieces * gramsPerPiece)
      const unitCost = Number(item.unitCost || 0)
      const totalCost = roundMoney(totalGrams * unitCost)
      const batchId = item.batchNo || nextBatchNo(batches.map((batch) => batch.id))
      await mock.create('inventoryBatches', {
        id: batchId,
        batchNo: batchId,
        productId: item.productId,
        productName: item.productName,
        productCode: item.productCode || item.productId,
        category: item.category,
        grams: gramsPerPiece,
        supplier: '',
        sourceType: '盘盈入库',
        sourceDocNo: doc.id,
        warehouse: doc.warehouse || WAREHOUSE_NAME,
        inDate: ctx.now,
        initPieces: diffPieces,
        initGrams: totalGrams,
        remainingPieces: diffPieces,
        remainingGrams: totalGrams,
        lockedPieces: 0,
        lockedGrams: 0,
        unitCost,
        initCost: totalCost,
      })
      const afterPieces = before.pieces + diffPieces
      const afterGrams = roundGram(before.grams + totalGrams)
      stockMap[item.productId] = { ...before, pieces: afterPieces, grams: afterGrams }
      await createMovement({
        docNo: doc.id,
        docType: '盘点单',
        movementType: '盘盈入库',
        productId: item.productId,
        productName: item.productName,
        productCode: item.productCode || item.productId,
        grams: gramsPerPiece,
        batchId,
        batchNo: batchId,
        changePieces: diffPieces,
        changeGrams: totalGrams,
        beforePieces: before.pieces,
        beforeGrams: before.grams,
        afterPieces,
        afterGrams,
        unitCost,
        amount: totalCost,
        operator: ctx.auditorName,
        reason: doc.reason || '盘点盘盈调整',
        warehouse: doc.warehouse || WAREHOUSE_NAME,
        createdAt: ctx.now,
      })
      Object.assign(item, { diffPieces, diffGrams: totalGrams, batchNo: batchId, unitCost, costAmount: totalCost, allocations: [] })
    } else if (diffPieces < 0) {
      const result = allocateFIFO(batches, item.productId, Math.abs(diffPieces))
      if (result.shortfall > 0) throw new Error(`${item.productName} 库存不足以完成盘亏扣减`)
      let costAmount = 0
      let diffGrams = 0
      for (const alloc of result.allocations) {
        const batch = batches.find((row) => row.id === alloc.batchId)
        batch.remainingPieces = Number(batch.remainingPieces) - alloc.pieces
        batch.remainingGrams = roundGram(Number(batch.remainingPieces) * Number(batch.grams || 0))
        await mock.update('inventoryBatches', batch.id, { remainingPieces: batch.remainingPieces, remainingGrams: batch.remainingGrams })
        const current = stockMap[item.productId] || { pieces: 0, grams: 0 }
        const afterPieces = current.pieces - alloc.pieces
        const afterGrams = roundGram(current.grams - alloc.grams)
        stockMap[item.productId] = { ...current, pieces: afterPieces, grams: afterGrams }
        costAmount = roundMoney(costAmount + alloc.costAmount)
        diffGrams = roundGram(diffGrams + alloc.grams)
        await createMovement({
          docNo: doc.id,
          docType: '盘点单',
          movementType: '盘亏出库',
          productId: item.productId,
          productName: item.productName,
          productCode: item.productCode || item.productId,
          grams: Number(batch.grams || gramsPerPiece),
          batchId: batch.id,
          batchNo: batch.batchNo || batch.id,
          changePieces: -alloc.pieces,
          changeGrams: -alloc.grams,
          beforePieces: current.pieces,
          beforeGrams: current.grams,
          afterPieces,
          afterGrams,
          unitCost: alloc.unitCost,
          amount: -alloc.costAmount,
          operator: ctx.auditorName,
          reason: doc.reason || '盘点盘亏调整',
          warehouse: doc.warehouse || WAREHOUSE_NAME,
          createdAt: ctx.now,
        })
      }
      Object.assign(item, { diffPieces, diffGrams: -diffGrams, unitCost: item.unitCost || 0, costAmount: -costAmount, allocations: result.allocations })
    } else {
      Object.assign(item, { diffPieces: 0, diffGrams: 0, costAmount: 0, allocations: [] })
    }
    items.push(item)
  }
  return { items }
}

export async function applyInventoryDocument(doc, approval) {
  const handler = { inbound: applyInbound, outbound: applyOutbound, stocktake: applyStocktake }[doc.docType]
  if (!handler) throw new Error('未知库存单据类型')
  const now = new Date().toISOString()
  const auditorName = approval?.chain?.[approval?.currentNode]?.handlerName || '财务专员'
  const result = await handler(doc, { now, auditorName })
  await mock.update('inventoryDocs', doc.id, {
    items: result.items,
    status: '已通过',
    auditedAt: now,
    auditedByName: auditorName,
    auditOpinion: approval?.lastOpinion || '',
  })
}

export async function rejectInventoryDocument(docId, { reason = '', auditorName = '' } = {}) {
  const now = new Date().toISOString()
  await mock.update('inventoryDocs', docId, {
    status: '已驳回',
    auditedAt: now,
    auditedByName: auditorName,
    auditOpinion: reason,
  })
}

/* ---------- 销售订单自动出库闭环 ---------- */

/**
 * 支付成功后锁定库存：FIFO 从可用批次中锁定与订单 items 数量相同的 pieces/grams。
 * 写 inventoryLocks 记录并累加批次 lockedPieces/lockedGrams。库存不足时抛错。
 */
export async function lockInventoryForOrder(order) {
  const batches = await loadBatches()
  // 锁定不改变在库数量，仅占用可用性；before/after 取商品级当前在库，保证流水口径连续
  const stockMap = aggregateBatches(batches)
  const locks = []
  const items = order.items || []
  for (const orderItem of items) {
    const productId = orderItem.productId
    const pieces = Number(orderItem.quantity || 0)
    const targetPrice = Number(orderItem.salePrice || orderItem.price || 0)
    if (!pieces) continue
    const result = allocateFIFO(batches, productId, pieces)
    if (result.shortfall > 0) {
      throw new Error(`${orderItem.productName} 可用库存不足，无法为订单 ${order.id} 锁定库存`)
    }
    for (const alloc of result.allocations) {
      const batch = batches.find((row) => row.id === alloc.batchId)
      batch.lockedPieces = Number(batch.lockedPieces || 0) + alloc.pieces
      batch.lockedGrams = roundGram(Number(batch.lockedGrams || 0) + alloc.grams)
      await mock.update('inventoryBatches', batch.id, { lockedPieces: batch.lockedPieces, lockedGrams: batch.lockedGrams })
      const entry = stockMap[productId] || { pieces: 0, grams: 0 }
      await createMovement({
        docNo: order.id, docType: '销售订单', movementType: '订单锁定',
        productId, productName: orderItem.productName || orderItem.variantLabel, productCode: productId,
        grams: Number(orderItem.grams || batch.grams || 0),
        batchId: batch.id, batchNo: batch.id,
        changePieces: 0, changeGrams: 0,
        beforePieces: entry.pieces, beforeGrams: entry.grams, afterPieces: entry.pieces, afterGrams: entry.grams,
        unitCost: batch.unitCost, amount: 0, operator: '系统',
        reason: `订单 ${order.id} 锁定占用 ${alloc.pieces} 件 / ${alloc.grams} g`,
        warehouse: WAREHOUSE_NAME, holdPieces: alloc.pieces, holdGrams: alloc.grams,
      })
      locks.push({
        id: `LK${Date.now()}${String(Math.floor(Math.random() * 900 + 100))}`,
        orderNo: order.id,
        customerName: order.userName,
        productId,
        productName: orderItem.productName || orderItem.variantLabel,
        batchId: batch.id,
        grams: Number(orderItem.grams || batch.grams || 0),
        pieces: alloc.pieces,
        lockedGrams: alloc.grams,
        lockPrice: targetPrice,
        status: '占用中',
        lockedAt: new Date().toISOString(),
      })
    }
  }
  if (locks.length) {
    for (const lock of locks) await mock.create('inventoryLocks', lock)
  }
  return { lockCount: locks.length }
}

/** 释放订单锁：按订单号把所有 inventoryLocks 标记为已释放，并回退批次 lockedPieces/Grams */
export async function releaseInventoryLock(orderId) {
  const result = await mock.query('inventoryLocks', { page: 1, pageSize: 10000 })
  const orderLocks = result.list.filter((row) => row.orderNo === orderId && row.status === '占用中')
  if (!orderLocks.length) return { released: 0 }
  const batches = await loadBatches()
  const stockMap = aggregateBatches(batches)
  for (const lock of orderLocks) {
    const batch = batches.find((row) => row.id === lock.batchId)
    if (batch) {
      batch.lockedPieces = Math.max(0, Number(batch.lockedPieces || 0) - Number(lock.pieces || 0))
      batch.lockedGrams = roundGram(Math.max(0, Number(batch.lockedGrams || 0) - Number(lock.lockedGrams || 0)))
      await mock.update('inventoryBatches', batch.id, { lockedPieces: batch.lockedPieces, lockedGrams: batch.lockedGrams })
    }
    const entry = stockMap[lock.productId] || { pieces: 0, grams: 0 }
    await createMovement({
      docNo: orderId, docType: '销售订单', movementType: '订单释放',
      productId: lock.productId, productName: lock.productName, productCode: lock.productId,
      grams: Number(lock.grams || 0),
      batchId: lock.batchId, batchNo: lock.batchId,
      changePieces: 0, changeGrams: 0,
      beforePieces: entry.pieces, beforeGrams: entry.grams, afterPieces: entry.pieces, afterGrams: entry.grams,
      unitCost: batch?.unitCost || 0, amount: 0, operator: '系统',
      reason: `订单 ${orderId} 释放占用 ${Number(lock.pieces || 0)} 件 / ${Number(lock.lockedGrams || 0)} g`,
      warehouse: WAREHOUSE_NAME, holdPieces: Number(lock.pieces || 0), holdGrams: Number(lock.lockedGrams || 0),
    })
    await mock.update('inventoryLocks', lock.id, { status: '已释放', releasedAt: new Date().toISOString() })
  }
  return { released: orderLocks.length }
}

/**
 * 销售订单确认发货 → 自动生成销售出库单（状态直接"已通过"）→ FIFO 扣减批次 + 写流水 + 释放锁。
 * 跳过财务审核：销售订单本身是上游业务单据，发货即生效。
 */
export async function shipSalesOrder(order, { operatorName = '系统' } = {}) {
  const batches = await loadBatches()
  const items = []
  for (const orderItem of order.items || []) {
    const productId = orderItem.productId
    const pieces = Number(orderItem.quantity || 0)
    const grams = Number(orderItem.grams || 0)
    if (!pieces) continue
    const result = allocateFIFO(batches, productId, pieces)
    if (result.shortfall > 0) throw new Error(`${orderItem.productName} 可用库存不足，无法完成订单 ${order.id} 的销售出库`)
    let totalCost = 0
    let totalGrams = 0
    for (const alloc of result.allocations) {
      const batch = batches.find((row) => row.id === alloc.batchId)
      batch.remainingPieces = Number(batch.remainingPieces) - alloc.pieces
      batch.remainingGrams = roundGram(Number(batch.remainingPieces) * Number(batch.grams || 0))
      // 先释放本单对应的锁，再批次扣减（若该批次存在 orderId 的占用）
      const locksRes = await mock.query('inventoryLocks', { page: 1, pageSize: 10000 })
      const lock = locksRes.list.find((l) => l.orderNo === order.id && l.batchId === batch.id && l.status === '占用中')
      if (lock) {
        batch.lockedPieces = Math.max(0, Number(batch.lockedPieces || 0) - Number(lock.pieces || 0))
        batch.lockedGrams = roundGram(Math.max(0, Number(batch.lockedGrams || 0) - Number(lock.lockedGrams || 0)))
        await mock.update('inventoryLocks', lock.id, { status: '已释放', releasedAt: new Date().toISOString() })
      }
      await mock.update('inventoryBatches', batch.id, { remainingPieces: batch.remainingPieces, remainingGrams: batch.remainingGrams, lockedPieces: batch.lockedPieces, lockedGrams: batch.lockedGrams })
      totalCost = roundMoney(totalCost + alloc.costAmount)
      totalGrams = roundGram(totalGrams + alloc.grams)
    }
    items.push({
      productId,
      productName: orderItem.productName || orderItem.variantLabel,
      productCode: productId,
      category: orderItem.category || batchCategory(batches, productId),
      grams: Number(grams || firstBatchGrams(batches, productId) || 0),
      pieces,
      batchMode: 'FIFO先进先出',
      batchId: '',
      allocations: result.allocations,
      totalGrams,
      totalCost,
      unitCost: totalGrams > 0 ? roundMoney(totalCost / totalGrams) : 0,
    })
  }
  const now = new Date().toISOString()
  const doc = await createInventoryDoc({
    docType: 'outbound',
    subType: '销售出库',
    relatedOrderNo: order.id,
    reason: '销售订单确认发货自动出库',
    remark: `客户 ${order.userName} 下单 ${order.id}，付款后待发货；仓库确认发货后系统自动扣减库存`,
    items,
    allowSystem: true,
  })
  // 直接走 applyOutbound 的扣减 + 写流水（上一步已手动做完批次扣减，这里只写单据状态 + 流水）
  // 复用 applyOutbound 前先把状态设成"已通过"，避免走审批
  const { state: authState } = useAuth()
  const ctx = { now, auditorName: operatorName }
  // 为保持与审批流 applyOutbound 一致的流水结构，构造一份已经包含 allocations 的 doc 让它只写单据状态和流水
  const alreadyAppliedDoc = { ...doc, items }
  // 避免 applyOutbound 再次扣批次（上一步已手动扣），这里改用 createMovement 批量写流水
  const stockMap = aggregateBatches(batches)
  for (const item of items) {
    for (const alloc of item.allocations) {
      const batch = batches.find((row) => row.id === alloc.batchId)
      if (!batch) continue
      const before = stockMap[item.productId] || { pieces: 0, grams: 0 }
      const afterPieces = before.pieces - alloc.pieces
      const afterGrams = roundGram(before.grams - alloc.grams)
      stockMap[item.productId] = { ...before, pieces: afterPieces, grams: afterGrams }
      await createMovement({
        docNo: doc.id,
        docType: '出库单',
        movementType: '销售出库',
        productId: item.productId,
        productName: item.productName,
        productCode: item.productCode,
        grams: Number(batch.grams || item.grams || 0),
        batchId: batch.id,
        batchNo: batch.batchNo || batch.id,
        changePieces: -alloc.pieces,
        changeGrams: -alloc.grams,
        beforePieces: before.pieces,
        beforeGrams: before.grams,
        afterPieces,
        afterGrams,
        unitCost: alloc.unitCost,
        amount: -alloc.costAmount,
        operator: operatorName,
        reason: `销售订单 ${order.id} 确认发货自动出库`,
        warehouse: WAREHOUSE_NAME,
        createdAt: now,
      })
    }
  }
  await mock.update('inventoryDocs', doc.id, {
    status: '已通过',
    auditedAt: now,
    auditedByName: operatorName,
    auditOpinion: '销售订单确认发货，系统自动出库',
  })
  return { docNo: doc.id, items }
}

function batchCategory(batches, productId) {
  return batches.find((b) => b.productId === productId)?.category || ''
}
function firstBatchGrams(batches, productId) {
  return batches.find((b) => b.productId === productId)?.grams || 0
}
