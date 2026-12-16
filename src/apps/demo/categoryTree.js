/**
 * 商品分类层级工具：分类支持多级，所有分类下拉与列表都需要按层级展开。
 *
 * 下拉选项通过 ProSelect 的 data-depth 渲染缩进与层级连接符，
 * 因此页面只需把 depth 一并传给 option，无需自行拼接缩进空格。
 */

/** 按上级关系展开分类，返回带展示层级的顺序数组（depth 从 0 开始） */
export function orderCategoryTree(list = []) {
  const ordered = []
  const visited = new Set()
  const walk = (parentId, depth) => {
    list
      .filter((item) => String(item.parentId || 0) === String(parentId))
      .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
      .forEach((item) => {
        visited.add(String(item.id))
        ordered.push({ ...item, depth })
        walk(item.id, depth + 1)
      })
  }
  walk(0, 0)
  // 上级被筛掉或数据异常的分类按顶级兜底展示，避免从下拉中消失
  list.filter((item) => !visited.has(String(item.id))).forEach((item) => ordered.push({ ...item, depth: 0 }))
  return ordered
}

/** 下拉选项：value 为分类编码，depth 交给 ProSelect 渲染层级 */
export function categorySelectOptions(list = []) {
  return orderCategoryTree(list).map((item) => ({
    value: item.code,
    label: item.name,
    depth: item.depth,
    code: item.code,
    name: item.name,
  }))
}

/**
 * 分类筛选范围：所选分类自身及其全部下级分类的编码集合。
 * 选中一级分类时连同二级分类一起命中，选中二级分类时只命中该分类。
 */
export function categoryScope(list = [], code) {
  const scope = new Set()
  const target = list.find((item) => String(item.code) === String(code))
  if (!target) return scope
  const ids = new Set([String(target.id)])
  let changed = true
  while (changed) {
    changed = false
    list.forEach((item) => {
      if (ids.has(String(item.id))) return
      if (ids.has(String(item.parentId || 0))) {
        ids.add(String(item.id))
        changed = true
      }
    })
  }
  list.filter((item) => ids.has(String(item.id))).forEach((item) => scope.add(String(item.code)))
  return scope
}
