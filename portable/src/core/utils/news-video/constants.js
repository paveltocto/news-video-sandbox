// Límites de los videos de noticias. Archivo propio: no hay que editar el constants.js del front.
// Corrige la inconsistencia del documento: el tope es 25 MB (no 30).
// No reutilizar FILE_TYPE.VIDEO (recursos, 100 MB).

export const BYTES_PER_MB = 1048576 // igual que CustomValidators.maxFileSize

export const NEWS_VIDEO = Object.freeze({
  name: 'NewsVideo',
  maxSizeInMbs: 25,
  maxSizeBytes: 25 * BYTES_PER_MB, // 26.214.400
  maxDurationSec: 15,
  durationToleranceSec: 0, // valor por defecto acordado; el doc deja 0,5 s como pendiente
  maxWidth: 1920,
  maxHeight: 1080,
  allowPortrait: false, // 1080×1920 se rechaza hasta que se defina (pregunta abierta)
  mimeType: Object.freeze(['video/mp4']),
  accept: Object.freeze(['.mp4']),
  metadataTimeoutMs: 8000
})
