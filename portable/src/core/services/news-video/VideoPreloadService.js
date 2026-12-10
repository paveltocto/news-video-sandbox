// Precarga de los videos de noticias: cola con prioridades -> Cache Storage -> blob URL.
// Todo lo del navegador entra por opciones y se lee en el momento de usarlo, así que
// importar este archivo no toca nada. Las funciones no usan `this`: se pueden pasar sueltas
// (p. ej. `:resolve-src="VideoPreloadService.getPlayableSrc"`).
import {
  PRELOAD_PROFILES,
  PRIORITY_RANK,
  RETRY_DELAYS_MS
} from '@/core/utils/news-video/preloadRules'
import { createVideoCacheStore } from './videoCacheStore'

export function createVideoPreloadService(options = {}) {
  const win = () => options.window || window
  const fetchVideo = (url, init) =>
    options.fetch ? options.fetch(url, init) : win().fetch(url, init)
  const createObjectURL = blob =>
    options.createObjectURL ? options.createObjectURL(blob) : URL.createObjectURL(blob)
  const later = (fn, ms) => (options.setTimeout || setTimeout)(fn, ms)
  const cancelLater = id => (options.clearTimeout || clearTimeout)(id)

  const store = createVideoCacheStore({
    getCaches: () => options.caches || win().caches,
    getStorage: () => options.storage || win().localStorage,
    getNavigator: () => options.navigator || win().navigator,
    now: () => (options.now ? options.now() : Date.now())
  })

  // Descargas pendientes o en curso: url -> job. Evita bajar dos veces el mismo archivo.
  const jobs = new Map()
  let profile = null
  let competitionId = null
  let ready = Promise.resolve()
  let sequence = 0

  const absolute = url => new URL(url, win().location.href).href

  const runningCount = () => [...jobs.values()].filter(job => job.status === 'running').length

  const settle = (job, stored) => {
    store.release(job)
    jobs.delete(job.url)
    job.resolve(stored)
  }

  const cancel = job => {
    job.cancelled = true
    cancelLater(job.timer)
    if (job.controller) job.controller.abort()
    settle(job, false)
  }

  const cancelWhere = predicate => [...jobs.values()].filter(predicate).forEach(cancel)

  const nextJob = () =>
    [...jobs.values()]
      .filter(job => job.status === 'queued')
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.seq - b.seq)[0]

  function pump() {
    if (!profile) return
    let job = nextJob()
    while (job && runningCount() < profile.maxConcurrent) {
      start(job)
      job = nextJob()
    }
  }

  const wait = (job, ms) => {
    job.status = 'delayed'
    job.timer = later(() => {
      job.status = 'queued'
      pump()
    }, ms)
  }

  async function download(job) {
    await ready
    if (job.cancelled) return false
    if (await store.match(job.url)) {
      store.record(job)
      return true
    }
    if (!(await store.reserve(job)) || job.cancelled) return false
    // sin cabecera Range: `cache.put` rechaza las respuestas 206
    const response = await fetchVideo(job.url, {
      signal: job.controller.signal,
      mode: 'cors',
      credentials: 'omit'
    })
    if (response.status >= 500) throw new Error(`HTTP ${response.status}`)
    // opacas: Chrome las cuenta con varios MB de relleno y no se pueden leer
    if (response.status !== 200 || response.type === 'opaque') return false
    return store.save(job, response)
  }

  async function start(job) {
    job.status = 'running'
    job.controller = new AbortController()
    let stored = false
    let failed = false
    try {
      stored = await download(job)
    } catch (e) {
      failed = true
    }
    if (job.cancelled) {
      // pudo terminar de guardarse justo cuando se canceló
      if (stored && !jobs.has(job.url)) await store.remove(job.url)
      return
    }
    if (failed && job.attempt < RETRY_DELAYS_MS.length) {
      wait(job, RETRY_DELAYS_MS[job.attempt++])
    } else {
      settle(job, stored)
    }
    pump()
  }

  /**
   * @param {'P0'|'P2'|'P3'} priority
   * @returns {Promise<boolean>} el video quedó en caché
   */
  function enqueue(url, priority, sizeBytes, { roundId, day } = {}) {
    if (!profile) return Promise.resolve(false)
    const href = absolute(url)
    // Otro video para el mismo día: reemplaza al anterior, aunque se esté descargando.
    if (day !== undefined) {
      cancelWhere(job => job.url !== href && job.day === day && `${job.roundId}` === `${roundId}`)
    }

    const existing = jobs.get(href)
    if (existing) {
      if (PRIORITY_RANK[priority] < PRIORITY_RANK[existing.priority]) {
        existing.priority = priority
        if (existing.status === 'delayed') {
          cancelLater(existing.timer)
          existing.status = 'queued'
        }
      }
      pump()
      return existing.promise
    }

    const job = { url: href, priority, sizeBytes, roundId, day, attempt: 0, seq: sequence++ }
    job.promise = new Promise(resolve => {
      job.resolve = resolve
    })
    job.status = 'queued'
    jobs.set(href, job)
    pump()
    return job.promise
  }

  async function fromCache(href) {
    const response = await store.match(href)
    if (!response) return null
    const blob = await response.blob()
    store.touch(href)
    return createObjectURL(blob)
  }

  /** Blob URL si está (o se está bajando); si no, la URL remota. Nunca rechaza. */
  async function getPlayableSrc(url) {
    if (!profile) return url
    try {
      await ready
      const href = absolute(url)
      const cached = await fromCache(href)
      if (cached) return cached
      const job = jobs.get(href)
      if (!job) return url
      if (job.status !== 'running') {
        // no bajar el archivo dos veces: se va a reproducir desde la red
        cancel(job)
        pump()
        return url
      }
      await job.promise
      return (await fromCache(href)) || url
    } catch (e) {
      return url
    }
  }

  function abortAll() {
    cancelWhere(() => true)
  }

  function abortRound(roundId) {
    cancelWhere(job => `${job.roundId}` === `${roundId}`)
    pump()
  }

  return {
    get isEnabled() {
      return profile !== null
    },
    /** @param {{ profile: 'board'|'portfolio', competitionId: number }} config */
    enable(config) {
      if (profile === PRELOAD_PROFILES[config.profile] && competitionId === config.competitionId) {
        return ready
      }
      abortAll()
      profile = PRELOAD_PROFILES[config.profile]
      competitionId = config.competitionId
      ready = store.open(competitionId, profile).catch(() => {})
      return ready
    },
    disable() {
      abortAll()
      profile = null
    },
    enqueue,
    getPlayableSrc,
    setCurrentDay(roundId, day) {
      store.setCurrentDay(roundId, day)
    },
    abortRound,
    abortAll,
    /** Cambio de competencia y logout. */
    async clear() {
      abortAll()
      try {
        await store.clear()
      } catch (e) {
        // sin Cache Storage no hay nada que vaciar
      }
    }
  }
}

export const VideoPreloadService = createVideoPreloadService()
