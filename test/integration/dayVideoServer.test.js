import { mount } from '@vue/test-utils'
import DayVideoDemo from './DayVideoDemo.vue'
import { MockCompetitionServer } from '../../src/mocks/MockCompetitionServer'
import { makeNews, makeVideo } from '../../src/contracts/fixtures'

let w
beforeEach(() => jest.useFakeTimers())
afterEach(() => { if (w) w.destroy(); w = null; jest.useRealTimers() })

function build () {
  const server = new MockCompetitionServer({
    roundId: 1,
    numberOfDays: 6,
    secondsPerDay: 10,
    days: {
      4: { news: [makeNews(40), makeNews(41, makeVideo({ id: 'a', durationMs: 5000 })), makeNews(42, makeVideo({ id: 'b', durationMs: 5000 }))] }
    }
  })
  w = mount(DayVideoDemo, { attachTo: document.body, propsData: { server, day: 4 } })
  return server
}
const checkedId = () => {
  const r = w.findAll('input[type=radio]').wrappers.find(x => x.element.checked)
  return r ? Number(r.element.value) : null
}
const radioIds = () => w.findAll('input[type=radio]').wrappers.map(r => Number(r.element.value))
async function sync () { w.vm.refresh(); await w.vm.$nextTick() }

describe('DayVideoSelector + MockCompetitionServer: refleja la selección del servidor', () => {
  it('estado inicial: el servidor eligió la primera noticia con video', () => {
    build()
    expect(checkedId()).toBe(41)
    expect(radioIds()).toEqual([41, 42])
  })

  it('elegir otro video lo guarda en el servidor', async () => {
    const server = build()
    await w.findAll('input[type=radio]').at(1).setChecked()
    expect(server.days.get(4).selectedVideoNewsId).toBe(42)
    expect(checkedId()).toBe(42)
  })

  it('borrar la noticia seleccionada: pasa a la siguiente con video', async () => {
    const server = build()
    server.removeNews(4, 41)
    await sync()
    expect(radioIds()).toEqual([42])
    expect(checkedId()).toBe(42)
  })

  it('quitar el video de la seleccionada: pasa a la siguiente', async () => {
    const server = build()
    server.setNewsVideo(4, 41, null)
    await sync()
    expect(checkedId()).toBe(42)
  })

  it('sin ningún video queda sin radios y con el mensaje', async () => {
    const server = build()
    server.setNewsVideo(4, 41, null)
    server.removeNews(4, 42)
    await sync()
    expect(radioIds()).toEqual([])
    expect(w.find('[data-test=empty]').exists()).toBe(true)
  })

  it('reordenar conserva la selección', async () => {
    const server = build()
    server.reorderNews(4, [42, 41, 40])
    await sync()
    expect(radioIds()).toEqual([42, 41])
    expect(checkedId()).toBe(41)
  })

  it('agregar una noticia con video antes de la seleccionada conserva la selección', async () => {
    const server = build()
    server.addNews(4, makeNews(43, makeVideo({ id: 'c' })), 0)
    await sync()
    expect(radioIds()).toEqual([43, 41, 42])
    expect(checkedId()).toBe(41)
  })

  it('un día sin selección que recibe un video lo marca (decide el servidor)', async () => {
    const server = build()
    server.setNewsVideo(4, 41, null)
    server.setNewsVideo(4, 42, null)
    await sync()
    server.setNewsVideo(4, 40, makeVideo({ id: 'z' }))
    await sync()
    expect(checkedId()).toBe(40)
  })

  it('día bloqueado: radios deshabilitados y el servidor rechaza con el mensaje de beErrorNewsDayLocked', async () => {
    const server = build()
    server.start()
    jest.advanceTimersByTime(30100) // empieza el día 4 (fase de video) y se bloquea
    expect(server.isLocked(4)).toBe(true)
    await sync()
    w.findAll('input[type=radio]').wrappers.forEach(r => expect(r.attributes('disabled')).toBeDefined())
    // aunque algo emita select, el servidor lo rechaza y la UI muestra el mensaje del FSD
    w.findComponent({ name: 'DayVideoSelector' }).vm.$emit('select', 42)
    await w.vm.$nextTick()
    expect(w.find('[data-test=server-error]').text()).toBe('Este día ya empezó y no se puede editar.')
    expect(checkedId()).toBe(41)
    server.stop()
  })
})
