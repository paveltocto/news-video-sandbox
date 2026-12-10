import { playWithFallback } from '@/core/utils/news-video/playWithFallback'
import { FakeVideoElement } from '../../src/fakes/FakeVideoElement'

beforeEach(() => FakeVideoElement.reset())

describe('playWithFallback (tabla de 3 niveles)', () => {
  it.each([
    // política, gesto, wantSound, resultado, muted
    ['allow', false, true, 'sound', false],
    ['allow', false, false, 'muted', true],
    ['allow', true, true, 'sound', false],
    ['allow', true, false, 'muted', true],
    ['muted-only', false, true, 'muted', true],
    ['muted-only', false, false, 'muted', true],
    ['muted-only', true, true, 'sound', false],
    ['muted-only', true, false, 'muted', true],
    ['block', false, true, 'blocked', true],
    ['block', false, false, 'blocked', true],
    ['block', true, true, 'blocked', true],
    ['block', true, false, 'blocked', true]
  ])('política %s, gesto %s, wantSound %s -> %s', async (policy, gesture, wantSound, result, muted) => {
    FakeVideoElement.autoplayPolicy = policy
    FakeVideoElement.userGesture = gesture
    const video = new FakeVideoElement()
    await expect(playWithFallback(video, wantSound)).resolves.toBe(result)
    expect(video.muted).toBe(muted)
  })

  const failure = name => Object.assign(new Error(name), { name })

  it('propaga un error que no es NotAllowedError (primer intento)', async () => {
    const video = { play: jest.fn().mockRejectedValue(failure('NotSupportedError')) }
    await expect(playWithFallback(video, true)).rejects.toThrow('NotSupportedError')
    expect(video.play).toHaveBeenCalledTimes(1)
  })

  it('propaga un error que no es NotAllowedError (segundo intento)', async () => {
    const video = {
      play: jest.fn()
        .mockRejectedValueOnce(failure('NotAllowedError'))
        .mockRejectedValueOnce(failure('AbortError'))
    }
    await expect(playWithFallback(video, true)).rejects.toThrow('AbortError')
  })
})
