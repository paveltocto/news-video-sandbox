// Arranque común de las páginas E2E que montan componentes portables.
import Vue from 'vue'
import { installFrontPlugins, createI18n } from '../../stubs/frontApp'
import { MESSAGES_ES } from '../../src/i18n/messages.es'

installFrontPlugins(Vue)

export const i18n = createI18n(MESSAGES_ES)
export { Vue }
