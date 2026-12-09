// Integración I1 + I0: validación de front -> subida al backend simulado -> mensaje del FSD.
// Reproduce el escenario "Validación en front" y "Validación en back" de "Cómo probar".

import { validateNewsVideoFile, resetMetadataCache } from '@/core/utils/news-video/validators'
import { MESSAGES_ES } from '../../src/i18n/messages.es'
import { MockMediaApi } from '../../src/mocks/MockMediaApi'
import { FakeVideoElement, createFakeVideo } from '../../src/fakes/FakeVideoElement'
import { installObjectURL, makeFakeFile } from '../../src/fakes/browserStubs'

const MB = 1048576

/** Lo que hará el componente de carga de I2, sin UI. */
async function pickAndUpload (file, api) {
  const front = await validateNewsVideoFile(file, { createVideo: createFakeVideo })
  if (!front.valid) return { uploaded: false, message: MESSAGES_ES[front.errorKey] }
  const p = api.upload(file)
  jest.advanceTimersByTime(1000)
  try {
    const media = await p
    return { uploaded: true, media }
  } catch (e) {
    return { uploaded: false, message: MESSAGES_ES[e.key] }
  }
}

let urls
beforeEach(() => {
  FakeVideoElement.reset()
  resetMetadataCache()
  urls = installObjectURL()
  jest.useFakeTimers()
})
afterEach(() => { urls.restore(); jest.useRealTimers() })

describe('Validación en front (rechazo inmediato, no se sube)', () => {
  it.each([
    ['un MOV', { name: 'clip.mov', type: 'video/quicktime' }, 'Formato de archivo no válido (debe ser MP4).'],
    ['un MP4 de 20 s', { media: { duration: 20, width: 1280, height: 720 } }, 'El video supera la duración máxima permitida (máximo 15 segundos).'],
    ['uno de 35 MB', { size: 35 * MB }, 'El video supera el peso permitido (máximo 25 MB).']
  ])('%s', async (_, fileOpts, message) => {
    const api = new MockMediaApi()
    const result = await pickAndUpload(makeFakeFile(fileOpts), api)
    expect(result).toEqual({ uploaded: false, message })
    expect(api.calls).toHaveLength(0)
  })
})

describe('Validación en back', () => {
  it('un HEVC renombrado que el navegador sí decodifica pasa el front y lo rechaza el backend', async () => {
    const api = new MockMediaApi()
    const file = makeFakeFile({
      media: { duration: 3, width: 1280, height: 720 }, // p. ej. Safari decodifica HEVC
      meta: { container: 'mp4', codec: 'hevc', durationMs: 3000, width: 1280, height: 720 }
    })
    const result = await pickAndUpload(file, api)
    expect(api.calls).toHaveLength(1)
    expect(result).toEqual({ uploaded: false, message: 'El video no tiene la codificación requerida (H.264).' })
  })

  it('un video válido se sube y devuelve el media', async () => {
    const api = new MockMediaApi()
    const file = makeFakeFile({
      size: 8734120,
      media: { duration: 14.8, width: 1280, height: 720 },
      meta: { container: 'mp4', codec: 'h264', audioCodec: 'aac', durationMs: 14800, width: 1280, height: 720 }
    })
    const result = await pickAndUpload(file, api)
    expect(result.uploaded).toBe(true)
    expect(result.media).toMatchObject({ sizeBytes: 8734120, durationMs: 14800, hasAudio: true })
  })
})
