'use client'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { metalTex, threeTexture } from '@/lib/textures'

export default function Checkpoint({ id, pos, activated, playerRef, onActivate }) {
  const flagRef = useRef()
  const ringRef = useRef()
  const metalMap = useMemo(() => threeTexture(metalTex(8)), [])
  useFrame((state, delta) => {
    if (flagRef.current) flagRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 2) * 0.18
    if (ringRef.current && activated) ringRef.current.rotation.y += delta * 2
    if (activated) return
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0]
    const dz = p.z - pos[2]
    const dy = p.y - pos[1]
    if (dx * dx + dz * dz < 2.2 && Math.abs(dy) < 2.5 && onActivate) onActivate(id, [pos[0], pos[1] + 1.5, pos[2]])
  })
  const color = activated ? '#37c978' : '#8a8578'
  return (
    <group position={[pos[0], pos[1] + 0.6, pos[2]]}>
      <mesh position={[0, -0.45, 0]} receiveShadow>
        <cylinderGeometry args={[0.34, 0.42, 0.18, 12]} />
        <meshStandardMaterial map={metalMap || undefined} color="#5c5e58" metalness={0.7} roughness={0.45} />
      </mesh>
      <mesh castShadow>
        <cylinderGeometry args={[0.045, 0.045, 1.7, 8]} />
        <meshStandardMaterial map={metalMap || undefined} color="#9a9c94" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh ref={flagRef} position={[0.38, 0.55, 0]} castShadow>
        <boxGeometry args={[0.68, 0.42, 0.03]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={activated ? 1.1 : 0.12} roughness={0.6} side={2} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.95, 0]} rotation={[Math.PI / 2.6, 0, 0]}>
        <torusGeometry args={[0.3, 0.035, 8, 24]} />
        <meshStandardMaterial color="#3c3e3a" metalness={0.85} roughness={0.3} emissive={color} emissiveIntensity={activated ? 0.9 : 0.05} />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <sphereGeometry args={[0.07, 10, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={activated ? 2.2 : 0.3} />
      </mesh>
      {activated && <pointLight color="#37c978" intensity={2.5} distance={4.5} decay={2} position={[0, 1, 0]} />}
    </group>
  )
}
