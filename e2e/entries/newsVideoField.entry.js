import { Vue, i18n } from './frontApp'
import NewsVideoField from '@/modules/News/Components/NewsVideoField'

// Monta el campo en #app y expone el último valor emitido en window.NewsVideoFieldState.
window.NewsVideoFieldState = { value: null, videoMediaId: null }
// Sin `mediaApi`: usa el NewsVideoService real contra e2e/server.mjs.
new Vue({
  i18n,
  el: '#app',
  data: () => ({ video: null }),
  methods: {
    onInput ({ videoMediaId, video }) {
      this.video = video
      window.NewsVideoFieldState = { value: video, videoMediaId }
    }
  },
  render (h) {
    return h(NewsVideoField, { props: { value: this.video }, on: { input: this.onInput } })
  }
})
