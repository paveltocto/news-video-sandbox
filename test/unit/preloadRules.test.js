import { classifyEntry, isSlowConnection, pickEvictions } from '@/core/utils/news-video/preloadRules'

const current = { roundId: 2, day: 4 }
const entry = (overrides = {}) => ({
  sizeBytes: 10,
  roundId: 2,
  day: 1,
  kind: 'historic',
  lastUsedAt: 0,
  ...overrides
})

describe('classifyEntry', () => {
  it.each([
    [{ day: 3 }, 'historic'],
    [{ day: 4 }, 'current'],
    [{ day: 5 }, 'next'],
    [{ day: 6 }, 'next'],
    [{ roundId: 1, day: 5 }, 'previous'],
    [{ day: undefined, kind: 'next' }, 'next']
  ])('%o -> %s', (overrides, kind) => {
    expect(classifyEntry(entry(overrides), current)).toBe(kind)
  })

  it('sin día actual usa el tipo guardado', () => {
    expect(classifyEntry(entry({ kind: 'next' }), null)).toBe('next')
  })
})

describe('pickEvictions', () => {
  const entries = {
    actual: entry({ day: 4, lastUsedAt: 1 }),
    siguiente: entry({ day: 5, lastUsedAt: 1 }),
    anterior: entry({ roundId: 1, lastUsedAt: 0 }),
    historicoNuevo: entry({ day: 2, lastUsedAt: 9 }),
    historicoViejo: entry({ day: 3, lastUsedAt: 5 })
  }
  const pick = options =>
    pickEvictions(entries, { needBytes: 10, maxBytes: 1000, maxEntries: 100, current, ...options })

  it('si entra, no borra nada', () => {
    expect(pick({})).toEqual({ fits: true, urls: [] })
  })

  it('primero el histórico (por LRU) y después los rounds anteriores', () => {
    expect(pick({ maxEntries: 3 })).toEqual({
      fits: true,
      urls: ['historicoViejo', 'historicoNuevo', 'anterior']
    })
    expect(pick({ maxEntries: 5 }).urls).toEqual(['historicoViejo'])
  })

  it('respeta el tope de bytes', () => {
    expect(pick({ maxBytes: 50 }).urls).toEqual(['historicoViejo'])
  })

  it('nunca borra el actual ni el siguiente', () => {
    expect(pick({ maxEntries: 2 })).toEqual({
      fits: false,
      urls: ['historicoViejo', 'historicoNuevo', 'anterior']
    })
  })
})

describe('isSlowConnection', () => {
  it.each([
    [undefined, false],
    [{ effectiveType: '4g' }, false],
    [{ effectiveType: '3g', saveData: false }, false],
    [{ effectiveType: '2g' }, true],
    [{ effectiveType: 'slow-2g' }, true],
    [{ effectiveType: '4g', saveData: true }, true]
  ])('%o -> %s', (connection, slow) => {
    expect(isSlowConnection(connection)).toBe(slow)
  })
})
