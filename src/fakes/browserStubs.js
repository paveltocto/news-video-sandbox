// Stubs de APIs del navegador que jsdom no trae o que hay que controlar en tests.
// Cada función devuelve `restore()`.

function defineTemp (obj, key, value) {
  const had = Object.prototype.hasOwnProperty.call(obj, key)
  const prev = Object.getOwnPropertyDescriptor(obj, key)
  Object.defineProperty(obj, key, { configurable: true, writable: true, value })
  return () => {
    if (had) Object.defineProperty(obj, key, prev)
    else delete obj[key]
  }
}

/**
 * URL.createObjectURL / revokeObjectURL. Guarda qué blob hay detrás de cada URL,
 * para que FakeVideoElement sepa qué "video" se le asignó.
 */
export function installObjectURL () {
  const map = new Map()
  const created = []
  const revoked = []
  let seq = 0
  const restoreCreate = defineTemp(URL, 'createObjectURL', blob => {
    const url = `blob:fake/${++seq}`
    map.set(url, blob)
    created.push(url)
    return url
  })
  const restoreRevoke = defineTemp(URL, 'revokeObjectURL', url => {
    map.delete(url)
    revoked.push(url)
  })
  installObjectURL.current = map
  return {
    map,
    created,
    revoked,
    restore () {
      restoreCreate()
      restoreRevoke()
      installObjectURL.current = null
    }
  }
}
installObjectURL.current = null

export function stubConnection ({ effectiveType = '4g', saveData = false } = {}) {
  return defineTemp(navigator, 'connection', { effectiveType, saveData })
}

export function removeConnection () {
  return defineTemp(navigator, 'connection', undefined)
}

export function stubStorageEstimate ({ quota = 10 * 1024 ** 3, usage = 0 } = {}) {
  const storage = { estimate: async () => ({ quota, usage }) }
  return defineTemp(navigator, 'storage', storage)
}

export function stubUserActivation (hasBeenActive = false) {
  return defineTemp(navigator, 'userActivation', { hasBeenActive, isActive: hasBeenActive })
}

export function stubVisibility (state = 'visible') {
  const restoreState = defineTemp(document, 'visibilityState', state)
  const restoreHidden = defineTemp(document, 'hidden', state === 'hidden')
  return () => { restoreState(); restoreHidden() }
}

export function stubOnline (online = true) {
  return defineTemp(navigator, 'onLine', online)
}

/** File con tamaño falso (para no reservar 35 MB en memoria) y metadatos de prueba. */
export function makeFakeFile ({ name = 'video.mp4', type = 'video/mp4', size = 1024, media = null, meta = null } = {}) {
  const file = new File([new Uint8Array(Math.min(size, 16))], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  if (media) file.fakeMedia = media // lo que "verá" el <video>
  if (meta) file.meta = meta // lo que "verá" el backend simulado
  return file
}
