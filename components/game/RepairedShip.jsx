'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function RepairedShip({ active }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (!ref.current || !active) return
    ref.current.position.y += delta * 1.5
  })
  if (!active) return null
  return (
    <group ref={ref} position={[0, 1, 0]}>
      <mesh>
        <cylinderGeometry args={[1, 1.6, 4, 16]} />
        <meshStandardMaterial color="#cccccc" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.8, 0]}>
        <sphereGeometry args={[0.8, 16, 16]} />
        <meshStandardMaterial color="#66ccff" emissive="#3399ff" emissiveIntensity={0.8} />
      </mesh>
      <pointLight color="#ffaa55" intensity={4} distance={10} position={[0, -2, 0]} />
    </group>
  )
}
