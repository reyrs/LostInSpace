'use client'
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function Portal({ pos, active, playerRef, onEnter }) {
  const ringRef = useRef()
  const discRef = useRef()
  const triggered = useRef(false)
  useEffect(() => { if (active) triggered.current = false }, [active, pos[0], pos[2]])
  useFrame((state, delta) => {
    if (ringRef.current) ringRef.current.rotation.z += delta * (active ? 1.6 : 0.25)
    if (discRef.current) {
      const m = discRef.current.material
      m.opacity = active ? 0.26 + Math.sin(state.clock.elapsedTime * 3) * 0.07 : 0.05
    }
    if (!active || triggered.current) return
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0]
    const dy = p.y - pos[1]
    const dz = p.z - pos[2]
    if (dx * dx + dy * dy + dz * dz < 4.2) {
      triggered.current = true
      if (onEnter) onEnter()
    }
  })
  const color = active ? '#a8d4de' : '#4a4a44'
  return (
    <group position={pos}>
      <group ref={ringRef}>
        <mesh castShadow>
          <torusGeometry args={[1.45, 0.16, 12, 36]} />
          <meshStandardMaterial color="#716d63" metalness={0.85} roughness={0.35} />
        </mesh>
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0]} rotation={[0, 0, a]}>
              <boxGeometry args={[0.34, 0.2, 0.3]} />
              <meshStandardMaterial color="#3d3b35" metalness={0.8} roughness={0.4} />
            </mesh>
          )
        })}
      </group>
      <mesh ref={discRef}>
        <circleGeometry args={[1.34, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.05} blending={2} depthWrite={false} side={2} />
      </mesh>
      {active && (
        <mesh position={[0, 0, 0.02]}>
          <ringGeometry args={[1.05, 1.28, 40]} />
          <meshBasicMaterial color="#cfe6ea" transparent opacity={0.35} blending={2} depthWrite={false} side={2} />
        </mesh>
      )}
      <pointLight color={color} intensity={active ? 10 : 1.2} distance={7} decay={2} />
    </group>
  )
}
