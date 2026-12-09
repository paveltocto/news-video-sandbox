<template>
  <fieldset :aria-describedby="locked ? lockedId : null" class="day-video-selector">
    <legend>{{ $t('newsVideoDayLegend', { day }) }}</legend>

    <p v-if="!eligible.length" data-test="empty">{{ $t('newsVideoDayEmpty') }}</p>

    <div
      v-for="item in eligible"
      :key="item.id"
      class="d-flex align-items-center justify-content-between mb-2"
    >
      <!-- Marcado de b-form-radio con input controlado: b-form-radio guarda estado propio y
           seguiría marcando una opción que el servidor rechazó. -->
      <div class="custom-control custom-radio">
        <input
          :id="`${uid}-${item.id}`"
          :checked="item.id === shownId"
          :disabled="locked"
          :name="uid"
          :value="item.id"
          class="custom-control-input"
          type="radio"
          @change="onSelect(item.id)"
        />
        <label :for="`${uid}-${item.id}`" class="custom-control-label">{{ item.title }}</label>
      </div>
      <!-- En un día bloqueado el Preview sigue disponible: es solo para ver. -->
      <news-video-preview-button :news="item" />
    </div>

    <p v-if="locked" :id="lockedId" data-test="locked">{{ $t('newsVideoLockedHint') }}</p>
  </fieldset>
</template>

<script>
import NewsVideoPreviewButton from '@/core/components/news-video/NewsVideoPreviewButton'
import { hasValidVideo } from '@/core/utils/news-video/rules'

let seq = 0

export default {
  name: 'DayVideoSelector',
  components: { NewsVideoPreviewButton },
  props: {
    day: { type: Number, required: true },
    // Noticias del día en el orden del listado: { id, title, video }.
    news: { type: Array, default: () => [] },
    // Lo que devuelve el servidor. El front no reevalúa la selección.
    selectedVideoNewsId: { type: Number, default: null },
    locked: { type: Boolean, default: false }
  },
  data() {
    const n = ++seq
    return { uid: `day-video-${n}`, lockedId: `day-video-${n}-locked`, autoSelectedFor: null }
  },
  computed: {
    eligible() {
      return this.news.filter(hasValidVideo)
    },
    // Con selección nula y videos disponibles se marca la primera noticia con video (visual).
    fallbackId() {
      return this.selectedVideoNewsId == null && this.eligible.length ? this.eligible[0].id : null
    },
    shownId() {
      const selected = this.selectedVideoNewsId
      return selected != null && this.eligible.some(n => n.id === selected)
        ? selected
        : this.fallbackId
    }
  },
  watch: {
    fallbackId: {
      immediate: true,
      handler(id) {
        // Emite `select` una sola vez por cada candidato; en un día bloqueado no se edita.
        if (id == null || this.locked || this.autoSelectedFor === id) return
        this.autoSelectedFor = id
        this.$emit('select', id)
      }
    }
  },
  methods: {
    onSelect(id) {
      if (!this.locked) this.$emit('select', id)
    }
  }
}
</script>
