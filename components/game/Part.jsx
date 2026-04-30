'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function Part({ pos, color, collected, onCollect, playerRef }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (!ref.current || collected) return
    ref.current.rotation.y += delta * 1.5
    ref.current.position.y = pos[1] + Math.sin(state.clock.elapsedTime * 2) * 0.15
    // proximity check
    const p = playerRef?.current?.position
    if (p) {
      const dx = p.x - pos[0]
      const dy = (p.y + 0.9) - ref.current.position.y
      const dz = p.z - pos[2]
      const distSq = dx*dx + dy*dy + dz*dz
      if (distSq < 2.6) onCollect()
    }
  })
  if (collected) return null
  return (
    <group ref={ref} position={pos}>
      <mesh castShadow>
        <icosahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7} metalness={0.3} roughness={0.2} />
      </mesh>
      <pointLight color={color} intensity={1.5} distance={4} />
    </group>
  )
}
