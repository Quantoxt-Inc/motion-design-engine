// One object, three outputs. Replace the placeholder block with the real thing. The contract is in 3d/AGENTS.md.
export default function build({ THREE, kit, root, look, still }) {
  const turner = new THREE.Group() // the visitor turns this one
  const body = new THREE.Mesh(kit.plate(kit.roundedRect(1.7, 1.7, 0.5), 0.8, 0.22), kit.material(look.material, { color: look.color, ...look.options }))
  turner.add(body)
  root.add(turner)

  let turn = 0, speed = 0, rest = 0

  return {
    // The world size that must always stay in frame, with room for the widest turn and highest jump.
    fit: { width: 3.1, height: 3.1 },

    // The idle loop. phase goes from 0 to 1, and 1 must look exactly like 0. No clocks, no Math.random, no memory.
    loop(phase) {
      const a = phase * Math.PI * 2
      body.rotation.set(Math.sin(a) * 0.12, Math.cos(a) * 0.2, 0)
      body.position.y = Math.sin(a) * 0.05
    },

    // Runs after loop() on every live frame. Move other groups than loop() does, so the two never fight.
    live({ dt, pointer, drag }) {
      turn += drag.dx * 5
      if (drag.active) { speed = 0; rest = Math.round(turn / Math.PI) * Math.PI }
      else if (still) turn = rest
      else { speed += ((rest - turn) * 60 - speed * 9) * dt; turn += speed * dt }
      turner.rotation.y = turn
      turner.rotation.x = kit.ease(turner.rotation.x, still ? 0 : -pointer.y * 0.3, 7, dt)
    },

    tap() { rest += Math.PI },
  }
}
