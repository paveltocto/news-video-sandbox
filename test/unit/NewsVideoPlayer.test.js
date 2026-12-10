import NewsVideoPlayer from '@/core/components/news-video/NewsVideoPlayer'
import { FakeVideoElement } from '../../src/fakes/FakeVideoElement'
import { installFakeMediaElement, fakeFor } from '../../src/fakes/fakeMediaElement'
import { installObjectURL, stubVisibility } from '../../src/fakes/browserStubs'
import { makeVideo } from '../../src/contracts/fixtures'
import { mountFront, t } from '../support/front'

const URL_VIDEO = 'https://cdn.example.test/videos/m.mp4'
const MEDIA = { duration: 10, width: 1280, height: 720 }

let wrapper, restoreMedia, urls, restoreVisibility
beforeEach(() => {
  FakeVideoElement.reset()
  FakeVideoElement.media.set(URL_VIDEO, MEDIA)
  restoreMedia = installFakeMediaElement()
  urls = installObjectURL()
  restoreVisibility = stubVisibility('visible')
  sessionStorage.clear()
})
afterEach(() => {
  if (wrapper) wrapper.destroy()
  wrapper = null
  restoreMedia()
  urls.restore()
  restoreVisibility()
  document.body.innerHTML = ''
  jest.useRealTimers()
})

const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
const video = (overrides = {}) => ({ ...makeVideo({ id: 'm' }), ...overrides })
const build = async (props = {}) => {
  wrapper = mountFront(NewsVideoPlayer, {
    propsData: { video: video(), title: 'Noticia 41', autoplay: true, ...props }
  })
  await flush()
  return wrapper
}
const el = () => wrapper.find('video').element
const fake = () => fakeFor(el())
const button = key => wrapper.findAll('button').filter(b => b.text() === t(key))
const visibility = async state => {
  restoreVisibility()
  restoreVisibility = stubVisibility(state)
  document.dispatchEvent(new Event('visibilitychange'))
  await flush()
}

describe('NewsVideoPlayer: carga', () => {
  it('muestra placeholder con título, indicador y proporción mientras resuelve el src', async () => {
    await build({ resolveSrc: () => new Promise(() => {}) })
    const status = wrapper.find('[role=status]')
    expect(status.text()).toContain('Noticia 41')
    expect(status.text()).toContain(t('newsVideoLoading'))
    expect(wrapper.element.style.getPropertyValue('--news-video-ratio')).toBe('1280 / 720')
  })

  it('al cargar quita el placeholder y usa el src resuelto, sin loop y con playsinline', async () => {
    await build()
    expect(wrapper.find('[role=status]').exists()).toBe(false)
    expect(el().src).toBe(URL_VIDEO)
    expect(el().hasAttribute('playsinline')).toBe(true)
    expect(el().hasAttribute('loop')).toBe(false)
  })

  it('si resolveSrc falla usa la URL remota', async () => {
    await build({ resolveSrc: () => Promise.reject(new Error('cache')) })
    expect(el().src).toBe(URL_VIDEO)
  })

  it('un error de carga muestra el mensaje y emite error', async () => {
    FakeVideoElement.media.set(URL_VIDEO, { error: true })
    await build()
    expect(wrapper.text()).toContain(t('newsVideoPlayError'))
    expect(wrapper.emitted().error).toHaveLength(1)
  })

  it('un error de play() que no es NotAllowedError emite error', async () => {
    const failure = Object.assign(new Error('x'), { name: 'NotSupportedError' })
    jest.spyOn(FakeVideoElement.prototype, 'play').mockRejectedValue(failure)
    await build()
    expect(wrapper.emitted().error).toEqual([[failure]])
  })
})

describe('NewsVideoPlayer: niveles de sonido', () => {
  it('sound: reproduce con sonido y ofrece Silenciar, que guarda off', async () => {
    await build()
    expect(fake().paused).toBe(false)
    expect(fake().muted).toBe(false)
    expect(wrapper.emitted().state).toEqual([['sound']])
    await button('newsVideoMute').at(0).trigger('click')
    expect(fake().muted).toBe(true)
    expect(sessionStorage.getItem('newsVideoSound')).toBe('off')
    expect(button('newsVideoUnmute')).toHaveLength(1)
  })

  it('muted: arranca silenciado y Activar sonido quita el muted y guarda on', async () => {
    FakeVideoElement.autoplayPolicy = 'muted-only'
    await build()
    expect(fake().muted).toBe(true)
    expect(sessionStorage.getItem('newsVideoSound')).toBeNull()
    await button('newsVideoUnmute').at(0).trigger('click')
    expect(fake().muted).toBe(false)
    expect(sessionStorage.getItem('newsVideoSound')).toBe('on')
    expect(button('newsVideoMute')).toHaveLength(1)
  })

  it('Activar sonido reanuda si el navegador lo había pausado', async () => {
    FakeVideoElement.autoplayPolicy = 'muted-only'
    await build()
    fake().pause()
    await button('newsVideoUnmute').at(0).trigger('click')
    await flush()
    expect(fake().paused).toBe(false)
  })

  it('blocked: botón grande de Reproducir, que vuelve a intentar con el gesto', async () => {
    FakeVideoElement.autoplayPolicy = 'block'
    await build()
    expect(wrapper.emitted().state).toEqual([['blocked']])
    expect(button('newsVideoUnmute')).toHaveLength(0)
    FakeVideoElement.autoplayPolicy = 'allow'
    await button('newsVideoPlay').at(0).trigger('click')
    await flush()
    expect(fake().paused).toBe(false)
    expect(fake().muted).toBe(false)
    expect(button('newsVideoPlay')).toHaveLength(0)
  })

  it('preferencia off: arranca silenciado', async () => {
    sessionStorage.setItem('newsVideoSound', 'off')
    await build()
    expect(fake().playCalls).toEqual([{ muted: true }])
    expect(button('newsVideoUnmute')).toHaveLength(1)
  })

  it('wantSound manda sobre la preferencia guardada', async () => {
    sessionStorage.setItem('newsVideoSound', 'off')
    await build({ wantSound: true })
    expect(fake().muted).toBe(false)
  })

  it('con hasAudio false no hay botones de sonido', async () => {
    FakeVideoElement.autoplayPolicy = 'muted-only'
    await build({ video: video({ hasAudio: false }) })
    expect(fake().muted).toBe(true)
    expect(wrapper.findAll('button')).toHaveLength(0)
  })

  it('con audioEnabled false siempre va silenciado y sin botones', async () => {
    await build({ audioEnabled: false })
    expect(fake().muted).toBe(true)
    expect(fake().paused).toBe(false)
    expect(wrapper.findAll('button')).toHaveLength(0)
  })

  it('silenciar desde los controles nativos guarda off; los cambios del player no', async () => {
    await build({ controls: true })
    expect(el().hasAttribute('controls')).toBe(true)
    expect(sessionStorage.getItem('newsVideoSound')).toBeNull()
    el().muted = true
    await flush()
    expect(sessionStorage.getItem('newsVideoSound')).toBe('off')
    el().muted = false
    await flush()
    expect(sessionStorage.getItem('newsVideoSound')).toBe('on')
  })
})

describe('NewsVideoPlayer: sin autoplay (Historical News)', () => {
  it('no reproduce solo; con controles el estado sigue al Play nativo', async () => {
    await build({ autoplay: false, controls: true })
    expect(fake().playCalls).toEqual([])
    expect(button('newsVideoPlay')).toHaveLength(0)
    await el().play()
    await flush()
    expect(button('newsVideoMute')).toHaveLength(1)
  })

  it('sin controles ofrece el botón Reproducir', async () => {
    await build({ autoplay: false })
    await button('newsVideoPlay').at(0).trigger('click')
    await flush()
    expect(fake().paused).toBe(false)
  })
})

describe('NewsVideoPlayer: sincronización y fin', () => {
  it('startAtMs posiciona el video, sumando lo que tardó en cargar', async () => {
    let clock = 1000
    let resolve
    await build({
      startAtMs: 4000,
      now: () => clock,
      resolveSrc: () => new Promise(r => { resolve = r })
    })
    clock += 1500
    resolve(URL_VIDEO)
    await flush()
    expect(fake().currentTime).toBe(5.5)
  })

  it('sin startAtMs empieza en 0 aunque tarde en cargar', async () => {
    let clock = 0
    await build({ now: () => (clock += 2000) })
    expect(fake().currentTime).toBe(0)
  })

  it('al terminar queda en el último frame y emite ended', async () => {
    await build()
    fake().finish()
    await flush()
    expect(wrapper.emitted().ended).toHaveLength(1)
    expect(fake().currentTime).toBe(10)
    expect(button('newsVideoPlay')).toHaveLength(0)
  })

  it('latePolicy cut: se pausa al terminar la fase', async () => {
    jest.useFakeTimers({ now: 0 })
    await build({ phaseEndsAt: 8000 })
    jest.advanceTimersByTime(7999)
    expect(fake().paused).toBe(false)
    jest.advanceTimersByTime(1)
    expect(fake().paused).toBe(true)
    expect(wrapper.emitted().cut).toHaveLength(1)
  })

  it('latePolicy finish: no se corta', async () => {
    jest.useFakeTimers({ now: 0 })
    await build({ phaseEndsAt: 8000, latePolicy: 'finish' })
    jest.advanceTimersByTime(20000)
    expect(fake().paused).toBe(false)
    expect(wrapper.emitted().cut).toBeUndefined()
  })

  it('una corrección de phaseEndsAt reprograma el corte', async () => {
    jest.useFakeTimers({ now: 0 })
    await build({ phaseEndsAt: 8000 })
    await wrapper.setProps({ phaseEndsAt: 12000 })
    jest.advanceTimersByTime(8000)
    expect(fake().paused).toBe(false)
    jest.advanceTimersByTime(4000)
    expect(fake().paused).toBe(true)
  })

  it('si carga con la fase ya terminada no reproduce', async () => {
    jest.useFakeTimers({ now: 9000 })
    await build({ phaseEndsAt: 8000 })
    jest.advanceTimersByTime(0)
    expect(fake().paused).toBe(true)
    expect(button('newsVideoPlay')).toHaveLength(0)
  })
})

describe('NewsVideoPlayer: pestaña oculta', () => {
  beforeEach(async () => {
    restoreVisibility()
    restoreVisibility = stubVisibility('hidden')
    FakeVideoElement.autoplayPolicy = 'block'
  })

  it('reintenta al volver a ser visible durante la fase', async () => {
    await build({ phaseEndsAt: Date.now() + 10000 })
    FakeVideoElement.autoplayPolicy = 'allow'
    await visibility('visible')
    expect(fake().paused).toBe(false)
  })

  it('no reintenta si la fase ya terminó', async () => {
    let clock = 0
    await build({ phaseEndsAt: 10000, latePolicy: 'finish', now: () => clock })
    const calls = fake().playCalls.length
    clock = 10001
    FakeVideoElement.autoplayPolicy = 'allow'
    await visibility('visible')
    expect(fake().playCalls).toHaveLength(calls)
  })

  it('un error con la pestaña oculta no se reporta y se reintenta', async () => {
    const failure = Object.assign(new Error('x'), { name: 'AbortError' })
    const spy = jest.spyOn(FakeVideoElement.prototype, 'play').mockRejectedValueOnce(failure)
    FakeVideoElement.autoplayPolicy = 'allow'
    await build()
    expect(wrapper.emitted().error).toBeUndefined()
    await visibility('visible')
    expect(spy).toHaveBeenCalledTimes(2)
    expect(fake().paused).toBe(false)
  })

  it('al desmontar deja de escuchar visibilitychange', async () => {
    await build()
    const element = fake()
    const calls = element.playCalls.length
    wrapper.destroy()
    wrapper = null
    FakeVideoElement.autoplayPolicy = 'allow'
    await visibility('visible')
    expect(element.playCalls).toHaveLength(calls)
  })
})

describe('NewsVideoPlayer: blob URL', () => {
  const blob = () => {
    const file = new Blob(['x'])
    file.fakeMedia = MEDIA
    return URL.createObjectURL(file)
  }

  it('lo revoca exactamente una vez al desmontar y pausa', async () => {
    const src = blob()
    await build({ resolveSrc: () => Promise.resolve(src) })
    const element = fake()
    wrapper.destroy()
    wrapper = null
    expect(urls.revoked).toEqual([src])
    expect(element.paused).toBe(true)
  })

  it('si resolveSrc llega tarde, lo revoca igual (una vez)', async () => {
    const src = blob()
    let resolve
    await build({ resolveSrc: () => new Promise(r => { resolve = r }) })
    wrapper.destroy()
    wrapper = null
    resolve(src)
    await flush()
    expect(urls.revoked).toEqual([src])
  })

  it('no revoca URLs remotas', async () => {
    await build()
    wrapper.destroy()
    wrapper = null
    expect(urls.revoked).toEqual([])
  })
})
