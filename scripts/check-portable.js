// Comprueba que `portable/src` se pueda copiar sobre `src/` del front sin tocar nada:
// imports solo a archivos portables, paquetes del front o archivos del front con stub,
// y ningún archivo que sobrescriba uno existente.
const fs = require('fs')
const path = require('path')

const ALLOWED_PACKAGES = [
  'axios',
  'bootstrap-vue',
  'lodash',
  'moment',
  'qs',
  'vue',
  'vue-i18n',
  'vuelidate',
  'vuex'
]
const ALLOWED_FRONT_FILES = ['@/http', '@/core/components', '@/core/mixins']
const ALLOWED_FRONT_FILE_PATHS = ['@/core/components/CustomModal.vue']

const IMPORT_PATTERNS = [
  /^[ \t]*(?:import|export)\s[^'";]*?\bfrom\s*['"]([^'"]+)['"]/gm,
  /^[ \t]*import\s*['"]([^'"]+)['"]/gm,
  /\b(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)/g
]

function listFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.')) return []
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? listFiles(full) : [full]
  })
}

function resolves(base) {
  return ['', '.js', '.vue', '/index.js'].some(ext => {
    const file = base + ext
    return fs.existsSync(file) && fs.statSync(file).isFile()
  })
}

function packageName(specifier) {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

function importError(specifier, file, srcDir) {
  if (specifier.startsWith('.')) {
    const target = path.resolve(path.dirname(file), specifier)
    if (path.relative(srcDir, target).startsWith('..')) return 'sale de portable/src'
    return resolves(target) ? null : 'no existe'
  }
  if (specifier.startsWith('@/')) {
    if (ALLOWED_FRONT_FILES.includes(specifier)) return null
    if (ALLOWED_FRONT_FILE_PATHS.includes(specifier)) return null
    return resolves(path.join(srcDir, specifier.slice(2))) ? null : 'no es portable ni tiene stub'
  }
  return ALLOWED_PACKAGES.includes(packageName(specifier)) ? null : 'el front no tiene ese paquete'
}

/** @returns {string[]} problemas encontrados (vacío = se puede copiar) */
function checkPortable({ srcDir, frontSrcDir }) {
  return listFiles(srcDir).flatMap(file => {
    const relative = path.relative(srcDir, file)
    const code = fs.readFileSync(file, 'utf8')
    const errors = IMPORT_PATTERNS.flatMap(pattern => [...code.matchAll(pattern)])
      .map(match => [match[1], importError(match[1], file, srcDir)])
      .filter(([, reason]) => reason)
      .map(([specifier, reason]) => `${relative}: import '${specifier}' ${reason}`)
    if (frontSrcDir && fs.existsSync(path.join(frontSrcDir, relative))) {
      errors.push(`${relative}: sobrescribiría un archivo existente del front`)
    }
    return errors
  })
}

module.exports = { checkPortable, IMPORT_PATTERNS, listFiles }

if (require.main === module) {
  const root = path.resolve(__dirname, '..')
  const srcDir = path.join(root, 'portable/src')
  const front = path.resolve(root, process.env.FRONT_DIR || '../ja-smc-front-end', 'src')
  const frontSrcDir = fs.existsSync(front) ? front : null
  if (!frontSrcDir) console.warn('Aviso: no se encontró el front; no se revisan sobrescrituras.')
  const errors = checkPortable({ srcDir, frontSrcDir })
  errors.forEach(error => console.error(error))
  console.log(`${listFiles(srcDir).length} archivos portables, ${errors.length} problemas`)
  process.exitCode = errors.length ? 1 : 0
}
