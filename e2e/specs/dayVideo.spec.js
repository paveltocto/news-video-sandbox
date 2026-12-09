import { test, expect } from '@playwright/test'

const radio = (page, day, id) => page.locator(`fieldset:has(legend:text("Video del día ${day}")) input[type=radio][value="${id}"]`)

test('radios excluyentes por día, independientes entre días y navegables con flechas', async ({ page }) => {
  await page.goto('/pages/day-video.html')
  await expect(radio(page, 4, 41)).toBeChecked()
  await expect(radio(page, 5, 51)).toBeChecked()
  // la noticia sin video no tiene radio
  await expect(page.locator('input[type=radio][value="40"]')).toHaveCount(0)

  await radio(page, 4, 41).focus()
  await page.keyboard.press('ArrowDown')
  await expect(radio(page, 4, 42)).toBeChecked()
  await expect(radio(page, 4, 41)).not.toBeChecked()
  await expect(radio(page, 5, 51)).toBeChecked() // el otro día no cambia
  expect(await page.evaluate(() => window.DayVideoState[4])).toBe(42)

  await page.keyboard.press('ArrowDown')
  await expect(radio(page, 4, 43)).toBeChecked()
  // Tab sale del grupo (un solo tab stop) hacia el Preview de la noticia 43, la siguiente en el DOM
  await page.keyboard.press('Tab')
  await expect(page.locator('[data-test=preview]').nth(2)).toBeFocused()
})

test('Preview: foco en el modal, foco atrapado, Escape cierra y devuelve el foco', async ({ page }) => {
  await page.goto('/pages/day-video.html')
  const opener = page.locator('[data-test=preview]').first()
  await opener.focus()
  await page.keyboard.press('Enter')
  const dialog = page.locator('[role=dialog]')
  await expect(dialog).toBeVisible()
  await expect(page.locator('[data-test=modal-close]')).toBeFocused()

  // 3 tabs recorren video + cerrar y vuelven al inicio sin salir del diálogo
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => Boolean(document.activeElement.closest('[role=dialog]')))).toBe(true)
  }
  await page.keyboard.press('Shift+Tab')
  expect(await page.evaluate(() => Boolean(document.activeElement.closest('[role=dialog]')))).toBe(true)

  // Limitación conocida: con el foco dentro de los controles nativos del <video>, Chrome no entrega
  // las teclas a la página (ni Escape); desde ahí Tab llega al botón Cerrar. Escape se prueba fuera de ellos.
  await page.locator('[data-test=modal-close]').focus()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('Preview reproduce el video del día', async ({ page }) => {
  await page.goto('/pages/day-video.html')
  await page.locator('[data-test=preview]').first().click()
  const video = page.locator('[data-test=modal-video]')
  await expect.poll(() => video.evaluate(v => v.readyState)).toBeGreaterThanOrEqual(2)
  expect(await video.evaluate(async v => { v.muted = true; await v.play(); return !v.paused })).toBe(true)
})

test('día bloqueado: radios deshabilitados pero el Preview sigue disponible', async ({ page }) => {
  await page.goto('/pages/day-video.html?locked=1')
  await expect(radio(page, 4, 41)).toBeDisabled()
  await expect(radio(page, 5, 52)).toBeDisabled()
  await page.locator('[data-test=preview]').first().click()
  await expect(page.locator('[role=dialog]')).toBeVisible()
})
