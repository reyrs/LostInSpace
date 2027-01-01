// Map definitions. Each map is self-contained.
// Platforms: { pos, size, color } — shared island layout, but each biome
// has its own mineral palette, lighting, sky and enemy roster.
// Enemy spawn y = platform top surface. Enemy types:
//   crawler (melee rusher) · wasp (flying shooter) ·
//   spitter (ranged artillery) · brute (armored heavy, slam)

const basePlatforms = [
  { pos: [0, 0, 0], size: [12, 1, 12] },
  { pos: [16, 2, 4], size: [6, 1, 6] },
  { pos: [-14, 4, -6], size: [5, 1, 5] },
  { pos: [8, 6, -16], size: [5, 1, 5] },
  { pos: [-10, 3, 14], size: [6, 1, 6] },
  { pos: [22, 8, -8], size: [4, 1, 4] },
  { pos: [10, 1.2, 6], size: [3.2, 1, 3.2] },
  { pos: [13, 1.6, 0], size: [3.2, 1, 3.2] },
  { pos: [-7, 1.5, 5], size: [3.2, 1, 3.2] },
  { pos: [-11, 2.5, 0], size: [3.2, 1, 3.2] },
  { pos: [4, 1.6, -7], size: [3.2, 1, 3.2] },
  { pos: [5, 3.2, -11], size: [3.2, 1, 3.2] },
  { pos: [7, 4.8, -14], size: [3.2, 1, 3.2] },
  { pos: [-4, 1.8, 9], size: [3.2, 1, 3.2] },
  { pos: [16, 4.2, -2], size: [3.2, 1, 3.2] },
  { pos: [19, 6, -5], size: [3.2, 1, 3.2] },
  { pos: [21, 7.4, -6.5], size: [3.2, 1, 3.2] },
]

const tint = (color) => basePlatforms.map((p, i) => ({ ...p, color: i === 0 ? color.main : (i < 6 ? color.alt : color.stone) }))

export const MAPS = {
  crash_site: {
    id: 'crash_site',
    name: 'Crash Site',
    objective: 'Collect 3 spaceship parts',
    spawn: [0, 3, 4],
    bgColor: '#05070c',
    fogNear: 26,
    fogFar: 105,
    ambient: 0.5,
    starCount: 3500,
    sunColor: '#f2e7d5',
    rimColor: '#7a8aa0',
    showBrokenShip: true,
    platforms: tint({ main: '#7f7668', alt: '#6c6459', stone: '#5b554d' }),
    parts: [
      { id: 1, pos: [16, 3.2, 4], color: '#e8a34c', name: 'Engine Core' },
      { id: 2, pos: [-14, 5.2, -6], color: '#5fb8ad', name: 'Navigation Crystal' },
      { id: 3, pos: [-10, 4.2, 14], color: '#93ad6d', name: 'Oxygen Tank' },
    ],
    enemies: [
      { id: 'a1', type: 'crawler', pos: [-7, 2.0, 5] },
      { id: 'a2', type: 'wasp', pos: [16, 2.5, 4] },
    ],
    pickups: [{ id: 'p1', pos: [10, 1.7, 6], type: 'ammo' }, { id: 'p2', pos: [13, 2.1, 0], type: 'health' }],
    oxygenStations: [{ pos: [0, 0.6, -4] }],
    checkpoints: [{ id: 'c1', pos: [-7, 2.5, 5] }, { id: 'c2', pos: [13, 2.6, 0] }],
    portal: { pos: [5, 2, -4.5] },
  },
  alien_cave: {
    id: 'alien_cave',
    name: 'Alien Cave',
    objective: 'Find the Energy Core',
    spawn: [0, 3, 4],
    bgColor: '#030303',
    fogNear: 16,
    fogFar: 74,
    ambient: 0.5,
    starCount: 250,
    sunColor: '#c8b490',
    rimColor: '#5fae9f',
    showBrokenShip: false,
    platforms: tint({ main: '#57514a', alt: '#47423c', stone: '#3b3733' }),
    crystals: [
      { pos: [10, 2.2, 6], color: '#d29a52' },
      { pos: [-7, 2.3, 5], color: '#5fae9f' },
      { pos: [13, 2.5, 0], color: '#c2a878' },
      { pos: [-11, 3.3, 0], color: '#5fae9f' },
      { pos: [-4, 2.6, 9], color: '#d29a52' },
      { pos: [4, 2.4, -7], color: '#5fae9f' },
      { pos: [-14, 4.8, -6], color: '#c2a878' },
    ],
    energyCore: { pos: [22, 9.8, -8], color: '#e8a34c' },
    enemies: [
      { id: 'b1', type: 'wasp', pos: [10, 1.7, 6] },
      { id: 'b2', type: 'crawler', pos: [-11, 3.0, 0] },
      { id: 'b3', type: 'spitter', pos: [4, 2.1, -7] },
      { id: 'b4', type: 'crawler', pos: [19, 6.5, -5] },
    ],
    pickups: [{ id: 'cp1', pos: [-4, 2.3, 9], type: 'ammo' }, { id: 'cp2', pos: [4, 2.1, -7], type: 'health' }, { id: 'cp3', pos: [-11, 3.0, 0], type: 'ammo' }],
    oxygenStations: [{ pos: [0, 0.6, -4] }, { pos: [-10, 4.0, 14] }],
    checkpoints: [{ id: 'c1', pos: [10, 2.5, 6] }, { id: 'c2', pos: [7, 6.0, -14] }],
    portal: { pos: [5, 2, -4.5] },
  },
  space_ruins: {
    id: 'space_ruins',
    name: 'Space Ruins',
    objective: 'Repair the spaceship and escape',
    spawn: [0, 3, 4],
    bgColor: '#070605',
    fogNear: 24,
    fogFar: 95,
    ambient: 0.42,
    starCount: 4200,
    sunColor: '#ffb37a',
    rimColor: '#8a97a8',
    showBrokenShip: true,
    platforms: tint({ main: '#8d7a62', alt: '#766552', stone: '#635647' }),
    parts: [
      { id: 1, pos: [16, 3.2, 4], color: '#d97b4f', name: 'Plasma Coil' },
      { id: 2, pos: [-14, 5.2, -6], color: '#5fb8ad', name: 'Stabilizer' },
      { id: 3, pos: [22, 9.2, -8], color: '#e8c96a', name: 'Hyperdrive' },
    ],
    enemies: [
      { id: 'r1', type: 'crawler', pos: [10, 1.7, 6] },
      { id: 'r2', type: 'brute', pos: [-10, 3.5, 14] },
      { id: 'r3', type: 'spitter', pos: [7, 5.3, -14] },
      { id: 'r4', type: 'wasp', pos: [16, 4.7, -2] },
      { id: 'r5', type: 'crawler', pos: [-4, 2.3, 9] },
    ],
    boss: { id: 'boss', pos: [0, 0.5, -4], hp: 48 },
    pickups: [{ id: 'rp1', pos: [-4, 2.3, 9], type: 'ammo' }, { id: 'rp2', pos: [13, 2.1, 0], type: 'health' }, { id: 'rp3', pos: [10, 1.7, 6], type: 'ammo' }, { id: 'rp4', pos: [16, 4.7, -2], type: 'health' }],
    oxygenStations: [{ pos: [0, 0.6, -4] }, { pos: [-10, 4.0, 14] }],
    checkpoints: [{ id: 'c1', pos: [13, 2.6, 0] }, { id: 'c2', pos: [-7, 2.5, 5] }],
    portal: { pos: [5, 2, -4.5] },
  },
}

export const MAP_ORDER = ['crash_site', 'alien_cave', 'space_ruins']
