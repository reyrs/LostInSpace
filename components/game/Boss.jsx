'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export default function Boss({ spawn, alive, playerRef, bulletsRef, onHurtPlayer, onDeath, hpRef }) {
  const ref = useRef()
  const pos = useRef(new THREE.Vector3(spawn[0], spawn[1] + 1.0, spawn[2]))
  const cooldown = useRef(0)
  const hitCooldown = useRef(0)

  useFrame((state, delta) => {
    if (!ref.current || !alive) return
    const dt = Math.min(delta, 0.05)
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos.current.x
    const dz = p.z - pos.current.z
    const dy = (p.y + 0.7) - pos.current.y
    const dist = Math.hypot(dx, dz)
    const sameLevel = Math.abs(dy) < 5
    if (sameLevel && dist > 1.4 && dist < 30) {
      const speed = 1.8
      pos.current.x += (dx / dist) * speed * dt
      pos.current.z += (dz / dist) * speed * dt
    }
    pos.current.y = (spawn[1] + 1.2) + Math.sin(state.clock.elapsedTime * 1.4) * 0.3
    ref.current.position.copy(pos.current)
    ref.current.rotation.y = Math.atan2(dx, dz)
    ref.current.children[0].rotation.y += delta * 0.8
    cooldown.current -= dt
    if (sameLevel && dist < 1.8 && cooldown.current <= 0) {
      cooldown.current = 0.8
      if (onHurtPlayer) onHurtPlayer(28)
    }
    // bullet hit detection (larger hitbox for boss)
    hitCooldown.current -= dt
    if (bulletsRef?.current && hitCooldown.current <= 0) {
      for (const b of bulletsRef.current) {
        if (!b.alive) continue
        const bx = b.pos.x - pos.current.x
        const by = b.pos.y - pos.current.y
        const bz = b.pos.z - pos.current.z
        if (bx * bx + bz * bz < 6.0 && by * by < 4.0) {
          b.alive = false
          hpRef.current -= 1
          hitCooldown.current = 0.05
          ref.current.scale.setScalar(0.92)
          setTimeout(() => { if (ref.current) ref.current.scale.setScalar(1) }, 100)
          if (hpRef.current <= 0 && onDeath) onDeath()
          break
        }
      }
    }
  })

  if (!alive) return null
  return (
    <group ref={ref} position={[spawn[0], spawn[1] + 1.0, spawn[2]]}>
      <mesh castShadow>
        <dodecahedronGeometry args={[1.4, 0]} />
        <meshStandardMaterial color="#660033" emissive="#ff0044" emissiveIntensity={0.7} roughness={0.3} metalness={0.3} />
      </mesh>
      <mesh position={[0.4, 0.35, 0.95]}><sphereGeometry args={[0.22, 12, 12]} /><meshStandardMaterial color="#ffff66" emissive="#ffff66" emissiveIntensity={1.5} /></mesh>
      <mesh position={[-0.4, 0.35, 0.95]}><sphereGeometry args={[0.22, 12, 12]} /><meshStandardMaterial color="#ffff66" emissive="#ffff66" emissiveIntensity={1.5} /></mesh>
      <mesh position={[0, 1.0, 0]}><coneGeometry args={[0.2, 0.6, 6]} /><meshStandardMaterial color="#ff2266" emissive="#ff2266" emissiveIntensity={0.8} /></mesh>
      <mesh position={[0.7, -0.8, 0.6]}><coneGeometry args={[0.2, 0.7, 6]} /><meshStandardMaterial color="#5a0028" /></mesh>
      <mesh position={[-0.7, -0.8, 0.6]}><coneGeometry args={[0.2, 0.7, 6]} /><meshStandardMaterial color="#5a0028" /></mesh>
      <mesh position={[0, -0.9, -0.7]}><coneGeometry args={[0.2, 0.7, 6]} /><meshStandardMaterial color="#5a0028" /></mesh>
      <pointLight color="#ff0044" intensity={2.5} distance={9} />
    </group>
  )
}
