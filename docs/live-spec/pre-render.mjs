#!/usr/bin/env node
/* eslint-disable */
/**
 * mermaid 预渲染：playwright headless chromium → 每个 <pre class="mermaid"> 转成静态 <svg>
 * 用法（需已安装 chromium）：
 *   npx playwright install chromium   # 装一次
 *   bash scripts/build.sh               # 自动调用
 *
 * 未装 chromium 时自动降级到浏览器端渲染（panel.js 会跳过），不阻断构建。
 */
import { chromium } from 'playwright'

const MERMAID_CONFIG = {
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  fontFamily: '"PingFang SC","Helvetica Neue",system-ui,sans-serif',
  themeVariables: { fontSize: '13px' },
  flowchart: { useMaxWidth: true, htmlLabels: true, padding: 14, nodeSpacing: 28, rankSpacing: 36, curve: 'basis' },
  stateDiagram: { htmlLabels: true, padding: 14 },
  sequence: { htmlLabels: true },
}

/** 把所有 <pre class="mermaid">源码 替换成 <pre class="mermaid mermaid-rendered"><svg>...</svg></pre> */
async function preRenderAll(modules) {
  const allBlocks = []
  for (let mi = 0; mi < modules.length; mi++) {
    const html = modules[mi].html
    const re = /<pre class="mermaid">([\s\S]*?)<\/pre>/g
    let m
    while ((m = re.exec(html))) {
      allBlocks.push({ mi, source: m[1] })
    }
  }

  if (!allBlocks.length) return { modules, skipped: true }
  console.log(`[spec] 预渲染 ${allBlocks.length} 个 mermaid 代码块…`)

  // 尝试系统 chromium 或 playwright 自带的，都失败则降级
  const candidates = [
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/snap/bin/chromium',
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  ].filter(Boolean)

  let browser
  for (const execPath of candidates) {
    try {
      browser = await chromium.launch({
        executablePath: execPath,
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
      })
      console.log(`[spec] 使用 Chromium：${execPath}`)
      break
    } catch { /* 试下一个 */ }
  }
  if (!browser) {
    browser = await chromium.launch({ headless: true }) // 让 playwright 自己找
    console.log('[spec] 使用 playwright 自带 Chromium')
  }

  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })

  // 内联 mermaid：用 data URL 动态加载，避免 file:// 协议限制
  const placeholderHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font-family: "PingFang SC","Helvetica Neue",system-ui,sans-serif; margin: 0; padding: 16px; background: #fff; }
  </style></head><body>
    ${allBlocks.map((_, i) => `<pre class="mermaid" data-g="${i}"></pre>`).join('\n')}
  </body></html>`
  await page.setContent(placeholderHtml)

  // 填充源码
  for (let i = 0; i < allBlocks.length; i++) {
    await page.evaluate(
      ({ idx, source }) => {
        document.querySelector(`pre.mermaid[data-g="${idx}"]`).textContent = source
      },
      { idx: i, source: allBlocks[i].source },
    )
  }

  // 等字体就绪
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
  })

  // 在浏览器端注入 mermaid.min.js 并渲染
  const vendorPath = new URL('./vendor/mermaid.min.js', import.meta.url).pathname
  const mermaidSrc = await fetch(`file://${vendorPath}`).then((r) => r.text())
  // 写成临时 ESM blob URL 注入
  const blobUrl = await page.evaluate(({ src, config }) => {
    const blob = new Blob([src], { type: 'text/javascript' })
    const url = URL.createObjectURL(blob)
    return url
  }, { src: mermaidSrc, config: MERMAID_CONFIG })

  await page.addScriptTag({ content: mermaidSrc, type: 'module' })

  // 等 mermaid 全局可用
  let ready = false
  for (let i = 0; i < 60 && !ready; i++) {
    ready = await page.evaluate(() => !!window.mermaid)
    if (!ready) await new Promise((r) => setTimeout(r, 80))
  }

  if (!ready) throw new Error('mermaid 在 Chromium 里加载失败')

  await page.evaluate(async (config) => {
    window.mermaid.initialize(config)
    const nodes = Array.from(document.querySelectorAll('pre.mermaid'))
    for (const n of nodes) {
      try { await window.mermaid.run({ nodes: [n] }) } catch (e) { /* 跳过单个失败 */ }
    }
  }, MERMAID_CONFIG)

  // 收集结果
  const results = await page.evaluate(() => {
    const out = {}
    document.querySelectorAll('pre.mermaid').forEach((el) => {
      const g = Number(el.dataset.g)
      const svg = el.querySelector('svg')
      if (svg) out[g] = svg.outerHTML
    })
    return out
  })

  await browser.close()

  // 替换进 modules[i].html
  let replaced = 0
  for (let i = 0; i < allBlocks.length; i++) {
    const svg = results[i]
    if (!svg) continue
    const block = allBlocks[i]
    const htmlBefore = modules[block.mi].html
    const before = `<pre class="mermaid">${block.source}</pre>`
    const after = `<pre class="mermaid mermaid-rendered">${svg}</pre>`
    if (htmlBefore.includes(before)) {
      modules[block.mi].html = htmlBefore.replace(before, after)
      replaced++
    }
  }

  console.log(`[spec] 预渲染完成：${replaced}/${allBlocks.length} 成功`)
  return { modules, skipped: false }
}

export { preRenderAll }
