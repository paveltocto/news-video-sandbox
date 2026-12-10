// Preferencia de sonido del estudiante, por sesión. Si el storage no está disponible
// (modo privado, permisos), se asume que quiere sonido y nada falla.

export const SOUND_PREFERENCE_KEY = 'newsVideoSound'

/** @returns {'on'|'off'} */
export function getSoundPreference(storage) {
  try {
    const value = (storage || window.sessionStorage).getItem(SOUND_PREFERENCE_KEY)
    return value === 'off' ? 'off' : 'on'
  } catch (e) {
    return 'on'
  }
}

/** @param {'on'|'off'} value */
export function setSoundPreference(value, storage) {
  try {
    ;(storage || window.sessionStorage).setItem(SOUND_PREFERENCE_KEY, value)
  } catch (e) {
    // sin storage la preferencia dura lo que dure el video
  }
}

export const wantsSound = storage => getSoundPreference(storage) !== 'off'
