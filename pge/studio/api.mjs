// Studio routes for image jobs (the "Images" section). Mounted by studio.mjs under /api/pge/ and /pge-media/;
// the briefs, jobs, notes and terminal routes are shared with 3D (studio/section.mjs), with a terminal manager whose jobs live in pge/jobs/.
//
//   GET  /api/pge/template               pge/brief-template.md
//   GET  /api/pge/briefs                 saved image briefs (+ the job's progress)
//   GET  /api/pge/briefs/:slug           one brief's markdown
//   GET|POST /api/pge/briefs/:slug/refs  design references (POST: raw bytes, ?name=); GET|PUT { note }|DELETE …/refs/:name
//   POST /api/pge/briefs                 { slug, md, overwrite? } → pge/briefs/<slug>.md (409 if it exists)
//   GET  /api/pge/jobs                   every job: progress, cover image, final count
//   POST /api/pge/jobs                   { slug } → scaffold pge/jobs/<slug>/ from pge/_template (409 if it exists)
//   GET  /api/pge/jobs/:slug             gates + rendered images
//   GET  /api/pge/jobs/:slug/plan        story plan text + sha256 + approval
//   POST /api/pge/jobs/:slug/plan/approve|revoke
//   GET|POST /api/pge/jobs/:slug/revisions, DELETE …/revisions/:id, GET|PUT …/content  revision notes and content.json (studio/edits.mjs)
//   POST|GET|DELETE /api/pge/jobs/:slug/terminal, GET …/terminal/history, …/terminal/log, WS …/terminal/ws
//   GET  /pge-media/:slug/<path under out/>.png[?thumb=1], /pge-media/:slug/finals.zip[?format=]
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync, createReadStream, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { execFile } from 'node:child_process';
import { BRIEFS, JOBS, briefs, jobs, gates, images, scaffold, planFile, approvePlan, revokePlan, mediaPath, finalFiles, refs } from './jobs.mjs';
import { sectionApi } from '../../studio/section.mjs';
import { zip } from '../lib/zip.mjs';

const section = {
  api: '/api/pge', template: 'pge/brief-template.md', kind: 'image', BRIEFS, JOBS, refs, briefs, jobs, scaffold,
  job: async (root, slug) => { const g = await gates(root, slug); return g && { ...g, images: await images(root, slug) }; },
  limits: async (root, slug) => {
    const im = await images(root, slug);
    return { panels: im.byFormat[0]?.files.length || new Set(im.draft.map((d) => d.split('/').pop())).size };
  },
};
// ctx: { root, send, readBody, sameOrigin, validSlug, terminals, ptyError, plainLog }
export const pgeApi = (req, res, path, ctx) => sectionApi(req, res, path, ctx, { ...section, extra: async (_req, _res, { slug, sub, json, bad }) => {
  const { root, send } = ctx;
  if (sub === 'plan' && req.method === 'GET') { const r = await planFile(root, slug); return send(res, r.status, r); }
  if ((sub === 'plan/approve' || sub === 'plan/revoke') && req.method === 'POST') {
    const body = await json(); if (typeof body === 'number') return bad(body);
    const r = sub === 'plan/approve' ? await approvePlan(root, slug, body.sha256) : await revokePlan(root, slug);
    if (r.status === 200) console.log(`${sub === 'plan/approve' ? 'approved' : 'revoked'} story plan for ${JOBS}/${slug}/`);
    return send(res, r.status, r);
  }
  return false;
} });

// A 600px JPEG of a rendered PNG, made once and kept in .thumbs/ beside it (the file's size and time in its name, so a new render gets a new one).
const making = new Map();
function thumbOf(file) {
  const st = statSync(file), dir = join(dirname(file), '.thumbs'), out = join(dir, `${basename(file, '.png')}-${st.size}-${Math.round(st.mtimeMs)}.jpg`);
  if (existsSync(out)) return Promise.resolve(out);
  if (!making.has(out)) making.set(out, mkdir(dir, { recursive: true }).then(() => new Promise((ok) =>
    execFile('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', 'scale=600:-2:flags=lanczos', '-q:v', '3', out], (err) => ok(err ? null : out)))).finally(() => making.delete(out)));
  return making.get(out);
}

// GET /pge-media/:slug/<path>.png → a rendered image (?download=1 to save it, ?thumb=1 for a small copy; ?v= means it's safe to cache).
// GET /pge-media/:slug/finals.zip[?format=<name>] → every final PNG (or one format's) in one zip.
export async function pgeMedia(req, res, path, { root, send, validSlug }) {
  const z = path.match(/^\/pge-media\/([^/]+)\/finals\.zip$/);
  if (z) {
    let slug = null; try { slug = decodeURIComponent(z[1]); } catch {}
    if (!validSlug(slug) || req.method !== 'GET') return send(res, 404, 'Not found', 'text/plain');
    const format = new URL(req.url, 'http://x').searchParams.get('format');
    if (format && !/^[a-z0-9-]+$/i.test(format)) return send(res, 400, 'Bad format', 'text/plain');
    const files = await finalFiles(root, slug, format);
    if (!files.length) return send(res, 404, 'No final images yet', 'text/plain');
    const body = zip(await Promise.all(files.map(async (f) => ({ name: f.name, data: await readFile(f.file), mtime: statSync(f.file).mtime }))));
    res.writeHead(200, { 'content-type': 'application/zip', 'content-length': body.length, 'cache-control': 'no-store',
      'content-disposition': `attachment; filename="${slug}${format ? `-${format}` : ''}.zip"` });
    return res.end(body);
  }
  const m = path.match(/^\/pge-media\/([^/]+)\/(.+)$/);
  let slug = null, rel = null;
  try { slug = m && decodeURIComponent(m[1]); rel = m && decodeURIComponent(m[2]); } catch {}
  const file = slug && validSlug(slug) ? mediaPath(root, slug, rel) : null;
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) return send(res, 404, 'Not found', 'text/plain');
  const q = new URL(req.url, 'http://x').searchParams, cache = q.has('v') ? 'max-age=86400' : 'no-cache';
  if (q.has('thumb')) {
    const small = await thumbOf(file);
    if (small) {
      res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': statSync(small).size, 'cache-control': cache });
      if (req.method === 'HEAD') return res.end();
      return createReadStream(small).on('error', () => res.destroy()).pipe(res);
    }
  }
  const headers = { 'content-type': 'image/png', 'content-length': statSync(file).size, 'cache-control': cache };
  if (q.has('download')) headers['content-disposition'] = `attachment; filename="${rel.split('/').pop()}"`;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
}
