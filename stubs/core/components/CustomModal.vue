<template>
  <b-modal
    v-if="forceMounted ? true : show"
    ref="modal"
    v-model="show"
    :body-class="bodyClasses"
    :content-class="contentClasses"
    :dialog-class="dialogClasses"
    :modal-class="modalClasses"
    :title="$t('genericModalTitle')"
    centered
    hide-footer
    hide-header
    hide-header-close
    no-close-on-backdrop
    no-close-on-esc
    @hidden="hidden"
    @shown="shown"
  >
    <div :class="innerClasses">
      <div v-if="showCloseBtn" class="d-flex justify-content-end align-items-center">
        <b-button
          :aria-label="$t('modalClose')"
          class="common-close-button"
          @click.stop.prevent="close"
        />
      </div>

      <div class="cm-inner-body">
        <div v-if="isNotSimple" class="cm-inner--custom">
          <slot></slot>
        </div>
        <div v-else class="cm-inner--simple">
          <div v-if="modalTitle" id="modal-title" :class="titleClasses">
            {{ modalTitle }}
          </div>

          <div v-if="modalDesc" class="c-modal-desc text-center" v-html="modalDesc"></div>

          <div
            :class="{ 'flex-row-reverse': reverseButtons }"
            class="d-flex justify-content-center mt-3"
          >
            <b-button
              v-if="showCancelBtn"
              :class="{ 'mr-2': showButtons && !reverseButtons }"
              class="common-btn"
              @click="cancel"
            >
              {{ btnCancelText ? btnCancelText : $t('buttonCancel') }}
            </b-button>

            <b-button
              v-if="showOkBtn"
              :class="{ 'mr-2': showButtons && reverseButtons }"
              class="common-btn"
              @click="confirm"
            >
              {{ btnOkText ? btnOkText : $t('buttonOk') }}
            </b-button>
          </div>
        </div>
      </div>
    </div>
  </b-modal>
</template>

<script>
import { CustomModalMixin } from '@/core/mixins'

export default {
  mixins: [CustomModalMixin],
  methods: {
    handleAccessibilityAndFocus() {
      const modalComponent = this.$refs.modal
      if (!modalComponent) return

      const modalEl = modalComponent.$refs.modal
      if (!modalEl) return

      const titleEl = modalEl.querySelector('#modal-title')

      if (titleEl) {
        modalEl.setAttribute('aria-labelledby', 'modal-title')
        modalEl.removeAttribute('aria-label')
      } else {
        modalEl.removeAttribute('aria-labelledby')
        modalEl.setAttribute('aria-label', this.$t('genericModalTitle'))
      }

      modalEl.focus()
    },
    shown() {
      if (!this.previousActiveElement || this.previousActiveElement === document.body) {
        this.previousActiveElement = document.activeElement
      }

      this.$nextTick(() => {
        this.handleAccessibilityAndFocus()
      })

      this.$emit('shown')
    }
  },
  beforeDestroy() {
    this.restoreFocus()
  }
}
</script>
<style>
.modal-header {
  display: none !important;
}
</style>
