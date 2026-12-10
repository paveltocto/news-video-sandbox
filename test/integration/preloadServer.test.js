// MockCompetitionServer + hub + servicio de precarga. El handler real de NewsPrefetch llega en I6.
import { createVideoPreloadService } from '@/core/services/news-video/VideoPreloadService'
import { MockCompetitionServer } from '../../src/mocks/MockCompetitionServer'
import { MockCompetitionHub } from '../../src/mocks/MockCompetitionHub'
import { makeNews, makeVideo } from '../../src/contracts/fixtures'
import { HUB_EVENTS, HUB_METHODS, ROUND_STATUS } from '../../src/contracts/types'
import { FakeCacheStorage } from '../../src/fakes/FakeCacheStorage'
import { installObjectURL } from '../../src/fakes/browserStubs'
import { flush, makeFetch, makeStorage } from '../support/preload'

const ROUND = 123
const video = id => makeVideo({ id, durationMs: 10000 })

let urls
beforeEach(() => {
  jest.useFakeTimers()
  urls = installObjectURL()
})
afterEach(() => {
  urls.restore()
  jest.useRealTimers()
})

async function setup() {
  const net = makeFetch()
  const service = createVideoPreloadService({
    fetch: net.fetch,
    caches: new FakeCacheStorage(),
    storage: makeStorage()
  })
  service.enable({ profile: 'board', competitionId: 1 })
  const server = new MockCompetitionServer({
    roundId: ROUND,
    numberOfDays: 3,
    secondsPerDay: 60,
    days: { 2: { news: [makeNews(20, video('dia2'))] } }
  })
  const hub = new MockCompetitionHub({ name: 'board' })
  hub.connect(server)
  hub.on(HUB_EVENTS.NEWS_PREFETCH, (roundId, day, selected) => {
    if (roundId !== ROUND) return
    service.enqueue(selected.url, 'P2', selected.sizeBytes, { roundId, day })
  })
  await hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
  server.start()
  jest.advanceTimersByTime(30000) // lead del día 1
  await flush()
  return { service, server, ...net }
}

it('el NewsPrefetch deja el video en caché y la fase lo toma sin otra descarga', async () => {
  const { service, server, calls, fetch } = await setup()
  calls[0].ok({ size: calls[0].url.length })
  await flush()
  jest.advanceTimersByTime(30000)
  expect(server.status).toBe(ROUND_STATUS.VIDEO)
  await expect(service.getPlayableSrc(video('dia2').url)).resolves.toMatch(/^blob:/)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('un segundo NewsPrefetch del mismo día cancela la descarga anterior', async () => {
  const { server, calls } = await setup()
  server.setNewsVideo(2, 20, video('nuevo'))
  await flush()
  expect(calls).toHaveLength(2)
  expect(calls[0].signal.aborted).toBe(true)
  expect(calls[1].url).toBe(video('nuevo').url)
})

it('al cambiar de round se abortan sus descargas', async () => {
  const { service, calls } = await setup()
  service.abortRound(ROUND)
  expect(calls[0].signal.aborted).toBe(true)
  await expect(service.getPlayableSrc(video('dia2').url)).resolves.toBe(video('dia2').url)
})
