// Monta un componente con lo que el front registra globalmente (Bootstrap-Vue, i18n).
import { createLocalVue, mount } from '@vue/test-utils'
import { installFrontPlugins, createI18n } from '../../stubs/frontApp'
import { MESSAGES_ES } from '../../src/i18n/messages.es'

export function mountFront(component, options = {}) {
  const localVue = createLocalVue()
  installFrontPlugins(localVue)
  return mount(component, {
    localVue,
    i18n: createI18n(MESSAGES_ES),
    attachTo: document.body,
    ...options,
    stubs: { transition: false, ...options.stubs }
  })
}

export const t = key => MESSAGES_ES[key]

// El b-modal se pinta fuera del componente (al final de <body>).
export const dialog = () => document.querySelector('[role=dialog]')
export const modalVideo = () => document.querySelector('[data-test=modal-video]')
export const modalClose = () => document.querySelector('[role=dialog] .common-close-button')
