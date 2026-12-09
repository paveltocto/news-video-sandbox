<template>
  <b-form-checkbox
    :checked="value"
    class="common-check-btn"
    data-test="filter"
    @change="$emit('input', $event)"
  >
    {{ $t('newsVideoLibraryFilter') }}
  </b-form-checkbox>
</template>

<script>
// Filtro "Con video" de la Library (compatible con v-model).
export default {
  name: 'NewsVideoFilter',
  props: {
    value: { type: Boolean, default: false }
  }
}
</script>
