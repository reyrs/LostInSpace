'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function EnergyCore({ pos, color, collected, playerRef, onCollect }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (!ref.current || collected) return
    ref.current.rotation.y += delta * 1
    ref.current.rotation.x += delta * 0.6
    ref.current.position.y = pos[1] + Math.sin(state.clock.elapsedTime * 1.5) * 0.2
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0], dy = (p.y + 0.9) - ref.current.position.y, dz = p.z - pos[2]
    if (dx * dx + dy * dy + dz * dz < 3.5 && onCollect) onCollect()
  })
  if (collected) return null
  return (
    <group ref={ref} position={pos}>
      <mesh>
        <icosahedronGeometry args={[0.9, 1]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} metalness={0.3} roughness={0.1} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[1.4, 0]} />
        <meshBasicMaterial color={color} transparent opacity={0.18} wireframe />
      </mesh>
      <pointLight color={color} intensity={3} distance={9} />
    </group>
  )
}
