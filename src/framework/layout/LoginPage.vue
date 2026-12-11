<template>
  <div class="login-page">
    <header class="login-brand">
      <div class="brand-mark">{{ brand.logo || '安' }}</div>
      <div class="brand-text">
        <strong>{{ brand.name || '安盛华黄金' }}</strong>
        <span>ANSHENGHUA GOLD</span>
      </div>
    </header>

    <main class="login-layout">
      <section class="login-promo" aria-hidden="true">
        <h1 class="promo-title">企业购金<span class="promo-accent">更安心</span></h1>
        <ul class="promo-checks">
          <li v-for="item in features" :key="item">{{ item }}</li>
        </ul>
        <svg class="promo-visual" viewBox="0 0 380 280" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="goldDeep" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#f4d585" />
              <stop offset="1" stop-color="#d6a23c" />
            </linearGradient>
            <linearGradient id="goldLight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#ffe8ae" />
              <stop offset="1" stop-color="#e9c069" />
            </linearGradient>
            <linearGradient id="boxFace" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#fff8ea" />
              <stop offset="1" stop-color="#f2ddb4" />
            </linearGradient>
          </defs>
          <ellipse cx="190" cy="252" rx="126" ry="14" fill="#e8d8b4" opacity=".55" />
          <path d="M118 96l72-26 72 26-12 36H130z" fill="url(#goldLight)" opacity=".9" />
          <g transform="translate(124 166)">
            <path d="M0 22l16-12h96l16 12-16 12H16z" fill="url(#goldDeep)" />
            <path d="M16 10h96l16 12-16-2H32z" fill="#ffeec0" />
          </g>
          <g transform="translate(138 140)">
            <path d="M0 22l16-12h84l16 12-16 12H16z" fill="url(#goldDeep)" />
            <path d="M16 10h84l16 12-16-2H32z" fill="#ffeec0" />
          </g>
          <g transform="translate(156 114)">
            <path d="M0 20l14-10h72l14 10-14 10H14z" fill="url(#goldLight)" />
            <path d="M14 10h72l14 10-14-2H28z" fill="#fff3d0" />
          </g>
          <path d="M108 164l82 30 82-30-10 76a10 10 0 0 1-6 8l-66 22-66-22a10 10 0 0 1-6-8z" fill="url(#boxFace)" />
          <path d="M108 164l82 30 82-30" stroke="#e8c987" stroke-width="3" />
          <path d="M190 194v70" stroke="#e6b64f" stroke-width="10" opacity=".75" stroke-linecap="round" />
          <path d="M190 158c-28-24-50-15-50 5 0 18 22 22 50 12" fill="#f1ca6c" />
          <path d="M190 158c28-24 50-15 50 5 0 18-22 22-50 12" fill="#e7bd63" />
          <circle cx="190" cy="166" r="9" fill="#ffe8ae" />
          <path d="M84 84l10 4 4 10 4-10 10-4-10-4-4-10-4 10z" fill="#f0cd7d" opacity=".9" />
          <path d="M292 118l8 3 3 8 3-8 8-3-8-3-3-8-3 8z" fill="#f0cd7d" opacity=".8" />
          <circle cx="86" cy="180" r="4" fill="#e9c069" opacity=".7" />
          <circle cx="300" cy="206" r="5" fill="#e9c069" opacity=".55" />
        </svg>
      </section>

      <section class="login-card">
        <h2 class="card-title">{{ title }}</h2>

        <div class="login-tabs" role="tablist" aria-label="登录方式">
          <button
            type="button"
            role="tab"
            class="login-tab"
            :class="{ active: mode === 'qr' }"
            :aria-selected="mode === 'qr'"
            @click="switchMode('qr')"
          >
            扫码登录
          </button>
          <button
            type="button"
            role="tab"
            class="login-tab"
            :class="{ active: mode === 'otp' }"
            :aria-selected="mode === 'otp'"
            @click="switchMode('otp')"
          >
            验证码登录
          </button>
        </div>

        <div v-if="mode === 'qr'" class="qr-panel">
          <div class="qr-code">
            <div class="qr-grid" :style="{ gridTemplateColumns: `repeat(${QR_SIZE}, 1fr)` }" aria-hidden="true">
              <span v-for="(on, index) in qrCells" :key="index" :class="{ on }"></span>
            </div>
            <span class="qr-badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="#fff">
                <path d="M12 3.4C6.8 3.4 2.6 6.9 2.6 11.2c0 2.3 1.3 4.4 3.3 6.1l-.8 3 3.4-1.8c1.1.3 2.3.5 3.5.5 5.2 0 9.4-3.5 9.4-7.8S17.2 3.4 12 3.4Z" />
                <circle cx="8.9" cy="10.5" r="1.15" fill="#07c160" />
                <circle cx="15.1" cy="10.5" r="1.15" fill="#07c160" />
              </svg>
            </span>

            <div v-if="qrStatus !== 'active'" class="qr-mask">
              <template v-if="qrStatus === 'expired'">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.3 5.6" />
                  <path d="M20 5v6h-6" />
                </svg>
                <p>二维码已过期</p>
                <button type="button" class="btn btn-primary qr-refresh" @click="refreshQr">刷新二维码</button>
              </template>
              <template v-else>
                <span class="spinner mask-spinner"></span>
                <p>扫描成功，请在手机端确认</p>
              </template>
            </div>
          </div>

          <p class="qr-caption">
            请使用微信扫描二维码
            <button type="button" class="link-btn" @click="refreshQr">刷新</button>
          </p>
          <button v-if="qrStatus === 'active'" type="button" class="link-btn qr-demo" @click="simulateScan">
            演示：模拟扫码成功
          </button>
        </div>

        <form v-else class="login-form" @submit.prevent="submitOtp">
          <div class="field">
            <label for="login-phone">手机号</label>
            <input
              id="login-phone"
              v-model="form.phone"
              class="form-control login-input"
              type="tel"
              inputmode="numeric"
              maxlength="11"
              autocomplete="tel"
              placeholder="请输入企业管理员手机号"
              @input="fieldErrors.phone = ''"
            />
            <p v-if="fieldErrors.phone" class="field-error">{{ fieldErrors.phone }}</p>
          </div>

          <div class="field">
            <label for="login-code">短信验证码</label>
            <div class="code-row">
              <input
                id="login-code"
                v-model="form.code"
                class="form-control login-input"
                type="text"
                inputmode="numeric"
                maxlength="6"
                autocomplete="one-time-code"
                placeholder="请输入 6 位验证码"
                @input="fieldErrors.code = ''"
              />
              <button
                type="button"
                class="btn code-btn"
                :disabled="countdown > 0 || sending"
                @click="sendCode"
              >
                {{ sending ? '发送中…' : countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
              </button>
            </div>
            <p v-if="fieldErrors.code" class="field-error">{{ fieldErrors.code }}</p>
            <p v-else-if="hint" class="form-hint">{{ hint }}</p>
          </div>

          <label class="remember">
            <input v-model="form.remember" type="checkbox" />
            <span>记住登录状态</span>
          </label>

          <p v-if="error" class="form-error">{{ error }}</p>

          <button class="btn btn-primary login-submit" type="submit" :disabled="submitting">
            <span v-if="submitting" class="spinner login-spinner"></span>
            {{ submitting ? '登录中…' : '登录' }}
          </button>
        </form>

        <p class="card-foot-tip">企业账号由管理员统一开通，登录即表示同意《平台服务协议》与《隐私政策》</p>
      </section>
    </main>

    <footer class="login-footer">© 2026 {{ brand.name || '安盛华·黄金业务经营管理系统' }} · 黄金销售业务管理平台</footer>
  </div>
</template>

<script setup>
/**
 * 登录页（框架层）：左侧品牌宣传区 + 右侧登录卡片。
 * - 支持微信扫码登录与手机验证码登录两种方式，由 permission/auth.js 提供登录能力
 * - 扫码区为原型演示：二维码由本地算法绘制，可模拟扫码成功
 * - 接入真实后端时替换 loginByQr / loginByOtp 的实现即可，页面结构不变
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../permission/auth.js'

const props = defineProps({
  brand: { type: Object, default: () => ({}) },
  homePath: { type: String, default: '/' },
  title: { type: String, default: '登录安盛华黄金' },
})

const features = ['企业实名认证专享额度', '金价实时同步、报价透明', '订单与结算全流程可追溯']

const QR_SIZE = 25
const QR_TTL = 120000
const OTP_TTL = 60

const route = useRoute()
const router = useRouter()
const { loginByOtp, loginByQr } = useAuth()

const mode = ref('qr')
const form = reactive({ phone: '', code: '', remember: true })
const fieldErrors = reactive({ phone: '', code: '' })
const error = ref('')
const hint = ref('')
const submitting = ref(false)
const sending = ref(false)
const countdown = ref(0)

const qrStatus = ref('active')
const qrSeed = ref(1)
let qrTimer = null
let scanTimer = null
let countdownTimer = null

/** 本地绘制二维码点阵（固定三处定位角），仅用于原型展示 */
function buildQrMatrix(seed) {
  let state = (seed % 9973) + 7
  const random = () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
  const finderAt = (row, col) => {
    const origins = [
      [0, 0],
      [0, 18],
      [18, 0],
    ]
    for (const [top, left] of origins) {
      const dr = row - top
      const dc = col - left
      if (dr < 0 || dr > 6 || dc < 0 || dc > 6) continue
      const border = dr === 0 || dr === 6 || dc === 0 || dc === 6
      const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
      return border || center
    }
    return null
  }
  const cells = []
  for (let row = 0; row < QR_SIZE; row += 1) {
    for (let col = 0; col < QR_SIZE; col += 1) {
      const fixed = finderAt(row, col)
      cells.push(fixed === null ? random() > 0.52 : fixed)
    }
  }
  return cells
}

const qrCells = computed(() => buildQrMatrix(qrSeed.value))

function clearQrTimer() {
  if (qrTimer) window.clearTimeout(qrTimer)
  qrTimer = null
}

function startQrTimer() {
  clearQrTimer()
  qrTimer = window.setTimeout(() => {
    if (qrStatus.value === 'active') qrStatus.value = 'expired'
  }, QR_TTL)
}

function refreshQr() {
  clearQrTimer()
  if (scanTimer) window.clearTimeout(scanTimer)
  scanTimer = null
  qrSeed.value = Math.floor(Math.random() * 99999) + 1
  qrStatus.value = 'active'
  error.value = ''
  startQrTimer()
}

function simulateScan() {
  if (qrStatus.value !== 'active') return
  clearQrTimer()
  qrStatus.value = 'scanned'
  scanTimer = window.setTimeout(() => {
    const result = loginByQr({ remember: form.remember })
    if (!result.ok) {
      qrStatus.value = 'expired'
      error.value = result.message
      return
    }
    redirectAfterLogin()
  }, 900)
}

function switchMode(next) {
  if (mode.value === next) return
  mode.value = next
  error.value = ''
  hint.value = ''
  fieldErrors.phone = ''
  fieldErrors.code = ''
  if (next === 'qr' && qrStatus.value === 'expired') refreshQr()
}

function maskPhone(phone) {
  return phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
}

function sendCode() {
  fieldErrors.phone = ''
  hint.value = ''
  const phone = form.phone.trim()
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    fieldErrors.phone = '请输入正确的 11 位手机号'
    return
  }
  sending.value = true
  // 模拟短信发送耗时
  window.setTimeout(() => {
    sending.value = false
    hint.value = `验证码已发送至 ${maskPhone(phone)}，演示验证码为 123456`
    countdown.value = OTP_TTL
    if (countdownTimer) window.clearInterval(countdownTimer)
    countdownTimer = window.setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) {
        window.clearInterval(countdownTimer)
        countdownTimer = null
      }
    }, 1000)
  }, 300)
}

function submitOtp() {
  error.value = ''
  fieldErrors.phone = ''
  fieldErrors.code = ''
  const phone = form.phone.trim()
  if (!phone) {
    fieldErrors.phone = '请输入手机号'
    return
  }
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    fieldErrors.phone = '请输入正确的 11 位手机号'
    return
  }
  const code = form.code.trim()
  if (!code) {
    fieldErrors.code = '请输入短信验证码'
    return
  }
  if (!/^\d{6}$/.test(code)) {
    fieldErrors.code = '请输入 6 位数字验证码'
    return
  }
  submitting.value = true
  window.setTimeout(() => {
    const result = loginByOtp({ phone, code, remember: form.remember })
    submitting.value = false
    if (!result.ok) {
      fieldErrors.code = result.message
      return
    }
    redirectAfterLogin()
  }, 300)
}

function redirectAfterLogin() {
  const redirect = route.query.redirect
  const safeRedirect =
    typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
      ? redirect
      : props.homePath
  router.replace(safeRedirect)
}

onMounted(() => {
  refreshQr()
})

onBeforeUnmount(() => {
  clearQrTimer()
  if (scanTimer) window.clearTimeout(scanTimer)
  if (countdownTimer) window.clearInterval(countdownTimer)
})
</script>

<style scoped>
.login-page {
  /* 登录页固定为浅色外观，避免深色主题下卡片与宣传区配色错乱 */
  --bg-page: #f7f8fa;
  --bg-card: #ffffff;
  --bg-muted: #f5f7fa;
  --bg-hover: #f5f6f8;
  --text-main: #2c3039;
  --text-secondary: #4e5969;
  --text-muted: #86909c;
  --text-disabled: #c9cdd4;
  --border-color: #e5e6eb;
  --border-light: #f2f3f5;
  color-scheme: light;
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 28px 48px 20px;
  background:
    radial-gradient(1200px 620px at 68% 8%, rgba(255, 248, 232, 0.95) 0%, transparent 62%),
    linear-gradient(112deg, #f5faff 0%, #fdf8ee 52%, #f4f8fd 100%);
}

/* ---------- 顶部品牌 ---------- */
.login-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--radius-md);
  background: linear-gradient(140deg, var(--color-primary-hover), var(--color-primary));
  color: var(--text-inverse);
  font-size: var(--fs-16);
  font-weight: 700;
}
.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}
.brand-text strong {
  font-size: var(--fs-16);
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text-main);
}
.brand-text span {
  font-size: 10px;
  letter-spacing: 1.6px;
  color: var(--text-muted);
}

/* ---------- 主体布局 ---------- */
.login-layout {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 64px;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px 0;
}
.login-promo {
  flex: 1;
  max-width: 520px;
  padding-left: 24px;
}
.promo-title {
  font-size: 44px;
  font-weight: 700;
  line-height: 1.24;
  letter-spacing: 2px;
  color: var(--text-main);
}
.promo-accent {
  display: block;
  margin-top: 6px;
  background: linear-gradient(96deg, var(--color-primary-active), var(--color-primary-hover));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.promo-checks {
  display: flex;
  align-items: center;
  gap: var(--space-lg);
  margin-top: var(--space-lg);
  padding: 0;
  list-style: none;
  font-size: var(--fs-13);
  color: var(--text-secondary);
}
.promo-checks li {
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.promo-checks li::before {
  content: '';
  width: 7px;
  height: 4px;
  border-left: 1.5px solid var(--color-primary);
  border-bottom: 1.5px solid var(--color-primary);
  transform: rotate(-45deg) translateY(-1px);
}
.promo-visual {
  width: 100%;
  max-width: 380px;
  margin-top: var(--space-2xl);
  filter: drop-shadow(0 18px 26px rgba(190, 150, 70, 0.16));
}

/* ---------- 登录卡片 ---------- */
.login-card {
  width: 392px;
  max-width: 100%;
  padding: 36px 40px 0;
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  box-shadow: 0 18px 48px rgba(28, 41, 61, 0.1);
  animation: login-rise 0.4s ease-out;
  overflow: hidden;
}
@keyframes login-rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.card-title {
  font-size: var(--fs-20);
  font-weight: 600;
  color: var(--text-main);
}

/* ---------- 登录方式切换 ---------- */
.login-tabs {
  display: flex;
  gap: var(--space-2xl);
  margin-top: var(--space-xl);
  border-bottom: 1px solid var(--border-light);
}
.login-tab {
  position: relative;
  padding: 0 2px 12px;
  border: none;
  background: transparent;
  font-size: var(--fs-14);
  color: var(--text-secondary);
  cursor: pointer;
}
.login-tab::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -1px;
  width: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--color-primary);
  transform: translateX(-50%);
  transition: width 0.2s ease;
}
.login-tab:hover {
  color: var(--color-primary);
}
.login-tab.active {
  color: var(--color-primary);
  font-weight: 600;
}
.login-tab.active::after {
  width: 100%;
}

/* ---------- 扫码登录 ---------- */
.qr-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-2xl) 0 var(--space-xl);
}
.qr-code {
  position: relative;
  width: 188px;
  height: 188px;
  padding: 6px;
  background: #fff;
}
.qr-grid {
  display: grid;
  width: 100%;
  height: 100%;
}
.qr-grid span {
  background: transparent;
}
.qr-grid span.on {
  background: #1a1f2b;
}
.qr-badge {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #07c160;
  box-shadow: 0 0 0 5px #fff;
  transform: translate(-50%, -50%);
}
.qr-mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.94);
  color: var(--text-secondary);
  font-size: var(--fs-13);
}
.qr-mask p {
  margin: 0;
}
.qr-refresh {
  height: 30px;
  padding: 0 14px;
  font-size: var(--fs-12);
}
.mask-spinner {
  width: 22px;
  height: 22px;
  border-color: var(--border-base);
  border-top-color: var(--color-primary);
}
.qr-caption {
  margin-top: var(--space-lg);
  font-size: var(--fs-12);
  color: var(--text-muted);
}
.qr-caption .link-btn {
  margin-left: 6px;
}
.qr-demo {
  margin-top: var(--space-sm);
  font-size: var(--fs-12);
}
.link-btn {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--color-primary);
  font-size: var(--fs-12);
  cursor: pointer;
}
.link-btn:hover {
  color: var(--color-primary-hover);
}

/* ---------- 验证码登录 ---------- */
.login-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  padding: var(--space-xl) 0 var(--space-lg);
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field label {
  font-size: var(--fs-13);
  color: var(--text-secondary);
}
.login-input {
  height: 40px;
  font-size: var(--fs-14);
}
.code-row {
  display: flex;
  gap: var(--space-sm);
}
.code-row .login-input {
  flex: 1;
  min-width: 0;
}
.code-btn {
  flex: 0 0 auto;
  height: 40px;
  padding: 0 14px;
  font-size: var(--fs-12);
  white-space: nowrap;
}
.code-btn:disabled {
  color: var(--text-muted);
  cursor: not-allowed;
}
.field-error {
  margin: 0;
  font-size: var(--fs-12);
  color: var(--color-danger);
}
.remember {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-12);
  color: var(--text-secondary);
  cursor: pointer;
}
.remember input {
  accent-color: var(--color-primary);
  cursor: pointer;
}
.form-error,
.form-hint {
  margin: 0;
  padding: 8px 10px;
  border-radius: var(--radius-md);
  font-size: var(--fs-12);
  line-height: 1.6;
}
.form-error {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}
.form-hint {
  background: var(--bg-muted);
  color: var(--text-secondary);
}
.login-submit {
  height: 40px;
  font-size: var(--fs-14);
}
.login-spinner {
  width: 14px;
  height: 14px;
  border-color: rgba(255, 255, 255, 0.35);
  border-top-color: var(--text-inverse);
}

/* ---------- 卡片底部 ---------- */
.card-foot-tip {
  margin: var(--space-lg) -40px 0;
  padding: 14px 40px 16px;
  border-top: 1px solid var(--border-light);
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-muted);
  text-align: center;
}

/* ---------- 页脚 ---------- */
.login-footer {
  flex-shrink: 0;
  padding-top: var(--space-md);
  font-size: 11px;
  letter-spacing: 0.2px;
  color: var(--text-muted);
  text-align: center;
}

/* ---------- 响应式 ---------- */
@media (max-width: 1024px) {
  .login-page {
    padding: 22px 24px 16px;
  }
  .login-layout {
    gap: 32px;
  }
  .login-promo {
    padding-left: 0;
  }
  .promo-title {
    font-size: 36px;
  }
  .promo-checks {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-xs);
  }
}
@media (max-width: 860px) {
  .login-layout {
    flex-direction: column;
    justify-content: center;
    gap: var(--space-xl);
  }
  .login-promo {
    display: none;
  }
  .login-card {
    width: 400px;
  }
}
@media (max-height: 720px) and (min-width: 861px) {
  .promo-visual {
    max-width: 300px;
    margin-top: var(--space-lg);
  }
  .promo-title {
    font-size: 36px;
  }
  .login-card {
    padding-top: 28px;
  }
}
</style>
