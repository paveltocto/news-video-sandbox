const fs = require('fs')
const os = require('os')
const path = require('path')
const { checkPortable } = require('../../scripts/check-portable')

let dir

function write(file, content = '') {
  const full = path.join(dir, file)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, content)
}

const check = () =>
  checkPortable({ srcDir: path.join(dir, 'src'), frontSrcDir: path.join(dir, 'front') })

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portable-'))
})
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

test('acepta imports portables, paquetes del front y archivos del front con stub', () => {
  write('src/core/utils/a.js', "export const a = 1\n")
  write(
    'src/core/components/B.vue',
    [
      '<script>',
      "import Vue from 'vue'",
      "import { required } from 'vuelidate/lib/validators'",
      "import { a } from '@/core/utils/a'",
      'import {',
      '  a as b',
      "} from '../utils/a'",
      "import { http } from '@/http'",
      "import CustomModal from '@/core/components/CustomModal.vue'",
      '</script>'
    ].join('\n')
  )
  expect(check()).toEqual([])
})

test.each([
  ["import x from '../../../mocks/rules'", 'sale de portable/src'],
  ["import x from './falta'", 'no existe'],
  ["import x from '@/mocks/rules'", 'no es portable ni tiene stub'],
  ["import x from 'dayjs'", 'el front no tiene ese paquete'],
  ["const x = require('left-pad')", 'el front no tiene ese paquete'],
  ["export { x } from 'dayjs'", 'el front no tiene ese paquete']
])('rechaza %s', (line, reason) => {
  write('src/core/a.js', line)
  expect(check()).toEqual([expect.stringContaining(reason)])
})

test('rechaza un archivo que sobrescribiría uno del front', () => {
  write('src/core/utils/constants.js')
  write('front/core/utils/constants.js')
  expect(check()).toEqual([expect.stringContaining('sobrescribiría')])
})
