/* eslint-disable */
/*
 * 需求文档面板：挂在 dist/doc.html 上，不进入原型源码。
 *
 * 行为：
 *   - 右侧停靠：面板宽度取自设备框右侧的真实留白，不覆盖设备框
 *   - 留白不足：自动改为右侧抽屉，默认收起，点右侧标签打开
 *   - 同页联动：监听 hashchange，按当前路由切换对应模块文档
 *   - 文档内 `#/路径` 链接直接改 hash，由原型路由接管
 */
;(function () {
  'use strict'

  var PANEL_MIN = 320
  var PANEL_MAX = 900
  var DRAWER_WIDTH = 384
  var GAP = 12
  var MIN_LEFT_GAP = 120

  var script = document.currentScript
  var version = ''
  try {
    version = script ? new URL(script.src).searchParams.get('v') || '' : ''
  } catch (_error) {
    version = ''
  }

  var data = null
  var host = null
  var shadow = null
  var panel = null
  var toggle = null
  var backdrop = null
  var scrollEl = null
  var tocEl = null
  var docEl = null
  var routeEl = null
  var pickerEl = null
  var pickerBtn = null
  var pickerValue = null
  var pickerMenu = null
  var countEl = null
  var prevBtn = null
  var nextBtn = null
  var pickerOpen = false

  var currentId = ''
  var mode = 'docked'
  var open = true
  var layingOut = false
  var reviewEl = null
  var reviewObserver = null
  var mountObserver = null
  var layoutRaf = null
  var layoutTimer = null
  var mermaidReady = false
  var mermaidQueue = Promise.resolve()

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  function currentPath() {
    var raw = window.location.hash.replace(/^#/, '')
    if (!raw) return '/'
    var path = raw.split('?')[0]
    return path || '/'
  }

  function matchRoute(pattern, path) {
    var clean = pattern.split('?')[0]
    if (clean === path) return true
    if (clean.indexOf(':') === -1) return false
    var regex = new RegExp('^' + clean.replace(/:[^/]+/g, '[^/]+') + '/?$')
    return regex.test(path)
  }

  function moduleForPath(path) {
    if (!data) return null
    for (var i = 0; i < data.modules.length; i += 1) {
      var module = data.modules[i]
      for (var j = 0; j < module.routes.length; j += 1) {
        if (matchRoute(module.routes[j], path)) return module
      }
    }
    return null
  }

  function globalModule() {
    if (!data) return null
    for (var i = 0; i < data.modules.length; i += 1) {
      if (data.modules[i].id === 'global') return data.modules[i]
    }
    return null
  }

  /** 文档编号：按面板顺序两位编号，便于沟通时按「第几篇」指代 */
  function docNo(index) {
    var no = index + 1
    return no < 10 ? '0' + no : String(no)
  }

  function buildPicker() {
    var html = ''
    var group = null
    for (var i = 0; i < data.modules.length; i += 1) {
      var module = data.modules[i]
      if (module.group !== group) {
        html += '<p class="sp-picker-group">' + escapeHtml(module.group) + '</p>'
        group = module.group
      }
      html +=
        '<button type="button" class="sp-picker-item" role="option" aria-selected="false" data-id="' +
        escapeHtml(module.id) +
        '">' +
        '<span class="sp-picker-num">' +
        docNo(i) +
        '</span>' +
        '<span class="sp-picker-name">' +
        escapeHtml(module.title) +
        '</span>' +
        '</button>'
    }
    pickerMenu.innerHTML = html
  }

  function setPickerOpen(value) {
    pickerOpen = value
    pickerBtn.setAttribute('aria-expanded', value ? 'true' : 'false')
    pickerMenu.hidden = !value
    if (value) {
      var active = pickerMenu.querySelector('.sp-picker-item.is-active')
      if (active) active.scrollIntoView({ block: 'nearest' })
    }
  }

  function syncPicker(module) {
    pickerValue.innerHTML =
      '<span class="sp-picker-num">' +
      docNo(data.modules.indexOf(module)) +
      '</span>' +
      '<span class="sp-picker-name">' +
      escapeHtml(module.title) +
      '</span>'
    pickerBtn.setAttribute('title', '切换模块：' + module.title)
    var items = pickerMenu.querySelectorAll('.sp-picker-item')
    for (var i = 0; i < items.length; i += 1) {
      var active = items[i].getAttribute('data-id') === module.id
      items[i].classList.toggle('is-active', active)
      items[i].setAttribute('aria-selected', active ? 'true' : 'false')
    }
  }

  function tocHtml(module) {
    if (!module.toc.length) return ''
    var links = module.toc
      .map(function (item) {
        return (
          '<button type="button" class="sp-toc-link" data-level="' +
          item.level +
          '" data-target="' +
          escapeHtml(item.id) +
          '">' +
          escapeHtml(item.text) +
          '</button>'
        )
      })
      .join('')
    return '<p>本页目录</p>' + links
  }

  function prdHtml(module) {
    if (!module.prdHref) return ''
    return (
      '<section class="sp-prd"><h2>详细 PRD</h2>' +
      '<a href="' +
      escapeHtml(module.prdHref) +
      '" target="_blank" rel="noopener">' +
      escapeHtml(module.prdTitle || '查看完整需求文档') +
      '<span>↗</span></a></section>'
    )
  }

  function updateFoot(index) {
    var prev = data.modules[index - 1]
    var next = data.modules[index + 1]
    prevBtn.disabled = !prev
    nextBtn.disabled = !next
    prevBtn.textContent = prev ? '← ' + prev.title : '← 已是第一篇'
    nextBtn.textContent = next ? next.title + ' →' : '已是最后一篇 →'
    countEl.textContent = '第 ' + (index + 1) + ' 篇 / 共 ' + data.modules.length + ' 篇'
  }

  function initMermaid() {
    if (mermaidReady || !window.mermaid) return
    window.mermaid.initialize({
      startOnLoad: false,
      theme: 'neutral',
      securityLevel: 'loose',
      fontFamily: '"PingFang SC","Helvetica Neue",system-ui,sans-serif',
      themeVariables: { fontSize: '13px' },
      flowchart: {
        useMaxWidth: true,
        // 用 foreignObject 而非 SVG 原生 <text>：中文字宽按实际 DOM 宽度计算，菱形/圆角框不会把文字挤出边框
        htmlLabels: true,
        curve: 'basis',
        padding: 14,
        nodeSpacing: 28,
        rankSpacing: 36,
      },
      stateDiagram: {
        htmlLabels: true,
        padding: 14,
      },
      sequence: {
        htmlLabels: true,
      },
    })
    mermaidReady = true
  }

  function renderMermaid(scope) {
    if (!window.mermaid) return
    // 跳过 build-time 预渲染好的（已经有 svg 子节点 + mermaid-rendered class）
    var nodes = Array.prototype.slice
      .call(scope.querySelectorAll('pre.mermaid'))
      .filter(function (n) { return !n.classList.contains('mermaid-rendered') })
    if (!nodes.length) return
    initMermaid()
    // Shadow DOM 里 Mermaid 的标签测量找不到 document 节点，先在 light DOM 渲染再移入面板
    mermaidQueue = mermaidQueue
      .then(async function () {
        // 等字体就绪，避免按回退字体测量导致文字比节点框宽
        if (document.fonts && document.fonts.ready) await document.fonts.ready
        var renderWidth = Math.max(360, Math.min(640, docEl.clientWidth || 360))
        for (var i = 0; i < nodes.length; i += 1) {
          var node = nodes[i]
          if (!node.isConnected) continue
          var source = node.textContent || ''
          var temp = document.createElement('pre')
          temp.className = 'mermaid sp-mermaid-temp'
          temp.textContent = source
          temp.style.cssText =
            'position:fixed;left:-100000px;top:0;width:' +
            renderWidth +
            'px;visibility:hidden'
          document.body.appendChild(temp)
          try {
            await window.mermaid.run({ nodes: [temp] })
            var svg = temp.querySelector('svg')
            if (svg && node.isConnected) {
              node.textContent = ''
              node.appendChild(svg)
            } else if (node.isConnected) {
              node.classList.add('sp-mermaid-fail')
            }
          } catch (error) {
            console.warn('[spec] Mermaid 渲染失败', error)
            if (node.isConnected) node.classList.add('sp-mermaid-fail')
          } finally {
            temp.remove()
          }
        }
      })
      .catch(function (error) {
        console.warn('[spec] Mermaid 队列失败', error)
      })
  }

  /** 当前路由对应的菜单名称；未匹配到页面时为空 */
  function labelForPath(path) {
    var labels = (data && data.routeLabels) || {}
    if (labels[path]) return labels[path]
    for (var pattern in labels) {
      if (matchRoute(pattern, path)) return labels[pattern]
    }
    return ''
  }

  function renderModule(id, options) {
    if (!data || !data.modules.length) return
    var module = null
    for (var i = 0; i < data.modules.length; i += 1) {
      if (data.modules[i].id === id) {
        module = data.modules[i]
        break
      }
    }
    if (!module) module = data.modules[0]

    currentId = module.id
    syncPicker(module)
    var pageName = labelForPath(currentPath())
    routeEl.textContent = pageName ? '当前页面 ' + pageName : ''
    routeEl.hidden = !pageName
    tocEl.innerHTML = tocHtml(module)
    tocEl.hidden = module.toc.length === 0
    docEl.innerHTML = module.html + prdHtml(module)

    var index = data.modules.indexOf(module)
    updateFoot(index)

    if (!options || options.scrollTop !== false) scrollEl.scrollTop = 0
    renderMermaid(docEl)
  }

  function syncFromLocation() {
    if (!data) return
    var path = currentPath()
    if (routeEl) {
      var pageName = labelForPath(path)
      routeEl.textContent = pageName ? '当前页面 ' + pageName : ''
      routeEl.hidden = !pageName
    }
    var matched = moduleForPath(path)
    var fallback = (data.modules && data.modules[0]) || globalModule()
    var target = matched || fallback
    if (target && target.id !== currentId) renderModule(target.id)
  }

  /** 设备框左侧可用的最小边界：避开左栏菜单，以及展开中的评审状态面板 */
  function phoneLeftLimit(menuRight) {
    var limit = menuRight + MIN_LEFT_GAP
    var review = reviewEl || document.querySelector('[class*="left-[356px]"]')
    if (review) {
      var rect = review.getBoundingClientRect()
      if (rect.width > 0) limit = Math.max(limit, rect.right + 16)
    }
    return limit
  }

  /** 评审状态面板会随路由重建、展开/收起，尺寸变化后重新计算文档宽度 */
  function observeReviewPanel() {
    if (!window.ResizeObserver) return
    var review = document.querySelector('[class*="left-[356px]"]')
    if (review === reviewEl) return
    if (reviewObserver) {
      reviewObserver.disconnect()
      reviewObserver = null
    }
    reviewEl = review
    if (!review) return
    reviewObserver = new ResizeObserver(function () {
      layout()
    })
    reviewObserver.observe(review)
  }

  /**
   * 切路由后评审面板会被 React 重建，挂载时机晚于 hashchange。
   * 合并到下一帧重算，并在 120ms 后补一次，避免只抓到旧布局。
   */
  function scheduleLayout() {
    observeReviewPanel()
    if (layoutRaf !== null) return
    layoutRaf = window.requestAnimationFrame(function () {
      layoutRaf = null
      observeReviewPanel()
      layout()
      window.clearTimeout(layoutTimer)
      layoutTimer = window.setTimeout(function () {
        observeReviewPanel()
        layout()
      }, 120)
    })
  }

  /** 评审面板会随路由挂载/卸载，监听 DOM 增删后再重算 */
  function watchReviewPanelMount() {
    if (mountObserver || !window.MutationObserver) return
    mountObserver = new MutationObserver(function () {
      var review = document.querySelector('[class*="left-[356px]"]')
      if (review !== reviewEl) scheduleLayout()
    })
    mountObserver.observe(document.body, { childList: true, subtree: true })
  }

  function setOpen(value) {
    open = value
    panel.setAttribute('data-open', value ? 'true' : 'false')
    toggle.hidden = value
    backdrop.classList.toggle('is-visible', value && mode === 'drawer')
    layout()
  }

  /**
   * 停靠布局：左栏（340）与评审面板（240）固定不动，把设备框整体左移，
   * 让出的宽度全部给需求文档。文档列上限 PANEL_MAX，超出部分在设备框两侧均分。
   * 只改 doc.html 里的展示外壳，不进入原型源码。
   */
  function layout() {
    if (!panel || layingOut) return
    layingOut = true
    try {
      var frame = document.querySelector('[data-phone-frame]')
      if (!frame || !frame.parentElement) return
      var parent = frame.parentElement
      var previousMode = mode

      // 先清空偏移，量出设备框在视口里的自然位置
      if (parent.style.paddingRight) parent.style.paddingRight = ''
      var appRect = parent.getBoundingClientRect()
      var frameRect = frame.getBoundingClientRect()
      var frameW = frameRect.width
      var computed = window.getComputedStyle(parent)
      var padLeft = parseFloat(computed.paddingLeft) || 0
      var menuRight = appRect.left + padLeft
      var limit = phoneLeftLimit(menuRight)

      // 设备框贴到左边界后，右侧能留给文档的宽度
      var avail = appRect.right - limit - frameW - GAP

      if (avail >= PANEL_MIN) {
        mode = 'docked'
        if (previousMode !== 'docked') setOpen(true)

        // 文档列取走全部可用宽度，到上限后剩余空间让设备框居中
        var docW = Math.min(PANEL_MAX, avail)
        var targetLeft = avail > PANEL_MAX ? limit + (avail - PANEL_MAX) / 2 : limit

        if (open) {
          // flex 居中时，paddingRight 会让设备框左移 paddingRight/2
          var paddingRight = Math.round(
            appRect.width + padLeft - frameW - 2 * (targetLeft - appRect.left),
          )
          parent.style.paddingRight = Math.max(0, paddingRight) + 'px'
        }

        panel.style.width = docW + 'px'
        panel.setAttribute('data-mode', 'docked')
      } else {
        mode = 'drawer'
        if (previousMode === 'docked') setOpen(false)

        var drawerWidth = Math.min(DRAWER_WIDTH, Math.max(300, window.innerWidth - 20))
        panel.style.width = drawerWidth + 'px'
        panel.setAttribute('data-mode', 'drawer')
      }

      if (open) toggle.hidden = true
      backdrop.classList.toggle('is-visible', open && mode === 'drawer')
    } finally {
      layingOut = false
    }
  }

  function whenFrameReady(callback, tries) {
    var count = tries || 0
    if (document.querySelector('[data-phone-frame]')) {
      callback()
      return
    }
    if (count > 360) {
      callback()
      return
    }
    window.requestAnimationFrame(function () {
      whenFrameReady(callback, count + 1)
    })
  }

  /**
   * 用 Shadow DOM 隔离文档面板：
   * 原型样式表（含高特异性的 reset）不会影响面板，面板样式也不会污染原型。
   */
  function ensureShadow(cssText) {
    if (shadow) return shadow
    host = document.createElement('div')
    host.id = 'spec-panel-host'
    host.style.cssText = 'position:static;width:0;height:0;overflow:visible'
    document.body.appendChild(host)
    shadow = host.attachShadow({ mode: 'open' })
    if (cssText) {
      var style = document.createElement('style')
      style.textContent = cssText
      shadow.appendChild(style)
    }
    return shadow
  }

  function buildShell(cssText) {
    var root = ensureShadow(cssText)
    panel = document.createElement('aside')
    panel.id = 'spec-panel'
    panel.setAttribute('aria-label', '需求文档')
    panel.setAttribute('data-mode', 'docked')
    panel.setAttribute('data-open', 'true')
    panel.innerHTML =
      '<header class="sp-head">' +
      '<div class="sp-head-row">' +
      '<div class="sp-head-text">' +
      '<p class="sp-eyebrow">需求文档 · 随页面联动</p>' +
      '<div class="sp-titleline">' +
      '<div class="sp-picker">' +
      '<button type="button" class="sp-picker-btn" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="sp-picker-value"></span>' +
      '<span class="sp-picker-caret" aria-hidden="true"></span>' +
      '</button>' +
      '<div class="sp-picker-menu" role="listbox" aria-label="模块" hidden></div>' +
      '</div>' +
      '<p class="sp-route"></p>' +
      '</div>' +
      '</div>' +
      '<button type="button" class="sp-collapse" data-action="collapse" aria-label="收起需求文档" title="收起">›</button>' +
      '</div>' +
      '</header>' +
      '<div class="sp-scroll"><nav class="sp-toc" aria-label="本页目录"></nav><article class="sp-doc"></article></div>' +
      '<footer class="sp-foot">' +
      '<p class="sp-count"></p>' +
      '<div class="sp-foot-row">' +
      '<button type="button" data-action="prev"></button>' +
      '<button type="button" data-action="next"></button>' +
      '</div>' +
      '</footer>'

    toggle = document.createElement('button')
    toggle.id = 'spec-toggle'
    toggle.type = 'button'
    toggle.textContent = '需求文档'
    toggle.hidden = true
    toggle.setAttribute('aria-label', '打开需求文档')

    backdrop = document.createElement('div')
    backdrop.className = 'spec-backdrop'

    root.appendChild(panel)
    root.appendChild(backdrop)
    root.appendChild(toggle)

    scrollEl = root.querySelector('.sp-scroll')
    tocEl = root.querySelector('.sp-toc')
    docEl = root.querySelector('.sp-doc')
    routeEl = root.querySelector('.sp-route')
    pickerEl = root.querySelector('.sp-picker')
    pickerBtn = root.querySelector('.sp-picker-btn')
    pickerValue = root.querySelector('.sp-picker-value')
    pickerMenu = root.querySelector('.sp-picker-menu')
    countEl = root.querySelector('.sp-count')
    prevBtn = root.querySelector('[data-action="prev"]')
    nextBtn = root.querySelector('[data-action="next"]')

    buildPicker()

    panel.addEventListener('click', function (event) {
      var tocTarget = event.target.closest('.sp-toc-link')
      if (tocTarget) {
        event.preventDefault()
        var target = shadow.getElementById(tocTarget.getAttribute('data-target'))
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }

      var action = event.target.closest('[data-action]')
      if (!action) return
      var name = action.getAttribute('data-action')
      if (name === 'collapse') {
        setOpen(false)
        return
      }
      var index = data.modules.findIndex(function (item) {
        return item.id === currentId
      })
      if (name === 'prev' && index > 0) renderModule(data.modules[index - 1].id)
      if (name === 'next' && index < data.modules.length - 1) {
        renderModule(data.modules[index + 1].id)
      }
    })

    pickerBtn.addEventListener('click', function (event) {
      event.stopPropagation()
      setPickerOpen(!pickerOpen)
    })

    pickerMenu.addEventListener('click', function (event) {
      var item = event.target.closest('.sp-picker-item')
      if (!item) return
      renderModule(item.getAttribute('data-id'))
      setPickerOpen(false)
    })

    document.addEventListener('click', function (event) {
      if (!pickerOpen) return
      var path = typeof event.composedPath === 'function' ? event.composedPath() : []
      if (path.indexOf(pickerEl) === -1) setPickerOpen(false)
    })

    toggle.addEventListener('click', function () {
      setOpen(true)
    })

    backdrop.addEventListener('click', function () {
      setOpen(false)
    })

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && pickerOpen) {
        setPickerOpen(false)
        return
      }
      if (event.key === 'Escape' && open && mode === 'drawer') setOpen(false)
    })

    window.addEventListener('hashchange', function () {
      syncFromLocation()
      scheduleLayout()
    })
    window.addEventListener('resize', layout)

    if (window.ResizeObserver) {
      var frame = document.querySelector('[data-phone-frame]')
      if (frame) new ResizeObserver(layout).observe(frame)
    }
  }

  function showError(message) {
    var root = ensureShadow('')
    var box = document.createElement('aside')
    box.id = 'spec-panel'
    box.setAttribute('data-mode', 'docked')
    box.setAttribute('data-open', 'true')
    box.setAttribute(
      'style',
      'position:fixed;top:0;right:0;bottom:0;z-index:90;width:340px;padding:16px;' +
        'background:#fffdf9;border-left:1px solid #e7e1d4;color:#1f2420;' +
        'font-family:system-ui,sans-serif;font-size:12px;line-height:1.7;' +
        'box-shadow:-18px 0 44px rgba(26,35,31,.07)',
    )
    box.innerHTML =
      '<p style="margin:0 0 10px;color:#8b6d2f;font-size:10px;letter-spacing:.14em">需求文档</p>' +
      '<p style="margin:0 0 6px;font-size:16px;font-weight:700">加载失败</p>' +
      '<p style="color:#b42318">' +
      escapeHtml(message) +
      '</p><p style="color:#77807a">请通过发布地址访问 doc.html，不要直接用本地文件打开。</p>'
    root.appendChild(box)
  }

  function load() {
    var docUrl = new URL('./spec/docs.json', window.location.href)
    var cssUrl = new URL('./spec/panel.css', window.location.href)
    if (version) {
      docUrl.searchParams.set('v', version)
      cssUrl.searchParams.set('v', version)
    }

    Promise.all([
      fetch(docUrl.toString(), { cache: 'no-store' }).then(function (response) {
        if (!response.ok) throw new Error('docs.json HTTP ' + response.status)
        return response.json()
      }),
      fetch(cssUrl.toString(), { cache: 'no-store' }).then(function (response) {
        if (!response.ok) throw new Error('panel.css HTTP ' + response.status)
        return response.text()
      }),
    ])
      .then(function (results) {
        data = results[0]
        var cssText = results[1]
        if (!data || !data.modules || !data.modules.length) {
          throw new Error('docs.json 没有模块')
        }
        buildShell(cssText)
        whenFrameReady(function () {
          layout()
          syncFromLocation()
          watchReviewPanelMount()
          scheduleLayout()
        })
      })
      .catch(function (error) {
        console.error('[spec] 需求文档加载失败', error)
        showError('需求文档数据加载失败：' + (error && error.message ? error.message : error))
      })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load)
  } else {
    load()
  }
})()
