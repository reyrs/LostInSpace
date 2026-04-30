'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function Checkpoint({ id, pos, activated, playerRef, onActivate }) {
  const flagRef = useRef()
  useFrame((state) => {
    if (flagRef.current) flagRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 2) * 0.2
    if (activated) return
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0]
    const dz = p.z - pos[2]
    const dy = p.y - pos[1]
    if (dx * dx + dz * dz < 2.2 && Math.abs(dy) < 2.5 && onActivate) onActivate(id, [pos[0], pos[1] + 1.5, pos[2]])
  })
  const color = activated ? '#66ff99' : '#888899'
  return (
    <group position={[pos[0], pos[1] + 0.6, pos[2]]}>
      <mesh>
        <cylinderGeometry args={[0.05, 0.05, 1.6, 6]} />
        <meshStandardMaterial color="#cccccc" />
      </mesh>
      <mesh ref={flagRef} position={[0.4, 0.55, 0]}>
        <boxGeometry args={[0.7, 0.45, 0.02]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={activated ? 0.8 : 0.1} />
      </mesh>
    </group>
  )
}
