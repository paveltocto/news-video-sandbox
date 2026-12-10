// Copia al front solo los archivos de las funciones pedidas (portable/features.json).
//   node scripts/copy-to-front.js upload library            muestra lo que haría
//   node scripts/copy-to-front.js upload library --apply    copia
//   --front=<carpeta del repo>   (por defecto ../ja-smc-front-end o la variable FRONT_DIR)
// Nunca sobrescribe un archivo distinto y no aplica parches: solo indica cuál aplicar.
const fs = require('fs')
const path = require('path')
const { IMPORT_PATTERNS } = require('./check-portable')

const root = path.resolve(__dirname, '..')
const portable = path.join(root, 'portable')
const srcDir = path.join(portable, 'src')

const readJson = file => JSON.parse(fs.readFileSync(path.join(portable, file), 'utf8'))

const resolveFile = base =>
  ['', '.js', '.vue', '/index.js']
    .map(ext => base + ext)
    .find(file => fs.existsSync(file) && fs.statSync(file).isFile())

/** Archivo portable que importa `specifier`, o null si es un paquete o un archivo del front. */
function dependency(specifier, file) {
  if (specifier.startsWith('.')) return resolveFile(path.resolve(path.dirname(file), specifier))
  if (specifier.startsWith('@/')) return resolveFile(path.join(srcDir, specifier.slice(2)))
  return null
}

/** Las entradas de cada función y todo lo que importan, siguiendo los imports. */
function filesFor(names, features = readJson('features.json')) {
  const unknown = names.filter(name => !features[name])
  if (unknown.length) throw new Error(`Función desconocida: ${unknown.join(', ')}`)
  const pending = names.flatMap(name => features[name].entries.map(e => path.join(srcDir, e)))
  const found = new Set()
  while (pending.length) {
    const file = pending.pop()
    if (found.has(file)) continue
    found.add(file)
    const code = fs.readFileSync(file, 'utf8')
    IMPORT_PATTERNS.flatMap(pattern => [...code.matchAll(pattern)])
      .map(match => dependency(match[1], file))
      .filter(Boolean)
      .forEach(next => pending.push(next))
  }
  return [...found].map(file => path.relative(srcDir, file)).sort()
}

/** Claves de traducción que nombran esos archivos. */
function i18nFor(files) {
  const code = files.map(file => fs.readFileSync(path.join(srcDir, file), 'utf8')).join('\n')
  const keys = Object.entries(readJson('i18n/news-video.json'))
  return Object.fromEntries(keys.filter(([key]) => code.includes(`'${key}'`)))
}

function plan(names, frontDir) {
  const features = readJson('features.json')
  const files = filesFor(names, features).map(file => {
    const target = path.join(frontDir, 'src', file)
    if (!fs.existsSync(target)) return { file, target, status: 'nuevo' }
    const same = fs.readFileSync(target).equals(fs.readFileSync(path.join(srcDir, file)))
    return { file, target, status: same ? 'igual' : 'distinto' }
  })
  const patches = names
    .map(name => features[name].patch)
    .filter(Boolean)
    .map(patch => path.join(portable, 'patches', patch))
  return { files, patches, i18n: i18nFor(files.map(f => f.file)) }
}

function apply(files) {
  const different = files.filter(f => f.status === 'distinto')
  if (different.length) {
    throw new Error(
      `No se copió nada: ya existen y son distintos:\n${different.map(f => f.target).join('\n')}`
    )
  }
  files
    .filter(f => f.status === 'nuevo')
    .forEach(({ file, target }) => {
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(path.join(srcDir, file), target)
    })
}

function main(argv) {
  const features = readJson('features.json')
  const flags = argv.filter(arg => arg.startsWith('--'))
  const requested = argv.filter(arg => !arg.startsWith('--'))
  if (!requested.length) {
    console.log('Uso: node scripts/copy-to-front.js <función…|all> [--apply] [--front=<repo>]\n')
    Object.entries(features).forEach(([name, f]) => console.log(`  ${name}: ${f.description}`))
    return
  }
  const names = requested.includes('all') ? Object.keys(features) : requested
  const option = flags.find(flag => flag.startsWith('--front='))
  const frontDir = path.resolve(
    root,
    option ? option.slice('--front='.length) : process.env.FRONT_DIR || '../ja-smc-front-end'
  )
  if (!fs.existsSync(path.join(frontDir, 'src'))) throw new Error(`No existe ${frontDir}/src`)

  const { files, patches, i18n } = plan(names, frontDir)
  console.log(`Destino: ${frontDir}\n`)
  files.forEach(f => console.log(`  ${f.status.padEnd(8)} src/${f.file}`))
  if (flags.includes('--apply')) {
    apply(files)
    console.log('\nArchivos copiados.')
  } else {
    console.log('\nNo se copió nada (agrega --apply).')
  }
  if (patches.length) {
    console.log('\nEdiciones en archivos existentes (desde el repo del front):')
    patches.forEach(patch => console.log(`  git apply --3way ${patch}`))
  }
  if (Object.keys(i18n).length) {
    console.log('\nClaves para el servicio de traducciones:')
    console.log(JSON.stringify(i18n, null, 2))
  }
}

module.exports = { filesFor, i18nFor, plan, apply }

if (require.main === module) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
