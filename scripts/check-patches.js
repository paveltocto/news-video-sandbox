// ¿Los parches de portable/patches todavía se aplican al front? Solo lee (`git apply --check`).
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const front = path.resolve(root, process.env.FRONT_DIR || '../ja-smc-front-end')
const dir = path.join(root, 'portable/patches')

const applies = (patch, ...flags) => {
  try {
    execFileSync('git', ['apply', '--check', ...flags, patch], { cwd: front, stdio: 'pipe' })
    return true
  } catch (e) {
    return false
  }
}

if (!fs.existsSync(path.join(front, '.git'))) {
  console.warn('Aviso: no se encontró el repo del front; no se revisan los parches.')
} else {
  fs.readdirSync(dir)
    .filter(file => file.endsWith('.patch'))
    .forEach(file => {
      const patch = path.join(dir, file)
      if (applies(patch)) return console.log(`${file}: se aplica`)
      if (applies(patch, '--reverse')) return console.log(`${file}: ya aplicado`)
      console.error(`${file}: NO se aplica, el front cambió`)
      process.exitCode = 1
    })
}
