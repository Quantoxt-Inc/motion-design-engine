// A real 3D device mockup: a phone, tablet or laptop with a screenshot on its screen, real lights and a real cast shadow.
// Rendered with Three.js into its own WebGL canvas, then drawn onto the film's 2D canvas, so it sits in the scene like an image.
// Pure in its inputs (no clock, no state between draws), so it honours the render contract. lib/device.test.mjs proves it:
// same pixels on a repeat draw and in a second browser. For flat tilts and hinged cards, lib/project.js is cheaper.
//
//   const phone = await createDevice({ kind: 'phone', screen: IMG.home, width: 520 });   // in window.ready
//   phone.draw(g, { x: 0, y: 40, width: 520, ry: -0.5 * (1 - s), rx: 0.08, light: [-1, 1.4, 2] });
//   L.anchor(g, 'phone', ...phone.bounds({ x: 0, y: 40, width: 520 }), { solid: true });
//
// Cost: software WebGL, about the time of a few 2D frames per draw (docs/patterns.md has the measurement). Check one
// second of the film before quoting a render time, and draw the device only while it is on screen.
import * as THREE from '../node_modules/three/build/three.module.js';

const KINDS = {
  // frame: the square rendered around the device, in the same units. Tight, since pixels are the whole cost.
  phone: { w: 0.486, h: 1, depth: 0.045, radius: 0.075, bezel: 0.012, screenRadius: 0.064, frame: 1.34 },
  tablet: { w: 0.74, h: 1, depth: 0.03, radius: 0.045, bezel: 0.024, screenRadius: 0.024, frame: 1.4 },
  laptop: { w: 1, h: 0.645, depth: 0.018, radius: 0.022, bezel: 0.02, screenRadius: 0.008, frame: 1.7, base: { depth: 0.66, thick: 0.03 } },
};

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// A slab with softly rounded edges, front face at z = 0. Extrude + bevel, core Three.js only.
function slab(w, h, depth, r, material) {
  const bevel = Math.min(depth * 0.35, 0.008);
  const geo = new THREE.ExtrudeGeometry(roundedRect(w - 2 * bevel, h - 2 * bevel, Math.max(0.001, r - bevel)), {
    depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 16 });
  geo.translate(0, 0, -depth + bevel);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// The screenshot on a rounded plane, UVs mapped over the whole rect. Unlit: a screen makes its own light, and its colours stay the brand's.
function screenMesh(w, h, r, texture) {
  const geo = new THREE.ShapeGeometry(roundedRect(w, h, r), 16), uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
}

// kind: 'phone' | 'tablet' | 'laptop'. screen: a loaded image or a canvas (set live: true when a canvas changes between draws).
// width: the largest width in design units you will draw it at: sets the render resolution. body: the shell colour.
export async function createDevice({ kind = 'phone', screen, width = 600, body = '#3A3D44', shadow = 0.24, live = false } = {}) {
  const spec = KINDS[kind];
  if (!spec) throw new Error(`createDevice: unknown kind "${kind}" (phone, tablet, laptop)`);
  if (!screen) throw new Error('createDevice: pass screen (a loaded image or a canvas)');
  // Without a preserved buffer the frame can be cleared before drawImage reads it; a fixed pixel ratio keeps it the same on every machine.
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;   // PCF honours shadow.radius (PCFSoft ignores it)

  const texture = screen.isTexture ? screen : new THREE.CanvasTexture(screen);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;

  const scene = new THREE.Scene(), rig = new THREE.Group();
  scene.add(rig);
  const shell = new THREE.MeshStandardMaterial({ color: body, metalness: 0.25, roughness: 0.42 });
  const glass = new THREE.MeshStandardMaterial({ color: '#08090b', metalness: 0, roughness: 0.18 });
  const sw = spec.w - 2 * spec.bezel, sh = spec.h - 2 * spec.bezel;
  const lid = new THREE.Group();
  lid.add(slab(spec.w, spec.h, spec.depth, spec.radius, shell));
  const front = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(spec.w - 0.004, spec.h - 0.004, spec.radius - 0.002), 16), glass);
  front.position.z = 0.0006; lid.add(front);
  const disp = screenMesh(sw, sh, spec.screenRadius, texture);
  disp.position.z = 0.0012; lid.add(disp);
  rig.add(lid);
  let hinge = null;
  if (spec.base) {   // laptop: the lid pivots on the base's back edge
    const { depth, thick } = spec.base;
    hinge = new THREE.Group();
    const deck = slab(spec.w * 1.02, depth, thick, 0.022, shell);
    deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, depth / 2);
    rig.add(deck);
    lid.position.y = spec.h / 2; hinge.add(lid);
    rig.add(hinge);
    rig.position.y = -spec.h / 2;
  }

  // The wall the shadow lands on: nothing else of it is drawn, so the film's own background shows through.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: shadow }));
  wall.position.z = -0.16; wall.receiveShadow = true;
  scene.add(wall);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a92, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.1, far: 12 });
  key.shadow.bias = -0.0004; key.shadow.radius = 5;
  scene.add(key, key.target);

  // The frame is square and larger than the device, so a turned device and its shadow still fit.
  const DIST = 5, camera = new THREE.PerspectiveCamera(2 * Math.atan(spec.frame / 2 / DIST) * 180 / Math.PI, 1, 0.1, 30);
  camera.position.z = DIST;
  const span = spec.frame / spec.w;   // frame width in units of the device's width
  let size = 0, last = null;

  const api = {
    // x, y: the device's centre in design units, in the current transform. width: its width. ry/rx/rz: turn in radians (ry 0 = facing you).
    // light: where the key light is, as a direction. open: laptop lid angle in radians (π/2 = upright, 0 = shut).
    draw(g, { x = 0, y = 0, width: w = width, ry = 0, rx = 0, rz = 0, light = [-1, 1.4, 2.2], open = Math.PI / 2 } = {}) {
      if (w <= 0) return;
      const k = Math.abs(g.getTransform().a), px = Math.ceil(width * span * k);
      if (px !== size) { renderer.setSize(px, px, false); size = px; }
      // Same pose as the last draw (a hold, the blur's subframes): the picture is already there, and holds cost nothing.
      const pose = `${px} ${ry} ${rx} ${rz} ${light} ${open}`;
      if (live || pose !== last) {
        last = pose;
        if (live) texture.needsUpdate = true;
        rig.rotation.set(rx, ry, rz);
        if (hinge) hinge.rotation.x = Math.PI / 2 - open;
        const n = Math.hypot(...light) || 1;
        key.position.set(light[0] / n * 6, light[1] / n * 6, light[2] / n * 6);
        renderer.render(scene, camera);
      }
      const s = w * span;
      g.drawImage(renderer.domElement, x - s / 2, y - s / 2, s, s);
    },
    // The device's rectangle when facing you, for L.anchor. Spread it: L.anchor(g, 'phone', ...phone.bounds({ x, y, width })).
    bounds({ x = 0, y = 0, width: w = width } = {}) {
      const h = w * (spec.h / spec.w);
      return [x - w / 2, y - h / 2, w, h];
    },
    dispose() { renderer.dispose(); },
  };
  return api;
}
