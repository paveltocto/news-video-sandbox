import { Vue, i18n } from './frontApp'
import NewsVideoPlayer from '@/core/components/news-video/NewsVideoPlayer'

const video = {
  url: '/media/valid-h264-aac-720p-10s.mp4',
  sizeBytes: 1,
  durationMs: 10000,
  width: 1280,
  height: 720,
  hasAudio: true,
  posterUrl: null
}
// ?manual=1: el player se monta al hacer click, así la página ya tiene un gesto.
const manual = new URLSearchParams(location.search).get('manual') === '1'

new Vue({
  i18n,
  el: '#app',
  data: () => ({ mounted: !manual }),
  render (h) {
    return h('div', [
      h('button', { attrs: { id: 'mount' }, on: { click: () => { this.mounted = true } } }, 'Montar'),
      this.mounted
        ? h(NewsVideoPlayer, { props: { video, title: 'Noticia 41', autoplay: true } })
        : null
    ])
  }
})
