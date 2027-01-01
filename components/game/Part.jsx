'use client'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { metalTex, threeTexture } from '@/lib/textures'

export default function Part({ pos, color, collected, onCollect, playerRef }) {
  const ref = useRef()
  const metalMap = useMemo(() => threeTexture(metalTex(11)), [])
  useFrame((state, delta) => {
    if (!ref.current || collected) return
    ref.current.rotation.y += delta * 1.4
    ref.current.position.y = pos[1] + Math.sin(state.clock.elapsedTime * 2) * 0.14
    const p = playerRef?.current?.position
    if (p) {
      const dx = p.x - pos[0]
      const dy = (p.y + 0.9) - ref.current.position.y
      const dz = p.z - pos[2]
      if (dx * dx + dy * dy + dz * dz < 2.6) onCollect()
    }
  })
  if (collected) return null
  return (
    <group ref={ref} position={pos}>
      {/* Salvaged ship part: metal casing with an exposed power core */}
      <RoundedBox args={[0.78, 0.52, 0.58]} radius={0.06} smoothness={3} castShadow>
        <meshStandardMaterial map={metalMap || undefined} color="#8f9189" metalness={0.8} roughness={0.38} />
      </RoundedBox>
      <mesh position={[0, 0, 0.3]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 0.72, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.4} metalness={0.2} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, -0.31]}>
        <torusGeometry args={[0.21, 0.05, 8, 20]} />
        <meshStandardMaterial color="#3c3f3d" metalness={0.85} roughness={0.35} />
      </mesh>
      <mesh position={[0.42, 0.12, 0]}>
        <boxGeometry args={[0.14, 0.3, 0.4]} />
        <meshStandardMaterial map={metalMap || undefined} color="#6f7168" metalness={0.75} roughness={0.45} />
      </mesh>
      <pointLight color={color} intensity={3} distance={4.5} decay={2} />
    </group>
  )
}
