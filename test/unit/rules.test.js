import { effectiveDaySeconds, prefetchLeadSeconds, reevaluateSelection } from '../../src/mocks/rules'
import { makeNews, makeVideo } from '../../src/contracts/fixtures'

describe('effectiveDaySeconds', () => {
  it('usa secondsPerDay del lap si el día no tiene excepción', () => {
    expect(effectiveDaySeconds(3, { secondsPerDay: 60 })).toBe(60)
  })
  it('usa la excepción de dayExceptions si existe', () => {
    expect(effectiveDaySeconds(3, { secondsPerDay: 60, dayExceptions: { 3: 45 } })).toBe(45)
  })
})

describe('prefetchLeadSeconds = min(30, 50% del día)', () => {
  it.each([
    [45, 22.5],
    [60, 30],
    [300, 30],
    [20, 10]
  ])('día de %i s -> %d s', (day, lead) => {
    expect(prefetchLeadSeconds(day)).toBe(lead)
  })
  it('respeta el máximo configurable por competencia', () => {
    expect(prefetchLeadSeconds(300, 15)).toBe(15)
  })
})

describe('reevaluateSelection (tabla de reevaluación automática)', () => {
  const A = makeNews(1, makeVideo())
  const B = makeNews(2, makeVideo())
  const C = makeNews(3, null)
  const D = makeNews(4, makeVideo())

  it('por defecto selecciona la primera noticia con video válido', () => {
    expect(reevaluateSelection([C, B, D], null)).toBe(2)
  })
  it('se elimina la noticia seleccionada -> primera restante con video', () => {
    expect(reevaluateSelection([A, D], 2)).toBe(1)
  })
  it('se elimina el video de la noticia seleccionada -> primera restante con video', () => {
    expect(reevaluateSelection([A, { ...B, video: null }, D], 2)).toBe(1)
  })
  it('se elimina una noticia o video no seleccionado -> se conserva', () => {
    expect(reevaluateSelection([B, D], 4)).toBe(4)
  })
  it('se agregan noticias con video -> se conserva', () => {
    expect(reevaluateSelection([A, B, D, makeNews(9, makeVideo())], 4)).toBe(4)
  })
  it('cambia el orden -> se conserva si sigue siendo válida', () => {
    expect(reevaluateSelection([D, B, A], 2)).toBe(2)
  })
  it('se reemplaza el video seleccionado por uno válido -> sigue seleccionada', () => {
    expect(reevaluateSelection([A, { ...B, video: makeVideo({ id: 'nuevo' }) }], 2)).toBe(2)
  })
  it('no había selección y se agrega un video válido -> esa noticia', () => {
    expect(reevaluateSelection([C, { ...makeNews(5), video: makeVideo() }], null)).toBe(5)
  })
  it('no quedan noticias con video -> null', () => {
    expect(reevaluateSelection([C], 2)).toBeNull()
  })
  it('un video no validado no es seleccionable', () => {
    expect(reevaluateSelection([makeNews(7, makeVideo({ valid: false })), A], null)).toBe(1)
  })
})
