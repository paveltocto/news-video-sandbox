// Videos precargados: Cache Storage guarda los archivos y localStorage un índice con su
// tamaño y uso (Cache Storage no informa el tamaño de cada entrada).
import {
  classifyEntry,
  pickEvictions,
  STORAGE_MARGIN_BYTES
} from '@/core/utils/news-video/preloadRules'

export const CACHE_NAME = 'smc-news-videos-v1'
export const INDEX_KEY = 'smc-news-videos-index'
const INDEX_VERSION = 1
const KIND_BY_PRIORITY = { P0: 'current', P2: 'next', P3: 'historic' }

export function createVideoCacheStore({ getCaches, getStorage, getNavigator, now }) {
  const open = () => getCaches().open(CACHE_NAME)
  const emptyIndex = competitionId => ({ version: INDEX_VERSION, competitionId, entries: {} })

  let index = emptyIndex(null)
  let profile = null
  let current = null
  // Espacio comprometido por descargas en curso: job -> bytes.
  const reservations = new Map()

  const readIndex = () => {
    try {
      const saved = JSON.parse(getStorage().getItem(INDEX_KEY))
      return saved && saved.entries ? saved : null
    } catch (e) {
      return null
    }
  }
  const writeIndex = () => {
    try {
      getStorage().setItem(INDEX_KEY, JSON.stringify(index))
    } catch (e) {
      // sin índice, el próximo arranque vacía la caché
    }
  }

  const evict = async urls => {
    if (!urls.length) return
    urls.forEach(url => delete index.entries[url])
    writeIndex()
    const cache = await open()
    await Promise.all(urls.map(url => cache.delete(url)))
  }

  // El video de ese día cambió: el anterior ya no se va a reproducir.
  const dropReplaced = job => {
    if (job.day === undefined || job.priority === 'P3') return Promise.resolve()
    const replaced = Object.keys(index.entries).filter(url => {
      const entry = index.entries[url]
      return url !== job.url && entry.day === job.day && `${entry.roundId}` === `${job.roundId}`
    })
    return evict(replaced)
  }

  const plan = (needBytes, needEntries, maxBytes = profile.maxBytes) =>
    pickEvictions(index.entries, {
      needBytes,
      needEntries,
      maxBytes,
      maxEntries: profile.maxEntries,
      current
    })

  const hasQuota = async bytes => {
    const { storage } = getNavigator()
    if (!storage || !storage.estimate) return true
    try {
      const { quota, usage } = await storage.estimate()
      return quota - usage >= bytes + STORAGE_MARGIN_BYTES
    } catch (e) {
      return true
    }
  }

  async function makeRoom(job, sizeBytes) {
    await dropReplaced(job)
    if (job.cancelled) return false
    const others = [...reservations].filter(([other]) => other !== job)
    const reserved = others.reduce((total, [, bytes]) => total + bytes, 0)
    const { fits, urls } = plan(sizeBytes + reserved, 1 + others.length)
    // si de todas formas no entra, no se borra nada
    if (!fits) return false
    reservations.set(job, sizeBytes)
    await evict(urls)
    if (await hasQuota(sizeBytes + reserved)) return true
    reservations.delete(job)
    return false
  }

  function record(job, sizeBytes = job.sizeBytes) {
    const previous = index.entries[job.url] || {}
    const entry = {
      sizeBytes: sizeBytes || previous.sizeBytes || 0,
      roundId: job.roundId === undefined ? previous.roundId : job.roundId,
      day: job.day === undefined ? previous.day : job.day,
      // abrir Historical News no baja de categoría lo que ya era actual o siguiente
      kind: (job.priority === 'P3' && previous.kind) || KIND_BY_PRIORITY[job.priority],
      lastUsedAt: now()
    }
    const kind = classifyEntry(entry, current)
    entry.kind = kind === 'previous' ? 'historic' : kind
    index.entries[job.url] = entry
    writeIndex()
  }

  async function quotaCleanup(bytes) {
    const used = Object.values(index.entries).reduce((total, e) => total + e.sizeBytes, 0)
    await evict(plan(bytes, 0, used).urls)
  }

  return {
    /** Si el índice no coincide con la caché o es de otra competencia, se empieza de cero. */
    async open(competitionId, newProfile) {
      profile = newProfile
      const urls = (await (await open()).keys()).map(request => request.url)
      const saved = readIndex()
      const valid =
        saved &&
        saved.version === INDEX_VERSION &&
        saved.competitionId === competitionId &&
        urls.length === Object.keys(saved.entries).length &&
        urls.every(url => saved.entries[url])
      if (valid) {
        index = saved
        return
      }
      index = emptyIndex(competitionId)
      await getCaches().delete(CACHE_NAME)
      writeIndex()
    },
    async match(url) {
      return (await open()).match(url)
    },
    /** @returns {Promise<boolean>} hay lugar para descargar `job` */
    async reserve(job) {
      // sin tamaño conocido se comprueba al guardar
      return job.sizeBytes ? makeRoom(job, job.sizeBytes) : true
    },
    release(job) {
      reservations.delete(job)
    },
    /** @returns {Promise<boolean>} quedó guardado */
    async save(job, response) {
      let size = job.sizeBytes || Number(response.headers.get('content-length'))
      if (!job.sizeBytes && size && !(await makeRoom(job, size))) return false
      const cache = await open()
      try {
        await cache.put(job.url, response)
      } catch (e) {
        if (e.name !== 'QuotaExceededError') throw e
        await quotaCleanup(size || 0)
        return false
      }
      if (!size) {
        size = (await (await cache.match(job.url)).blob()).size
        if (!(await makeRoom(job, size))) {
          await cache.delete(job.url)
          return false
        }
      }
      record(job, size)
      return true
    },
    record(job) {
      dropReplaced(job).catch(() => {})
      record(job)
    },
    touch(url) {
      const entry = index.entries[url]
      if (!entry) return
      entry.lastUsedAt = now()
      writeIndex()
    },
    async remove(url) {
      await evict([url])
    },
    setCurrentDay(roundId, day) {
      current = { roundId, day }
      Object.values(index.entries).forEach(entry => {
        const kind = classifyEntry(entry, current)
        entry.kind = kind === 'previous' ? 'historic' : kind
      })
      writeIndex()
    },
    async clear() {
      reservations.clear()
      index = emptyIndex(index.competitionId)
      try {
        getStorage().removeItem(INDEX_KEY)
      } catch (e) {
        // sin localStorage no hay índice
      }
      await getCaches().delete(CACHE_NAME)
    }
  }
}
