'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function OxygenStation({ pos, playerRef, onRefill }) {
  const ringRef = useRef()
  useFrame((state, delta) => {
    if (!ringRef.current) return
    ringRef.current.rotation.y += delta * 1.2
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0]
    const dz = p.z - pos[2]
    const dy = p.y - pos[1]
    if (dx * dx + dz * dz < 4 && Math.abs(dy) < 3 && onRefill) onRefill(delta)
  })
  return (
    <group position={pos}>
      <mesh receiveShadow>
        <cylinderGeometry args={[1.2, 1.2, 0.2, 16]} />
        <meshStandardMaterial color="#0a4a3a" emissive="#22ff99" emissiveIntensity={0.6} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.5, 0]}>
        <torusGeometry args={[0.7, 0.08, 8, 24]} />
        <meshStandardMaterial color="#22ff99" emissive="#22ff99" emissiveIntensity={1.5} />
      </mesh>
      <pointLight color="#22ff99" intensity={1.5} distance={5} position={[0, 1, 0]} />
    </group>
  )
}
