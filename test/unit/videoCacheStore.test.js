// I5b: persistencia, a través del servicio.
import { CACHE_NAME, INDEX_KEY } from '@/core/services/news-video/videoCacheStore'
import { FakeCacheStorage, makeFakeResponse } from '../../src/fakes/FakeCacheStorage'
import { installObjectURL, stubStorageEstimate } from '../../src/fakes/browserStubs'
import { buildService, flush, makeStorage, url } from '../support/preload'

const MB = 1024 * 1024
let urls, restoreEstimate
beforeEach(() => {
  jest.useFakeTimers({ now: 1000 })
  urls = installObjectURL()
})
afterEach(() => {
  urls.restore()
  jest.useRealTimers()
  if (restoreEstimate) restoreEstimate()
  restoreEstimate = null
})

const readIndex = storage => JSON.parse(storage.getItem(INDEX_KEY))
const cachedNames = async caches =>
  (await (await caches.open(CACHE_NAME)).keys()).map(r => r.url.match(/(\w+)\.mp4$/)[1]).sort()

// Encola, responde la descarga y espera a que quede guardado (o no).
async function download(ctx, name, meta, { sizeBytes = 10 * MB, priority = 'P2' } = {}) {
  const before = ctx.calls.length
  const result = ctx.service.enqueue(url(name), priority, sizeBytes, meta)
  await flush()
  if (ctx.calls.length > before) ctx.calls[ctx.calls.length - 1].ok({ size: sizeBytes || 100 })
  await flush()
  return result
}
const day = (n, roundId = 1) => ({ roundId, day: n })

describe('índice', () => {
  it('guarda tamaño, round, día, tipo y último uso', async () => {
    const ctx = await buildService({ competitionId: 8264 })
    await download(ctx, 'a', day(4))
    expect(readIndex(ctx.storage)).toEqual({
      version: 1,
      competitionId: 8264,
      entries: {
        [url('a')]: { sizeBytes: 10 * MB, roundId: 1, day: 4, kind: 'next', lastUsedAt: 1000 }
      }
    })
  })

  it('al reproducir actualiza lastUsedAt', async () => {
    const ctx = await buildService()
    await download(ctx, 'a', day(4))
    jest.setSystemTime(5000)
    await ctx.service.getPlayableSrc(url('a'))
    expect(readIndex(ctx.storage).entries[url('a')].lastUsedAt).toBe(5000)
  })

  it('setCurrentDay recalcula el tipo', async () => {
    const ctx = await buildService()
    await download(ctx, 'a', day(4))
    ctx.service.setCurrentDay(1, 4)
    expect(readIndex(ctx.storage).entries[url('a')].kind).toBe('current')
    ctx.service.setCurrentDay(2, 1)
    expect(readIndex(ctx.storage).entries[url('a')].kind).toBe('historic')
  })

  it('Historical News no baja de categoría un video ya guardado', async () => {
    const ctx = await buildService()
    await download(ctx, 'a', day(4))
    await ctx.service.enqueue(url('a'), 'P3', 10 * MB, day(4))
    expect(readIndex(ctx.storage).entries[url('a')].kind).toBe('next')
  })

  it('un localStorage que falla no impide precargar', async () => {
    const storage = {
      getItem: () => { throw new Error('SecurityError') },
      setItem: () => { throw new Error('SecurityError') },
      removeItem: () => { throw new Error('SecurityError') }
    }
    const ctx = await buildService({ storage })
    await expect(download(ctx, 'a', day(4))).resolves.toBe(true)
    await expect(ctx.service.clear()).resolves.toBeUndefined()
  })
})

describe('comprobación al arrancar', () => {
  const index = (overrides = {}) =>
    JSON.stringify({
      version: 1,
      competitionId: 1,
      entries: { [url('a')]: { sizeBytes: 1, roundId: 1, day: 4, kind: 'next', lastUsedAt: 0 } },
      ...overrides
    })
  const prefilled = async () => {
    const caches = new FakeCacheStorage()
    await (await caches.open(CACHE_NAME)).put(url('a'), makeFakeResponse({ size: 1 }))
    return caches
  }

  it('si coincide, conserva el video', async () => {
    const ctx = await buildService({
      caches: await prefilled(),
      storage: makeStorage({ [INDEX_KEY]: index() })
    })
    await expect(ctx.service.getPlayableSrc(url('a'))).resolves.toMatch(/^blob:/)
  })

  it.each([
    ['falta el índice', null],
    ['no es JSON', '{'],
    ['otra versión', index({ version: 2 })],
    ['otra competencia', index({ competitionId: 2 })],
    ['no coincide con cache.keys()', index({ entries: {} })]
  ])('si %s, vacía la caché', async (_, raw) => {
    const caches = await prefilled()
    const storage = makeStorage(raw === null ? {} : { [INDEX_KEY]: raw })
    await buildService({ caches, storage })
    expect(await cachedNames(caches)).toEqual([])
    expect(readIndex(storage).entries).toEqual({})
  })

  it('al cambiar de competencia vacía todo', async () => {
    const ctx = await buildService({ competitionId: 1 })
    await download(ctx, 'a', day(4))
    await ctx.service.enable({ profile: 'board', competitionId: 2 })
    expect(await cachedNames(ctx.caches)).toEqual([])
  })
})

describe('topes y LRU', () => {
  it('portfolio: 4 videos; borra el histórico más viejo', async () => {
    const ctx = await buildService({ profile: 'portfolio' })
    ctx.service.setCurrentDay(1, 4)
    for (const [i, n] of [1, 2, 4, 5].entries()) {
      jest.setSystemTime(1000 * (i + 1))
      await download(ctx, `d${n}`, day(n), { priority: 'P0' })
    }
    await download(ctx, 'otro', day(3), { priority: 'P3' })
    expect(await cachedNames(ctx.caches)).toEqual(['d2', 'd4', 'd5', 'otro'])
    expect(Object.keys(readIndex(ctx.storage).entries)).toHaveLength(4)
  })

  it('si solo quedan actual y siguiente, no lo descarga', async () => {
    const ctx = await buildService({ profile: 'portfolio' })
    ctx.service.setCurrentDay(1, 4)
    await download(ctx, 'actual', day(4), { sizeBytes: 100 * MB, priority: 'P0' })
    await download(ctx, 'sig', day(5), { sizeBytes: 40 * MB, priority: 'P0' })
    const calls = ctx.calls.length
    await expect(download(ctx, 'h', day(2), { sizeBytes: 20 * MB, priority: 'P0' })).resolves.toBe(false)
    expect(ctx.calls).toHaveLength(calls)
    expect(await cachedNames(ctx.caches)).toEqual(['actual', 'sig'])
  })

  it('las descargas en curso cuentan para el tope', async () => {
    const ctx = await buildService({ profile: 'board' })
    ctx.service.enqueue(url('a'), 'P2', 150 * MB, day(1))
    const second = ctx.service.enqueue(url('b'), 'P2', 100 * MB, day(2))
    await expect(second).resolves.toBe(false)
    expect(ctx.calls).toHaveLength(1)
  })

  it('un video reemplazado se borra', async () => {
    const ctx = await buildService()
    await download(ctx, 'viejo', day(4))
    await download(ctx, 'nuevo', day(4))
    expect(await cachedNames(ctx.caches)).toEqual(['nuevo'])
  })

  it('sin sizeBytes usa content-length y aplica el tope', async () => {
    const ctx = await buildService()
    const result = ctx.service.enqueue(url('a'), 'P2', undefined, day(4))
    await flush()
    ctx.calls[0].ok({ size: 201 * MB })
    await expect(result).resolves.toBe(false)
    expect(await cachedNames(ctx.caches)).toEqual([])

    const small = ctx.service.enqueue(url('b'), 'P2', undefined, day(4))
    await flush()
    ctx.calls[1].ok({ size: 5 * MB })
    await expect(small).resolves.toBe(true)
    expect(readIndex(ctx.storage).entries[url('b')].sizeBytes).toBe(5 * MB)
  })

  it('sin tamaño en ningún lado usa blob.size', async () => {
    const ctx = await buildService()
    const result = ctx.service.enqueue(url('a'), 'P2', undefined, day(4))
    await flush()
    ctx.calls[0].ok({ size: 7 * MB, headers: { 'content-length': '' } })
    await expect(result).resolves.toBe(true)
    expect(readIndex(ctx.storage).entries[url('a')].sizeBytes).toBe(7 * MB)
  })
})

describe('espacio del navegador', () => {
  it.each([
    [60 * MB, true],
    [59 * MB, false]
  ])('con %i bytes libres y un video de 10 MB: descarga %s', async (free, stored) => {
    restoreEstimate = stubStorageEstimate({ quota: free, usage: 0 })
    const ctx = await buildService()
    await expect(download(ctx, 'a', day(4))).resolves.toBe(stored)
    expect(ctx.calls).toHaveLength(stored ? 1 : 0)
  })

  it('QuotaExceededError: limpia lo borrable y queda en la URL remota', async () => {
    const caches = new FakeCacheStorage({ quotaBytes: 25 * MB })
    const ctx = await buildService({ caches })
    ctx.service.setCurrentDay(1, 4)
    await download(ctx, 'h', day(1))
    await download(ctx, 'actual', day(4), { priority: 'P0' })
    await expect(download(ctx, 'sig', day(5))).resolves.toBe(false)
    expect(await cachedNames(caches)).toEqual(['actual'])
    await expect(ctx.service.getPlayableSrc(url('sig'))).resolves.toBe(url('sig'))
  })
})

describe('clear', () => {
  it('vacía caché e índice', async () => {
    const ctx = await buildService()
    await download(ctx, 'a', day(4))
    await ctx.service.clear()
    expect(await cachedNames(ctx.caches)).toEqual([])
    expect(ctx.storage.getItem(INDEX_KEY)).toBeNull()
  })
})
