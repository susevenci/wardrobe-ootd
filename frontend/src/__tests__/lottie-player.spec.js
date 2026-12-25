import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import LottiePlayer from '@/components/LottiePlayer.vue'
import { recolorLottie, loadLottieData } from '@/utils/lottie'

afterEach(() => vi.restoreAllMocks())

describe('recolorLottie', () => {
  it('把 hanger 的黑/白/橙替换为品牌色且不修改原对象', () => {
    const src = { layers: [{ c: { k: [0, 0, 0, 1] } }] }
    const out = recolorLottie(src, 'hanger')
    expect(out.layers[0].c.k).not.toEqual([0, 0, 0, 1])
    expect(src.layers[0].c.k).toEqual([0, 0, 0, 1])
  })

  it('把 success 的绿/白替换为橄榄绿与米白', () => {
    const src = { layers: [{ c: { k: [0.301960784314, 0.937254961799, 0.188235309077, 1] } }] }
    const out = recolorLottie(src, 'success')
    expect(out.layers[0].c.k[0]).toBeCloseTo(95 / 255, 2)
    expect(out.layers[0].c.k[1]).toBeCloseTo(102 / 255, 2)
  })

  it('loadLottieData 返回重映射后的独立数据', () => {
    const a = loadLottieData('hanger')
    const b = loadLottieData('hanger')
    expect(a).not.toBe(b)
    expect(a.layers.length).toBeGreaterThan(0)
  })
})

describe('LottiePlayer', () => {
  it('reduced-motion 下不加载 lottie，渲染静态图标', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    )
    const w = mount(LottiePlayer, { props: { name: 'hanger' } })
    await w.vm.$nextTick()
    expect(w.find('.app-icon').exists()).toBe(true)
    expect(w.find('.lottie-box').exists()).toBe(true)
  })

  it('普通环境挂载后卸载不抛错', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    )
    const w = mount(LottiePlayer, { props: { name: 'success' } })
    await w.vm.$nextTick()
    expect(() => w.unmount()).not.toThrow()
  })
})
