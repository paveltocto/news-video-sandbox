<template>
  <div>
    <DayVideoSelector
      :day="day"
      :news="news"
      :selected-video-news-id="selectedId"
      :locked="locked"
      @select="onSelect"
    />
    <p v-if="error" data-test="server-error" role="alert">{{ error }}</p>
  </div>
</template>

<script>
// Enchufa DayVideoSelector a un MockCompetitionServer: la UI solo muestra lo que devuelve el servidor.
import DayVideoSelector from '../../src/news-video/components/DayVideoSelector.vue'
import { translate } from '../../src/news-video/messages'

export default {
  components: { DayVideoSelector },
  props: { server: { type: Object, required: true }, day: { type: Number, required: true } },
  data () { return { ...this.read(), error: '' } },
  methods: {
    read () {
      const d = this.server.days.get(this.day)
      return { news: d.news.map(n => ({ ...n })), selectedId: d.selectedVideoNewsId, locked: this.server.isLocked(this.day) }
    },
    refresh () { Object.assign(this, this.read()) },
    onSelect (id) {
      this.error = ''
      try {
        this.server.selectVideo(this.day, id)
      } catch (e) {
        this.error = translate(e.key)
      }
      this.refresh()
    }
  }
}
</script>
