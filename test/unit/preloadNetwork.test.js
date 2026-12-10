// I5c: políticas de red.
import {
  installObjectURL,
  removeConnection,
  stubConnection,
  stubOnline,
  stubVisibility
} from '../../src/fakes/browserStubs'
import { buildService, flush, url } from '../support/preload'

let urls
const restores = []
const stub = restore => restores.push(restore)
beforeEach(() => {
  jest.useFakeTimers()
  urls = installObjectURL()
})
afterEach(() => {
  urls.restore()
  restores.splice(0).reverse().forEach(restore => restore())
  jest.useRealTimers()
})

const day = n => ({ roundId: 1, day: n })
const emit = (target, type) => target.dispatchEvent(new Event(type))

describe('jitter', () => {
  it('el portfolio espera random() * 3 s antes de un P2', async () => {
    const { service, calls } = await buildService({ profile: 'portfolio', random: () => 0.5 })
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    jest.advanceTimersByTime(1499)
    await flush()
    expect(calls).toHaveLength(0)
    jest.advanceTimersByTime(1)
    await flush()
    expect(calls).toHaveLength(1)
  })

  it.each([
    ['portfolio', 'P0'],
    ['portfolio', 'P3'],
    ['board', 'P2']
  ])('%s %s: sin espera', async (profile, priority) => {
    const { service, calls } = await buildService({ profile })
    service.enqueue(url('a'), priority, 100, day(4))
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('un P0 no espera el jitter de un P2 anterior', async () => {
    const { service, calls } = await buildService({ profile: 'portfolio' })
    service.enqueue(url('a'), 'P2', 100, day(4))
    service.enqueue(url('a'), 'P0', 100, day(4))
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('usa Math.random por defecto', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0)
    const { service, calls } = await buildService({ profile: 'portfolio', random: undefined })
    service.enqueue(url('a'), 'P2', 100, day(4))
    jest.advanceTimersByTime(0)
    await flush()
    expect(calls).toHaveLength(1)
  })
})

describe('conexión lenta', () => {
  it.each([[{ effectiveType: '2g' }], [{ effectiveType: 'slow-2g' }], [{ saveData: true }]])(
    'portfolio con %o: no precarga P2 ni P3, pero sí P0',
    async connection => {
      stub(stubConnection(connection))
      const { service, calls } = await buildService({ profile: 'portfolio' })
      await expect(service.enqueue(url('a'), 'P2', 100, day(4))).resolves.toBe(false)
      await expect(service.enqueue(url('b'), 'P3', 100, day(2))).resolves.toBe(false)
      service.enqueue(url('c'), 'P0', 100, day(3))
      await flush()
      expect(calls.map(c => c.url)).toEqual([url('c')])
    }
  )

  it('la Big Screen precarga igual', async () => {
    stub(stubConnection({ effectiveType: '2g' }))
    const { service, calls } = await buildService({ profile: 'board' })
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('sin navigator.connection se precarga', async () => {
    stub(removeConnection())
    const { service, calls } = await buildService({ profile: 'portfolio' })
    service.enqueue(url('a'), 'P3', 100, day(2))
    await flush()
    expect(calls).toHaveLength(1)
  })
})

describe('offline', () => {
  it('pausa la cola y la reanuda con online', async () => {
    stub(stubOnline(false))
    const { service, calls } = await buildService()
    service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    expect(calls).toHaveLength(0)
    stub(stubOnline(true))
    emit(window, 'online')
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('un fallo por quedarse sin red no gasta reintentos', async () => {
    const { service, calls } = await buildService()
    const result = service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    stub(stubOnline(false))
    calls[0].fail()
    await flush()
    jest.advanceTimersByTime(60000)
    await flush()
    expect(calls).toHaveLength(1)
    stub(stubOnline(true))
    emit(window, 'online')
    await flush()
    calls[1].ok()
    await expect(result).resolves.toBe(true)
  })

  it.each([
    ['sin conexión', false],
    ['por error de red', true]
  ])('si el player está esperando y la descarga falla (%s), usa la URL remota', async (_, online) => {
    const { service, calls } = await buildService()
    const result = service.enqueue(url('a'), 'P2', 100, day(4))
    await flush()
    const src = service.getPlayableSrc(url('a'))
    await flush()
    stub(stubOnline(online))
    calls[0].fail()
    await expect(src).resolves.toBe(url('a'))
    await expect(result).resolves.toBe(false)
    jest.advanceTimersByTime(60000)
    await flush()
    expect(calls).toHaveLength(1)
  })

  it('disable deja de escuchar online', async () => {
    const remove = jest.spyOn(window, 'removeEventListener')
    const { service } = await buildService()
    service.disable()
    expect(remove).toHaveBeenCalledWith('online', expect.any(Function))
  })
})

describe('pestaña oculta', () => {
  it('no empieza P3 hasta volver a ser visible; P2 sí', async () => {
    const restoreHidden = stubVisibility('hidden')
    const { service, calls } = await buildService()
    service.enqueue(url('p3'), 'P3', 100, day(2))
    service.enqueue(url('p2'), 'P2', 100, day(4))
    await flush()
    expect(calls.map(c => c.url)).toEqual([url('p2')])
    restoreHidden()
    stub(stubVisibility('visible'))
    emit(document, 'visibilitychange')
    await flush()
    expect(calls.map(c => c.url)).toEqual([url('p2'), url('p3')])
  })
})
