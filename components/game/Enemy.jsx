'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export default function Enemy({ spawn, playerRef, alive, onHurtPlayer, onDeath, bulletsRef }) {
  const ref = useRef()
  const pos = useRef(new THREE.Vector3(spawn[0], spawn[1] + 0.6, spawn[2]))
  const hp = useRef(2)
  const cooldown = useRef(0)

  useFrame((state, delta) => {
    if (!ref.current || !alive) return
    const dt = Math.min(delta, 0.05)
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos.current.x
    const dz = p.z - pos.current.z
    const dy = p.y + 0.7 - pos.current.y
    const dist = Math.hypot(dx, dz)
    // Only chase if player roughly at same height (don't fly into the air)
    const sameLevel = Math.abs(dy) < 3.5
    if (sameLevel && dist < 14 && dist > 0.01) {
      const speed = 2.6
      pos.current.x += (dx / dist) * speed * dt
      pos.current.z += (dz / dist) * speed * dt
    }
    // Soft bob, but don't chase player Y
    pos.current.y = (spawn[1] + 0.6) + Math.sin(state.clock.elapsedTime * 2 + spawn[0]) * 0.15
    ref.current.position.copy(pos.current)
    ref.current.rotation.y = Math.atan2(dx, dz)
    // hurt player on contact (need to be at same height)
    cooldown.current -= dt
    if (sameLevel && dist < 1.0 && cooldown.current <= 0) {
      cooldown.current = 0.6
      if (onHurtPlayer) onHurtPlayer()
    }
    // bullet hit detection (generous radius to avoid tunneling at high bullet speed)
    if (bulletsRef?.current) {
      for (const b of bulletsRef.current) {
        if (!b.alive) continue
        const bx = b.pos.x - pos.current.x
        const by = b.pos.y - pos.current.y
        const bz = b.pos.z - pos.current.z
        // 2.0 radius horizontally, 1.6 vertically (cylinder hitbox)
        if (bx * bx + bz * bz < 4.0 && by * by < 2.56) {
          b.alive = false
          hp.current -= 1
          ref.current.scale.setScalar(0.85)
          setTimeout(() => { if (ref.current) ref.current.scale.setScalar(1) }, 80)
          if (hp.current <= 0 && onDeath) onDeath()
          break
        }
      }
    }
  })

  if (!alive) return null
  return (
    <group ref={ref} position={[spawn[0], spawn[1] + 0.6, spawn[2]]}>
      <mesh castShadow>
        <sphereGeometry args={[0.55, 12, 12]} />
        <meshStandardMaterial color="#7a1a3a" emissive="#ff2266" emissiveIntensity={0.5} roughness={0.4} />
      </mesh>
      {/* Eyes */}
      <mesh position={[0.18, 0.1, 0.42]}>
        <sphereGeometry args={[0.1, 8, 8]} />
        <meshStandardMaterial color="#ffff44" emissive="#ffff44" emissiveIntensity={1} />
      </mesh>
      <mesh position={[-0.18, 0.1, 0.42]}>
        <sphereGeometry args={[0.1, 8, 8]} />
        <meshStandardMaterial color="#ffff44" emissive="#ffff44" emissiveIntensity={1} />
      </mesh>
      {/* tentacles */}
      <mesh position={[0.3, -0.4, 0]}><coneGeometry args={[0.12, 0.5, 6]} /><meshStandardMaterial color="#5a1028" /></mesh>
      <mesh position={[-0.3, -0.4, 0]}><coneGeometry args={[0.12, 0.5, 6]} /><meshStandardMaterial color="#5a1028" /></mesh>
      <mesh position={[0, -0.4, 0.3]}><coneGeometry args={[0.12, 0.5, 6]} /><meshStandardMaterial color="#5a1028" /></mesh>
      <pointLight color="#ff3366" intensity={0.8} distance={3} />
    </group>
  )
}
