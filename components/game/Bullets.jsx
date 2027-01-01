'use client'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const UP = new THREE.Vector3(0, 1, 0)

// Player tracers: elongated capsules aligned to velocity, HDR-bright so
// they bloom. Pool slots live in bulletsRef (owned by the page).
export default function Bullets({ bulletsRef }) {
  const groupRef = useRef()
  const dir = useMemo(() => new THREE.Vector3(), [])
  const count = bulletsRef?.current?.length || 48
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!bulletsRef?.current || !groupRef.current) return
    const list = bulletsRef.current
    for (let i = 0; i < list.length; i++) {
      const b = list[i]
      const m = groupRef.current.children[i]
      if (!m) continue
      if (!b.alive) { m.visible = false; continue }
      m.visible = true
      b.life -= dt
      if (b.life <= 0) { b.alive = false; m.visible = false; continue }
      b.pos.x += b.vel.x * dt
      b.pos.y += b.vel.y * dt
      b.pos.z += b.vel.z * dt
      m.position.copy(b.pos)
      dir.copy(b.vel).normalize()
      if (dir.lengthSq() > 0.01) m.quaternion.setFromUnitVectors(UP, dir)
    }
  })
  return (
    <group ref={groupRef}>
      {Array.from({ length: count }).map((_, i) => (
        <mesh key={i} visible={false}>
          <capsuleGeometry args={[0.045, 0.36, 3, 8]} />
          <meshBasicMaterial color={new THREE.Color(2.8, 1.7, 0.8)} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

// Hostile projectiles (drone bolts, spitter globules, boss barrages).
// Slots: { alive, life, pos, vel, radius, dmg, grav }
export function EnemyBullets({ projectilesRef, playerRef, onHitPlayer }) {
  const groupRef = useRef()
  const count = projectilesRef?.current?.length || 40
  const hitCb = useRef(onHitPlayer)
  hitCb.current = onHitPlayer
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!projectilesRef?.current || !groupRef.current) return
    const p = playerRef?.current?.position
    const list = projectilesRef.current
    for (let i = 0; i < list.length; i++) {
      const b = list[i]
      const m = groupRef.current.children[i]
      if (!m) continue
      if (!b.alive) { m.visible = false; continue }
      m.visible = true
      b.life -= dt
      if (b.life <= 0) { b.alive = false; m.visible = false; continue }
      if (b.grav) b.vel.y -= b.grav * dt
      b.pos.x += b.vel.x * dt
      b.pos.y += b.vel.y * dt
      b.pos.z += b.vel.z * dt
      m.position.copy(b.pos)
      const s = 1 + Math.sin(state.clock.elapsedTime * 18 + i) * 0.15
      m.scale.setScalar((b.radius / 0.16) * s)
      if (p) {
        const dx = b.pos.x - p.x
        const dy = b.pos.y - (p.y + 1.05)
        const dz = b.pos.z - p.z
        const rr = b.radius + 0.55
        if (dx * dx + dy * dy + dz * dz < rr * rr) {
          b.alive = false
          m.visible = false
          if (hitCb.current) hitCb.current(b.dmg || 10, { x: b.vel.x, z: b.vel.z })
        }
      }
    }
  })
  return (
    <group ref={groupRef}>
      {Array.from({ length: count }).map((_, i) => (
        <mesh key={i} visible={false}>
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshBasicMaterial color={new THREE.Color(2.9, 0.95, 0.4)} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}
