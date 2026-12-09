import { makeNews, makeVideo } from '../../src/contracts/fixtures'
import NewsLibraryDemo from '../integration/NewsLibraryDemo.vue'
import NewsVideoFilter from '@/modules/News/Components/NewsVideoFilter'
import { mountFront, dialog, modalVideo, modalClose } from '../support/front'

let w
afterEach(() => {
  w.destroy()
  document.body.innerHTML = ''
})
const news = () => [
  makeNews(1),
  makeNews(2, makeVideo({ id: 'a' })),
  makeNews(3, { ...makeVideo({ id: 'b' }), valid: false })
]
const build = () => (w = mountFront(NewsLibraryDemo, { propsData: { news: news() } }))
const settle = () => new Promise(resolve => setTimeout(resolve, 60))

describe('Library: filtro "Con video" y Preview', () => {
  it('lista todas las noticias; Preview solo en las que tienen video válido', () => {
    build()
    expect(w.findAll('[data-test=item]')).toHaveLength(3)
    expect(w.findAll('[data-test=preview]')).toHaveLength(1)
  })

  it('el filtro es un v-model: marcar y desmarcar', async () => {
    build()
    const filter = w.findComponent(NewsVideoFilter)
    await filter.find('input').setChecked()
    expect(w.findAll('[data-test=item]')).toHaveLength(1)
    await filter.find('input').setChecked(false)
    expect(w.findAll('[data-test=item]')).toHaveLength(3)
    expect(filter.emitted().input).toEqual([[true], [false]])
  })

  it('Preview desde el listado abre el modal sin formulario y se cierra', async () => {
    build()
    await w.find('[data-test=preview]').trigger('click')
    await settle()
    expect(modalVideo().getAttribute('src')).toBe('https://cdn.example.test/videos/a.mp4')
    modalClose().click()
    await settle()
    expect(dialog()).toBeNull()
  })
})
