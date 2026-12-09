import { mount } from '@vue/test-utils'
import NewsLibrary from '../../src/news-video/components/NewsLibrary.vue'
import { makeNews, makeVideo } from '../../src/contracts/fixtures'

let w
afterEach(() => { w.destroy(); document.body.innerHTML = '' })
const news = () => [makeNews(1), makeNews(2, makeVideo({ id: 'a' })), makeNews(3, { ...makeVideo({ id: 'b' }), valid: false })]
const build = (props = {}) => { w = mount(NewsLibrary, { attachTo: document.body, propsData: { news: news(), ...props } }); return w }

describe('NewsLibrary (parcial)', () => {
  it('lista todas las noticias; Preview solo en las que tienen video válido', () => {
    build()
    expect(w.findAll('[data-test=item]')).toHaveLength(3)
    expect(w.findAll('[data-test=preview]')).toHaveLength(1)
  })

  it('el toggle "Con video" filtra y avisa con filter-change', async () => {
    build()
    await w.find('[data-test=filter]').setChecked()
    expect(w.findAll('[data-test=item]').wrappers.map(i => i.text())).toEqual(['Noticia 2 Preview'])
    expect(w.emitted()['filter-change']).toEqual([[{ withVideo: true }]])
    await w.find('[data-test=filter]').setChecked(false)
    expect(w.findAll('[data-test=item]')).toHaveLength(3)
  })

  it('Preview desde el listado abre el modal sin formulario y se cierra', async () => {
    build()
    await w.find('[data-test=preview]').trigger('click')
    expect(w.find('[role=dialog] video').attributes('src')).toBe('https://cdn.example.test/videos/a.mp4')
    await w.find('[data-test=modal-close]').trigger('click')
    expect(w.find('[role=dialog]').exists()).toBe(false)
  })

  it('sin resultados muestra el mensaje vacío', async () => {
    build({ news: [makeNews(1)] })
    await w.find('[data-test=filter]').setChecked()
    expect(w.find('[data-test=empty]').text()).toBe('No hay noticias para mostrar.')
  })
})
