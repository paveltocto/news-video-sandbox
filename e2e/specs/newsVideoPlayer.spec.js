import { test, expect } from '@playwright/test'

const state = page => page.locator('video').evaluate(v => ({ muted: v.muted, paused: v.paused }))
const playing = page => expect.poll(() => state(page).then(s => s.paused)).toBe(false)

test('sin gesto: arranca silenciado con "Activar sonido", que quita el muted', async ({ page }) => {
  await page.goto('/pages/news-video-player.html')
  const unmute = page.getByRole('button', { name: 'Activar sonido' })
  await expect(unmute).toBeVisible()
  await playing(page)
  expect(await state(page)).toEqual({ muted: true, paused: false })

  await unmute.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Silenciar' })).toBeVisible()
  expect(await state(page)).toEqual({ muted: false, paused: false })
})

test('con un click previo en la página: arranca con sonido', async ({ page }) => {
  await page.goto('/pages/news-video-player.html?manual=1')
  await page.getByRole('button', { name: 'Montar' }).click()
  await expect(page.getByRole('button', { name: 'Silenciar' })).toBeVisible()
  expect(await state(page)).toEqual({ muted: false, paused: false })
})
