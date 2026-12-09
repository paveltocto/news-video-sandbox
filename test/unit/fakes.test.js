import { FakeVideoElement, createFakeVideo } from '../../src/fakes/FakeVideoElement'
import { FakeCacheStorage, makeFakeResponse, OPAQUE_PADDING_BYTES } from '../../src/fakes/FakeCacheStorage'
import { installObjectURL, makeFakeFile } from '../../src/fakes/browserStubs'

const flush = () => new Promise(r => setTimeout(r, 0))

describe('FakeVideoElement', () => {
  let objectUrls
  beforeEach(() => { FakeVideoElement.reset(); objectUrls = installObjectURL() })
  afterEach(() => objectUrls.restore())

  it('lee metadatos de un File vía blob URL', async () => {
    const video = createFakeVideo()
    const events = []
    video.addEventListener('loadedmetadata', () => events.push('meta'))
    video.addEventListener('loadeddata', () => events.push('data'))
    video.src = URL.createObjectURL(makeFakeFile({ media: { duration: 10, width: 1280, height: 720 } }))
    await flush()
    expect(events).toEqual(['meta', 'data'])
    expect([video.duration, video.videoWidth, video.videoHeight]).toEqual([10, 1280, 720])
  })

  it('decodeError dispara metadatos y luego error (caso HEVC)', async () => {
    const video = createFakeVideo()
    const events = []
    ;['loadedmetadata', 'loadeddata', 'error'].forEach(e => video.addEventListener(e, () => events.push(e)))
    video.src = URL.createObjectURL(makeFakeFile({ media: { duration: 3, width: 1280, height: 720, decodeError: true } }))
    await flush()
    expect(events).toEqual(['loadedmetadata', 'error'])
  })

  it.each([
    ['allow', false, true],
    ['allow', true, true],
    ['muted-only', false, false],
    ['muted-only', true, true],
    ['block', true, false]
  ])('política %s, muted=%s -> permitido=%s', async (policy, muted, allowed) => {
    FakeVideoElement.autoplayPolicy = policy
    const video = createFakeVideo()
    video.muted = muted
    const result = await video.play().then(() => true, e => e.name)
    expect(result).toBe(allowed ? true : 'NotAllowedError')
  })

  it('un gesto previo permite sonido con muted-only', async () => {
    FakeVideoElement.autoplayPolicy = 'muted-only'
    FakeVideoElement.userGesture = true
    await expect(createFakeVideo().play()).resolves.toBeUndefined()
  })
})

describe('FakeCacheStorage', () => {
  it('guarda y recupera por URL', async () => {
    const caches = new FakeCacheStorage()
    const cache = await caches.open('smc-news-videos-v1')
    await cache.put('https://cdn/a.mp4', makeFakeResponse({ size: 100 }))
    expect(await caches.match('https://cdn/a.mp4')).toBeDefined()
    expect((await cache.keys()).map(k => k.url)).toEqual(['https://cdn/a.mp4'])
  })

  it('rechaza respuestas 206', async () => {
    const cache = await new FakeCacheStorage().open('c')
    await expect(cache.put('u', makeFakeResponse({ status: 206 }))).rejects.toThrow(TypeError)
  })

  it('lanza QuotaExceededError al superar la cuota', async () => {
    const caches = new FakeCacheStorage({ quotaBytes: 150 })
    const cache = await caches.open('c')
    await cache.put('a', makeFakeResponse({ size: 100 }))
    await expect(cache.put('b', makeFakeResponse({ size: 100 }))).rejects.toMatchObject({ name: 'QuotaExceededError' })
  })

  it('las respuestas opacas pesan el relleno de Chrome', async () => {
    const caches = new FakeCacheStorage()
    const cache = await caches.open('c')
    await cache.put('a', makeFakeResponse({ size: 10, type: 'opaque' }))
    expect(caches.usedBytes()).toBe(OPAQUE_PADDING_BYTES)
  })

  it('blob() reporta el tamaño real sin reservarlo en memoria', async () => {
    const blob = await makeFakeResponse({ size: 25 * 1048576 }).blob()
    expect(blob.size).toBe(26214400)
  })
})
