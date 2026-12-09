// Empaqueta los entry points de e2e/entries (x.entry.js -> e2e/.dist/x.js) para el navegador.
import { build } from 'esbuild'
import fs from 'node:fs'
import { vue2Plugin } from './vue-plugin.mjs'
import { frontAliasPlugin } from './alias-plugin.mjs'

const entryPoints = Object.fromEntries(
  fs.readdirSync('e2e/entries')
    .filter(f => f.endsWith('.entry.js'))
    .map(f => [f.replace('.entry.js', ''), `e2e/entries/${f}`])
)
await build({
  entryPoints,
  outdir: 'e2e/.dist',
  bundle: true,
  format: 'iife',
  target: 'chrome110',
  logLevel: 'warning',
  // como vue-cli: los `.vue` se importan sin extensión
  resolveExtensions: ['.js', '.vue', '.json'],
  plugins: [frontAliasPlugin, vue2Plugin],
  define: { 'process.env.NODE_ENV': '"development"', 'process.env.VUE_APP_API_BASE_URL': '"/"' },
  alias: { vue: 'vue/dist/vue.runtime.esm.js' }
})
console.log('bundles:', Object.keys(entryPoints).join(', '))
