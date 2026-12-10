/** Claves de error del backend (sección "Mensajes de error" + bloqueo de día). */
export const VIDEO_ERROR_KEYS = Object.freeze({
  FORMAT: 'beErrorInvalidVideoFormat',
  CODEC: 'beErrorInvalidVideoCodec',
  TOO_LONG: 'beErrorVideoTooLong',
  TOO_LARGE: 'beErrorVideoTooLarge',
  RESOLUTION: 'beErrorVideoResolution',
  DAY_LOCKED: 'beErrorNewsDayLocked'
})

/** Códigos del backend -> clave, con la forma de FILE_UPLOAD_ERRORS de ErrorHandler.js. */
export const VIDEO_FILE_UPLOAD_ERRORS = Object.freeze({
  InvalidVideoFormat: VIDEO_ERROR_KEYS.FORMAT,
  InvalidVideoCodec: VIDEO_ERROR_KEYS.CODEC,
  VideoTooLong: VIDEO_ERROR_KEYS.TOO_LONG,
  VideoTooLarge: VIDEO_ERROR_KEYS.TOO_LARGE,
  VideoResolution: VIDEO_ERROR_KEYS.RESOLUTION,
  NewsDayLocked: VIDEO_ERROR_KEYS.DAY_LOCKED
})
