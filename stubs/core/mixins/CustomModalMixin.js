const customModalMixin = {
  props: {
    show: {
      type: Boolean,
      default: false
    },
    forceMounted: {
      type: Boolean,
      default: false
    },
    isNotSimple: {
      type: Boolean,
      default: false
    },
    modalClass: {
      type: Object,
      default: () => ({})
    },
    contentClass: {
      type: Object,
      default: () => ({})
    },
    bodyClass: {
      type: Object,
      default: () => ({})
    },
    innerClass: {
      type: Object,
      default: () => ({})
    },
    showCloseBtn: {
      type: Boolean,
      default: true
    },
    modalTitle: {
      type: String,
      default: null
    },
    modalDesc: {
      type: String,
      default: null
    },
    showCancelBtn: {
      type: Boolean,
      default: false
    },
    showOkBtn: {
      type: Boolean,
      default: false
    },
    btnCancelText: {
      type: String,
      default: null
    },
    btnOkText: {
      type: String,
      default: null
    },
    reverseButtons: {
      type: Boolean,
      default: false
    },
    dialogClass: {
      type: Object,
      default: () => ({})
    },
    titleClass: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      previousActiveElement: null
    }
  },
  computed: {
    modalClasses() {
      return {
        'custom-modal': true,
        ...this.modalClass
      }
    },
    bodyClasses() {
      return {
        'custom-modal__body': true,
        ...this.bodyClass
      }
    },
    contentClasses() {
      return {
        'custom-modal__content': true,
        ...this.contentClass
      }
    },
    innerClasses() {
      return {
        'custom-modal__inner': true,
        ...this.innerClass
      }
    },
    dialogClasses() {
      return {
        'custom-modal__dialog': true,
        ...this.dialogClass
      }
    },
    showButtons() {
      return this.showCancelBtn && this.showCancelBtn
    },
    titleClasses() {
      return {
        'text-uppercase': true,
        'text-center': true,
        'c-modal-title': true,
        ...this.titleClass
      }
    }
  },
  methods: {
    close() {
      this.$emit('close')
    },
    hidden() {
      this.$emit('hidden')
    },
    shown() {
      this.$emit('shown')
    },
    cancel() {
      this.$emit('cancel')
    },
    confirm(params) {
      this.$emit('confirm', params)
    },
    restoreFocus() {
      if (this.previousActiveElement) {
        this.$nextTick(() => {
          this.previousActiveElement.focus()
          this.previousActiveElement = null
        })
      }
    }
  },
  watch: {
    show(isShowing) {
      if (isShowing) {
        this.previousActiveElement = document.activeElement

        this.$nextTick(() => {
          if (this.$refs.modalDialog) {
            this.$refs.modalDialog.focus()
          }
        })
      } else {
        this.restoreFocus()
      }
    }
  }
}

export default customModalMixin
