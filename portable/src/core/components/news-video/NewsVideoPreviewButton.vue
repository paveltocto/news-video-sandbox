<template>
  <span v-if="playable">
    <b-button
      :aria-label="`${$t('newsVideoPreview')}: ${news.title}`"
      class="common-btn"
      data-test="preview"
      @click="open = true"
    >
      {{ $t('newsVideoPreview') }}
    </b-button>
    <news-video-preview-modal
      :title="news.title"
      :video="news.video"
      :visible="open"
      @close="open = false"
    />
  </span>
</template>

<script>
import { hasValidVideo } from '@/core/utils/news-video/rules'
import NewsVideoPreviewModal from './NewsVideoPreviewModal'

// Botón de Preview de una noticia { title, video }. Sin video válido no pinta nada.
export default {
  name: 'NewsVideoPreviewButton',
  components: { NewsVideoPreviewModal },
  props: {
    news: { type: Object, required: true }
  },
  data() {
    return { open: false }
  },
  computed: {
    playable() {
      return hasValidVideo(this.news)
    }
  }
}
</script>
