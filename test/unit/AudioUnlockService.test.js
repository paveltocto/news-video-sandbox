import { createAudioUnlockService, audioUnlockService } from '@/core/services/news-video/AudioUnlockService'
import { stubUserActivation } from '../../src/fakes/browserStubs'

const gesture = type => document.body.dispatchEvent(new Event(type, { bubbles: true }))

describe('AudioUnlockService', () => {
  let service
  afterEach(() => service && service.stop())

  it.each(['pointerdown', 'keydown'])('se desbloquea con el primer %s, una sola vez', type => {
    service = createAudioUnlockService()
    const onUnlock = jest.fn()
    service.onUnlock(onUnlock)
    service.start()
    expect(service.unlocked).toBe(false)
    gesture(type)
    gesture('pointerdown')
    gesture('keydown')
    expect(service.unlocked).toBe(true)
    expect(onUnlock).toHaveBeenCalledTimes(1)
  })

  it('escucha en captura y no se duplica al llamar start dos veces', () => {
    const add = jest.spyOn(document, 'addEventListener')
    service = createAudioUnlockService()
    service.start()
    service.start()
    expect(add.mock.calls.map(c => [c[0], c[2]])).toEqual([
      ['pointerdown', { once: true, capture: true }],
      ['keydown', { once: true, capture: true }]
    ])
  })

  it('arranca desbloqueado si el navegador ya registró un gesto', () => {
    const restore = stubUserActivation(true)
    service = createAudioUnlockService()
    expect(service.unlocked).toBe(true)
    restore()
  })

  it('stop deja de escuchar y se puede cancelar la suscripción', () => {
    service = createAudioUnlockService()
    const onUnlock = jest.fn()
    service.start()
    service.stop()
    gesture('keydown')
    expect(service.unlocked).toBe(false)

    const unsubscribe = service.onUnlock(onUnlock)
    unsubscribe()
    service.start()
    gesture('keydown')
    expect(onUnlock).not.toHaveBeenCalled()
  })

  it('exporta una instancia compartida', () => {
    expect(typeof audioUnlockService.start).toBe('function')
  })
})
