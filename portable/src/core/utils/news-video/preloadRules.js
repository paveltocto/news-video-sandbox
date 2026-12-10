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
