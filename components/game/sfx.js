// Lightweight Web Audio synthesis with global volume
let ctx = null
let masterVol = 1
const getCtx = () => {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { return null }
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export const setSfxVolume = (v) => { masterVol = Math.max(0, Math.min(1, v)) }
export const getSfxVolume = () => masterVol

const tone = (freq, dur, type = 'sine', vol = 0.15, slide = 0) => {
  const c = getCtx()
  if (!c || masterVol <= 0) return
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, c.currentTime)
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), c.currentTime + dur)
  const v = vol * masterVol
  gain.gain.setValueAtTime(0.0001, c.currentTime)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), c.currentTime + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur)
  osc.connect(gain).connect(c.destination)
  osc.start()
  osc.stop(c.currentTime + dur + 0.02)
}

export const sfx = {
  jump: () => tone(420, 0.18, 'square', 0.08, 180),
  collect: () => {
    tone(660, 0.12, 'triangle', 0.12)
    setTimeout(() => tone(880, 0.14, 'triangle', 0.12), 70)
    setTimeout(() => tone(1320, 0.18, 'triangle', 0.12), 140)
  },
  win: () => {
    const notes = [523, 659, 784, 1047]
    notes.forEach((n, i) => setTimeout(() => tone(n, 0.25, 'triangle', 0.15), i * 120))
    setTimeout(() => tone(1568, 0.6, 'sine', 0.18), 480)
  },
  start: () => tone(880, 0.18, 'triangle', 0.1, 220),
  land: () => tone(120, 0.08, 'sine', 0.06),
  hurt: () => tone(180, 0.22, 'sawtooth', 0.16, -90),
  pickup: () => { tone(900, 0.1, 'sine', 0.12); setTimeout(() => tone(1400, 0.12, 'sine', 0.12), 50) },
  bossRoar: () => { tone(120, 0.5, 'sawtooth', 0.18, -40); setTimeout(() => tone(80, 0.6, 'square', 0.14, -30), 200) },
}
