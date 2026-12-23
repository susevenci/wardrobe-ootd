import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ToastHost from '@/components/ToastHost.vue'
import { useToast, toastItems } from '@/composables/useToast'

describe('ToastHost', () => {
  beforeEach(() => {
    toastItems.value = []
  })

  it('success 显示成功提示，error 显示错误样式', async () => {
    const w = mount(ToastHost)
    const toast = useToast()
    toast.success('已保存')
    await nextTick()
    expect(w.find('.toast').exists()).toBe(true)
    expect(w.find('.toast').text()).toContain('已保存')

    toast.error('出错了')
    await nextTick()
    expect(w.find('.toast.is-error').exists()).toBe(true)
    expect(w.find('.toast.is-error').text()).toContain('出错了')
  })
})
