// Adaptador de prueba: mismo contrato que MockMediaApi, pero hace un POST real
// a /api/media/videos (lo atiende e2e/server.mjs). Así el E2E puede contar requests.
export function createXhrMediaApi (endpoint = '/api/media/videos') {
  return {
    upload (file, { onUploadProgress, signal } = {}) {
      return new Promise((resolve, reject) => {
        const abort = () => { const e = new Error('canceled'); e.name = 'AbortError'; reject(e) }
        if (signal && signal.aborted) return abort()
        const xhr = new XMLHttpRequest()
        xhr.open('POST', endpoint)
        xhr.upload.onprogress = e => onUploadProgress && onUploadProgress({ loaded: e.loaded, total: e.total })
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText))
          else { const e = new Error('upload'); e.key = JSON.parse(xhr.responseText || '{}').key; reject(e) }
        }
        xhr.onerror = () => { const e = new Error('network'); e.key = 'network'; reject(e) }
        if (signal) signal.addEventListener('abort', () => { xhr.abort(); abort() })
        const form = new FormData()
        form.append('file', file)
        xhr.send(form)
      })
    }
  }
}
