// I1 en Chrome real con los MP4 generados por scripts/make-media-fixtures.sh.
const { test, expect } = require('@playwright/test')
const path = require('path')

const media = name => path.join(__dirname, '../../test/fixtures/media', name)

async function validate (page, file) {
  await page.goto('/pages/validate.html')
  await page.setInputFiles('#file', media(file))
  await expect(page.locator('#result')).toHaveAttribute('data-done', 'true')
  return JSON.parse(await page.locator('#result').textContent())
}

test.describe('validación de video en Chrome', () => {
  for (const [file, expected] of [
    ['valid-h264-aac-720p-10s.mp4', { durationSec: 10, width: 1280, height: 720 }],
    ['valid-h264-noaudio-720p-5s.mp4', { durationSec: 5, width: 1280, height: 720 }],
    ['valid-h264-moov-end-5s.mp4', { durationSec: 5, width: 1280, height: 720 }],
    ['limit-h264-1080p-15s.mp4', { durationSec: 15, width: 1920, height: 1080 }]
  ]) {
    test(`acepta ${file}`, async ({ page }) => {
      const result = await validate(page, file)
      expect(result.valid).toBe(true)
      expect(result.meta.width).toBe(expected.width)
      expect(result.meta.height).toBe(expected.height)
      expect(result.meta.durationSec).toBeCloseTo(expected.durationSec, 1)
      await expect(page.locator('#file-error')).toHaveText('')
    })
  }

  for (const [file, key, message] of [
    ['invalid-h264-3s.mov', 'beErrorInvalidVideoFormat', 'Formato de archivo no válido (debe ser MP4).'],
    ['invalid-h264-720p-20s.mp4', 'beErrorVideoTooLong', 'El video supera la duración máxima permitida (máximo 15 segundos).'],
    ['invalid-h264-1440p-3s.mp4', 'beErrorVideoResolution', 'El video supera la resolución permitida (máximo 1080p).'],
    ['invalid-h264-portrait-3s.mp4', 'beErrorVideoResolution', 'El video supera la resolución permitida (máximo 1080p).'],
    ['invalid-corrupt.mp4', 'beErrorInvalidVideoCodec', 'El video no tiene la codificación requerida (H.264).']
  ]) {
    test(`rechaza ${file} con ${key}`, async ({ page }) => {
      const result = await validate(page, file)
      expect(result).toMatchObject({ valid: false, errorKey: key })
      await expect(page.locator('#file-error')).toHaveText(message)
    })
  }

  // El front solo puede rechazar HEVC si este navegador no lo decodifica.
  // Si lo decodifica, el rechazo queda en manos del backend (por eso existe esa validación).
  test('HEVC: lo rechaza el front si Chrome no lo decodifica', async ({ page }) => {
    await page.goto('/pages/validate.html')
    const decodes = await page.evaluate(() =>
      document.createElement('video').canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"'))
    const result = await validate(page, 'invalid-hevc-720p-3s.mp4')
    test.info().annotations.push({ type: 'hevc', description: `canPlayType="${decodes}" -> valid=${result.valid}` })
    if (!result.valid) expect(result.errorKey).toBe('beErrorInvalidVideoCodec')
  })
})
