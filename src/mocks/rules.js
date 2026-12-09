// Reglas de servidor del documento, como funciones puras.
// Sirven al MockCompetitionServer y como especificación ejecutable para el backend.

/**
 * Duración efectiva de un día: la excepción de `dayExceptions` si existe,
 * si no `secondsPerDay` del lap.
 * @param {number} day
 * @param {{ secondsPerDay: number, dayExceptions?: Record<number, number> }} cfg
 */
export function effectiveDaySeconds (day, { secondsPerDay, dayExceptions = {} }) {
  const exception = dayExceptions[day]
  return typeof exception === 'number' ? exception : secondsPerDay
}

/**
 * Anticipación de NewsPrefetch: lead = min(maxLead, 50% de la duración efectiva).
 * @param {number} daySeconds  duración efectiva del día que está terminando
 * @param {number} [maxLeadSec=30]  máximo configurable por competencia
 * @returns {number} segundos
 */
export function prefetchLeadSeconds (daySeconds, maxLeadSec = 30) {
  return Math.min(maxLeadSec, daySeconds / 2)
}

/** Solo los videos subidos y validados se pueden seleccionar. */
export function hasValidVideo (news) {
  return Boolean(news && news.video && news.video.valid !== false)
}

/**
 * Reevaluación automática de la selección del día.
 * Una sola regla cubre los 8 escenarios de la tabla:
 * se conserva la selección si sigue existiendo con video válido;
 * si no, la primera noticia (en orden del listado) con video válido; si no hay, null.
 * @param {Array<{id: number, video: object|null}>} newsList  en orden del listado
 * @param {number|null} previousSelectedId
 * @returns {number|null}
 */
export function reevaluateSelection (newsList, previousSelectedId) {
  const previous = newsList.find(n => n.id === previousSelectedId)
  if (previous && hasValidVideo(previous)) return previous.id
  const first = newsList.find(hasValidVideo)
  return first ? first.id : null
}
