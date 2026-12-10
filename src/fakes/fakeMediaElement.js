// Hace que un <video> real de jsdom (el de una plantilla Vue) se comporte como FakeVideoElement:
// mismos medios, política de autoplay, `finish()` e `instances`.
// Cada elemento tiene detrás su propio FakeVideoElement y reenvía sus eventos.

import { FakeVideoElement } from './FakeVideoElement'

const EVENTS = ['loadedmetadata', 'loadeddata', 'error', 'play', 'pause', 'ended']
const READ_ONLY = ['duration', 'videoWidth', 'videoHeight', 'readyState', 'paused', 'ended', 'error']

let fakes = new WeakMap()

export function fakeFor (element) {
  let fake = fakes.get(element)
  if (!fake) {
    fake = new FakeVideoElement()
    fakes.set(element, fake)
    EVENTS.forEach(type => fake.addEventListener(type, () => element.dispatchEvent(new Event(type))))
  }
  return fake
}

export function installFakeMediaElement () {
  fakes = new WeakMap()
  const proto = HTMLVideoElement.prototype
  const previous = new Map()
  const define = (key, descriptor) => {
    previous.set(key, Object.getOwnPropertyDescriptor(proto, key))
    Object.defineProperty(proto, key, { configurable: true, ...descriptor })
  }
  const method = fn => ({ writable: true, value: fn })

  READ_ONLY.forEach(key => define(key, { get () { return fakeFor(this)[key] } }))
  define('src', {
    get () { return fakeFor(this).src },
    set (value) { fakeFor(this).src = value }
  })
  define('currentTime', {
    get () { return fakeFor(this).currentTime },
    set (value) { fakeFor(this).currentTime = value }
  })
  define('muted', {
    get () { return fakeFor(this).muted },
    set (value) {
      const fake = fakeFor(this)
      if (fake.muted === value) return
      fake.muted = value
      // como el navegador: el evento llega después
      Promise.resolve().then(() => this.dispatchEvent(new Event('volumechange')))
    }
  })
  define('play', method(function () { return fakeFor(this).play() }))
  define('pause', method(function () { fakeFor(this).pause() }))
  define('load', method(function () {}))

  return function restore () {
    previous.forEach((descriptor, key) => {
      if (descriptor) Object.defineProperty(proto, key, descriptor)
      else delete proto[key]
    })
  }
}
