// 规则推荐引擎：纯函数，便于单测与讲解。
export const LAYER_WEIGHT = { base: 0, regular: 1, outer: 2, na: 1 }
export const NEUTRALS = new Set(['white', 'black', 'gray', 'beige', 'blue'])
const SLOTS = ['top', 'bottom', 'shoes', 'accessory']

// 各季节每个部位的目标层数 [min, max]
const LAYER_TARGETS = {
  winter: { top: [2, 3], bottom: [1, 2], shoes: [1, 1], accessory: [0, 1] },
  autumn: { top: [1, 2], bottom: [1, 1], shoes: [1, 1], accessory: [0, 1] },
  spring: { top: [1, 2], bottom: [1, 1], shoes: [1, 1], accessory: [0, 1] },
  summer: { top: [1, 1], bottom: [1, 1], shoes: [1, 1], accessory: [0, 1] },
}

// 筛选值为 'all' 表示「不限」，匹配所有；否则匹配目标值或百搭('all')衣服
const matches = (g, season, occasion) => {
  const seasonOk = season === 'all' || g.season === season || g.season === 'all'
  const occasionOk = occasion === 'all' || g.occasion === occasion || g.occasion === 'all'
  return seasonOk && occasionOk
}

// 颜色协调：加入候选后非中性主色不超过 3 种
const colorOk = (chosen, candidate) => {
  if (NEUTRALS.has(candidate.color)) return true
  const colors = new Set(chosen.map((c) => c.color).filter((c) => !NEUTRALS.has(c)))
  colors.add(candidate.color)
  return colors.size <= 3
}

// 带种子的伪随机洗牌：同一输入可复现，便于测试
function shuffle(list, seed) {
  const arr = [...list]
  let s = seed
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const j = s % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function pickForSlot(candidates, slot, season, seed) {
  const [min, max] = LAYER_TARGETS[season]?.[slot] || [1, 1]
  // 按 layer 权重升序（底层→外层），同权重内洗牌制造变化
  const sorted = [...candidates].sort((a, b) => LAYER_WEIGHT[a.layer] - LAYER_WEIGHT[b.layer])
  const byLayer = new Map()
  for (const g of sorted) {
    if (!byLayer.has(g.layer)) byLayer.set(g.layer, [])
    byLayer.get(g.layer).push(g)
  }
  for (const [layer, list] of byLayer) byLayer.set(layer, shuffle(list, seed + layer.length))

  const target = min + (max > min ? seed % (max - min + 1) : 0)
  const chosen = []
  // 优先保证最外层（outer）出现：冬季若存在 outer，至少取一件
  const outerList = byLayer.get('outer') || []
  if (max >= 2 && outerList.length && target >= 2) chosen.push(outerList[0])

  const pool = shuffle(sorted, seed + slot.length)
  for (const g of pool) {
    if (chosen.length >= target) break
    if (chosen.some((c) => c.id === g.id)) continue
    if (!colorOk(chosen, g)) continue
    chosen.push(g)
  }
  // 恢复层序：按 layer 权重升序，sort_order = 索引
  chosen.sort((a, b) => LAYER_WEIGHT[a.layer] - LAYER_WEIGHT[b.layer])
  return chosen.map((g, index) => ({
    garment_id: g.id,
    slot,
    sort_order: index,
    name: g.name,
    image_url: g.image_url,
    color: g.color,
    layer: g.layer,
  }))
}

export function recommend(garments, { season = 'all', occasion = 'all', count = 3 } = {}) {
  const candidates = garments.filter((g) => matches(g, season, occasion))
  const grouped = Object.fromEntries(SLOTS.map((s) => [s, candidates.filter((g) => g.slot === s)]))
  // 完全没有候选时返回空
  if (!candidates.length) return []

  const results = []
  const seen = new Set()
  for (let seed = 1; seed <= count * 4 && results.length < count; seed++) {
    const items = []
    for (const slot of SLOTS) {
      items.push(...pickForSlot(grouped[slot], slot, season, seed))
    }
    if (!items.length) continue
    const key = items.map((i) => i.garment_id).sort((a, b) => a - b).join('-')
    if (seen.has(key)) continue
    seen.add(key)
    results.push({ name: `推荐搭配 ${results.length + 1}`, season, occasion, items })
  }
  return results
}
