<template>
  <div class="news-video-field">
    <label :for="inputId" class="common-label">{{ $t('newsVideoLabel') }}</label>
    <p :id="hintId">{{ $t('newsVideoHint') }}</p>

    <input
      :id="inputId"
      ref="input"
      :aria-describedby="describedBy"
      :aria-invalid="errorMessage ? 'true' : null"
      :class="{ 'sr-only': hasVideo }"
      :disabled="disabled || busy"
      :tabindex="hasVideo ? -1 : null"
      accept=".mp4,video/mp4"
      type="file"
      @change="onChange"
    />

    <div v-if="status === 'validating'" role="status">{{ $t('newsVideoValidating') }}</div>

    <div v-if="status === 'uploading'">
      <span>{{ $t('newsVideoUploading') }}</span>
      <b-progress :max="100" class="mb-2">
        <b-progress-bar :aria-label="$t('newsVideoUploading')" :value="progress">
          {{ progress }}%
        </b-progress-bar>
      </b-progress>
      <b-button :disabled="disabled" class="common-btn" data-test="cancel" @click="cancel">
        {{ $t('newsVideoCancel') }}
      </b-button>
    </div>

    <div v-if="hasVideo && status !== 'uploading'">
      <b-button
        :disabled="disabled"
        class="common-btn mr-2"
        data-test="preview"
        @click="previewOpen = true"
      >
        {{ $t('newsVideoPreview') }}
      </b-button>
      <b-button
        :disabled="disabled || busy"
        class="common-btn mr-2"
        data-test="replace"
        @click="$refs.input.click()"
      >
        {{ $t('newsVideoReplace') }}
      </b-button>
      <b-button :disabled="disabled || busy" class="common-btn" data-test="remove" @click="remove">
        {{ $t('newsVideoRemove') }}
      </b-button>
    </div>

    <b-button
      v-if="canRetry"
      :disabled="disabled"
      class="common-btn"
      data-test="retry"
      @click="retry"
    >
      {{ $t('newsVideoRetry') }}
    </b-button>

    <news-video-preview-modal
      :video="previewVideo"
      :visible="previewOpen && hasVideo"
      @close="previewOpen = false"
    />

    <div :id="errorId" aria-live="polite" class="error" data-test="error">{{ errorMessage }}</div>
  </div>
</template>

<script>
import NewsVideoPreviewModal from '@/core/components/news-video/NewsVideoPreviewModal'
import { validateNewsVideoFile } from '@/core/utils/news-video/validators'
import NewsVideoService from '../Services/NewsVideoService'

let seq = 0

export default {
  name: 'NewsVideoField',
  components: { NewsVideoPreviewModal },
  props: {
    // `video` actual del DTO de la noticia, o null.
    value: { type: Object, default: null },
    // upload(file, { onUploadProgress, signal }) -> Promise<VideoMedia>
    mediaApi: { type: Object, default: () => NewsVideoService },
    // Día bloqueado: todos los controles deshabilitados.
    disabled: { type: Boolean, default: false },
    // Opciones de validateNewsVideoFile (createVideo, timeoutMs, config).
    validateOptions: { type: Object, default: () => ({}) },
    inputId: { type: String, default: () => `news-video-${++seq}` }
  },
  data() {
    return {
      status: 'idle', // idle | validating | uploading | error
      progress: 0,
      errorKey: null,
      pendingFile: null, // solo si el error es de red (permite reintentar)
      localPreviewUrl: null,
      localPreviewFor: null,
      previewOpen: false
    }
  },
  computed: {
    hasVideo() {
      return Boolean(this.value)
    },
    busy() {
      return this.status === 'validating' || this.status === 'uploading'
    },
    canRetry() {
      return this.status === 'error' && Boolean(this.pendingFile)
    },
    errorId() {
      return `${this.inputId}-error`
    },
    hintId() {
      return `${this.inputId}-hint`
    },
    describedBy() {
      return `${this.hintId} ${this.errorId}`
    },
    errorMessage() {
      return this.errorKey ? this.$t(this.errorKey) : ''
    },
    previewVideo() {
      return this.previewSrc ? { url: this.previewSrc } : null
    },
    previewSrc() {
      const v = this.value
      if (!v) return null
      return this.localPreviewUrl && this.localPreviewFor === v.url ? this.localPreviewUrl : v.url
    }
  },
  watch: {
    // El formulario no debe guardar mientras se valida o se sube.
    busy(busy) {
      this.$emit('busy', busy)
    },
    value(v) {
      // Si el padre cambia a otro video distinto del subido localmente, libera el blob.
      if (!v || v.url !== this.localPreviewFor) this.setLocalPreview(null, null)
      if (!v) this.previewOpen = false
    }
  },
  beforeDestroy() {
    if (this.controller) this.controller.abort()
    this.setLocalPreview(null, null)
  },
  methods: {
    onChange(event) {
      const file = event.target.files && event.target.files[0]
      event.target.value = '' // permite volver a elegir el mismo archivo
      if (file) this.start(file)
    },
    async start(file) {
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
    retry() {
      if (this.pendingFile) this.upload(this.pendingFile)
    },
    async upload(file) {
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
    cancel() {
      if (this.controller) this.controller.abort()
    },
    remove() {
      this.setLocalPreview(null, null)
      this.previewOpen = false
      this.errorKey = null
      this.$emit('input', { videoMediaId: null, video: null })
    },
    setLocalPreview(url, forUrl) {
      if (this.localPreviewUrl) URL.revokeObjectURL(this.localPreviewUrl)
      this.localPreviewUrl = url
      this.localPreviewFor = forUrl
    }
  }
}
</script>

<style lang="stylus" scoped>
.news-video-field
  margin-bottom 1rem
</style>
