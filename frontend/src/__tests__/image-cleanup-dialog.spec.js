import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ImageCleanupDialog from '@/components/ImageCleanupDialog.vue'

describe('ImageCleanupDialog 图片清理弹窗', () => {
  it('open=false 不渲染弹窗；open=true 渲染标题与工具栏，点取消 emit cancel', async () => {
    const w = mount(ImageCleanupDialog, { props: { open: false, source: null }, global: { stubs: { teleport: true } } })
    expect(w.find('.cleanup-dialog').exists()).toBe(false)
    await w.setProps({ open: true })
    expect(w.find('.cleanup-title').text()).toBe('清理图片')
    for (const sel of ['.cleanup-tool-eraser', '.cleanup-tool-restore', '.cleanup-tool-rect', '.cleanup-tool-keep-rect', '.cleanup-tool-lasso', '.cleanup-brush', '.cleanup-undo', '.cleanup-redo', '.cleanup-auto', '.cleanup-original', '.cleanup-keep-main', '.cleanup-confirm', '.cleanup-cancel']) {
      expect(w.find(sel).exists()).toBe(true)
    }
    expect(w.find('.cleanup-brush').attributes('min')).toBe('8')
    expect(w.find('.cleanup-brush').attributes('max')).toBe('120')
    await w.find('.cleanup-cancel').trigger('click')
    expect(w.emitted('cancel')).toHaveLength(1)
  })

  it('切到套索抠图显示操作提示，切回橡皮擦隐藏', async () => {
    const w = mount(ImageCleanupDialog, { props: { open: true, source: null }, global: { stubs: { teleport: true } } })
    expect(w.find('.cleanup-lasso-hint').exists()).toBe(false)
    await w.find('.cleanup-tool-lasso').trigger('click')
    expect(w.find('.cleanup-tool-lasso').attributes('aria-pressed')).toBe('true')
    expect(w.find('.cleanup-lasso-hint').exists()).toBe(true)
    await w.find('.cleanup-tool-eraser').trigger('click')
    expect(w.find('.cleanup-lasso-hint').exists()).toBe(false)
  })

  it('无 source 或读取像素失败（jsdom 无 Canvas 2D）时显示错误/禁用确认，且不崩溃', async () => {
    const w = mount(ImageCleanupDialog, { props: { open: true, source: null }, global: { stubs: { teleport: true } } })
    await flushPromises()
    expect(w.find('.cleanup-confirm').attributes('disabled')).toBeDefined()
    expect(w.find('.cleanup-error').exists() || w.find('.cleanup-status').exists()).toBe(true)
    await w.find('.cleanup-close').trigger('click')
    expect(w.emitted('cancel')).toHaveLength(1)
  })
})
