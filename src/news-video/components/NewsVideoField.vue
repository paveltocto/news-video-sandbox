<template>
  <div class="news-video-field">
    <label :for="inputId">{{ t('newsVideoLabel') }}</label>
    <p :id="hintId">{{ t('newsVideoHint') }}</p>

    <!-- Integración: al montarlo en el front real, los botones pasan a <b-button>. -->
    <input
      :id="inputId"
      ref="input"
      type="file"
      accept=".mp4,video/mp4"
      :style="hasVideo ? srOnly : null"
      :tabindex="hasVideo ? -1 : null"
      :disabled="disabled || busy"
      :aria-describedby="describedBy"
      :aria-invalid="errorMessage ? 'true' : null"
      @change="onChange"
    >

    <div v-if="status === 'validating'" role="status">{{ t('newsVideoValidating') }}</div>

    <div v-if="status === 'uploading'" class="news-video-field__progress">
      <span>{{ t('newsVideoUploading') }}</span>
      <div
        role="progressbar"
        :aria-label="t('newsVideoUploading')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="progress"
      >{{ progress }}%</div>
      <button type="button" data-test="cancel" :disabled="disabled" @click="cancel">{{ t('newsVideoCancel') }}</button>
    </div>

    <div v-if="hasVideo && status !== 'uploading'" class="news-video-field__actions">
      <button type="button" data-test="preview" :disabled="disabled" :aria-expanded="previewOpen ? 'true' : 'false'" @click="previewOpen = !previewOpen">
        {{ previewOpen ? t('newsVideoClosePreview') : t('newsVideoPreview') }}
      </button>
      <button type="button" data-test="replace" :disabled="disabled || busy" @click="$refs.input.click()">{{ t('newsVideoReplace') }}</button>
      <button type="button" data-test="remove" :disabled="disabled || busy" @click="remove">{{ t('newsVideoRemove') }}</button>
    </div>

    <button v-if="canRetry" type="button" data-test="retry" :disabled="disabled" @click="retry">{{ t('newsVideoRetry') }}</button>

    <!-- Integración: el preview pasa a NewsVideoPreviewModal (I3) / b-modal. -->
    <video v-if="hasVideo && previewOpen" data-test="preview-video" controls preload="metadata" :src="previewSrc" :aria-label="t('newsVideoPreview')" />

    <p :id="errorId" aria-live="polite" data-test="error">{{ errorMessage }}</p>
  </div>
</template>

<script>
import { validateNewsVideoFile } from '@/core/utils/news-video/validators'
import { t as defaultT } from '../uiMessages'

let seq = 0

export default {
  name: 'NewsVideoField',
  props: {
    // `video` actual del DTO de la noticia, o null.
    value: { type: Object, default: null },
    // Contrato de MockMediaApi: upload(file, { onUploadProgress, signal }) -> Promise<VideoMedia>
    mediaApi: { type: Object, required: true },
    // Día bloqueado: todos los controles deshabilitados.
    disabled: { type: Boolean, default: false },
    t: { type: Function, default: defaultT },
    // Opciones de validateNewsVideoFile (createVideo, timeoutMs, config).
    validateOptions: { type: Object, default: () => ({}) },
    inputId: { type: String, default: () => `news-video-${++seq}` }
  },
  data () {
    return {
      status: 'idle', // idle | validating | uploading | error
      progress: 0,
      errorKey: null,
      pendingFile: null, // solo si el error es de red (permite reintentar)
      localPreviewUrl: null,
      localPreviewFor: null,
      previewOpen: false,
      srOnly: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)'
    }
  },
  computed: {
    hasVideo () { return Boolean(this.value) },
    busy () { return this.status === 'validating' || this.status === 'uploading' },
    canRetry () { return this.status === 'error' && Boolean(this.pendingFile) },
    errorId () { return `${this.inputId}-error` },
    hintId () { return `${this.inputId}-hint` },
    describedBy () { return `${this.hintId} ${this.errorId}` },
    errorMessage () { return this.errorKey ? this.t(this.errorKey) : '' },
    previewSrc () {
      const v = this.value
      if (!v) return null
      return this.localPreviewUrl && this.localPreviewFor === v.url ? this.localPreviewUrl : v.url
    }
  },
  watch: {
    value (v) {
      // Si el padre cambia a otro video distinto del subido localmente, libera el blob.
      if (!v || v.url !== this.localPreviewFor) this.setLocalPreview(null, null)
      if (!v) this.previewOpen = false
    }
  },
  beforeDestroy () {
    if (this.controller) this.controller.abort()
    this.setLocalPreview(null, null)
  },
  methods: {
    onChange (event) {
      const file = event.target.files && event.target.files[0]
      event.target.value = '' // permite volver a elegir el mismo archivo
      if (file) this.start(file)
    },
    async start (file) {
      this.errorKey = null
      this.pendingFile = null
      this.status = 'validating'
      const result = await validateNewsVideoFile(file, this.validateOptions)
      if (this._isDestroyed) return
      if (!result.valid) {
        this.status = 'error'
        this.errorKey = result.errorKey
        return
      }
      await this.upload(file)
    },
    retry () {
      if (this.pendingFile) this.upload(this.pendingFile)
    },
    async upload (file) {
      this.errorKey = null
      this.pendingFile = null
      this.status = 'uploading'
      this.progress = 0
      const controller = new AbortController()
      this.controller = controller
      try {
        const media = await this.mediaApi.upload(file, {
          signal: controller.signal,
          onUploadProgress: ({ loaded, total }) => {
            this.progress = total ? Math.min(100, Math.round((loaded / total) * 100)) : 0
          }
        })
        if (this._isDestroyed) return
        this.progress = 100
        const { mediaId, ...rest } = media
        const video = { ...rest, posterUrl: null }
        this.setLocalPreview(URL.createObjectURL(file), video.url)
        this.status = 'idle'
        this.$emit('input', { videoMediaId: mediaId, video })
      } catch (err) {
        if (this._isDestroyed) return
        if (err && err.name === 'AbortError') {
          this.status = 'idle'
          this.errorKey = 'newsVideoUploadCanceled'
        } else if (err && err.key === 'network') {
          this.status = 'error'
          this.errorKey = 'newsVideoUploadNetworkError'
          this.pendingFile = file
        } else {
          this.status = 'error'
          this.errorKey = (err && err.key) || 'newsVideoUploadFailed'
        }
      } finally {
        if (this.controller === controller) this.controller = null
      }
    },
    cancel () {
      if (this.controller) this.controller.abort()
    },
    remove () {
      this.setLocalPreview(null, null)
      this.previewOpen = false
      this.errorKey = null
      this.$emit('input', { videoMediaId: null, video: null })
    },
    setLocalPreview (url, forUrl) {
      if (this.localPreviewUrl) URL.revokeObjectURL(this.localPreviewUrl)
      this.localPreviewUrl = url
      this.localPreviewFor = forUrl
    }
  }
}
</script>
