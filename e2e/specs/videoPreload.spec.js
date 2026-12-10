const fs = require('fs')
const path = require('path')
const { test, expect } = require('@playwright/test')

const FILE = 'valid-h264-aac-720p-10s.mp4'
const SIZE = fs.statSync(path.resolve('test/fixtures/media', FILE)).size
// La página se abre en 127.0.0.1 y el video sale de localhost: otro origen, como una CDN.
const PAGE = 'http://127.0.0.1:4173/pages/video-preload.html'
const VIDEO = `http://localhost:4173/media/${FILE}`

test('precarga contra el CDN: 200 con CORS en Cache Storage y blob sin otro request', async ({ page }) => {
  const requests = []
  page.on('request', request => {
    if (request.url() === VIDEO) requests.push(request.headers())
  })
  await page.goto(PAGE)

  const stored = await page.evaluate(
    async ([url, size]) => {
      await window.preload.enable({ profile: 'portfolio', competitionId: 1 })
      const result = await window.preload.enqueue(url, 'P0', size, { roundId: 1, day: 2 })
      const response = await caches.match(url)
      return {
        result,
        status: response.status,
        type: response.type,
        size: (await response.blob()).size
      }
    },
    [VIDEO, SIZE]
  )
  expect(stored).toEqual({ result: true, status: 200, type: 'cors', size: SIZE })
  expect(requests).toHaveLength(1)
  expect(requests[0].range).toBeUndefined()

  const played = await page.evaluate(async url => {
    const src = await window.preload.getPlayableSrc(url)
    const video = document.createElement('video')
    video.src = src
    document.body.appendChild(video)
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve
      video.onerror = reject
    })
    return { src, readyState: video.readyState }
  }, VIDEO)
  expect(played.src).toMatch(/^blob:/)
  expect(played.readyState).toBeGreaterThanOrEqual(2)
  expect(requests).toHaveLength(1)
})

test('tras recargar, el video sigue en caché', async ({ page }) => {
  await page.goto(PAGE)
  await page.evaluate(
    async ([url, size]) => {
      await window.preload.enable({ profile: 'board', competitionId: 1 })
      await window.preload.enqueue(url, 'P0', size, { roundId: 1, day: 2 })
    },
    [VIDEO, SIZE]
  )
  await page.reload()
  const requests = []
  page.on('request', request => {
    if (request.url() === VIDEO) requests.push(request)
  })
  const src = await page.evaluate(async url => {
    await window.preload.enable({ profile: 'board', competitionId: 1 })
    return window.preload.getPlayableSrc(url)
  }, VIDEO)
  expect(src).toMatch(/^blob:/)
  expect(requests).toHaveLength(0)
})
