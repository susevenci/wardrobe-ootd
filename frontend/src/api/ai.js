import http from './http'

export const aiApi = {
  getSettings: () => http.get('/ai/settings'),
  saveSettings: (data) => http.put('/ai/settings', data),
  resetSettings: () => http.delete('/ai/settings'),
  testConnection: (data) => http.post('/ai/test', data, { timeout: 15000 }),
  recognize: (formData) => http.post('/ai/recognize', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 45000,
  }),
}