'use client'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { metalTex, threeTexture } from '@/lib/textures'

export default function OxygenStation({ pos, playerRef, onRefill }) {
  const ringRef = useRef()
  const metalMap = useMemo(() => threeTexture(metalTex(6)), [])
  useFrame((state, delta) => {
    if (ringRef.current) ringRef.current.rotation.y += delta * 1.4
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0]
    const dz = p.z - pos[2]
    const dy = p.y - pos[1]
    if (dx * dx + dz * dz < 4 && Math.abs(dy) < 3 && onRefill) onRefill(delta)
  })
  return (
    <group position={pos}>
      <mesh receiveShadow castShadow>
        <cylinderGeometry args={[1.25, 1.4, 0.22, 18]} />
        <meshStandardMaterial map={metalMap || undefined} color="#4d5a54" metalness={0.7} roughness={0.45} />
      </mesh>
      {/* Oxygen tanks */}
      {[-0.55, 0, 0.55].map((x) => (
        <group key={x} position={[x, 0.55, -0.72]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.9, 14]} />
            <meshStandardMaterial map={metalMap || undefined} color="#a8aca2" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#8b8f85" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.1, 0.25]}>
            <boxGeometry args={[0.1, 0.55, 0.03]} />
            <meshStandardMaterial color="#17332c" emissive="#39c2a5" emissiveIntensity={1.5} />
          </mesh>
        </group>
      ))}
      <mesh ref={ringRef} position={[0, 0.55, 0.1]} rotation={[Math.PI / 2.3, 0, 0]}>
        <torusGeometry args={[0.78, 0.05, 8, 28]} />
        <meshStandardMaterial color="#2c3a35" metalness={0.8} roughness={0.35} emissive="#39c2a5" emissiveIntensity={0.9} />
      </mesh>
      <pointLight color="#57c8ae" intensity={3.5} distance={5.5} decay={2} position={[0, 1.1, 0]} />
    </group>
  )
}
