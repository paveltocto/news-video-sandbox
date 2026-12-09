import { MockMediaApi, MediaUploadError } from '../../src/mocks/MockMediaApi'
import { makeFakeFile } from '../../src/fakes/browserStubs'
import { VIDEO_ERROR_KEYS } from '../../src/contracts/types'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

const okMeta = { container: 'mp4', codec: 'h264', audioCodec: 'aac', durationMs: 14800, width: 1280, height: 720 }

async function run (api, file, opts) {
  const p = api.upload(file, opts)
  jest.advanceTimersByTime(1000)
  return p
}

describe('MockMediaApi', () => {
  it('reporta progreso y devuelve el contrato de POST /api/media/videos', async () => {
    const api = new MockMediaApi()
    const progress = []
    const media = await run(api, makeFakeFile({ size: 8734120, meta: okMeta }), {
      onUploadProgress: e => progress.push(Math.round(e.loaded / e.total * 100))
    })
    expect(progress).toEqual([25, 50, 75, 100])
    expect(media).toEqual({
      mediaId: 'media-0001',
      url: 'https://cdn.example.test/videos/media-0001.mp4',
      sizeBytes: 8734120,
      durationMs: 14800,
      width: 1280,
      height: 720,
      hasAudio: true
    })
  })

  it.each([
    ['HEVC renombrado a .mp4', { ...okMeta, codec: 'hevc' }, 1000, VIDEO_ERROR_KEYS.CODEC],
    ['audio que no es AAC', { ...okMeta, audioCodec: 'opus' }, 1000, VIDEO_ERROR_KEYS.CODEC],
    ['MOV', { ...okMeta, container: 'mov' }, 1000, VIDEO_ERROR_KEYS.FORMAT],
    ['20 s', { ...okMeta, durationMs: 20000 }, 1000, VIDEO_ERROR_KEYS.TOO_LONG],
    ['35 MB', okMeta, 35 * 1048576, VIDEO_ERROR_KEYS.TOO_LARGE],
    ['1440p', { ...okMeta, width: 2560, height: 1440 }, 1000, VIDEO_ERROR_KEYS.RESOLUTION]
  ])('el backend rechaza %s', async (_, meta, size, key) => {
    const api = new MockMediaApi()
    await expect(run(api, makeFakeFile({ size, meta }))).rejects.toMatchObject({ name: 'MediaUploadError', key })
  })

  it('failNext fuerza un error una sola vez', async () => {
    const api = new MockMediaApi()
    api.failNext('network')
    await expect(run(api, makeFakeFile({ meta: okMeta }))).rejects.toBeInstanceOf(MediaUploadError)
    await expect(run(api, makeFakeFile({ meta: okMeta }))).resolves.toHaveProperty('mediaId')
  })

  it('se puede cancelar con AbortController', async () => {
    const api = new MockMediaApi()
    const ctrl = new AbortController()
    const p = api.upload(makeFakeFile({ meta: okMeta }), { signal: ctrl.signal })
    jest.advanceTimersByTime(60)
    ctrl.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
  })
})
