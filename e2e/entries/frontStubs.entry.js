// Comprueba en el navegador la cadena del front: alias `@`, Bootstrap-Vue, vue-i18n y CustomModal.
import Vue from 'vue'
import { CustomModal } from '@/core/components'
import { installFrontPlugins, createI18n } from '../../stubs/frontApp'

installFrontPlugins(Vue)

new Vue({
  i18n: createI18n({ genericModalTitle: 'Diálogo', modalClose: 'Cerrar' }),
  data: { show: false },
  render(h) {
    return h('div', [
      h('button', { on: { click: () => (this.show = true) } }, 'Abrir'),
      h(
        CustomModal,
        {
          props: { show: this.show, isNotSimple: true },
          on: { close: () => (this.show = false) }
        },
        [h('p', 'contenido del modal')]
      )
    ])
  }
}).$mount('#app')
