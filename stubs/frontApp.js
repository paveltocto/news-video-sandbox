// Equivale a lo que el front registra en main.js: Bootstrap-Vue, Vuelidate y vue-i18n.
// Solo para pruebas y E2E del sandbox; no se copia.
import { BootstrapVue } from 'bootstrap-vue'
import VueI18n from 'vue-i18n'
import Vuelidate from 'vuelidate'

export function installFrontPlugins(Vue) {
  Vue.use(BootstrapVue)
  Vue.use(Vuelidate)
  Vue.use(VueI18n)
}

// En el front las traducciones vienen de un servicio remoto; aquí se pasan por parámetro.
export function createI18n(messages = {}) {
  return new VueI18n({ locale: 'es', messages: { es: messages } })
}
