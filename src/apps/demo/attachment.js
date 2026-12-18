/**
 * 附件凭证本地压缩：入库 / 出库单据的凭证照片以 base64 随单据保存，
 * 与商品图片上传同一套压缩口径（最长边 900px，JPEG 0.82）。
 */

const MAX_IMAGE_SIDE = 900

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function compressImage(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}

export async function compressImageFiles(files) {
  const list = [...files]
  const results = []
  for (const file of list) {
    if (!file.type.startsWith('image/')) continue
    if (file.size > 5 * 1024 * 1024) continue
    results.push(await compressImage(await readFileAsDataUrl(file)))
  }
  return results
}
