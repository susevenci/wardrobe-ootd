import http from './http'

export const garmentsApi = {
  list: (params) => http.get('/garments', { params }),
  get: (id) => http.get(`/garments/${id}`),
  create: (formData) => http.post('/garments', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  update: (id, formData) => http.put(`/garments/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  remove: (id) => http.delete(`/garments/${id}`),
}
