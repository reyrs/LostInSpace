// Procedural PBR-style textures generated on canvas — no external assets,
// no network fetches, deterministic per seed. Grayscale maps are tinted
// by material color so each biome keeps its own palette.
import * as THREE from 'three'

const cache = new Map()

function mulberry(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c
}

function toTexture(canvas, repeat = 3) {
  // THREE is imported lazily by callers on the client; here we return the
  // canvas and let threeCanvasTexture wrap it (avoids SSR document access).
  return { canvas, repeat }
}

function stoneCanvas(seed, size = 512) {
  const key = `stone-${seed}`
  if (cache.has(key)) return cache.get(key)
  const rand = mulberry(seed * 7919 + 13)
  const c = makeCanvas(size, size)
  const g = c.getContext('2d')
  g.fillStyle = '#a89d8d'; g.fillRect(0, 0, size, size)
  // large tonal blotches
  for (let i = 0; i < 220; i++) {
    const x = rand() * size, y = rand() * size, r = 20 + rand() * 90
    const v = 118 + Math.floor(rand() * 70)
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, `rgba(${v},${v - 6},${v - 16},${0.10 + rand() * 0.16})`)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  }
  // pebble speckle
  for (let i = 0; i < 9000; i++) {
    const v = 70 + Math.floor(rand() * 120)
    g.fillStyle = `rgba(${v},${v},${v - 8},${0.15 + rand() * 0.3})`
    g.fillRect(rand() * size, rand() * size, 1 + rand() * 2.5, 1 + rand() * 2.5)
  }
  // cracks
  g.strokeStyle = 'rgba(38,34,30,0.5)'; g.lineWidth = 1.2
  for (let i = 0; i < 26; i++) {
    let x = rand() * size, y = rand() * size
    g.beginPath(); g.moveTo(x, y)
    const steps = 4 + Math.floor(rand() * 8)
    for (let s = 0; s < steps; s++) { x += (rand() - 0.5) * 70; y += (rand() - 0.5) * 70; g.lineTo(x, y) }
    g.stroke()
  }
  // strata bands
  for (let i = 0; i < 10; i++) {
    const y = rand() * size
    g.fillStyle = `rgba(60,54,46,${0.05 + rand() * 0.08})`
    g.fillRect(0, y, size, 2 + rand() * 8)
  }
  const out = toTexture(c, 2)
  cache.set(key, out)
  return out
}

function metalCanvas(seed, size = 512) {
  const key = `metal-${seed}`
  if (cache.has(key)) return cache.get(key)
  const rand = mulberry(seed * 104729 + 7)
  const c = makeCanvas(size, size)
  const g = c.getContext('2d')
  g.fillStyle = '#9aa0a3'; g.fillRect(0, 0, size, size)
  const panel = size / 4
  for (let px = 0; px < 4; px++) for (let py = 0; py < 4; py++) {
    const v = 132 + Math.floor(rand() * 44)
    g.fillStyle = `rgb(${v},${v + 3},${v + 6})`
    g.fillRect(px * panel + 2, py * panel + 2, panel - 4, panel - 4)
    g.fillStyle = 'rgba(255,255,255,0.10)'
    g.fillRect(px * panel + 2, py * panel + 2, panel - 4, 6)
    g.fillStyle = 'rgba(0,0,0,0.22)'
    g.fillRect(px * panel + 2, (py + 1) * panel - 8, panel - 4, 6)
    // rivets
    g.fillStyle = 'rgba(40,42,44,0.8)'
    const inset = 12
    ;[[inset, inset], [panel - inset, inset], [inset, panel - inset], [panel - inset, panel - inset]].forEach(([x, y]) => {
      g.beginPath(); g.arc(px * panel + x, py * panel + y, 3, 0, Math.PI * 2); g.fill()
    })
  }
  // scratches + grime
  for (let i = 0; i < 160; i++) {
    g.strokeStyle = rand() > 0.5 ? 'rgba(230,235,238,0.25)' : 'rgba(30,32,34,0.28)'
    g.lineWidth = 1
    const x = rand() * size, y = rand() * size, a = rand() * Math.PI, l = 8 + rand() * 60
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
  for (let i = 0; i < 60; i++) {
    const x = rand() * size, y = rand() * size, r = 6 + rand() * 40
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, 'rgba(52,48,42,0.16)'); grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  }
  const out = toTexture(c, 2)
  cache.set(key, out)
  return out
}

function planetCanvas(seed, c1, c2, c3, size = 1024) {
  const key = `planet-${seed}`
  if (cache.has(key)) return cache.get(key)
  const rand = mulberry(seed * 31 + 5)
  const w = size, h = size / 2
  const c = makeCanvas(w, h)
  const g = c.getContext('2d')
  g.fillStyle = c1; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 46; i++) {
    const y = (i / 46) * h + rand() * 8
    g.fillStyle = [c2, c3, c1][i % 3]
    g.globalAlpha = 0.16 + rand() * 0.3
    g.beginPath()
    g.moveTo(0, y)
    for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 9 + (rand() - 0.5) * 6)
    g.lineTo(w, y + 14 + rand() * 22); g.lineTo(0, y + 14 + rand() * 22); g.closePath(); g.fill()
  }
  g.globalAlpha = 1
  // storm spots + polar caps
  for (let i = 0; i < 12; i++) {
    const x = rand() * w, y = rand() * h, r = 14 + rand() * 60
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, 'rgba(235,230,218,0.35)'); grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  }
  const gradTop = g.createLinearGradient(0, 0, 0, h * 0.18)
  gradTop.addColorStop(0, 'rgba(240,238,232,0.85)'); gradTop.addColorStop(1, 'rgba(240,238,232,0)')
  g.fillStyle = gradTop; g.fillRect(0, 0, w, h * 0.18)
  const gradBot = g.createLinearGradient(0, h, 0, h * 0.84)
  gradBot.addColorStop(0, 'rgba(240,238,232,0.7)'); gradBot.addColorStop(1, 'rgba(240,238,232,0)')
  g.fillStyle = gradBot; g.fillRect(0, h * 0.84, w, h * 0.16)
  const out = toTexture(c, 1)
  cache.set(key, out)
  return out
}

function scorchCanvas(size = 256) {
  const key = 'scorch'
  if (cache.has(key)) return cache.get(key)
  const c = makeCanvas(size, size)
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(8,6,5,0.92)')
  grad.addColorStop(0.55, 'rgba(18,14,11,0.62)')
  grad.addColorStop(1, 'rgba(20,16,12,0)')
  g.fillStyle = grad; g.fillRect(0, 0, size, size)
  const rand = mulberry(99)
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(0,0,0,${0.1 + rand() * 0.25})`
    g.fillRect(rand() * size, rand() * size, 2, 2)
  }
  const out = toTexture(c, 1)
  cache.set(key, out)
  return out
}

function heightToNormalCanvas(srcCanvas, strength = 2.2) {
  const w = srcCanvas.width, h = srcCanvas.height
  const src = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data
  const out = makeCanvas(w, h)
  const g = out.getContext('2d')
  const img = g.createImageData(w, h)
  const lum = (x, y) => {
    const xx = (x + w) % w, yy = (y + h) % h
    const i = (yy * w + xx) * 4
    return (src[i] + src[i + 1] + src[i + 2]) / 765
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (lum(x - 1, y) - lum(x + 1, y)) * strength
      const dy = (lum(x, y - 1) - lum(x, y + 1)) * strength
      const inv = 1 / Math.hypot(dx, dy, 1)
      const i = (y * w + x) * 4
      img.data[i] = ((-dx * inv) * 0.5 + 0.5) * 255
      img.data[i + 1] = ((-dy * inv) * 0.5 + 0.5) * 255
      img.data[i + 2] = inv * 255
      img.data[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return out
}

function roughCanvas(seed, base, spread, size = 512) {
  const key = `rough-${seed}-${base}`
  if (cache.has(key)) return cache.get(key)
  const rand = mulberry(seed * 31337 + 17)
  const c = makeCanvas(size, size)
  const g = c.getContext('2d')
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, size, size)
  for (let i = 0; i < 260; i++) {
    const x = rand() * size, y = rand() * size, r = 14 + rand() * 80
    const v = Math.max(40, Math.min(255, base + (rand() - 0.5) * 2 * spread))
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, `rgba(${v},${v},${v},${0.25 + rand() * 0.3})`)
    grad.addColorStop(1, 'rgba(128,128,128,0)')
    g.fillStyle = grad
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  }
  for (let i = 0; i < 5000; i++) {
    const v = Math.max(40, Math.min(255, base + (rand() - 0.5) * 2 * spread))
    g.fillStyle = `rgba(${v},${v},${v},0.35)`
    g.fillRect(rand() * size, rand() * size, 2, 2)
  }
  const out = toTexture(c, 2)
  cache.set(key, out)
  return out
}

// Wrap a cached canvas into a THREE texture. Returns null on the server.
// Data maps (normal/roughness) must stay linear — pass { srgb: false }.
export function threeTexture(spec, { srgb = true } = {}) {
  if (typeof document === 'undefined' || !spec) return null
  const tex = new THREE.CanvasTexture(spec.canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(spec.repeat, spec.repeat)
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 8
  return tex
}

export function stoneNormalTex(seed = 3) {
  const key = `stone-normal-${seed}`
  if (cache.has(key)) return cache.get(key)
  if (typeof document === 'undefined') return null
  const src = stoneCanvas(seed)
  const out = toTexture(heightToNormalCanvas(src.canvas), 2)
  cache.set(key, out)
  return out
}
export const stoneRoughTex = (seed = 3) => roughCanvas(seed, 205, 42)
export const metalRoughTex = (seed = 4) => roughCanvas(seed, 120, 55)

export const stoneTex = (seed = 1) => stoneCanvas(seed)
export const metalTex = (seed = 1) => metalCanvas(seed)
export const planetTex = (seed, c1, c2, c3) => planetCanvas(seed, c1, c2, c3)
export const scorchTex = () => scorchCanvas()
