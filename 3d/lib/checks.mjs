// The rules a 3D job must pass. Pure: measurements in, failures out. 3d/check.mjs does the measuring.
export const BUDGET = { triangles: 300_000, calls: 60, kilobytes: 900 }

const n = (x) => Math.round(x).toLocaleString('en-US')

/**
 * frames: [{ where, coverage, edge }]  coverage = share of the frame with something in it, edge = solid pixels on the border
 * triangles, calls: for one frame. repeat: the same frame twice gave the same pixels. errors: page errors.
 */
export function checkObject({ frames, triangles, calls, repeat, errors }, budget = {}) {
  const max = { ...BUDGET, ...budget }, out = []
  const add = (kind, msg) => out.push({ kind, msg })
  for (const e of errors) add('page-error', e)
  if (!repeat) add('not-exact', 'The same frame came out different the second time. Something uses Math.random, a clock, or state left over from the last frame.')
  if (triangles > max.triangles) add('triangles', `${n(triangles)} triangles a frame (max ${n(max.triangles)}). Lower the curve and bevel steps.`)
  if (calls > max.calls) add('draw-calls', `${n(calls)} draw calls a frame (max ${n(max.calls)}). Merge parts that share a material.`)
  for (const f of frames) {
    if (f.coverage < 0.03) add('empty', `${f.where}: only ${(f.coverage * 100).toFixed(1)}% of the frame has anything in it.`)
  }
  const cut = frames.filter((f) => f.edge > 0)
  if (cut.length) add('cut-off', `${cut[0].where}${cut.length > 1 ? ` and ${cut.length - 1} more` : ''}: the object touches the edge of the frame. Make "fit" bigger.`)
  return out
}

/** seam and moves: share of pixels that differ between phase 0 and 1, and the most between 0 and any other phase. */
export function checkLoop({ seam, moves }) {
  const out = []
  if (seam > 0) out.push({ kind: 'seam', msg: `The loop does not close: ${(seam * 100).toFixed(2)}% of the frame differs between its end and its start.` })
  if (moves < 0.005) out.push({ kind: 'no-motion', msg: 'A video is wanted, but loop(phase) barely moves anything.' })
  return out
}

export function checkLive({ interactive, reacts, calm, kilobytes, frames, errors }, budget = {}) {
  const max = { ...BUDGET, ...budget }, out = []
  const add = (kind, msg) => out.push({ kind, msg })
  for (const e of errors) add('page-error', e)
  if (!interactive) add('not-interactive', 'Interactive is wanted, but the object has no tap or live function.')
  else if (!reacts) add('no-reaction', 'A tap and a drag changed nothing on screen.')
  if (!calm) add('reduced-motion', 'It still moves by itself when the visitor asked for reduced motion.')
  if (kilobytes > max.kilobytes) add('too-heavy', `${n(kilobytes)} KB to download, compressed (max ${n(max.kilobytes)}).`)
  for (const f of frames) if (f.edge > 0) add('cut-off', `${f.where}: the object touches the edge of the screen.`)
  return out
}
