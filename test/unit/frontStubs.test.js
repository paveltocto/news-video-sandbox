import { createLocalVue, mount } from '@vue/test-utils'
import { http } from '@/http'
import { CustomModal } from '@/core/components'
import { installFrontPlugins, createI18n } from '../../stubs/frontApp'

const respond = (status, data) => config =>
  status >= 200 && status < 300
    ? Promise.resolve({ status, data, headers: {}, config })
    : Promise.reject(Object.assign(new Error('http'), { config, response: { status, data } }))

describe('stub de @/http', () => {
  const get = adapter => http.get('/x', { adapter })

  test('un 200 devuelve el cuerpo, no la respuesta de axios', async () => {
    await expect(get(respond(200, { id: 1 }))).resolves.toEqual({ id: 1 })
  })

  test('un 201 se rechaza, igual que en el front', async () => {
    await expect(get(respond(201, {}))).rejects.toThrow('Error')
  })

  test('un error con lista de mensajes llega en error.message', async () => {
    await expect(get(respond(400, ['beErrorVideoTooLong']))).rejects.toThrow('beErrorVideoTooLong')
  })

  test('sin respuesta (red o cancelación) el rechazo es un TypeError', async () => {
    const offline = () => Promise.reject(new Error('Network Error'))
    await expect(get(offline)).rejects.toBeInstanceOf(TypeError)
  })
})

test('el stub de CustomModal monta con Bootstrap-Vue y $t', async () => {
  const localVue = createLocalVue()
  installFrontPlugins(localVue)
  const wrapper = mount(CustomModal, {
    localVue,
    i18n: createI18n({ genericModalTitle: 'Diálogo', modalClose: 'Cerrar' }),
    propsData: { show: true, isNotSimple: true },
    slots: { default: '<p>contenido</p>' },
    stubs: { transition: false },
    attachTo: document.body
  })
  await new Promise(resolve => setTimeout(resolve, 100))
  expect(document.body.textContent).toContain('contenido')
  wrapper.destroy()
})
