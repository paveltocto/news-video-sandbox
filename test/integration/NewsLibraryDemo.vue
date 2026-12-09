<template>
  <section>
    <news-video-filter v-model="onlyWithVideo" />
    <ul>
      <li v-for="item in shown" :key="item.id" data-test="item">
        <span>{{ item.title }}</span>
        <news-video-preview-button :news="item" />
      </li>
    </ul>
  </section>
</template>

<script>
// Library de prueba: así se enchufan el filtro y el Preview en ListNewsPage.
// Aquí se filtra en el cliente; en el front el filtro es un parámetro del backend.
import NewsVideoFilter from '@/modules/News/Components/NewsVideoFilter'
import NewsVideoPreviewButton from '@/core/components/news-video/NewsVideoPreviewButton'
import { hasValidVideo } from '@/core/utils/news-video/rules'

export default {
  components: { NewsVideoFilter, NewsVideoPreviewButton },
  props: { news: { type: Array, default: () => [] } },
  data: () => ({ onlyWithVideo: false }),
  computed: {
    shown() {
      return this.onlyWithVideo ? this.news.filter(hasValidVideo) : this.news
    }
  }
}
</script>
