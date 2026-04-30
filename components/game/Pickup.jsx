'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Heart, Zap } from 'lucide-react'

export default function Pickup({ id, pos, type, taken, playerRef, onTake }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (!ref.current || taken) return
    ref.current.rotation.y += delta * 1.2
    ref.current.position.y = pos[1] + 0.3 + Math.sin(state.clock.elapsedTime * 2.5) * 0.12
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0], dy = (p.y + 0.7) - ref.current.position.y, dz = p.z - pos[2]
    if (dx * dx + dy * dy + dz * dz < 2.0 && onTake) onTake(id, type)
  })
  if (taken) return null
  const isAmmo = type === 'ammo'
  const color = isAmmo ? '#ffdd33' : '#ff5566'
  return (
    <group ref={ref} position={pos}>
      <mesh castShadow>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} metalness={0.3} roughness={0.4} />
      </mesh>
      {/* Plus / bolt detail on top */}
      <mesh position={[0, 0, 0.26]}>
        {isAmmo ? <octahedronGeometry args={[0.15, 0]} /> : <boxGeometry args={[0.1, 0.32, 0.02]} />}
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.2} />
      </mesh>
      {!isAmmo && (
        <mesh position={[0, 0, 0.26]}>
          <boxGeometry args={[0.32, 0.1, 0.02]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.2} />
        </mesh>
      )}
      <pointLight color={color} intensity={1} distance={3.5} />
    </group>
  )
}
