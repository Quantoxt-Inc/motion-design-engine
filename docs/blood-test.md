# Would rewriting the engine in Blood pay off?

Tested 2 January 2027. The test code and its branch are deleted; this page is the record.

**Answer: no full switch.** A native Blood renderer drew one simple scene about twice as fast, but it is a different
engine: no film or `lib/` module carries over, and on Linux it still lacks transitions and custom shaders. The
largest gain found needs no rewrite: letting Chromium use the graphics card made a 3D film render about 9x faster.
That is now in the engine (`lib/browser.mjs`).

Machine: i7-1185G7, Iris Xe, Linux. It was busy with other work, so the versions took turns. Trust the ratios more than
the exact times. Most results are 2 runs each.

## Where the time goes

Milliseconds for one video frame (1080x1920, 4 blur samples, one worker):

| Film | Draw | Read pixels | Blur average | Send |
|---|---|---|---|---|
| 3D product film | 1188 | 22 | 45 | 22 |
| Flat film, heavy | 107 | 16 | 36 | 17 |
| Flat film, medium | 58 | 17 | 37 | 17 |
| Flat film, light | 29 | 20 | 43 | 19 |

Drawing is Chromium's own C++ code. Our JavaScript in the heavy flat film took about 1 ms per sample.

## What was measured

| Test | Today | Changed | Result |
|---|---|---|---|
| Blur average in Blood (WebAssembly), alone | 25 to 61 ms a frame | 17 to 28 ms | 1.5 to 2x faster, same bytes |
| The same inside a full render, 1s of a flat film, 3 workers | 14.7 and 13.4 s | 14.2 and 16.3 s | No gain seen, same video |
| Same simple scene, native Blood + zrowui, 5s, no blur | 15.0 and 13.7 s | 7.7 and 6.2 s | About 2x faster, looks the same |
| **Chromium on the graphics card**, 0.4s of the 3D film | 135 s | 12.0 and 12.8 s | **11x faster, no Blood** |
| Chromium on the graphics card, 0.5s of a flat film | 10.0 and 9.8 s | 11.3 and 11.0 s | About 13% slower |
| Motion checks (`regionMax` + `pace`), 30s film | 28 ms | not ported | Nothing to win |
| `sfx.mjs`, 300 sounds | 0.16 s | not ported | Nothing to win |
| Change one word, see a still | 1.0 s | 8.1 s in Blood | 8x slower to iterate |

The graphics card test let Chromium draw the flat 2D canvas on the card too, and that made the same frame come out
differently in `render.mjs` and `render-parallel.mjs`. The engine puts only the 3D on the card: 15.3 s on the same
0.4s of film, 9x faster, and both renderers match.

Graphics card output is the same on every run, but not the same bytes as today: average difference about 1.3 of 255,
larger on some edges. Side by side stills look the same.

## What could be rewritten

| Part | Lines | In Blood? |
|---|---|---|
| `lib/*.js`, drawing helpers | 1373 | Only with a new native renderer. Every film would be rewritten too |
| Root tools and `lib/*.mjs` | 2045 | Possible. They mostly wait for Chromium and ffmpeg, so no speed to win |
| `studio/` | 4093 | Possible for the server. Not a slow part |
| `3d/` | 1700 | No. It is three.js |
| `pge/` | 1066 | Not tested. Stills drawn in the browser |
| Blur average in `lib/capture.mjs` | about 15 | Tried. Works, too small to matter |

## Does it look better, or make agents write better films?

- **Look:** the same scene came out the same. The design decides the look, not the language.
- **Agents:** not properly tested. One data point: the canvas scene worked first time. The Blood scene and kernel
  together were refused 3 times by the compiler before they built. A fair test needs several agents, the same brief and
  blind scoring.

## Limits of the native path

- Transitions and custom shaders in `zrowui_film` stop with an error on Linux. They need Metal (macOS).
- There is no built-in motion blur, and the speed test did not use any.
- Only boxes, shadows and text were tested. Masks, paths, grain, images and 3D were not.
- Blood calls itself early pre-alpha. Contributors would need a compiler most people do not have.

## Recommendation

1. Keep the engine on canvas and JavaScript.
2. Use the graphics card for films with 3D, and keep the current way for flat films and where there is no card. Done.
3. Keep Blood in the desktop app. Try the native renderer there for simple scenes, and look again when its shaders run
   on Linux.
