<template>
  <news-video-field
    :disabled="disabled"
    :media-api="mediaApi"
    :validate-options="validateOptions"
    :value="news.video || null"
    @busy="busy = $event"
    @input="onInput"
  />
</template>

<script>
import NewsVideoField from './NewsVideoField'

// Campo de video para NewsForm. Guarda `video` y `videoMediaId` dentro de la noticia que se
// edita: así el formulario detecta el cambio y `initFormData` lo reinicia sin código extra.
export default {
  name: 'NewsVideoSection',
  components: { NewsVideoField },
  props: {
    news: { type: Object, required: true },
    disabled: { type: Boolean, default: false },
    mediaApi: { type: Object, default: undefined },
    validateOptions: { type: Object, default: undefined }
  },
  data() {
    // El formulario lo consulta por `ref` para no guardar a mitad de una subida.
    return { busy: false }
  },
  methods: {
    onInput({ videoMediaId, video }) {
      this.$set(this.news, 'videoMediaId', videoMediaId)
      this.$set(this.news, 'video', video)
    }
  }
}
</script>
