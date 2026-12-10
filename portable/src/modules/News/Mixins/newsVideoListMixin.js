// Library: filtro "Con video" y botón de Preview para ListNewsPage (usa `changePage` de TableMixin).
import NewsVideoPreviewButton from '@/core/components/news-video/NewsVideoPreviewButton'
import NewsVideoFilter from '../Components/NewsVideoFilter'

export default {
  components: { NewsVideoFilter, NewsVideoPreviewButton },
  data() {
    return { onlyWithVideo: false }
  },
  watch: {
    onlyWithVideo() {
      this.changePage(1)
    }
  },
  methods: {
    videoParams() {
      return this.onlyWithVideo ? { hasVideo: true } : {}
    }
  }
}
