// Validación de front para dar feedback inmediato. El backend es la fuente de verdad.
// Orden: formato -> tamaño -> reproducible (lee metadatos) -> duración -> resolución.
// Las funciones *Validator son compatibles con validadores async estilo Vuelidate
// (reciben el valor y devuelven boolean / Promise<boolean>), como CustomValidators.fileDimensions.

import { NEWS_VIDEO } from './constants'
import { readVideoMetadata } from './readVideoMetadata'
import { VIDEO_ERROR_KEYS } from './errorKeys'

// ---------- reglas puras ----------

/** `.mp4` y `video/mp4`. Se acepta MIME vacío (Windows a veces no lo informa); el backend revisa la firma. */
export function isMp4File(file, cfg = NEWS_VIDEO) {
  if (!file || typeof file.name !== 'string') return false
  const name = file.name.toLowerCase()
  const extOk = cfg.accept.some(ext => name.endsWith(ext))
  const typeOk = file.type === '' || cfg.mimeType.includes(file.type)
  return extOk && typeOk
}

export function isWithinSize(file, cfg = NEWS_VIDEO) {
  return Boolean(file) && file.size <= cfg.maxSizeBytes
}

export function isWithinDuration(meta, cfg = NEWS_VIDEO) {
  return meta.durationSec <= cfg.maxDurationSec + cfg.durationToleranceSec
}

export function isWithinResolution(meta, cfg = NEWS_VIDEO) {
  const { width, height } = meta
  if (width <= cfg.maxWidth && height <= cfg.maxHeight) return true
  return cfg.allowPortrait && width <= cfg.maxHeight && height <= cfg.maxWidth
}

// ---------- metadatos memorizados por archivo ----------
// Varios validadores async sobre el mismo File comparten una sola lectura del <video>.

let metadataCache = new WeakMap()

export function getVideoMetadata(file, opts) {
  if (!metadataCache.has(file)) {
    const p = readVideoMetadata(file, opts)
    // si falla no se memoriza el rechazo para siempre: permite reintentar
    p.catch(() => metadataCache.delete(file))
    metadataCache.set(file, p)
  }
  return metadataCache.get(file)
}

export function resetMetadataCache() {
  metadataCache = new WeakMap()
}

// ---------- validación completa ----------

/**
 * @param {File} file
 * @param {Object} [opts]  { createVideo, timeoutMs, config }
 * @returns {Promise<{ valid: boolean, errorKey: string|null, meta: object|null }>}
 */
export async function validateNewsVideoFile(file, { config = NEWS_VIDEO, ...readOpts } = {}) {
  if (!isMp4File(file, config)) return fail(VIDEO_ERROR_KEYS.FORMAT)
  if (!isWithinSize(file, config)) return fail(VIDEO_ERROR_KEYS.TOO_LARGE)
  let meta
  try {
    meta = await getVideoMetadata(file, readOpts)
  } catch (e) {
    // El navegador no lo puede decodificar: el caso típico es un códec distinto de H.264.
    return fail(VIDEO_ERROR_KEYS.CODEC)
  }
  if (!isWithinDuration(meta, config)) return fail(VIDEO_ERROR_KEYS.TOO_LONG, meta)
  if (!isWithinResolution(meta, config)) return fail(VIDEO_ERROR_KEYS.RESOLUTION, meta)
  return { valid: true, errorKey: null, meta }
}

function fail(errorKey, meta = null) {
  return { valid: false, errorKey, meta }
}

// ---------- validadores estilo CustomValidators ----------

const empty = v => v == null || v === ''

export const videoFileType =
  (cfg = NEWS_VIDEO) =>
  file =>
    empty(file) || isMp4File(file, cfg)

export const videoMaxSize =
  (cfg = NEWS_VIDEO) =>
  file =>
    empty(file) || isWithinSize(file, cfg)

export const videoPlayable =
  (opts = {}) =>
  async file => {
    if (empty(file)) return true
    try {
      await getVideoMetadata(file, opts)
      return true
    } catch {
      return false
    }
  }

export const videoDuration =
  (maxSec = NEWS_VIDEO.maxDurationSec, opts = {}) =>
  async file => {
    if (empty(file)) return true
    try {
      const meta = await getVideoMetadata(file, opts)
      return isWithinDuration(meta, { ...NEWS_VIDEO, maxDurationSec: maxSec })
    } catch {
      return true // si no es reproducible, lo informa videoPlayable
    }
  }

export const videoResolution =
  (opts = {}) =>
  async file => {
    if (empty(file)) return true
    try {
      return isWithinResolution(await getVideoMetadata(file, opts))
    } catch {
      return true
    }
  }
