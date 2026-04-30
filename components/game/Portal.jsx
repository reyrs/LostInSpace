'use client'
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export default function Portal({ pos, active, playerRef, onEnter }) {
  const ringRef = useRef()
  const triggered = useRef(false)
  // Reset trigger when portal becomes active (new map activation)
  useEffect(() => { if (active) triggered.current = false }, [active, pos[0], pos[2]])
  useFrame((state, delta) => {
    if (!ringRef.current) return
    ringRef.current.rotation.z += delta * (active ? 2.2 : 0.4)
    if (!active || triggered.current) return
    const p = playerRef?.current?.position
    if (!p) return
    const dx = p.x - pos[0]
    const dy = p.y - pos[1]
    const dz = p.z - pos[2]
    if (dx * dx + dy * dy + dz * dz < 3.0) {
      triggered.current = true
      if (onEnter) onEnter()
    }
  })
  const color = active ? '#66ffff' : '#444466'
  return (
    <group position={pos}>
      <mesh ref={ringRef}>
        <torusGeometry args={[1.4, 0.18, 12, 32]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 2.0 : 0.3} />
      </mesh>
      {active && (
        <mesh>
          <circleGeometry args={[1.3, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.35} />
        </mesh>
      )}
      <pointLight color={color} intensity={active ? 2.2 : 0.4} distance={6} />
    </group>
  )
}
