import NewsVideoField from '@/modules/News/Components/NewsVideoField'
import { mountFront, t as translate, dialog, modalVideo, modalClose } from '../support/front'
import { MockMediaApi } from '../../src/mocks/MockMediaApi'
import { FakeVideoElement, createFakeVideo } from '../../src/fakes/FakeVideoElement'
import { installObjectURL, makeFakeFile } from '../../src/fakes/browserStubs'
import { resetMetadataCache } from '@/core/utils/news-video/validators'
import { VIDEO_ERROR_KEYS as K } from '../../src/contracts/types'
import { makeVideo } from '../../src/contracts/fixtures'

const okMedia = { duration: 10, width: 1280, height: 720 }
const okMeta = { container: 'mp4', codec: 'h264', audioCodec: 'aac', durationMs: 10000, width: 1280, height: 720 }
const okFile = (extra = {}) => makeFakeFile({ size: 2048, media: okMedia, meta: okMeta, ...extra })

let urls, api, wrapper

function build (props = {}) {
  wrapper = mountFront(NewsVideoField, {
    propsData: { mediaApi: api, validateOptions: { createVideo: createFakeVideo }, inputId: 'vid', ...props }
  })
  return wrapper
}

async function choose (file) {
  const input = wrapper.find('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
}

// Deja correr microtareas (validación) y timers (subida simulada).
async function flush (ms = 0) {
  for (let i = 0; i < 20; i++) await Promise.resolve()
  if (ms) jest.advanceTimersByTime(ms)
  for (let i = 0; i < 20; i++) await Promise.resolve()
  await wrapper.vm.$nextTick()
}

beforeEach(() => {
  jest.useFakeTimers()
  FakeVideoElement.reset()
  resetMetadataCache()
  urls = installObjectURL()
  api = new MockMediaApi({ steps: 4, stepMs: 50 })
  jest.spyOn(api, 'upload')
})
afterEach(() => {
  if (wrapper) wrapper.destroy()
  wrapper = null
  urls.restore()
  jest.useRealTimers()
})

// Abre y cierra el b-modal (usa requestAnimationFrame, incluido en los fake timers).
async function openPreview () {
  await btn('preview').trigger('click')
  await flush(100)
}
async function closePreview () {
  modalClose().click()
  await flush(500)
}

const errorText = () => wrapper.find('[data-test=error]').text()
const btn = name => wrapper.find(`[data-test=${name}]`)

describe('NewsVideoField: estados', () => {
  it('vacío: input con label visible, sin acciones de video', () => {
    build()
    expect(wrapper.find('label[for=vid]').text()).toBe('Video de la noticia')
    expect(wrapper.find('input#vid').exists()).toBe(true)
    expect(btn('preview').exists()).toBe(false)
    expect(btn('remove').exists()).toBe(false)
    expect(wrapper.find('[role=progressbar]').exists()).toBe(false)
  })

  it('con video existente: Preview, Subir nuevo y Eliminar', () => {
    build({ value: makeVideo({ id: 'a' }) })
    expect(btn('preview').exists()).toBe(true)
    expect(btn('replace').exists()).toBe(true)
    expect(btn('remove').exists()).toBe(true)
  })

  it('validando -> subiendo -> listo', async () => {
    build()
    await choose(okFile())
    expect(wrapper.vm.status).toBe('validating')
    expect(wrapper.find('[role=status]').text()).toContain('Validando')
    await flush()
    expect(wrapper.vm.status).toBe('uploading')
    await flush(250)
    expect(wrapper.vm.status).toBe('idle')
    expect(wrapper.emitted().input).toHaveLength(1)
  })

  it('el progreso se refleja en aria-valuenow (0 a 100)', async () => {
    build()
    await choose(okFile())
    await flush()
    const bar = () => wrapper.find('[role=progressbar]')
    expect(bar().attributes('aria-valuenow')).toBe('0')
    const seen = []
    for (let i = 0; i < 4; i++) {
      await flush(50)
      if (bar().exists()) seen.push(bar().attributes('aria-valuenow'))
    }
    expect(seen.slice(0, 3)).toEqual(['25', '50', '75'])
    expect(bar().exists()).toBe(false)
  })

  it('emite input con { videoMediaId, video } (sin mediaId dentro de video)', async () => {
    build()
    await choose(okFile())
    await flush(250)
    const [payload] = wrapper.emitted().input[0]
    expect(payload.videoMediaId).toBe('media-0001')
    expect(payload.video).toEqual({
      url: 'https://cdn.example.test/videos/media-0001.mp4',
      sizeBytes: 2048, durationMs: 10000, width: 1280, height: 720, hasAudio: true, posterUrl: null
    })
  })

  it('deshabilitado: todos los controles deshabilitados', async () => {
    build({ value: makeVideo({ id: 'a' }), disabled: true })
    wrapper.findAll('button, input').wrappers.forEach(w => expect(w.attributes('disabled')).toBeDefined())
  })

  it('deshabilitado durante la subida (también Cancelar)', async () => {
    build()
    await choose(okFile())
    await flush()
    await wrapper.setProps({ disabled: true })
    expect(btn('cancel').attributes('disabled')).toBeDefined()
  })
})

describe('NewsVideoField: validación previa', () => {
  it.each([
    ['formato', () => makeFakeFile({ name: 'a.mov', type: 'video/quicktime', media: okMedia }), K.FORMAT],
    ['tamaño', () => makeFakeFile({ size: 30 * 1048576, media: okMedia }), K.TOO_LARGE],
    ['códec', () => makeFakeFile({ media: { error: true } }), K.CODEC],
    ['duración', () => makeFakeFile({ media: { duration: 20, width: 1280, height: 720 } }), K.TOO_LONG],
    ['resolución', () => makeFakeFile({ media: { duration: 5, width: 2560, height: 1440 } }), K.RESOLUTION]
  ])('archivo inválido por %s: no sube y muestra el mensaje', async (_, make, key) => {
    build()
    await choose(make())
    await flush()
    expect(api.upload).not.toHaveBeenCalled()
    expect(errorText()).toBe(translate(key))
    expect(wrapper.emitted().input).toBeUndefined()
  })

  it('el error se asocia al input (aria-describedby) y se anuncia (aria-live)', async () => {
    build()
    await choose(makeFakeFile({ media: { error: true } }))
    await flush()
    const input = wrapper.find('input')
    expect(input.attributes('aria-describedby')).toContain('vid-error')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('#vid-error').attributes('aria-live')).toBe('polite')
  })
})

describe('NewsVideoField: errores de subida, cancelar y reintentar', () => {
  it('error del backend: muestra el mensaje y no ofrece reintento', async () => {
    build()
    api.failNext(K.TOO_LONG)
    await choose(okFile())
    await flush(250)
    expect(errorText()).toBe(translate(K.TOO_LONG))
    expect(btn('retry').exists()).toBe(false)
    expect(wrapper.emitted().input).toBeUndefined()
  })

  it('error de red: reintentar sube el mismo archivo sin volver a elegirlo', async () => {
    build()
    const file = okFile()
    api.failNext('network')
    await choose(file)
    await flush(250)
    expect(errorText()).toContain('error de red')
    await btn('retry').trigger('click')
    await flush(250)
    expect(api.upload).toHaveBeenCalledTimes(2)
    expect(api.upload.mock.calls[1][0]).toBe(file)
    expect(wrapper.emitted().input).toHaveLength(1)
    expect(errorText()).toBe('')
  })

  it('error desconocido sin key usa el mensaje genérico', async () => {
    build()
    api.upload.mockRejectedValueOnce(new Error('boom'))
    await choose(okFile())
    await flush()
    expect(errorText()).toBe('No se pudo subir el video.')
  })

  it('cancelar aborta la subida, no emite y avisa', async () => {
    build()
    await choose(okFile())
    await flush(50)
    await btn('cancel').trigger('click')
    await flush(500)
    expect(wrapper.vm.status).toBe('idle')
    expect(wrapper.emitted().input).toBeUndefined()
    expect(errorText()).toBe('Subida cancelada.')
  })

  it('al volver a elegir un archivo se limpia el error anterior', async () => {
    build()
    await choose(makeFakeFile({ media: { error: true } }))
    await flush()
    expect(errorText()).not.toBe('')
    await choose(okFile())
    expect(errorText()).toBe('')
  })

  it('un change sin archivo no hace nada', async () => {
    build()
    const input = wrapper.find('input')
    Object.defineProperty(input.element, 'files', { value: [], configurable: true })
    await input.trigger('change')
    expect(wrapper.vm.status).toBe('idle')
  })
})

describe('NewsVideoField: reemplazar y eliminar', () => {
  it('reemplazo: el video anterior se mantiene mientras sube el nuevo', async () => {
    const old = makeVideo({ id: 'old' })
    build({ value: old })
    await choose(okFile())
    await flush(100)
    expect(wrapper.vm.status).toBe('uploading')
    expect(wrapper.props('value')).toBe(old)
    expect(wrapper.emitted().input).toBeUndefined()
  })

  it('si el reemplazo falla, sigue el anterior y se puede previsualizar', async () => {
    const old = makeVideo({ id: 'old' })
    build({ value: old })
    api.failNext(K.CODEC)
    await choose(okFile())
    await flush(250)
    expect(errorText()).toBe(translate(K.CODEC))
    expect(wrapper.emitted().input).toBeUndefined()
    await openPreview()
    expect(modalVideo().getAttribute('src')).toBe(old.url)
  })

  it('"Subir nuevo" abre el selector de archivos', async () => {
    build({ value: makeVideo({ id: 'a' }) })
    const click = jest.spyOn(wrapper.find('input').element, 'click').mockImplementation(() => {})
    await btn('replace').trigger('click')
    expect(click).toHaveBeenCalled()
  })

  it('eliminar emite null y nada más', async () => {
    build({ value: makeVideo({ id: 'a' }) })
    await btn('remove').trigger('click')
    expect(wrapper.emitted().input).toEqual([[{ videoMediaId: null, video: null }]])
    expect(Object.keys(wrapper.emitted())).toEqual(expect.not.arrayContaining(['change']))
  })
})

describe('NewsVideoField: preview y object URLs', () => {
  it('preview usa el archivo local recién subido; alterna abrir/cerrar', async () => {
    build()
    await choose(okFile())
    await flush(250)
    const [payload] = wrapper.emitted().input[0]
    await wrapper.setProps({ value: payload.video })
    await openPreview()
    expect(modalVideo().getAttribute('src')).toMatch(/^blob:fake\//)
    expect(modalVideo().hasAttribute('controls')).toBe(true)
    await closePreview()
    expect(dialog()).toBeNull()
  })

  it('preview de un video existente usa value.url', async () => {
    const v = makeVideo({ id: 'a' })
    build({ value: v })
    await openPreview()
    expect(modalVideo().getAttribute('src')).toBe(v.url)
  })

  async function uploadAndBind () {
    await choose(okFile())
    await flush(250)
    const emitted = wrapper.emitted().input
    await wrapper.setProps({ value: emitted[emitted.length - 1][0].video })
  }

  // La validación también crea/revoca un blob propio; por eso se sigue el URL del preview.
  it('revoca el object URL al reemplazar por otro video del padre', async () => {
    build()
    await uploadAndBind()
    const url = wrapper.vm.localPreviewUrl
    expect(url).toMatch(/^blob:fake\//)
    expect(urls.revoked).not.toContain(url)
    await wrapper.setProps({ value: makeVideo({ id: 'otro' }) })
    expect(urls.revoked).toContain(url)
  })

  it('revoca al subir un segundo archivo', async () => {
    build()
    await uploadAndBind()
    const first = wrapper.vm.localPreviewUrl
    await choose(okFile())
    await flush(250)
    expect(urls.revoked).toContain(first)
    expect(urls.revoked).not.toContain(wrapper.vm.localPreviewUrl)
  })

  it('revoca al eliminar', async () => {
    build()
    await uploadAndBind()
    const url = wrapper.vm.localPreviewUrl
    await btn('remove').trigger('click')
    expect(urls.revoked).toContain(url)
  })

  it('revoca al desmontar y cierra el preview si value pasa a null', async () => {
    build()
    await uploadAndBind()
    const first = wrapper.vm.localPreviewUrl
    await openPreview()
    await wrapper.setProps({ value: null })
    expect(wrapper.vm.previewOpen).toBe(false)
    expect(urls.revoked).toContain(first)
    await uploadAndBind()
    const second = wrapper.vm.localPreviewUrl
    wrapper.destroy()
    expect(urls.revoked).toContain(second)
  })

  it('al desmontar durante la subida aborta y no emite', async () => {
    build()
    await choose(okFile())
    await flush(50)
    wrapper.destroy()
    jest.advanceTimersByTime(500)
    await Promise.resolve()
    expect(wrapper.emitted().input).toBeUndefined()
  })
})

describe('NewsVideoField: teclado y a11y', () => {
  it('avisa con busy mientras valida y sube, para bloquear el guardado', async () => {
    build()
    await choose(okFile())
    await flush(250)
    expect(wrapper.emitted().busy).toEqual([[true], [false]])
  })

  it('progressbar con rango y nombre accesible', async () => {
    build()
    await choose(okFile())
    await flush()
    const bar = wrapper.find('[role=progressbar]')
    expect(bar.attributes('aria-valuemin')).toBe('0')
    expect(bar.attributes('aria-valuemax')).toBe('100')
    expect(bar.attributes('aria-label')).toBeTruthy()
  })

  it('las acciones son <button type=button> nativos (operables con teclado)', () => {
    build({ value: makeVideo({ id: 'a' }) })
    wrapper.findAll('button').wrappers.forEach(b => expect(b.attributes('type')).toBe('button'))
  })
})
