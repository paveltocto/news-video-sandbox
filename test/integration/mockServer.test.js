import { MockCompetitionServer, ServerError } from '../../src/mocks/MockCompetitionServer'
import { MockCompetitionHub } from '../../src/mocks/MockCompetitionHub'
import { makeNews, makeVideo } from '../../src/contracts/fixtures'
import { ROUND_STATUS, HUB_EVENTS, HUB_METHODS, VIDEO_ERROR_KEYS } from '../../src/contracts/types'

const SEC = 1000
const ROUND = 123

function buildServer (extra = {}) {
  return new MockCompetitionServer({
    roundId: ROUND,
    numberOfDays: 6,
    secondsPerDay: 60,
    days: {
      3: { news: [makeNews(30)] },
      4: { news: [makeNews(40), makeNews(41, makeVideo({ id: 'dia4', durationMs: 10 * SEC }))] },
      6: { news: [makeNews(60, makeVideo({ id: 'dia6', durationMs: 14800 }))] }
    },
    ...extra
  })
}

function connect (server, name) {
  const hub = new MockCompetitionHub({ name })
  hub.connect(server)
  return hub
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('MockCompetitionServer: ejemplo del documento (días de 60 s, día 4 con video de 10 s)', () => {
  it('reproduce la línea de tiempo t=0..130 contada desde el inicio del día 3', async () => {
    const server = buildServer()
    const board = connect(server, 'board')
    await board.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    server.start()

    jest.advanceTimersByTime(120 * SEC) // empieza el día 3
    expect(server.status).toBe(ROUND_STATUS.IN_PROGRESS)
    expect(server.day).toBe(3)
    const day3Start = server.clockMs

    jest.advanceTimersByTime(29.9 * SEC)
    expect(board.eventsOf(HUB_EVENTS.NEWS_PREFETCH)).toHaveLength(0)
    jest.advanceTimersByTime(0.1 * SEC) // t=30
    const prefetch = board.eventsOf(HUB_EVENTS.NEWS_PREFETCH)
    expect(prefetch).toHaveLength(1)
    const [roundId, day, video] = prefetch[0]
    expect(roundId).toBe(ROUND)
    expect(day).toBe(4)
    expect(video).toMatchObject({ newsId: 41, durationMs: 10 * SEC, posterUrl: null })
    expect(video).not.toHaveProperty('title') // solo URL y metadatos

    jest.advanceTimersByTime(30 * SEC) // t=60
    expect(server.day).toBe(4)
    expect(server.status).toBe(ROUND_STATUS.VIDEO)
    expect(server.isLocked(4)).toBe(true)
    expect(server.published.has(4)).toBe(false) // las noticias escritas aún no

    jest.advanceTimersByTime(10 * SEC) // t=70
    expect(server.status).toBe(ROUND_STATUS.IN_PROGRESS)
    expect(server.dayElapsedMs).toBe(0)
    expect(server.published.has(4)).toBe(true)

    jest.advanceTimersByTime(60 * SEC) // t=130
    expect(server.day).toBe(5)
    expect(server.clockMs - day3Start).toBe(130 * SEC)
  })

  it('un día sin video no tiene fase y no emite NewsPrefetch', async () => {
    const server = buildServer()
    const board = connect(server, 'board')
    await board.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    server.start()
    jest.advanceTimersByTime(250 * SEC) // 180 + 10 s de video + 60 s del día 4 -> día 5
    expect(server.day).toBe(5)
    expect(server.log.filter(l => l.status === ROUND_STATUS.VIDEO && l.day === 5)).toHaveLength(0)
    expect(board.eventsOf(HUB_EVENTS.NEWS_PREFETCH).map(e => e[1])).toEqual([4])
  })

  it('el round termina en el último día', () => {
    const server = buildServer({ numberOfDays: 2, days: {} })
    server.start()
    jest.advanceTimersByTime(120 * SEC)
    expect(server.status).toBe(ROUND_STATUS.FINISHED)
  })
})

describe('lead con duración variable (dayExceptions)', () => {
  it('día de 45 s por excepción -> prefetch 22,5 s antes de terminar', async () => {
    const server = buildServer({ dayExceptions: { 3: 45 } })
    const hub = connect(server, 'lobby')
    await hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    server.start()
    jest.advanceTimersByTime(120 * SEC + 22.4 * SEC)
    expect(hub.eventsOf(HUB_EVENTS.NEWS_PREFETCH)).toHaveLength(0)
    jest.advanceTimersByTime(0.1 * SEC) // 22,5 s dentro de un día de 45 s
    expect(hub.eventsOf(HUB_EVENTS.NEWS_PREFETCH)).toHaveLength(1)
  })
})

describe('día 1 con video', () => {
  it('emite NewsPrefetch al empezar el countdown y luego hace la fase', async () => {
    const server = buildServer({
      countdownMs: 5 * SEC,
      days: { 1: { news: [makeNews(10, makeVideo({ id: 'dia1', durationMs: 8 * SEC }))] } }
    })
    const hub = connect(server, 'board')
    await hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    server.start()
    expect(hub.eventsOf(HUB_EVENTS.NEWS_PREFETCH)[0][1]).toBe(1)
    jest.advanceTimersByTime(5 * SEC)
    expect(server.status).toBe(ROUND_STATUS.VIDEO)
    jest.advanceTimersByTime(8 * SEC)
    expect(server.status).toBe(ROUND_STATUS.IN_PROGRESS)
  })
})

describe('suscripción, reconexión y noticias', () => {
  it('NewsSubscribe responde NewsUpdate con los días publicados', async () => {
    const server = buildServer()
    server.start()
    jest.advanceTimersByTime(125 * SEC) // dentro del día 3
    const hub = connect(server, 'lobby')
    await hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    const [days] = hub.eventsOf(HUB_EVENTS.NEWS_UPDATE)[0]
    expect(days.map(d => d.day)).toEqual([1, 2, 3])
  })

  it('el día lleva selectedVideo al nivel del día y máximo 4 noticias escritas', async () => {
    const news = [1, 2, 3, 4, 5].map(i => makeNews(i))
    news.push(makeNews(6, makeVideo({ id: 'pos6' }))) // la seleccionada está en posición 6
    const server = buildServer({ days: { 1: { news } } })
    server.start()
    jest.advanceTimersByTime(10 * SEC + 1)
    const hub = connect(server, 'lobby')
    await hub.invoke(HUB_METHODS.NEWS_GET_NEXT_DAY, ROUND, 1)
    const [day1] = hub.eventsOf(HUB_EVENTS.NEWS_NEXT_DAY)[0]
    expect(day1.newsletter).toHaveLength(4)
    expect(day1.newsletter[0]).not.toHaveProperty('video')
    expect(day1.selectedVideo.newsId).toBe(6)
  })

  it('quien entra durante la fase recibe status VIDEO, remainingMs y el NewsPrefetch pendiente', async () => {
    const server = buildServer()
    server.start()
    jest.advanceTimersByTime(180 * SEC + 4 * SEC) // 4 s dentro del video del día 4
    const late = connect(server, 'lobby-tarde')
    await late.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    await late.invoke(HUB_METHODS.TIMELINE_REFRESH, ROUND)
    const [payload] = late.eventsOf(HUB_EVENTS.TIMELINE_REFRESH)[0]
    expect(payload.status).toBe(ROUND_STATUS.VIDEO)
    expect(payload.videoPhaseRemainingMs).toBe(6 * SEC)
    expect(late.eventsOf(HUB_EVENTS.NEWS_PREFETCH)[0][1]).toBe(4)
  })

  it('quien entra dentro de la ventana de lead recibe el NewsPrefetch del día siguiente', async () => {
    const server = buildServer()
    server.start()
    jest.advanceTimersByTime(160 * SEC) // día 3, faltan 20 s
    const late = connect(server, 'lobby')
    await late.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    expect(late.eventsOf(HUB_EVENTS.NEWS_PREFETCH)[0][1]).toBe(4)
  })

  it('un hub desconectado no recibe eventos', async () => {
    const server = buildServer()
    const hub = connect(server, 'lobby')
    await hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    hub.disconnect()
    server.start()
    jest.advanceTimersByTime(160 * SEC)
    expect(hub.eventsOf(HUB_EVENTS.NEWS_PREFETCH)).toHaveLength(0)
    await expect(hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)).rejects.toThrow('desconectado')
  })
})

describe('edición con la competencia en curso', () => {
  it('rechaza editar un día bloqueado con beErrorNewsDayLocked', () => {
    const server = buildServer()
    server.start()
    jest.advanceTimersByTime(181 * SEC) // día 4 en fase de video
    expect(() => server.removeNews(4, 41)).toThrow(ServerError)
    try { server.selectVideo(4, 41) } catch (e) { expect(e.key).toBe(VIDEO_ERROR_KEYS.DAY_LOCKED) }
  })

  it('reemplazar el video dentro de la ventana reemite NewsPrefetch y TradingRoundUpdate', async () => {
    const server = buildServer()
    const hub = connect(server, 'board')
    await hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    server.start()
    jest.advanceTimersByTime(165 * SEC) // faltan 15 s para el día 4
    server.setNewsVideo(4, 41, makeVideo({ id: 'dia4-v2', durationMs: 12 * SEC }))
    const prefetches = hub.eventsOf(HUB_EVENTS.NEWS_PREFETCH)
    expect(prefetches).toHaveLength(2)
    expect(prefetches[1][2].url).toContain('dia4-v2')
    const updates = hub.eventsOf(HUB_EVENTS.TRADING_ROUND_UPDATE)
    expect(updates[updates.length - 1][0].dayVideos).toContainEqual({ day: 4, durationMs: 12 * SEC })
    jest.advanceTimersByTime(15 * SEC)
    expect(server.phaseRemainingMs).toBe(12 * SEC)
  })

  it('cambiar la selección antes de la ventana no emite NewsPrefetch todavía', async () => {
    const server = buildServer()
    const hub = connect(server, 'board')
    await hub.invoke(HUB_METHODS.NEWS_SUBSCRIBE, ROUND)
    server.addNews(4, makeNews(42, makeVideo({ id: 'otro' })))
    server.selectVideo(4, 42)
    expect(hub.eventsOf(HUB_EVENTS.NEWS_PREFETCH)).toHaveLength(0)
    expect(server.selectedVideo(4).newsId).toBe(42)
  })

  it('eliminar el único video quita el día de dayVideos y no hay fase', () => {
    const server = buildServer()
    server.setNewsVideo(4, 41, null)
    expect(server.dayVideos().map(v => v.day)).toEqual([6])
    server.start()
    jest.advanceTimersByTime(181 * SEC)
    expect(server.status).toBe(ROUND_STATUS.IN_PROGRESS)
  })

  it('seleccionar una noticia sin video es un error', () => {
    const server = buildServer()
    expect(() => server.selectVideo(4, 40)).toThrow('beErrorVideoNotSelectable')
  })

  it('el historial conserva el video usado aunque la noticia cambie después', () => {
    const server = buildServer()
    server.start()
    jest.advanceTimersByTime(181 * SEC)
    server.days.get(4).news[1].video = null // ni siquiera mutando por debajo cambia el histórico
    expect(server.newsOfDay(4).selectedVideo.url).toContain('dia4')
  })

  it('lockAt="prefetch" bloquea el día al emitir la precarga', () => {
    const server = buildServer({ lockAt: 'prefetch' })
    server.start()
    jest.advanceTimersByTime(150 * SEC)
    expect(server.isLocked(4)).toBe(true)
    expect(() => server.selectVideo(4, 41)).toThrow(ServerError)
  })
})

describe('roundPayload', () => {
  it('trae dayVideos sin URLs y hasPendingVideos', () => {
    const server = buildServer()
    server.start()
    const payload = server.roundPayload()
    expect(payload.dayVideos).toEqual([{ day: 4, durationMs: 10 * SEC }, { day: 6, durationMs: 14800 }])
    expect(JSON.stringify(payload.dayVideos)).not.toContain('http')
    expect(payload.hasPendingVideos).toBe(true)
    jest.advanceTimersByTime(330 * SEC) // el video del día 6 termina en 324,8 s
    expect(server.roundPayload().hasPendingVideos).toBe(false)
  })
})
