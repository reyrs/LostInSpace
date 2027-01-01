'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function EnergyCore({ pos, color, collected, playerRef, onCollect }) {
  const ref = useRef()
  const ringA = useRef()
  const ringB = useRef()
  useFrame((state, delta) => {
    if (!ref.current || collected) return
    ref.current.rotation.y += delta * 0.8
    ref.current.position.y = pos[1] + Math.sin(state.clock.elapsedTime * 1.5) * 0.18
    if (ringA.current) { ringA.current.rotation.x += delta * 1.3; ringA.current.rotation.y += delta * 0.7 }
    if (ringB.current) { ringB.current.rotation.z += delta * 1.1; ringB.current.rotation.x -= delta * 0.5 }
    const p = playerRef?.current?.position
    if (p) {
      const dx = p.x - pos[0], dy = (p.y + 0.9) - ref.current.position.y, dz = p.z - pos[2]
      if (dx * dx + dy * dy + dz * dz < 3.5 && onCollect) onCollect()
    }
  })
  if (collected) return null
  return (
    <group ref={ref} position={pos}>
      {/* White-hot solid core inside a transmissive shell, held by gyro rings */}
      <mesh>
        <icosahedronGeometry args={[0.52, 1]} />
        <meshBasicMaterial color="#fff3da" toneMapped={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshPhysicalMaterial color={color} roughness={0.12} metalness={0} transmission={0.65} thickness={1.4} emissive={color} emissiveIntensity={0.25} flatShading />
      </mesh>
      <mesh ref={ringA}>
        <torusGeometry args={[1.18, 0.07, 10, 36]} />
        <meshStandardMaterial color="#4a4c47" metalness={0.9} roughness={0.3} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI / 3, 0, 0]}>
        <torusGeometry args={[1.38, 0.06, 10, 36]} />
        <meshStandardMaterial color="#33352f" metalness={0.9} roughness={0.35} />
      </mesh>
      <pointLight color={color} intensity={14} distance={10} decay={2} />
    </group>
  )
}
