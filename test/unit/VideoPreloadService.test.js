// I5a: la cola. La persistencia está en videoCacheStore.test.js y la red en preloadNetwork.test.js.
import {
  createVideoPreloadService,
  VideoPreloadService
} from '@/core/services/news-video/VideoPreloadService'
import { installObjectURL } from '../../src/fakes/browserStubs'
import { buildService, flush, url } from '../support/preload'

let urls
beforeEach(() => {
  jest.useFakeTimers()
  urls = installObjectURL()
})
afterEach(() => {
  urls.restore()
  jest.useRealTimers()
})

const day = n => ({ roundId: 1, day: n })
const cached = async (caches, name) => Boolean(await caches.match(url(name)))

describe('cola', () => {
  it.each([
    ['board', 3],
    ['portfolio', 1]
  ])('%s: nunca más de %i descargas a la vez', async (profile, max) => {
    const { service, calls } = await buildService({ profile })
    for (let i = 1; i <= 5; i++) service.enqueue(url(i), 'P0', 100, day(i))
    await flush()
    expect(calls).toHaveLength(max)
    calls[0].ok()
    await flush()
    expect(calls).toHaveLength(max + 1)
  })

  it('pide el archivo entero (sin Range), con CORS y sin credenciales, y lo guarda', async () => {
    const { service, calls, caches } = await buildService()
    const result = service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    expect(calls[0].init).toEqual({ signal: calls[0].signal, mode: 'cors', credentials: 'omit' })
    calls[0].ok()
    await expect(result).resolves.toBe(true)
    expect(await cached(caches, 'a')).toBe(true)
  })

  it('no descarga dos veces la misma url, ni una ya guardada', async () => {
    const { service, calls } = await buildService()
    const first = service.enqueue(url('a'), 'P2', 100, day(4))
    expect(service.enqueue(url('a'), 'P2', 100, day(4))).toBe(first)
    await flush()
    calls[0].ok()
    await first
    await expect(service.enqueue(url('a'), 'P3', 100, day(4))).resolves.toBe(true)
    expect(calls).toHaveLength(1)
  })

  it('toma la de mayor prioridad sin interrumpir la que está en curso', async () => {
    const { service, calls } = await buildService({ profile: 'portfolio' })
    service.enqueue(url('curso'), 'P3', 100, day(1))
    service.enqueue(url('p3'), 'P3', 100, day(2))
    service.enqueue(url('p0'), 'P0', 100, day(3))
    await flush()
    expect(calls[0].signal.aborted).toBe(false)
    calls[0].ok()
    await flush()
    expect(calls[1].url).toBe(url('p0'))
  })

  it('un P0 posterior sube la prioridad de una url en cola', async () => {
    const { service, calls } = await buildService({ profile: 'portfolio' })
    service.enqueue(url('curso'), 'P0', 100, day(1))
    service.enqueue(url('b'), 'P3', 100, day(2))
    service.enqueue(url('c'), 'P3', 100, day(3))
    service.enqueue(url('c'), 'P0', 100, day(3))
    await flush()
    calls[0].ok()
    await flush()
    expect(calls[1].url).toBe(url('c'))
  })

  it('otro video para el mismo día cancela la descarga anterior', async () => {
    const { service, calls, caches } = await buildService()
    const old = service.enqueue(url('viejo'), 'P2', 100, day(4))
    await flush()
    service.enqueue(url('nuevo'), 'P2', 100, day(4))
    await expect(old).resolves.toBe(false)
    expect(calls[0].signal.aborted).toBe(true)
    await flush()
    calls[1].ok()
    await flush()
    expect(await cached(caches, 'viejo')).toBe(false)
    expect(await cached(caches, 'nuevo')).toBe(true)
  })

  it('reintenta a 1 s y 3 s ante error de red; después queda en fallback', async () => {
    const { service, calls } = await buildService()
    const result = service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    calls[0].fail()
    await flush()
    jest.advanceTimersByTime(999)
    await flush()
    expect(calls).toHaveLength(1)
    jest.advanceTimersByTime(1)
    await flush()
    calls[1].fail()
    await flush()
    jest.advanceTimersByTime(3000)
    await flush()
    calls[2].fail()
    await expect(result).resolves.toBe(false)
    jest.advanceTimersByTime(60000)
    await flush()
    expect(calls).toHaveLength(3)
  })

  it('reintenta un 5xx pero no un 404', async () => {
    const { service, calls } = await buildService()
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    calls[0].ok({ status: 503 })
    await flush()
    jest.advanceTimersByTime(1000)
    await flush()
    calls[1].ok()
    await flush()

    const missing = service.enqueue(url('b'), 'P2', 100, day(5))
    await flush()
    calls[2].ok({ status: 404 })
    await expect(missing).resolves.toBe(false)
    jest.advanceTimersByTime(10000)
    expect(calls).toHaveLength(3)
  })

  it.each([
    ['206', { status: 206 }],
    ['opaca', { type: 'opaque' }]
  ])('no guarda una respuesta %s', async (name, options) => {
    const { service, calls, caches } = await buildService()
    const result = service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    calls[0].ok(options)
    await expect(result).resolves.toBe(false)
    expect(await cached(caches, 'a')).toBe(false)
  })

  it('abortRound corta solo las del round; abortAll, todas', async () => {
    const { service, calls } = await buildService()
    const first = service.enqueue(url('a'), 'P2', 100, { roundId: 1, day: 4 })
    service.enqueue(url('b'), 'P2', 100, { roundId: 2, day: 1 })
    await flush()
    service.abortRound('1')
    await expect(first).resolves.toBe(false)
    expect(calls.map(c => c.signal.aborted)).toEqual([true, false])
    service.abortAll()
    expect(calls[1].signal.aborted).toBe(true)
  })

  it('clear aborta y vacía la caché', async () => {
    const { service, calls, caches } = await buildService()
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    calls[0].ok()
    await flush()
    service.enqueue(url('b'), 'P2', 100, day(5))
    await flush()
    await service.clear()
    expect(calls[1].signal.aborted).toBe(true)
    expect(await cached(caches, 'a')).toBe(false)
  })
})

describe('getPlayableSrc', () => {
  it('en caché: blob URL sin volver a pedirlo', async () => {
    const { service, calls } = await buildService()
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    calls[0].ok()
    await flush()
    await expect(service.getPlayableSrc(url('a'))).resolves.toMatch(/^blob:/)
    expect(urls.created).toHaveLength(1)
    expect(calls).toHaveLength(1)
  })

  it('descargando: espera y devuelve el blob; si falla, la URL remota', async () => {
    const { service, calls } = await buildService()
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    const src = service.getPlayableSrc(url('a'))
    await flush()
    calls[0].ok()
    await expect(src).resolves.toMatch(/^blob:/)

    service.enqueue(url('b'), 'P2', 100, day(5))
    await flush()
    const failed = service.getPlayableSrc(url('b'))
    await flush()
    calls[1].ok({ status: 404 })
    await expect(failed).resolves.toBe(url('b'))
  })

  it('en cola sin empezar: la saca de la cola y devuelve la URL remota', async () => {
    const { service, calls } = await buildService({ profile: 'portfolio' })
    service.enqueue(url('curso'), 'P0', 100, day(1))
    const queued = service.enqueue(url('b'), 'P3', 100, day(2))
    await flush()
    await expect(service.getPlayableSrc(url('b'))).resolves.toBe(url('b'))
    await expect(queued).resolves.toBe(false)
    calls[0].ok()
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('desconocida: URL remota', async () => {
    const { service } = await buildService()
    await expect(service.getPlayableSrc(url('x'))).resolves.toBe(url('x'))
  })

  it('si Cache Storage falla, URL remota', async () => {
    const caches = { open: () => Promise.reject(new Error('SecurityError')) }
    const { service } = await buildService({ caches })
    await expect(service.getPlayableSrc(url('a'))).resolves.toBe(url('a'))
    await expect(service.clear()).resolves.toBeUndefined()
  })

  it('se puede pasar como función suelta y resuelve URLs relativas', async () => {
    const { service, calls } = await buildService()
    service.enqueue('/media/a.mp4', 'P2', 100, day(4))
    await flush()
    expect(calls[0].url).toBe('http://localhost/media/a.mp4')
    calls[0].ok()
    await flush()
    const { getPlayableSrc } = service
    await expect(getPlayableSrc('/media/a.mp4')).resolves.toMatch(/^blob:/)
  })
})

describe('servicio apagado', () => {
  it('no descarga ni usa la caché', async () => {
    const { service, calls } = await buildService({ profile: null })
    expect(service.isEnabled).toBe(false)
    await expect(service.enqueue(url('a'), 'P0', 100, day(4))).resolves.toBe(false)
    await expect(service.getPlayableSrc(url('a'))).resolves.toBe(url('a'))
    expect(calls).toHaveLength(0)
  })

  it('disable aborta lo pendiente y enable repetido no reinicia', async () => {
    const { service, calls } = await buildService()
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    service.enable({ profile: 'board', competitionId: 1 })
    expect(calls[0].signal.aborted).toBe(false)
    service.disable()
    expect(calls[0].signal.aborted).toBe(true)
    expect(service.isEnabled).toBe(false)
  })

  it('importar no toca el navegador y crear sin opciones tampoco', () => {
    expect(VideoPreloadService.isEnabled).toBe(false)
    expect(createVideoPreloadService().isEnabled).toBe(false)
  })
})
