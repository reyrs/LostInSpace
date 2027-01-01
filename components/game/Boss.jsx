'use client'
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { sfx } from './sfx'
import { terrainHeight } from '@/lib/terrain'

function dampAngle(cur, target, lambda, dt) {
  let diff = target - cur
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return cur + diff * (1 - Math.exp(-lambda * dt))
}

// Alien Overlord — three-phase boss:
// P1 (>66%): stalk, single cannon bolts, telegraphed charge dashes.
// P2 (33–66%): faster, 3-round cannon bursts, slam.
// P3 (<33%): enraged — radial projectile rings + rapid aimed fire.
export default function Boss({
  spawn, alive, playerRef, bulletsRef, enemyProjectilesRef, registryRef, platformsRef,
  hpRef, maxHp = 48, onHurtPlayer, onDeath, onHit,
}) {
  const ref = useRef()
  const hitRef = useRef()
  const pos = useRef(new THREE.Vector3(spawn[0], spawn[1] + 2.15, spawn[2]))
  const rotY = useRef(0)
  const flash = useRef(0)
  const phaseRef = useRef(1)
  const shotCd = useRef(1.4)
  const burstLeft = useRef(0)
  const burstT = useRef(0)
  const cannonSide = useRef(1)
  const dashCd = useRef(5)
  const dashWindup = useRef(0)
  const dashT = useRef(0)
  const dashDir = useRef(new THREE.Vector3())
  const slamCd = useRef(0)
  const slamWindup = useRef(0)
  const contactCd = useRef(0)
  const cannonRecoil = useRef(0)
  const phaseWalk = useRef(0)

  const legLRef = useRef()
  const legRRef = useRef()
  const armLRef = useRef()
  const armRRef = useRef()
  const cannonLRef = useRef()
  const cannonRRef = useRef()
  const coreMatRef = useRef()
  const headRef = useRef()
  const tailRef = useRef()

  useEffect(() => {
    if (registryRef?.current) registryRef.current.boss = pos.current
    return () => { if (registryRef?.current) delete registryRef.current.boss }
  }, [registryRef])

  const fireBolt = (from, target, dmg = 12, vol = 1) => {
    const list = enemyProjectilesRef?.current
    if (!list) return
    const slot = list.find((b) => !b.alive)
    if (!slot) return
    const dir = new THREE.Vector3(target.x - from.x, target.y - from.y, target.z - from.z).normalize()
    slot.alive = true; slot.life = 3.4
    slot.pos.copy(from); slot.vel.copy(dir).multiplyScalar(19)
    slot.radius = 0.19; slot.dmg = dmg; slot.grav = 0
    cannonRecoil.current = 1
    sfx.enemyShoot(vol)
  }

  useFrame((state, delta) => {
    if (!ref.current || !alive) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const p = playerRef?.current?.position
    if (!p) return
    const prevX = pos.current.x
    const prevZ = pos.current.z

    const max = Math.max(1, maxHp)
    const frac = Math.max(0, hpRef.current / max)
    const phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3
    if (phase !== phaseRef.current) {
      phaseRef.current = phase
      sfx.bossRoar()
      onHurtPlayer?.(0) // telegraph shake only (0 damage)
      flash.current = 1
    }

    const dx = p.x - pos.current.x
    const dz = p.z - pos.current.z
    const dy = (p.y + 1) - pos.current.y
    const dist = Math.hypot(dx, dz) || 0.001
    const nX = dx / dist, nZ = dz / dist
    const chestTarget = new THREE.Vector3(p.x, p.y + 1.15, p.z)

    flash.current = Math.max(0, flash.current - dt * 6)
    shotCd.current -= dt
    dashCd.current -= dt
    slamCd.current -= dt
    contactCd.current -= dt
    cannonRecoil.current = Math.max(0, cannonRecoil.current - dt * 6)

    const dashing = dashT.current > 0
    const windingDash = dashWindup.current > 0
    let speed = phase === 1 ? 1.9 : phase === 2 ? 2.55 : 3.2
    const stopDist = phase === 3 ? 4.6 : 2.3
    let moving = false

    if (dashing) {
      dashT.current -= dt
      pos.current.x += dashDir.current.x * 13.5 * dt
      pos.current.z += dashDir.current.z * 13.5 * dt
      moving = true
      if (dist < 2.3 && contactCd.current <= 0) {
        contactCd.current = 1.1
        onHurtPlayer?.(30, { x: dashDir.current.x, z: dashDir.current.z })
      }
    } else if (windingDash > 0) {
      const was = dashWindup.current
      dashWindup.current -= dt
      if (dashWindup.current <= 0 && was > 0) {
        dashT.current = 0.55
        dashDir.current.set(nX, 0, nZ)
        sfx.dash()
      }
    } else {
      if (dist > stopDist && dist < 34) {
        pos.current.x += nX * speed * dt
        pos.current.z += nZ * speed * dt
        moving = true
      }
      // start a telegraphed charge
      if (phase >= 1 && dashCd.current <= 0 && dist > 5 && dist < 17) {
        dashWindup.current = 0.85
        dashCd.current = phase === 1 ? 7 : 5.5
        sfx.charge()
      }
      // slam
      if (slamWindup.current > 0) {
        const was = slamWindup.current
        slamWindup.current -= dt
        if (slamWindup.current <= 0 && was > 0) {
          slamCd.current = phase === 3 ? 1.8 : 2.6
          sfx.slam()
          onHurtPlayer?.(dist < 4.4 ? 32 : 0, { x: nX, z: nZ })
        }
      } else if (dist < 3.4 && slamCd.current <= 0 && phase >= 2) {
        slamWindup.current = 0.62
        sfx.charge()
      }
      if (dist < 2.1 && contactCd.current <= 0 && slamWindup.current <= 0) {
        contactCd.current = 1
        onHurtPlayer?.(22, { x: nX, z: nZ })
      }
    }

    // Stay inside the valley rim (charge stops at the mountains).
    {
      const canStand = (x, z) => Math.hypot(x, z) <= 58
      if (!canStand(pos.current.x, pos.current.z)) {
        if (canStand(prevX, pos.current.z)) pos.current.x = prevX
        else if (canStand(pos.current.x, prevZ)) pos.current.z = prevZ
        else { pos.current.x = prevX; pos.current.z = prevZ }
      }
    }

    // --- cannons ------------------------------------------------------------
    const side = cannonSide.current
    const cannonWorld = new THREE.Vector3(
      pos.current.x + Math.cos(rotY.current) * 1.15 * side,
      pos.current.y + 1.0,
      pos.current.z - Math.sin(rotY.current) * 1.15 * side
    )
    if (phase === 1) {
      if (shotCd.current <= 0 && dist < 20 && !dashing && !windingDash) {
        shotCd.current = 2.4
        cannonSide.current *= -1
        fireBolt(cannonWorld, chestTarget, undefined, Math.max(0.2, 1 - dist / 26))
      }
    } else if (phase === 2) {
      if (burstLeft.current > 0) {
        burstT.current -= dt
        if (burstT.current <= 0) {
          burstLeft.current -= 1
          burstT.current = 0.17
          cannonSide.current *= -1
          fireBolt(cannonWorld, chestTarget, undefined, Math.max(0.2, 1 - dist / 26))
        }
      } else if (shotCd.current <= 0 && dist < 21 && !dashing && !windingDash) {
        burstLeft.current = 3
        burstT.current = 0
        shotCd.current = 2.9
      }
    } else {
      // enraged: aimed fire + periodic radial ring
      if (shotCd.current <= 0 && dist < 22 && !dashing) {
        shotCd.current = 1.7
        cannonSide.current *= -1
        fireBolt(cannonWorld, chestTarget, 13, Math.max(0.2, 1 - dist / 26))
        if (Math.random() > 0.45) {
          const list = enemyProjectilesRef?.current
          if (list) {
            for (let i = 0; i < 10; i++) {
              const slot = list.find((b) => !b.alive)
              if (!slot) break
              const a = (i / 10) * Math.PI * 2
              slot.alive = true; slot.life = 3
              slot.pos.set(pos.current.x, pos.current.y + 0.4, pos.current.z)
              slot.vel.set(Math.cos(a) * 9, 0.4, Math.sin(a) * 9)
              slot.radius = 0.18; slot.dmg = 11; slot.grav = 0
            }
            sfx.enemyShoot(0.8)
          }
        }
      }
    }

    // --- pose / animation -----------------------------------------------------
    rotY.current = dampAngle(rotY.current, Math.atan2(dx, dz), windingDash ? 3 : 6, dt)
    pos.current.y = THREE.MathUtils.damp(pos.current.y, terrainHeight(pos.current.x, pos.current.z) + 2.15 + Math.sin(t * 1.5) * 0.06, 6, dt)
    ref.current.position.copy(pos.current)
    ref.current.rotation.y = rotY.current
    if (hitRef.current) {
      const s = 1 - flash.current * 0.06
      hitRef.current.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s))
    }
    if (moving && !dashing) phaseWalk.current += dt * (3 + speed)
    const swing = moving ? Math.sin(phaseWalk.current * 2.4) : 0
    if (legLRef.current) legLRef.current.rotation.x = swing * 0.5
    if (legRRef.current) legRRef.current.rotation.x = -swing * 0.5

    const slamRaise = slamWindup.current > 0 ? (0.62 - slamWindup.current) / 0.62 : 0
    const dashLean = dashing ? 0.5 : windingDash ? -0.18 : 0
    if (armLRef.current) armLRef.current.rotation.x = -2.0 * slamRaise + swing * 0.18 + dashLean * 0.3
    if (armRRef.current) armRRef.current.rotation.x = -2.0 * slamRaise - swing * 0.18 + dashLean * 0.3

    const aimYaw = Math.atan2(dx, dz) - rotY.current
    const aimPitch = -Math.atan2(dy, dist)
    if (cannonLRef.current) {
      cannonLRef.current.rotation.y = aimYaw
      cannonLRef.current.rotation.x = aimPitch
      cannonLRef.current.position.z = -cannonRecoil.current * 0.09
    }
    if (cannonRRef.current) {
      cannonRRef.current.rotation.y = aimYaw
      cannonRRef.current.rotation.x = aimPitch
      cannonRRef.current.position.z = -cannonRecoil.current * 0.09
    }
    if (coreMatRef.current) {
      const base = phase === 3 ? 3.2 : phase === 2 ? 2.4 : 1.8
      coreMatRef.current.emissiveIntensity = windingDash ? 6.5 : base + Math.sin(t * 4) * 0.6 + flash.current * 3
    }
    if (headRef.current) headRef.current.rotation.y = Math.sin(t * 0.7) * 0.14
    if (tailRef.current) tailRef.current.rotation.y = Math.sin(t * 1.8) * 0.22

    // --- bullet hits ------------------------------------------------------------
    if (bulletsRef?.current) {
      for (const b of bulletsRef.current) {
        if (!b.alive) continue
        const bx = b.pos.x - pos.current.x
        const by = b.pos.y - pos.current.y
        const bz = b.pos.z - pos.current.z
        const fwdX = Math.sin(rotY.current), fwdZ = Math.cos(rotY.current)
        const coreX = bx - fwdX * 0.95
        const coreZ = bz - fwdZ * 0.95
        const coreHit = coreX * coreX + coreZ * coreZ < 0.65 && Math.abs(by - 0.35) < 0.65
        const rr = 1.95
        if (bx * bx + bz * bz < rr * rr && by > -2.1 && by < 2.3) {
          b.alive = false
          let kind = 'hit'
          let dmg = 1
          if (coreHit) { kind = 'headshot'; dmg = 2 }
          else if (by > 1.55) { kind = 'headshot'; dmg = 2 }
          hpRef.current -= dmg
          flash.current = 1
          if (onHit) onHit(kind)
          if (hpRef.current <= 0) {
            if (onHit) onHit('kill')
            if (onDeath) onDeath([pos.current.x, pos.current.y, pos.current.z], { color: '#ff9a5c', score: 1500 })
          }
          break
        }
      }
    }
  })

  if (!alive) return null

  const hide = { color: '#5a2d24', roughness: 0.5, metalness: 0.35, flatShading: true }
  const hideDark = { color: '#42241c', roughness: 0.6, metalness: 0.25, flatShading: true }
  const armorM = { color: '#4c3a30', roughness: 0.42, metalness: 0.55, flatShading: true }
  const bone = { color: '#9a8a72', roughness: 0.55, metalness: 0.08, flatShading: true }

  return (
    <group ref={ref} position={[spawn[0], spawn[1] + 2.15, spawn[2]]}>
      <group ref={hitRef}>
        {/* Legs */}
        {[{ r: legLRef, x: 0.48 }, { r: legRRef, x: -0.48 }].map(({ r, x }, i) => (
          <group key={i} ref={r} position={[x, -0.7, 0]}>
            <mesh position={[0, -0.35, 0.12]} rotation={[0.35, 0, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.17, 0.85, 10]} />
              <meshStandardMaterial {...hide} />
            </mesh>
            <mesh position={[0, -0.95, -0.08]} rotation={[-0.3, 0, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.11, 0.8, 10]} />
              <meshStandardMaterial {...hideDark} />
            </mesh>
            <mesh position={[0, -1.42, 0.12]} castShadow>
              <boxGeometry args={[0.4, 0.16, 0.62]} />
              <meshStandardMaterial {...armorM} />
            </mesh>
            {[0.14, 0, -0.14].map((cx) => (
              <mesh key={cx} position={[cx, -1.5, 0.48]} rotation={[1.2, 0, 0]}>
                <coneGeometry args={[0.06, 0.3, 6]} />
                <meshStandardMaterial {...bone} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Pelvis + torso */}
        <mesh scale={[0.85, 0.55, 0.7]} position={[0, -0.62, 0]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial {...hideDark} />
        </mesh>
        <mesh scale={[1.08, 1.1, 0.86]} position={[0, 0.38, 0]} castShadow>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial {...hide} />
        </mesh>
        <mesh position={[0, 0.5, 0.8]} rotation={[0.25, 0, 0]} castShadow>
          <RoundedBox args={[1.4, 1.1, 0.22]} radius={0.08} smoothness={2}>
            <meshStandardMaterial {...armorM} />
          </RoundedBox>
        </mesh>
        {/* Chest core */}
        <mesh position={[0, 0.35, 0.95]}>
          <sphereGeometry args={[0.34, 16, 12]} />
          <meshStandardMaterial ref={coreMatRef} color="#2a1206" emissive="#ff8a3c" emissiveIntensity={2} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.35, 0.95]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.46, 0.07, 8, 20]} />
          <meshStandardMaterial color="#2e2119" metalness={0.6} roughness={0.45} />
        </mesh>
        {/* Spine spikes */}
        {[1.05, 0.65, 0.25, -0.15].map((y, i) => (
          <mesh key={i} position={[0, y, -0.78]} rotation={[-0.7 - i * 0.08, 0, 0]} castShadow>
            <coneGeometry args={[0.14 - i * 0.015, 0.55 - i * 0.05, 6]} />
            <meshStandardMaterial {...bone} />
          </mesh>
        ))}
        {/* Tail */}
        <group ref={tailRef} position={[0, -0.75, -0.6]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, -0.18 * i, -0.5 - i * 0.42]} rotation={[1.25 - i * 0.15, 0, 0]} castShadow>
              <cylinderGeometry args={[0.14 - i * 0.03, 0.18 - i * 0.03, 0.55, 8]} />
              <meshStandardMaterial {...hideDark} />
            </mesh>
          ))}
        </group>
        {/* Head */}
        <group ref={headRef} position={[0, 1.42, 0.32]}>
          <mesh scale={[0.46, 0.4, 0.5]} castShadow>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial {...hide} />
          </mesh>
          <mesh position={[0, -0.24, 0.22]} castShadow>
            <boxGeometry args={[0.42, 0.18, 0.4]} />
            <meshStandardMaterial {...hideDark} />
          </mesh>
          {[0.2, 0, -0.2].map((x) => (
            <mesh key={x} position={[x, 0.1, 0.46]}>
              <boxGeometry args={[0.13, 0.045, 0.03]} />
              <meshStandardMaterial color="#2a0d05" emissive="#ffb35c" emissiveIntensity={3.2} />
            </mesh>
          ))}
          {[0.3, 0.12, -0.12, -0.3].map((x, i) => (
            <mesh key={i} position={[x, 0.42, -0.1]} rotation={[-0.5, 0, -x * 0.8]} castShadow>
              <coneGeometry args={[0.07, 0.42, 6]} />
              <meshStandardMaterial {...bone} />
            </mesh>
          ))}
          {[0.62, -0.62].map((x) => (
            <mesh key={x} position={[x, 0.18, -0.05]} rotation={[0, 0, x > 0 ? -1.9 : 1.9]} castShadow>
              <coneGeometry args={[0.08, 0.65, 6]} />
              <meshStandardMaterial {...bone} />
            </mesh>
          ))}
          {[-0.14, 0, 0.14].map((x) => (
            <mesh key={x} position={[x, -0.3, 0.42]} rotation={[2.6, 0, 0]}>
              <coneGeometry args={[0.035, 0.18, 6]} />
              <meshStandardMaterial {...bone} />
            </mesh>
          ))}
        </group>
        {/* Shoulder cannons */}
        {[{ r: cannonLRef, x: -1.18 }, { r: cannonRRef, x: 1.18 }].map(({ r, x }, i) => (
          <group key={i} ref={r} position={[x, 1.0, 0.1]}>
            <mesh castShadow>
              <RoundedBox args={[0.44, 0.44, 0.95]} radius={0.06} smoothness={2}>
                <meshStandardMaterial color="#3a332c" metalness={0.75} roughness={0.38} />
              </RoundedBox>
            </mesh>
            <mesh position={[0, 0.02, 0.72]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.085, 0.105, 0.7, 12]} />
              <meshStandardMaterial color="#24211d" metalness={0.85} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.02, 1.08]} rotation={[0, 0, 0]}>
              <torusGeometry args={[0.11, 0.035, 8, 16]} />
              <meshStandardMaterial color="#575046" metalness={0.8} roughness={0.35} />
            </mesh>
            <mesh position={[x > 0 ? 0.3 : -0.3, -0.05, -0.15]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.22, 12]} />
              <meshStandardMaterial color="#2e2a24" metalness={0.7} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.26, 0.3]}>
              <boxGeometry args={[0.3, 0.06, 0.5]} />
              <meshStandardMaterial color="#2a1503" emissive="#ff9a3c" emissiveIntensity={1.2} />
            </mesh>
          </group>
        ))}
        {/* Arms */}
        {[{ r: armLRef, x: -1.28 }, { r: armRRef, x: 1.28 }].map(({ r, x }, i) => (
          <group key={i} ref={r} position={[x, 0.42, 0.08]}>
            <mesh position={[0, -0.5, 0]} castShadow>
              <cylinderGeometry args={[0.19, 0.14, 1.05, 10]} />
              <meshStandardMaterial {...hide} />
            </mesh>
            <mesh position={[0, -1.08, 0.08]} castShadow>
              <sphereGeometry args={[0.27, 12, 10]} />
              <meshStandardMaterial {...armorM} />
            </mesh>
            {[0.18, 0.06, -0.06, -0.18].map((cx) => (
              <mesh key={cx} position={[cx, -1.38, 0.18]} rotation={[0.9, 0, 0]}>
                <coneGeometry args={[0.055, 0.38, 6]} />
                <meshStandardMaterial {...bone} />
              </mesh>
            ))}
          </group>
        ))}
        <pointLight color="#ff8a4a" intensity={5} distance={9} decay={2} position={[0, 0.5, 0.8]} />
      </group>
    </group>
  )
}
