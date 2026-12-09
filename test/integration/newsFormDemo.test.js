import { mountFront } from '../support/front'
import NewsFormDemo from './NewsFormDemo.vue'
import { MockMediaApi } from '../../src/mocks/MockMediaApi'
import { FakeVideoElement, createFakeVideo } from '../../src/fakes/FakeVideoElement'
import { installObjectURL, makeFakeFile } from '../../src/fakes/browserStubs'
import { resetMetadataCache } from '@/core/utils/news-video/validators'

let urls, wrapper
beforeEach(() => {
  jest.useFakeTimers()
  FakeVideoElement.reset()
  resetMetadataCache()
  urls = installObjectURL()
  wrapper = mountFront(NewsFormDemo, {
    propsData: { mediaApi: new MockMediaApi(), validateOptions: { createVideo: createFakeVideo } }
  })
})
afterEach(() => {
  wrapper.destroy()
  urls.restore()
  jest.useRealTimers()
})

async function flush (ms = 0) {
  for (let i = 0; i < 20; i++) await Promise.resolve()
  if (ms) jest.advanceTimersByTime(ms)
  for (let i = 0; i < 20; i++) await Promise.resolve()
  await wrapper.vm.$nextTick()
}

async function upload () {
  const file = makeFakeFile({
    size: 2048,
    media: { duration: 10, width: 1280, height: 720 },
    meta: { container: 'mp4', codec: 'h264', audioCodec: 'aac', durationMs: 10000, width: 1280, height: 720 }
  })
  const input = wrapper.find('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flush()
  await flush(300)
}

describe('NewsVideoField dentro de un formulario', () => {
  it('guardar sin video manda videoMediaId null', async () => {
    await wrapper.find('[data-test=save]').trigger('submit')
    expect(wrapper.vm.saved).toEqual([{ title: 'Noticia', videoMediaId: null }])
  })

  it('guardar tras subir manda el videoMediaId', async () => {
    await upload()
    await wrapper.find('form').trigger('submit')
    expect(wrapper.vm.saved).toEqual([{ title: 'Noticia', videoMediaId: 'media-0001' }])
  })

  it('eliminar manda null y no toca el título', async () => {
    await wrapper.find('#title').setValue('Otro título')
    await upload()
    await wrapper.find('[data-test=remove]').trigger('click')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.vm.saved).toEqual([{ title: 'Otro título', videoMediaId: null }])
  })
})
