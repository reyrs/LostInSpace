'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function Crystal({ pos, color = '#cc66ff', scale = 1 }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.4
  })
  return (
    <group position={pos} scale={scale}>
      <mesh ref={ref}>
        <octahedronGeometry args={[0.7, 0]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7} metalness={0.2} roughness={0.2} />
      </mesh>
      <pointLight color={color} intensity={1.2} distance={5} />
    </group>
  )
}
