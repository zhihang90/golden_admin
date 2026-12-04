#!/usr/bin/env node
/* eslint-disable */
/**
 * 需求文档构建：读取 content/*.md，生成 dist/doc.html 与 dist/spec/*。
 *
 * 只写 dist/，不改原型源码：
 *   - dist/doc.html  = 复制 dist/index.html，注入面板 css / js
 *   - dist/spec/     = 面板资源 + docs.json + 已有详细 PRD 副本
 *
 * 用法：npm run build && node docs/live-spec/build.mjs
 */
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const DIST = path.join(ROOT, 'dist')
const SPEC_DIR = path.join(DIST, 'spec')
// 文档统一仓 gold-spec 以 submodule 形式挂在 docs/spec
const SPEC_ROOT = path.join(ROOT, 'docs', 'spec')
const CONTENT_DIR = path.join(SPEC_ROOT, 'content')
const VENDOR_DIR = path.join(SPEC_ROOT, 'vendor')
// 需求文档本体（主入口），固定在 gold-spec 根目录，不在 content/ 下
const MAIN_DOC = path.join(SPEC_ROOT, '业务全景与状态机目录_V1.0.md')

/** 模块分组顺序，只影响面板下拉与上一/下一模块；两端共用同一套，保证展示顺序一致 */
const GROUP_ORDER = {
  说明: 0,
  账户: 10,
  认证: 20,
  交易: 30,
  资金: 40,
  企业: 50,
  内容: 70,
  服务: 80,
  系统: 90,
  营销: 100,
  风控: 110,
  报表: 120,
  其他模块: 999,
}

/** 已交付的详细 PRD 副本：源文件 → dist 内文件名（管理端暂无） */
const PRD_FILES = []

/** 管理端路由根路径，与 src/router/index.js 的 basePath 一致 */
const BASE_PATH = '/admin'
/** 管理端导航配置：路由与菜单名称的唯一来源 */
const NAV_FILE = 'src/apps/demo/nav.js'

function fail(message) {
  console.error(`\n[spec] ${message}\n`)
  process.exit(1)
}

/** 解析极简 front matter：key: value 与 routes 的 - 列表 */
function parseFrontMatter(raw) {
  if (!raw.startsWith('---')) return { data: {}, body: raw }
  const end = raw.indexOf('\n---', 3)
  if (end === -1) fail('front matter 缺少结束标记 ---')
  const data = {}
  let key = null
  for (const line of raw.slice(4, end).split('\n')) {
    if (!line.trim()) continue
    const listItem = /^\s*-\s+(.+)$/.exec(line)
    if (listItem && key) {
      if (!Array.isArray(data[key])) data[key] = []
      data[key].push(listItem[1].trim())
      continue
    }
    const pair = /^([A-Za-z][\w.-]*):\s*(.*)$/.exec(line)
    if (pair) {
      key = pair[1]
      data[key] = pair[2].trim()
    }
  }
  return { data, body: raw.slice(end + 4) }
}

function decodeEntities(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function slugify(text) {
  const slug = decodeEntities(text)
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'section'
}

/** Markdown → { html, toc }，并把 mermaid 代码块转成面板可渲染的节点 */
function renderMarkdown(md) {
  let html = marked.parse(md, { gfm: true })
  html = html.replace(
    /<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g,
    (_match, code) => `<pre class="mermaid">${code}</pre>`,
  )
  html = html
    .replace(/<table>/g, '<div class="sp-table"><table>')
    .replace(/<\/table>/g, '</table></div>')

  const toc = []
  const used = new Map()
  html = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_match, level, inner) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, '')).trim()
    let id = `sp-${slugify(text)}`
    const count = used.get(id) ?? 0
    used.set(id, count + 1)
    if (count > 0) id = `${id}-${count}`
    toc.push({ level: Number(level), text, id })
    return `<h${level} id="${id}">${inner}</h${level}>`
  })

  return { html, toc }
}

/** 校验文档里声明的路由确实在导航中登记，并导出 路由 → 菜单名称 */
async function loadNavPaths() {
  const source = await readFile(path.join(ROOT, NAV_FILE), 'utf8')
  const paths = new Set()
  const labels = {}
  for (const line of source.split('\n')) {
    const page = /page:\s*'([^']+)'/.exec(line)
    if (!page) continue
    const route = `${BASE_PATH}/${page[1]}`
    paths.add(route)
    const label = /label:\s*'([^']+)'/.exec(line)
    if (label && !labels[route]) labels[route] = label[1]
  }
  return { paths, labels }
}

function routeExists(route, navPaths) {
  return navPaths.has(route.split('?')[0])
}

/** 递归收集 content/ 下所有 .md（含 user/ admin/ 子目录；合并后扁平仍兼容） */
async function readMdRecursive(dir) {
  const out = []
  const walk = async (d) => {
    for (const entry of await readdir(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name)
      if (entry.isDirectory()) await walk(full)
      else if (entry.name.endsWith('.md')) out.push(full)
    }
  }
  await walk(dir)
  return out.sort()
}

async function loadModules(navPaths) {
  const files = await readMdRecursive(CONTENT_DIR)
  // 主文档在根目录，单独加载（order:-10 自然排首位）
  if (existsSync(MAIN_DOC)) files.unshift(MAIN_DOC)
  const modules = []

  for (const file of files) {
    const raw = await readFile(file, 'utf8')
    const { data, body } = parseFrontMatter(raw)
    if (!data.id) fail(`${file} 缺少 front matter 字段 id`)
    if (!data.title) fail(`${file} 缺少 front matter 字段 title`)

    // 仅校验当前端路由：routes（两端共用）+ routes.admin；routes.user 忽略但正文完整渲染
    const sharedRoutes = Array.isArray(data.routes) ? data.routes : []
    const adminRoutes = Array.isArray(data['routes.admin']) ? data['routes.admin'] : []
    const routes = [...sharedRoutes, ...adminRoutes]
    for (const route of routes) {
      if (!route.startsWith('/')) fail(`${file} 的 routes 必须以 / 开头：${route}`)
      if (!routeExists(route, navPaths)) {
        fail(`${file} 声明的路由未在 src/routes/manifest.ts 登记：${route}`)
      }
    }

    const { html, toc } = renderMarkdown(body)
    let prdTitle = ''
    let prdHref = ''
    if (data.prd) {
      const [title, href] = String(data.prd).split('|')
      prdTitle = (title ?? '').trim()
      prdHref = (href ?? '').trim()
      if (!prdHref) fail(`${file} 的 prd 字段缺少链接，格式：标题|路径`)
    }

    modules.push({
      id: data.id,
      title: data.title,
      group: data.group || '其他模块',
      order: Number(data.order ?? 999),
      routes,
      html,
      toc,
      prdTitle,
      prdHref,
    })
  }

  modules.sort((a, b) => {
    const groupDiff = (GROUP_ORDER[a.group] ?? 50) - (GROUP_ORDER[b.group] ?? 50)
    if (groupDiff !== 0) return groupDiff
    if (a.order !== b.order) return a.order - b.order
    return a.title.localeCompare(b.title, 'zh-CN')
  })

  return modules
}

async function copyPrds(stamp) {
  const prdDir = path.join(SPEC_DIR, 'prd')
  await mkdir(prdDir, { recursive: true })

  const copied = []
  for (const [source, target] of PRD_FILES) {
    const sourcePath = path.join(ROOT, source)
    if (!existsSync(sourcePath)) {
      console.warn(`[spec] 跳过不存在的详细 PRD：${source}`)
      continue
    }
    await copyFile(sourcePath, path.join(prdDir, target))
    copied.push(target)
  }

  // 企业 KYC PRD 引用 ./_shared/js/mermaid.min.js，按原路径补齐
  const prdMermaidDir = path.join(prdDir, '_shared/js')
  await mkdir(prdMermaidDir, { recursive: true })
  const mermaidSource = path.join(VENDOR_DIR, 'mermaid.min.js')
  if (existsSync(mermaidSource)) {
    await copyFile(mermaidSource, path.join(prdMermaidDir, 'mermaid.min.js'))
    await mkdir(path.join(SPEC_DIR, 'vendor'), { recursive: true })
    await copyFile(mermaidSource, path.join(SPEC_DIR, 'vendor/mermaid.min.js'))
  } else {
    console.warn('[spec] 未找到 vendor/mermaid.min.js，流程图不会渲染')
  }

  console.log(`[spec] 详细 PRD 副本：${copied.join(', ') || '无'}`)
  return stamp
}

async function main() {
  if (!existsSync(path.join(DIST, 'index.html'))) {
    fail('未找到 dist/index.html，请先执行 npm run build')
  }

  const { paths: navPaths, labels: routeLabels } = await loadNavPaths()
  let modules = await loadModules(navPaths)
  if (modules.length === 0) fail('content/ 下没有可用的 .md 文档')

  // 预渲染 mermaid（playwright headless chromium），缺少依赖或失败不阻断构建
  try {
    const { preRenderAll } = await import('../spec/pre-render.mjs')
    const { modules: rendered } = await preRenderAll(modules)
    modules = rendered
  } catch (error) {
    console.warn('[spec] mermaid 预渲染跳过，回退到浏览器端渲染：', error.message)
  }

  await rm(SPEC_DIR, { recursive: true, force: true })
  await mkdir(SPEC_DIR, { recursive: true })

  const indexHtml = await readFile(path.join(DIST, 'index.html'), 'utf8')
  const appStamp = /name="build-stamp" content="([^"]+)"/.exec(indexHtml)?.[1] ?? String(Date.now())
  /** 文档资源独立版本号：只改面板或文档也要让浏览器重新取资源 */
  const stamp = `${appStamp}-${Date.now().toString(36)}`

  await copyFile(path.join(ROOT, 'docs', 'spec', 'shell', 'panel.css'), path.join(SPEC_DIR, 'panel.css'))
  await copyFile(path.join(HERE, 'shell/panel.js'), path.join(SPEC_DIR, 'panel.js'))
  await copyPrds(stamp)

  // 文档内嵌图片：docs/spec/assets → dist/spec/assets
  const assetsSrc = path.join(SPEC_ROOT, 'assets')
  if (existsSync(assetsSrc)) {
    await cp(assetsSrc, path.join(SPEC_DIR, 'assets'), { recursive: true })
  }

  await writeFile(
    path.join(SPEC_DIR, 'docs.json'),
    JSON.stringify({ stamp, routeLabels, modules }, null, 2),
    'utf8',
  )

  const cssTag = `<link rel="stylesheet" href="./spec/panel.css?v=${stamp}" />`
  const scriptTags = [
    `<script src="./spec/vendor/mermaid.min.js?v=${stamp}"></script>`,
    `<script src="./spec/panel.js?v=${stamp}"></script>`,
  ].join('\n    ')

  let docHtml = indexHtml
    .replace('</head>', `    ${cssTag}\n  </head>`)
    .replace('</body>', `    ${scriptTags}\n  </body>`)

  if (!docHtml.includes('spec/panel.js')) fail('注入面板脚本失败，请检查 dist/index.html 结构')
  if (!docHtml.includes('spec/panel.css')) fail('注入面板样式失败，请检查 dist/index.html 结构')

  await writeFile(path.join(DIST, 'doc.html'), docHtml, 'utf8')

  const names = modules.map((module) => `${module.id}(${module.routes.length} 路由)`)
  console.log(`[spec] 模块：${names.join('、')}`)
  console.log(`[spec] 产物：dist/doc.html、dist/spec/docs.json（${stamp}）`)
}

main().catch((error) => fail(error instanceof Error ? error.stack ?? error.message : String(error)))
