import {
  isMp4File, isWithinSize, isWithinDuration, isWithinResolution,
  validateNewsVideoFile, resetMetadataCache,
  videoFileType, videoMaxSize, videoPlayable, videoDuration, videoResolution
} from '@/core/utils/news-video/validators'
import { NEWS_VIDEO } from '@/core/utils/news-video/constants'
import { VIDEO_ERROR_KEYS as K } from '../../src/contracts/types'
import { FakeVideoElement, createFakeVideo } from '../../src/fakes/FakeVideoElement'
import { installObjectURL, makeFakeFile } from '../../src/fakes/browserStubs'

const MB = 1048576
const okMedia = { duration: 10, width: 1280, height: 720 }

let urls
beforeEach(() => { FakeVideoElement.reset(); resetMetadataCache(); urls = installObjectURL() })
afterEach(() => urls.restore())

describe('constante NEWS_VIDEO', () => {
  it('25 MB = 26.214.400 bytes', () => {
    expect(NEWS_VIDEO.maxSizeInMbs).toBe(25)
    expect(NEWS_VIDEO.maxSizeBytes).toBe(26214400)
  })
})

describe('isMp4File', () => {
  it.each([
    ['clip.mp4', 'video/mp4', true],
    ['CLIP.MP4', 'video/mp4', true],
    ['clip.mp4', '', true], // Windows sin MIME
    ['clip.mov', 'video/quicktime', false],
    ['clip.mp4', 'video/quicktime', false],
    ['clip.webm', 'video/webm', false],
    ['clip.mp4.exe', 'application/octet-stream', false]
  ])('%s (%s) -> %s', (name, type, expected) => {
    expect(isMp4File(makeFakeFile({ name, type }))).toBe(expected)
  })
  it('sin archivo -> false', () => expect(isMp4File(null)).toBe(false))
})

describe('límites', () => {
  it('26.214.400 bytes pasa, uno más falla', () => {
    expect(isWithinSize(makeFakeFile({ size: 26214400 }))).toBe(true)
    expect(isWithinSize(makeFakeFile({ size: 26214401 }))).toBe(false)
  })
  it('15,0 s pasa, 15,01 s falla (tolerancia 0)', () => {
    expect(isWithinDuration({ durationSec: 15 })).toBe(true)
    expect(isWithinDuration({ durationSec: 15.01 })).toBe(false)
  })
  it('con tolerancia de 0,5 s, 15,4 s pasa', () => {
    expect(isWithinDuration({ durationSec: 15.4 }, { ...NEWS_VIDEO, durationToleranceSec: 0.5 })).toBe(true)
  })
  it.each([
    [1920, 1080, true],
    [1280, 720, true],
    [1921, 1080, false],
    [1920, 1081, false],
    [2560, 1440, false],
    [1080, 1920, false] // vertical rechazado por defecto
  ])('%ix%i -> %s', (width, height, expected) => {
    expect(isWithinResolution({ width, height })).toBe(expected)
  })
  it('vertical permitido si allowPortrait', () => {
    expect(isWithinResolution({ width: 1080, height: 1920 }, { ...NEWS_VIDEO, allowPortrait: true })).toBe(true)
  })
})

describe('validateNewsVideoFile', () => {
  const validate = file => validateNewsVideoFile(file, { createVideo: createFakeVideo })

  it.each([
    ['MOV', { name: 'a.mov', type: 'video/quicktime', media: okMedia }, K.FORMAT],
    ['35 MB', { size: 35 * MB, media: okMedia }, K.TOO_LARGE],
    ['corrupto', { media: { error: true } }, K.CODEC],
    ['HEVC no decodificable', { media: { ...okMedia, decodeError: true } }, K.CODEC],
    ['20 s', { media: { ...okMedia, duration: 20 } }, K.TOO_LONG],
    ['2560x1440', { media: { ...okMedia, width: 2560, height: 1440 } }, K.RESOLUTION]
  ])('%s -> %s', async (_, fileOpts, key) => {
    const result = await validate(makeFakeFile(fileOpts))
    expect(result).toMatchObject({ valid: false, errorKey: key })
  })

  it('válido -> devuelve los metadatos', async () => {
    const result = await validate(makeFakeFile({ size: 8 * MB, media: okMedia }))
    expect(result).toEqual({ valid: true, errorKey: null, meta: { durationSec: 10, width: 1280, height: 720 } })
  })

  it('formato y tamaño se rechazan sin crear el <video>', async () => {
    await validate(makeFakeFile({ name: 'a.mov', type: 'video/quicktime' }))
    await validate(makeFakeFile({ size: 35 * MB }))
    expect(FakeVideoElement.instances).toHaveLength(0)
  })
})

describe('validadores estilo CustomValidators', () => {
  const opts = { createVideo: createFakeVideo }

  it('un valor vacío no se valida (lo cubre required)', async () => {
    expect(videoFileType()(null)).toBe(true)
    expect(videoMaxSize()('')).toBe(true)
    await expect(videoPlayable(opts)(null)).resolves.toBe(true)
  })

  it('los tres validadores async comparten una sola lectura del archivo', async () => {
    const file = makeFakeFile({ media: { ...okMedia, duration: 20 } })
    const results = await Promise.all([
      videoPlayable(opts)(file),
      videoDuration(15, opts)(file),
      videoResolution(opts)(file)
    ])
    expect(results).toEqual([true, false, true])
    expect(FakeVideoElement.instances).toHaveLength(1)
  })

  it('si no es reproducible, solo falla videoPlayable', async () => {
    const file = makeFakeFile({ media: { error: true } })
    expect(await videoPlayable(opts)(file)).toBe(false)
    expect(await videoDuration(15, opts)(file)).toBe(true)
    expect(await videoResolution(opts)(file)).toBe(true)
  })

  it('un fallo no queda memorizado: se puede reintentar', async () => {
    const file = makeFakeFile({ media: { error: true } })
    expect(await videoPlayable(opts)(file)).toBe(false)
    file.fakeMedia = okMedia
    expect(await videoPlayable(opts)(file)).toBe(true)
  })
})
