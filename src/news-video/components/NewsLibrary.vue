<template>
  <section class="news-library">
    <!-- Hoy el filtro es del cliente sobre datos mock; al integrar pasa a ser un parámetro del backend
         (el evento `filter-change` avisa del cambio para pedir de nuevo el listado). -->
    <label>
      <input v-model="onlyWithVideo" type="checkbox" data-test="filter" @change="$emit('filter-change', { withVideo: onlyWithVideo })">
      {{ t('newsVideoLibraryFilter') }}
    </label>

    <p v-if="!shown.length" data-test="empty">{{ t('newsVideoLibraryEmpty') }}</p>
    <ul v-else>
      <li v-for="item in shown" :key="item.id" data-test="item">
        <span>{{ item.title }}</span>
        <!-- Preview desde el listado, sin abrir el formulario. -->
        <button
          v-if="isPlayable(item)"
          type="button"
          data-test="preview"
          :aria-label="`${t('newsVideoPreview')}: ${item.title}`"
          @click="previewItem = item"
        >{{ t('newsVideoPreview') }}</button>
      </li>
    </ul>

    <NewsVideoPreviewModal
      :visible="Boolean(previewItem)"
      :video="previewItem && previewItem.video"
      :title="previewItem ? previewItem.title : ''"
      :t="t"
      @close="previewItem = null"
    />
  </section>
</template>

<script>
import NewsVideoPreviewModal from './NewsVideoPreviewModal.vue'
import { hasValidVideo } from '@/core/utils/news-video/rules'
import { t as defaultT } from '../uiMessages'

export default {
  name: 'NewsLibrary',
  components: { NewsVideoPreviewModal },
  props: {
    news: { type: Array, default: () => [] },
    t: { type: Function, default: defaultT }
  },
  data: () => ({ onlyWithVideo: false, previewItem: null }),
  computed: {
    shown () { return this.onlyWithVideo ? this.news.filter(this.isPlayable) : this.news }
  },
  methods: {
    isPlayable: hasValidVideo
  }
}
</script>
