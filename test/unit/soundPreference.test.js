import {
  SOUND_PREFERENCE_KEY,
  getSoundPreference,
  setSoundPreference,
  wantsSound
} from '@/core/utils/news-video/soundPreference'

beforeEach(() => sessionStorage.clear())

describe('soundPreference', () => {
  it('sin nada guardado quiere sonido', () => {
    expect(getSoundPreference()).toBe('on')
    expect(wantsSound()).toBe(true)
  })

  it('guarda off y on en sessionStorage', () => {
    setSoundPreference('off')
    expect(sessionStorage.getItem(SOUND_PREFERENCE_KEY)).toBe('off')
    expect(SOUND_PREFERENCE_KEY).toBe('newsVideoSound')
    expect(wantsSound()).toBe(false)
    setSoundPreference('on')
    expect(wantsSound()).toBe(true)
  })

  it('un storage que falla no rompe y asume sonido', () => {
    const broken = {
      getItem: () => { throw new Error('SecurityError') },
      setItem: () => { throw new Error('QuotaExceededError') }
    }
    expect(() => setSoundPreference('off', broken)).not.toThrow()
    expect(wantsSound(broken)).toBe(true)
  })
})
