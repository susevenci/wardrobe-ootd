import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import BaseIcon from '@/components/BaseIcon.vue'
import { getIcon, ICON_NAMES } from '@/utils/icons'

describe('BaseIcon', () => {
  it('渲染指定图标并把黑色描边/填充规范为 currentColor', () => {
    const markup = getIcon('home')
    expect(markup).toContain('currentColor')
    expect(markup).not.toMatch(/stroke="#000"/)
    expect(markup).not.toMatch(/fill="#111"/)
  })

  it('保留 fill="none" 且渲染为 aria-hidden 的 span', () => {
    expect(getIcon('home')).toContain('fill="none"')
    const w = mount(BaseIcon, { props: { name: 'home', size: '20px' } })
    expect(w.attributes('aria-hidden')).toBe('true')
    expect(w.attributes('style')).toContain('20px')
    expect(w.html()).toContain('<svg')
  })

  it('未知图标返回空字符串且不抛错', () => {
    expect(getIcon('not-exist')).toBe('')
    expect(() => mount(BaseIcon, { props: { name: 'not-exist' } })).not.toThrow()
  })

  it('导出的图标名覆盖清单里的 38 个图标', () => {
    expect(ICON_NAMES).toHaveLength(38)
    expect(ICON_NAMES).toContain('hanger')
    expect(ICON_NAMES).toContain('handbag')
  })
})