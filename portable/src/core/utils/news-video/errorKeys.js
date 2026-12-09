/** Claves de error del backend (sección "Mensajes de error" + bloqueo de día). */
export const VIDEO_ERROR_KEYS = Object.freeze({
  FORMAT: 'beErrorInvalidVideoFormat',
  CODEC: 'beErrorInvalidVideoCodec',
  TOO_LONG: 'beErrorVideoTooLong',
  TOO_LARGE: 'beErrorVideoTooLarge',
  RESOLUTION: 'beErrorVideoResolution',
  DAY_LOCKED: 'beErrorNewsDayLocked'
})
