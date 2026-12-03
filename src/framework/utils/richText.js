/**
 * 协议正文富文本处理：统一「存储格式 = HTML 片段（白名单标签）」。
 *
 * - 旧数据是纯文本（用 \n 分段），toHtml() 会自动转成 HTML，保证回显不丢换行；
 * - 新数据由编辑器产出 HTML，保存前再走一次 sanitizeHtml()；
 * - 详情、历史版本、编辑器三处都调用同一个 toHtml()，保证展示一致。
 */

const ALLOWED_TAGS = new Set([
  'P', 'BR', 'STRONG', 'EM', 'U', 'S',
  'H3', 'H4', 'UL', 'OL', 'LI', 'A', 'BLOCKQUOTE',
  'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'IMG', 'HR',
])

// 只有这些属性会被保留，其余（style / class / on* / data-*）一律丢弃
const ALLOWED_ATTRS = {
  A: ['href', 'target', 'rel'],
  TD: ['colspan', 'rowspan'],
  TH: ['colspan', 'rowspan'],
  IMG: ['src', 'alt'],
}

const HTML_PATTERN = /<\/?[a-z][^>]*>/i

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 判断一段内容是否已经带 HTML 标签 */
export function isHtml(value) {
  return HTML_PATTERN.test(String(value ?? ''))
}

/** 纯文本转 HTML：空行分段，段内单个换行转 <br>，保持原有版式 */
export function plainTextToHtml(value) {
  const text = String(value ?? '').replace(/\r\n?/g, '\n')
  if (!text.trim()) return ''
  return text
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

function cleanNode(node, doc) {
  if (node.nodeType === 3) return doc.createTextNode(node.nodeValue)
  if (node.nodeType !== 1) return null

  const children = [...node.childNodes]
    .map((child) => cleanNode(child, doc))
    .filter(Boolean)

  // contenteditable 回车会生成 <div>，统一收敛为 <p>；b/i 统一为语义标签
  const TAG_ALIAS = { DIV: 'P', B: 'STRONG', I: 'EM' }
  const tag = TAG_ALIAS[node.tagName] || node.tagName

  // 非白名单标签（如 span/font/script）直接拆掉，保留其文字内容
  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment()
    children.forEach((child) => fragment.appendChild(child))
    return fragment
  }

  const el = doc.createElement(tag.toLowerCase())

  if (tag === 'A') {
    const href = node.getAttribute('href') || ''
    if (/^(https?:\/\/|mailto:)/i.test(href)) {
      el.setAttribute('href', href)
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noopener noreferrer')
    }
  }
  if (tag === 'IMG') {
    const src = node.getAttribute('src') || ''
    // 只接受内联 base64 与 http(s)，挡掉 javascript: / data:text/html 等
    if (!/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src) && !/^https?:\/\//i.test(src)) return null
    el.setAttribute('src', src)
    const alt = node.getAttribute('alt')
    if (alt) el.setAttribute('alt', alt)
    return el
  }

  for (const attr of ALLOWED_ATTRS[tag] || []) {
    const value = node.getAttribute(attr)
    if (value) el.setAttribute(attr, value)
  }
  children.forEach((child) => el.appendChild(child))
  return el
}

/** 白名单清洗：只保留基础排版标签，丢弃所有样式、class、事件等属性 */
export function sanitizeHtml(value) {
  const source = String(value ?? '')
  if (!source.trim()) return ''
  const doc = new DOMParser().parseFromString(`<body>${source}</body>`, 'text/html')
  const holder = doc.createElement('div')
  ;[...doc.body.childNodes]
    .map((node) => cleanNode(node, doc))
    .filter(Boolean)
    .forEach((node) => holder.appendChild(node))
  return holder.innerHTML
}

/** 空内容判定（`<p><br></p>` 这类视为空） */
export function isEmptyHtml(value) {
  const source = String(value ?? '')
  if (!source.trim()) return true
  const doc = new DOMParser().parseFromString(`<body>${source}</body>`, 'text/html')
  const text = (doc.body.textContent || '').replace(/\u00a0/g, ' ').trim()
  return !text && !doc.body.querySelector('img')
}

/** 取纯文本，用于校验与摘要 */
export function htmlToPlainText(value) {
  const source = String(value ?? '')
  if (!source.trim()) return ''
  if (!isHtml(source)) return source
  const doc = new DOMParser().parseFromString(`<body>${source}</body>`, 'text/html')
  return (doc.body.textContent || '').replace(/\u00a0/g, ' ')
}

/**
 * 任意历史内容 → 可直接渲染的 HTML。
 * 纯文本走 plainTextToHtml 迁移，已是 HTML 的只做一次白名单清洗。
 */
export function toHtml(value) {
  const source = String(value ?? '')
  if (!source.trim()) return ''
  return isHtml(source) ? sanitizeHtml(source) : plainTextToHtml(source)
}