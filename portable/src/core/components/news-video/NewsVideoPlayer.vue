<template>
  <div class="news-video-player" :style="{ '--news-video-ratio': ratio }">
    <div class="news-video-player__frame">
      <video
        ref="video"
        :aria-label="title || $t('newsVideoPreviewTitle')"
        :controls="controls"
        class="news-video-player__video"
        playsinline
        preload="auto"
        @ended="onEnded"
        @error="onError"
        @loadedmetadata="onLoadedMetadata"
        @play="onPlay"
        @volumechange="onVolumeChange"
      ></video>
      <div v-if="loading" class="news-video-player__placeholder" role="status">
        <b-spinner aria-hidden="true" />
        <p v-if="title" class="mb-1">{{ title }}</p>
        <p class="mb-0">{{ $t('newsVideoLoading') }}</p>
      </div>
    </div>

    <div aria-live="polite" class="news-video-player__actions text-center">
      <p v-if="failed" class="text-danger mb-0">{{ $t('newsVideoPlayError') }}</p>
      <b-button v-if="showPlayButton" size="lg" variant="primary" @click="play">
        {{ $t('newsVideoPlay') }}
      </b-button>
      <b-button v-if="audioAllowed && state === 'muted'" variant="primary" @click="unmute">
        {{ $t('newsVideoUnmute') }}
      </b-button>
      <b-button v-if="audioAllowed && state === 'sound'" variant="outline-secondary" @click="mute">
        {{ $t('newsVideoMute') }}
      </b-button>
    </div>
  </div>
</template>

<script>
import { playWithFallback } from '@/core/utils/news-video/playWithFallback'
import { setSoundPreference, wantsSound } from '@/core/utils/news-video/soundPreference'

const revokeIfBlob = src => {
  if (src && src.startsWith('blob:')) URL.revokeObjectURL(src)
}

// Reproductor de la Big Screen, el NewsModal del lobby e Historical News.
// El padre usa el día como `key`: una instancia reproduce un solo video.
export default {
  name: 'NewsVideoPlayer',
  props: {
    // `selectedVideo` del DTO.
    video: { type: Object, required: true },
    title: { type: String, default: '' },
    // (url) => Promise<src>. Con la precarga será `getPlayableSrc`.
    resolveSrc: { type: Function, default: url => Promise.resolve(url) },
    autoplay: { type: Boolean, default: false },
    // `false` en las pantallas del board que no deben sonar.
    audioEnabled: { type: Boolean, default: true },
    // Sin valor, se usa la preferencia guardada en la sesión.
    wantSound: { type: Boolean, default: undefined },
    // Para quien entra tarde: durationMs - remainingMs.
    startAtMs: { type: Number, default: 0 },
    // Fin de la fase de video, en el reloj de `now`.
    phaseEndsAt: { type: Number, default: null },
    latePolicy: { type: String, default: 'cut', validator: v => ['cut', 'finish'].includes(v) },
    controls: { type: Boolean, default: false },
    now: { type: Function, default: () => Date.now() },
    storage: { type: Object, default: null }
  },
  data() {
    return {
      loading: true,
      failed: false,
      finished: false,
      // null hasta que se intenta reproducir; luego 'sound' | 'muted' | 'blocked'
      state: null
    }
  },
  computed: {
    ratio() {
      return `${this.video.width} / ${this.video.height}`
    },
    audioAllowed() {
      return this.audioEnabled && this.video.hasAudio !== false
    },
    showPlayButton() {
      if (this.loading || this.failed || this.finished) return false
      return this.state === 'blocked' || (!this.state && !this.autoplay && !this.controls)
    }
  },
  watch: {
    phaseEndsAt: 'scheduleCut',
    latePolicy: 'scheduleCut'
  },
  mounted() {
    this.mountedAt = this.now()
    this.scheduleCut()
    this.load()
  },
  beforeDestroy() {
    this.destroyed = true
    clearTimeout(this.cutTimer)
    this.stopWaitingVisibility()
    this.$refs.video.pause()
    revokeIfBlob(this.src)
  },
  methods: {
    async load() {
      let src
      try {
        src = await this.resolveSrc(this.video.url)
      } catch (e) {
        src = this.video.url
      }
      // desmontado mientras se resolvía: nadie más va a liberar el blob
      if (this.destroyed) return revokeIfBlob(src)
      this.src = src
      this.$refs.video.src = src
    },
    scheduleCut() {
      clearTimeout(this.cutTimer)
      this.cut = false
      if (this.latePolicy !== 'cut' || this.phaseEndsAt === null) return
      const remaining = this.phaseEndsAt - this.now()
      if (remaining <= 0) {
        this.cutNow()
        return
      }
      this.cutTimer = setTimeout(this.cutNow, remaining)
    },
    cutNow() {
      this.cut = true
      this.finished = true
      this.stopWaitingVisibility()
      this.$refs.video.pause()
      this.$emit('cut')
    },
    setMuted(muted) {
      this.expectedMuted = muted
      this.$refs.video.muted = muted
    },
    preferredSound() {
      const wanted = this.wantSound === undefined ? wantsSound(this.storage) : this.wantSound
      return this.audioAllowed && wanted
    },
    onLoadedMetadata() {
      this.loading = false
      if (this.startAtMs > 0) {
        // la sala siguió avanzando mientras se cargaba
        const elapsed = this.now() - this.mountedAt
        this.$refs.video.currentTime = (this.startAtMs + elapsed) / 1000
      }
      this.setMuted(!this.preferredSound())
      if (this.autoplay && !this.cut) this.play()
    },
    async play() {
      const video = this.$refs.video
      // En pestañas ocultas el navegador posterga el autoplay: hay que volver a intentar.
      if (document.hidden) this.waitForVisibility()
      this.attempting = true
      try {
        const result = await playWithFallback(video, this.preferredSound())
        if (this.destroyed) return
        this.expectedMuted = video.muted
        this.setState(result)
        if (result !== 'blocked' || !document.hidden) this.stopWaitingVisibility()
      } catch (error) {
        // `cut` pausa el video y eso rechaza un play() pendiente: no es un fallo
        if (this.destroyed || this.cut || document.hidden) return
        this.$emit('error', error)
      } finally {
        this.attempting = false
      }
    },
    setState(state) {
      if (this.state === state) return
      this.state = state
      this.$emit('state', state)
    },
    waitForVisibility() {
      document.addEventListener('visibilitychange', this.onVisibilityChange)
    },
    stopWaitingVisibility() {
      document.removeEventListener('visibilitychange', this.onVisibilityChange)
    },
    onVisibilityChange() {
      if (document.hidden) return
      this.stopWaitingVisibility()
      const phaseOver = this.phaseEndsAt !== null && this.now() >= this.phaseEndsAt
      if (!phaseOver && !this.finished && this.$refs.video.paused) this.play()
    },
    unmute() {
      this.setMuted(false)
      setSoundPreference('on', this.storage)
      this.setState('sound')
      const video = this.$refs.video
      if (video.paused && !this.finished) this.play()
    },
    mute() {
      this.setMuted(true)
      setSoundPreference('off', this.storage)
      this.setState('muted')
    },
    // Play desde los controles nativos.
    onPlay() {
      if (this.attempting) return
      this.setState(this.$refs.video.muted ? 'muted' : 'sound')
    },
    // Silencio desde los controles nativos (los cambios propios coinciden con expectedMuted).
    onVolumeChange() {
      const { muted } = this.$refs.video
      if (this.attempting || muted === this.expectedMuted || !this.audioAllowed) return
      this.expectedMuted = muted
      setSoundPreference(muted ? 'off' : 'on', this.storage)
      if (this.state) this.setState(muted ? 'muted' : 'sound')
    },
    onEnded() {
      this.finished = true
      this.stopWaitingVisibility()
      this.$emit('ended')
    },
    onError() {
      this.loading = false
      this.failed = true
      this.$emit('error', this.$refs.video.error)
    }
  }
}
</script>

<style lang="stylus" scoped>
.news-video-player__frame
  position relative
  aspect-ratio var(--news-video-ratio)

.news-video-player__video
  display block
  width 100%
  height 100%

.news-video-player__placeholder
  position absolute
  top 0
  right 0
  bottom 0
  left 0
  display flex
  flex-direction column
  align-items center
  justify-content center

.news-video-player__actions
  margin-top 0.5rem
</style>
