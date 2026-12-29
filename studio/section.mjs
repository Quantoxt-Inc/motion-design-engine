// The routes a studio section shares (Images in pge/, 3D in 3d/): its briefs, its jobs and their agent terminals.
//   GET  <api>/template                  the brief template
//   GET|POST <api>/briefs                saved briefs; { slug, md, overwrite? } saves one (409 if it exists)
//   GET  <api>/briefs/:slug              one brief's markdown
//   GET|POST <api>/briefs/:slug/refs, GET|PUT|DELETE …/refs/:name   design references (studio/refs.mjs)
//   GET|POST <api>/jobs                  every job; { slug } scaffolds one from its brief (409 if it exists)
//   GET  <api>/jobs/:slug                one job
//   GET|POST <api>/jobs/:slug/revisions, DELETE …/:id, GET|PUT …/content   notes and content.json (studio/edits.mjs)
//   POST|GET|DELETE <api>/jobs/:slug/terminal, GET …/terminal/history, …/terminal/log
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { refsRoute } from './refs.mjs';
import { editsRoute } from './edits.mjs';
import { filmTranscript } from './transcript.mjs';

// ctx:     { root, send, readBody, sameOrigin, validSlug, terminals, ptyError, plainLog } from studio.mjs
// section: { api, template, BRIEFS, JOBS, kind, refs, briefs, jobs, job, scaffold, limits }
//          extra(req, res, { slug, sub, json, bad }): the section's own job routes; false = not one of them
export async function sectionApi(req, res, path, ctx, section) {
  const { root, send, readBody, sameOrigin, validSlug, terminals, ptyError, plainLog } = ctx;
  const { BRIEFS, JOBS, refs } = section, at = path.slice(section.api.length);
  const json = async () => { try { return JSON.parse((await readBody(req)) || '{}'); } catch (e) { return e.message === 'too large' ? 413 : 400; } };
  const bad = (code) => send(res, code, { error: code === 413 ? 'Over 256 KB.' : 'Request body must be JSON.' });
  if ((req.method === 'POST' || req.method === 'DELETE') && req.headers.origin && !sameOrigin(req.headers.origin))
    return send(res, 403, { error: 'Cross-origin request refused.' });

  if (at === '/template' && req.method === 'GET') return send(res, 200, await readFile(join(root, section.template), 'utf8'), 'text/markdown; charset=utf-8');
  if (at === '/briefs' && req.method === 'GET') return send(res, 200, await section.briefs(root));
  if (at === '/jobs' && req.method === 'GET') return send(res, 200, await section.jobs(root));

  if (at === '/briefs' && req.method === 'POST') {
    const body = await json(); if (typeof body === 'number') return bad(body);
    const { slug, md, overwrite } = body ?? {};
    if (!validSlug(slug)) return send(res, 400, { error: 'Name the job (letters, numbers and dashes) before saving.' });
    if (typeof md !== 'string' || !md.trim()) return send(res, 400, { error: 'The brief is empty.' });
    const file = join(root, BRIEFS, `${slug}.md`);
    if (existsSync(file) && overwrite !== true) return send(res, 409, { error: `${BRIEFS}/${slug}.md already exists.`, path: `${BRIEFS}/${slug}.md` });
    await mkdir(join(root, BRIEFS), { recursive: true });
    await writeFile(file, md.endsWith('\n') ? md : md + '\n', 'utf8');
    console.log(`saved ${BRIEFS}/${slug}.md`);
    return send(res, 200, { path: `${BRIEFS}/${slug}.md` });
  }
  if (at === '/jobs' && req.method === 'POST') {
    const body = await json(); if (typeof body === 'number') return bad(body);
    if (!validSlug(body?.slug)) return send(res, 400, { error: 'Invalid name.' });
    const r = await section.scaffold(root, body.slug);
    if (r.status === 201) console.log(`scaffolded ${r.path}`);
    return send(res, r.status, r);
  }

  const m = at.match(/^\/(briefs|jobs)\/([^/]+)(?:\/(.+))?$/);
  if (!m) return send(res, 404, { error: 'Unknown endpoint.' });
  let slug;
  try { slug = decodeURIComponent(m[2]); } catch { return send(res, 400, { error: 'Invalid name.' }); }
  if (!validSlug(slug)) return send(res, 400, { error: 'Invalid name.' });
  const sub = m[3] ?? '';

  if (m[1] === 'briefs') {
    if (await refsRoute(req, res, { refs, root, slug, sub, send, readBody, sameOrigin, label: BRIEFS }) !== false) return;
    if (sub || req.method !== 'GET') return send(res, 404, { error: 'Unknown endpoint.' });
    const file = join(root, BRIEFS, `${slug}.md`);
    return existsSync(file) ? send(res, 200, await readFile(file, 'utf8'), 'text/markdown; charset=utf-8') : send(res, 404, { error: `${BRIEFS}/${slug}.md doesn't exist.` });
  }

  if (!sub && req.method === 'GET') {
    const j = await section.job(root, slug);
    return j ? send(res, 200, j) : send(res, 404, { error: `${JOBS}/${slug}/ doesn't exist yet.` });
  }
  if (await section.extra(req, res, { slug, sub, json, bad }) !== false) return;
  if (await editsRoute(req, res, { dir: join(root, JOBS, slug), sub, send, readBody, sameOrigin, info: { kind: section.kind, rel: `${JOBS}/${slug}` },
    limits: () => section.limits(root, slug) }) !== false) return;

  const history = () => terminals?.history(slug) ?? [];
  if (sub === 'terminal/history' && req.method === 'GET') return send(res, 200, { history: history() });
  if (sub === 'terminal/log' && req.method === 'GET') {
    const file = join(root, JOBS, slug, 'out', 'terminal.log');
    const h = history();
    if (!h.length && !existsSync(file)) return send(res, 404, { error: 'No transcript yet.' });
    return send(res, 200, filmTranscript({ root, history: h, plainLog: () => (existsSync(file) ? plainLog(readFileSync(file, 'utf8')) : '') }), 'text/plain; charset=utf-8');
  }
  if (sub === 'terminal') {
    if (!terminals) return send(res, 503, { error: ptyError });
    if (req.method === 'GET') { const r = terminals.get(slug); return send(res, r.status, r); }
    if (req.method === 'DELETE') { const r = terminals.kill(slug); if (r.status === 200) console.log(`killed agent for ${JOBS}/${slug}/`); return send(res, r.status, r); }
    if (req.method === 'POST') {
      if (!sameOrigin(req.headers.origin)) return send(res, 403, { error: 'Cross-origin request refused.' });
      const body = await json(); if (typeof body === 'number') return bad(body);
      const r = terminals.start(slug, body ?? {});
      if (r.status === 201) console.log(`started agent for ${JOBS}/${slug}/: ${r.session.command}`);
      return send(res, r.status, r);
    }
  }
  return send(res, 404, { error: 'Unknown endpoint.' });
}
