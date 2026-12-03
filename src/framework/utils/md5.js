/**
 * MD5 摘要的零依赖精简实现。
 * 仅用于原型站点的访问口令散列：源码只保存 MD5 摘要，登录时对输入做同样散列后比对，
 * 避免明文口令直接出现在代码里。MD5 不构成真实安全方案，接真实后端后应由服务端校验。
 */

// 每轮循环左移位数（RFC 1321）
const SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]

// K[i] = floor(abs(sin(i + 1)) * 2^32)
const TABLE = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32))

function leftRotate(value, shift) {
  return (value << shift) | (value >>> (32 - shift))
}

function toHex(word) {
  let hex = ''
  for (let i = 0; i < 4; i++) {
    hex += ((word >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')
  }
  return hex
}

export function md5(input) {
  // 先按 UTF-8 编码，保证中英文混排结果一致
  const text = unescape(encodeURIComponent(String(input ?? '')))
  const bytes = []
  for (let i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i))

  // 追加 0x80，补齐到 56 mod 64，再追加 8 字节原始位长（小端）
  const bitLen = bytes.length * 8
  bytes.push(0x80)
  while (bytes.length % 64 !== 56) bytes.push(0)
  const lenLo = bitLen >>> 0
  const lenHi = Math.floor(bitLen / 2 ** 32)
  for (let i = 0; i < 4; i++) bytes.push((lenLo >>> (i * 8)) & 0xff)
  for (let i = 0; i < 4; i++) bytes.push((lenHi >>> (i * 8)) & 0xff)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  for (let chunk = 0; chunk < bytes.length; chunk += 64) {
    const words = []
    for (let i = 0; i < 16; i++) {
      const j = chunk + i * 4
      words[i] = bytes[j] | (bytes[j + 1] << 8) | (bytes[j + 2] << 16) | (bytes[j + 3] << 24)
    }
    let [A, B, C, D] = [a0, b0, c0, d0]
    for (let i = 0; i < 64; i++) {
      let F, g
      const round = Math.floor(i / 16)
      if (round === 0) {
        F = (B & C) | (~B & D)
        g = i
      } else if (round === 1) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (round === 2) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }
      const tmp = D
      D = C
      C = B
      B = (B + leftRotate((A + F + TABLE[i] + words[g]) | 0, SHIFTS[i])) | 0
      A = tmp
    }
    a0 = (a0 + A) | 0
    b0 = (b0 + B) | 0
    c0 = (c0 + C) | 0
    d0 = (d0 + D) | 0
  }

  return toHex(a0) + toHex(b0) + toHex(c0) + toHex(d0)
}
