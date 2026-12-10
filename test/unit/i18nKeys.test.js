// Toda clave que usa el código portable debe estar en el diccionario y en INTEGRATION.md.
const fs = require('fs')
const path = require('path')
const { MESSAGES_ES } = require('../../src/i18n/messages.es')

const root = path.resolve(__dirname, '../..')
const sources = dir =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const full = path.join(dir, e.name)
    return e.isDirectory() ? sources(full) : [fs.readFileSync(full, 'utf8')]
  })
const code = sources(path.join(root, 'portable/src')).join('\n')
// `newsVideoSound` es la clave de sessionStorage, no un texto.
const used = [...new Set(code.match(/\b(newsVideo[A-Z]\w+|beError\w+)\b(?=')/g))]
  .filter(key => key !== 'newsVideoSound')
const guide = fs.readFileSync(path.join(root, 'portable/INTEGRATION.md'), 'utf8')

it('encuentra claves en el código', () => {
  expect(used.length).toBeGreaterThan(15)
})

it.each(used)('%s está traducida y documentada', key => {
  expect(MESSAGES_ES[key]).toBeTruthy()
  expect(guide).toContain(`\`${key}\``)
})
