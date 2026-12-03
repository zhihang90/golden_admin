import { computed, reactive, watch } from 'vue'

const MODE_KEY = 'anshenghua-gold-admin:theme-mode'
const BRAND_KEY = 'anshenghua-gold-admin:theme-brand'

/**
 * 品牌色预设：light / dark 两套主色 + 对应的 hover / active / soft。
 * 新增品牌色只需在此登记，切换时自动覆盖 tokens.css 中的 --color-primary 系列。
 */
const BRAND_PRESETS = [
  {
    key: 'blue',
    label: '天际蓝',
    color: '#1890ff',
    dark: '#4096ff',
    hover: '#40a9ff',
    active: '#096dd9',
    soft: '#e6f4ff',
    softDark: 'rgba(64, 150, 255, 0.16)',
  },
  {
    key: 'green',
    label: '竹青绿',
    color: '#16a34a',
    dark: '#4ade80',
    hover: '#22c55e',
    active: '#15803d',
    soft: '#f0fdf4',
    softDark: 'rgba(74, 222, 128, 0.14)',
  },
  {
    key: 'purple',
    label: '暮山紫',
    color: '#7c3aed',
    dark: '#a78bfa',
    hover: '#8b5cf6',
    active: '#6d28d9',
    soft: '#f5f3ff',
    softDark: 'rgba(167, 139, 250, 0.16)',
  },
  {
    key: 'orange',
    label: '赤霞橙',
    color: '#ea580c',
    dark: '#fb923c',
    hover: '#f97316',
    active: '#c2410c',
    soft: '#fff7ed',
    softDark: 'rgba(251, 146, 60, 0.16)',
  },
]

const THEME_MODES = [
  { key: 'light', label: '浅色' },
  { key: 'dark', label: '深色' },
  { key: 'system', label: '跟随系统' },
]

const state = reactive({
  mode: 'system', // light | dark | system
  resolved: 'light', // 实际生效的主题
  brand: 'blue',
})

let mediaQuery = null
let initialized = false

function currentBrand() {
  return BRAND_PRESETS.find((item) => item.key === state.brand) || BRAND_PRESETS[0]
}

function resolveMode() {
  if (state.mode === 'system') {
    return mediaQuery?.matches ? 'dark' : 'light'
  }
  return state.mode
}

/** 把当前模式与品牌色应用到 :root（data-theme + 内联 CSS 变量） */
function apply() {
  const resolved = resolveMode()
  state.resolved = resolved
  const root = document.documentElement
  if (resolved === 'dark') {
    root.dataset.theme = 'dark'
  } else {
    delete root.dataset.theme
  }
  const brand = currentBrand()
  const isDark = resolved === 'dark'
  root.style.setProperty('--color-primary', isDark ? brand.dark : brand.color)
  root.style.setProperty('--color-primary-hover', brand.hover)
  root.style.setProperty('--color-primary-active', brand.active)
  root.style.setProperty('--color-primary-soft', isDark ? brand.softDark : brand.soft)
}

/**
 * 在应用入口处调用一次：恢复本地偏好、监听系统主题、注册持久化。
 */
export function initTheme() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  const savedMode = localStorage.getItem(MODE_KEY)
  if (savedMode && THEME_MODES.some((item) => item.key === savedMode)) {
    state.mode = savedMode
  }
  const savedBrand = localStorage.getItem(BRAND_KEY)
  if (savedBrand && BRAND_PRESETS.some((item) => item.key === savedBrand)) {
    state.brand = savedBrand
  }

  mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  mediaQuery.addEventListener('change', () => {
    if (state.mode === 'system') apply()
  })

  watch(
    () => [state.mode, state.brand],
    () => {
      localStorage.setItem(MODE_KEY, state.mode)
      localStorage.setItem(BRAND_KEY, state.brand)
      apply()
    }
  )

  apply()
}

export function useTheme() {
  const isDark = computed(() => state.resolved === 'dark')
  const brand = computed(() => currentBrand())

  function setMode(mode) {
    if (THEME_MODES.some((item) => item.key === mode)) state.mode = mode
  }

  function setBrand(key) {
    if (BRAND_PRESETS.some((item) => item.key === key)) state.brand = key
  }

  return {
    state,
    isDark,
    brand,
    brandOptions: BRAND_PRESETS,
    modeOptions: THEME_MODES,
    setMode,
    setBrand,
  }
}
