// Sector 7G is ONE open world: a continuous terrain valley with three
// zones — Crash Site (south, ship + spawn), Crystal Cave (northwest),
// Space Ruins (northeast, boss arena). All objectives live in the same
// world: salvage 3 ship parts, recover the Energy Core from the cave,
// kill the Overlord in the ruins, then reach the escape portal by the ship.
// Every spawn height is sampled from the shared terrain heightfield.

import { terrainHeight, WORLD } from '@/lib/terrain'

const gy = (x, z, lift = 0) => terrainHeight(x, z) + lift

export const MAPS = {
  open_world: {
    id: 'open_world',
    name: 'Sector 7G — Open World',
    objective: 'Salvage the ship, recover the Energy Core, kill the Overlord, escape',
    spawn: [WORLD.spawn.x, gy(WORLD.spawn.x, WORLD.spawn.z, 2), WORLD.spawn.z],
    bgColor: '#05070c',
    fogNear: 30,
    fogFar: 130,
    ambient: 0.5,
    starCount: 3500,
    sunColor: '#f2e7d5',
    rimColor: '#7a8aa0',
    showBrokenShip: true,
    platforms: [],
    parts: [
      { id: 1, pos: [WORLD.enginePart.x, gy(WORLD.enginePart.x, WORLD.enginePart.z, 0.9), WORLD.enginePart.z], color: '#e8a34c', name: 'Engine Core' },
      { id: 2, pos: [WORLD.navPart.x, gy(WORLD.navPart.x, WORLD.navPart.z, 0.9), WORLD.navPart.z], color: '#5fb8ad', name: 'Navigation Crystal' },
      { id: 3, pos: [WORLD.hyperPart.x, gy(WORLD.hyperPart.x, WORLD.hyperPart.z, 0.9), WORLD.hyperPart.z], color: '#e8c96a', name: 'Hyperdrive' },
    ],
    crystals: [
      { pos: [WORLD.cave.x - 3.4, gy(WORLD.cave.x - 3.4, WORLD.cave.z - 1.8, 0.2), WORLD.cave.z - 1.8], color: '#d29a52' },
      { pos: [WORLD.cave.x + 3.8, gy(WORLD.cave.x + 3.8, WORLD.cave.z + 2.4, 0.2), WORLD.cave.z + 2.4], color: '#5fae9f' },
      { pos: [WORLD.cave.x + 1.2, gy(WORLD.cave.x + 1.2, WORLD.cave.z - 4.2, 0.2), WORLD.cave.z - 4.2], color: '#c2a878' },
      { pos: [WORLD.cave.x - 1.5, gy(WORLD.cave.x - 1.5, WORLD.cave.z + 3.6, 0.2), WORLD.cave.z + 3.6], color: '#5fae9f' },
      { pos: [18, gy(18, -10, 0.2), -10], color: '#d29a52' },
      { pos: [-16, gy(-16, 16, 0.2), 16], color: '#c2a878' },
    ],
    energyCore: { pos: [WORLD.cave.x, gy(WORLD.cave.x, WORLD.cave.z, 1.3), WORLD.cave.z], color: '#e8a34c' },
    enemies: [
      { id: 'c1', type: 'crawler', pos: [10, gy(10, 10), 10] },
      { id: 'c2', type: 'crawler', pos: [-18, gy(-18, 8), 8] },
      { id: 'c3', type: 'crawler', pos: [-20, gy(-20, -16), -16] },
      { id: 'w1', type: 'wasp', pos: [2, gy(2, -12, 2.5), -12] },
      { id: 'w2', type: 'wasp', pos: [20, gy(20, -14, 2.5), -14] },
      { id: 's1', type: 'spitter', pos: [WORLD.cave.x + 3, gy(WORLD.cave.x + 3, WORLD.cave.z + 4), WORLD.cave.z + 4] },
      { id: 's2', type: 'spitter', pos: [4, gy(4, -26), -26] },
      { id: 'b1', type: 'brute', pos: [-14, gy(-14, -14), -14] },
    ],
    boss: { id: 'boss', pos: [WORLD.ruins.x, gy(WORLD.ruins.x, WORLD.ruins.z), WORLD.ruins.z], hp: 48 },
    pickups: [
      { id: 'p1', pos: [8, gy(8, 14, 0.4), 14], type: 'ammo' },
      { id: 'p2', pos: [-10, gy(-10, 22, 0.4), 22], type: 'health' },
      { id: 'p3', pos: [2, gy(2, -8, 0.4), -8], type: 'ammo' },
      { id: 'p4', pos: [WORLD.cave.x + 2, gy(WORLD.cave.x + 2, WORLD.cave.z + 6, 0.4), WORLD.cave.z + 6], type: 'health' },
      { id: 'p5', pos: [18, gy(18, -22, 0.4), -22], type: 'ammo' },
      { id: 'p6', pos: [2, gy(2, -30, 0.4), -30], type: 'health' },
    ],
    oxygenStations: [
      { pos: [4, gy(4, 20), 20] },
      { pos: [-17, gy(-17, -13), -13] },
      { pos: [15, gy(15, -19), -19] },
    ],
    checkpoints: [
      { id: 'c1', pos: [6, gy(6, 16), 16] },
      { id: 'c2', pos: [0, gy(0, -2), -2] },
      { id: 'c3', pos: [-18, gy(-18, -15), -15] },
      { id: 'c4', pos: [16, gy(16, -20), -20] },
    ],
    // Escape portal right at the ship's nose (ship rotated 0.7 rad).
    portal: { pos: [-3.7, gy(-3.7, 21, 2), 21] },
    // Circular obstacles (player + enemy push-out): ship hull, ruin pillars/arch posts.
    obstacles: [
      { x: WORLD.ship.x, z: WORLD.ship.z, r: 2.7 },
      { x: WORLD.ruins.x - 4.6, z: WORLD.ruins.z - 3.6, r: 0.85 },
      { x: WORLD.ruins.x + 5.3, z: WORLD.ruins.z - 3.4, r: 0.85 },
      { x: WORLD.ruins.x - 5.2, z: WORLD.ruins.z - 5, r: 0.95 },
      { x: WORLD.ruins.x + 5.4, z: WORLD.ruins.z + 4.6, r: 0.85 },
      { x: WORLD.ruins.x - 3.1, z: WORLD.ruins.z - 6.2, r: 0.75 },
      { x: WORLD.ruins.x + 3.1, z: WORLD.ruins.z - 6.2, r: 0.75 },
    ],
  },
}

export const MAP_ORDER = ['open_world']
