// Toda clave que usa el código portable debe estar en portable/i18n/news-video.json, y viceversa.
const fs = require('fs')
const path = require('path')
const keys = require('../../portable/i18n/news-video.json')

const sources = dir =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const full = path.join(dir, e.name)
    return e.isDirectory() ? sources(full) : [fs.readFileSync(full, 'utf8')]
  })
const code = sources(path.resolve(__dirname, '../../portable/src')).join('\n')
// `newsVideoSound` es la clave de sessionStorage, no un texto.
const used = [...new Set(code.match(/\b(newsVideo[A-Z]\w+|beError\w+)\b(?=')/g))]
  .filter(key => key !== 'newsVideoSound')

it('encuentra claves en el código', () => {
  expect(used.length).toBeGreaterThan(15)
})

it.each(used)('%s está en el JSON', key => {
  expect(keys[key]).toBeDefined()
})

it.each(Object.keys(keys))('%s se usa y tiene es y en', key => {
  expect(used).toContain(key)
  expect(keys[key].es).toBeTruthy()
  expect(keys[key].en).toBeTruthy()
})
