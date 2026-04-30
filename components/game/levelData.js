// Platform layout: { pos: [x,y,z], size: [w,h,d], color }
export const PLATFORMS = [
  // Center main platform with broken ship
  { pos: [0, 0, 0], size: [12, 1, 12], color: '#3a3a52' },
  // Surrounding floating platforms
  { pos: [16, 2, 4], size: [6, 1, 6], color: '#4a3a5a' },
  { pos: [-14, 4, -6], size: [5, 1, 5], color: '#3a4a5a' },
  { pos: [8, 6, -16], size: [5, 1, 5], color: '#5a3a4a' },
  { pos: [-10, 3, 14], size: [6, 1, 6], color: '#3a5a4a' },
  { pos: [22, 8, -8], size: [4, 1, 4], color: '#6a4a3a' },
  // Stepping stones (gentler height progression)
  { pos: [10, 1.2, 6], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [13, 1.6, 0], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [-7, 1.5, 5], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [-11, 2.5, 0], size: [3.2, 1, 3.2], color: '#404060' },
  // Path to purple Plasma Cell at (8, 6, -16): smoother climb
  { pos: [4, 1.6, -7], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [5, 3.2, -11], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [7, 4.8, -14], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [-4, 1.8, 9], size: [3.2, 1, 3.2], color: '#404060' },
  // Path to orange Warp Drive at (22, 8, -8)
  { pos: [16, 4.2, -2], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [19, 6, -5], size: [3.2, 1, 3.2], color: '#404060' },
  { pos: [21, 7.4, -6.5], size: [3.2, 1, 3.2], color: '#404060' },
];

// 5 collectible parts placed on platforms (above platform surface)
export const PARTS = [
  { id: 1, pos: [16, 3.2, 4], color: '#ffcc33', name: 'Engine Core' },
  { id: 2, pos: [-14, 5.2, -6], color: '#33ccff', name: 'Navigation Crystal' },
  { id: 3, pos: [8, 7.2, -16], color: '#ff66cc', name: 'Plasma Cell' },
  { id: 4, pos: [-10, 4.2, 14], color: '#66ff99', name: 'Oxygen Tank' },
  { id: 5, pos: [22, 9.2, -8], color: '#ff6633', name: 'Warp Drive' },
];
