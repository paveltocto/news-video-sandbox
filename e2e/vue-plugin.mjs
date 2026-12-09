// Plugin mínimo de esbuild para SFC de Vue 2.7 (solo <template> y <script>; los <style> se ignoran).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { compileTemplate } from 'vue/compiler-sfc'

// parseComponent solo separa bloques; su aviso "no matching end tag" para tags void (<input>)
// es espurio (el error real lo da compileTemplate). Es el mismo parser que usa @vue/vue2-jest.
const compiler = createRequire(import.meta.url)('vue-template-compiler')

export const vue2Plugin = {
  name: 'vue2-sfc',
  setup (build) {
    build.onLoad({ filter: /\.vue$/ }, args => {
      const source = fs.readFileSync(args.path, 'utf8')
      const descriptor = compiler.parseComponent(source)
      const script = descriptor.script ? descriptor.script.content : 'export default {}'
      let code = script.replace(/export\s+default/, 'const __sfc__ =')
      if (!/const __sfc__ =/.test(code)) code += '\nconst __sfc__ = {}'
      if (descriptor.template) {
        const tpl = compileTemplate({ source: descriptor.template.content, filename: args.path, id: path.basename(args.path), compiler })
        if (tpl.errors.length) return { errors: tpl.errors.map(e => ({ text: String(e.message || e) })) }
        const body = tpl.code.replace(/export\s*\{[^}]*\}\s*;?/, '').replace(/export\s+(function|const|var)/g, '$1')
        code += `\n${body}\n__sfc__.render = render\n__sfc__.staticRenderFns = staticRenderFns`
      }
      return { contents: `${code}\nexport default __sfc__`, loader: 'js', resolveDir: path.dirname(args.path) }
    })
  }
}
