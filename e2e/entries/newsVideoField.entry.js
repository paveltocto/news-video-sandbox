import Vue from 'vue'
import NewsVideoField from '../../src/news-video/components/NewsVideoField.vue'
import { createXhrMediaApi } from '../support/xhrMediaApi'

// Monta el campo en #app y expone el último valor emitido en window.NewsVideoFieldState.
window.NewsVideoFieldState = { value: null, videoMediaId: null }
new Vue({
  el: '#app',
  data: () => ({ video: null, api: createXhrMediaApi() }),
  methods: {
    onInput ({ videoMediaId, video }) {
      this.video = video
      window.NewsVideoFieldState = { value: video, videoMediaId }
    }
  },
  render (h) {
    return h(NewsVideoField, { props: { value: this.video, mediaApi: this.api }, on: { input: this.onInput } })
  }
})
