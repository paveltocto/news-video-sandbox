// E2E en Chrome real (el Chromium de Playwright no trae H.264/AAC).
const { defineConfig } = require('@playwright/test')

module.exports = defineConfig({
  testDir: 'e2e/specs',
  timeout: 30000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
    headless: true
  },
  projects: [
    {
      name: 'chrome',
      testIgnore: /AutoplayFlag/
    },
    {
      // Board en kiosko: autoplay con sonido permitido sin gesto.
      name: 'autoplay-flag',
      testMatch: /AutoplayFlag/,
      use: { launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } }
    }
  ],
  webServer: {
    command: 'node e2e/build.mjs && node e2e/server.mjs 4173',
    url: 'http://localhost:4173/pages/validate.html',
    reuseExistingServer: false
  }
})
