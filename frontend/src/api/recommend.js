import http from './http'

export const recommendApi = {
  generate: (data) => http.post('/recommendations', data),
}
