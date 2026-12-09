<template>
  <custom-modal :show="visible" is-not-simple @close="close">
    <div class="news-video-modal">
      <h2 id="modal-title" class="c-modal-title text-center">{{ heading }}</h2>
      <video
        v-if="video"
        :aria-label="heading"
        :src="video.url"
        class="news-video-modal__video"
        controls
        data-test="modal-video"
        playsinline
        preload="metadata"
      ></video>
    </div>
  </custom-modal>
</template>

<script>
import { CustomModal } from '@/core/components'

// Preview reutilizable: formulario, selector por día y Library.
// CustomModal da el foco, el foco atrapado y su devolución, pero desactiva Escape:
// aquí se vuelve a habilitar porque es un modal de solo lectura.
export default {
  name: 'NewsVideoPreviewModal',
  components: { 'custom-modal': CustomModal },
  props: {
    visible: { type: Boolean, default: false },
    // `video` del DTO; solo se usa `url`.
    video: { type: Object, default: null },
    title: { type: String, default: '' }
  },
  computed: {
    heading() {
      return this.title || this.$t('newsVideoPreviewTitle')
    }
  },
  watch: {
    visible: {
      immediate: true,
      handler(open) {
        const method = open ? 'addEventListener' : 'removeEventListener'
        // En captura: los controles nativos del <video> pueden tragarse la tecla.
        document[method]('keydown', this.onKeydown, true)
      }
    }
  },
  beforeDestroy() {
    document.removeEventListener('keydown', this.onKeydown, true)
  },
  methods: {
    onKeydown(event) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      this.close()
    },
    close() {
      this.$emit('close')
    }
  }
}
</script>

<style lang="stylus" scoped>
.news-video-modal__video
  display block
  width 100%
  max-height 70vh
</style>
