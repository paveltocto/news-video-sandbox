import NewsVideoPreviewModal from '@/core/components/news-video/NewsVideoPreviewModal'
import { makeVideo } from '../../src/contracts/fixtures'
import { mountFront, dialog, modalVideo, modalClose } from '../support/front'

let wrapper
afterEach(() => {
  if (wrapper) wrapper.destroy()
  wrapper = null
  document.body.innerHTML = ''
})

const settle = () => new Promise(resolve => setTimeout(resolve, 60))
const build = async (props = {}) => {
  wrapper = mountFront(NewsVideoPreviewModal, {
    propsData: { visible: true, video: makeVideo({ id: 'm' }), ...props }
  })
  await settle()
  return wrapper
}
const press = key => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

describe('NewsVideoPreviewModal', () => {
  it('cerrado no renderiza nada', async () => {
    await build({ visible: false })
    expect(dialog()).toBeNull()
  })

  it('abierto: diálogo con título accesible y <video controls>', async () => {
    await build({ title: 'Noticia 41' })
    // aria-labelledby se pone en `shown`, que llega tras la transición del b-modal
    for (let i = 0; i < 50 && !dialog().hasAttribute('aria-labelledby'); i++) await settle()
    const labelledBy = dialog().getAttribute('aria-labelledby')
    expect(document.getElementById(labelledBy).textContent.trim()).toBe('Noticia 41')
    expect(modalVideo().hasAttribute('controls')).toBe(true)
    expect(modalVideo().getAttribute('src')).toBe('https://cdn.example.test/videos/m.mp4')
  })

  it('título por defecto y sin video no renderiza <video>', async () => {
    await build({ video: null })
    expect(dialog().textContent).toContain('Preview del video')
    expect(modalVideo()).toBeNull()
  })

  it('Escape y el botón Cerrar emiten close; otras teclas no', async () => {
    await build()
    press('a')
    expect(wrapper.emitted().close).toBeUndefined()
    press('Escape')
    modalClose().click()
    expect(wrapper.emitted().close).toHaveLength(2)
  })

  it('Escape solo escucha mientras está abierto', async () => {
    await build()
    await wrapper.setProps({ visible: false })
    press('Escape')
    wrapper.destroy()
    press('Escape')
    expect(wrapper.emitted().close).toBeUndefined()
  })

  it('mueve el foco al diálogo y lo devuelve a quien lo abrió', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    await build({ visible: false })
    await wrapper.setProps({ visible: true })
    // el foco llega con el evento `shown` del b-modal, tras su transición
    await new Promise(resolve => setTimeout(resolve, 600))
    expect(dialog().contains(document.activeElement)).toBe(true)
    await wrapper.setProps({ visible: false })
    await settle()
    expect(document.activeElement).toBe(opener)
  })
})
