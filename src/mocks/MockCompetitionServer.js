// Servidor simulado de un trading round con videos en noticias.
// Implementa las reglas del documento funcional que hoy no existen en backend:
// fase de video, NewsPrefetch con `lead`, selección por día, bloqueo y reconexión.
// Funciona con timers (reales o los fake de Jest).

import { ROUND_STATUS, HUB_EVENTS, HUB_METHODS, VIDEO_ERROR_KEYS } from '../contracts/types'
import { effectiveDaySeconds, prefetchLeadSeconds, reevaluateSelection, hasValidVideo } from './rules'

export class ServerError extends Error {
  constructor (key, message = key) {
    super(message)
    this.name = 'ServerError'
    this.key = key
  }
}

const MAX_WRITTEN_NEWS = 4

export class MockCompetitionServer {
  /**
   * @param {Object} cfg
   * @param {number} cfg.roundId
   * @param {number} cfg.numberOfDays
   * @param {number} cfg.secondsPerDay
   * @param {Record<number, number>} [cfg.dayExceptions]  día -> segundos
   * @param {number} [cfg.maxLeadSec=30]
   * @param {number} [cfg.countdownMs=0]
   * @param {number} [cfg.tickMs=100]
   * @param {'videoStart'|'prefetch'} [cfg.lockAt='videoStart']  pendiente de decidir (doc)
   * @param {Record<number, {news: Array, selectedVideoNewsId?: number|null}>} [cfg.days]
   */
  constructor (cfg) {
    this.cfg = {
      dayExceptions: {},
      maxLeadSec: 30,
      countdownMs: 0,
      tickMs: 100,
      lockAt: 'videoStart',
      days: {},
      ...cfg
    }
    this.days = new Map()
    for (let d = 1; d <= this.cfg.numberOfDays; d++) {
      const src = this.cfg.days[d] || { news: [] }
      const news = src.news.map(n => ({ ...n }))
      this.days.set(d, {
        news,
        selectedVideoNewsId: reevaluateSelection(news, src.selectedVideoNewsId ?? null)
      })
    }
    this.hubs = new Set()
    this.subscriptions = new Map() // hub -> roundId
    this.status = null
    this.day = 0
    this.dayElapsedMs = 0
    this.phaseRemainingMs = 0
    this.countdownRemainingMs = 0
    this.windowOpened = new Set() // días cuya ventana de prefetch ya empezó
    this.prefetchSent = new Map() // día -> url emitida
    this.locked = new Set()
    this.history = new Map() // día -> selectedVideo usado
    this.published = new Set()
    this.clockMs = 0
    this.log = []
    this.timer = null
  }

  // ---------- conexión ----------
  attach (hub) { this.hubs.add(hub) }
  detach (hub) {
    this.hubs.delete(hub)
    this.subscriptions.delete(hub)
  }

  // ---------- ciclo de vida ----------
  start () {
    this._setStatus(ROUND_STATUS.COUNTDOWN)
    this.countdownRemainingMs = this.cfg.countdownMs
    // Día 1: el prefetch se emite al empezar el countdown.
    this._maybePrefetch(1)
    this._broadcastAll(HUB_EVENTS.TRADING_ROUND_UPDATE, this.roundPayload())
    this.timer = setInterval(() => this.tick(this.cfg.tickMs), this.cfg.tickMs)
    if (this.cfg.countdownMs <= 0) this._enterDay(1)
  }

  stop () {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  pause () {
    this.resumeStatus = this.status
    this._setStatus(ROUND_STATUS.PAUSED)
  }

  resume () {
    this._setStatus(this.resumeStatus || ROUND_STATUS.IN_PROGRESS)
    this.resumeStatus = null
  }

  tick (dt) {
    this.clockMs += dt
    switch (this.status) {
      case ROUND_STATUS.COUNTDOWN:
        this.countdownRemainingMs -= dt
        if (this.countdownRemainingMs <= 0) this._enterDay(1)
        break
      case ROUND_STATUS.VIDEO:
        this.phaseRemainingMs -= dt
        if (this.phaseRemainingMs <= 0) this._startDayClock()
        break
      case ROUND_STATUS.IN_PROGRESS: {
        this.dayElapsedMs += dt
        const dayMs = effectiveDaySeconds(this.day, this.cfg) * 1000
        const leadMs = prefetchLeadSeconds(dayMs / 1000, this.cfg.maxLeadSec) * 1000
        if (this.day < this.cfg.numberOfDays && dayMs - this.dayElapsedMs <= leadMs) {
          this._maybePrefetch(this.day + 1)
        }
        if (this.dayElapsedMs >= dayMs) {
          if (this.day >= this.cfg.numberOfDays) {
            this._setStatus(ROUND_STATUS.FINISHED)
            this.stop()
          } else {
            this._enterDay(this.day + 1)
          }
        }
        break
      }
      default:
        break
    }
  }

  // ---------- payloads ----------
  selectedVideo (day) {
    const d = this.days.get(day)
    if (!d || d.selectedVideoNewsId == null) return null
    const news = d.news.find(n => n.id === d.selectedVideoNewsId)
    if (!hasValidVideo(news)) return null
    const { valid, ...video } = news.video
    return { newsId: news.id, posterUrl: null, ...video }
  }

  dayVideos () {
    const list = []
    for (const day of this.days.keys()) {
      const v = this.locked.has(day) ? this.history.get(day) : this.selectedVideo(day)
      if (v) list.push({ day, durationMs: v.durationMs })
    }
    return list
  }

  roundPayload () {
    const hasPendingVideos = this.dayVideos().some(v =>
      v.day > this.day ||
      (v.day === this.day && this.status === ROUND_STATUS.VIDEO) ||
      this.status === ROUND_STATUS.COUNTDOWN)
    return {
      roundId: this.cfg.roundId,
      status: this.status,
      currentDay: this.day,
      currentDaySeconds: Math.floor(this.dayElapsedMs / 1000),
      secondsPerDay: this.cfg.secondsPerDay,
      dayExceptions: { ...this.cfg.dayExceptions },
      numberOfDays: this.cfg.numberOfDays,
      dayVideos: this.dayVideos(),
      videoPhaseRemainingMs: this.status === ROUND_STATUS.VIDEO ? Math.max(0, this.phaseRemainingMs) : 0,
      hasPendingVideos
    }
  }

  newsOfDay (day) {
    const d = this.days.get(day)
    return {
      day,
      newsletter: d.news.slice(0, MAX_WRITTEN_NEWS).map(({ video, ...rest }) => rest),
      newsAlert: null,
      selectedVideo: this.locked.has(day) ? (this.history.get(day) || null) : this.selectedVideo(day)
    }
  }

  // ---------- invocaciones del cliente ----------
  handleInvoke (hub, method, args) {
    switch (method) {
      case HUB_METHODS.NEWS_SUBSCRIBE: {
        const [roundId] = args
        this.subscriptions.set(hub, roundId)
        const days = [...this.published].sort((a, b) => a - b).map(d => this.newsOfDay(d))
        hub.deliver(HUB_EVENTS.NEWS_UPDATE, days)
        this._resendPendingPrefetch(hub)
        return undefined
      }
      case HUB_METHODS.NEWS_UNSUBSCRIBE:
        this.subscriptions.delete(hub)
        return undefined
      case HUB_METHODS.NEWS_GET_NEXT_DAY: {
        const [, day] = args
        if (this.published.has(day)) hub.deliver(HUB_EVENTS.NEWS_NEXT_DAY, this.newsOfDay(day))
        return undefined
      }
      case HUB_METHODS.TIMELINE_REFRESH:
        hub.deliver(HUB_EVENTS.TIMELINE_REFRESH, this.roundPayload())
        return undefined
      default:
        throw new Error(`Invocación desconocida: ${method}`)
    }
  }

  // ---------- edición (director / editor de noticias) ----------
  addNews (day, news, index = null) {
    return this._edit(day, d => {
      const item = { ...news }
      if (index == null) d.news.push(item)
      else d.news.splice(index, 0, item)
    })
  }

  removeNews (day, newsId) {
    return this._edit(day, d => { d.news = d.news.filter(n => n.id !== newsId) })
  }

  /** Subir, reemplazar (`video` nuevo) o eliminar (`null`) el video de una noticia. */
  setNewsVideo (day, newsId, video) {
    return this._edit(day, d => {
      const news = d.news.find(n => n.id === newsId)
      if (!news) throw new ServerError('beErrorNewsNotFound')
      news.video = video ? { ...video } : null
    })
  }

  selectVideo (day, newsId) {
    return this._edit(day, d => {
      const news = d.news.find(n => n.id === newsId)
      if (!hasValidVideo(news)) throw new ServerError('beErrorVideoNotSelectable')
      d.selectedVideoNewsId = newsId
    }, { explicit: true })
  }

  reorderNews (day, orderedIds) {
    return this._edit(day, d => {
      d.news = orderedIds.map(id => d.news.find(n => n.id === id)).filter(Boolean)
    })
  }

  isLocked (day) { return this.locked.has(day) }

  // ---------- internos ----------
  _edit (day, mutate, { explicit = false } = {}) {
    const d = this.days.get(day)
    if (!d) throw new ServerError('beErrorDayNotFound')
    if (this.locked.has(day)) throw new ServerError(VIDEO_ERROR_KEYS.DAY_LOCKED)
    const beforeVideos = JSON.stringify(this.dayVideos())
    const beforeUrl = this.selectedVideo(day)?.url ?? null
    mutate(d)
    if (!explicit) d.selectedVideoNewsId = reevaluateSelection(d.news, d.selectedVideoNewsId)
    const afterUrl = this.selectedVideo(day)?.url ?? null
    if (this.windowOpened.has(day) && afterUrl && afterUrl !== beforeUrl) {
      this._maybePrefetch(day, { force: true })
    }
    if (JSON.stringify(this.dayVideos()) !== beforeVideos || afterUrl !== beforeUrl) {
      this._broadcastAll(HUB_EVENTS.TRADING_ROUND_UPDATE, this.roundPayload())
    }
    this._log('edit', { day, selectedVideoNewsId: d.selectedVideoNewsId })
    return { day, selectedVideoNewsId: d.selectedVideoNewsId }
  }

  _enterDay (day) {
    this.day = day
    this.dayElapsedMs = 0
    this._lock(day)
    const video = this.history.get(day)
    if (video) {
      this.phaseRemainingMs = video.durationMs
      this._setStatus(ROUND_STATUS.VIDEO)
    } else {
      this._startDayClock()
    }
  }

  _startDayClock () {
    this.dayElapsedMs = 0
    this.phaseRemainingMs = 0
    this.published.add(this.day)
    this._setStatus(ROUND_STATUS.IN_PROGRESS)
  }

  _lock (day) {
    if (this.locked.has(day)) return
    this.locked.add(day)
    this.history.set(day, this.selectedVideo(day))
    this._log('lock', { day })
  }

  _maybePrefetch (day, { force = false } = {}) {
    if (this.windowOpened.has(day) && !force) return
    this.windowOpened.add(day)
    const video = this.locked.has(day) ? this.history.get(day) : this.selectedVideo(day)
    if (this.cfg.lockAt === 'prefetch') this._lock(day)
    if (!video) return
    this.prefetchSent.set(day, video.url)
    this._broadcastSubscribed(HUB_EVENTS.NEWS_PREFETCH, this.cfg.roundId, day, video)
    this._log('prefetch', { day, url: video.url })
  }

  _resendPendingPrefetch (hub) {
    let day = null
    if (this.status === ROUND_STATUS.VIDEO || this.status === ROUND_STATUS.COUNTDOWN) {
      day = Math.max(this.day, 1)
    } else if (this.windowOpened.has(this.day + 1)) {
      day = this.day + 1
    }
    if (day == null) return
    const video = this.locked.has(day) ? this.history.get(day) : this.selectedVideo(day)
    if (video) hub.deliver(HUB_EVENTS.NEWS_PREFETCH, this.cfg.roundId, day, video)
  }

  _broadcastSubscribed (event, ...args) {
    for (const [hub, roundId] of this.subscriptions) {
      if (`${roundId}` === `${this.cfg.roundId}`) hub.deliver(event, ...args)
    }
  }

  _broadcastAll (event, ...args) {
    for (const hub of this.hubs) hub.deliver(event, ...args)
  }

  _setStatus (status) {
    this.status = status
    this._log('status', { status, day: this.day })
  }

  _log (type, data) {
    this.log.push({ t: this.clockMs, type, ...data })
  }
}
