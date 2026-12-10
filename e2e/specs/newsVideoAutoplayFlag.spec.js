// Proyecto `autoplay-flag`: el equipo del board con --autoplay-policy=no-user-gesture-required.
import { test, expect } from '@playwright/test'

test('con el flag de kiosko: con sonido sin ningún gesto', async ({ page }) => {
  await page.goto('/pages/news-video-player.html')
  await expect(page.getByRole('button', { name: 'Silenciar' })).toBeVisible()
  const video = page.locator('video')
  await expect.poll(() => video.evaluate(v => v.paused)).toBe(false)
  expect(await video.evaluate(v => v.muted)).toBe(false)
})
