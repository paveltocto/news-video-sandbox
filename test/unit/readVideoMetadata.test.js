import { readVideoMetadata, VideoMetadataError } from '@/core/utils/news-video/readVideoMetadata'
import { FakeVideoElement, createFakeVideo } from '../../src/fakes/FakeVideoElement'
import { installObjectURL, makeFakeFile } from '../../src/fakes/browserStubs'

let urls
beforeEach(() => { FakeVideoElement.reset(); urls = installObjectURL() })
afterEach(() => { urls.restore(); jest.useRealTimers() })

const read = (media, opts = {}) =>
  readVideoMetadata(makeFakeFile({ media }), { createVideo: createFakeVideo, ...opts })

describe('readVideoMetadata', () => {
  it('devuelve duración y resolución', async () => {
    await expect(read({ duration: 14.8, width: 1280, height: 720 }))
      .resolves.toEqual({ durationSec: 14.8, width: 1280, height: 720 })
  })

  it('configura el <video> silenciado y sin mostrarlo', async () => {
    await read({ duration: 1, width: 10, height: 10 })
    const [video] = FakeVideoElement.instances
    expect(video.muted).toBe(true)
    expect(video.playsInline).toBe(true)
  })

  it('archivo no soportado -> unplayable', async () => {
    await expect(read({ error: true })).rejects.toMatchObject({ name: 'VideoMetadataError', reason: 'unplayable' })
  })

  it('contenedor legible pero no decodificable (HEVC) -> unplayable', async () => {
    await expect(read({ duration: 3, width: 1280, height: 720, decodeError: true }))
      .rejects.toMatchObject({ reason: 'unplayable' })
  })

  it.each([
    ['duración infinita', { duration: Infinity, width: 1280, height: 720 }],
    ['sin dimensiones', { duration: 5, width: 0, height: 0 }]
  ])('%s -> unplayable', async (_, media) => {
    await expect(read(media)).rejects.toBeInstanceOf(VideoMetadataError)
  })

  it('timeout si nunca llegan los datos', async () => {
    jest.useFakeTimers()
    const p = read({ never: true }, { timeoutMs: 8000 })
    jest.advanceTimersByTime(8000)
    await expect(p).rejects.toMatchObject({ reason: 'timeout' })
  })

  it.each([
    ['éxito', { duration: 1, width: 10, height: 10 }],
    ['error', { error: true }]
  ])('revoca el object URL y suelta el src en caso de %s', async (_, media) => {
    await read(media).catch(() => {})
    expect(urls.created).toHaveLength(1)
    expect(urls.revoked).toEqual(urls.created)
    expect(FakeVideoElement.instances[0].src).toBe('')
  })

  it('revoca también en timeout', async () => {
    jest.useFakeTimers()
    const p = read({ never: true }, { timeoutMs: 100 })
    jest.advanceTimersByTime(100)
    await p.catch(() => {})
    expect(urls.revoked).toEqual(urls.created)
  })
})
