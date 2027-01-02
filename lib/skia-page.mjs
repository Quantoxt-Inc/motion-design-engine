// Opens a film without a browser: runs its index.html script in Node and draws on a Skia canvas (@napi-rs/canvas),
// the same drawing library Chromium uses. Only what a canvas film needs exists here; anything else throws, and
// render-parallel.mjs goes back to Chromium. Runs in its own process (lib/skia-worker.mjs), never in a tool's.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DOMMatrix, DOMPoint, DOMRect, GlobalFonts, Image as SkiaImage, ImageData, Path2D, createCanvas, setTextRenderer } from '@napi-rs/canvas';
import { limitFont } from './font-range.mjs';
import { trueText } from './true-text.mjs';

const SITE = 'http://film.local';   // a name for the film's own files, never looked up
const TYPES = { '.json': 'application/json', '.svg': 'image/svg+xml' };

export async function openFilm(dir, engine, { w, h }) {
  setTextRenderer('system');   // as Chromium draws text on this system
  trueText(Object.getPrototypeOf(createCanvas(1, 1).getContext('2d')));
  // The film's own files first, then the engine's, as lib/serve.mjs does.
  const find = (url) => {
    const u = new URL(url, SITE + '/');
    if (u.origin !== SITE) throw new Error(`the film asks for ${u.origin}: only its own files are here`);
    const path = normalize(decodeURIComponent(u.pathname));
    const file = [dir, engine].map((d) => join(d, path)).find(existsSync);
    if (!file) throw new Error(`no such file: ${path}`);
    return file;
  };

  class Image extends SkiaImage {
    #url = '';
    get src() { return this.#url; }
    set src(url) { this.#url = String(url); super.src = /^data:/.test(this.#url) ? Buffer.from(this.#url.split(',')[1], /;base64,/.test(this.#url) ? 'base64' : 'utf8') : readFileSync(find(this.#url)); }
  }
  const canvas = (cw = 300, ch = 150) => createCanvas(cw, ch);
  const film = canvas(w, h);
  const unknown = (what) => { throw new Error(`the page uses ${what}`); };

  // ---- fonts: every @font-face, by family, weight and style ----
  const html = readFileSync(find('/index.html'), 'utf8');
  const addFont = (family, url, d = {}, range) => {
    let file = readFileSync(find(url));
    if (range) file = limitFont(file, range);
    if (!file) throw new Error(`the unicode-range of ${family} needs a .ttf or .otf file`);
    const key = GlobalFonts.register(file, family, d);
    if (!key) throw new Error(`Skia can't read the font ${url}`);
  };
  const faces = [...html.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => (k) => body.match(new RegExp(`(?:^|[;\\s])${k}\\s*:\\s*([^;]+)`))?.[1].trim());
  // Skia asks the newest face of a family first and the older ones for what it lacks, so a font split by alphabet works
  // when its basic Latin file comes last. Any other limited font is cut down to its range (lib/font-range.mjs).
  const latin = (get) => /^U\+0{1,4}(-|$|\s|,)/i.test(get('unicode-range') ?? 'U+0');
  const split = (get) => faces.some((f) => latin(f) && f('font-family') === get('font-family'));
  for (const get of [...faces.filter((f) => !latin(f)), ...faces.filter(latin)]) {
    const url = get('src')?.match(/url\(\s*['"]?([^'")]+)/)?.[1];
    if (!url) throw new Error('a @font-face without a file');
    addFont(get('font-family').replace(/['"]/g, ''), url, { weight: get('font-weight'), style: get('font-style'), stretch: get('font-stretch') }, split(get) ? null : get('unicode-range'));
  }
  class FontFace {
    constructor(family, src, d = {}) { this.family = family; this.src = src; this.d = d; }
    async load() { return this; }
  }

  const document = {
    getElementById: (id) => (id === 'c' ? film : null),
    querySelector: (s) => (s === '#c' || s === 'canvas' ? film : unknown(`querySelector('${s}')`)),
    createElement: (tag) => (tag === 'canvas' ? canvas() : tag === 'img' ? new Image() : unknown(`<${tag}>`)),
    addEventListener() {},
    documentElement: { style: {} },
    fonts: {
      ready: Promise.resolve(), load: async () => [], check: () => true,
      add(f) { const url = String(f.src).match(/url\(\s*['"]?([^'")]+)/)?.[1]; if (!url) unknown('a font from memory'); addFont(f.family, url, { weight: f.d.weight, style: f.d.style, stretch: f.d.stretch }, f.d.unicodeRange); },
    },
  };
  const fetchFile = async (url) => {
    let file;
    try { file = find(url); } catch (e) { if (/no such file/.test(e.message)) return new Response(null, { status: 404 }); throw e; }
    return new Response(readFileSync(file), { headers: { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' } });
  };
  const define = (o) => { for (const [k, value] of Object.entries(o)) Object.defineProperty(globalThis, k, { value, writable: true, configurable: true }); };
  define({
    window: globalThis, self: globalThis, document, Image, FontFace, Path2D, DOMMatrix, DOMPoint, DOMRect, ImageData,
    fetch: fetchFile, location: new URL(`${SITE}/?w=${w}&h=${h}`), devicePixelRatio: 1, innerWidth: w, innerHeight: h,
    // Chromium under Playwright says so, and films read it to stay still until they are asked for a frame.
    navigator: { webdriver: true, userAgent: 'motion-engine-skia' },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, addEventListener() {}, removeEventListener() {},
    process: undefined, global: undefined,   // a film gets no way into Node
    OffscreenCanvas: class { constructor(cw, ch) { return canvas(cw, ch); } },
  });

  // ---- the page's scripts, with its imports found in the film or the engine ----
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1 || !/type=["']module["']/.test(scripts[0][1]) || /\bsrc=/.test(scripts[0][1])) throw new Error('the page is not one module script');
  const main = `${SITE}/index.html.js`, code = scripts[0][2];
  registerHooks({
    resolve(spec, ctx, next) {
      if (!ctx.parentURL?.startsWith(SITE) && spec !== main) return next(spec, ctx);
      if (!/^(\.|\/|http)/.test(spec)) throw new Error(`the film imports ${spec}`);   // no Node modules for a film
      return { url: new URL(spec, ctx.parentURL?.startsWith(SITE) ? ctx.parentURL : undefined).href, format: 'module', shortCircuit: true };
    },
    load(url, ctx, next) {
      if (!url.startsWith(SITE)) return next(url, ctx);
      return { format: 'module', source: url === main ? code : readFileSync(find(url), 'utf8'), shortCircuit: true };
    },
  });
  await import(main);
  if (typeof globalThis.seek !== 'function') throw new Error('no window.seek');
  await globalThis.ready;
  if (film.width !== w || film.height !== h) throw new Error(`the canvas is ${film.width}x${film.height}, not ${w}x${h}`);
  return { canvas: film, seek: globalThis.seek };
}
