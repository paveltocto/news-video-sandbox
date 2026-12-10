// Textos en español para el sandbox. En el front no se copia este archivo: las claves se cargan
// en el servicio remoto de traducciones (tabla en portable/INTEGRATION.md).

import { VIDEO_ERROR_KEYS } from '@/core/utils/news-video/errorKeys'

export const MESSAGES_ES = Object.freeze({
  newsVideoLabel: 'Video de la noticia',
  newsVideoHint: 'MP4 (H.264/AAC), máximo 15 s, 25 MB y 1920×1080.',
  newsVideoReplace: 'Subir nuevo',
  newsVideoPreview: 'Preview',
  newsVideoRemove: 'Eliminar',
  newsVideoCancel: 'Cancelar',
  newsVideoRetry: 'Reintentar',
  newsVideoValidating: 'Validando video…',
  newsVideoUploading: 'Subiendo video…',
  newsVideoUploadNetworkError: 'No se pudo subir el video por un error de red. Puedes reintentar.',
  newsVideoUploadCanceled: 'Subida cancelada.',
  newsVideoUploadFailed: 'No se pudo subir el video.',
  newsVideoDayLegend: 'Video del día {day}',
  newsVideoDayEmpty: 'Ninguna noticia de este día tiene un video válido.',
  newsVideoLockedHint: 'Este día ya empezó: el video ya no se puede cambiar.',
  newsVideoPreviewTitle: 'Preview del video',
  newsVideoLibraryFilter: 'Con video',
  newsVideoPlay: 'Reproducir',
  newsVideoUnmute: 'Activar sonido',
  newsVideoMute: 'Silenciar',
  newsVideoLoading: 'Cargando video…',
  newsVideoPlayError: 'No se pudo reproducir el video.',
  [VIDEO_ERROR_KEYS.FORMAT]: 'Formato de archivo no válido (debe ser MP4).',
  [VIDEO_ERROR_KEYS.CODEC]: 'El video no tiene la codificación requerida (H.264).',
  [VIDEO_ERROR_KEYS.TOO_LONG]: 'El video supera la duración máxima permitida (máximo 15 segundos).',
  [VIDEO_ERROR_KEYS.TOO_LARGE]: 'El video supera el peso permitido (máximo 25 MB).',
  [VIDEO_ERROR_KEYS.RESOLUTION]: 'El video supera la resolución permitida (máximo 1080p).',
  [VIDEO_ERROR_KEYS.DAY_LOCKED]: 'Este día ya empezó y no se puede editar.',

  // Claves que el front ya tiene y usa CustomModal.
  genericModalTitle: 'Diálogo',
  modalClose: 'Cerrar'
})
