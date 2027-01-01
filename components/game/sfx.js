// Layered procedural SFX through a master compressor + generated
// convolution reverb. Every sound is built from noise, sub thumps and
// metallic partials stacked together — no single-oscillator beeps.

let ctx = null
let master = null
let verbIn = null
let comp = null
let noiseBuf = null
let masterVol = 0.7
let jetNodes = null
let ultNodes = null
// Per-category buses (Weapon / World / UI / Ambience) feeding master, so the
// mix can be balanced per category instead of one blunt master fader.
const busVol = { weapon: 0.9, world: 0.85, ui: 0.8, amb: 0.7 }
const busNodes = {}

function ensure() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = masterVol
      comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -24
      comp.knee.value = 22
      comp.ratio.value = 5
      comp.attack.value = 0.003
      comp.release.value = 0.22
      master.connect(comp).connect(ctx.destination)
      for (const cat of ['weapon', 'world', 'ui', 'amb']) {
        const bg = ctx.createGain()
        bg.gain.value = busVol[cat]
        bg.connect(master)
        busNodes[cat] = bg
      }
      // Generated impulse-response reverb (1.6s decaying noise)
      const len = Math.floor(ctx.sampleRate * 1.6)
      const imp = ctx.createBuffer(2, len, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = imp.getChannelData(ch)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6)
      }
      const verb = ctx.createConvolver()
      verb.buffer = imp
      verbIn = ctx.createGain()
      verbIn.gain.value = 0.5
      verbIn.connect(verb).connect(master)
      // shared noise buffer
      const nlen = ctx.sampleRate * 2
      noiseBuf = ctx.createBuffer(1, nlen, ctx.sampleRate)
      const nd = noiseBuf.getChannelData(0)
      for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1
    } catch { return null }
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export const setSfxVolume = (v) => {
  masterVol = Math.max(0, Math.min(1, v))
  if (master && ctx) master.gain.setTargetAtTime(masterVol, ctx.currentTime, 0.03)
}
export const getSfxVolume = () => masterVol
export const setBusVolume = (cat, v) => {
  if (!(cat in busVol)) return
  busVol[cat] = Math.max(0, Math.min(1.2, v))
  if (busNodes[cat] && ctx) busNodes[cat].gain.setTargetAtTime(busVol[cat], ctx.currentTime, 0.03)
}

// Route a finished source gain to master (+ a per-source reverb send).
// The send taps the SOURCE, never master: tapping master created a new
// permanent master→reverb edge on every sound, and since the reverb returns
// into master, each shot raised the feedback-loop gain until it howled,
// clipped (crackle) and pegged the CPU. Per-source sends die with the
// source gain (see the onended disconnects below), so nothing accumulates.
function connectOut(g, verbAmount = 0, cat = 'world') {
  g.connect(busNodes[cat] || master)
  if (verbAmount > 0 && verbIn) {
    const send = ctx.createGain()
    send.gain.value = verbAmount
    g.connect(send)
    send.connect(verbIn)
  }
}

function tone({ f = 440, f1 = null, dur = 0.15, type = 'sine', vol = 0.15, at = 0, verb = 0, cat = 'world' }) {
  if (!ensure()) return
  const t0 = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(20, f), t0)
  if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  connectOut(g, verb, cat)
  osc.onended = () => { try { g.disconnect() } catch {} }
  osc.start(t0); osc.stop(t0 + dur + 0.05)
}

function noise({ dur = 0.2, vol = 0.2, at = 0, filter = 'lowpass', f = 1000, f1 = null, q = 0.8, verb = 0, rate = 1, cat = 'world' }) {
  if (!ensure()) return
  const t0 = ctx.currentTime + at
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf
  src.loop = true
  src.playbackRate.value = rate
  const flt = ctx.createBiquadFilter()
  flt.type = filter
  flt.Q.value = q
  flt.frequency.setValueAtTime(Math.max(30, f), t0)
  if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(flt).connect(g)
  connectOut(g, verb, cat)
  src.onended = () => { try { g.disconnect() } catch {} }
  src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05)
}

function explosionSound(big) {
  const dur = big ? 1.15 : 0.55
  noise({ dur, vol: big ? 0.6 : 0.36, filter: 'lowpass', f: 2600, f1: 70, verb: 0.3 })
  tone({ f: big ? 95 : 120, f1: 30, dur, vol: big ? 0.55 : 0.3, verb: 0.18 })
  noise({ dur: dur * 0.35, vol: 0.25, filter: 'bandpass', f: 900, f1: 200, q: 1.2 })
  for (let i = 0; i < (big ? 6 : 3); i++) {
    noise({ dur: 0.05, vol: 0.1, at: 0.1 + Math.random() * dur * 0.6, filter: 'highpass', f: 3000, rate: 1 + Math.random() })
  }
}

export const sfx = {
  jump: () => {
    tone({ f: 300, f1: 540, dur: 0.16, vol: 0.07 })
    noise({ dur: 0.12, vol: 0.05, filter: 'bandpass', f: 700, f1: 1400 })
  },
  land: () => {
    noise({ dur: 0.16, vol: 0.22, filter: 'lowpass', f: 420, f1: 120 })
    tone({ f: 98, f1: 52, dur: 0.16, vol: 0.16 })
  },
  step: () => noise({ dur: 0.07, vol: 0.06, filter: 'lowpass', f: 620, f1: 220, rate: 0.8 + Math.random() * 0.45 }),
  collect: () => {
    ;[660, 990, 1320].forEach((f, i) => tone({ f, dur: 0.22, type: 'triangle', vol: 0.11, at: i * 0.06, verb: 0.25 }))
    noise({ dur: 0.18, vol: 0.035, filter: 'highpass', f: 6000, at: 0.05 })
  },
  pickup: () => {
    noise({ dur: 0.04, vol: 0.14, filter: 'highpass', f: 2400 })
    tone({ f: 920, f1: 640, dur: 0.1, type: 'triangle', vol: 0.1, at: 0.02 })
    tone({ f: 1760, dur: 0.06, vol: 0.05, at: 0.02 })
  },
  checkpoint: () => {
    tone({ f: 880, dur: 0.3, type: 'sine', vol: 0.1, verb: 0.3 })
    tone({ f: 1320, dur: 0.4, type: 'sine', vol: 0.09, at: 0.12, verb: 0.3 })
  },
  shoot: () => {
    const p = 0.92 + Math.random() * 0.16
    noise({ dur: 0.14, vol: 0.34, filter: 'highpass', f: 1300 * p, f1: 320, verb: 0.18, cat: 'weapon' })
    noise({ dur: 0.045, vol: 0.15, filter: 'bandpass', f: 3200 * p, q: 0.7, cat: 'weapon' })
    tone({ f: 165 * p, f1: 46, dur: 0.12, vol: 0.38, verb: 0.12, cat: 'weapon' })
    tone({ f: 920 * p, f1: 300, dur: 0.035, type: 'sawtooth', vol: 0.07, cat: 'weapon' })
  },
  enemyShoot: (v = 1) => {
    tone({ f: 230, f1: 130, dur: 0.22, type: 'sawtooth', vol: 0.1 * v, verb: 0.15 })
    noise({ dur: 0.18, vol: 0.07 * v, filter: 'lowpass', f: 1900, f1: 500 })
  },
  spitShoot: (v = 1) => {
    noise({ dur: 0.28, vol: 0.16 * v, filter: 'bandpass', f: 950, f1: 280, q: 1.4 })
    tone({ f: 310, f1: 110, dur: 0.24, vol: 0.12 * v })
  },
  uiClick: () => {
    tone({ f: 1800, dur: 0.04, vol: 0.07 })
    tone({ f: 2400, dur: 0.03, vol: 0.04, at: 0.02 })
  },
  dryFire: () => {
    noise({ dur: 0.04, vol: 0.13, filter: 'highpass', f: 2600 })
    tone({ f: 2400, dur: 0.035, type: 'square', vol: 0.05 })
  },
  reload: () => {
    noise({ dur: 0.04, vol: 0.16, filter: 'highpass', f: 2200, at: 0 })
    tone({ f: 1600, dur: 0.03, type: 'square', vol: 0.06, at: 0.01 })
    noise({ dur: 0.07, vol: 0.13, filter: 'bandpass', f: 1100, at: 0.38, q: 2 })
    noise({ dur: 0.04, vol: 0.18, filter: 'highpass', f: 2600, at: 0.82 })
    tone({ f: 2100, dur: 0.04, type: 'square', vol: 0.07, at: 0.84 })
    noise({ dur: 0.05, vol: 0.16, filter: 'highpass', f: 2000, at: 1.08 })
    tone({ f: 1300, f1: 900, dur: 0.06, vol: 0.08, at: 1.1 })
  },
  hitmarker: () => {
    tone({ f: 2150, dur: 0.03, vol: 0.055, cat: 'ui' })
    noise({ dur: 0.025, vol: 0.03, filter: 'highpass', f: 4000, cat: 'ui' })
  },
  headshot: () => {
    tone({ f: 2150, dur: 0.03, vol: 0.07, cat: 'ui' })
    tone({ f: 2900, dur: 0.16, vol: 0.08, at: 0.015, verb: 0.15, cat: 'ui' })
  },
  killConfirm: () => {
    tone({ f: 1560, dur: 0.1, vol: 0.09, cat: 'ui' })
    tone({ f: 2090, dur: 0.16, vol: 0.09, at: 0.07, verb: 0.15, cat: 'ui' })
  },
  clang: () => {
    ;[1240, 1875, 2630].forEach((f, i) => tone({ f, dur: 0.22 - i * 0.04, vol: 0.09 - i * 0.02, verb: 0.25 }))
    noise({ dur: 0.05, vol: 0.1, filter: 'highpass', f: 3500 })
  },
  explosion: (big = false) => explosionSound(big),
  slam: () => explosionSound(false),
  ultCharge: () => {
    tone({ f: 58, f1: 430, dur: 0.9, type: 'sawtooth', vol: 0.1, verb: 0.25 })
    tone({ f: 46, f1: 98, dur: 0.9, vol: 0.2 })
    noise({ dur: 0.9, vol: 0.11, filter: 'bandpass', f: 300, f1: 3400, q: 1.6 })
    noise({ dur: 0.25, vol: 0.05, filter: 'highpass', f: 5000, at: 0.68 })
    tone({ f: 2600, dur: 0.14, vol: 0.1, at: 0.78, verb: 0.3 })
  },
  ultBeamStart: () => {
    explosionSound(true)
    tone({ f: 1400, f1: 90, dur: 0.5, type: 'sawtooth', vol: 0.18, verb: 0.3 })
    noise({ dur: 0.3, vol: 0.18, filter: 'highpass', f: 4200, f1: 900 })
  },
  ultReady: () => {
    tone({ f: 1568, dur: 0.18, vol: 0.1, verb: 0.3 })
    tone({ f: 2349, dur: 0.28, vol: 0.09, at: 0.09, verb: 0.3 })
  },
  ultBeam: (on) => {
    if (!ensure()) return
    if (on) {
      if (ultNodes) return
      const t = ctx.currentTime
      const src = ctx.createBufferSource()
      src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.9
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.55
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.3, t + 0.12)
      src.connect(bp).connect(g)
      connectOut(g, 0.2, 'amb')
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 54
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 57.5
      const og = ctx.createGain(); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.09, t + 0.12)
      o1.connect(og); o2.connect(og); og.connect(busNodes.amb || master)
      src.start(); o1.start(); o2.start()
      ultNodes = { src, o1, o2, g, og }
    } else if (ultNodes) {
      const n = ultNodes
      ultNodes = null
      const t = ctx.currentTime
      n.g.gain.setTargetAtTime(0, t, 0.08)
      n.og.gain.setTargetAtTime(0, t, 0.08)
      setTimeout(() => {
        try { n.src.stop(); n.o1.stop(); n.o2.stop(); n.g.disconnect(); n.og.disconnect() } catch {}
      }, 400)
    }
  },
  charge: () => {
    tone({ f: 58, f1: 230, dur: 0.7, type: 'sawtooth', vol: 0.16, verb: 0.25 })
    noise({ dur: 0.65, vol: 0.05, filter: 'highpass', f: 800, f1: 5000 })
  },
  dash: () => noise({ dur: 0.22, vol: 0.16, filter: 'bandpass', f: 420, f1: 2500, q: 1.1 }),
  jetpack: (on) => {
    if (!ensure()) return
    if (!jetNodes) {
      const src = ctx.createBufferSource()
      src.buffer = noiseBuf; src.loop = true
      const flt = ctx.createBiquadFilter()
      flt.type = 'bandpass'; flt.frequency.value = 720; flt.Q.value = 0.7
      const g = ctx.createGain(); g.gain.value = 0
      src.connect(flt).connect(g)
      g.connect(busNodes.amb || master)
      src.start()
      jetNodes = { src, flt, g }
    }
    const t = ctx.currentTime
    jetNodes.g.gain.setTargetAtTime(on ? 0.045 : 0, t, on ? 0.06 : 0.12)
    jetNodes.flt.frequency.setTargetAtTime(on ? 950 : 600, t, 0.1)
  },
  hurt: () => {
    noise({ dur: 0.18, vol: 0.13, filter: 'lowpass', f: 900, f1: 240 })
    tone({ f: 150, f1: 68, dur: 0.2, type: 'sawtooth', vol: 0.11 })
    tone({ f: 115, f1: 48, dur: 0.22, vol: 0.15 })
  },
  bossRoar: () => {
    tone({ f: 92, f1: 44, dur: 1.15, type: 'sawtooth', vol: 0.2, verb: 0.28 })
    tone({ f: 138, f1: 66, dur: 1.0, type: 'sawtooth', vol: 0.13, verb: 0.22 })
    tone({ f: 56, f1: 30, dur: 1.2, vol: 0.22 })
    noise({ dur: 1.05, vol: 0.2, filter: 'lowpass', f: 520, f1: 140, verb: 0.28 })
  },
  win: () => {
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, dur: 0.5, type: 'triangle', vol: 0.12, at: i * 0.11, verb: 0.35 }))
    noise({ dur: 0.7, vol: 0.03, filter: 'highpass', f: 6500, at: 0.3 })
  },
  start: () => {
    tone({ f: 220, f1: 440, dur: 0.28, vol: 0.1, verb: 0.2 })
    tone({ f: 1320, dur: 0.12, vol: 0.07, at: 0.3, verb: 0.2 })
  },
}

// Backwards-compatible aliases used by older components
sfx.landSurf = sfx.land
