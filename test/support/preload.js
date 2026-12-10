// Ayudas para probar la precarga: fetch controlable, localStorage en memoria y microtareas.
import { createVideoPreloadService } from '@/core/services/news-video/VideoPreloadService'
import { FakeCacheStorage, makeFakeResponse } from '../../src/fakes/FakeCacheStorage'

export const flush = async () => {
  for (let i = 0; i < 60; i++) await Promise.resolve()
}

export const url = name => `https://cdn.example.test/videos/${name}.mp4`

const abortError = () => Object.assign(new Error('aborted'), { name: 'AbortError' })

export function makeFetch() {
  const calls = []
  const fetch = jest.fn(
    (href, init) =>
      new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(abortError()))
        calls.push({
          url: href,
          init,
          signal: init.signal,
          ok: (options = {}) => resolve(makeFakeResponse({ url: href, size: 100, ...options })),
          fail: () => reject(new TypeError('Failed to fetch'))
        })
      })
  )
  return { fetch, calls }
}

export function makeStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  }
}

export async function buildService({ profile = 'board', competitionId = 1, ...options } = {}) {
  const net = makeFetch()
  const caches = options.caches || new FakeCacheStorage()
  const storage = options.storage || makeStorage()
  const service = createVideoPreloadService({
    fetch: net.fetch,
    random: () => 0.5,
    now: () => Date.now(),
    ...options,
    caches,
    storage
  })
  if (profile) {
    service.enable({ profile, competitionId })
    await flush()
  }
  return { service, caches, storage, ...net }
}
