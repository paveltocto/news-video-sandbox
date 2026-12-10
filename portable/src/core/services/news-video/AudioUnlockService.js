// Recuerda si la página ya recibió un gesto (click, tap o tecla). Es solo una pista para la UI
// (p. ej. no mostrar el modal de activar audio): quien decide si hay sonido es `video.play()`.
import Vue from 'vue'

const GESTURES = ['pointerdown', 'keydown']
const OPTIONS = { once: true, capture: true }

export function createAudioUnlockService({
  document: doc = window.document,
  navigator: nav = window.navigator
} = {}) {
  const state = Vue.observable({
    unlocked: Boolean(nav.userActivation && nav.userActivation.hasBeenActive)
  })
  const listeners = new Set()
  let listening = false

  const stop = () => {
    GESTURES.forEach(type => doc.removeEventListener(type, unlock, OPTIONS))
    listening = false
  }
  function unlock() {
    stop()
    state.unlocked = true
    listeners.forEach(callback => callback())
  }

  return {
    get unlocked() {
      return state.unlocked
    },
    start() {
      if (listening || state.unlocked) return
      listening = true
      GESTURES.forEach(type => doc.addEventListener(type, unlock, OPTIONS))
    },
    stop,
    /** @returns {() => void} cancela la suscripción */
    onUnlock(callback) {
      listeners.add(callback)
      return () => listeners.delete(callback)
    }
  }
}

export const audioUnlockService = createAudioUnlockService()
