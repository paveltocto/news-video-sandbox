// Lee duración y resolución de un archivo local con un <video> oculto.
// Espera `loadeddata` (primer frame decodificado), no solo `loadedmetadata`:
// así un HEVC cuyo contenedor se lee pero que el navegador no decodifica se rechaza aquí.
// Siempre revoca el object URL y suelta el archivo.

import { NEWS_VIDEO } from './constants'

export class VideoMetadataError extends Error {
  /** @param {'unplayable'|'timeout'} reason */
  constructor(reason) {
    super(`No se pudo leer el video: ${reason}`)
    this.name = 'VideoMetadataError'
    this.reason = reason
  }
}

const defaultCreateVideo = () => document.createElement('video')

/**
 * @param {File|Blob} file
 * @param {Object} [opts]
 * @param {() => HTMLVideoElement} [opts.createVideo]
 * @param {number} [opts.timeoutMs]
 * @returns {Promise<{ durationSec: number, width: number, height: number }>}
 */
export function readVideoMetadata(
  file,
  { createVideo = defaultCreateVideo, timeoutMs = NEWS_VIDEO.metadataTimeoutMs } = {}
) {
  return new Promise((resolve, reject) => {
    const video = createVideo()
    const url = URL.createObjectURL(file)
    let timer = null
    let done = false

    const cleanup = () => {
      done = true
      clearTimeout(timer)
      video.removeEventListener('loadeddata', onData)
      video.removeEventListener('error', onError)
      video.removeAttribute('src')
      if (typeof video.load === 'function') video.load()
      URL.revokeObjectURL(url)
    }
    const onData = () => {
      if (done) return
      const meta = {
        durationSec: video.duration,
        width: video.videoWidth,
        height: video.videoHeight
      }
      cleanup()
      if (
        !Number.isFinite(meta.durationSec) ||
        meta.durationSec <= 0 ||
        !meta.width ||
        !meta.height
      ) {
        reject(new VideoMetadataError('unplayable'))
      } else {
        resolve(meta)
      }
    }
    const onError = () => {
      if (done) return
      cleanup()
      reject(new VideoMetadataError('unplayable'))
    }

    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.addEventListener('loadeddata', onData)
    video.addEventListener('error', onError)
    timer = setTimeout(() => {
      if (done) return
      cleanup()
      reject(new VideoMetadataError('timeout'))
    }, timeoutMs)
    video.src = url
  })
}
