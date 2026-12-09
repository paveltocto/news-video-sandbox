// <video> controlable para jsdom (que no decodifica ni reproduce nada).
//
// Qué "contiene" cada src se define con un descriptor de medio:
//   { duration, width, height }        -> loadedmetadata + loadeddata
//   { duration, width, height, decodeError: true } -> loadedmetadata y luego error
//                                         (p. ej. HEVC: se lee el contenedor, no se decodifica)
//   { error: true }                    -> error sin metadatos (corrupto / no soportado)
//   { never: true }                    -> nunca dispara nada (para probar timeouts)
// El descriptor sale de `file.fakeMedia` (si el src es un blob URL de installObjectURL)
// o del registro estático `FakeVideoElement.media`.
//
// Política de autoplay: FakeVideoElement.autoplayPolicy
//   'allow'       -> play() con o sin sonido resuelve
//   'muted-only'  -> con sonido rechaza NotAllowedError, silenciado resuelve
//   'block'       -> siempre rechaza NotAllowedError
// `FakeVideoElement.userGesture = true` permite sonido aunque la política sea 'muted-only'.

import { installObjectURL } from './browserStubs'

function notAllowed () {
  const err = new Error('play() failed because the user didn\'t interact with the document first.')
  err.name = 'NotAllowedError'
  return err
}

export class FakeVideoElement extends EventTarget {
  constructor () {
    super()
    this._src = ''
    this.muted = false
    this.playsInline = false
    this.preload = 'auto'
    this.loop = false
    this.currentTime = 0
    this.duration = NaN
    this.videoWidth = 0
    this.videoHeight = 0
    this.paused = true
    this.ended = false
    this.readyState = 0
    this.error = null
    this.playCalls = []
    FakeVideoElement.instances.push(this)
  }

  get src () { return this._src }
  set src (value) {
    this._src = value
    this.readyState = 0
    this.duration = NaN
    this.error = null
    if (!value) return
    const media = FakeVideoElement.resolveMedia(value)
    Promise.resolve().then(() => this._load(media, value))
  }

  removeAttribute (name) {
    if (name === 'src') this._src = ''
  }

  load () {}

  _load (media, forSrc) {
    if (this._src !== forSrc || !media || media.never) return
    if (media.error) {
      this.error = { code: 4, message: 'MEDIA_ERR_SRC_NOT_SUPPORTED' }
      this.dispatchEvent(new Event('error'))
      return
    }
    this.duration = media.duration
    this.videoWidth = media.width
    this.videoHeight = media.height
    this.readyState = 1
    this.dispatchEvent(new Event('loadedmetadata'))
    if (media.decodeError) {
      this.error = { code: 3, message: 'MEDIA_ERR_DECODE' }
      this.dispatchEvent(new Event('error'))
      return
    }
    this.readyState = 2
    this.dispatchEvent(new Event('loadeddata'))
  }

  play () {
    this.playCalls.push({ muted: this.muted })
    const policy = FakeVideoElement.autoplayPolicy
    const allowed = policy === 'allow' ||
      (policy === 'muted-only' && (this.muted || FakeVideoElement.userGesture))
    if (!allowed) return Promise.reject(notAllowed())
    this.paused = false
    this.dispatchEvent(new Event('play'))
    return Promise.resolve()
  }

  pause () {
    this.paused = true
    this.dispatchEvent(new Event('pause'))
  }

  /** Simula que el video llegó al final. */
  finish () {
    this.currentTime = this.duration
    this.paused = true
    this.ended = true
    this.dispatchEvent(new Event('ended'))
  }

  static resolveMedia (src) {
    const blob = installObjectURL.current && installObjectURL.current.get(src)
    if (blob && blob.fakeMedia) return blob.fakeMedia
    return FakeVideoElement.media.get(src) || null
  }

  static reset () {
    FakeVideoElement.media = new Map()
    FakeVideoElement.autoplayPolicy = 'allow'
    FakeVideoElement.userGesture = false
    FakeVideoElement.instances = []
  }
}
FakeVideoElement.reset()

/** Fábrica para inyectar donde el código crea un <video>. */
export const createFakeVideo = () => new FakeVideoElement()
