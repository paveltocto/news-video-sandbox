const fs = require('fs')
const os = require('os')
const path = require('path')
const features = require('../../portable/features.json')
const { filesFor, plan, apply } = require('../../scripts/copy-to-front')
const { listFiles } = require('../../scripts/check-portable')

const srcDir = path.resolve(__dirname, '../../portable/src')
const names = files => files.map(f => path.basename(f).replace(/\.(js|vue)$/, ''))

let front
beforeEach(() => {
  front = fs.mkdtempSync(path.join(os.tmpdir(), 'front-'))
  fs.mkdirSync(path.join(front, 'src'))
})
afterEach(() => fs.rmSync(front, { recursive: true, force: true }))

it('el reproductor lleva solo sus tres archivos', () => {
  expect(names(filesFor(['player'])).sort()).toEqual([
    'NewsVideoPlayer',
    'playWithFallback',
    'soundPreference'
  ])
})

it('la subida no arrastra precarga ni reproductor', () => {
  const files = names(filesFor(['upload']))
  expect(files).toContain('NewsVideoService')
  expect(files).not.toContain('VideoPreloadService')
  expect(files).not.toContain('NewsVideoPlayer')
})

it('entre todas las funciones se cubre todo portable/src', () => {
  const all = listFiles(srcDir).map(file => path.relative(srcDir, file))
  expect(filesFor(Object.keys(features))).toEqual(all.sort())
})

it('copia lo nuevo, reconoce lo igual y no pisa lo distinto', () => {
  const first = plan(['player'], front)
  expect(first.files.map(f => f.status)).toEqual(['nuevo', 'nuevo', 'nuevo'])
  expect(Object.keys(first.i18n)).toContain('newsVideoUnmute')
  expect(Object.keys(first.i18n)).not.toContain('newsVideoReplace')
  apply(first.files)
  expect(plan(['player'], front).files.map(f => f.status)).toEqual(['igual', 'igual', 'igual'])

  fs.appendFileSync(first.files[0].target, '// cambio local')
  fs.rmSync(first.files[1].target)
  expect(() => apply(plan(['player'], front).files)).toThrow('distintos')
  expect(fs.existsSync(first.files[1].target)).toBe(false)
})

it('indica el parche de cada función y rechaza nombres desconocidos', () => {
  expect(plan(['upload', 'player'], front).patches.map(p => path.basename(p))).toEqual([
    'upload.patch'
  ])
  expect(() => filesFor(['nada'])).toThrow('Función desconocida')
})
