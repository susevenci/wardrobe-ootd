export const SLOTS = [
  { value: 'top', label: '上装' },
  { value: 'bottom', label: '下装' },
  { value: 'shoes', label: '鞋履' },
  { value: 'accessory', label: '配饰' },
]

export const SEASONS = [
  { value: 'all', label: '百搭' },
  { value: 'spring', label: '春' },
  { value: 'summer', label: '夏' },
  { value: 'autumn', label: '秋' },
  { value: 'winter', label: '冬' },
]

export const OCCASIONS = [
  { value: 'all', label: '通用' },
  { value: 'casual', label: '休闲' },
  { value: 'work', label: '通勤' },
  { value: 'date', label: '约会' },
  { value: 'party', label: '聚会' },
  { value: 'sport', label: '运动' },
]

export const LAYERS = [
  { value: 'na', label: '不适用' },
  { value: 'base', label: '内搭' },
  { value: 'regular', label: '常规' },
  { value: 'outer', label: '外套' },
]

export const COLORS = ['white', 'black', 'gray', 'blue', 'beige', 'red', 'green', 'pink', 'brown', 'other']

export const COLOR_LABELS = {
  white: '白', black: '黑', gray: '灰', blue: '蓝', beige: '米',
  red: '红', green: '绿', pink: '粉', brown: '棕', other: '其他',
}

export const colorChip = (color) => ({
  white: '#f5f3ef', black: '#2a2622', gray: '#9a938a', blue: '#5b7fa6',
  beige: '#d8c3a5', red: '#c0584a', green: '#6f8765', pink: '#d98fa0',
  brown: '#8a6a4f', other: '#ccc',
}[color] || '#ccc')
