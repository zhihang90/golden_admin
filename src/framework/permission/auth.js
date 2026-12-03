import { reactive, computed } from 'vue'
import { md5 } from '../utils/md5.js'

/**
 * 角色预设：接入真实后端时，用接口返回的 permissions 替换 setRole 的逻辑即可。
 * 权限码约定：<域>:<动作>，例如 user:view / user:create / user:delete
 */
const ROLE_PRESETS = {
  admin: {
    label: '管理员',
    permissions: ['*'],
  },
  viewer: {
    label: '只读访客',
    permissions: [
      'org:view',
      'user:view',
      'role:view',
      'menu:view',
      'components:view',
      'agreement:view',
      'dict:view',
      'notice:view',
    ],
  },
}

/**
 * 演示账号：密码只保存 MD5 摘要，源码中不出现明文口令。
 * remember=true 写入 localStorage，否则写入 sessionStorage。
 */
const LOGIN_ACCOUNTS = [
  { account: 'admin', passwordMd5: '0192023a7bbd73250516f069df18b500', role: 'admin', name: '系统管理员', department: '平台运营部' },
]

const SESSION_KEY = 'anshenghua-gold-admin:session'

const state = reactive({
  loggedIn: false,
  role: 'admin',
  user: { name: '系统管理员', department: '平台运营部' },
  permissions: [...(ROLE_PRESETS.admin.permissions || [])],
})

function hasPermission(code) {
  if (!code) return true
  const list = state.permissions
  if (list.includes('*')) return true
  if (Array.isArray(code)) return code.some((item) => list.includes(item))
  return list.includes(code)
}

function hasRole(roles) {
  if (!roles) return true
  const list = Array.isArray(roles) ? roles : [roles]
  return list.includes(state.role)
}

function setRole(role) {
  const preset = ROLE_PRESETS[role]
  if (!preset) return
  state.role = role
  state.permissions = [...(preset.permissions || [])]
}

function applySession(session) {
  const preset = ROLE_PRESETS[session?.role]
  if (!preset) return false
  state.loggedIn = true
  state.role = session.role
  state.permissions = [...(preset.permissions || [])]
  state.user = {
    name: session.name || state.user.name,
    department: session.department || state.user.department,
  }
  return true
}

function clearSession() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
}

/** 演示短信验证码：接入真实短信服务后由后端校验 */
const DEMO_SMS_CODE = '123456'

function establishSession(session, remember = true) {
  if (!applySession(session)) {
    return { ok: false, message: '当前账号未分配角色，请联系管理员' }
  }
  if (typeof window !== 'undefined') {
    const keep = remember ? localStorage : sessionStorage
    const drop = remember ? sessionStorage : localStorage
    keep.setItem(SESSION_KEY, JSON.stringify(session))
    drop.removeItem(SESSION_KEY)
  }
  return { ok: true }
}

/** 登录：密码经 MD5 散列后与摘要比对，返回 { ok, message }，页面据此展示行内错误 */
function login({ account, password, remember = true } = {}) {
  const hit = LOGIN_ACCOUNTS.find((item) => item.account === String(account || '').trim())
  if (!hit || hit.passwordMd5 !== md5(password)) {
    return { ok: false, message: '账号或密码错误，请重新输入' }
  }
  const session = {
    account: hit.account,
    role: hit.role,
    name: hit.name,
    department: hit.department,
  }
  return establishSession(session, remember)
}

/** 手机验证码登录：演示环境校验固定验证码，成功后复用管理员会话 */
function loginByOtp({ phone, code, remember = true } = {}) {
  const value = String(phone || '').trim()
  if (!/^1[3-9]\d{9}$/.test(value)) {
    return { ok: false, message: '请输入正确的 11 位手机号' }
  }
  if (String(code || '').trim() !== DEMO_SMS_CODE) {
    return { ok: false, message: '验证码错误，请重新输入' }
  }
  const hit = LOGIN_ACCOUNTS[0]
  return establishSession(
    { account: value, role: hit.role, name: hit.name, department: hit.department },
    remember,
  )
}

/** 微信扫码登录：真实环境由扫码回调换取会话，演示环境直接复用管理员会话 */
function loginByQr({ remember = true } = {}) {
  const hit = LOGIN_ACCOUNTS[0]
  return establishSession(
    { account: hit.account, role: hit.role, name: hit.name, department: hit.department },
    remember,
  )
}

function logout() {
  state.loggedIn = false
  clearSession()
}

/** 应用入口调用一次：恢复上次登录的会话 */
export function initAuth() {
  if (typeof window === 'undefined') return
  const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY)
  if (!raw) return
  try {
    if (!applySession(JSON.parse(raw))) clearSession()
  } catch {
    clearSession()
  }
}

/** 菜单 / 按钮共用的判断入口 */
export function canAccess(item) {
  if (!item) return true
  if (!hasRole(item.roles)) return false
  return hasPermission(item.permission)
}

export function useAuth() {
  const roleLabel = computed(() => ROLE_PRESETS[state.role]?.label || state.role)
  return {
    state,
    roleLabel,
    hasPermission,
    hasRole,
    canAccess,
    setRole,
    login,
    loginByOtp,
    loginByQr,
    logout,
  }
}
