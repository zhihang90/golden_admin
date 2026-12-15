import { mock } from './mock.js'

/**
 * 按字典编码读取启用中的字典项，作为页面下拉选项的统一来源。
 * 停用的字典或字典项不参与选择。
 * @param {string} code 字典编码，如 dict.pay_method
 */
export async function loadDictOptions(code) {
  const result = await mock.query('dictionaries', { page: 1, pageSize: 200 })
  const dict = result.list.find((item) => item.code === code && item.status === '启用')
  return (dict?.items || [])
    .filter((item) => item.status === '启用')
    .sort((a, b) => Number(a.sort) - Number(b.sort))
    .map((item) => ({ label: item.label, value: item.label }))
}
