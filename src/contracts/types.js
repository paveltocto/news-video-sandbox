/**
 * Contratos del documento funcional "Videos en noticias" (propuestos, sin backend real).
 * Si el backend cambia algún nombre, se ajusta aquí y en los fixtures.
 */

/**
 * Estados del trading round usados en el sandbox. Los valores reales son numéricos
 * en el front (p. ej. IN_PROGRESS = 2); el valor de VIDEO está pendiente de acordar.
 * Al integrar se mapean en un solo lugar.
 */
export const ROUND_STATUS = Object.freeze({
  COUNTDOWN: 'COUNTDOWN',
  IN_PROGRESS: 'IN_PROGRESS',
  VIDEO: 'VIDEO',
  PAUSED: 'PAUSED',
  FINISHED: 'FINISHED'
})

/** Nombres de eventos (servidor -> cliente) e invocaciones (cliente -> servidor). */
export const HUB_EVENTS = Object.freeze({
  NEWS_UPDATE: 'NewsUpdate',
  NEWS_NEXT_DAY: 'NewsNextDay',
  NEWS_PREFETCH: 'NewsPrefetch',
  TRADING_ROUND_UPDATE: 'TradingRoundUpdate',
  TIMELINE_REFRESH: 'TimelineRefresh'
})

export const HUB_METHODS = Object.freeze({
  NEWS_SUBSCRIBE: 'NewsSubscribe',
  NEWS_UNSUBSCRIBE: 'NewsUnsubscribe',
  NEWS_GET_NEXT_DAY: 'NewsGetNextDay',
  TIMELINE_REFRESH: 'TimelineRefresh'
})

/** Claves de error del backend (sección "Mensajes de error" + bloqueo de día). */
export const VIDEO_ERROR_KEYS = Object.freeze({
  FORMAT: 'beErrorInvalidVideoFormat',
  CODEC: 'beErrorInvalidVideoCodec',
  TOO_LONG: 'beErrorVideoTooLong',
  TOO_LARGE: 'beErrorVideoTooLarge',
  RESOLUTION: 'beErrorVideoResolution',
  DAY_LOCKED: 'beErrorNewsDayLocked'
})

/**
 * @typedef {Object} VideoMedia  Respuesta de POST /api/media/videos
 * @property {string} mediaId
 * @property {string} url
 * @property {number} sizeBytes
 * @property {number} durationMs
 * @property {number} width
 * @property {number} height
 * @property {boolean} hasAudio
 */

/**
 * @typedef {Object} NewsVideo  `video` dentro del DTO de noticia
 * @property {string} url
 * @property {number} sizeBytes
 * @property {number} durationMs
 * @property {number} width
 * @property {number} height
 * @property {boolean} hasAudio
 * @property {null} posterUrl
 */

/**
 * @typedef {NewsVideo & { newsId: number }} SelectedVideo  `selectedVideo` al nivel del día
 */

/**
 * @typedef {Object} NewsOfDay  Elemento de `newsPerDay` (NewsUpdate / NewsNextDay)
 * @property {number} day
 * @property {Array<Object>} newsletter  máximo 4 noticias escritas
 * @property {Object|null} newsAlert
 * @property {SelectedVideo|null} selectedVideo
 */

/**
 * @typedef {Object} DayVideo
 * @property {number} day
 * @property {number} durationMs
 */

/**
 * @typedef {Object} RoundPayload  TradingRoundUpdate / TradingRoundStart / TimelineRefresh
 * @property {number} roundId
 * @property {string} status  ver ROUND_STATUS
 * @property {number} currentDay
 * @property {number} currentDaySeconds
 * @property {number} secondsPerDay
 * @property {number} numberOfDays
 * @property {DayVideo[]} dayVideos  sin URLs
 * @property {number} videoPhaseRemainingMs
 * @property {boolean} hasPendingVideos
 */
