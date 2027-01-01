// Open-world terrain: one continuous heightfield covering Sector 7G.
// rawHeight() is the analytic rolling-hills function (plus a mountain rim
// that encloses the playable valley). Key locations (ship, cave, ruins,
// part sites) are flattened into discs blended smoothly into the hills,
// so gameplay anchors sit on flat ground while the wilds stay rolling.
// The same terrainHeight() drives the mesh, player/enemy ground snapping,
// foot planting and prop placement — one source of truth.

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function rawHeight(x, z) {
  let h =
    1.7 * Math.sin(x * 0.045) * Math.cos(z * 0.05) +
    0.9 * Math.sin(x * 0.11 + 1.7) * Math.sin(z * 0.09 + 0.6) +
    0.45 * Math.sin(x * 0.23 + 0.4) * Math.cos(z * 0.19 + 2.1) +
    0.18 * Math.sin(x * 0.53) * Math.sin(z * 0.47)
  const r = Math.hypot(x, z)
  if (r > 52) {
    const t = smoothstep(52, 74, r)
    h += t * (8 + 2.5 * Math.sin(Math.atan2(z, x) * 5 + x * 0.08) + 1.5 * Math.sin(x * 0.15) * Math.cos(z * 0.13))
  }
  return h
}

// Key places in Sector 7G (single open world, north = -Z).
export const WORLD = {
  spawn: { x: 0, z: 26 },
  ship: { x: -6, z: 18 },
  cave: { x: -26, z: -24 },
  ruins: { x: 24, z: -28 },
  enginePart: { x: -22, z: 4 },
  navPart: { x: 24, z: -4 },
  hyperPart: { x: 0, z: -32 },
  pond: { x: 18, z: 8 },
}

// Flat discs blended into the hills. `y` is sampled from the raw field at
// the centre so each plateau keeps the local terrain level.
const FLATTEN_RAW = [
  { x: WORLD.ship.x, z: WORLD.ship.z, r: 9 },
  { x: WORLD.spawn.x, z: WORLD.spawn.z, r: 6 },
  { x: WORLD.cave.x, z: WORLD.cave.z, r: 8.5 },
  { x: WORLD.ruins.x, z: WORLD.ruins.z, r: 10 },
  { x: WORLD.enginePart.x, z: WORLD.enginePart.z, r: 4 },
  { x: WORLD.navPart.x, z: WORLD.navPart.z, r: 4 },
  { x: WORLD.hyperPart.x, z: WORLD.hyperPart.z, r: 4 },
  { x: 4, z: 20, r: 3 },
  { x: -17, z: -13, r: 3 },
  { x: 15, z: -19, r: 3 },
  { x: 18, z: 8, r: 5, dy: -0.9 },
]
const FLATTEN = FLATTEN_RAW.map((f) => ({ ...f, y: rawHeight(f.x, f.z) + (f.dy || 0) }))

export function terrainHeight(x, z) {
  let h = rawHeight(x, z)
  for (const f of FLATTEN) {
    const d = Math.hypot(x - f.x, z - f.z)
    if (d < f.r) {
      const t = smoothstep(0, 1, (f.r - d) / f.r)
      h = h * (1 - t) + f.y * t
    }
  }
  return h
}

// Ground height for gameplay objects placed by absolute XZ.
export const groundY = (x, z, lift = 0) => terrainHeight(x, z) + lift
