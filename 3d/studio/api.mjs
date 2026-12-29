// Studio routes for 3D jobs (the "3D" section). Briefs, jobs, notes and terminals are the shared ones in studio/section.mjs,
// under /api/3d/. On top of those:
//   POST /api/3d/jobs/:slug/look     { look, stamp } → the human's pick (stamp: the stills they saw)
//   DELETE /api/3d/jobs/:slug/look   take it back
//   GET  /api/3d/jobs/:slug/live     { url } of the live preview, on its own port (live.mjs)
//   GET  /3d-media/:slug/<looks/…|delivery/…>[?thumb=1|?download=1], /3d-media/:slug/delivery.zip[?part=images|video|interactive]
import { readFile, mkdir } from 'node:fs/promises'
import { existsSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { execFile } from 'node:child_process'
import { BRIEFS, JOBS, briefs, jobs, job, scaffold, refs, pickLook, unpickLook, mediaPath, deliveryFiles } from './jobs.mjs'
import { sectionApi } from '../../studio/section.mjs'
import { sendFile } from '../../studio/send-file.mjs'
import { zip } from '../../pge/lib/zip.mjs'

const section = { api: '/api/3d', template: '3d/brief-template.md', kind: 'object', BRIEFS, JOBS, refs, briefs, jobs, job, scaffold, limits: async () => ({ parts: true }) }

export const threeApi = (req, res, path, ctx) => sectionApi(req, res, path, ctx, { ...section, extra: async (_req, _res, { slug, sub, json, bad }) => {
  const { root, send, live } = ctx
  if (sub === 'look' && req.method === 'POST') {
    const body = await json(); if (typeof body === 'number') return bad(body)
    const r = await pickLook(root, slug, body?.look, body?.stamp)
    if (r.status === 200) console.log(`picked ${body.look} for ${JOBS}/${slug}/`)
    return send(res, r.status, r)
  }
  if (sub === 'look' && req.method === 'DELETE') { const r = await unpickLook(root, slug); return send(res, r.status, r) }
  if (sub === 'live' && req.method === 'GET') {
    const url = await live(join(root, JOBS, slug))
    return url ? send(res, 200, { url }) : send(res, 404, { error: 'This job has no object yet.' })
  }
  return false
} })

// A small copy that keeps the transparent background, made once and kept in .thumbs/ beside the picture.
const making = new Map()
function thumbOf(file) {
  const st = statSync(file), dir = join(dirname(file), '.thumbs'), out = join(dir, `${basename(file, '.png')}-${st.size}-${Math.round(st.mtimeMs)}.webp`)
  if (existsSync(out)) return Promise.resolve(out)
  if (!making.has(out)) making.set(out, mkdir(dir, { recursive: true }).then(() => new Promise((ok) =>
    execFile('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', "scale='min(480,iw)':-2:flags=lanczos", '-c:v', 'libwebp', '-quality', '88', out], (err) => ok(err ? null : out)))).finally(() => making.delete(out)))
  return making.get(out)
}

export async function threeMedia(req, res, path, { root, send, validSlug }) {
  const none = () => send(res, 404, 'Not found', 'text/plain')
  const m = path.match(/^\/3d-media\/([^/]+)\/(.+)$/)
  let slug = null, rel = null
  try { slug = m && decodeURIComponent(m[1]); rel = m && decodeURIComponent(m[2]) } catch {}
  if (!validSlug(slug) || !['GET', 'HEAD'].includes(req.method)) return none()
  const q = new URL(req.url, 'http://x').searchParams
  if (rel === 'delivery.zip') {
    const part = q.get('part')
    if (part && !['images', 'video', 'interactive'].includes(part)) return none()
    const files = await deliveryFiles(root, slug, part)
    if (!files.length) return none()
    const body = zip(await Promise.all(files.map(async (f) => ({ name: f.name, data: await readFile(f.file), mtime: statSync(f.file).mtime }))))
    return res.writeHead(200, { 'content-type': 'application/zip', 'content-length': body.length, 'cache-control': 'no-store',
      'content-disposition': `attachment; filename="${slug}${part ? `-${part}` : ''}.zip"` }).end(req.method === 'HEAD' ? undefined : body)
  }
  const file = mediaPath(root, slug, rel)
  if (!file) return none()
  const small = q.has('thumb') && file.endsWith('.png') ? await thumbOf(file) : null
  return sendFile(req, res, small ?? file, { cache: q.has('v') ? 'max-age=86400' : 'no-cache', download: q.has('download') ? basename(file) : null })
}
