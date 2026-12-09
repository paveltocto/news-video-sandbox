import { mount } from '@vue/test-utils'
import NewsVideoPreviewModal from '../../src/news-video/components/NewsVideoPreviewModal.vue'
import { makeVideo } from '../../src/contracts/fixtures'

let wrapper
afterEach(() => { if (wrapper) wrapper.destroy(); wrapper = null; document.body.innerHTML = '' })

const build = (props = {}) => {
  wrapper = mount(NewsVideoPreviewModal, { attachTo: document.body, propsData: { visible: true, video: makeVideo({ id: 'm' }), ...props } })
  return wrapper
}

describe('NewsVideoPreviewModal', () => {
  it('cerrado no renderiza nada', () => {
    build({ visible: false })
    expect(wrapper.find('[role=dialog]').exists()).toBe(false)
  })

  it('abierto: dialog modal con título accesible y <video controls>', () => {
    build({ title: 'Noticia 41' })
    const dialog = wrapper.find('[role=dialog]')
    expect(dialog.attributes('aria-modal')).toBe('true')
    expect(wrapper.find(`#${dialog.attributes('aria-labelledby')}`).text()).toBe('Noticia 41')
    const video = wrapper.find('[data-test=modal-video]')
    expect(video.attributes('controls')).toBeDefined()
    expect(video.attributes('src')).toBe('https://cdn.example.test/videos/m.mp4')
  })

  it('título por defecto y sin video no renderiza <video>', () => {
    build({ video: null })
    expect(wrapper.find('h2').text()).toBe('Preview del video')
    expect(wrapper.find('video').exists()).toBe(false)
  })

  it('al abrir mueve el foco al botón Cerrar', async () => {
    build()
    await wrapper.vm.$nextTick()
    expect(document.activeElement).toBe(wrapper.find('[data-test=modal-close]').element)
  })

  it('Escape y el botón Cerrar emiten close; el clic en el fondo también', async () => {
    build()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.find('[data-test=modal-close]').trigger('click')
    await wrapper.find('.news-video-modal').trigger('click')
    expect(wrapper.emitted().close).toHaveLength(3)
  })

  it('Escape solo escucha mientras está abierto (se quita el listener al cerrar)', async () => {
    build()
    await wrapper.setProps({ visible: false })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted().close).toBeUndefined()
  })

  it('otras teclas en el documento no cierran', () => {
    build()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    expect(wrapper.emitted().close).toBeUndefined()
  })

  it('un clic dentro del diálogo no cierra', async () => {
    build()
    await wrapper.find('[role=dialog]').trigger('click')
    expect(wrapper.emitted().close).toBeUndefined()
  })

  it('devuelve el foco a quien lo abrió al cerrarse', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    build({ visible: false })
    await wrapper.setProps({ visible: true })
    await wrapper.vm.$nextTick()
    expect(document.activeElement).not.toBe(opener)
    await wrapper.setProps({ visible: false })
    expect(document.activeElement).toBe(opener)
  })

  it('devuelve el foco también si se desmonta abierto', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    build()
    await wrapper.vm.$nextTick()
    wrapper.destroy()
    expect(document.activeElement).toBe(opener)
  })

  it('atrapa el foco: Tab y Shift+Tab con un solo control lo dejan en el botón', async () => {
    build({ video: null })
    await wrapper.vm.$nextTick()
    const close = wrapper.find('[data-test=modal-close]').element
    for (const shiftKey of [false, true]) {
      const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })
      wrapper.find('[role=dialog]').element.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(close)
    }
  })

  it('Shift+Tab desde el diálogo salta al último control y otras teclas no se tocan', async () => {
    build({ video: null })
    const dialog = wrapper.find('[role=dialog]').element
    dialog.focus()
    const shift = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
    dialog.dispatchEvent(shift)
    expect(document.activeElement).toBe(wrapper.find('[data-test=modal-close]').element)
    const other = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })
    dialog.dispatchEvent(other)
    expect(other.defaultPrevented).toBe(false)
  })

  it('Tab sin elementos enfocables no se escapa del diálogo', async () => {
    build({ video: null })
    wrapper.find('[data-test=modal-close]').element.setAttribute('disabled', '')
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    wrapper.find('[role=dialog]').element.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
  })
})
