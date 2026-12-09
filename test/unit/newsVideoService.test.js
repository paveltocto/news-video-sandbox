// El adaptador real contra el stub de `@/http` (mismos interceptores que el front).
import { http } from '@/http'
import NewsVideoService from '@/modules/News/Services/NewsVideoService'

const file = new File(['x'], 'a.mp4', { type: 'video/mp4' })
const media = { mediaId: 'm1', url: '/v.mp4' }
let original

beforeAll(() => (original = http.defaults.adapter))
afterAll(() => (http.defaults.adapter = original))

const reply = (status, data) => {
  http.defaults.adapter = jest.fn(config => {
    const response = { status, data, headers: {}, config }
    return status < 300
      ? Promise.resolve(response)
      : Promise.reject(Object.assign(new Error('http'), { config, response }))
  })
  return http.defaults.adapter
}

it('envía el archivo como multipart a api/media/videos y devuelve el cuerpo', async () => {
  const adapter = reply(200, media)
  const onUploadProgress = jest.fn()
  await expect(NewsVideoService.upload(file, { onUploadProgress })).resolves.toEqual(media)
  const config = adapter.mock.calls[0][0]
  expect(config.url).toBe('api/media/videos')
  expect(config.method).toBe('post')
  expect(config.data.get('file').name).toBe('a.mp4')
  expect(config.onUploadProgress).toBe(onUploadProgress)
})

it.each([
  ['lista de mensajes', ['beErrorVideoTooLong']],
  ['detail', { detail: 'beErrorVideoTooLong' }],
  ['errorCode', { errorCode: 'beErrorVideoTooLong' }],
  ['messages', { messages: ['beErrorVideoTooLong'] }],
  ['texto', 'beErrorVideoTooLong']
])('extrae la clave del backend (%s)', async (_, body) => {
  reply(400, body)
  await expect(NewsVideoService.upload(file)).rejects.toMatchObject({ key: 'beErrorVideoTooLong' })
})

it('un error sin clave reconocible usa el mensaje genérico', async () => {
  reply(500, '<html>error</html>')
  await expect(NewsVideoService.upload(file)).rejects.toMatchObject({
    key: 'newsVideoUploadFailed'
  })
})

it('sin respuesta es un error de red', async () => {
  http.defaults.adapter = () => Promise.reject(new Error('Network Error'))
  await expect(NewsVideoService.upload(file)).rejects.toMatchObject({ key: 'network' })
})

it('cancelar con AbortController produce AbortError', async () => {
  http.defaults.adapter = config => config.cancelToken.promise.then(c => Promise.reject(c))
  const controller = new AbortController()
  const upload = NewsVideoService.upload(file, { signal: controller.signal })
  controller.abort()
  await expect(upload).rejects.toMatchObject({ name: 'AbortError' })
})

it('una señal ya abortada no llega a enviar', async () => {
  const adapter = reply(200, media)
  const controller = new AbortController()
  controller.abort()
  await expect(NewsVideoService.upload(file, { signal: controller.signal })).rejects.toMatchObject({
    name: 'AbortError'
  })
  expect(adapter).not.toHaveBeenCalled()
})
