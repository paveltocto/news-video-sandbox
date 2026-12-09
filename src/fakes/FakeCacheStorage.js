// Cache Storage en memoria con las reglas del navegador que importan al servicio de precarga:
// - cache.put rechaza respuestas 206 (TypeError)
// - una cuota opcional produce QuotaExceededError
// - las respuestas opacas se guardan pero "pesan" un relleno grande (como Chrome)

export const OPAQUE_PADDING_BYTES = 7 * 1024 * 1024

function quotaError () {
  const err = new Error('The quota has been exceeded.')
  err.name = 'QuotaExceededError'
  return err
}

const keyOf = req => (typeof req === 'string' ? req : req.url)

/** Respuesta mínima compatible con lo que usa el servicio. */
export function makeFakeResponse ({ url = '', status = 200, type = 'cors', size = 1024, headers = {} } = {}) {
  return {
    url,
    status,
    type,
    ok: status >= 200 && status < 300,
    headers: new Map(Object.entries({ 'content-type': 'video/mp4', 'content-length': String(size), ...headers })),
    size,
    async blob () {
      const blob = new Blob([new Uint8Array(Math.min(size, 64))], { type: 'video/mp4' })
      Object.defineProperty(blob, 'size', { value: size })
      return blob
    }
  }
}

export class FakeCache {
  constructor (storage) {
    this.storage = storage
    this.entries = new Map()
  }

  async put (req, res) {
    if (res.status === 206) throw new TypeError('Partial response (status code 206) is unsupported')
    const weight = res.type === 'opaque' ? OPAQUE_PADDING_BYTES : res.size
    const key = keyOf(req)
    const previous = this.entries.get(key)
    const projected = this.storage.usedBytes() - (previous ? previous.weight : 0) + weight
    if (this.storage.quotaBytes != null && projected > this.storage.quotaBytes) throw quotaError()
    this.entries.set(key, { res, weight })
  }

  async match (req) {
    const e = this.entries.get(keyOf(req))
    return e ? e.res : undefined
  }

  async delete (req) {
    return this.entries.delete(keyOf(req))
  }

  async keys () {
    return [...this.entries.keys()].map(url => ({ url }))
  }
}

export class FakeCacheStorage {
  constructor ({ quotaBytes = null } = {}) {
    this.quotaBytes = quotaBytes
    this.caches = new Map()
  }

  async open (name) {
    if (!this.caches.has(name)) this.caches.set(name, new FakeCache(this))
    return this.caches.get(name)
  }

  async match (req) {
    for (const cache of this.caches.values()) {
      const res = await cache.match(req)
      if (res) return res
    }
    return undefined
  }

  async has (name) { return this.caches.has(name) }
  async delete (name) { return this.caches.delete(name) }
  async keys () { return [...this.caches.keys()] }

  usedBytes () {
    let total = 0
    for (const cache of this.caches.values()) {
      for (const e of cache.entries.values()) total += e.weight
    }
    return total
  }

  /** Simula que el navegador desaloja el origen completo. */
  evictAll () { this.caches.clear() }
}
