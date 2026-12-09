<template>
  <!-- Integración: en el front real esto es un <b-modal> (el foco y el Escape ya los resuelve). -->
  <div v-if="visible" class="news-video-modal" @click.self="close">
    <div
      ref="dialog"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      tabindex="-1"
      @keydown="onKeydown"
    >
      <h2 :id="titleId">{{ title || t('newsVideoPreviewTitle') }}</h2>
      <video
        v-if="video"
        data-test="modal-video"
        controls
        preload="metadata"
        :src="video.url"
        :aria-label="title || t('newsVideoPreviewTitle')"
      />
      <button ref="close" type="button" data-test="modal-close" @click="close">{{ t('newsVideoClose') }}</button>
    </div>
  </div>
</template>

<script>
import { t as defaultT } from '../uiMessages'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])'
let seq = 0

// Preview reutilizable (I2, I3 y Library). Foco al abrir, foco atrapado, Escape y foco devuelto al cerrar.
export default {
  name: 'NewsVideoPreviewModal',
  props: {
    visible: { type: Boolean, default: false },
    // `video` del DTO (usa `url`); se acepta cualquier objeto con url.
    video: { type: Object, default: null },
    title: { type: String, default: '' },
    t: { type: Function, default: defaultT }
  },
  data: () => ({ titleId: `news-video-modal-${++seq}-title` }),
  watch: {
    visible: {
      immediate: true,
      handler (open) { open ? this.onOpen() : this.restoreFocus() }
    }
  },
  beforeDestroy () { this.restoreFocus() },
  methods: {
    onOpen () {
      this.opener = document.activeElement
      // Escape en captura a nivel de documento: los controles nativos del <video> pueden tragarse la tecla.
      document.addEventListener('keydown', this.onEscape, true)
      this.$nextTick(() => { if (this.$refs.close) this.$refs.close.focus() })
    },
    onEscape (event) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        this.close()
      }
    },
    restoreFocus () {
      document.removeEventListener('keydown', this.onEscape, true)
      const el = this.opener
      this.opener = null
      if (el && typeof el.focus === 'function' && document.contains(el)) el.focus()
    },
    close () { this.$emit('close') },
    onKeydown (event) {
      if (event.key !== 'Tab') return
      const items = [...this.$refs.dialog.querySelectorAll(FOCUSABLE)]
      if (!items.length) { event.preventDefault(); return }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === this.$refs.dialog)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }
}
</script>
