import http from './http'

export const outfitsApi = {
  list: (params) => http.get('/outfits', { params }),
  get: (id) => http.get(`/outfits/${id}`),
  create: (data) => http.post('/outfits', data),
  update: (id, data) => http.put(`/outfits/${id}`, data),
  remove: (id) => http.delete(`/outfits/${id}`),
}
