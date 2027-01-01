'use client'
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { sfx } from './sfx'
import { terrainHeight } from '@/lib/terrain'

export const ENEMY_TYPES = {
  crawler: { hp: 3, speed: 3.7, range: 15, radius: 1.1, height: 1.4, headY: 0.55, bodyY: 0.72, damage: 14, score: 100, color: '#ff8a4a' },
  wasp: { hp: 2, speed: 4.4, range: 18, radius: 0.9, height: 1.1, headY: 0.42, bodyY: 2.35, damage: 9, score: 150, color: '#ffd9a0' },
  spitter: { hp: 4, speed: 2.2, range: 17, radius: 1.05, height: 1.7, headY: 1.05, bodyY: 0.92, damage: 14, score: 200, color: '#c8d47a' },
  brute: { hp: 11, speed: 1.75, range: 16, radius: 1.55, height: 2.9, headY: 1.85, bodyY: 1.55, damage: 26, score: 400, color: '#ff7a5c' },
}

function dampAngle(cur, target, lambda, dt) {
  let diff = target - cur
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return cur + diff * (1 - Math.exp(-lambda * dt))
}

export default function Enemy({
  id, spawn, type = 'crawler', alive, playerRef, bulletsRef, enemyProjectilesRef,
  registryRef, platformsRef, onHurtPlayer, onDeath, onHit,
}) {
  const cfg = ENEMY_TYPES[type] || ENEMY_TYPES.crawler
  const ref = useRef()
  const hitRef = useRef()
  const pos = useRef(new THREE.Vector3(spawn[0], spawn[1] + cfg.bodyY, spawn[2]))
  const hp = useRef(cfg.hp)
  const rotY = useRef(0)
  const flash = useRef(0)
  const knock = useRef(new THREE.Vector3())
  const attackCd = useRef(0)
  const shotCd = useRef(1 + Math.random() * 1.6)
  const lungeT = useRef(0)
  const lungeDir = useRef(new THREE.Vector3())
  const windupT = useRef(0)
  const slamCd = useRef(0)
  const strafeDir = useRef(Math.random() > 0.5 ? 1 : -1)
  const strafeT = useRef(2 + Math.random() * 2)
  const phase = useRef(Math.random() * 10)
  const legRefs = useRef([])
  const rotorRef = useRef()
  const armLRef = useRef()
  const armRRef = useRef()
  const sacRef = useRef()
  const headRef = useRef()
  const hpBarRef = useRef()
  const hpFgRef = useRef()

  useEffect(() => {
    if (registryRef?.current && id) registryRef.current[id] = pos.current
    return () => { if (registryRef?.current && id) delete registryRef.current[id] }
  }, [registryRef, id])

  const fireProjectile = (from, target, speed, radius, dmg, grav, sound) => {
    const list = enemyProjectilesRef?.current
    if (!list) return
    const slot = list.find((b) => !b.alive)
    if (!slot) return
    const dir = new THREE.Vector3(target.x - from.x, target.y - from.y, target.z - from.z).normalize()
    slot.alive = true
    slot.life = 3.2
    slot.pos.copy(from)
    slot.vel.copy(dir).multiplyScalar(speed)
    slot.radius = radius
    slot.dmg = dmg
    slot.grav = grav
    if (sound) sound()
  }

  useFrame((state, delta) => {
    if (!ref.current || !alive) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const p = playerRef?.current?.position
    if (!p) return
    const prevX = pos.current.x
    const prevZ = pos.current.z
    phase.current += dt
    const ph = phase.current

    const dx = p.x - pos.current.x
    const dz = p.z - pos.current.z
    const dist = Math.hypot(dx, dz) || 0.001
    const sameLevel = Math.abs((p.y + 0.7) - pos.current.y) < 4.5
    const active = dist < cfg.range && sameLevel

    attackCd.current -= dt
    shotCd.current -= dt
    slamCd.current -= dt
    lungeT.current = Math.max(0, lungeT.current - dt)
    windupT.current = Math.max(0, windupT.current - dt)
    flash.current = Math.max(0, flash.current - dt * 7)

    const nX = dx / dist, nZ = dz / dist

    // --- behaviour per type -------------------------------------------------
    if (type === 'wasp') {
      const anchorY = spawn[1] + cfg.bodyY + Math.sin(t * 2.2 + spawn[0]) * 0.22
      if (active) {
        let radial = 0
        if (dist > 8.5) radial = 1
        else if (dist < 5.2) radial = -1
        strafeT.current -= dt
        if (strafeT.current <= 0) { strafeDir.current *= -1; strafeT.current = 2.5 + Math.random() * 2 }
        pos.current.x += (nX * radial - nZ * strafeDir.current * 0.8) * cfg.speed * dt
        pos.current.z += (nZ * radial + nX * strafeDir.current * 0.8) * cfg.speed * dt
        if (shotCd.current <= 0 && dist < 16) {
          shotCd.current = 2.1 + Math.random() * 0.7
          fireProjectile(
            new THREE.Vector3(pos.current.x, pos.current.y - 0.25, pos.current.z),
            new THREE.Vector3(p.x, p.y + 1.1, p.z), 17, 0.16, cfg.damage, 0,
            () => sfx.enemyShoot(Math.max(0.12, 1 - dist / 20))
          )
        }
      } else {
        pos.current.x += (spawn[0] + Math.sin(t * 0.5 + spawn[2]) * 1.6 - pos.current.x) * dt * 0.8
        pos.current.z += (spawn[2] + Math.cos(t * 0.5 + spawn[0]) * 1.6 - pos.current.z) * dt * 0.8
      }
      pos.current.y += (anchorY - pos.current.y) * Math.min(1, dt * 4)
      if (rotorRef.current) rotorRef.current.rotation.y += dt * 42
    } else if (type === 'spitter') {
      if (active) {
        if (dist > 9.5) { pos.current.x += nX * cfg.speed * dt; pos.current.z += nZ * cfg.speed * dt }
        else if (dist < 6) { pos.current.x -= nX * cfg.speed * 0.6 * dt; pos.current.z -= nZ * cfg.speed * 0.6 * dt }
        pos.current.x += -nZ * Math.sin(t * 0.9 + spawn[0]) * 0.7 * dt
        pos.current.z += nX * Math.sin(t * 0.9 + spawn[0]) * 0.7 * dt
        if (shotCd.current <= 0 && dist < 15) {
          shotCd.current = 2.7 + Math.random() * 0.8
          const pv = playerRef.current?.velocity?.current
          const lead = pv ? new THREE.Vector3(p.x + pv.x * 0.35, p.y + 1.15, p.z + pv.z * 0.35) : new THREE.Vector3(p.x, p.y + 1.15, p.z)
          fireProjectile(
            new THREE.Vector3(pos.current.x, pos.current.y + 0.55, pos.current.z),
            lead, 13.5, 0.3, cfg.damage, 5.5,
            () => sfx.spitShoot(Math.max(0.12, 1 - dist / 20))
          )
        }
      } else {
        pos.current.x += (spawn[0] - pos.current.x) * dt * 0.6
        pos.current.z += (spawn[2] - pos.current.z) * dt * 0.6
      }
      // y handled by terrain snap below
      if (sacRef.current) {
        const pulse = 1 + Math.sin(t * 3.1 + spawn[2]) * 0.07 + (shotCd.current < 0.4 ? 0.1 : 0)
        sacRef.current.scale.setScalar(pulse)
      }
    } else if (type === 'brute') {
      if (active && windupT.current <= 0) {
        if (dist > 2.4) { pos.current.x += nX * cfg.speed * dt; pos.current.z += nZ * cfg.speed * dt }
        if (dist < 3.1 && slamCd.current <= 0) {
          windupT.current = 0.62
          sfx.charge()
        }
      }
      if (windupT.current > 0 && windupT.current - dt <= 0) {
        slamCd.current = 2.4
        sfx.slam()
        if (dist < 3.8) onHurtPlayer?.(cfg.damage, { x: nX, z: nZ })
      }
      const armRaise = windupT.current > 0 ? (0.62 - windupT.current) / 0.62 : 0
      const armDrop = windupT.current > 0 ? 0 : 1
      if (armLRef.current) armLRef.current.rotation.x = -2.1 * armRaise - (1 - armRaise) * 0.15 * (1 - armDrop)
      if (armRRef.current) armRRef.current.rotation.x = -2.1 * armRaise
      pos.current.y = THREE.MathUtils.damp(pos.current.y, terrainHeight(pos.current.x, pos.current.z) + cfg.bodyY - armRaise * 0.12, 8, dt)
      if (attemptSlamContact(dist, active)) { /* handled below */ }
    } else {
      // crawler
      if (active) {
        if (lungeT.current <= 0 && dist < 3 && dist > 1.2 && attackCd.current <= 0) {
          lungeT.current = 0.38
          attackCd.current = 1.5
          lungeDir.current.set(nX, 0, nZ)
        }
        if (lungeT.current > 0) {
          pos.current.x += lungeDir.current.x * 8.5 * dt
          pos.current.z += lungeDir.current.z * 8.5 * dt
        } else if (dist > 1.35) {
          pos.current.x += nX * cfg.speed * dt
          pos.current.z += nZ * cfg.speed * dt
        }
        if (dist < 1.35 && attackCd.current <= 0) {
          attackCd.current = 0.85
          onHurtPlayer?.(cfg.damage, { x: nX, z: nZ })
        }
      } else {
        pos.current.x += (spawn[0] + Math.sin(t * 0.4 + spawn[2]) * 1.2 - pos.current.x) * dt * 0.5
        pos.current.z += (spawn[2] + Math.cos(t * 0.4 + spawn[0]) * 1.2 - pos.current.z) * dt * 0.5
      }
      // y handled by terrain snap below
      legRefs.current.forEach((leg, i) => {
        if (!leg) return
        const off = i === 0 || i === 3 ? 0 : Math.PI
        leg.rotation.x = Math.sin(ph * 11 + off) * 0.55
      })
      if (headRef.current) headRef.current.rotation.x = lungeT.current > 0 ? 0.35 : Math.sin(ph * 5) * 0.08
    }

    function attemptSlamContact(d, act) {
      if (act && d < 1.9 && windupT.current <= 0 && slamCd.current <= 0.2) {
        slamCd.current = 1; onHurtPlayer?.(16, { x: nX, z: nZ }); return true
      }
      return false
    }

    // Open-world ground: snap crawler/spitter onto the terrain surface and
    // keep all ground types inside the valley rim.
    if (type !== 'wasp') {
      if (type === 'crawler' || type === 'spitter') {
        const bob = type === 'crawler' ? Math.abs(Math.sin(ph * 9)) * 0.07 : Math.sin(t * 1.6 + spawn[0]) * 0.05
        const targetY = terrainHeight(pos.current.x, pos.current.z) + cfg.bodyY + bob
        pos.current.y = THREE.MathUtils.damp(pos.current.y, targetY, 10, dt)
      }
      const canStand = (x, z) => Math.hypot(x, z) <= 58
      if (!canStand(pos.current.x, pos.current.z)) {
        if (canStand(prevX, pos.current.z)) pos.current.x = prevX
        else if (canStand(pos.current.x, prevZ)) pos.current.z = prevZ
        else { pos.current.x = prevX; pos.current.z = prevZ }
      }
    }

    // knockback decay
    if (knock.current.lengthSq() > 0.001) {
      pos.current.addScaledVector(knock.current, dt)
      knock.current.multiplyScalar(Math.max(0, 1 - dt * 7))
    }

    const floorY = type === 'wasp' ? spawn[1] + cfg.bodyY - 0.6 : terrainHeight(pos.current.x, pos.current.z) + cfg.bodyY - 0.6
    pos.current.y = Math.max(pos.current.y, floorY)

    rotY.current = dampAngle(rotY.current, Math.atan2(dx, dz), 8, dt)
    ref.current.position.copy(pos.current)
    ref.current.rotation.y = rotY.current
    if (hitRef.current) {
      const s = 1 - flash.current * 0.1
      hitRef.current.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s))
    }

    // health bar (yaw-billboarded)
    if (hpBarRef.current) {
      const cam = state.camera
      hpBarRef.current.rotation.y = Math.atan2(cam.position.x - pos.current.x, cam.position.z - pos.current.z) - rotY.current
      const frac = Math.max(0, hp.current / cfg.hp)
      hpBarRef.current.visible = frac < 1
      if (hpFgRef.current) {
        hpFgRef.current.scale.x = Math.max(0.001, frac)
        hpFgRef.current.position.x = -(1 - frac) * 0.5
      }
    }

    // --- bullet hits ---------------------------------------------------------
    if (bulletsRef?.current) {
      const fwdX = Math.sin(rotY.current), fwdZ = Math.cos(rotY.current)
      for (const b of bulletsRef.current) {
        if (!b.alive) continue
        const bx = b.pos.x - pos.current.x
        const by = b.pos.y - pos.current.y
        const bz = b.pos.z - pos.current.z
        const rr = cfg.radius + 0.25
        if (bx * bx + bz * bz < rr * rr && Math.abs(by) < cfg.height / 2 + 0.45) {
          b.alive = false
          const vlen = b.vel.length() || 1
          const vx = b.vel.x / vlen, vz = b.vel.z / vlen
          let dmg = 1
          let kind = by > cfg.headY ? 'headshot' : 'hit'
          if (type === 'brute' && vx * fwdX + vz * fwdZ < -0.3 && by < cfg.headY) {
            dmg = 0.35
            kind = 'clang'
          }
          if (kind === 'headshot') dmg *= 2
          hp.current -= dmg
          flash.current = 1
          const kb = (type === 'brute' ? 1.4 : 4.6) * (kind === 'headshot' ? 1.6 : 1)
          knock.current.x += vx * kb; knock.current.z += vz * kb
          if (onHit) onHit(kind)
          if (hp.current <= 0) {
            if (onHit) onHit('kill')
            if (onDeath) onDeath([pos.current.x, pos.current.y, pos.current.z], cfg)
          }
          break
        }
      }
    }
  })

  if (!alive) return null

  return (
    <group ref={ref} position={[spawn[0], spawn[1] + cfg.bodyY, spawn[2]]}>
      <group ref={hitRef}>
        {type === 'wasp' && <WaspModel rotorRef={rotorRef} />}
        {type === 'spitter' && <SpitterModel sacRef={sacRef} headRef={headRef} />}
        {type === 'brute' && <BruteModel armLRef={armLRef} armRRef={armRRef} />}
        {(type === 'crawler') && <CrawlerModel legRefs={legRefs} headRef={headRef} />}
      </group>
      {/* Diegetic health bar */}
      <group ref={hpBarRef} position={[0, cfg.height / 2 + 0.45, 0]}>
        <mesh>
          <planeGeometry args={[1.05, 0.11]} />
          <meshBasicMaterial color="#141210" transparent opacity={0.72} depthWrite={false} />
        </mesh>
        <mesh ref={hpFgRef} position={[0, 0, 0.01]}>
          <planeGeometry args={[0.98, 0.07]} />
          <meshBasicMaterial color={cfg.color} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function CrawlerModel({ legRefs, headRef }) {
  const chitin = { color: '#3e2f24', roughness: 0.55, metalness: 0.15, flatShading: true }
  const plate = { color: '#5d4836', roughness: 0.5, metalness: 0.1, flatShading: true }
  const legs = [
    { pos: [0.42, -0.12, 0.42] }, { pos: [-0.42, -0.12, 0.42] },
    { pos: [0.48, -0.12, -0.4] }, { pos: [-0.48, -0.12, -0.4] },
  ]
  return (
    <group>
      <mesh scale={[0.62, 0.5, 0.88]} position={[0, 0.08, -0.28]} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial {...chitin} />
      </mesh>
      <mesh scale={[0.5, 0.42, 0.55]} position={[0, 0.02, 0.38]} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial {...plate} />
      </mesh>
      <group ref={headRef} position={[0, 0, 0.78]}>
        <mesh scale={[0.3, 0.26, 0.36]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial {...chitin} />
        </mesh>
        {[0.17, -0.17].map((x) => (
          <mesh key={x} position={[x, 0.06, 0.3]} rotation={[Math.PI / 2, 0, x > 0 ? -0.25 : 0.25]}>
            <coneGeometry args={[0.07, 0.42, 8]} />
            <meshStandardMaterial {...plate} />
          </mesh>
        ))}
        {[0.12, -0.12].map((x) => (
          <mesh key={x} position={[x, 0.12, 0.28]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color="#3a1c05" emissive="#ff9a3c" emissiveIntensity={2.6} />
          </mesh>
        ))}
      </group>
      {[0.35, 0, -0.4].map((z, i) => (
        <mesh key={i} position={[0, 0.52 - i * 0.04, z]} rotation={[-0.5, 0, 0]} castShadow>
          <coneGeometry args={[0.11 - i * 0.02, 0.42 - i * 0.06, 6]} />
          <meshStandardMaterial {...plate} />
        </mesh>
      ))}
      <mesh position={[0, 0.22, -1.2]} rotation={[-Math.PI / 2.3, 0, 0]} castShadow>
        <coneGeometry args={[0.09, 0.45, 8]} />
        <meshStandardMaterial {...plate} />
      </mesh>
      {legs.map((l, i) => (
        <group key={i} ref={(el) => { legRefs.current[i] = el }} position={l.pos}>
          <mesh position={[Math.sign(l.pos[0]) * 0.3, -0.3, 0]} rotation={[0, 0, Math.sign(l.pos[0]) * 1.0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 0.78, 8]} />
            <meshStandardMaterial {...chitin} />
          </mesh>
          <mesh position={[Math.sign(l.pos[0]) * 0.58, -0.62, 0.05]} rotation={[Math.PI / 2.4, 0, 0]}>
            <coneGeometry args={[0.05, 0.24, 6]} />
            <meshStandardMaterial {...plate} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function WaspModel({ rotorRef }) {
  const hull = { color: '#3f4448', metalness: 0.8, roughness: 0.38 }
  const dark = { color: '#26292c', metalness: 0.85, roughness: 0.35 }
  return (
    <group>
      <mesh scale={[0.44, 0.34, 0.58]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial {...hull} />
      </mesh>
      <mesh position={[0, 0.02, -0.72]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.3, 0.65, 12]} />
        <meshStandardMaterial {...dark} />
      </mesh>
      {/* Sensor head with single optic */}
      <group position={[0, 0.08, 0.52]}>
        <mesh scale={[0.27, 0.23, 0.28]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial {...hull} />
        </mesh>
        <mesh position={[0, 0, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.13, 0.1, 14]} />
          <meshStandardMaterial {...dark} />
        </mesh>
        <mesh position={[0, 0, 0.32]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial color="#2a0d05" emissive="#ff5a3c" emissiveIntensity={2.8} />
        </mesh>
      </group>
      {/* Twin guns */}
      {[0.3, -0.3].map((x) => (
        <group key={x} position={[x, -0.18, 0.35]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.07, 0.55, 10]} />
            <meshStandardMaterial {...dark} />
          </mesh>
          <mesh position={[0, 0, 0.3]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#2a1503" emissive="#ff9a3c" emissiveIntensity={1.8} />
          </mesh>
        </group>
      ))}
      {/* Rotor */}
      <mesh position={[0, 0.38, -0.05]}>
        <cylinderGeometry args={[0.07, 0.09, 0.22, 10]} />
        <meshStandardMaterial {...dark} />
      </mesh>
      <group ref={rotorRef} position={[0, 0.5, -0.05]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.88, 24]} />
          <meshBasicMaterial color="#c8c4b8" transparent opacity={0.1} side={2} depthWrite={false} />
        </mesh>
        {[0, Math.PI / 2].map((r) => (
          <mesh key={r} rotation={[0, r, 0]} castShadow>
            <boxGeometry args={[1.7, 0.02, 0.13]} />
            <meshStandardMaterial color="#1e2022" metalness={0.6} roughness={0.5} />
          </mesh>
        ))}
      </group>
      {/* Antennae */}
      {[0.12, -0.12].map((x) => (
        <mesh key={x} position={[x, 0.3, 0.45]} rotation={[0.7, 0, x > 0 ? -0.3 : 0.3]}>
          <cylinderGeometry args={[0.012, 0.02, 0.5, 6]} />
          <meshStandardMaterial {...dark} />
        </mesh>
      ))}
      <mesh position={[0, -0.3, -0.35]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial color="#2a1503" emissive="#ff9a3c" emissiveIntensity={2.2} />
      </mesh>
      <pointLight color="#ff8a4a" intensity={1.6} distance={4} decay={2} />
    </group>
  )
}

function SpitterModel({ sacRef, headRef }) {
  const hide = { color: '#585c3a', roughness: 0.62, metalness: 0.05, flatShading: true }
  const dark = { color: '#3e422a', roughness: 0.7, metalness: 0.05, flatShading: true }
  return (
    <group>
      <mesh scale={[0.68, 0.56, 0.8]} position={[0, -0.08, -0.1]} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial {...dark} />
      </mesh>
      <mesh ref={sacRef} position={[0, 0.52, -0.18]} castShadow>
        <sphereGeometry args={[0.62, 16, 12]} />
        <meshPhysicalMaterial color="#7d8148" roughness={0.35} metalness={0} transmission={0.3} thickness={1.2} emissive="#5c5c26" emissiveIntensity={0.35} />
      </mesh>
      {[0.3, 0, -0.3].map((x) => (
        <mesh key={x} position={[x, 0.95, -0.2]} rotation={[0.3, 0, x * 0.6]}>
          <coneGeometry args={[0.07, 0.3, 6]} />
          <meshStandardMaterial {...dark} />
        </mesh>
      ))}
      <group ref={headRef} position={[0, 0.32, 0.62]}>
        <mesh scale={[0.38, 0.32, 0.4]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial {...hide} />
        </mesh>
        <mesh position={[0, 0.08, 0.42]} rotation={[1.15, 0, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.17, 0.5, 10]} />
          <meshStandardMaterial {...hide} />
        </mesh>
        <mesh position={[0, 0.22, 0.58]}>
          <sphereGeometry args={[0.1, 10, 10]} />
          <meshStandardMaterial color="#3a2c05" emissive="#d8b95a" emissiveIntensity={2} />
        </mesh>
        {[0.2, -0.2].map((x) => (
          <group key={x} position={[x, 0.28, 0.15]}>
            <mesh rotation={[x > 0 ? 0.3 : -0.3, 0, x > 0 ? -0.35 : 0.35]}>
              <cylinderGeometry args={[0.025, 0.035, 0.34, 6]} />
              <meshStandardMaterial {...dark} />
            </mesh>
            <mesh position={[x > 0 ? 0.08 : -0.08, 0.2, 0.05]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshStandardMaterial color="#2a1c05" emissive="#e8b93c" emissiveIntensity={2.4} />
            </mesh>
          </group>
        ))}
      </group>
      {[0.55, -0.55].map((x) => [0.4, -0.45].map((z) => (
        <mesh key={`${x}${z}`} position={[x, -0.55, z]} rotation={[0, 0, x > 0 ? -0.5 : 0.5]} castShadow>
          <cylinderGeometry args={[0.06, 0.1, 0.65, 8]} />
          <meshStandardMaterial {...dark} />
        </mesh>
      )))}
    </group>
  )
}

function BruteModel({ armLRef, armRRef }) {
  const armor = { color: '#5d564c', roughness: 0.5, metalness: 0.45, flatShading: true }
  const hide = { color: '#4a4038', roughness: 0.75, metalness: 0.05, flatShading: true }
  const legs = [
    { pos: [0.38, -0.55, 0.05] }, { pos: [-0.38, -0.55, 0.05] },
  ]
  return (
    <group>
      {legs.map((l, i) => (
        <group key={i} position={l.pos}>
          <mesh position={[0, -0.42, 0]} castShadow>
            <cylinderGeometry args={[0.21, 0.16, 0.85, 10]} />
            <meshStandardMaterial {...hide} />
          </mesh>
          <mesh position={[0, -0.9, 0.08]} castShadow>
            <boxGeometry args={[0.34, 0.18, 0.55]} />
            <meshStandardMaterial {...armor} />
          </mesh>
        </group>
      ))}
      <mesh scale={[1.02, 0.95, 0.8]} position={[0, 0.35, 0]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial {...hide} />
      </mesh>
      {/* Frontal armor plate — weakens shots from the front */}
      <mesh position={[0, 0.42, 0.72]} rotation={[0.22, 0, 0]} castShadow>
        <RoundedBox args={[1.35, 1.25, 0.22]} radius={0.08} smoothness={2}>
          <meshStandardMaterial {...armor} />
        </RoundedBox>
      </mesh>
      <mesh position={[0, 0.42, 0.86]}>
        <boxGeometry args={[1.1, 0.1, 0.04]} />
        <meshStandardMaterial color="#33302a" metalness={0.6} roughness={0.45} />
      </mesh>
      {/* Back core (full damage from behind / headshots) */}
      <mesh position={[0, 0.55, -0.78]}>
        <sphereGeometry args={[0.3, 14, 12]} />
        <meshStandardMaterial color="#2a1206" emissive="#ff7a3c" emissiveIntensity={2.4} />
      </mesh>
      <mesh position={[0, 1.32, -0.15]} rotation={[-0.4, 0, 0]} castShadow>
        <coneGeometry args={[0.18, 0.7, 6]} />
        <meshStandardMaterial {...armor} />
      </mesh>
      {/* Head */}
      <group position={[0, 1.12, 0.38]}>
        <mesh scale={[0.4, 0.36, 0.42]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial {...hide} />
        </mesh>
        {[0.16, -0.16].map((x) => (
          <mesh key={x} position={[x, 0.08, 0.36]}>
            <boxGeometry args={[0.17, 0.05, 0.03]} />
            <meshStandardMaterial color="#2a0d05" emissive="#ff8a3c" emissiveIntensity={3} />
          </mesh>
        ))}
        <mesh position={[0, -0.14, 0.38]}>
          <boxGeometry args={[0.3, 0.12, 0.04]} />
          <meshStandardMaterial color="#241d16" roughness={0.8} />
        </mesh>
      </group>
      {/* Shoulder pauldrons */}
      {[1.02, -1.02].map((x) => (
        <mesh key={x} position={[x, 0.82, 0]} scale={[0.5, 0.38, 0.55]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial {...armor} />
        </mesh>
      ))}
      {/* Arms (slam animation pivots) */}
      <group ref={armRRef} position={[1.05, 0.68, 0.05]}>
        <mesh position={[0, -0.62, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.15, 1.25, 10]} />
          <meshStandardMaterial {...hide} />
        </mesh>
        <mesh position={[0, -1.3, 0.05]} castShadow>
          <sphereGeometry args={[0.3, 12, 10]} />
          <meshStandardMaterial {...armor} />
        </mesh>
        {[0.16, 0, -0.16].map((x) => (
          <mesh key={x} position={[x, -1.62, 0.12]} rotation={[0.7, 0, 0]}>
            <coneGeometry args={[0.055, 0.3, 6]} />
            <meshStandardMaterial color="#8a7a5e" roughness={0.4} metalness={0.3} flatShading />
          </mesh>
        ))}
      </group>
      <group ref={armLRef} position={[-1.05, 0.68, 0.05]}>
        <mesh position={[0, -0.62, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.15, 1.25, 10]} />
          <meshStandardMaterial {...hide} />
        </mesh>
        <mesh position={[0, -1.3, 0.05]} castShadow>
          <sphereGeometry args={[0.3, 12, 10]} />
          <meshStandardMaterial {...armor} />
        </mesh>
        {[0.16, 0, -0.16].map((x) => (
          <mesh key={x} position={[x, -1.62, 0.12]} rotation={[0.7, 0, 0]}>
            <coneGeometry args={[0.055, 0.3, 6]} />
            <meshStandardMaterial color="#8a7a5e" roughness={0.4} metalness={0.3} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  )
}
