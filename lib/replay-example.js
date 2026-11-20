// Replay recipe: treg.to's command beam, driven by a captured motion.json
// animation instead of a hand-tuned spring.
//
// Source animation: DESIGN-ENGINE out/treg.to/motion.json » kf:gateway-flow:
// a `loop` animation, duration 3.5 s, one track (`stroke-dashoffset` keys
// [[0, 100], [1, 0]], declared easing linear [0,0,1,1]) on six
// `path.route-pulse` siblings with a 0.001 s stagger. Frozen below, so the
// replay keeps working if the capture is re-run.
//
// The dash pattern itself is NOT in motion.json (dasharray is static, only
// the offset animates), so it is a recipe parameter. The motion — how fast
// the dashes flow and when the loop wraps — is the measured value. Schematic,
// not a pixel match: the real paths curve across the gateway map; this draws
// the same flow on one straight beam. Pure in t, render-contract safe.
import { play } from './web-motion.js';

export const GATEWAY_FLOW = Object.freeze({
  duration: 3.5,
  delay: 0,
  iterations: 'infinite',
  direction: 'normal',
  fill: 'none',
  trigger: Object.freeze({ type: 'loop' }),
  stagger: Object.freeze({ each: 0.001, order: 'dom' }),
  tracks: Object.freeze([
    Object.freeze({
      prop: 'stroke-dashoffset',
      keys: Object.freeze([[0, 100], [1, 0]]),
      easing: Object.freeze({ type: 'cubic-bezier', p: Object.freeze([0, 0, 1, 1]) }),
    }),
  ]),
});

// A beam flowing from (x0, y0) to (x1, y1). dash is the static dash pattern
// (px); the animated offset comes from play(). Returns the offset used.
export function commandBeam(g, t, { x0 = 0, y0 = 0, x1 = 300, y1 = 0, width = 6, color = '#fff', dash = [18, 14] } = {}) {
  const off = play(GATEWAY_FLOW, t)['stroke-dashoffset'] ?? 0;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.setLineDash(dash);
  g.lineDashOffset = -off;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.restore();
  return off;
}
