// Textos de UI del campo de video de noticias (es). Al integrar, pasan al i18n del front.
// Los errores de validación/backend siguen en messages.js (claves `beError*`).
import { translate, VIDEO_MESSAGES_ES } from './messages'

export const NEWS_VIDEO_UI_ES = Object.freeze({
  newsVideoLabel: 'Video de la noticia',
  newsVideoHint: 'MP4 (H.264/AAC), máximo 15 s, 25 MB y 1920×1080.',
  newsVideoUpload: 'Subir video',
  newsVideoReplace: 'Subir nuevo',
  newsVideoPreview: 'Preview',
  newsVideoClosePreview: 'Cerrar preview',
  newsVideoRemove: 'Eliminar',
  newsVideoCancel: 'Cancelar',
  newsVideoRetry: 'Reintentar',
  newsVideoValidating: 'Validando video…',
  newsVideoUploading: 'Subiendo video…',
  newsVideoUploadNetworkError: 'No se pudo subir el video por un error de red. Puedes reintentar.',
  newsVideoUploadCanceled: 'Subida cancelada.',
  newsVideoUploadFailed: 'No se pudo subir el video.',
  newsVideoDayLegend: 'Video del día',
  newsVideoDayEmpty: 'Ninguna noticia de este día tiene un video válido.',
  newsVideoLockedHint: 'Este día ya empezó: el video ya no se puede cambiar.',
  newsVideoPreviewTitle: 'Preview del video',
  newsVideoClose: 'Cerrar',
  newsVideoLibraryFilter: 'Con video',
  newsVideoLibraryEmpty: 'No hay noticias para mostrar.'
})

/** Misma firma que `this.$t`: busca en los textos de UI y luego en los errores de video. */
export function t (key) {
  return NEWS_VIDEO_UI_ES[key] || translate(key, VIDEO_MESSAGES_ES)
}
