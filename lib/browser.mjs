// Which Chromium a tool starts. A film with real 3D (WebGL) gets the computer's graphics card: the same film rendered
// ~11x faster than in software (docs/blood-test.md). Flat films keep the software browser, which is faster for them
// and paints the same pixels on every computer. No usable card: software, as before.
//   film.json "gpu": true | false   decides for a film
//   --gpu on | off                  decides for one run ("on" fails when there is no card)
// A graphics card repeats its own pixels exactly, but they differ slightly from software ones, so every browser of one
// render must come from the same pickBrowser call.
import { chromium } from 'playwright';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { trueText } from './true-text.mjs';

const USES_3D = /\bcreateDevice\b|three\.module|from\s*['"]three\b|['"]webgl2?['"]/;
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
// Full Chromium: Playwright's default headless shell has no graphics card support.
// Only the 3D goes on the card. Left alone, Chromium also draws the film's 2D canvas there and moves it back to software
// after a few pixel reads, so the same frame came out different depending on which frames were painted before it.
const CARD = { channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas',
  ...(process.platform === 'linux' ? ['--use-angle=vulkan', '--enable-features=Vulkan'] : [])] };

// Does the film's own code draw with WebGL? Reads index.html and every script outside out/ and docs/.
export function uses3d(dir) {
  const scan = (d) => readdirSync(d, { withFileTypes: true }).some((e) => {
    if (e.isDirectory()) return !['out', 'docs', 'node_modules'].includes(e.name) && scan(join(d, e.name));
    return /\.(html|m?js)$/.test(e.name) && USES_3D.test(readFileSync(join(d, e.name), 'utf8'));
  });
  return existsSync(dir) && scan(dir);
}

// 'on' | 'off' | 'auto' (the card if there is one). The flag beats film.json, which beats the film's code.
export function gpuMode(flag, film, dir) {
  if (flag != null) {
    if (!['on', 'off', 'auto'].includes(flag)) throw new Error(`--gpu ${flag}: use on, off or auto`);
    if (flag !== 'auto') return flag;
  }
  if (typeof film?.gpu === 'boolean') return film.gpu ? 'auto' : 'off';
  return uses3d(dir) ? 'auto' : 'off';
}

// Every page draws text at its true places (lib/true-text.mjs).
async function start(options) {
  const browser = await chromium.launch(options), newPage = browser.newPage.bind(browser);
  browser.newPage = async (o) => {
    const page = await newPage(o);
    await page.addInitScript(`for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) (${trueText})(C.prototype);`);
    return page;
  };
  return browser;
}

const cardName = (page) => page.evaluate(() => {
  const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info');
  return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
});

// → { launch, card }. card: the graphics card's name, or null for software. `options` is for tests.
export async function pickBrowser(mode, options = CARD) {
  const software = { launch: () => start(), card: null };
  if (mode === 'off') return software;
  let browser, why;
  try {
    browser = await chromium.launch(options);
    const card = await cardName(await browser.newPage());
    if (card && !SOFTWARE.test(card)) return { launch: () => start(options), card };
    why = card ? `Chromium offers only ${card}` : 'no WebGL';
  } catch (e) { why = e.message.split('\n')[0]; } finally { await browser?.close(); }
  if (mode === 'on') throw new Error(`--gpu on: no usable graphics card (${why})`);
  console.log(`3D without the graphics card, slower (${why})`);
  return software;
}

// A graphics card can drop a page's 3D (driver reset, out of memory), which would leave it blank in the video.
// Three.js says so on the console.
export const onCardLost = (page, lost) => page.on('console', (m) => { if (/context lost/i.test(m.text())) lost(); });
