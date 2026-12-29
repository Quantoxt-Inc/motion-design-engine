import * as THREE from 'three'
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import font from './rubik-glyphs.json' with { type: 'json' }

/** Raised letters in Rubik ExtraBold, centred on the origin, facing +z. */
export function letters(text, size, { depth = 0.05, bevel = 0.02, steps = 5, curve = 10, gap = 0 } = {}) {
  const k = size / font.unitsPerEm
  const shapes = []
  let x = 0
  for (const c of text) {
    const glyph = font.glyphs[c]
    if (!glyph) throw new Error(`letters: no "${c}" in the built-in font (it has A-Z, 0-9, $, / and space). Use fromSvg for other type.`)
    const path = new THREE.ShapePath()
    for (const line of glyph.d) {
      const [op, ...n] = line.split(' ')
      const p = n.map((v, i) => (i % 2 ? v * k : v * k + x))
      if (op === 'M') path.moveTo(p[0], p[1])
      else if (op === 'L') path.lineTo(p[0], p[1])
      else if (op === 'Q') path.quadraticCurveTo(...p)
      else if (op === 'C') path.bezierCurveTo(...p)
    }
    shapes.push(...path.toShapes(true))
    x += glyph.w * k + gap
  }
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel * 0.6, bevelSegments: steps, curveSegments: curve,
  })
  g.computeBoundingBox()
  const { min, max } = g.boundingBox
  g.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, 0)
  return smooth(g, true)
}

/**
 * Smooth normals across bevels, sharp ones at real corners. With `caps`, the
 * flat front and back face straight out. Otherwise their long thin triangles
 * pick up the bevel's slope and show as streaks in the chrome.
 */
export function smooth(geometry, caps = false, angle = 0.7) {
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  const g = mergeVertices(toCreasedNormals(mergeVertices(geometry, 1e-5), angle), 1e-5)
  if (caps) {
    g.computeBoundingBox()
    const { min, max } = g.boundingBox
    const { position, normal } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const z = position.getZ(i)
      if (max.z - z < 1e-4) normal.setXYZ(i, 0, 0, 1)
      else if (z - min.z < 1e-4) normal.setXYZ(i, 0, 0, -1)
    }
  }
  return g
}

/** Walks a list of [x, y, corner radius] and rounds off each corner. Made for LatheGeometry profiles. */
export function roundedProfile(corners, steps) {
  const out = []
  const v = (c) => new THREE.Vector2(c[0], c[1])
  corners.forEach((c, i) => {
    const before = corners[i - 1], after = corners[i + 1]
    if (!before || !after || !c[2]) { out.push(v(c)); return }
    const at = v(c)
    const a = v(before).sub(at), b = v(after).sub(at)
    const cut = Math.min(c[2], a.length() * 0.49, b.length() * 0.49)
    const from = at.clone().add(a.setLength(cut)), to = at.clone().add(b.setLength(cut))
    const curve = new THREE.QuadraticBezierCurve(from, at, to)
    out.push(...curve.getPoints(steps))
  })
  return out
}

export function roundedRect(w, h, r, Shape = THREE.Shape) {
  const s = new Shape()
  const x = -w / 2, y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return s
}

/** A thick plate with soft edges, centred on the origin. */
export function plate(shape, depth, bevel, { steps = 8, curve = 16 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments: curve,
  })
  g.translate(0, 0, -(depth - bevel * 2) / 2)
  return smooth(g, true)
}

/**
 * A flat SVG logo as a solid object, `size` wide or tall at most, centred, facing +z.
 * Returns one geometry per fill colour, so each can have its own material: [{ color, geometry }].
 * Strokes are not extruded: outline them in the source file first.
 */
export function fromSvg(text, { size = 2, depth = 0.4, bevel = 0.06, steps = 6, curve = 16 } = {}) {
  const groups = new Map()
  for (const path of new SVGLoader().parse(text).paths) {
    const fill = path.userData.style.fill
    if (!fill || fill === 'none') continue
    const color = `#${path.color.getHexString()}`
    groups.set(color, [...(groups.get(color) ?? []), ...SVGLoader.createShapes(path)])
  }
  if (!groups.size) throw new Error('fromSvg: no filled shapes in this SVG. Outline its strokes and text first.')
  const box = new THREE.Box2()
  for (const shapes of groups.values()) for (const s of shapes) for (const p of s.getPoints(curve)) box.expandByPoint(p)
  const span = box.getSize(new THREE.Vector2()), mid = box.getCenter(new THREE.Vector2())
  const k = size / Math.max(span.x, span.y)
  return [...groups].map(([color, shapes], i) => {
    // Colours painted later sit on top in the flat logo, so here they are a little thicker. Level faces would flicker.
    const thick = depth * (1 + 0.08 * i)
    // Bevel in the logo's own units, and pulled inward so the outline keeps its true size.
    const g = new THREE.ExtrudeGeometry(shapes, {
      depth: (thick - bevel * 2) / k, bevelEnabled: bevel > 0, bevelThickness: bevel / k, bevelSize: bevel / k, bevelOffset: -bevel / k,
      bevelSegments: steps, curveSegments: curve,
    })
    g.translate(-mid.x, -mid.y, -(thick - bevel * 2) / k / 2)
    // SVG's y axis points down. Half a turn about x fixes that without turning the faces inside out.
    g.rotateX(Math.PI)
    g.scale(k, k, k)
    return { color, geometry: smooth(g, true) }
  })
}
