// Adaptador real de subida: POST api/media/videos con el `http` del front.
// upload(file, { onUploadProgress, signal }) -> Promise<VideoMedia>
// Errores: `name === 'AbortError'` al cancelar; si no, `key` con la clave a traducir
// ('network', una clave `beError*` del backend o 'newsVideoUploadFailed').

import axios from 'axios'
import { http } from '@/http'

const url = 'api/media/videos'

function canceledError() {
  const error = new Error('canceled')
  error.name = 'AbortError'
  return error
}

function uploadError(key) {
  const error = new Error(key)
  error.key = key
  return error
}

// `http` rechaza con distintas formas según el cuerpo que devuelva el backend.
function backendKey(error) {
  const candidates = [
    error,
    error && error.message,
    error && error.errorCode,
    error && error.detail,
    error && error.messages && error.messages[0]
  ]
  return candidates.find(value => typeof value === 'string' && value.startsWith('beError'))
}

export default {
  async upload(file, { onUploadProgress, signal } = {}) {
    if (signal && signal.aborted) throw canceledError()
    // axios 0.21 no admite `signal`: se traduce a CancelToken.
    const source = axios.CancelToken.source()
    const abort = () => source.cancel()
    if (signal) signal.addEventListener('abort', abort)

    const formData = new FormData()
    formData.append('file', file)
    try {
      return await http.post(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data;' },
        onUploadProgress,
        cancelToken: source.token
      })
    } catch (error) {
      if (signal && signal.aborted) throw canceledError()
      // Sin respuesta, el interceptor de `http` falla con TypeError.
      if (error instanceof TypeError) throw uploadError('network')
      throw uploadError(backendKey(error) || 'newsVideoUploadFailed')
    } finally {
      if (signal) signal.removeEventListener('abort', abort)
    }
  }
}
