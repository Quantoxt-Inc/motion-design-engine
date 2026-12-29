// The stage every 3D job stands on. One object file drives all three outputs:
//   images and video   paint({ phase, view }): exact, the same pixels every time
//   interactive        the same loop on a live clock, plus taps, drags and the pointer
// The object's contract is in 3d/AGENTS.md.
import * as THREE from 'three'
import * as shapes from './shapes.js'
import { material, finishes } from './materials.js'

const rad = THREE.MathUtils.degToRad

// Shiny things only show what is around them, so this room is the look. It is white in front, dark behind and
// has a few black strips. Edges facing sideways pick up the dark, which draws the crisp outlines.
function room(renderer, size) {
  const scene = new THREE.Scene()
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(20, 64, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d;
        void main() {
          vec3 n = normalize(d);
          float light = mix(0.03, 1.12, smoothstep(-0.30, 0.35, n.z));
          // Slow bands of light and grey, so flat faces show a gradient.
          light *= 0.82 + 0.26 * sin(n.x * 5.0 + n.y * 2.6 + 0.9);
          light *= mix(0.62, 1.12, smoothstep(-0.8, 0.7, n.y));
          gl_FragColor = vec4(vec3(light), 1.0);
        }`,
    }),
  ))
  for (const [w, h, at, light] of [
    [9, 6, [-7, 9, 8], 3.2], [3, 12, [12, 2, 4], 2.4], [12, 2, [0, -10, 6], 1.1], [1.6, 14, [-11, 0, 6], 0.02],
    [1.2, 12, [8.5, 0, 10], 0.05], [5, 5, [-3, 7, -12], 1.4], [5, 16, [15, 0, -5], 1.9], [4, 16, [-15, 2, -6], 1.3],
  ]) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(light), side: THREE.DoubleSide }),
    )
    panel.position.set(...at)
    panel.lookAt(0, 0, 0)
    scene.add(panel)
  }
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(scene, 0.012, 0.1, 100, { size })
  pmrem.dispose()
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
  return target
}

function groundShadow(width, color) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let i = 0; i <= 10; i++) fade.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.2})`)
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, opacity: 0.34, depthWrite: false }),
  )
  m.renderOrder = -1
  return m
}

/** Moves `from` toward `to` smoothly, at the same pace on any frame rate. */
export const ease = (from, to, speed, dt) => to + (from - to) * Math.exp(-speed * dt)

/** Seeded random numbers. Never use Math.random in an object: every render must match the last. */
export function rng(seed = 1) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const kit = { ...shapes, material, finishes, ease, rng }

/**
 * Builds the object on `canvas`. `base` is the folder that holds assets/. `look` names one of job.looks.
 * `reflections` is their size in pixels: the live checks use small ones, which load faster.
 * Returns { paint, step, tap, start, resize, stats, dispose }. Throws when the browser has no WebGL2.
 */
export async function createStage(canvas, build, { job, content, base, look = job.look, still = false, reflections = 512 }) {
  const picked = job.looks.find((l) => l.name === look) ?? job.looks[0]
  const colorOf = (c) => content.color?.[c] ?? c
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setClearColor(0x000000, 0)
  // No tone mapping: highlights burn out to pure white, and brand colours stay close to their hex.
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const environment = room(renderer, reflections)
  scene.environment = environment.texture
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
  const key = new THREE.DirectionalLight(0xffffff, 1.7)
  scene.add(key, key.target)

  const root = new THREE.Group() // the engine turns this one, for views and drags
  scene.add(root)
  const object = await build({
    THREE, kit, root, content, still,
    look: { ...picked, color: colorOf(picked.color) },
    color: colorOf,
    asset: (path) => new URL(`assets/${path}`, base).href,
  })
  const fit = object.fit ?? { width: 3, height: 3 }
  const reach = Math.max(fit.width, fit.height)
  key.position.set(-0.55 * reach, 1.1 * reach, 1.5 * reach)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 4
  key.shadow.normalBias = 0.02 * reach
  key.shadow.bias = -0.002 // without it, flat faces shade themselves in stripes
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 5 * reach })
  root.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true } })
  const ground = job.shadow === false ? null : groundShadow(fit.width * 0.95, colorOf(job.shadowColor ?? '#17171a'))
  if (ground) { ground.position.y = -fit.height / 2 + fit.width * 0.08; scene.add(ground) }

  const views = job.views
  function aim(name) {
    const v = views.find((x) => x.name === name) ?? views[0]
    root.rotation.set(rad(v.tilt ?? 0), rad(v.turn ?? 0), rad(v.roll ?? 0))
  }
  aim()

  function resize(w, h, ratio = 1) {
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const half = Math.tan(rad(camera.fov / 2))
    camera.position.z = Math.max(fit.height / 2 / half, fit.width / 2 / half / camera.aspect) * 1.12
    camera.updateProjectionMatrix()
  }

  const pointer = { x: 0, y: 0 } // -1 to 1 across the canvas, 0 when nobody is there
  const drag = { active: false, dx: 0, dy: 0 } // movement since the last frame, in canvas heights
  let time = 0
  const seconds = job.loop?.seconds ?? 4
  const loop = (phase) => object.loop?.(((phase % 1) + 1) % 1)

  const stage = {
    canvas, scene, camera, renderer, pointer, drag, resize,
    interactive: Boolean(object.live || object.tap),
    /** One exact frame. phase runs from 0 to 1 over the loop, and 1 looks the same as 0. */
    paint({ phase = 0, view } = {}) {
      aim(view)
      loop(phase)
      renderer.render(scene, camera)
    },
    /** One live frame, `dt` seconds after the last one. */
    step(dt) {
      if (!still) time += dt
      loop(time / seconds)
      object.live?.({ dt, time, pointer, drag, still })
      drag.dx = drag.dy = 0
      renderer.render(scene, camera)
    },
    tap: () => object.tap?.({ still }),
    stats: () => ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }),
    dispose() {
      renderer.setAnimationLoop(null)
      scene.traverse((o) => {
        o.geometry?.dispose()
        for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose() }
      })
      environment.dispose()
      renderer.dispose()
    },
  }
  return stage
}

/**
 * The interactive version, inside `host` (any element with a size). Fills it, follows its size, and rests while off
 * screen. `paused` leaves the clock to the caller, for the tools. Returns { dispose }. The canvas is reachable by keyboard: Space or Enter taps, arrow keys drag.
 */
export async function mountStage(host, build, { paused = false, ...options }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', touchAction: 'pan-y' })
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', options.content.text?.label ?? options.job.name ?? '3D object')
  host.append(canvas)
  let stage
  try { stage = await createStage(canvas, build, { ...options, still }) } catch (error) { canvas.remove(); throw error }

  const quit = new AbortController()
  const on = (target, type, run) => target.addEventListener(type, run, { signal: quit.signal })
  const { pointer, drag } = stage
  const size = () => stage.resize(canvas.clientWidth || 1, canvas.clientHeight || 1, Math.min(devicePixelRatio, 2))
  size()
  const sizes = new ResizeObserver(size)
  sizes.observe(canvas)

  if (stage.interactive) {
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'button')
    canvas.style.cursor = 'grab'
    let down = null
    const clear = () => { pointer.x = pointer.y = 0 }
    on(window, 'pointermove', (e) => {
      if (down && e.pointerId === down.id) {
        drag.dx += (e.clientX - down.x) / canvas.clientHeight
        drag.dy += (e.clientY - down.y) / canvas.clientHeight
        down.moved += Math.hypot(e.clientX - down.x, e.clientY - down.y)
        down.x = e.clientX
        down.y = e.clientY
      }
      const r = canvas.getBoundingClientRect()
      pointer.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))
      pointer.y = Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2))
    })
    on(document.documentElement, 'pointerleave', clear)
    on(canvas, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }
      drag.active = true
    })
    const up = (tapped) => (e) => {
      if (tapped && down && down.moved < 10) stage.tap()
      down = null
      drag.active = false
      if (e.pointerType !== 'mouse') clear()
    }
    on(canvas, 'pointerup', up(true))
    on(canvas, 'pointercancel', up(false))
    on(canvas, 'keydown', (e) => {
      const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (move) { drag.dx += move[0] * 0.12; drag.dy += move[1] * 0.12 }
      else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) stage.tap()
      else return
      e.preventDefault()
    })
  }

  let last = 0
  const tick = (now) => { const dt = Math.min((now - last) / 1000, 0.05); last = now; stage.step(dt) }
  const seen = new IntersectionObserver(([e]) => stage.renderer.setAnimationLoop(e.isIntersecting ? tick : null))
  if (!paused) seen.observe(canvas)

  return {
    stage,
    dispose() { quit.abort(); sizes.disconnect(); seen.disconnect(); stage.dispose(); canvas.remove() },
  }
}
