import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SettingsView from '@/views/SettingsView.vue'
import { aiApi } from '@/api/ai'

vi.mock('@/api/ai', () => ({
  aiApi: {
    getSettings: vi.fn(),
    saveSettings: vi.fn(),
    resetSettings: vi.fn(),
    testConnection: vi.fn(),
    recognize: vi.fn(),
  },
}))

const NONE = { enabled: false, source: 'none', base_url: '', model: '', has_api_key: false, api_key_masked: '' }
const USER = {
  enabled: true, source: 'user', base_url: 'https://api.example.com/v1', model: 'vision-1',
  has_api_key: true, api_key_masked: '••••1234',
}

const findButton = (wrapper, text) => wrapper.findAll('button').find((b) => b.text().includes(text))

describe('SettingsView 设置页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    aiApi.getSettings.mockResolvedValue({ data: NONE })
  })

  it('挂载后显示未配置状态', async () => {
    const wrapper = mount(SettingsView)
    await flushPromises()
    expect(aiApi.getSettings).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-testid="ai-status"]').text()).toContain('未配置')
  })

  it('测试连接成功后出现模型下拉并选中第一个模型', async () => {
    aiApi.testConnection.mockResolvedValue({ data: { ok: true, models: ['m1', 'm2'] } })
    const wrapper = mount(SettingsView)
    await flushPromises()

    await wrapper.find('input[type="url"]').setValue(' https://api.example.com/v1 ')
    await wrapper.find('input[type="password"]').setValue(' sk-abc ')
    await findButton(wrapper, '测试连接并获取模型').trigger('click')
    await flushPromises()

    expect(aiApi.testConnection).toHaveBeenCalledWith({
      base_url: 'https://api.example.com/v1',
      api_key: 'sk-abc',
    })
    const select = wrapper.find('select')
    expect(select.exists()).toBe(true)
    expect(select.findAll('option').map((o) => o.text())).toEqual(['m1', 'm2'])
    expect(select.element.value).toBe('m1')
    expect(wrapper.text()).toContain('连接成功')
  })

  it('保存设置提交 base_url/key/选中的模型并提示已保存', async () => {
    aiApi.testConnection.mockResolvedValue({ data: { ok: true, models: ['m1', 'm2'] } })
    aiApi.saveSettings.mockResolvedValue({ data: USER })
    const wrapper = mount(SettingsView)
    await flushPromises()

    await wrapper.find('input[type="url"]').setValue('https://api.example.com/v1')
    await wrapper.find('input[type="password"]').setValue('sk-abc')
    await findButton(wrapper, '测试连接并获取模型').trigger('click')
    await flushPromises()
    await wrapper.find('select').setValue('m2')
    await findButton(wrapper, '保存设置').trigger('click')
    await flushPromises()

    expect(aiApi.saveSettings).toHaveBeenCalledWith({
      base_url: 'https://api.example.com/v1',
      api_key: 'sk-abc',
      model: 'm2',
    })
    expect(wrapper.text()).toContain('已保存')
    expect(wrapper.find('[data-testid="ai-status"]').text()).toContain('••••1234')
  })

  it('已保存用户配置时显示恢复 .env 默认并可调用 resetSettings', async () => {
    aiApi.getSettings.mockResolvedValue({ data: USER })
    aiApi.resetSettings.mockResolvedValue({ data: NONE })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const wrapper = mount(SettingsView)
    await flushPromises()

    expect(wrapper.find('[data-testid="ai-status"]').text()).toContain('设置页')
    const resetBtn = findButton(wrapper, '恢复 .env 默认')
    expect(resetBtn).toBeTruthy()
    await resetBtn.trigger('click')
    await flushPromises()
    expect(aiApi.resetSettings).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-testid="ai-status"]').text()).toContain('未配置')
  })
})