import { test, expect } from '@playwright/test'
import path from 'node:path'

const media = name => path.resolve('test/fixtures/media', name)

async function open (page) {
  const uploads = []
  page.on('request', r => { if (r.url().endsWith('/api/media/videos')) uploads.push(r) })
  await page.goto('/pages/news-video-field.html')
  return uploads
}

test('archivo inválido: muestra el mensaje y no hace ningún request', async ({ page }) => {
  const uploads = await open(page)
  await page.setInputFiles('input[type=file]', media('invalid-h264-720p-20s.mp4'))
  await expect(page.locator('[data-test=error]')).toHaveText('El video supera la duración máxima permitida (máximo 15 segundos).')
  expect(uploads).toHaveLength(0)
  await expect(page.locator('input[type=file]')).toHaveAttribute('aria-invalid', 'true')
})

test('archivo válido: sube con progreso y luego hay un Preview reproducible', async ({ page }) => {
  const uploads = await open(page)
  await page.setInputFiles('input[type=file]', media('valid-h264-aac-720p-10s.mp4'))
  await expect(page.locator('[data-test=preview]')).toBeVisible()
  expect(uploads).toHaveLength(1)
  const state = await page.evaluate(() => window.NewsVideoFieldState)
  expect(state.videoMediaId).toBe('media-e2e-0001')

  await page.click('[data-test=preview]')
  const video = page.locator('[data-test=modal-video]')
  await expect(video).toBeVisible()
  await expect.poll(() => video.evaluate(v => v.readyState)).toBeGreaterThanOrEqual(2)
  const played = await video.evaluate(async v => { v.muted = true; await v.play(); return !v.paused })
  expect(played).toBe(true)
  // el preview usa el archivo local (blob:), no la URL remota
  expect(await video.getAttribute('src')).toMatch(/^blob:/)
})

test('mientras sube muestra la barra de progreso accesible y luego desaparece', async ({ page }) => {
  await open(page)
  await page.route('**/api/media/videos', async route => {
    await new Promise(resolve => setTimeout(resolve, 600))
    await route.continue()
  })
  await page.setInputFiles('input[type=file]', media('valid-h264-aac-720p-10s.mp4'))
  const bar = page.locator('[role=progressbar]')
  // sin el CSS de Bootstrap, una barra al 0 % no tiene ancho: se comprueba que exista
  await expect(bar).toHaveCount(1)
  await expect(bar).toHaveAttribute('aria-valuemin', '0')
  await expect(bar).toHaveAttribute('aria-valuemax', '100')
  await expect(page.locator('[data-test=cancel]')).toBeVisible()
  await expect(page.locator('[data-test=preview]')).toBeVisible()
  await expect(bar).toHaveCount(0)
})

test('eliminar deja el campo vacío', async ({ page }) => {
  await open(page)
  await page.setInputFiles('input[type=file]', media('valid-h264-aac-720p-10s.mp4'))
  await page.click('[data-test=remove]')
  await expect(page.locator('[data-test=preview]')).toHaveCount(0)
  expect(await page.evaluate(() => window.NewsVideoFieldState.videoMediaId)).toBeNull()
})

test('cancelar aborta el request real y permite elegir otro archivo', async ({ page }) => {
  await open(page)
  await page.route('**/api/media/videos', () => {}) // nunca responde
  await page.setInputFiles('input[type=file]', media('valid-h264-aac-720p-10s.mp4'))
  const failed = page.waitForEvent('requestfailed')
  await page.click('[data-test=cancel]')
  await failed
  await expect(page.locator('[data-test=error]')).toHaveText('Subida cancelada.')
  await expect(page.locator('input[type=file]')).toBeEnabled()
})

test('un error del backend llega traducido', async ({ page }) => {
  await open(page)
  await page.route('**/api/media/videos', route =>
    route.fulfill({ status: 400, json: ['beErrorInvalidVideoCodec'] })
  )
  await page.setInputFiles('input[type=file]', media('valid-h264-aac-720p-10s.mp4'))
  await expect(page.locator('[data-test=error]')).toHaveText(
    'El video no tiene la codificación requerida (H.264).'
  )
})
