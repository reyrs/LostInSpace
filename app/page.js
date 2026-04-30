'use client'
import { useEffect, useRef, useState, Suspense } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import Player from '@/components/game/Player'
import Platform from '@/components/game/Platform'
import Part from '@/components/game/Part'
import BrokenShip from '@/components/game/BrokenShip'
import RepairedShip from '@/components/game/RepairedShip'
import FollowCamera from '@/components/game/FollowCamera'
import ParticleBurst from '@/components/game/ParticleBurst'
import Enemy from '@/components/game/Enemy'
import Bullets from '@/components/game/Bullets'
import OxygenStation from '@/components/game/OxygenStation'
import Portal from '@/components/game/Portal'
import Checkpoint from '@/components/game/Checkpoint'
import Crystal from '@/components/game/Crystal'
import EnergyCore from '@/components/game/EnergyCore'
import Pickup from '@/components/game/Pickup'
import Boss from '@/components/game/Boss'
import { MAPS, MAP_ORDER } from '@/components/game/maps'
import { sfx, setSfxVolume, getSfxVolume } from '@/components/game/sfx'
import { Rocket, Move, ArrowUp, Navigation, Heart, Wind, Zap, Target, RotateCcw, Settings, X, Volume2, Mouse } from 'lucide-react'

const MAX_OXYGEN = 100
const OXYGEN_DRAIN = 1.6 // per second
const HURT_DRAIN = 18

export default function Page() {
  const [screen, setScreen] = useState('start') // start | playing | win | dead
  const [currentMapId, setCurrentMapId] = useState('crash_site')
  const [unlocked, setUnlocked] = useState({ crash_site: true })
  const [mapState, setMapState] = useState({ collected: {}, energyFound: false, repaired: false, checkpoints: {} })
  const [oxygen, setOxygen] = useState(MAX_OXYGEN)
  const [ammo, setAmmo] = useState(20)
  const [bursts, setBursts] = useState([])
  const [enemiesAlive, setEnemiesAlive] = useState({})
  const [pickupsTaken, setPickupsTaken] = useState({})
  const [bossAlive, setBossAlive] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [volume, setVolumeState] = useState(0.7)
  const [mouseSens, setMouseSens] = useState(0.005)
  const bossHpRef = useRef(8)
  const shakeRef = useRef(0)

  const keys = useRef({ w: false, a: false, s: false, d: false, space: false })
  const playerRef = useRef(null)
  const cameraAngle = useRef(0)
  const mobileInput = useRef({ x: 0, y: 0, jump: false })
  const platformsRef = useRef([])
  const spawnRef = useRef([0, 3, 4])
  const bulletsRef = useRef(Array.from({ length: 24 }, () => ({ alive: false, life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3() })))
  const [isMobile, setIsMobile] = useState(false)

  const map = MAPS[currentMapId]

  // Load progress
  useEffect(() => {
    try {
      const s = localStorage.getItem('lis_progress')
      if (s) {
        const d = JSON.parse(s)
        if (d.unlocked) setUnlocked({ crash_site: true, ...d.unlocked })
      }
    } catch {}
  }, [])

  // Save unlocked maps
  useEffect(() => {
    try { localStorage.setItem('lis_progress', JSON.stringify({ unlocked })) } catch {}
  }, [unlocked])

  useEffect(() => { setIsMobile(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth < 768) }, [])

  // Update platformsRef and spawn when map changes
  useEffect(() => {
    platformsRef.current = map.platforms
    spawnRef.current = map.spawn
    setEnemiesAlive(Object.fromEntries(map.enemies.map((e) => [e.id, true])))
    setPickupsTaken({})
    if (map.boss) { setBossAlive(true); bossHpRef.current = map.boss.hp }
    else setBossAlive(false)
  }, [currentMapId, map])

  // Apply volume to sfx module
  useEffect(() => { setSfxVolume(volume) }, [volume])

  // Clear input state on pause to avoid stuck keys
  useEffect(() => {
    if (settingsOpen) {
      keys.current.w = false; keys.current.a = false; keys.current.s = false; keys.current.d = false; keys.current.space = false
      if (mobileInput.current) { mobileInput.current.x = 0; mobileInput.current.y = 0; mobileInput.current.jump = false }
    }
  }, [settingsOpen])

  // Keyboard
  useEffect(() => {
    const down = (e) => {
      if (screen !== 'playing' || settingsOpen) return
      const k = e.key.toLowerCase()
      if (k === 'escape') { setSettingsOpen(true); return }
      if (k === 'w' || k === 'arrowup') keys.current.w = true
      if (k === 's' || k === 'arrowdown') keys.current.s = true
      if (k === 'a' || k === 'arrowleft') keys.current.a = true
      if (k === 'd' || k === 'arrowright') keys.current.d = true
      if (k === ' ') { keys.current.space = true; e.preventDefault() }
      if (k === 'q') cameraAngle.current += 0.08
      if (k === 'e') cameraAngle.current -= 0.08
      if (k === 'f' || k === 'enter') fireBullet()
    }
    const up = (e) => {
      const k = e.key.toLowerCase()
      if (k === 'w' || k === 'arrowup') keys.current.w = false
      if (k === 's' || k === 'arrowdown') keys.current.s = false
      if (k === 'a' || k === 'arrowleft') keys.current.a = false
      if (k === 'd' || k === 'arrowright') keys.current.d = false
      if (k === ' ') keys.current.space = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [screen, ammo, settingsOpen])

  // Mouse drag rotate camera + click to shoot
  useEffect(() => {
    let isDown = false, lastX = 0, dragged = false
    const md = (e) => { if (settingsOpen) return; isDown = true; lastX = e.clientX; dragged = false }
    const mu = (e) => {
      if (settingsOpen) { isDown = false; return }
      if (isDown && !dragged && screen === 'playing' && e.target?.tagName === 'CANVAS') fireBullet()
      isDown = false
    }
    const mm = (e) => {
      if (!isDown || settingsOpen) return
      const dx = e.clientX - lastX; lastX = e.clientX
      if (Math.abs(dx) > 2) dragged = true
      cameraAngle.current -= dx * mouseSens
    }
    window.addEventListener('mousedown', md)
    window.addEventListener('mouseup', mu)
    window.addEventListener('mousemove', mm)
    return () => { window.removeEventListener('mousedown', md); window.removeEventListener('mouseup', mu); window.removeEventListener('mousemove', mm) }
  }, [screen, ammo, mouseSens, settingsOpen])

  const fireBullet = () => {
    if (!playerRef.current?.position) return
    if (ammo <= 0) return
    const slot = bulletsRef.current.find((b) => !b.alive)
    if (!slot) return
    const a = cameraAngle.current
    const p = playerRef.current.position
    let dir = new THREE.Vector3(Math.sin(a), 0.08, Math.cos(a)).normalize()
    // Aim-assist: snap to nearest alive enemy within a forward cone (~25°)
    const m = MAPS[currentMapId]
    let bestDot = 0.9
    let bestDir = null
    for (const e of m.enemies) {
      if (!enemiesAlive[e.id]) continue
      const ex = e.pos[0] - p.x
      const ey = (e.pos[1] + 0.6) - (p.y + 1.3)
      const ez = e.pos[2] - p.z
      const len = Math.hypot(ex, ey, ez)
      if (len < 0.5 || len > 22) continue
      const nx = ex / len, ny = ey / len, nz = ez / len
      const dot = dir.x * nx + dir.y * ny + dir.z * nz
      if (dot > bestDot) { bestDot = dot; bestDir = new THREE.Vector3(nx, ny, nz) }
    }
    if (bestDir) dir.copy(bestDir)
    slot.alive = true
    slot.life = 1.8
    slot.pos.set(p.x + dir.x * 0.6, p.y + 1.3, p.z + dir.z * 0.6)
    slot.vel.copy(dir).multiplyScalar(22)
    setAmmo((a) => a - 1)
    sfx.jump()
  }

  // Oxygen drain loop
  useEffect(() => {
    if (screen !== 'playing' || settingsOpen) return
    const id = setInterval(() => {
      setOxygen((o) => {
        const n = Math.max(0, o - OXYGEN_DRAIN * 0.1)
        if (n <= 0) { setScreen('dead'); }
        return n
      })
    }, 100)
    return () => clearInterval(id)
  }, [screen, settingsOpen])

  const refillOxygen = (delta) => {
    setOxygen((o) => Math.min(MAX_OXYGEN, o + delta * 25))
  }
  const hurtPlayer = (amount = 18) => {
    setOxygen((o) => {
      const n = Math.max(0, o - amount)
      if (n <= 0) setScreen('dead')
      return n
    })
    shakeRef.current = Math.min(0.6, (shakeRef.current || 0) + 0.4)
    sfx.hurt()
  }
  const handlePickup = (id, type) => {
    setPickupsTaken((s) => {
      if (s[id]) return s
      sfx.pickup()
      if (type === 'ammo') setAmmo((a) => a + 5)
      else setOxygen((o) => Math.min(MAX_OXYGEN, o + 30))
      return { ...s, [id]: true }
    })
  }
  const resetProgress = () => {
    try { localStorage.removeItem('lis_progress') } catch {}
    setUnlocked({ crash_site: true })
    setSettingsOpen(false)
  }

  const handleCollect = (id) => {
    setMapState((s) => {
      if (s.collected[id]) return s
      const next = { ...s, collected: { ...s.collected, [id]: true } }
      const part = (map.parts || []).find((p) => p.id === id)
      if (part) {
        const burstId = Date.now() + Math.random()
        setBursts((b) => [...b, { id: burstId, position: part.pos, color: part.color }])
        setTimeout(() => setBursts((b) => b.filter((x) => x.id !== burstId)), 1000)
      }
      sfx.collect()
      return next
    })
  }
  const handleEnergyCore = () => {
    setMapState((s) => ({ ...s, energyFound: true }))
    sfx.collect()
    const burstId = Date.now()
    setBursts((b) => [...b, { id: burstId, position: map.energyCore.pos, color: map.energyCore.color }])
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== burstId)), 1000)
  }
  const handleCheckpoint = (id, spawn) => {
    setMapState((s) => {
      if (s.checkpoints[id]) return s
      spawnRef.current = spawn
      sfx.start()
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
    setCurrentMapId(id)
    setMapState({ collected: {}, energyFound: false, repaired: false, checkpoints: {} })
    setOxygen(MAX_OXYGEN)
    setAmmo(20)
    setBursts([])
    bulletsRef.current.forEach((b) => { b.alive = false })
    spawnRef.current = MAPS[id].spawn
    setTimeout(() => playerRef.current?.reset?.(MAPS[id].spawn), 50)
  }

  const startGame = (mapId) => {
    goToMap(mapId)
    setScreen('playing')
    sfx.start()
  }
  const respawn = () => {
    setScreen('playing')
    setOxygen(MAX_OXYGEN)
    playerRef.current?.reset?.(spawnRef.current)
  }

  // Objective state per map
  const collectedCount = Object.keys(mapState.collected).length
  let objectiveDone = false
  let objectiveLabel = ''
  if (currentMapId === 'crash_site') {
    objectiveDone = collectedCount >= 3
    objectiveLabel = `${collectedCount}/3 parts`
  } else if (currentMapId === 'alien_cave') {
    objectiveDone = mapState.energyFound
    objectiveLabel = mapState.energyFound ? 'Core acquired' : 'Find Energy Core'
  } else if (currentMapId === 'space_ruins') {
    objectiveDone = collectedCount >= 3 && !bossAlive
    objectiveLabel = `${collectedCount}/3 parts${bossAlive ? ' · Boss alive!' : ''}`
  }

  return (
    <main className="fixed inset-0 w-full h-full bg-black text-white overflow-hidden select-none">
      <Canvas shadows camera={{ position: [0, 8, 12], fov: 60 }} gl={{ antialias: true, powerPreference: 'high-performance' }} dpr={[1, 1.5]} frameloop={settingsOpen ? 'demand' : 'always'}>
        <color attach="background" args={[map.bgColor]} />
        <fog attach="fog" args={[map.bgColor, map.fogNear, map.fogFar]} />
        <ambientLight intensity={map.ambient} />
        <directionalLight position={[15, 25, 10]} intensity={1.0} color={map.sunColor} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
        <directionalLight position={[-15, 10, -10]} intensity={0.3} color={map.rimColor} />
        <Stars radius={120} depth={60} count={map.starCount} factor={4} saturation={0} fade speed={0.4} />

        <Suspense fallback={null}>
          {map.platforms.map((p, i) => (
            <Platform key={i} pos={p.pos} size={p.size} color={p.color} />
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
            <Enemy key={e.id} spawn={e.pos} alive={!!enemiesAlive[e.id]} playerRef={playerRef} bulletsRef={bulletsRef} onHurtPlayer={() => hurtPlayer(HURT_DRAIN)} onDeath={() => setEnemiesAlive((s) => ({ ...s, [e.id]: false }))} />
          ))}
          {map.boss && (
            <Boss spawn={map.boss.pos} alive={bossAlive} playerRef={playerRef} bulletsRef={bulletsRef} hpRef={bossHpRef} onHurtPlayer={(d) => hurtPlayer(d)} onDeath={() => { setBossAlive(false); sfx.win() }} />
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

          <Player playerRef={playerRef} keys={keys} mobileInput={mobileInput} platformsRef={platformsRef} spawnRef={spawnRef} />
          <FollowCamera playerRef={playerRef} cameraAngle={cameraAngle} shakeRef={shakeRef} />
          <CompassUpdater playerRef={playerRef} cameraAngle={cameraAngle} mapState={mapState} mapId={currentMapId} />
          {bursts.map((b) => (<ParticleBurst key={b.id} position={b.position} color={b.color} />))}
        </Suspense>
      </Canvas>

      {screen === 'playing' && (
        <>
          {/* Top HUD */}
          <div className="absolute top-3 left-3 right-3 flex flex-wrap justify-between items-start pointer-events-none gap-2">
            <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-xl px-4 py-2.5 max-w-[60%]">
              <div className="text-[10px] text-cyan-300/80 uppercase tracking-wider font-semibold">{map.name}</div>
              <div className="text-sm font-medium leading-tight">{map.objective}</div>
              <div className="text-xs text-white/60 mt-0.5">{objectiveLabel}{objectiveDone ? ' · Portal active!' : ''}</div>
            </div>
            <div className="flex items-stretch gap-2">
              <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2 flex flex-col items-center justify-center min-w-[72px]">
                <div className="text-[10px] text-white/60 uppercase tracking-wider mb-0.5">Goal</div>
                <div className="relative w-10 h-10 rounded-full border border-white/20 flex items-center justify-center">
                  <Navigation id="compass-arrow" className="w-5 h-5 text-cyan-300" style={{ transform: 'rotate(0deg)', filter: 'drop-shadow(0 0 6px rgba(103,232,249,0.6))' }} />
                </div>
                <div id="compass-dist" className="text-[10px] text-white/70 mt-0.5 tabular-nums">— m</div>
              </div>
              <button onClick={() => setSettingsOpen(true)} className="bg-black/60 backdrop-blur-md border border-white/10 rounded-xl px-3 py-3 hover:bg-white/10 pointer-events-auto">
                <Settings className="w-5 h-5 text-white/80" />
              </button>
            </div>
          </div>

          {/* Boss HP bar */}
          {map.boss && bossAlive && (
            <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-md border border-red-500/30 rounded-xl px-4 py-2 w-72 pointer-events-none">
              <div className="flex items-center gap-2 text-[10px] text-red-300 uppercase tracking-wider mb-1"><Heart className="w-3 h-3" /> Alien Overlord</div>
              <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-red-500 to-pink-500 transition-all" style={{ width: `${Math.max(0, bossHpRef.current) / (map.boss.hp) * 100}%`, boxShadow: '0 0 10px #ff2266' }} />
              </div>
            </div>
          )}

          {/* Bottom-left: Oxygen + Ammo */}
          <div className="absolute bottom-3 left-3 flex flex-col gap-2 pointer-events-none">
            <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2 w-56">
              <div className="flex items-center gap-1.5 text-[10px] text-cyan-300 uppercase tracking-wider mb-1"><Wind className="w-3 h-3" /> Oxygen</div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full transition-all duration-150" style={{ width: `${oxygen}%`, background: oxygen > 30 ? 'linear-gradient(90deg,#22ddff,#22ff99)' : '#ff4466', boxShadow: oxygen <= 30 ? '0 0 10px #ff4466' : 'none' }} />
              </div>
              <div className="text-[10px] text-white/60 mt-0.5 tabular-nums">{oxygen.toFixed(0)} / {MAX_OXYGEN}</div>
            </div>
            <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2 flex items-center gap-2 w-56">
              <Zap className="w-4 h-4 text-yellow-300" />
              <div className="text-sm font-bold tabular-nums">{ammo}</div>
              <div className="text-[10px] text-white/60 uppercase tracking-wider">Blaster</div>
              <div className="ml-auto text-[10px] text-white/50">{isMobile ? 'tap FIRE' : 'F / click'}</div>
            </div>
            {!isMobile && (
              <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 text-[10px] text-white/70">
                <span className="text-white">WASD</span> move · <span className="text-white">Space</span> jump · <span className="text-white">F</span> shoot · <span className="text-white">Drag</span> camera
              </div>
            )}
          </div>

          {/* Crosshair */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-3 h-3 rounded-full border border-cyan-300/70" style={{ filter: 'drop-shadow(0 0 4px #67e8f9)' }} />
          </div>

          {isMobile && <MobileControls mobileInput={mobileInput} cameraAngle={cameraAngle} onFire={fireBullet} />}

          {/* Damage vignette */}
          <div className="absolute inset-0 pointer-events-none transition-opacity duration-300" style={{ opacity: oxygen <= 30 ? 0.5 : 0, boxShadow: 'inset 0 0 120px 60px rgba(255,40,80,0.45)' }} />
        </>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setSettingsOpen(false)}>
          <div className="bg-zinc-900 border border-white/15 rounded-2xl p-6 w-[90%] max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-bold flex items-center gap-2"><Settings className="w-5 h-5" /> Settings</h2>
              <button onClick={() => setSettingsOpen(false)} className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between text-sm mb-2"><span className="flex items-center gap-2 text-white/80"><Volume2 className="w-4 h-4" /> SFX Volume</span><span className="tabular-nums text-white/60">{Math.round(volume * 100)}%</span></div>
                <input type="range" min="0" max="100" value={volume * 100} onChange={(e) => setVolumeState(Number(e.target.value) / 100)} className="w-full accent-cyan-400" />
              </div>
              <div>
                <div className="flex items-center justify-between text-sm mb-2"><span className="flex items-center gap-2 text-white/80"><Mouse className="w-4 h-4" /> Mouse Sensitivity</span><span className="tabular-nums text-white/60">{(mouseSens * 1000).toFixed(1)}</span></div>
                <input type="range" min="2" max="15" step="0.5" value={mouseSens * 1000} onChange={(e) => setMouseSens(Number(e.target.value) / 1000)} className="w-full accent-cyan-400" />
              </div>
              <button onClick={resetProgress} className="w-full px-4 py-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 hover:bg-red-500/30 text-sm font-semibold">Reset Map Progress</button>
              <button onClick={() => { setSettingsOpen(false); setScreen('start') }} className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white hover:bg-white/15 text-sm font-semibold">Back to Map Select</button>
            </div>
          </div>
        </div>
      )}

      {screen === 'start' && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-black/80 via-black/60 to-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="text-center px-6 max-w-2xl py-10">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 mb-6 shadow-2xl shadow-cyan-500/40">
              <Rocket className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight mb-3 bg-gradient-to-r from-white via-cyan-200 to-blue-300 bg-clip-text text-transparent">Lost in Space</h1>
            <p className="text-white/70 mb-8 text-base md:text-lg">Survive 3 maps. Manage your oxygen. Fight aliens. Escape.</p>
            <div className="grid sm:grid-cols-3 gap-3 mb-6">
              {MAP_ORDER.map((id, idx) => {
                const m = MAPS[id]
                const isUnlocked = !!unlocked[id]
                return (
                  <button key={id} disabled={!isUnlocked} onClick={() => isUnlocked && startGame(id)}
                    className={`text-left rounded-xl border p-4 transition-all ${isUnlocked ? 'bg-white/5 border-white/15 hover:bg-white/10 hover:scale-[1.02]' : 'bg-white/[0.02] border-white/5 opacity-50 cursor-not-allowed'}`}>
                    <div className="text-[10px] text-cyan-300 uppercase tracking-wider mb-1">Map {idx + 1}{!isUnlocked && ' · Locked'}</div>
                    <div className="text-lg font-bold mb-1">{m.name}</div>
                    <div className="text-xs text-white/60">{m.objective}</div>
                  </button>
                )
              })}
            </div>
            <div className="text-xs text-white/50 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-white/5 rounded-lg p-2"><Move className="w-3 h-3 inline mr-1" />WASD move</div>
              <div className="bg-white/5 rounded-lg p-2"><ArrowUp className="w-3 h-3 inline mr-1" />Space jump</div>
              <div className="bg-white/5 rounded-lg p-2"><Target className="w-3 h-3 inline mr-1" />F shoot</div>
              <div className="bg-white/5 rounded-lg p-2"><Wind className="w-3 h-3 inline mr-1" />Watch O₂</div>
            </div>
          </div>
        </div>
      )}

      {screen === 'dead' && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-red-950/80 via-black/70 to-black/80 backdrop-blur-sm">
          <div className="text-center px-6 max-w-md">
            <div className="text-7xl mb-4">💀</div>
            <h1 className="text-5xl font-bold mb-3 text-red-300">Game Over</h1>
            <p className="text-white/70 mb-6">{oxygen <= 0 ? 'Your oxygen ran out…' : 'You were killed by an alien.'}</p>
            <div className="flex gap-2 justify-center flex-wrap">
              <button onClick={respawn} className="px-6 py-3 rounded-xl bg-cyan-400 text-black font-bold hover:bg-cyan-300 flex items-center gap-2"><RotateCcw className="w-4 h-4" />Respawn at Checkpoint</button>
              <button onClick={() => setScreen('start')} className="px-6 py-3 rounded-xl bg-white/10 border border-white/20 text-white font-bold hover:bg-white/20">Map Select</button>
            </div>
          </div>
        </div>
      )}

      {screen === 'win' && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-yellow-900/40 via-black/70 to-black/80 backdrop-blur-sm">
          <div className="text-center px-6 max-w-md">
            <div className="text-7xl mb-4 animate-bounce">🚀</div>
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight mb-3 bg-gradient-to-r from-yellow-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">You Escaped!</h1>
            <p className="text-white/70 mb-8">Three maps cleared. The galaxy awaits your next adventure.</p>
            <button onClick={() => setScreen('start')} className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-yellow-300 to-orange-400 text-black font-bold text-lg hover:scale-105">Play Again</button>
          </div>
        </div>
      )}
    </main>
  )
}

function CompassUpdater({ playerRef, cameraAngle, mapState, mapId }) {
  const tick = useRef(0)
  useFrame((state, delta) => {
    tick.current += delta
    if (tick.current < 0.06) return
    tick.current = 0
    const p = playerRef?.current?.position
    if (!p) return
    const m = MAPS[mapId]
    const targets = []
    if (m.parts) m.parts.forEach((pt) => { if (!mapState.collected[pt.id]) targets.push({ pos: pt.pos }) })
    if (m.energyCore && !mapState.energyFound) targets.push({ pos: m.energyCore.pos })
    // If objective done, point at portal
    let objDone = false
    if (mapId === 'crash_site' || mapId === 'space_ruins') objDone = Object.keys(mapState.collected).length >= 3
    if (mapId === 'alien_cave') objDone = mapState.energyFound
    if (objDone) targets.push({ pos: m.portal.pos })
    let nearest = null, bestDist = Infinity
    for (const t of targets) {
      const dx = t.pos[0] - p.x, dz = t.pos[2] - p.z
      const d = Math.hypot(dx, dz)
      if (d < bestDist) { bestDist = d; nearest = { dx, dz, d } }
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

function MobileControls({ mobileInput, cameraAngle, onFire }) {
  const stickRef = useRef(null)
  const knobRef = useRef(null)
  const activeId = useRef(null)
  const camActiveId = useRef(null)
  const camLastX = useRef(0)
  const handleStart = (e) => { const t = e.changedTouches[0]; activeId.current = t.identifier; updateStick(t.clientX, t.clientY) }
  const handleMove = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === activeId.current) updateStick(t.clientX, t.clientY)
      if (t.identifier === camActiveId.current) { const dx = t.clientX - camLastX.current; camLastX.current = t.clientX; cameraAngle.current -= dx * 0.008 }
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
  const camTouchStart = (e) => { const t = e.changedTouches[0]; camActiveId.current = t.identifier; camLastX.current = t.clientX }
  return (
    <>
      <div ref={stickRef} onTouchStart={handleStart} onTouchMove={handleMove} onTouchEnd={handleEnd} onTouchCancel={handleEnd}
        className="absolute bottom-6 left-6 w-28 h-28 rounded-full bg-white/5 border border-white/20 backdrop-blur-md touch-none flex items-center justify-center">
        <div ref={knobRef} className="w-12 h-12 rounded-full bg-white/30 border border-white/40 transition-transform" />
      </div>
      <button onTouchStart={(e) => { e.preventDefault(); mobileInput.current.jump = true }}
        className="absolute bottom-12 right-6 w-16 h-16 rounded-full bg-cyan-400/30 border-2 border-cyan-300/60 backdrop-blur-md text-white font-bold text-xs active:bg-cyan-400/50 touch-none">JUMP</button>
      <button onTouchStart={(e) => { e.preventDefault(); onFire() }}
        className="absolute bottom-32 right-6 w-16 h-16 rounded-full bg-yellow-400/30 border-2 border-yellow-300/60 backdrop-blur-md text-white font-bold text-xs active:bg-yellow-400/50 touch-none">FIRE</button>
      <div onTouchStart={camTouchStart} onTouchMove={handleMove} onTouchEnd={handleEnd} onTouchCancel={handleEnd}
        className="absolute top-24 right-0 bottom-52 w-1/2 touch-none" />
    </>
  )
}
