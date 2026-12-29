// The live preview of a 3D job. Each job gets a small server on its own port: a different origin from the studio, so an
// object's code can never call the studio's API. It serves the job page, Three.js and the job's own files, nothing else.
import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream' }

/** The file behind a preview URL, or null when it is not part of the preview. Pure. */
export function liveFile(root, dir, path) {
  if (path.includes('..') || path.includes('\\') || path.includes('\0') || !Object.hasOwn(TYPES, extname(path))) return null
  if (path === '/3d/lib/page.html' || /^\/3d\/lib\/[\w-]+\.(js|json)$/.test(path)) return join(root, path)
  if (/^\/3d\/node_modules\/three\/(build|examples\/jsm)\//.test(path)) return join(root, path)
  if (/^\/(job|content)\.json$/.test(path)) return join(dir, path)
  if (path.startsWith('/assets/') && !path.startsWith('/assets/refs/')) return join(dir, path)
  // object.js may be split into files of its own, but docs/ and out/ stay private.
  if (/\.(js|mjs)$/.test(path) && !/^\/(docs|out|assets|3d)\//.test(path)) return join(dir, path)
  return null
}

// studio: the origins that may show the preview in a frame. host: the address to listen on; allows(req): who may see it.
export function createLive({ root, studio = [], host = '127.0.0.1', allows = () => true }) {
  const running = new Map()
  const start = (dir) => new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      const no = (code) => res.writeHead(code).end()
      if (req.headers.host !== `${host}:${server.address().port}`) return no(421)
      if (!allows(req)) return no(401)
      if (req.method !== 'GET') return no(405)
      try {
        const file = liveFile(root, dir, decodeURIComponent(new URL(req.url, 'http://x').pathname))
        if (!file) return no(404)
        res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache', 'content-security-policy': `frame-ancestors ${studio.join(' ')}` }).end(await readFile(file))
      } catch { if (!res.headersSent) no(404) }
    })
    server.on('error', reject)
    server.listen(0, host, () => { server.unref(); resolve(`http://${host}:${server.address().port}/3d/lib/page.html`) })
  })
  /** The preview's address, started on first use. */
  return async (dir) => {
    if (!existsSync(join(dir, 'object.js'))) return null
    if (!running.has(dir)) running.set(dir, start(dir).catch((e) => { running.delete(dir); throw e }))
    return running.get(dir)
  }
}
