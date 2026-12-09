<template>
  <form @submit.prevent="save">
    <label for="title">Título</label>
    <input id="title" v-model="title">
    <NewsVideoField
      :value="video"
      :media-api="mediaApi"
      :validate-options="validateOptions"
      @input="onVideo"
    />
    <button type="submit" data-test="save">Guardar</button>
  </form>
</template>

<script>
// Formulario de prueba: así se enchufa NewsVideoField en el editor de noticias.
import NewsVideoField from '../../src/news-video/components/NewsVideoField.vue'

export default {
  components: { NewsVideoField },
  props: { mediaApi: { type: Object, required: true }, validateOptions: { type: Object, default: () => ({}) } },
  data: () => ({ title: 'Noticia', video: null, videoMediaId: null, saved: [] }),
  methods: {
    onVideo ({ videoMediaId, video }) {
      this.videoMediaId = videoMediaId
      this.video = video
    },
    save () {
      this.saved.push({ title: this.title, videoMediaId: this.videoMediaId })
    }
  }
}
</script>
