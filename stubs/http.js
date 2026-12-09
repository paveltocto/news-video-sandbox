// Stub de `@/http` del front: reproduce sus interceptores (sin sesión ni cabeceras de auth).
// Se copian también sus particularidades, porque el código portable tiene que convivir con ellas:
//  - solo el estado 200 resuelve; cualquier otro 2xx (p. ej. 201) se rechaza;
//  - sin respuesta (red caída o petición cancelada) el rechazo es un TypeError.
import axios from 'axios'
import qs from 'qs'

function parseError(messages) {
  if (messages) {
    if (messages instanceof Array) {
      return Promise.reject(new Error(messages[0]))
    }
    if (messages instanceof Object && messages.detail) {
      return Promise.reject(messages.detail)
    } else {
      return Promise.reject(messages)
    }
  } else {
    return Promise.reject(new Error('Error'))
  }
}

function parseBody(response) {
  if (response.status === 200) {
    if (typeof response.headers['x-pagination'] !== 'undefined') {
      response.data['pagination'] = JSON.parse(response.headers['x-pagination'])
    }
    return response.data
  } else {
    return parseError(response.data.messages)
  }
}

const instance = axios.create({
  baseURL: process.env.VUE_APP_API_BASE_URL,
  paramsSerializer: function (params) {
    return qs.stringify(params, { indices: false })
  }
})

instance.interceptors.response.use(
  response => parseBody(response),
  error => parseError(error.response.data)
)

const http = instance

export { http }
