'use client'
import { Component, useEffect, useRef, useState, Suspense } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars, Environment as SceneEnvironment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, DepthOfField, BrightnessContrast, HueSaturation, Sepia } from '@react-three/postprocessing'
import * as THREE from 'three'
import Player from '@/components/game/Player'
import Platform from '@/components/game/Platform'
import Part from '@/components/game/Part'
import BrokenShip from '@/components/game/BrokenShip'
import RepairedShip from '@/components/game/RepairedShip'
import FollowCamera from '@/components/game/FollowCamera'
import GameEnvironment from '@/components/game/Environment'
import ParticleBurst from '@/components/game/ParticleBurst'
import Enemy from '@/components/game/Enemy'
import Bullets, { EnemyBullets } from '@/components/game/Bullets'
import OxygenStation from '@/components/game/OxygenStation'
import Portal from '@/components/game/Portal'
import Checkpoint from '@/components/game/Checkpoint'
import Crystal from '@/components/game/Crystal'
import EnergyCore from '@/components/game/EnergyCore'
import Pickup from '@/components/game/Pickup'
import Boss from '@/components/game/Boss'
import UltimateBeam from '@/components/game/UltimateBeam'
import { MAPS, MAP_ORDER } from '@/components/game/maps'
import { sfx, setSfxVolume, setBusVolume } from '@/components/game/sfx'
import {
  Rocket, Navigation, Wind, Zap, RotateCcw, Settings, X, Volume2, Mouse,
  Move, ArrowUp, Crosshair, Skull, Gauge, Lock, Flame,
} from 'lucide-react'

const MAX_OXYGEN = 100
const OXYGEN_DRAIN = 1.05
const HURT_DRAIN = 18
const MAG_SIZE = 30
const FIRE_INTERVAL = 115 // ms between automatic shots
const RELOAD_MS = 1150

class CanvasErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (this.state.error) {
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0a09] text-center px-6">
          <div className="max-w-md">
            <div className="text-amber-400 text-sm tracking-[0.25em] uppercase mb-3">Graphics unavailable</div>
            <h2 className="text-2xl font-bold text-stone-100 mb-3">WebGL could not start</h2>
            <p className="text-stone-400 text-sm mb-6">Lost in Space needs WebGL for its 3D view. Try a recent browser with hardware acceleration enabled.</p>
            <button onClick={() => window.location.reload()} className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm">Retry</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function rosterLabel(enemies) {
  const counts = {}
  ;(enemies || []).forEach((e) => { counts[e.type] = (counts[e.type] || 0) + 1 })
  return Object.entries(counts).map(([t, n]) => `${t}${n > 1 ? ` ×${n}` : ''}`).join(' · ')
}

export default function Page() {
  const [screen, setScreen] = useState('start')
  const [currentMapId, setCurrentMapId] = useState('open_world')
  const [unlocked, setUnlocked] = useState({ open_world: true })
  const [mapState, setMapState] = useState({ collected: {}, energyFound: false, repaired: false, checkpoints: {} })
  const [oxygen, setOxygen] = useState(MAX_OXYGEN)
  const [mag, setMag] = useState(MAG_SIZE)
  const [reserve, setReserve] = useState(60)
  const [reloading, setReloading] = useState(false)
  const [bursts, setBursts] = useState([])
  const [enemiesAlive, setEnemiesAlive] = useState({})
  const [pickupsTaken, setPickupsTaken] = useState({})
  const [bossAlive, setBossAlive] = useState(false)
  const [bossHp, setBossHp] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [volume, setVolumeState] = useState(0.7)
  const [mouseSens, setMouseSens] = useState(0.005)
  const [quality, setQuality] = useState('auto')
  const [cameraMode, setCameraMode] = useState('tps')
  const [ultMeter, setUltMeter] = useState(30)
  const [reduceShake, setReduceShake] = useState(false)
  const [calmAudio, setCalmAudio] = useState(false)
  const [audioBus, setAudioBus] = useState({ weapon: 0.9, world: 0.85, ui: 0.8, amb: 0.7 })
  const [score, setScore] = useState(0)
  const [lastScore, setLastScore] = useState(0)
  const [damageFlash, setDamageFlash] = useState(false)
  const [hud, setHud] = useState({ ads: false, moving: false, jetting: false, sprinting: false, fuel: 1, dashCd: 0, spread: 14, hitKind: null, hitAge: 9999, killAge: 9999 })

  const bossHpRef = useRef(48)
  const shakeRef = useRef(0)
  const sunLightRef = useRef(null)
  const obstaclesRef = useRef([])
  const lastHitSfxRef = useRef(0)
  const keys = useRef({ w: false, a: false, s: false, d: false, space: false, shift: false, dash: false })
  const playerRef = useRef(null)
  const cameraAngle = useRef(Math.PI)
  const cameraPitch = useRef(0.34)
  const mobileInput = useRef({ x: 0, y: 0, jump: false, jet: false, dash: false })
  const platformsRef = useRef([])
  const spawnRef = useRef([0, 3, 4])
  const bulletsRef = useRef(Array.from({ length: 48 }, () => ({ alive: false, life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3() })))
  const enemyProjectilesRef = useRef(Array.from({ length: 40 }, () => ({ alive: false, life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), radius: 0.16, dmg: 10, grav: 0 })))
  const enemyRegistryRef = useRef({})
  const combatRef = useRef({ ads: false, recoil: 0, shotId: 0, moving: false, sprinting: false, jetting: false, grounded: true, fuel: 1, dashCd: 0, slide: 0, landDip: 0, hitKind: null, hitAt: 0, killAt: 0, ult: { phase: 'idle', t: 0 } })
  const magRef = useRef(MAG_SIZE)
  const ultMeterRef = useRef(30)
  const reserveRef = useRef(60)
  const reloadingRef = useRef(false)
  const reloadTimerRef = useRef(null)
  const triggerHeldRef = useRef(false)
  const lastShotRef = useRef(0)
  const dryClickAtRef = useRef(0)
  const screenRef = useRef('start')
  const bossAliveRef = useRef(false)
  const enemiesAliveRef = useRef({})
  const currentMapRef = useRef('open_world')
  const damageTimerRef = useRef(null)
  const tmpMuzzle = useRef(new THREE.Vector3())
  const tmpAim = useRef(new THREE.Vector3())
  const [isMobile, setIsMobile] = useState(false)

  const map = MAPS[currentMapId]

  const setMagBoth = (v) => { magRef.current = v; setMag(v) }
  const setReserveBoth = (v) => { reserveRef.current = v; setReserve(v) }

  useEffect(() => {
    try {
      const s = localStorage.getItem('lis_progress')
      if (s) {
        const d = JSON.parse(s)
        if (d.unlocked) setUnlocked({ open_world: true, ...d.unlocked })
      }
    } catch {}
  }, [])

  useEffect(() => { try { localStorage.setItem('lis_progress', JSON.stringify({ unlocked })) } catch {} }, [unlocked])
  useEffect(() => { setIsMobile(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth < 768) }, [])
  useEffect(() => { screenRef.current = screen; bossAliveRef.current = bossAlive; enemiesAliveRef.current = enemiesAlive; currentMapRef.current = currentMapId }, [screen, bossAlive, enemiesAlive, currentMapId])

  useEffect(() => {
    platformsRef.current = map.platforms
    obstaclesRef.current = map.obstacles || []
    spawnRef.current = map.spawn
    setEnemiesAlive(Object.fromEntries(map.enemies.map((e) => [e.id, true])))
    setPickupsTaken({})
    if (map.boss) { setBossAlive(true); bossHpRef.current = map.boss.hp; setBossHp(map.boss.hp) }
    else setBossAlive(false)
  }, [currentMapId, map])

  useEffect(() => { setSfxVolume(volume) }, [volume])

  // Audio buses + Calm preset: loaded once, applied/persisted on change.
  useEffect(() => {
    try {
      const s = localStorage.getItem('lis_audio')
      if (s) {
        const d = JSON.parse(s)
        if (d.bus) setAudioBus((b) => ({ ...b, ...d.bus }))
        if (typeof d.calm === 'boolean') setCalmAudio(d.calm)
      }
    } catch {}
  }, [])
  useEffect(() => {
    const f = calmAudio ? { weapon: 0.55, world: 0.6, ui: 0.35, amb: 0.5 } : { weapon: 1, world: 1, ui: 1, amb: 1 }
    for (const cat of ['weapon', 'world', 'ui', 'amb']) setBusVolume(cat, (audioBus[cat] ?? 0.8) * f[cat])
    try { localStorage.setItem('lis_audio', JSON.stringify({ bus: audioBus, calm: calmAudio })) } catch {}
  }, [audioBus, calmAudio])
  useEffect(() => () => { if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current) }, [])

  // Stop all input + jetpack when leaving gameplay / opening settings
  useEffect(() => {
    if (settingsOpen || screen !== 'playing') {
      keys.current = { w: false, a: false, s: false, d: false, space: false, shift: false, dash: false }
      triggerHeldRef.current = false
      combatRef.current.ads = false
      mobileInput.current.x = 0; mobileInput.current.y = 0; mobileInput.current.jump = false; mobileInput.current.jet = false; mobileInput.current.dash = false
      sfx.jetpack(false)
      if (combatRef.current.ult) combatRef.current.ult.phase = 'idle'
      sfx.ultBeam(false)
    }
  }, [settingsOpen, screen])

  const toggleCameraMode = () => {
    setCameraMode((m) => (m === 'fps' ? 'tps' : 'fps'))
    sfx.uiClick()
  }

  const gainUlt = (amount) => {
    const ult = combatRef.current.ult
    if (ult && ult.phase !== 'idle') return
    const prev = ultMeterRef.current
    const next = Math.max(0, Math.min(100, prev + amount))
    ultMeterRef.current = next
    setUltMeter(next)
    if (prev < 100 && next >= 100) sfx.ultReady()
  }
  const castUlt = () => {
    const ult = combatRef.current.ult
    if (!ult || ult.phase !== 'idle' || ultMeterRef.current < 100) return
    ultMeterRef.current = 0
    setUltMeter(0)
    ult.phase = 'charge'
    ult.t = 0
    triggerHeldRef.current = false
    sfx.ultCharge()
  }

  const startReload = () => {
    if (reloadingRef.current || magRef.current >= MAG_SIZE || reserveRef.current <= 0) return
    reloadingRef.current = true
    setReloading(true)
    sfx.reload()
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current)
    reloadTimerRef.current = setTimeout(() => {
      const need = MAG_SIZE - magRef.current
      const take = Math.min(need, reserveRef.current)
      setMagBoth(magRef.current + take)
      setReserveBoth(reserveRef.current - take)
      reloadingRef.current = false
      setReloading(false)
    }, RELOAD_MS)
  }

  const fireBullet = () => {
    const now = performance.now()
    if (now - lastShotRef.current < FIRE_INTERVAL) return
    if (!playerRef.current?.position || reloadingRef.current) return
    if (combatRef.current.ult?.phase && combatRef.current.ult.phase !== 'idle') return
    if (magRef.current <= 0) {
      if (now - dryClickAtRef.current > 280) { dryClickAtRef.current = now; sfx.dryFire() }
      startReload()
      return
    }
    const slot = bulletsRef.current.find((b) => !b.alive)
    if (!slot) return
    lastShotRef.current = now

    const p = playerRef.current.position
    const combat = combatRef.current
    // Muzzle world position (falls back to chest height)
    if (playerRef.current.muzzle?.current) playerRef.current.muzzle.current.getWorldPosition(tmpMuzzle.current)
    else tmpMuzzle.current.set(p.x, p.y + 1.35, p.z)

    const a = cameraAngle.current
    const pitchA = cameraPitch.current
    const cosP = Math.cos(pitchA)
    const aimDir = new THREE.Vector3(Math.sin(a) * cosP, -Math.sin(pitchA), Math.cos(a) * cosP)
    tmpAim.current.copy(tmpMuzzle.current).addScaledVector(aimDir, 36)

    // Aim assist: snap to a registered enemy inside a forward cone
    const ads = !!combat.ads
    const coneDot = ads ? 0.965 : 0.9
    let bestDot = coneDot
    let bestTarget = null
    const registry = enemyRegistryRef.current
    for (const id of Object.keys(registry)) {
      const alive = id === 'boss' ? bossAliveRef.current : enemiesAliveRef.current[id]
      if (!alive) continue
      const ep = registry[id]
      const toE = new THREE.Vector3(ep.x - p.x, (ep.y + 0.2) - (p.y + 1.4), ep.z - p.z)
      const len = toE.length()
      if (len < 0.6 || len > 28 || len < 0.001) continue
      toE.divideScalar(len)
      const dot = aimDir.dot(toE)
      if (dot > bestDot) { bestDot = dot; bestTarget = ep }
    }
    if (bestTarget) tmpAim.current.set(bestTarget.x, bestTarget.y + 0.25, bestTarget.z)

    // Spread: tight when ADS, wide when hip-firing / moving / jetting
    const spread = ads ? 0.006 : combat.jetting ? 0.055 : combat.moving ? 0.038 : 0.02
    const right = new THREE.Vector3().crossVectors(aimDir, new THREE.Vector3(0, 1, 0))
    if (right.lengthSq() > 0.001) right.normalize()
    const up2 = new THREE.Vector3().crossVectors(right, aimDir).normalize()
    tmpAim.current.addScaledVector(right, (Math.random() - 0.5) * 2 * spread * 36)
    tmpAim.current.addScaledVector(up2, (Math.random() - 0.5) * 2 * spread * 36)
    tmpAim.current.y += combat.recoil * 0.25

    const dir = tmpAim.current.clone().sub(tmpMuzzle.current).normalize()
    slot.alive = true
    slot.life = 1.6
    slot.pos.copy(tmpMuzzle.current)
    slot.vel.copy(dir).multiplyScalar(38)

    combat.shotId += 1
    combat.recoil = Math.min(1, combat.recoil + (ads ? 0.16 : 0.3))
    setMagBoth(magRef.current - 1)
    if (magRef.current <= 0) startReload()
    sfx.shoot()
    shakeRef.current = Math.min(0.5, shakeRef.current + (ads ? 0.03 : 0.06))
  }

  // Automatic fire while trigger held
  useEffect(() => {
    if (screen !== 'playing' || settingsOpen) return
    const id = setInterval(() => { if (triggerHeldRef.current) fireBullet() }, 55)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, settingsOpen])

  // Keyboard
  useEffect(() => {
    const clearAll = () => {
      keys.current = { w: false, a: false, s: false, d: false, space: false, shift: false, dash: false }
      triggerHeldRef.current = false
      combatRef.current.ads = false
    }
    const down = (e) => {
      const k = e.key.toLowerCase()
      if (k === 'escape' && screen === 'playing') { setSettingsOpen((o) => !o); return }
      if (screen !== 'playing' || settingsOpen) return
      if (k === 'w' || k === 'arrowup') keys.current.w = true
      if (k === 's' || k === 'arrowdown') keys.current.s = true
      if (k === 'a' || k === 'arrowleft') keys.current.a = true
      if (k === 'd' || k === 'arrowright') keys.current.d = true
      if (k === ' ') { keys.current.space = true; e.preventDefault() }
      if (k === 'shift') keys.current.shift = true
      if (k === 'c' || k === 'control') keys.current.dash = true
      if (k === 'r') startReload()
      if (k === 'v') toggleCameraMode()
      if (k === 'q') castUlt()
      if (k === 'e') cameraAngle.current -= 0.08
      if (k === 'f' || k === 'enter') { triggerHeldRef.current = true; fireBullet() }
    }
    const up = (e) => {
      const k = e.key.toLowerCase()
      if (k === 'w' || k === 'arrowup') keys.current.w = false
      if (k === 's' || k === 'arrowdown') keys.current.s = false
      if (k === 'a' || k === 'arrowleft') keys.current.a = false
      if (k === 'd' || k === 'arrowright') keys.current.d = false
      if (k === ' ') keys.current.space = false
      if (k === 'shift') keys.current.shift = false
      if (k === 'c' || k === 'control') keys.current.dash = false
      if (k === 'f' || k === 'enter') triggerHeldRef.current = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clearAll)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clearAll) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, settingsOpen])

  // Mouse: LMB fire (hold), RMB aim, drag rotates camera
  useEffect(() => {
    let isDown = false, lastX = 0, lastY = 0, dragged = false
    const md = (e) => {
      if (settingsOpen || screen !== 'playing' || e.target?.tagName !== 'CANVAS') return
      if (e.button === 0) { isDown = true; lastX = e.clientX; lastY = e.clientY; dragged = false; triggerHeldRef.current = true; fireBullet() }
      if (e.button === 2) { isDown = true; lastX = e.clientX; lastY = e.clientY; combatRef.current.ads = true }
    }
    const mu = (e) => {
      if (e.button === 0) { isDown = false; triggerHeldRef.current = false }
      if (e.button === 2) { isDown = false; combatRef.current.ads = false }
    }
    const mm = (e) => {
      if (!isDown || settingsOpen) return
      const dx = e.clientX - lastX; lastX = e.clientX
      const dy = e.clientY - lastY; lastY = e.clientY
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) { dragged = true; triggerHeldRef.current = false }
      cameraAngle.current -= dx * mouseSens
      cameraPitch.current = Math.max(-0.4, Math.min(1.3, cameraPitch.current + dy * mouseSens * 0.9))
    }
    const cm = (e) => { if (screen === 'playing') e.preventDefault() }
    window.addEventListener('mousedown', md)
    window.addEventListener('mouseup', mu)
    window.addEventListener('mousemove', mm)
    window.addEventListener('contextmenu', cm)
    return () => { window.removeEventListener('mousedown', md); window.removeEventListener('mouseup', mu); window.removeEventListener('mousemove', mm); window.removeEventListener('contextmenu', cm) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, mouseSens, settingsOpen])

  // HUD poll (crosshair spread, hitmarkers, jet/dash state)
  useEffect(() => {
    if (screen !== 'playing') return
    const id = setInterval(() => {
      const c = combatRef.current
      const now = Date.now()
      const spread = Math.min(26, (c.ads ? 5 : 12) + (c.moving && !c.ads ? 5 : 0) + c.recoil * 14 + (c.jetting ? 5 : 0))
      setHud({
        ads: !!c.ads, moving: !!c.moving, jetting: !!c.jetting, sprinting: !!c.sprinting,
        fuel: c.fuel, dashCd: c.dashCd, spread,
        hitKind: c.hitKind, hitAge: now - (c.hitAt || 0), killAge: now - (c.killAt || 0),
      })
    }, 80)
    return () => clearInterval(id)
  }, [screen])

  // Oxygen drain
  useEffect(() => {
    if (screen !== 'playing' || settingsOpen) return
    const id = setInterval(() => {
      setOxygen((o) => {
        const n = Math.max(0, o - OXYGEN_DRAIN * 0.1)
        if (n <= 0) setScreen('dead')
        return n
      })
    }, 100)
    return () => clearInterval(id)
  }, [screen, settingsOpen])

  // Ultimate meter also fills slowly over time
  useEffect(() => {
    if (screen !== 'playing' || settingsOpen) return
    const id = setInterval(() => gainUlt(1.6), 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, settingsOpen])

  const refillOxygen = (delta) => setOxygen((o) => Math.min(MAX_OXYGEN, o + delta * 25))

  const hurtPlayer = (amount = 18, knock = null) => {
    if (!amount || amount <= 0) { shakeRef.current = Math.min(0.65, shakeRef.current + 0.45); return } // telegraph only
    setOxygen((o) => {
      const n = Math.max(0, o - amount)
      if (n <= 0) setScreen('dead')
      return n
    })
    shakeRef.current = Math.min(0.85, shakeRef.current + 0.25 + amount / 60)
    if (knock && (knock.x || knock.z)) {
      const l = Math.hypot(knock.x, knock.z) || 1
      const p = Math.min(22, amount * 0.55)
      combatRef.current.pendingKnock = { x: (knock.x / l) * p, z: (knock.z / l) * p }
    }
    sfx.hurt()
    setDamageFlash(true)
    if (damageTimerRef.current) clearTimeout(damageTimerRef.current)
    damageTimerRef.current = setTimeout(() => setDamageFlash(false), 200)
  }

  const addBurst = (position, color, kind = 'burst') => {
    const id = Date.now() + Math.random()
    setBursts((b) => [...b.slice(-11), { id, position, color, kind }])
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), kind === 'explosion' ? 1200 : 950)
  }

  const onEnemyHit = (kind) => {
    const c = combatRef.current
    c.hitKind = kind
    c.hitAt = Date.now()
    gainUlt(kind === 'headshot' ? 2.4 : kind === 'clang' ? 0.4 : 1.2)
    setBossHp(bossHpRef.current)
    const nowS = performance.now()
    if (nowS - lastHitSfxRef.current > (calmAudio ? 160 : 80)) {
      lastHitSfxRef.current = nowS
      if (kind === 'hit') sfx.hitmarker()
      else if (kind === 'headshot') sfx.headshot()
      else if (kind === 'clang') sfx.clang()
    }
  }

  const handleEnemyDeath = (pos, cfg) => {
    const points = cfg?.score || 100
    setScore((s) => s + points)
    setLastScore(points)
    gainUlt(points >= 400 ? 25 : 9)
    combatRef.current.killAt = Date.now()
    addBurst(pos, cfg?.color || '#ffb35c', 'explosion')
    sfx.explosion(points >= 400)
    setTimeout(() => sfx.killConfirm(), 70)
  }

  const handlePickup = (id, type) => {
    setPickupsTaken((s) => {
      if (s[id]) return s
      sfx.pickup()
      if (type === 'ammo') setReserveBoth(Math.min(240, reserveRef.current + 30))
      else setOxygen((o) => Math.min(MAX_OXYGEN, o + 30))
      return { ...s, [id]: true }
    })
  }

  const resetProgress = () => {
    try { localStorage.removeItem('lis_progress') } catch {}
    setUnlocked({ open_world: true })
    setSettingsOpen(false)
  }

  const handleCollect = (id) => {
    setMapState((s) => {
      if (s.collected[id]) return s
      const part = (map.parts || []).find((p) => p.id === id)
      if (part) addBurst(part.pos, part.color, 'pickup')
      sfx.collect()
      return { ...s, collected: { ...s.collected, [id]: true } }
    })
  }
  const handleEnergyCore = () => {
    setMapState((s) => ({ ...s, energyFound: true }))
    sfx.collect()
    if (map.energyCore) addBurst(map.energyCore.pos, map.energyCore.color, 'pickup')
  }
  const handleCheckpoint = (id, spawn) => {
    setMapState((s) => {
      if (s.checkpoints[id]) return s
      spawnRef.current = spawn
      sfx.checkpoint()
      return { ...s, checkpoints: { ...s.checkpoints, [id]: true } }
    })
  }
  const enterPortal = () => {
    sfx.win()
    const idx = MAP_ORDER.indexOf(currentMapId)
    const next = MAP_ORDER[idx + 1]
    if (!next) { setScreen('win'); return }
    setUnlocked((u) => ({ ...u, [next]: true }))
    setTimeout(() => goToMap(next), 600)
  }
  const goToMap = (id) => {
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current)
    reloadingRef.current = false
    setReloading(false)
    setCurrentMapId(id)
    setMapState({ collected: {}, energyFound: false, repaired: false, checkpoints: {} })
    setOxygen(MAX_OXYGEN)
    setMagBoth(MAG_SIZE)
    setReserveBoth(60)
    setBursts([])
    if (combatRef.current.ult) combatRef.current.ult.phase = 'idle'
    sfx.ultBeam(false)
    bulletsRef.current.forEach((b) => { b.alive = false })
    enemyProjectilesRef.current.forEach((b) => { b.alive = false })
    spawnRef.current = MAPS[id].spawn
    setTimeout(() => playerRef.current?.reset?.(MAPS[id].spawn), 50)
  }

  const startGame = (mapId) => {
    setScore(0)
    goToMap(mapId)
    setScreen('playing')
    sfx.start()
  }
  const respawn = () => {
    setScreen('playing')
    setOxygen(MAX_OXYGEN)
    playerRef.current?.reset?.(spawnRef.current)
  }

  const collectedCount = Object.keys(mapState.collected).length
  let objectiveDone = false
  let objectiveLabel = ''
  {
    const partsDone = collectedCount >= 3
    const coreDone = mapState.energyFound
    objectiveDone = partsDone && coreDone && !bossAlive
    objectiveLabel = `${collectedCount}/3 parts · Core ${coreDone ? 'acquired' : 'missing'}${bossAlive ? ' · Overlord alive' : ''}`
  }

  const bossFrac = map.boss ? Math.max(0, bossHp / map.boss.hp) : 0
  const bossPhase = bossFrac > 0.66 ? 1 : bossFrac > 0.33 ? 2 : 3
  const dpr = quality === 'ultra' ? [1, 2] : quality === 'performance' ? [1, 1.15] : [1, 1.75]
  const ultReady = ultMeter >= 100
  const hitVisible = hud.hitAge < 200 && hud.hitKind && hud.hitKind !== 'kill'
  const killVisible = hud.killAge < 750
  const hitColor = hud.hitKind === 'headshot' ? '#ffb35c' : hud.hitKind === 'clang' ? '#9a938a' : '#f5f1e8'

  return (
    <main className="fixed inset-0 w-full h-full bg-black text-white overflow-hidden select-none">
      <CanvasErrorBoundary>
        <Canvas
          shadows
          dpr={dpr}
          camera={{ position: [0, 7, 13], fov: 60, near: 0.1, far: 520 }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }}
          frameloop={settingsOpen ? 'demand' : 'always'}
        >
          <color attach="background" args={[map.bgColor]} />
          <fog attach="fog" args={[map.bgColor, map.fogNear, map.fogFar]} />
          <hemisphereLight args={['#8fa3b8', '#3a2f26', 0.55]} />
          <ambientLight intensity={map.ambient} />
          <directionalLight
            ref={sunLightRef}
            position={[18, 30, 12]}
            intensity={2.6}
            color={map.sunColor}
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-camera-left={-45}
            shadow-camera-right={45}
            shadow-camera-top={45}
            shadow-camera-bottom={-45}
            shadow-camera-near={1}
            shadow-camera-far={95}
            shadow-bias={-0.00035}
            shadow-normalBias={0.03}
          />
          <directionalLight position={[-18, 12, -14]} intensity={0.7} color={map.rimColor} />
          <SunRig lightRef={sunLightRef} playerRef={playerRef} />
          <Stars radius={130} depth={50} count={map.starCount} factor={4} saturation={0} fade speed={0.4} />

          <SceneEnvironment resolution={512}>
            <color attach="background" args={['#191c1e']} />
            <Lightformer intensity={3.2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[9, 9, 1]} />
            <Lightformer intensity={1.6} position={[-5, 2, -3]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} color="#d8c8a8" />
            <Lightformer intensity={1.2} position={[5, 1, 3]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} color="#9fb4c4" />
          </SceneEnvironment>

          <Suspense fallback={null}>
            <GameEnvironment mapId={currentMapId} platforms={map.platforms} />
            {map.platforms.map((p, i) => (
              <Platform key={i} pos={p.pos} size={p.size} color={p.color} theme={currentMapId} />
            ))}
            {map.crystals?.map((c, i) => (
              <Crystal key={i} pos={c.pos} color={c.color} />
            ))}
            {map.showBrokenShip && <BrokenShip />}
            <RepairedShip active={screen === 'win' && currentMapId === 'space_ruins'} />

            {(map.parts || []).map((part) => (
              <Part key={part.id} pos={part.pos} color={part.color} collected={!!mapState.collected[part.id]} onCollect={() => handleCollect(part.id)} playerRef={playerRef} />
            ))}
            {map.energyCore && (
              <EnergyCore pos={map.energyCore.pos} color={map.energyCore.color} collected={mapState.energyFound} onCollect={handleEnergyCore} playerRef={playerRef} />
            )}

            {map.enemies.map((e) => (
              <Enemy
                key={`${currentMapId}-${e.id}`}
                id={e.id}
                type={e.type}
                spawn={e.pos}
                alive={!!enemiesAlive[e.id]}
                playerRef={playerRef}
                bulletsRef={bulletsRef}
                enemyProjectilesRef={enemyProjectilesRef}
                registryRef={enemyRegistryRef}
                platformsRef={platformsRef}
                onHit={onEnemyHit}
                onHurtPlayer={(d, k) => hurtPlayer(d, k)}
                onDeath={(deathPos, cfg) => { setEnemiesAlive((s) => ({ ...s, [e.id]: false })); handleEnemyDeath(deathPos, cfg) }}
              />
            ))}
            {map.boss && (
              <Boss
                spawn={map.boss.pos}
                alive={bossAlive}
                maxHp={map.boss.hp}
                playerRef={playerRef}
                bulletsRef={bulletsRef}
                enemyProjectilesRef={enemyProjectilesRef}
                registryRef={enemyRegistryRef}
                platformsRef={platformsRef}
                hpRef={bossHpRef}
                onHit={onEnemyHit}
                onHurtPlayer={(d, k) => hurtPlayer(d, k)}
                onDeath={(deathPos, cfg) => { setBossAlive(false); setBossHp(0); handleEnemyDeath(deathPos, cfg) }}
              />
            )}
            {(map.pickups || []).map((pk) => (
              <Pickup key={pk.id} id={pk.id} pos={pk.pos} type={pk.type} taken={!!pickupsTaken[pk.id]} playerRef={playerRef} onTake={handlePickup} />
            ))}
            {map.oxygenStations.map((o, i) => (
              <OxygenStation key={i} pos={o.pos} playerRef={playerRef} onRefill={refillOxygen} />
            ))}
            {map.checkpoints.map((c) => (
              <Checkpoint key={c.id} id={c.id} pos={c.pos} activated={!!mapState.checkpoints[c.id]} playerRef={playerRef} onActivate={handleCheckpoint} />
            ))}
            <Portal key={currentMapId} pos={map.portal.pos} active={objectiveDone} playerRef={playerRef} onEnter={enterPortal} />

            <Bullets bulletsRef={bulletsRef} />
            <EnemyBullets projectilesRef={enemyProjectilesRef} playerRef={playerRef} onHitPlayer={(d, k) => hurtPlayer(d, k)} />
            <UltimateBeam playerRef={playerRef} cameraAngle={cameraAngle} cameraPitch={cameraPitch} combatRef={combatRef} bulletsRef={bulletsRef} shakeRef={shakeRef} />

            <Player playerRef={playerRef} keys={keys} mobileInput={mobileInput} platformsRef={platformsRef} spawnRef={spawnRef} cameraAngle={cameraAngle} cameraPitch={cameraPitch} combatRef={combatRef} cameraMode={cameraMode} obstaclesRef={obstaclesRef} />
            <FollowCamera playerRef={playerRef} cameraAngle={cameraAngle} cameraPitch={cameraPitch} shakeRef={shakeRef} combatRef={combatRef} cinematic={screen !== 'playing'} reduceShake={reduceShake} mode={cameraMode} />
            <CompassUpdater playerRef={playerRef} cameraAngle={cameraAngle} mapState={mapState} mapId={currentMapId} bossAlive={bossAlive} />
            {bursts.map((b) => (<ParticleBurst key={b.id} position={b.position} color={b.color} kind={b.kind} />))}
          </Suspense>

          {quality !== 'performance' && (
            <EffectComposer multisampling={quality === 'ultra' ? 4 : 2}>
              {!isMobile && <DepthOfField focusDistance={0.02} focalRange={0.06} bokehScale={2.2} />}
              <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.72} luminanceSmoothing={0.18} />
              <BrightnessContrast contrast={0.08} brightness={0.015} />
              <HueSaturation saturation={0.12} />
              <Sepia intensity={0.07} />
              <Vignette offset={0.22} darkness={0.58} />
            </EffectComposer>
          )}
        </Canvas>
      </CanvasErrorBoundary>

      {screen === 'playing' && (
        <>
          {/* Objective */}
          <div className="absolute top-3 left-3 pointer-events-none">
            <div className="hud-panel bg-black/55 backdrop-blur-md border-l-2 border-amber-500 px-4 py-2.5">
              <div className="text-[10px] text-stone-400 uppercase tracking-[0.2em]">{map.name}</div>
              <div className="text-sm font-semibold leading-tight text-stone-100">{map.objective}</div>
              <div className="text-xs text-teal-200/80 mt-0.5">{objectiveLabel}{objectiveDone ? ' · Portal active' : ''}</div>
            </div>
          </div>

          {/* Compass + settings */}
          <div className="absolute top-3 right-3 flex items-stretch gap-2">
            <div className="hud-panel bg-black/55 backdrop-blur-md px-3 py-2 flex flex-col items-center justify-center min-w-[68px] pointer-events-none">
              <div className="text-[9px] text-stone-500 uppercase tracking-widest">Objective</div>
              <Navigation id="compass-arrow" className="w-5 h-5 text-amber-400 my-0.5" style={{ transform: 'rotate(0deg)' }} />
              <div id="compass-dist" className="text-[10px] text-stone-300 tabular-nums">— m</div>
            </div>
            <button onClick={() => setSettingsOpen(true)} className="hud-panel bg-black/55 backdrop-blur-md px-3 hover:bg-white/10 border border-white/10" aria-label="Settings">
              <Settings className="w-5 h-5 text-stone-200" />
            </button>
          </div>

          {/* Boss bar */}
          {map.boss && bossAlive && (
            <div className="absolute top-[4.5rem] left-1/2 -translate-x-1/2 hud-panel bg-black/60 backdrop-blur-md border-t-2 border-red-500/70 px-4 py-2 w-[min(420px,82vw)] pointer-events-none">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] mb-1.5">
                <span className="flex items-center gap-1.5 text-red-300"><Skull className="w-3.5 h-3.5" /> Alien Overlord</span>
                <span className="text-stone-400">Phase {bossPhase} · {Math.max(0, bossHp)} HP</span>
              </div>
              <div className="h-2 bg-white/10 overflow-hidden" style={{ clipPath: 'polygon(0 0,100% 0,calc(100% - 6px) 100%,0 100%)' }}>
                <div className="h-full transition-all duration-150" style={{ width: `${Math.max(0, bossFrac * 100)}%`, background: '#e05236' }} />
              </div>
            </div>
          )}

          {/* Crosshair + hitmarker */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="relative" style={{ width: 72, height: 72 }}>
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-stone-100" style={{opacity: hud.ads ? 0 : 0.9}} />
              <div className="absolute left-1/2 w-[2px] h-[10px] bg-stone-100/90" style={{ top: `calc(50% - ${hud.spread + 10}px)` }} />
              <div className="absolute left-1/2 w-[2px] h-[10px] bg-stone-100/90" style={{ bottom: `calc(50% - ${hud.spread + 10}px)` }} />
              <div className="absolute top-1/2 h-[2px] w-[10px] bg-stone-100/90" style={{ left: `calc(50% - ${hud.spread + 10}px)` }} />
              <div className="absolute top-1/2 h-[2px] w-[10px] bg-stone-100/90" style={{ right: `calc(50% - ${hud.spread + 10}px)` }} />
              {hitVisible && (
                <div className="absolute inset-0" style={{ opacity: Math.max(0, 1 - hud.hitAge / 200), transform: `scale(${hud.hitKind === 'headshot' ? 1.25 : 1})` }}>
                  {[45, 135, 225, 315].map((r) => (
                    <div key={r} className="absolute left-1/2 top-1/2 w-[10px] h-[2px]" style={{ background: hitColor, transform: `translate(-50%,-50%) rotate(${r}deg) translateX(13px)` }} />
                  ))}
                </div>
              )}
            </div>
            {killVisible && (
              <div className="absolute left-1/2 top-[54%] -translate-x-1/2 text-center pointer-events-none" style={{ opacity: Math.max(0, 1 - hud.killAge / 750) }}>
                <div className="text-amber-400 font-black tracking-widest text-sm">+{lastScore}</div>
                <div className="text-[10px] text-stone-300 uppercase tracking-[0.25em]">Confirmed</div>
              </div>
            )}
          </div>

          {/* Bottom-left: oxygen / jet / dash */}
          <div className="absolute bottom-3 left-3 flex flex-col gap-2 pointer-events-none w-44 sm:w-56">
            <div className="hud-panel bg-black/55 backdrop-blur-md border-l-2 px-3 py-2" style={{ borderColor: oxygen > 30 ? '#53c8ae' : '#e05236' }}>
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider mb-1">
                <span className="flex items-center gap-1.5 text-teal-200"><Wind className="w-3.5 h-3.5" /> Oxygen</span>
                <span className="tabular-nums text-stone-300">{oxygen.toFixed(0)}</span>
              </div>
              <div className="h-2 bg-white/10" style={{ clipPath: 'polygon(0 0,100% 0,calc(100% - 5px) 100%,0 100%)' }}>
                <div className={`h-full transition-all duration-150 ${oxygen <= 30 ? 'animate-pulse' : ''}`} style={{ width: `${oxygen}%`, background: oxygen > 30 ? '#53c8ae' : '#e05236' }} />
              </div>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[9px] uppercase tracking-wider text-stone-400 w-8">Jet</span>
                <div className="flex-1 h-1 bg-white/10">
                  <div className="h-full" style={{ width: `${hud.fuel * 100}%`, background: '#9fd0ff' }} />
                </div>
                <span className={`text-[9px] uppercase tracking-wider ${hud.dashCd <= 0 ? 'text-amber-400' : 'text-stone-500'}`}>Dash {hud.dashCd <= 0 ? 'Ready' : ''}</span>
              </div>
            </div>
            {!isMobile && (
              <div className="bg-black/45 backdrop-blur-md px-3 py-1.5 text-[10px] text-stone-400 hud-panel">
                <span className="text-stone-100">WASD</span> move · <span className="text-stone-100">Shift</span> sprint · <span className="text-stone-100">C</span> slide · <span className="text-stone-100">Space</span> jump / hold jet · <span className="text-stone-100">RMB</span> aim · <span className="text-stone-100">R</span> reload · <span className="text-stone-100">V</span> camera
              </div>
            )}
          </div>

          {/* Bottom-right: ammo */}
          <div className="absolute bottom-3 right-3 pointer-events-none">
            <div className="hud-panel bg-black/55 backdrop-blur-md border-r-2 border-amber-500 px-4 py-2 text-right">
              <div className="flex items-baseline justify-end gap-2">
                <span className={`text-4xl font-black tabular-nums leading-none ${mag === 0 ? 'text-red-400' : 'text-stone-50'}`}>{mag}</span>
                <span className="text-stone-400 tabular-nums text-sm">/ {reserve}</span>
              </div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-stone-400 mt-1">
                {reloading ? <span className="text-amber-400 animate-pulse">Reloading</span> : mag === 0 ? <span className="text-red-400">{isMobile ? 'Tap FIRE to reload' : 'Press R — Reload'}</span> : `Pulse Rifle · ${cameraMode.toUpperCase()}${isMobile ? '' : ' · V'}`}
              </div>
            </div>
          </div>

          {/* Ultimate meter */}
          {!isMobile && (
            <div className="absolute right-3 bottom-28 pointer-events-none">
              <div className="hud-panel bg-black/55 backdrop-blur-md border-r-2 px-3 py-2 w-44" style={{ borderColor: ultReady ? '#ff3520' : 'rgba(255,255,255,0.18)' }}>
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] mb-1.5">
                  <span className={`flex items-center gap-1.5 ${ultReady ? 'text-red-300' : 'text-stone-400'}`}><Flame className="w-3.5 h-3.5" /> Ultimate</span>
                  <span className={`tabular-nums ${ultReady ? 'text-red-300 font-bold' : 'text-stone-500'}`}>{ultReady ? 'READY · Q' : `${Math.floor(ultMeter)}%`}</span>
                </div>
                <div className={`h-2 bg-white/10 ${ultReady ? 'animate-pulse' : ''}`} style={{ clipPath: 'polygon(0 0,100% 0,calc(100% - 6px) 100%,0 100%)' }}>
                  <div className="h-full transition-all duration-200" style={{ width: `${ultMeter}%`, background: ultReady ? '#ff3520' : '#c96a3a' }} />
                </div>
              </div>
            </div>
          )}

          {/* Score */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-none hidden sm:block">
            <div className="text-[10px] uppercase tracking-[0.25em] text-stone-500 text-center">Score</div>
            <div className="text-lg font-bold tabular-nums text-stone-100 text-center leading-none">{score}</div>
          </div>

          {isMobile && (
            <MobileControls
              mobileInput={mobileInput}
              cameraAngle={cameraAngle}
              cameraPitch={cameraPitch}
              onFireHold={(held) => { triggerHeldRef.current = held; if (held) fireBullet() }}
              onAds={(ads) => { combatRef.current.ads = ads }}
              onMode={() => toggleCameraMode()}
              onUlt={() => castUlt()}
              ultReady={ultReady}
            />
          )}

          {/* Damage / low-oxygen vignette */}
          <div className="absolute inset-0 pointer-events-none transition-opacity duration-200" style={{ opacity: damageFlash ? 0.85 : oxygen <= 30 ? 0.45 : 0, boxShadow: 'inset 0 0 130px 55px rgba(200,40,30,0.5)' }} />
        </>
      )}

      {/* Settings */}
      {settingsOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setSettingsOpen(false)}>
          <div className="bg-[#141311] border border-white/15 hud-panel p-6 w-[92%] max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-bold flex items-center gap-2 uppercase tracking-wider"><Settings className="w-5 h-5" /> Settings</h2>
              <button onClick={() => setSettingsOpen(false)} className="text-stone-400 hover:text-white" aria-label="Close"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between text-sm mb-2"><span className="flex items-center gap-2 text-stone-300"><Volume2 className="w-4 h-4" /> SFX Volume</span><span className="tabular-nums text-stone-500">{Math.round(volume * 100)}%</span></div>
                <input type="range" min="0" max="100" value={volume * 100} onChange={(e) => setVolumeState(Number(e.target.value) / 100)} className="w-full accent-amber-500" />
              </div>
              <div>
                <div className="flex items-center justify-between text-sm mb-2"><span className="flex items-center gap-2 text-stone-300"><Mouse className="w-4 h-4" /> Mouse Sensitivity</span><span className="tabular-nums text-stone-500">{(mouseSens * 1000).toFixed(1)}</span></div>
                <input type="range" min="2" max="15" step="0.5" value={mouseSens * 1000} onChange={(e) => setMouseSens(Number(e.target.value) / 1000)} className="w-full accent-amber-500" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm mb-2 text-stone-300"><Volume2 className="w-4 h-4" /> Audio Mix</div>
                <button onClick={() => setCalmAudio((c) => !c)} className="w-full flex items-center justify-between px-3 py-2.5 bg-white/5 border border-white/15 text-sm mb-3">
                  <span className="text-stone-300">Calm Audio preset</span>
                  <span className={`w-9 h-5 relative hud-chip ${calmAudio ? 'bg-amber-500' : 'bg-white/15'}`}>
                    <span className="absolute top-0.5 w-4 h-4 bg-stone-100 transition-all" style={{ left: calmAudio ? 18 : 2 }} />
                  </span>
                </button>
                {[['weapon', 'Weapon'], ['world', 'World & Enemies'], ['ui', 'UI & Hitmarkers'], ['amb', 'Ambience & Loops']].map(([cat, label]) => (
                  <div key={cat} className="mb-2.5">
                    <div className="flex items-center justify-between text-xs mb-1"><span className="text-stone-400">{label}</span><span className="tabular-nums text-stone-500">{Math.round((audioBus[cat] ?? 0) * 100)}%</span></div>
                    <input type="range" min="0" max="120" value={Math.round((audioBus[cat] ?? 0) * 100)} onChange={(e) => setAudioBus((b) => ({ ...b, [cat]: Number(e.target.value) / 100 }))} className="w-full accent-amber-500" />
                  </div>
                ))}
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm mb-2 text-stone-300"><Crosshair className="w-4 h-4" /> Camera Mode <span className="ml-auto text-xs text-stone-500">{cameraMode === 'fps' ? 'First person' : 'Third person'}</span></div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[['tps', 'TPS · Over-shoulder'], ['fps', 'FPS · First person']].map(([v, label]) => (
                    <button key={v} onClick={() => { setCameraMode(v); sfx.uiClick() }} className={`py-2 text-xs font-semibold uppercase tracking-wider border ${cameraMode === v ? 'bg-amber-500 text-black border-amber-500' : 'bg-white/5 text-stone-300 border-white/15 hover:bg-white/10'}`}>{label}</button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm mb-2 text-stone-300"><Gauge className="w-4 h-4" /> Graphics Quality</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[['auto', 'Auto'], ['ultra', 'Ultra'], ['performance', 'Lite']].map(([v, label]) => (
                    <button key={v} onClick={() => setQuality(v)} className={`py-2 text-xs font-semibold uppercase tracking-wider border ${quality === v ? 'bg-amber-500 text-black border-amber-500' : 'bg-white/5 text-stone-300 border-white/15 hover:bg-white/10'}`}>{label}</button>
                  ))}
                </div>
              </div>
              <button onClick={() => setReduceShake((r) => !r)} className="w-full flex items-center justify-between px-3 py-2.5 bg-white/5 border border-white/15 text-sm">
                <span className="text-stone-300">Reduced camera shake</span>
                <span className={`w-9 h-5 relative hud-chip ${reduceShake ? 'bg-amber-500' : 'bg-white/15'}`}>
                  <span className="absolute top-0.5 w-4 h-4 bg-stone-100 transition-all" style={{ left: reduceShake ? 18 : 2 }} />
                </span>
              </button>
              <button onClick={resetProgress} className="w-full px-4 py-2.5 bg-red-500/15 border border-red-500/40 text-red-200 hover:bg-red-500/25 text-sm font-semibold">Reset Map Progress</button>
              <button onClick={() => { setSettingsOpen(false); setScreen('start') }} className="w-full px-4 py-2.5 bg-white/10 border border-white/20 text-white hover:bg-white/15 text-sm font-semibold">Back to Map Select</button>
            </div>
          </div>
        </div>
      )}

      {screen === 'start' && (
        <div className="absolute inset-0 bg-black/35 overflow-y-auto">
          <div className="min-h-full flex flex-col justify-end max-w-3xl px-5 sm:px-8 pb-8 pt-16">
            <button onClick={() => setSettingsOpen(true)} className="absolute top-4 right-4 bg-black/55 backdrop-blur-md px-3 py-2.5 border border-white/15 hover:bg-white/10 flex items-center gap-2 text-xs uppercase tracking-wider" aria-label="Settings">
              <Settings className="w-4 h-4" /> Settings
            </button>
            <div className="text-[11px] tracking-[0.3em] uppercase text-amber-400/90 mb-2">Sector 7G — Signal Lost</div>
            <h1 className="text-5xl sm:text-7xl font-black uppercase tracking-tight leading-[0.95] text-stone-50" style={{ textShadow: '0 4px 30px rgba(0,0,0,0.8)' }}>Lost in Space</h1>
            <p className="text-stone-300 mt-3 mb-6 max-w-xl text-sm sm:text-base" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}>
              Crash-landed in one open sector. Explore freely — salvage parts at the crash site, recover the Energy Core in the crystal cave, face the Overlord in the ruins — and escape.
            </p>
            <div className="grid gap-2.5 mb-4 max-w-md">
              {MAP_ORDER.map((id, idx) => {
                const m = MAPS[id]
                const isUnlocked = !!unlocked[id]
                return (
                  <button key={id} disabled={!isUnlocked} onClick={() => isUnlocked && startGame(id)}
                    className={`text-left hud-panel border p-4 transition-all duration-150 ${isUnlocked ? 'bg-black/60 backdrop-blur-md border-white/20 hover:border-amber-500/70 hover:bg-black/75 hover:-translate-y-0.5' : 'bg-black/40 border-white/5 opacity-45 cursor-not-allowed'}`}>
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] mb-1.5">
                      <span className="text-stone-400">{id === 'open_world' ? 'Open World' : `Sector ${idx + 1}`}</span>
                      {!isUnlocked ? <span className="flex items-center gap-1 text-stone-500"><Lock className="w-3 h-3" /> Locked</span> : <span className="text-amber-400">Deploy</span>}
                    </div>
                    <div className="text-lg font-bold text-stone-50">{m.name}</div>
                    <div className="text-xs text-stone-400 mt-0.5">{m.objective}</div>
                    <div className="text-[10px] uppercase tracking-wider text-teal-200/70 mt-2">{rosterLabel(m.enemies)}{m.boss ? ' · boss' : ''}</div>
                  </button>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-stone-300">
              {[
                <span key="1" className="bg-black/55 backdrop-blur px-2.5 py-1.5 border border-white/10 flex items-center gap-1.5"><Move className="w-3.5 h-3.5" /> WASD Move</span>,
                <span key="2" className="bg-black/55 backdrop-blur px-2.5 py-1.5 border border-white/10 flex items-center gap-1.5"><ArrowUp className="w-3.5 h-3.5" /> Shift Sprint · C Slide</span>,
                <span key="3" className="bg-black/55 backdrop-blur px-2.5 py-1.5 border border-white/10 flex items-center gap-1.5"><Rocket className="w-3.5 h-3.5" /> Space Jump · Hold = Jetpack</span>,
                <span key="4" className="bg-black/55 backdrop-blur px-2.5 py-1.5 border border-white/10 flex items-center gap-1.5"><Crosshair className="w-3.5 h-3.5" /> RMB Aim · F / Click Fire</span>,
                <span key="5" className="bg-black/55 backdrop-blur px-2.5 py-1.5 border border-white/10 flex items-center gap-1.5"><Zap className="w-3.5 h-3.5" /> R Reload · Watch O₂</span>,
              ]}
            </div>
            <div className="text-[10px] tracking-[0.25em] uppercase text-stone-500 mt-4">v2.0 Professional Upgrade — WebGL</div>
          </div>
        </div>
      )}

      {screen === 'dead' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="text-center px-6 max-w-md">
            <Skull className="w-16 h-16 mx-auto mb-4 text-red-400" />
            <h1 className="text-5xl font-black uppercase mb-3 text-red-300">Game Over</h1>
            <p className="text-stone-300 mb-6">{oxygen <= 0 ? 'Your oxygen ran out…' : 'You were killed by an alien.'}</p>
            <div className="text-[10px] uppercase tracking-[0.25em] text-stone-500 mb-5">Score {score}</div>
            <div className="flex gap-2 justify-center flex-wrap">
              <button onClick={respawn} className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold flex items-center gap-2"><RotateCcw className="w-4 h-4" />Respawn at Checkpoint</button>
              <button onClick={() => setScreen('start')} className="px-6 py-3 bg-white/10 border border-white/20 text-white font-bold hover:bg-white/20">Map Select</button>
            </div>
          </div>
        </div>
      )}

      {screen === 'win' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/65 backdrop-blur-sm">
          <div className="text-center px-6 max-w-md">
            <Rocket className="w-16 h-16 mx-auto mb-4 text-amber-400" />
            <h1 className="text-5xl font-black uppercase mb-3 text-amber-200">You Escaped!</h1>
            <p className="text-stone-300 mb-3">Three sectors cleared. The Overlord is dead and the ship is away.</p>
            <div className="text-[10px] uppercase tracking-[0.25em] text-stone-400 mb-6">Final score — {score}</div>
            <button onClick={() => setScreen('start')} className="px-8 py-3.5 bg-amber-500 hover:bg-amber-400 text-black font-bold text-lg">Play Again</button>
          </div>
        </div>
      )}
    </main>
  )
}

// Key-light rig: the shadow-casting directional light follows the player so
// the tight shadow frustum stays crisp everywhere in the open world.
function SunRig({ lightRef, playerRef }) {
  const { scene } = useThree()
  useEffect(() => {
    const l = lightRef.current
    if (l && !l.target.parent) scene.add(l.target)
  }, [scene, lightRef])
  useFrame(() => {
    const l = lightRef.current
    const p = playerRef?.current?.position
    if (!l || !p) return
    l.position.set(p.x + 18, p.y + 30, p.z + 12)
    l.target.position.set(p.x, p.y, p.z)
    l.target.updateMatrixWorld()
  })
  return null
}

function CompassUpdater({ playerRef, cameraAngle, mapState, mapId, bossAlive }) {
  const tick = useRef(0)
  useFrame((_, delta) => {
    tick.current += delta
    if (tick.current < 0.06) return
    tick.current = 0
    const p = playerRef?.current?.position
    if (!p) return
    const m = MAPS[mapId]
    const targets = []
    if (m.parts) m.parts.forEach((pt) => { if (!mapState.collected[pt.id]) targets.push({ pos: pt.pos }) })
    if (m.energyCore && !mapState.energyFound) targets.push({ pos: m.energyCore.pos })
    const partsDone = Object.keys(mapState.collected).length >= 3
    const coreDone = mapState.energyFound || !m.energyCore
    if (partsDone && coreDone) {
      if (m.boss && bossAlive) targets.push({ pos: m.boss.pos })
      else targets.push({ pos: m.portal.pos })
    }
    let nearest = null
    for (const t of targets) {
      const dx = t.pos[0] - p.x, dz = t.pos[2] - p.z
      const d = Math.hypot(dx, dz)
      if (d < 0.01) continue
      if (!nearest || d < nearest.d) nearest = { dx, dz, d }
    }
    const arrow = typeof document !== 'undefined' ? document.getElementById('compass-arrow') : null
    const dist = typeof document !== 'undefined' ? document.getElementById('compass-dist') : null
    if (!arrow) return
    if (!nearest) { arrow.style.opacity = '0.3'; if (dist) dist.textContent = '—'; return }
    arrow.style.opacity = '1'
    const a = cameraAngle.current
    const projForward = nearest.dx * Math.sin(a) + nearest.dz * Math.cos(a)
    const projRight = -nearest.dx * Math.cos(a) + nearest.dz * Math.sin(a)
    arrow.style.transform = `rotate(${(Math.atan2(projRight, projForward) * 180 / Math.PI).toFixed(1)}deg)`
    if (dist) dist.textContent = `${nearest.d.toFixed(1)} m`
  })
  return null
}

function MobileControls({ mobileInput, cameraAngle, cameraPitch, onFireHold, onAds, onMode, onUlt, ultReady }) {
  const stickRef = useRef(null)
  const knobRef = useRef(null)
  const activeId = useRef(null)
  const camActiveId = useRef(null)
  const camLastX = useRef(0)
  const camLastY = useRef(0)
  const [adsOn, setAdsOn] = useState(false)
  const [modeLabel, setModeLabel] = useState('TPS')

  const handleStart = (e) => { const t = e.changedTouches[0]; activeId.current = t.identifier; updateStick(t.clientX, t.clientY) }
  const handleMove = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === activeId.current) updateStick(t.clientX, t.clientY)
      if (t.identifier === camActiveId.current) {
        const dx = t.clientX - camLastX.current; camLastX.current = t.clientX
        const dy = t.clientY - camLastY.current; camLastY.current = t.clientY
        cameraAngle.current -= dx * 0.008
        if (cameraPitch) cameraPitch.current = Math.max(-0.4, Math.min(1.3, cameraPitch.current + dy * 0.007))
      }
    }
  }
  const handleEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === activeId.current) { activeId.current = null; if (knobRef.current) knobRef.current.style.transform = `translate(0px,0px)`; mobileInput.current.x = 0; mobileInput.current.y = 0 }
      if (t.identifier === camActiveId.current) camActiveId.current = null
    }
  }
  const updateStick = (cx, cy) => {
    if (!stickRef.current) return
    const r = stickRef.current.getBoundingClientRect()
    const ccx = r.left + r.width / 2, ccy = r.top + r.height / 2
    let dx = cx - ccx, dy = cy - ccy
    const max = r.width / 2 - 20
    const len = Math.hypot(dx, dy)
    if (len > max) { dx = dx / len * max; dy = dy / len * max }
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px,${dy}px)`
    mobileInput.current.x = dx / max; mobileInput.current.y = dy / max
  }
  const camTouchStart = (e) => { const t = e.changedTouches[0]; camActiveId.current = t.identifier; camLastX.current = t.clientX; camLastY.current = t.clientY }
  const btn = "w-14 h-14 hud-chip bg-black/50 border border-white/25 backdrop-blur-md text-white font-bold text-[10px] uppercase tracking-wider active:bg-amber-500/60 touch-none flex items-center justify-center"

  return (
    <>
      <div ref={stickRef} onTouchStart={handleStart} onTouchMove={handleMove} onTouchEnd={handleEnd} onTouchCancel={handleEnd}
        className="absolute bottom-44 left-4 w-28 h-28 rounded-full bg-white/5 border border-white/25 backdrop-blur-md touch-none flex items-center justify-center">
        <div ref={knobRef} className="w-12 h-12 rounded-full bg-white/30 border border-white/40" />
      </div>
      <div className="absolute bottom-40 right-4 flex flex-col items-end gap-2.5">
        <button onTouchStart={(e) => { e.preventDefault(); onUlt() }} className={`${btn} ${ultReady ? 'bg-red-500/70 border-red-300 animate-pulse' : 'opacity-60'}`}>Ult</button>
        <button onTouchStart={(e) => { e.preventDefault(); onMode(); setModeLabel((m) => (m === 'FPS' ? 'TPS' : 'FPS')) }} className={btn}>{modeLabel}</button>
        <button onTouchStart={(e) => { e.preventDefault(); const v = !adsOn; setAdsOn(v); onAds(v) }} className={`${btn} ${adsOn ? 'bg-amber-500/70 border-amber-300' : ''}`}>Aim</button>
        <button onTouchStart={(e) => { e.preventDefault(); onFireHold(true) }} onTouchEnd={() => onFireHold(false)} onTouchCancel={() => onFireHold(false)} className={`${btn} w-16 h-16 border-red-300/60 active:bg-red-500/60`}>Fire</button>
        <div className="flex gap-2.5">
          <button onTouchStart={(e) => { e.preventDefault(); mobileInput.current.dash = true }} className={btn}>Dash</button>
          <button onTouchStart={(e) => { e.preventDefault(); mobileInput.current.jet = true }} onTouchEnd={() => { mobileInput.current.jet = false }} onTouchCancel={() => { mobileInput.current.jet = false }} className={btn}>Jet</button>
          <button onTouchStart={(e) => { e.preventDefault(); mobileInput.current.jump = true }} onTouchEnd={() => { mobileInput.current.jump = false }} onTouchCancel={() => { mobileInput.current.jump = false }} className={btn}>Jump</button>
        </div>
      </div>
      <div onTouchStart={camTouchStart} onTouchMove={handleMove} onTouchEnd={handleEnd} onTouchCancel={handleEnd}
        className="absolute top-24 right-0 bottom-56 w-1/2 touch-none" />
    </>
  )
}
