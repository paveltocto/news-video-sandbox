import DayVideoSelector from '@/modules/News/Components/DayVideoSelector'
import { mountFront, dialog, modalVideo, modalClose } from '../support/front'
import { makeNews, makeVideo } from '../../src/contracts/fixtures'

let wrappers = []
afterEach(() => { wrappers.forEach(w => w.destroy()); wrappers = []; document.body.innerHTML = '' })

const news = () => [
  makeNews(40),
  makeNews(41, makeVideo({ id: 'a' })),
  makeNews(42, makeVideo({ id: 'b' })),
  makeNews(43, { ...makeVideo({ id: 'c' }), valid: false })
]
const build = (props = {}) => {
  const w = mountFront(DayVideoSelector, { propsData: { day: 4, news: news(), selectedVideoNewsId: 41, ...props } })
  wrappers.push(w)
  return w
}
const settle = () => new Promise(resolve => setTimeout(resolve, 60))
const radios = w => w.findAll('input[type=radio]')

describe('DayVideoSelector: render', () => {
  it('fieldset + legend y un radio por noticia con video válido', () => {
    const w = build()
    expect(w.element.tagName).toBe('FIELDSET')
    expect(w.find('legend').text()).toBe('Video del día 4')
    expect(radios(w).wrappers.map(r => r.element.value)).toEqual(['41', '42'])
    // sin radio: noticia sin video (40) y con video.valid === false (43)
    expect(w.text()).not.toContain('Noticia 40')
    expect(w.text()).not.toContain('Noticia 43')
  })

  it('cada radio tiene label visible y marca el que devuelve el servidor', () => {
    const w = build({ selectedVideoNewsId: 42 })
    expect(w.find('label[for$="-42"]').text()).toBe('Noticia 42')
    expect(radios(w).wrappers.map(r => r.element.checked)).toEqual([false, true])
  })

  it('sin noticias con video muestra el mensaje y no emite', () => {
    const w = build({ news: [makeNews(40)], selectedVideoNewsId: null })
    expect(radios(w)).toHaveLength(0)
    expect(w.find('[data-test=empty]').exists()).toBe(true)
    expect(w.emitted().select).toBeUndefined()
  })

  it('una selección no elegible (dato inconsistente) no se corrige en el front: no marca nada ni emite', () => {
    const w = build({ selectedVideoNewsId: 40 })
    expect(radios(w).wrappers.map(r => r.element.checked)).toEqual([false, false])
    expect(w.emitted().select).toBeUndefined()
  })
})

describe('DayVideoSelector: selección', () => {
  it('elegir un radio emite select(newsId)', async () => {
    const w = build()
    await radios(w).at(1).setChecked()
    expect(w.emitted().select).toEqual([[42]])
  })

  it('los radios de un día comparten name; los de otro día son independientes', () => {
    const a = build({ day: 4 })
    const b = build({ day: 5, selectedVideoNewsId: 42 })
    const names = w => new Set(radios(w).wrappers.map(r => r.attributes('name')))
    expect(names(a).size).toBe(1)
    expect(names(b).size).toBe(1)
    expect([...names(a)][0]).not.toBe([...names(b)][0])
    expect(radios(a).at(0).element.checked).toBe(true)
    expect(radios(b).at(1).element.checked).toBe(true)
  })

  it('selección nula con videos: marca la primera y emite select una sola vez', async () => {
    const w = build({ selectedVideoNewsId: null })
    expect(radios(w).at(0).element.checked).toBe(true)
    expect(w.emitted().select).toEqual([[41]])
    await w.setProps({ day: 4 }) // re-render sin cambios
    await w.setProps({ news: news() }) // mismas noticias, otra referencia
    expect(w.emitted().select).toHaveLength(1)
  })

  it('si cambia el candidato (se borró el primero) vuelve a emitir con el nuevo', async () => {
    const w = build({ selectedVideoNewsId: null })
    await w.setProps({ news: news().filter(n => n.id !== 41) })
    expect(w.emitted().select).toEqual([[41], [42]])
  })

  it('el front no reevalúa: con selección del servidor no emite nada al montar', () => {
    expect(build().emitted().select).toBeUndefined()
  })
})

describe('DayVideoSelector: Preview y bloqueo', () => {
  it('Preview abre el modal con el video de esa noticia y se cierra', async () => {
    const w = build()
    await w.findAll('[data-test=preview]').at(1).trigger('click')
    await settle()
    expect(modalVideo().getAttribute('src')).toBe('https://cdn.example.test/videos/b.mp4')
    expect(dialog().querySelector('h2').textContent.trim()).toBe('Noticia 42')
    modalClose().click()
    await settle()
    expect(dialog()).toBeNull()
  })

  it('los Preview tienen nombre accesible con el título', () => {
    const w = build()
    expect(w.find('[data-test=preview]').attributes('aria-label')).toBe('Preview: Noticia 41')
  })

  it('bloqueado: radios deshabilitados, sin emitir, con aviso asociado; Preview sigue disponible', async () => {
    const w = build({ locked: true, selectedVideoNewsId: null })
    radios(w).wrappers.forEach(r => expect(r.attributes('disabled')).toBeDefined())
    expect(w.emitted().select).toBeUndefined() // ni siquiera la selección automática
    expect(w.attributes('aria-describedby')).toBe(w.find('[data-test=locked]').attributes('id'))
    w.vm.onSelect(42)
    expect(w.emitted().select).toBeUndefined()
    await w.find('[data-test=preview]').trigger('click')
    await settle()
    expect(dialog()).not.toBeNull()
  })

  it('sin bloqueo no hay aviso', () => {
    expect(build().find('[data-test=locked]').exists()).toBe(false)
  })
})
