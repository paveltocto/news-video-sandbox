// Doble de POST /api/media/videos. Mismo contrato que tendrá el adaptador real (axios):
//   upload(file, { onUploadProgress, signal }) -> Promise<VideoMedia>
// Errores: MediaUploadError con `key` (clave de traducción del backend).
// El "backend" simulado valida con los metadatos que el test le pasa, porque en
// jsdom no hay un parser MP4: `file.meta = { codec, durationMs, width, height, hasAudio }`.

import { VIDEO_ERROR_KEYS } from '../contracts/types'

export class MediaUploadError extends Error {
  constructor (key, { status = 400 } = {}) {
    super(key)
    this.name = 'MediaUploadError'
    this.key = key
    this.status = status
  }
}

export const MAX_BYTES = 26214400

export class MockMediaApi {
  /**
   * @param {Object} [opts]
   * @param {number} [opts.steps=4]  eventos de progreso
   * @param {number} [opts.stepMs=50]
   * @param {string|null} [opts.failWith]  fuerza un error (clave) en la próxima subida
   * @param {boolean} [opts.networkError]  fuerza un error de red en la próxima subida
   */
  constructor ({ steps = 4, stepMs = 50 } = {}) {
    this.steps = steps
    this.stepMs = stepMs
    this.nextFailure = null
    this.calls = []
    this.seq = 0
  }

  failNext (key) { this.nextFailure = key }

  upload (file, { onUploadProgress, signal } = {}) {
    this.calls.push(file)
    const failure = this.nextFailure
    this.nextFailure = null
    return new Promise((resolve, reject) => {
      let step = 0
      let timer = null
      const onAbort = () => {
        clearTimeout(timer)
        const err = new Error('canceled')
        err.name = 'AbortError'
        reject(err)
      }
      if (signal) {
        if (signal.aborted) return onAbort()
        signal.addEventListener('abort', onAbort, { once: true })
      }
      const advance = () => {
        step += 1
        if (onUploadProgress) {
          onUploadProgress({ loaded: Math.round(file.size * step / this.steps), total: file.size })
        }
        if (step < this.steps) {
          timer = setTimeout(advance, this.stepMs)
          return
        }
        if (signal) signal.removeEventListener('abort', onAbort)
        if (failure === 'network') return reject(new MediaUploadError('network', { status: 0 }))
        const key = failure || this.validate(file)
        if (key) return reject(new MediaUploadError(key))
        resolve(this.toMedia(file))
      }
      timer = setTimeout(advance, this.stepMs)
    })
  }

  /** Validación de "backend": la fuente de verdad, independiente del front. */
  validate (file) {
    const meta = file.meta || {}
    if (meta.container && meta.container !== 'mp4') return VIDEO_ERROR_KEYS.FORMAT
    if (file.size > MAX_BYTES) return VIDEO_ERROR_KEYS.TOO_LARGE
    if (meta.codec && meta.codec !== 'h264') return VIDEO_ERROR_KEYS.CODEC
    if (meta.audioCodec && meta.audioCodec !== 'aac') return VIDEO_ERROR_KEYS.CODEC
    if ((meta.durationMs ?? 0) > 15000) return VIDEO_ERROR_KEYS.TOO_LONG
    if ((meta.width ?? 0) > 1920 || (meta.height ?? 0) > 1080) return VIDEO_ERROR_KEYS.RESOLUTION
    return null
  }

  toMedia (file) {
    const meta = file.meta || {}
    const id = `media-${String(++this.seq).padStart(4, '0')}`
    return {
      mediaId: id,
      url: `https://cdn.example.test/videos/${id}.mp4`,
      sizeBytes: file.size,
      durationMs: meta.durationMs ?? 10000,
      width: meta.width ?? 1280,
      height: meta.height ?? 720,
      hasAudio: Boolean(meta.audioCodec ?? meta.hasAudio ?? true)
    }
  }
}
