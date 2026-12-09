// Alias `@` del front: primero `portable/src`, después `stubs` (los archivos que ya tiene el front).
import fs from 'node:fs'
import path from 'node:path'

const ROOTS = ['portable/src', 'stubs']
const SUFFIXES = ['', '.js', '.vue', '/index.js']

export const frontAliasPlugin = {
  name: 'front-alias',
  setup (build) {
    build.onResolve({ filter: /^@\// }, args => {
      for (const root of ROOTS) {
        for (const suffix of SUFFIXES) {
          const file = path.resolve(root, args.path.slice(2) + suffix)
          if (fs.existsSync(file) && fs.statSync(file).isFile()) return { path: file }
        }
      }
      return { errors: [{ text: `No se encontró ${args.path} en ${ROOTS.join(' ni en ')}` }] }
    })
  }
}
