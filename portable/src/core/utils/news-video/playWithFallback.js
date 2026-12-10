// Fallback de autoplay en 3 niveles (documento funcional). La verdad la da `play()`.

/**
 * @returns {Promise<'sound'|'muted'|'blocked'>}
 * @throws cualquier error de `play()` que no sea `NotAllowedError`.
 */
export async function playWithFallback(video, wantSound) {
  video.muted = !wantSound
  try {
    await video.play()
    return wantSound ? 'sound' : 'muted'
  } catch (e) {
    if (e.name !== 'NotAllowedError') throw e
  }
  if (wantSound) {
    video.muted = true
    try {
      await video.play()
      return 'muted'
    } catch (e) {
      if (e.name !== 'NotAllowedError') throw e
    }
  }
  return 'blocked'
}
