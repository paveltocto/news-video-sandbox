// Servidor estático para E2E. Hace de "CDN" de videos con los headers del documento:
// Content-Type, Cache-Control immutable, Accept-Ranges, ETag y CORS.
// Uso: node e2e/server.mjs [puerto]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.argv[2] || 4173)
const routes = {
  '/pages/': path.join(root, 'e2e/pages'),
  '/dist/': path.join(root, 'e2e/.dist'),
  '/media/': path.join(root, 'test/fixtures/media')
}
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mp4': 'video/mp4', '.mov': 'video/quicktime' }

// Respuesta de POST /api/media/videos (forma de uploadResponse del contrato). Estado 200: `http` rechaza otro.
function handleUpload (req, res) {
  let size = 0
  req.on('data', chunk => { size += chunk.length })
  req.on('end', () => {
    const body = JSON.stringify({
      mediaId: 'media-e2e-0001',
      url: '/media/valid-h264-aac-720p-10s.mp4',
      sizeBytes: size,
      durationMs: 10000,
      width: 1280,
      height: 720,
      hasAudio: true
    })
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' })
    res.end(body)
  })
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`)
  if (req.method === 'POST' && url.pathname === '/api/media/videos') { handleUpload(req, res); return }
  const prefix = Object.keys(routes).find(p => url.pathname.startsWith(p))
  if (!prefix) { res.writeHead(404).end(); return }
  const file = path.join(routes[prefix], decodeURIComponent(url.pathname.slice(prefix.length)))
  if (!file.startsWith(routes[prefix]) || !fs.existsSync(file)) { res.writeHead(404).end(); return }
  const stat = fs.statSync(file)
  const headers = {
    'Content-Type': types[path.extname(file)] || 'application/octet-stream',
    'Access-Control-Allow-Origin': '*'
  }
  if (prefix === '/media/') {
    Object.assign(headers, {
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Accept-Ranges': 'bytes',
      ETag: `"${crypto.createHash('md5').update(file + stat.mtimeMs).digest('hex')}"`
    })
  } else {
    headers['Cache-Control'] = 'no-store'
  }
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range)
  if (range) {
    const start = range[1] ? Number(range[1]) : 0
    const end = range[2] ? Number(range[2]) : stat.size - 1
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 })
    fs.createReadStream(file, { start, end }).pipe(res)
    return
  }
  res.writeHead(200, { ...headers, 'Content-Length': stat.size })
  fs.createReadStream(file).pipe(res)
}).listen(port, () => console.log(`e2e server on http://localhost:${port}`))
