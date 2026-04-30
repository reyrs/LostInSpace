'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function Bullets({ bulletsRef }) {
  const groupRef = useRef()
  useFrame((state, delta) => {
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
    }
  })
  // pre-allocate 24 bullet slots
  return (
    <group ref={groupRef}>
      {Array.from({ length: 24 }).map((_, i) => (
        <mesh key={i} visible={false}>
          <sphereGeometry args={[0.15, 8, 8]} />
          <meshStandardMaterial color="#66ffff" emissive="#66ffff" emissiveIntensity={2} />
        </mesh>
      ))}
    </group>
  )
}
