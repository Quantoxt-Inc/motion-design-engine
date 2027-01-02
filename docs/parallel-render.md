# Parallel render: how it works and why it's safe

`render-parallel.mjs` is a faster twin of `render.mjs`. Same flags, same output file, **byte-identical video** when Chromium draws it (see the
first update below for films drawn without a browser).
On this machine (4 cores) a 20s film went from ~60 min to ~11 min.

```bash
node render-parallel.mjs --fps 60 --dur 20 --sub 4 --w 1080 --h 1920 --workers 3
#   --from <s>     start time (re-render a section)
#   --out <file>   default out/silent.mp4
#   --workers <n>  default = core count; 3 is the sweet spot here (see benchmarks)
```

`render.mjs` is unchanged and stays the reference implementation.

## Update 2027-01-02: flat films without a browser

`render-parallel.mjs` draws flat films with Skia in Node (`@napi-rs/canvas`, `lib/skia.mjs`). Skia is the library Chromium draws with, so
the pictures are the same. Chromium still draws 3D, and `render.mjs`, `shots.mjs`, `check.mjs` and `revise.mjs` still use it. The studio only plays finished videos.

- Before each render both draw the same moments of the film, two a second. Every pixel must match within 16 levels of 255 (the two round some
  edge pixels differently). If not, or if the film uses something Skia can't do, Chromium renders it and the log says why.
  Of 12 flat films, 10 matched. The other two each had one moment with a speck of up to 22x27 pixels drawn differently during fast motion. A speck
  like that between two checked moments goes unseen.
- `--engine chromium` or `--engine skia` decides for one run. Use `--engine chromium` for the framemd5 check against `render.mjs`, and use one
  engine for all parts of a video that is rendered in pieces.
- `@napi-rs/canvas` is an optional package. Without it every film goes to Chromium.
- A film runs in its own process. It can read its own folder and the engine's, and can't write files, start programs or reach the network.
- Text is now drawn at its true places in both (`lib/true-text.mjs`). Chromium used to round letter widths to whole pixels, so a line of text
  can be about 1% wider or narrower than in a film rendered before this.

Measured with 3 workers on 2s of film, start to finish: 7.1s to 4.4s for a very light film, 10.7s to 9.4s and 17.7s to 16.4s for real ones.
The drawing takes as long in Skia as in Chromium (24.5 and 26.2 ms a picture in the heavy film). Only reading the pixels and moving them got faster,
so a heavy film gains little. Five workers were no faster than three.

Not used: skipping blur samples that equal the one before. In most films only 0 to 18% do.

## Update 2027-01-02: 3D on the graphics card

A film whose code draws real 3D (`createDevice`, Three.js, WebGL) now gets the computer's graphics card (`lib/browser.mjs`). 0.4s of a 3D
film took 15 s, against 135 s in software. Flat films keep the software browser, and so does a computer without a usable card.

- `"gpu": true` or `false` in `film.json` decides for a film, `--gpu on|off` for one run. Same flag on `render.mjs`, `shots.mjs`, `check.mjs`,
  `revise.mjs`, and the 3D tools (`3d/check.mjs`, `3d/render.mjs`, `3d/export.mjs`).
- Only the 3D goes on the card. With the 2D canvas there too, the two renderers gave different frames.
- `render.mjs` and `render-parallel.mjs` still match, with 2 or 3 workers and with PNG screenshots.
- The card's pixels differ slightly from software ones (SSIM 0.99). Parts of one video rendered at different times must use the same choice.
- If the card drops the 3D in the middle of a render, the render stops instead of writing blank 3D.

## Update 2027-01-01: raw canvas capture

PNG screenshots were still the main cost, so `render-parallel.mjs` no longer takes them by default (`lib/capture.mjs`):

1. The page paints each blur sample and reads the pixels straight from the canvas (`getImageData`, ~3.5 ms against ~80 ms for the fast PNG).
2. The page averages the samples itself, rounded like ffmpeg's `tmix` (`floor(sum / n + 0.5)`, checked for every possible sum at 12 sample counts).
3. One rgb24 picture per video frame is posted to the renderer, where there used to be one PNG per sample. ffmpeg gets it as `rawvideo`, with no `tmix`.

The MP4 is byte-identical to the PNG path and to `render.mjs`. Post the picture as a `Blob`: a bare typed array took ~10x longer (224 ms against 24 ms).

It falls back to PNG screenshots, and says why, when the page has anything besides `<canvas id="c">`, when three test screenshots don't match
the canvas, or when the canvas has see-through pixels (found mid-render: it starts over). `--capture png` forces the old path.

Measured and not used (i7-1185G7, Iris Xe):
| Idea | Result |
|---|---|
| GPU drawing (full Chromium, Vulkan, canvas pinned to the GPU) | kck draw 19.6 to 10.1 ms, narrative-nexus-v2 no gain; reads twice as slow (3.6 to 7.1 ms) and every sampled frame has different pixels |
| More than 3 workers | no clear gain: drawing now fills the 4 cores |
| Hiding the canvas so Chromium skips painting its window | no gain |

What is left is mostly the film's own drawing. Large `shadowBlur` is a likely cost to look at next; it has not been profiled.

The sections below describe the PNG path, which is still the fallback.

## Why the old render was slow

Measured per subframe (one of the 4 motion-blur samples that make up each video frame):

| Step | Time |
|---|---|
| `seek(t)`: draw the frame on the canvas | **31 ms** |
| Playwright `locator.screenshot()`: compositor readback + full-strength PNG encode + base64 | **~810 ms** |

96% of the time went into encoding PNGs, and only one core was used. A 20s film at 60fps × 4 subframes = 4,800 screenshots ≈ 60 min. The CPU wasn't the problem; the pipeline was.

## What changed (2 things)

### 1. Faster lossless capture (~2.2× on its own)
Each frame is captured with Chrome's DevTools call directly:
```js
cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } })
```
`optimizeForSpeed` makes Chrome use lighter PNG compression. The file is ~1.8× bigger, but PNG is lossless, so **the pixels are identical**. This was verified by decoding both PNGs and comparing MD5s of the raw RGBA.

Rejected alternatives (all measured):
| Approach | ms / subframe | Why not |
|---|---|---|
| `getImageData` → JS base64 string | 751 | String building in JS is slow |
| `getImageData` → `fetch` POST to localhost | 1904 | Browser network stack is slower still |
| `getImageData` → return `Uint8Array` | 550 | 8 MB through the DevTools protocol per frame |
| `getImageData` → native `toBase64()` | 455 | Same speed as fast PNG, but sends raw RGBA, a different input path than `render.mjs` |
| **CDP PNG `optimizeForSpeed`** | **441** | ✅ Same pixels, same ffmpeg input path |

### 2. Workers in parallel, ONE ordered encode
- Start N headless Chromium instances (separate processes, so they really run on separate cores).
- **Frame f is painted by worker `f % N`** (round-robin, not big contiguous chunks). The workers stay in step, so only a few frames ever sit waiting in memory.
- Each worker queues its own jobs one at a time, because seek and capture must not interleave on the same page. Each worker is allowed at most `AHEAD = 2` frames ahead, which keeps memory small.
- The main process waits for frames **in order** (0, 1, 2, …) and pipes their PNGs into **a single ffmpeg**. The `tmix` motion blur and x264 see exactly the same stream as with `render.mjs`.

## Why the output can't change
1. **Pure frames.** `window.seek(t)` depends only on `t`. There's no state carried between frames, and noise comes from seeded `mulberry32`, never `Math.random`. That's the project render contract, and it's the only reason this works. Break the contract (e.g. `Math.random`, or reading the previous frame) and parallel output **will** diverge.
2. **Bit-identical times.** Subframe `i` uses the exact same expression as `render.mjs`: `FROM + (i - (SUB-1)) / (FPS*SUB)`, computed from the global index. `chunkStart + offset` could drift by floating-point ulps.
3. **Motion blur never crosses a worker.** A frame's 4 subframes are always rendered by the same worker and land next to each other in the stream.
4. **One encoder.** There are no per-chunk MP4s to join, so there are no extra keyframes at seams.

## Verification (run 2026-10-06)
Rendered 6.0–6.5s (typing, cursor, camera move: 30 frames, so every frame boundary is a worker handoff) both ways:

```
serial   (render.mjs)           93.8 s wall
parallel (render-parallel.mjs)  24.9 s wall
framemd5: 30 vs 30 frames → DECODED FRAMES IDENTICAL
file md5: 9f8a319e… = 9f8a319e…  (byte-identical MP4)
```
3, 5 and 6 workers also produced the same `9f8a319e…` file.

Re-run the check any time you change the renderer:
```bash
node render.mjs          --from 6 --dur 0.5 --out out/_serial.mp4
node render-parallel.mjs --from 6 --dur 0.5 --out out/_par.mp4
ffmpeg -y -v error -i out/_serial.mp4 -f framemd5 out/_serial.md5
ffmpeg -y -v error -i out/_par.mp4 -f framemd5 out/_par.md5
diff out/_serial.md5 out/_par.md5 && echo identical
```

## Benchmarks (0.5s of film = 120 subframes, render loop only)
| Workers | Time | Note |
|---|---|---|
| 1 (old `render.mjs`) | ~88 s | wall time minus ~6 s browser startup |
| 3 | 16 s | **recommended**: leaves headroom on a 4-core machine |
| 4 | 18 s | |
| 5 | 16 s | |
| 6 | 15 s | CPU saturated, no gain past 3 |

Speed tops out around 3 workers because Chromium's raster + PNG work, the PNG decoding and x264 all share the same 4 cores. A machine with more cores will scale further.

## Cost / side effects
- RAM: ~400–600 MB per Chromium while running.
- The machine is busy for the duration (all cores in use). Use `--workers 2` if you need it responsive.
- If any worker or ffmpeg fails, the script kills ffmpeg, closes every browser and exits non-zero. The partly written output file stays on disk, so check the exit code / the final `rendered 20.0s / 20s` line before using it.
