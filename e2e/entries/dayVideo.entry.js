import { Vue, i18n } from './frontApp'
import DayVideoSelector from '@/modules/News/Components/DayVideoSelector'

const video = name => ({ url: `/media/${name}`, sizeBytes: 1, durationMs: 10000, width: 1280, height: 720, hasAudio: true, posterUrl: null })
const params = new URLSearchParams(location.search)

// Dos días en la misma página para comprobar la independencia entre días.
window.DayVideoState = { 4: null, 5: null }
new Vue({
  i18n,
  el: '#app',
  data: () => ({
    locked: params.get('locked') === '1',
    selected: { 4: 41, 5: 51 },
    news: {
      4: [
        { id: 40, title: 'Sin video', video: null },
        { id: 41, title: 'Noticia 41', video: video('valid-h264-aac-720p-10s.mp4') },
        { id: 42, title: 'Noticia 42', video: video('valid-h264-noaudio-720p-5s.mp4') },
        { id: 43, title: 'Noticia 43', video: video('limit-h264-1080p-15s.mp4') }
      ],
      5: [
        { id: 51, title: 'Noticia 51', video: video('valid-h264-aac-720p-10s.mp4') },
        { id: 52, title: 'Noticia 52', video: video('valid-h264-noaudio-720p-5s.mp4') }
      ]
    }
  }),
  methods: {
    onSelect (day, id) {
      this.$set(this.selected, day, id)
      window.DayVideoState[day] = id
    }
  },
  render (h) {
    return h('div', [4, 5].map(day => h(DayVideoSelector, {
      key: day,
      props: { day, news: this.news[day], selectedVideoNewsId: this.selected[day], locked: this.locked },
      on: { select: id => this.onSelect(day, id) }
    })))
  }
})
