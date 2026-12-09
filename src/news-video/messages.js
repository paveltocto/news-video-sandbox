// Textos del FSD por clave de traducción. En el front van al archivo de i18n
// (y las claves a FILE_UPLOAD_ERRORS en ErrorHandler.js). Aquí sirven al sandbox y a los tests.

import { VIDEO_ERROR_KEYS } from '@/core/utils/news-video/errorKeys'

export const VIDEO_MESSAGES_ES = Object.freeze({
  [VIDEO_ERROR_KEYS.FORMAT]: 'Formato de archivo no válido (debe ser MP4).',
  [VIDEO_ERROR_KEYS.CODEC]: 'El video no tiene la codificación requerida (H.264).',
  [VIDEO_ERROR_KEYS.TOO_LONG]: 'El video supera la duración máxima permitida (máximo 15 segundos).',
  [VIDEO_ERROR_KEYS.TOO_LARGE]: 'El video supera el peso permitido (máximo 25 MB).',
  [VIDEO_ERROR_KEYS.RESOLUTION]: 'El video supera la resolución permitida (máximo 1080p).',
  [VIDEO_ERROR_KEYS.DAY_LOCKED]: 'Este día ya empezó y no se puede editar.'
})

/** Traductor mínimo con la misma firma que `this.$t(key)`. */
export function translate (key, messages = VIDEO_MESSAGES_ES) {
  return messages[key] || key
}
