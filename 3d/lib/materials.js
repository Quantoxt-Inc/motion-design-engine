// The finishes a look can use. All of them are lit by the room in lib/stage.js.
import * as THREE from 'three'

const FINISHES = {
  chrome: { color: '#f1f2f4', metalness: 1, roughness: 0.1 },
  gold: { color: '#ffc14d', metalness: 1, roughness: 0.16 },
  satin: { color: '#d9dbe0', metalness: 1, roughness: 0.38 },
  clay: { color: '#e8dccb', metalness: 0, roughness: 0.92, sheen: 0.5, sheenRoughness: 0.7, envMapIntensity: 0.42 },
  plastic: { color: '#ff4b1f', metalness: 0, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.45 },
  // Not `transmission`: that needs something behind it to bend, and our background is empty, so it turns solid white.
  glass: { color: '#a9c8ff', metalness: 0.6, roughness: 0.03, transparent: true, opacity: 0.35, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4 },
}

export const finishes = Object.keys(FINISHES)

/** material('clay', { color: '#ff8f6b' }). Any MeshPhysicalMaterial option can be overridden. */
export function material(name, { color, ...options } = {}) {
  const base = FINISHES[name]
  if (!base) throw new Error(`material: unknown finish "${name}" (${finishes.join(', ')})`)
  return new THREE.MeshPhysicalMaterial({ ...base, ...(color && { color }), ...options })
}
