'use client'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

const SHARDS = [
  { pos: [0, 0.55, 0], rot: [0, 0, 0.08], s: [0.3, 1.5, 0.3] },
  { pos: [0.38, 0.34, 0.12], rot: [0.2, 0.4, -0.38], s: [0.22, 1.05, 0.22] },
  { pos: [-0.34, 0.3, -0.1], rot: [-0.15, 0.2, 0.42], s: [0.2, 0.9, 0.2] },
  { pos: [0.05, 0.22, 0.4], rot: [0.45, 0, 0.1], s: [0.17, 0.7, 0.17] },
]

export default function Crystal({ pos, color = '#c98f4e', scale = 1 }) {
  const ref = useRef()
  useFrame((state, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.12
  })
  return (
    <group position={pos} scale={scale}>
      <group ref={ref}>
        {SHARDS.map((s, i) => (
          <mesh key={i} position={s.pos} rotation={s.rot} scale={s.s} castShadow>
            <coneGeometry args={[1, 1, 6]} />
            <meshPhysicalMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.16}
              roughness={0.16}
              metalness={0}
              transmission={0.55}
              thickness={1.1}
              flatShading
            />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.62, 18]} />
        <meshStandardMaterial color="#2e2a24" roughness={1} />
      </mesh>
      <pointLight color={color} intensity={3.2} distance={6.5} decay={2} position={[0, 0.8, 0]} />
    </group>
  )
}
