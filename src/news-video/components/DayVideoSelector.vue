<template>
  <fieldset class="day-video-selector" :aria-describedby="locked ? lockedId : null">
    <legend>{{ t('newsVideoDayLegend') }} {{ day }}</legend>

    <p v-if="!eligible.length" data-test="empty">{{ t('newsVideoDayEmpty') }}</p>

    <!-- Integración: cada fila pasa a <b-form-radio> / <b-button>. -->
    <div v-for="item in eligible" :key="item.id" class="day-video-selector__row">
      <input
        :id="`${uid}-${item.id}`"
        type="radio"
        :name="uid"
        :value="item.id"
        :checked="item.id === shownId"
        :disabled="locked"
        @change="onSelect(item.id)"
      >
      <label :for="`${uid}-${item.id}`">{{ item.title }}</label>
      <!-- En un día bloqueado el Preview sigue disponible: es solo para ver. -->
      <button
        type="button"
        data-test="preview"
        :aria-label="`${t('newsVideoPreview')}: ${item.title}`"
        @click="openPreview(item)"
      >{{ t('newsVideoPreview') }}</button>
    </div>

    <p v-if="locked" :id="lockedId" data-test="locked">{{ t('newsVideoLockedHint') }}</p>

    <NewsVideoPreviewModal
      :visible="Boolean(previewItem)"
      :video="previewItem && previewItem.video"
      :title="previewItem ? previewItem.title : ''"
      :t="t"
      @close="previewItem = null"
    />
  </fieldset>
</template>

<script>
import NewsVideoPreviewModal from './NewsVideoPreviewModal.vue'
import { hasValidVideo } from '@/core/utils/news-video/rules'
import { t as defaultT } from '../uiMessages'

let seq = 0

export default {
  name: 'DayVideoSelector',
  components: { NewsVideoPreviewModal },
  props: {
    day: { type: Number, required: true },
    // Noticias del día en el orden del listado: { id, title, video }.
    news: { type: Array, default: () => [] },
    // Lo que devuelve el servidor. El front no reevalúa la selección.
    selectedVideoNewsId: { type: Number, default: null },
    locked: { type: Boolean, default: false },
    t: { type: Function, default: defaultT }
  },
  data () {
    const n = ++seq
    return { uid: `day-video-${n}`, lockedId: `day-video-${n}-locked`, previewItem: null, autoSelectedFor: null }
  },
  computed: {
    eligible () { return this.news.filter(hasValidVideo) },
    // Con selección nula y videos disponibles se marca la primera noticia con video (visual).
    fallbackId () {
      return this.selectedVideoNewsId == null && this.eligible.length ? this.eligible[0].id : null
    },
    shownId () {
      const sel = this.selectedVideoNewsId
      return sel != null && this.eligible.some(n => n.id === sel) ? sel : this.fallbackId
    }
  },
  watch: {
    fallbackId: {
      immediate: true,
      handler (id) {
        // Emite `select` una sola vez por cada candidato; en un día bloqueado no se edita.
        if (id == null || this.locked || this.autoSelectedFor === id) return
        this.autoSelectedFor = id
        this.$emit('select', id)
      }
    }
  },
  methods: {
    onSelect (id) {
      if (!this.locked) this.$emit('select', id)
    },
    openPreview (item) { this.previewItem = item }
  }
}
</script>
