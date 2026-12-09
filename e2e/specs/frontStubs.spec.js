const { test, expect } = require('@playwright/test')

test('los stubs del front funcionan en el navegador: CustomModal abre y cierra', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/pages/front-stubs.html')
  await page.getByRole('button', { name: 'Abrir' }).click()
  await expect(page.getByRole('dialog')).toContainText('contenido del modal')
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(errors).toEqual([])
})
