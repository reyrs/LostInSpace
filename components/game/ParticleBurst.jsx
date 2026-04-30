'use client'
import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export default function ParticleBurst({ position, color, onDone }) {
  const groupRef = useRef()
  const [particles] = useState(() => {
    const arr = []
    for (let i = 0; i < 14; i++) {
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.5 + 0.5,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(3 + Math.random() * 2)
      arr.push({ pos: new THREE.Vector3(0, 0, 0), vel: dir })
    }
    return arr
  })
  const elapsed = useRef(0)

  useFrame((state, delta) => {
    if (!groupRef.current) return
    elapsed.current += delta
    const dt = Math.min(delta, 0.05)
    groupRef.current.children.forEach((m, i) => {
      const p = particles[i]
      p.vel.y -= 8 * dt
      p.pos.addScaledVector(p.vel, dt)
      m.position.copy(p.pos)
      m.scale.setScalar(Math.max(0, 1 - elapsed.current / 0.9))
    })
    if (elapsed.current > 0.9 && onDone) onDone()
  })

  return (
    <group ref={groupRef} position={position}>
      {particles.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.1, 6, 6]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.2} />
        </mesh>
      ))}
    </group>
  )
}
