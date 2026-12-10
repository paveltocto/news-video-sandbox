// Reglas de la precarga de videos (documento funcional, sección Precarga). Lógica pura.

const MB = 1024 * 1024

export const PRELOAD_PROFILES = Object.freeze({
  // Big Screen: equipo fijo y buena red.
  board: Object.freeze({
    maxConcurrent: 3,
    maxBytes: 200 * MB,
    maxEntries: 6,
    jitterMs: 0,
    skipOnSlowConnection: false
  }),
  // Portfolio y lobby del estudiante: muchos dispositivos en la misma red.
  portfolio: Object.freeze({
    maxConcurrent: 1,
    maxBytes: 150 * MB,
    maxEntries: 4,
    jitterMs: 3000,
    skipOnSlowConnection: true
  })
})

export const STORAGE_MARGIN_BYTES = 50 * MB
export const RETRY_DELAYS_MS = Object.freeze([1000, 3000])

/** Menor número = se descarga antes. */
export const PRIORITY_RANK = Object.freeze({ P0: 0, P2: 2, P3: 3 })

/**
 * Tipo de una entrada respecto del día que se está jugando. Sin día actual conocido,
 * se usa el que se guardó al encolar.
 * @returns {'current'|'next'|'historic'|'previous'}
 */
export function classifyEntry(entry, current) {
  if (!current) return entry.kind
  if (entry.roundId !== undefined && `${entry.roundId}` !== `${current.roundId}`) return 'previous'
  if (entry.day === undefined) return entry.kind
  if (entry.day < current.day) return 'historic'
  return entry.day === current.day ? 'current' : 'next'
}

// Orden de borrado. `current` y `next` no aparecen: nunca se borran.
const EVICTION_ORDER = { historic: 0, previous: 1 }

/**
 * Qué borrar (LRU) para que entren `needBytes` en `needEntries` videos más.
 * @returns {{ fits: boolean, urls: string[] }} si no entra, `urls` es todo lo borrable
 */
export function pickEvictions(entries, options) {
  const { needBytes, needEntries = 1, maxBytes, maxEntries, current } = options
  const all = Object.entries(entries)
  let bytes = all.reduce((total, [, entry]) => total + entry.sizeBytes, 0)
  let count = all.length
  const fits = () => bytes + needBytes <= maxBytes && count + needEntries <= maxEntries

  const candidates = all
    .map(([url, entry]) => ({ url, entry, order: EVICTION_ORDER[classifyEntry(entry, current)] }))
    .filter(candidate => candidate.order !== undefined)
    .sort((a, b) => a.order - b.order || a.entry.lastUsedAt - b.entry.lastUsedAt)

  const urls = []
  for (const { url, entry } of candidates) {
    if (fits()) break
    urls.push(url)
    bytes -= entry.sizeBytes
    count -= 1
  }
  return { fits: fits(), urls }
}

/** `navigator.connection` solo existe en Chromium: sin él se asume buena red. */
export function isSlowConnection(connection) {
  if (!connection) return false
  return Boolean(connection.saveData) || ['2g', 'slow-2g'].includes(connection.effectiveType)
}
